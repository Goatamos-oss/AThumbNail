"""Private community notifications committed with the triggering action."""
import re

from .wire import need

SIZE = 20
FILTERS = {'all': '', 'unread': ' AND n.seen=0', 'likes': " AND n.kind='like'",
           'comments': " AND n.kind IN ('comment','mention')", 'reviews': ' AND n.actor IS NULL',
           'followers': " AND n.kind='follow'", 'mentions': " AND n.kind='mention'",
           'projects': " AND n.kind IN ('attached','revision')",
           'system': " AND n.kind IN ('featured','published','returned')"}


def _upgrade(db, schema):
    """Run once, under the write lock. Keep inbox IDs and seen snapshots intact."""
    sql = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='notifications'").fetchone()[0]
    if "'mention'" in sql:
        return
    old_seq = db.execute("SELECT seq FROM sqlite_sequence WHERE name='notifications'").fetchone()
    start = schema.index('CREATE TABLE IF NOT EXISTS notifications (')
    end = schema.index('CREATE TABLE IF NOT EXISTS inbox_setup', start)
    table, *indexes = schema[start:end].strip().split(';')
    db.execute('ALTER TABLE notifications RENAME TO inbox_legacy')
    db.execute(table)
    db.execute("""INSERT INTO notifications(id,recipient,actor,post,comment,kind,created,seen)
        SELECT id,recipient,actor,post,comment,kind,created,seen FROM inbox_legacy""")
    db.execute('DROP TABLE inbox_legacy')
    if old_seq:
        db.execute("UPDATE sqlite_sequence SET seq=max(seq,?) WHERE name='notifications'", (old_seq[0],))
    for statement in indexes:
        if statement.strip():
            db.execute(statement)
    db.execute("""INSERT OR IGNORE INTO notifications(recipient,actor,kind,created,seen)
        SELECT creator,user,'follow',created,1 FROM follows WHERE creator<>user""")


def initialize(db, schema):
    # Import existing activity once and silently. A restart must not reissue alerts.
    with db:
        db.execute('BEGIN IMMEDIATE')
        _upgrade(db, schema)
        if not db.execute('INSERT OR IGNORE INTO inbox_setup VALUES(1)').rowcount:
            return
        db.execute("""INSERT OR IGNORE INTO notifications(recipient,actor,post,kind,created,seen)
            SELECT p.owner,r.user,p.id,'like',r.created,1 FROM reactions r JOIN posts p ON p.id=r.post
            WHERE r.action='like' AND p.state='published' AND r.user<>p.owner""")
        db.execute("""INSERT OR IGNORE INTO notifications(recipient,actor,post,comment,kind,created,seen)
            SELECT p.owner,c.author,p.id,c.id,'comment',c.created,1 FROM comments c JOIN posts p ON p.id=c.post
            WHERE p.state='published' AND c.author<>p.owner""")
        db.execute("""INSERT INTO notifications(recipient,post,kind,created,seen)
            SELECT owner,id,'featured',featured,1 FROM posts WHERE state='published' AND featured IS NOT NULL""")


def add(db, recipient, kind, now, post, actor=None, comment=None):
    if post is None and not db.execute('SELECT 1 FROM accounts WHERE id=?', (recipient,)).fetchone():
        return  # Official sample before the owner first signs in.
    db.execute("""INSERT INTO notifications(recipient,actor,post,comment,kind,created)
                  VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING""",
               (recipient, actor, post, comment, kind, now))


_HANDLE = re.compile(r'(?<![\w@.+-])@([A-Za-z0-9][A-Za-z0-9_-]{0,63})(?![\w-])')


def notify_comment(db, owner, now, pid, uid, cid, body):
    # Only an unambiguous public account handle can address a notification.
    # Do not match display names, email addresses or the sender's own account.
    recipients = set()
    for token in list(dict.fromkeys(m.lower() for m in _HANDLE.findall(body)))[:8]:
        rows = db.execute('SELECT id,blocked FROM accounts WHERE login=? COLLATE NOCASE LIMIT 2', (token,)).fetchall()
        if len(rows) == 1 and rows[0][0] != uid and not rows[0][1]:
            recipients.add(rows[0][0])
        if len(recipients) == 3:
            break
    if uid != owner and owner not in recipients:
        add(db, owner, 'comment', now, pid, uid, cid)
    for target in recipients:
        add(db, target, 'mention', now, pid, uid, cid)


def unread(db, uid):
    return db.execute('SELECT count(*) FROM notifications WHERE recipient=? AND seen=0', (uid,)).fetchone()[0]


def listing(db, uid, query):
    from .catalog import number
    need(query.keys() <= {'filter', 'page'})
    page = number(query.get('page', '1'), 1000000)
    key = query.get('filter', 'all')
    need(key in FILTERS)
    total = db.execute('SELECT count(*) FROM notifications n WHERE n.recipient=?'+FILTERS[key], (uid,)).fetchone()[0]
    through = db.execute('SELECT coalesce(max(id),0) FROM notifications WHERE recipient=?', (uid,)).fetchone()[0]
    page = min(page, max(1, (total+SIZE-1)//SIZE))
    rows = db.execute("""SELECT n.id,n.kind,n.created,n.seen,n.comment,coalesce(n.post,c.sample) target,
        coalesce(p.title,c.sample) title,substr(c.body,1,180) excerpt,a.id actor,a.color,
        coalesce(nullif(a.alias,''),a.login) name,a.login,a.blocked
        FROM notifications n LEFT JOIN posts p ON p.id=n.post LEFT JOIN comments c ON c.id=n.comment
        LEFT JOIN accounts a ON a.id=n.actor WHERE n.recipient=?""" + FILTERS[key] +
        ' ORDER BY n.created DESC,n.id DESC LIMIT ? OFFSET ?', (uid, SIZE, (page-1)*SIZE))
    items = []
    for row in rows:
        item = {k:row[k] for k in ('id','kind','created','seen','target','title')}
        if row['kind'] == 'follow':
            item['target'] = row['actor'] if not row['blocked'] else None
        if row['actor'] and not row['blocked']:
            item['actor'] = dict(id=row['actor'],name=row['name'],color=row['color'],login=row['login'])
            if row['comment']:
                item.update(comment=row['comment'],excerpt=row['excerpt'])
        items.append(item)
    badges = {}
    names = {'like':'likes', 'comment':'comments', 'mention':'mentions', 'follow':'followers',
             'attached':'projects', 'revision':'projects'}
    for kind, count in db.execute("""SELECT kind,count(*) FROM notifications
                                   WHERE recipient=? AND seen=0 GROUP BY kind""", (uid,)):
        category = names.get(kind, 'system')
        badges[category] = badges.get(category, 0) + count
    unseen = sum(badges.values())
    if badges.get('mentions'):
        badges['comments'] = badges.get('comments', 0) + badges['mentions']
    return dict(items=items, page=page, size=SIZE, total=total, unread=unseen, through=through, badges=badges)


def mark(db, uid, data):
    from .catalog import number
    need(set(data) in ({'id'}, {'through'}))
    key = next(iter(data))
    value = number(data[key])
    with db:
        # Mark-all only consumes the snapshot the viewer actually loaded.
        op = '=' if key == 'id' else '<='
        db.execute('UPDATE notifications SET seen=1 WHERE recipient=? AND seen=0 AND id'+op+'?', (uid,value))
        return dict(unread=unread(db,uid))
