"""Read-only authorization for the signed-in desktop workshop."""
import re
import time

from . import account, catalog, inbox, support
from .wire import need

ORIGINS = ('https://editor.athumbnail.invalid', 'athumbnail://editor')
LIFETIME = 300


def issue(db, user, key, data):
    uid = catalog.active(user)
    need(data == {})
    sid, now = account.digest(key), int(time.time())
    code = account.token()
    with db:
        db.execute('BEGIN IMMEDIATE')
        catalog.limit(db, uid, 'desktop-link', 12, 600)
        db.execute('DELETE FROM desktop_grants WHERE pending AND (issued<=? OR sid=?)',
                   (now-LIFETIME, sid))
        db.execute('INSERT INTO desktop_grants VALUES(?,?,?,1)', (account.digest(code), sid, now))
    return dict(code='ATH-'+code, seconds=LIFETIME)


def read(db, data):
    # These requests never accept a website session or use the normal API
    # identity. A desktop key cannot access any drafts or moderator details.
    op = data.get('action')
    need(op in ('redeem','status','post','logout'))
    need(data.keys() == ({'action','token','id'} if op == 'post' else {'action','token'}))
    value = data['token']
    need(isinstance(value,str) and re.fullmatch(r'[A-Za-z0-9_-]{43}', value), 'auth', 401)
    digest, now = account.digest(value), int(time.time())
    with db:
        db.execute('BEGIN IMMEDIATE' if op in ('redeem','logout') else 'BEGIN')
        grant = db.execute("""SELECT g.*, a.login, a.alias, a.id AS uid, s.expires FROM desktop_grants g
            JOIN sessions s ON g.sid=s.sid JOIN accounts a ON s.user=a.id
            WHERE g.digest=? AND s.expires>? AND a.blocked=0""",(digest,now)).fetchone()
        need(grant and bool(grant['pending']) == (op == 'redeem'), 'auth', 401)
        result = dict(name=grant['alias'] or grant['login'], expires=grant['expires'])
        if op in ('redeem','status'):
            count = inbox.unread(db, grant['uid'])
            if count:
                result['unread'] = count
            style = support.interface_grant(db, grant['uid'])
            if style:
                result.update(id=grant['uid'], supporter=True, decoration=style)
        if op == 'redeem':
            need(grant['issued']>now-LIFETIME, 'auth', 401)
            token = account.token()
            db.execute("""DELETE FROM desktop_grants WHERE digest IN (
                SELECT digest FROM desktop_grants WHERE sid=? AND pending=0
                ORDER BY issued DESC,rowid DESC LIMIT -1 OFFSET 3)""", (grant['sid'],))
            db.execute('UPDATE desktop_grants SET pending=0, digest=?, issued=? WHERE digest=?',
                       (account.digest(token), now, digest))
            result['token'] = token
        elif op == 'post':
            pid = catalog.number(data['id'])
            row = catalog.get_row(db, pid, None)
            code = db.execute('SELECT code FROM assets WHERE post=?', (pid,)).fetchone()[0]
            need(code, 'missing', 404)
            return dict(id=pid, kind=row['kind'], version=row['version'], code=code)
        elif op == 'logout':
            db.execute('DELETE FROM desktop_grants WHERE digest=?', (digest,))
            return dict(ok=True)
        return result
