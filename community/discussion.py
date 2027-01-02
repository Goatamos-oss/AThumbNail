"""Public discussion and reviewed additions to published projects."""
import hashlib
import time
import unicodedata

from . import account, catalog, inbox
from .wire import need, recipe, string

SAMPLES = frozenset(('ice-rush', 'solstice', 'end-flight', 'snowbound', 'pulse', 'stormlight',
                     'sample-model', 'sample-item', 'sample-block', 'sample-text', 'sample-pose', 'sample-character'))


def thread(db, slug):
    if slug in SAMPLES:
        return None, slug, account.OWNER
    need(slug.isdigit(), 'missing', 404)
    post = catalog.get_row(db, catalog.number(slug), None)
    return post['id'], None, post['owner']


def card(db, row, uid, owner):
    user = db.execute('SELECT * FROM accounts WHERE id=?', (row['author'],)).fetchone()
    result = dict(id=row['id'], author=catalog.user_card(user, db), body=row['body'], created=row['created'],
                  deletable=uid in (owner, account.OWNER, user['id']), creator=user['id'] == owner)
    if uid == account.OWNER:
        result['reports'] = [r[0] for r in db.execute('''SELECT reason FROM comment_reports
            WHERE comment=? ORDER BY created DESC LIMIT 20''', (row['id'],))]
    return result


def listing(db, uid, slug, query):
    pid, sample, owner = thread(db, slug)
    size = catalog.number(query.get('size', 12), 30)
    before = catalog.number(query['before']) if query.get('before') else 2 ** 53
    where = ''' FROM comments c JOIN accounts a ON a.id=c.author
        WHERE c.post IS ? AND c.sample IS ? AND a.blocked=0'''
    total = db.execute('SELECT COUNT(*)' + where, (pid, sample)).fetchone()[0]
    rows = db.execute('SELECT c.*' + where + ' AND c.id<? ORDER BY c.id DESC LIMIT ?',
                      (pid, sample, before, size + 1)).fetchall()
    return dict(items=[card(db, r, uid, owner) for r in rows[:size]], total=total,
                before=rows[size - 1]['id'] if len(rows) > size else None)


def reports(db, uid):
    need(uid, 'auth', 401)
    need(uid == account.OWNER, 'forbidden', 403)
    rows = db.execute('''SELECT c.*,p.title,p.owner FROM comment_reports r JOIN comments c ON c.id=r.comment
        LEFT JOIN posts p ON p.id=c.post WHERE p.state='published' OR c.sample IS NOT NULL
        GROUP BY c.id ORDER BY MIN(r.created),c.id LIMIT 30''')
    return dict(items=[dict(card(db, r, uid, r['owner'] or account.OWNER), target=r['sample'] or str(r['post']),
                            title=r['title'] or '') for r in rows])


def comment(db, user, slug, data):
    uid = catalog.active(user)
    action = data.get('action', 'post')
    now = int(time.time())
    with db:
        db.execute('BEGIN IMMEDIATE')
        pid, sample, owner = thread(db, slug)
        if action == 'post':
            text = string(data.get('body'), 500, True, 'comment', multiline=True)
            need(text.count('\n') < 12 and any(unicodedata.category(c)[0] not in ('C', 'Z', 'M') for c in text),
                 'comment')
            catalog.limit(db, uid, 'comment-minute', 6, 60)
            catalog.limit(db, uid, 'comment-day', 80)
            duplicate = db.execute('''SELECT 1 FROM comments WHERE author=? AND created>=?
                AND post IS ? AND sample IS ? AND body=? LIMIT 1''', (uid, now - 300, pid, sample, text))
            need(not duplicate.fetchone(), 'repeated', 409)
            cid = db.execute('INSERT INTO comments(post,sample,author,body,created) VALUES(?,?,?,?,?)',
                             (pid, sample, uid, text, now)).lastrowid
            inbox.notify_comment(db, owner, now, pid, uid, cid, text)
            row = db.execute('SELECT * FROM comments WHERE id=?', (cid,)).fetchone()
            return card(db, row, uid, owner)
        cid = catalog.number(data.get('id'))
        row = db.execute('SELECT * FROM comments WHERE id=? AND post IS ? AND sample IS ?',
                         (cid, pid, sample)).fetchone()
        need(row, 'missing', 404)
        if action == 'delete':
            need(uid in (row['author'], owner, account.OWNER), 'forbidden', 403)
            db.execute('DELETE FROM comments WHERE id=?', (cid,))
        elif action == 'report':
            need(uid != row['author'])
            reason = string(data.get('reason'), 240, True)
            catalog.limit(db, uid, 'report', 12)
            db.execute('INSERT OR REPLACE INTO comment_reports VALUES(?,?,?,?)', (cid, uid, reason, now))
        else:
            need(action == 'dismiss')
            need(uid == account.OWNER, 'forbidden', 403)
            db.execute('DELETE FROM comment_reports WHERE comment=?', (cid,))
        return {'id': cid, 'action': action}


def attachment(db, user, pid, data):
    """Do not change the live version, cover image or reviews on submission."""
    uid = catalog.active(user)
    action = data.get('action')
    now = int(time.time())
    # Avoid decompressing untrusted input while holding SQLite's write lock.
    if action == 'submit':
        row = catalog.current(db, pid, data, uid)
        need(row['owner'] == uid, 'forbidden', 403)
        need(data.get('consent') is True and data.get('share') is True, 'consent')
        code, _ = recipe(data.get('code'), 'template')
    with db:
        db.execute('BEGIN IMMEDIATE')
        row = catalog.current(db, pid, data, uid)
        need(row['state'] == 'published' and row['kind'] in ('cover', 'template'), 'changed', 409)
        waiting = db.execute('SELECT * FROM project_queue WHERE post=?', (pid,)).fetchone()
        if action == 'submit':
            need(row['owner'] == uid, 'forbidden', 403)
            need(not waiting or not waiting['code'], 'waiting', 409)
            need(code != db.execute('SELECT code FROM assets WHERE post=?', (pid,)).fetchone()[0], 'unchanged', 409)
            catalog.quota(db, user)
            db.execute('DELETE FROM project_queue WHERE post=?', (pid,))
            db.execute('INSERT INTO project_queue(post,created,code) VALUES(?,?,?)', (pid, now, code))
        else:
            if action == 'withdraw':
                need(row['owner'] == uid, 'forbidden', 403)
            else:
                need(action in ('approve', 'return'))
                need(uid == account.OWNER or (uid == row['owner'] and catalog.reviewer(db, uid)), 'forbidden', 403)
            need(waiting and waiting['code'] and waiting['ticket'] == catalog.number(data.get('ticket')), 'changed', 409)
            if action == 'return':
                reason = string(data.get('reason'), 240, True)
                db.execute("UPDATE project_queue SET code='',note=? WHERE post=?", (reason, pid))
                inbox.add(db, row['owner'], 'revision', now, pid)
            else:
                if action == 'approve':
                    code = waiting['code']
                    sha = hashlib.sha256(row['kind'].encode() + code.encode()).hexdigest()
                    need(not db.execute('SELECT 1 FROM posts WHERE owner=? AND sha=? AND id<>?',
                                        (row['owner'], sha, pid)).fetchone(), 'duplicate', 409)
                    db.execute('UPDATE assets SET code=? WHERE post=?', (code, pid))
                    db.execute('UPDATE posts SET updated=?,has_project=1,sha=?,version=version+1 WHERE id=?',
                               (now, sha, pid))
                    inbox.add(db, row['owner'], 'attached', now, pid)
                db.execute('DELETE FROM project_queue WHERE post=?', (pid,))
    return catalog.card(db, catalog.get_row(db, pid, uid), uid)
