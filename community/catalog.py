"""Account boundaries, publication lifecycle and public collections."""
import hashlib
import re
import sqlite3
import time
from pathlib import Path

from . import account, email_login, inbox, support
from .wire import need, Problem, string, png_image, recipe, project, TYPES


def connect(path):
    db = sqlite3.connect(str(path), timeout=4)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.execute('PRAGMA trusted_schema=OFF')
    db.execute('PRAGMA secure_delete=ON')
    return db


def init(path):
    db = connect(path)
    try:
        need(db.execute('PRAGMA user_version').fetchone()[0] in (0, 1), 'migration', 503)
        schema = Path(__file__).with_name('schema.sql').read_text(encoding='utf-8')
        db.executescript(schema)
        inbox.initialize(db, schema)
    finally:
        db.close()


def number(value, limit=2 ** 53 - 1):
    need(isinstance(value, (str, int)) and re.fullmatch('[1-9][0-9]{0,15}', str(value)) and int(value) <= limit)
    return int(value)


def creator_id(value):
    # Positive ids are reserved for GitHub. Only creator routes accept
    # negative ids, never posts, versions, attachment tickets or page sizes.
    if isinstance(value, str) and value.startswith('-'):
        return -number(value[1:])
    return number(value)


def user_card(a, db):
    info = dict(id=a['id'], login=a['login'], name=a['alias'] or a['login'], color=a['color'],
                official=a['id'] == account.OWNER)
    if not info['official'] and not a['blocked'] and db.execute(
            'SELECT 1 FROM reviewer_badges b JOIN reviewers r ON b.user=r.user WHERE b.user=?',
            (a['id'],)).fetchone():
        info['reviewerBadge'] = True
    if support.supported(db, a['id']):
        info['supporter'] = True
    return info


def session(db, user, key):
    resp = {'configured': bool(account.credentials(db)), 'user': None, 'discussion': True, 'layerGroups': True}
    if email_login.CONFIG:
        resp['emailDomains'] = email_login.CONFIG['domains']
    if user:
        resp.update(user=dict(user_card(user, db), bio=user['bio'], blocked=bool(user['blocked'])),
                    csrf=account.digest('csrf:' + key))
        status = support.summary(db, user)
        if status:
            resp['support'] = status
            if status['active']:
                grant = support.interface_grant(db, user['id'])
                if grant:
                    resp['user']['decoration'] = grant
    return resp


def profile(db, uid, visitor):
    user = db.execute('SELECT * FROM accounts WHERE id=?', (uid,)).fetchone()
    need(user and (not user['blocked'] or uid in (visitor, account.OWNER)), 'missing', 404)
    stats = db.execute('''SELECT COUNT(*) AS posts,COUNT(featured) AS featured,
        COALESCE(SUM(has_project),0) AS projects FROM posts WHERE owner=? AND state='published' ''',
                       (uid,)).fetchone()
    fans = db.execute('SELECT COUNT(*),COUNT(CASE WHEN user=? THEN 1 END) FROM follows WHERE creator=?',
                      (visitor, uid)).fetchone()
    return dict(**user_card(user, db), bio=user['bio'], joined=user['joined'], **dict(stats),
                followers=fans[0], following=bool(fans[1]))


def limit(db, uid, action, count, seconds=86400):
    now = int(time.time())
    db.execute('DELETE FROM activity WHERE moment<?', (now - 86400,))
    rows = db.execute('SELECT COUNT(*) FROM activity WHERE user=? AND action=? AND moment>?',
                      (uid, action, now - seconds)).fetchone()[0]
    need(rows < count, 'limit', 429)
    db.execute('INSERT INTO activity VALUES (?,?,?)', (uid, action, now))


def active(user):
    need(user, 'auth', 401)
    need(not user['blocked'], 'blocked', 403)
    return user['id']


def edit_profile(db, user, data):
    uid = active(user)
    name = string(data.get('name', ''), 39)
    bio = string(data.get('bio', ''), 140, multiline=True)
    color = data.get('color', 'mint')
    need(color in ('mint', 'rose', 'blue', 'gold', 'iris', 'coral'))
    if uid != account.OWNER:
        need(not re.search(r'(?:athumbnail|goatamos[-_ ]?oss|官方|管理员|moderator|admin)', name, re.I),
             'reserved')
    with db:
        limit(db, uid, 'profile', 24)
        db.execute('UPDATE accounts SET alias=?,bio=?,color=? WHERE id=?', (name, bio, color, uid))
    return profile(db, uid, uid)


def toggle_follow(db, user, creator, on):
    uid = active(user)
    need(creator != uid and type(on) is bool)
    with db:
        limit(db, uid, 'follow', 120)
        need(db.execute('SELECT 1 FROM accounts WHERE id=? AND blocked=0', (creator,)).fetchone(), 'missing', 404)
        if on:
            now = int(time.time())
            if db.execute('INSERT OR IGNORE INTO follows VALUES(?,?,?)', (uid, creator, now)).rowcount:
                inbox.add(db, creator, 'follow', now, None, uid)
        else:
            db.execute('DELETE FROM follows WHERE user=? AND creator=?', (uid, creator))
            db.execute("DELETE FROM notifications WHERE kind='follow' AND actor=? AND recipient=?", (uid, creator))
    return profile(db, creator, uid)


def reviewer(db, uid):
    return bool(uid and db.execute('''SELECT 1 FROM reviewers r JOIN accounts a ON r.user=a.id
                                       WHERE r.user=? AND a.blocked=0''', (uid,)).fetchone())


def readable(db, row, uid):
    # Moderators can only inspect content that has actually been submitted.
    return row and (row['state'] == 'published' or row['owner'] == uid or
                    row['state'] == 'pending' and (uid == account.OWNER or reviewer(db, uid)))


def get_row(db, post, uid):
    row = db.execute('SELECT * FROM posts WHERE id=?', (post,)).fetchone()
    need(readable(db, row, uid), 'missing', 404)
    return row


def review_detail(db, uid, pid):
    # Never add audit information to cards. Feeds and the desktop relay
    # also consume those cards, including for anonymous sessions.
    need(uid, 'auth', 401)
    need(can_download(db, uid) and (uid == account.OWNER or reviewer(db, uid)), 'forbidden', 403)
    row = get_row(db, pid, uid)
    need(row['state'] in ('pending', 'published'), 'missing', 404)
    reviewer_row = db.execute('''SELECT COALESCE(NULLIF(a.alias,''), a.login)
        FROM post_approvals r JOIN accounts a ON a.id=r.actor
        WHERE r.post=? AND r.approved=?''', (pid, row['published'])).fetchone()
    return dict(uploaded=row['created'], approved=row['published'],
                reviewer=reviewer_row[0] if reviewer_row else None)


def receipt(db, uid, token, digest=None):
    need(uid, 'auth', 401)
    need(can_download(db, uid), 'forbidden', 403)
    need(isinstance(token, str) and re.fullmatch('[0-9a-f]{32}', token))
    record = db.execute('''SELECT p.id,p.state,r.request_hash FROM post_receipts r
        JOIN posts p ON p.id=r.post WHERE r.token=? AND p.owner=?''', (token, uid)).fetchone()
    if not record:
        if digest is not None:
            return None
        raise Problem(404, 'missing')
    if digest is not None:
        need(record['request_hash'] == digest, 'changed', 409)
    return dict(id=record['id'], state=record['state'])


def can_download(db, uid):
    return bool(uid and db.execute('SELECT 1 FROM accounts WHERE id=? AND blocked=0', (uid,)).fetchone())


def card(db, row, uid, with_code=False):
    pid = row['id']
    author = db.execute('SELECT * FROM accounts WHERE id=?', (row['owner'],)).fetchone()
    # Count the visible discussion, including the same account filter as
    # discussion.listing. Never send other users' reaction identities.
    likes, saves, liked, saved, comments = db.execute("""
        SELECT COUNT(CASE WHEN action='like' THEN 1 END),
               COUNT(CASE WHEN action='save' THEN 1 END),
               COUNT(CASE WHEN action='like' AND user=? THEN 1 END),
               COUNT(CASE WHEN action='save' AND user=? THEN 1 END),
               (SELECT COUNT(*) FROM comments c JOIN accounts a ON a.id=c.author
                WHERE c.post=? AND c.sample IS NULL AND a.blocked=0)
        FROM reactions WHERE post=?
    """, (uid, uid, pid, pid)).fetchone()
    item = {k: row[k] for k in ('id', 'title', 'kind', 'caption', 'state', 'version', 'published', 'updated')}
    item.update(author=user_card(author, db), tags=row['tags'].split('\n') if row['tags'] else [],
                featured=bool(row['featured']), project=bool(row['has_project']),
                likes=likes, saves=saves, comments=comments, liked=bool(liked), saved=bool(saved))
    if item['author'].get('supporter'):
        video = db.execute('SELECT bvid FROM support_videos WHERE post=?', (pid,)).fetchone()
        if video:
            item['video'] = video[0]
    if row['owner'] == uid:
        item['note'] = row['note']
    if uid == account.OWNER:
        item['reports'] = [r[0] for r in db.execute('SELECT reason FROM reports WHERE post=? ORDER BY created DESC LIMIT 20', (pid,))]
    if row['parent']:
        original = db.execute("SELECT id,title FROM posts WHERE id=? AND state='published'", (row['parent'],)).fetchone()
        if original:
            item['source'] = dict(original)
    # Theme recipes travel in the final caption line. Do not leak them in
    # thumbnails, public feeds, search results or anonymous post details.
    entitled = with_code and can_download(db, uid)
    if row['kind'] == 'cover' and not row['has_project'] and re.search(r'(?:^|\n)ATUI1_[a-zA-Z0-9_-]+$', row['caption']):
        item['theme'] = True
    if not entitled:
        item['caption'] = re.sub(r'ATUI1_[a-zA-Z0-9_-]+|ATW1:[0-9]+:[a-f0-9]{8}:[A-Za-z0-9_-]+', '', row['caption']).rstrip()
    if entitled:
        item['code'] = db.execute('SELECT code FROM assets WHERE post=?', (pid,)).fetchone()[0]
    elif row['kind'] != 'cover' or row['has_project'] or item.get('theme'):
        item['locked'] = not can_download(db, uid)
    if row['state'] == 'published' and uid in (row['owner'], account.OWNER):
        pending = db.execute('SELECT ticket,created,code,note FROM project_queue WHERE post=?', (pid,)).fetchone()
        if pending and (pending['code'] or uid == row['owner']):
            item['attachment'] = dict(ticket=pending['ticket'], created=pending['created'],
                                      state='pending' if pending['code'] else 'returned')
            if entitled:
                item['attachment'].update(code=pending['code'], note=pending['note'])
    return item


def listing(db, uid, query):
    page = number(query.get('page', '1'), 10000)
    size = number(query.get('size', '18'), 24)
    feed = query.get('feed', 'latest')
    kind = query.get('kind')
    order = 'p.published DESC,p.id DESC'
    filters, args = [], []
    if feed in ('mine', 'saved', 'following', 'review', 'reports'):
        need(uid, 'auth', 401)
    if feed == 'reports':
        need(uid == account.OWNER, 'forbidden', 403)
    if feed == 'review':
        need(uid == account.OWNER or reviewer(db, uid), 'forbidden', 403)
    if feed == 'mine':
        filters.append('p.owner=?')
        args.append(uid)
        order = 'p.updated DESC,p.id DESC'
        if query.get('state'):
            need(query['state'] in ('draft', 'pending', 'published', 'returned'))
            filters.append('p.state=?')
            args.append(query['state'])
    elif feed == 'review':
        # Reviewers may handle their own attachments, never another author's.
        attachment = "p.state='published' AND EXISTS(SELECT 1 FROM project_queue q WHERE q.post=p.id AND q.code<>'')"
        if uid != account.OWNER:
            attachment += ' AND p.owner=?'
            args.append(uid)
        filters.append("(p.state='pending' OR (" + attachment + "))")
        order = 'COALESCE((SELECT created FROM project_queue WHERE post=p.id),p.updated) ASC,p.id ASC'
    else:
        filters.append("p.state='published'")
        if feed == 'featured':
            filters.append('p.featured IS NOT NULL')
            order = 'p.featured DESC,p.id DESC'
        elif feed == 'workshop':
            filters.append("p.kind!='cover'")
        elif feed == 'projects':
            filters.append('p.has_project=1')
        elif feed == 'reports':
            filters.append('EXISTS(SELECT 1 FROM reports WHERE post=p.id)')
        elif feed == 'saved':
            filters.append("EXISTS(SELECT 1 FROM reactions WHERE post=p.id AND user=? AND action='save')")
            args.append(uid)
        elif feed == 'following':
            filters.append('EXISTS(SELECT 1 FROM follows WHERE creator=p.owner AND user=?)')
            args.append(uid)
        elif feed == 'popular':
            order = "(SELECT COUNT(*) FROM reactions WHERE post=p.id AND action='like') DESC," + order
        else:
            need(feed == 'latest')
    if query.get('creator'):
        filters.append('p.owner=?')
        args.append(creator_id(query['creator']))
    if kind:
        need(kind in TYPES + ('cover',))
        filters.append('p.kind=?')
        args.append(kind)
    for term in string(query.get('q', ''), 64).lower().split()[:5]:
        if term == 'atui1_':
            filters.append("instr(p.caption,'ATUI1_')>0")
            continue
        filters.append("""instr(lower(p.title||' '||p.tags||' '||
            CASE WHEN instr(p.caption,'ATUI1_')>0 THEN substr(p.caption,1,instr(p.caption,'ATUI1_')-1)
            ELSE p.caption END||' '||a.login||' '||a.alias),?)>0""")
        args.append(term)
    clauses = ' FROM posts p JOIN accounts a ON a.id=p.owner WHERE ' + ' AND '.join(filters)
    total = db.execute('SELECT COUNT(*)' + clauses, args).fetchone()[0]
    if feed == 'review' and support.CONFIG:
        # Only affect the moderator's queue. Approval, featured position,
        # public ranking, reporting, quotas and moderation rules stay unchanged.
        t = support.now()
        order = ('EXISTS(SELECT 1 FROM support_members m WHERE m.user=p.owner AND NOT a.blocked '
                 'AND m.expires>? AND m.checked>?) DESC,' + order)
        args += [t, t-support.MAX_AGE]
    rows = db.execute('SELECT p.*' + clauses + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
                      args + [size, (page - 1) * size])
    codes = feed == 'workshop' and query.get('format') == 'editor'
    return dict(page=page, total=total, next=total > page * size,
                items=[card(db, row, uid, codes) for row in rows])


def asset(db, pid, uid, what):
    row = get_row(db, pid, uid)
    if what == 'image':
        return db.execute('SELECT image FROM assets WHERE post=?', (pid,)).fetchone()[0]
    code = db.execute('SELECT code FROM assets WHERE post=?', (pid,)).fetchone()[0]
    need(code and (what == 'recipe' or row['has_project']), 'missing', 404)
    need(uid, 'auth', 401)
    need(can_download(db, uid), 'blocked', 403)
    return project(code) if what == 'project' else code.encode('ascii')



def current(db, pid, data, uid):
    row = get_row(db, pid, uid)
    need(type(data.get('version')) is int and data['version'] == row['version'], 'changed', 409)
    return row


def quota(db, user):
    if user['id'] == account.OWNER:
        return
    # Pending submissions and withdrawals count towards the same rolling limit.
    established = db.execute("SELECT 1 FROM posts WHERE owner=? AND state='published' LIMIT 1",
                             (user['id'],)).fetchone()
    limit(db, user['id'], 'submit', 12 if established else 3)


def save(db, user, data, pid=None):
    uid = active(user)
    kind = data.get('kind')
    need(kind in TYPES + ('cover',))
    title = string(data.get('title'), 48, True)
    caption = string(data.get('caption', ''), 500, multiline=True)
    tags = data.get('tags', [])
    need(isinstance(tags, list) and len(tags) <= 5)
    tags = '\n'.join(dict.fromkeys(string(t, 16, True) for t in tags))
    code = data.get('code', '')
    need(isinstance(code, str) and (code or kind == 'cover'), 'recipe')
    if code:
        code, _ = recipe(code, 'template' if kind == 'cover' else kind)
    share = bool(code) and kind in ('cover', 'template')
    need(data.get('consent') is True and (not code or data.get('share') is True), 'consent')
    state = data.get('state')
    need(state in ('draft', 'pending'))
    parent = number(data['source']) if data.get('source') else None
    token = data.get('receipt')
    if token is not None:
        need(isinstance(token, str) and re.fullmatch('[0-9a-f]{32}', token))
    image = png_image(data['image'])[0] if data.get('image') else None
    if token is not None:
        import json
        digest = hashlib.sha256(json.dumps([pid, data], sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    now = int(time.time())
    with db:
        db.execute('BEGIN IMMEDIATE')
        if token is not None:
            previous = receipt(db, uid, token, digest)
            if previous:
                return card(db, get_row(db, previous['id'], uid), uid)
        limit(db, uid, 'update', 60, 3600)
        if state == 'pending':
            quota(db, user)
        if pid:
            row = current(db, pid, data, uid)
            need(row['owner'] == uid, 'forbidden', 403)
            need(row['state'] in ('draft', 'returned'), 'withdraw', 409)
            parent = row['parent']
            if not image:
                image = db.execute('SELECT image FROM assets WHERE post=?', (pid,)).fetchone()[0]
        else:
            need(image, 'image')
            need(db.execute('SELECT COUNT(*) FROM posts WHERE owner=?', (uid,)).fetchone()[0] < 300, 'limit', 429)
            if parent:
                source = get_row(db, parent, uid)
                need(source['state'] == 'published' and (source['has_project'] or source['kind'] != 'cover'))
        fingerprint = hashlib.sha256(kind.encode() + (code.encode() if code else image)).hexdigest()
        need(not db.execute('SELECT 1 FROM posts WHERE owner=? AND sha=? AND id<>?',
                            (uid, fingerprint, pid or 0)).fetchone(), 'duplicate', 409)
        if pid:
            db.execute('''UPDATE posts SET kind=?,title=?,caption=?,tags=?,state=?,note='',version=version+1,
                          updated=?,has_project=?,sha=? WHERE id=?''',
                       (kind, title, caption, tags, state, now, share, fingerprint, pid))
            db.execute('UPDATE assets SET image=?,code=? WHERE post=?', (image, code, pid))
        else:
            pid = db.execute('''INSERT INTO posts(owner,kind,title,caption,tags,parent,state,created,updated,has_project,sha)
                                VALUES(?,?,?,?,?,?,?,?,?,?,?)''',
                             (uid, kind, title, caption, tags, parent, state, now, now, share, fingerprint)).lastrowid
            db.execute('INSERT INTO assets VALUES(?,?,?)', (pid, image, code))
        support.video(db, pid, uid, data.get('video', ''))
        db.execute('DELETE FROM post_receipts WHERE post=?', (pid,))
        if token is not None:
            db.execute('INSERT INTO post_receipts(post,token,request_hash) VALUES(?,?,?)', (pid, token, digest))
    return card(db, get_row(db, pid, uid), uid)


def transition(db, user, pid, data):
    uid = active(user)
    action = data.get('action')
    now = int(time.time())
    with db:
        db.execute('BEGIN IMMEDIATE')
        row = current(db, pid, data, uid)
        state, published, featured, note = row['state'], row['published'], row['featured'], ''
        if action in ('like', 'save', 'report'):
            need(state == 'published', 'missing', 404)
            if action == 'report':
                reason = string(data.get('reason'), 240, True)
                limit(db, uid, 'report', 12)
                db.execute('INSERT OR REPLACE INTO reports VALUES(?,?,?,?)', (uid, pid, reason, now))
            else:
                need(type(data.get('on')) is bool)
                limit(db, uid, 'reaction', 180, 3600)
                if data['on']:
                    db.execute('INSERT OR IGNORE INTO reactions VALUES(?,?,?,?)', (uid, pid, action, now))
                else:
                    db.execute('DELETE FROM reactions WHERE user=? AND post=? AND action=?', (uid, pid, action))
                if action == 'like' and row['owner'] != uid:
                    if data['on']:
                        inbox.add(db, row['owner'], 'like', now, pid, uid)
                    else:
                        db.execute("DELETE FROM notifications WHERE kind='like' AND post=? AND actor=?", (pid, uid))
            return card(db, row, uid)
        if action in ('withdraw', 'submit', 'delete'):
            need(row['owner'] == uid, 'forbidden', 403)
            if action == 'delete':
                db.execute('DELETE FROM posts WHERE id=?', (pid,))
                return {'removed': pid}
            if action == 'submit':
                need(state in ('draft', 'returned') and data.get('consent') is True)
                quota(db, user)
                state = 'pending'
            else:
                need(state in ('published', 'pending'))
                state, published, featured = 'draft', None, None
        else:
            # Check the live grant inside the same write transaction as the
            # decision. A previously opened page confers no continuing access.
            if uid != account.OWNER:
                allowed = ((state == 'pending' and action in ('publish', 'pick', 'return')) or
                           (state == 'published' and action in ('feature', 'unfeature')))
                # Self-review permits ordinary decisions, not self-promotion.
                if row['owner'] == uid:
                    allowed = state == 'pending' and action in ('publish', 'return')
                need(allowed and reviewer(db, uid), 'forbidden', 403)
            if action in ('publish', 'pick'):
                need(state == 'pending', 'changed', 409)
                state, published, featured = 'published', now, now if action == 'pick' else None
                db.execute('INSERT OR REPLACE INTO post_approvals(post,actor,approved) VALUES(?,?,?)',
                           (pid, uid, now))
            elif action == 'return':
                need(state in ('pending', 'published'))
                note = string(data.get('reason'), 240, True)
                state, published, featured = 'returned', None, None
            elif action in ('feature', 'unfeature', 'dismiss'):
                need(state == 'published')
                if action != 'dismiss':
                    featured = now if action == 'feature' else None
            else:
                raise Problem(400, 'invalid')
            if action in ('return', 'dismiss'):
                db.execute('DELETE FROM reports WHERE post=?', (pid,))
            if action in ('publish','pick','return') or (action == 'feature' and not row['featured']):
                kind = {'publish':'published','return':'returned'}.get(action, 'featured')
                inbox.add(db, row['owner'], kind, now, pid)
        if state != 'published':
            # Mentions can go to people other than the author. A later edit
            # must never leak a draft title or comment via their inbox.
            db.execute("DELETE FROM notifications WHERE post=? AND kind='mention' AND recipient<>?",
                       (pid, row['owner']))
            db.execute('DELETE FROM post_approvals WHERE post=?', (pid,))
            db.execute('DELETE FROM project_queue WHERE post=?', (pid,))
        db.execute('''UPDATE posts SET state=?,published=?,featured=?,note=?,updated=?,version=version+1
                      WHERE id=?''', (state, published, featured, note, now, pid))
        # Returning a pending entry removes the reviewer's read access immediately.
        if action == 'return':
            return {'returned': pid}
    return card(db, get_row(db, pid, uid), uid)
