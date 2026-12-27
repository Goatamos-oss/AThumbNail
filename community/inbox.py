"""Private community notifications committed with the triggering action."""
from .wire import need

SIZE = 20
FILTERS = {'all': '', 'unread': ' AND n.seen=0', 'likes': " AND n.kind='like'",
           'comments': " AND n.kind='comment'", 'reviews': ' AND n.actor IS NULL'}


def initialize(db):
    # Import existing activity once and silently. A restart must not reissue alerts.
    with db:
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
        if row['actor'] and not row['blocked']:
            item['actor'] = dict(id=row['actor'],name=row['name'],color=row['color'],login=row['login'])
            if row['comment']:
                item.update(comment=row['comment'],excerpt=row['excerpt'])
        items.append(item)
    return dict(items=items, page=page, size=SIZE, total=total, unread=unread(db,uid), through=through)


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
