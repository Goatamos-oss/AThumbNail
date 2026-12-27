"""Authorization-code login and one-time GitHub App registration."""
import base64
import hashlib
import os
import re
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

from .wire import need, Problem, encode, unpack

ORIGIN = 'https://amosgame.com'
APP = '/athumbnail/'
API = APP + 'api/community/'
HOME = APP + 'community/'
CALLBACK = ORIGIN + API + 'callback'
SETUP_CALLBACK = ORIGIN + API + 'registered'
OWNER = 330692110  # Public GitHub numeric id of Goatamos-oss. Never authorize by login.
USER_AGENT = 'AThumbNail-community'
SESSION = '__Secure-ath_session'
FLOW = '__Secure-ath_flow'
SESSION_TTL = 7 * 24 * 3600
FLOW_TTL = 600


def token():
    return secrets.token_urlsafe(32)


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def challenge(verifier):
    return base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')


def cookie(name, value, lifetime):
    return f'{name}={value}; Path={API}; Secure; HttpOnly; SameSite=Lax; Max-Age={lifetime}'


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise Problem(502, 'provider')


def request_json(url, payload=None, bearer=None):
    # Only the three fixed GitHub origins/paths constructed below are requested.
    headers = {'Accept': 'application/json', 'User-Agent': USER_AGENT}
    if bearer:
        headers['Authorization'] = 'Bearer ' + bearer
    body = None
    if payload is not None:
        headers['Content-Type'] = 'application/json'
        body = encode(payload)
    req = urllib.request.Request(url, data=body, headers=headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=8) as response:
            need(response.status in (200, 201), 'provider', 502)
            content = response.read(65537)
            need(len(content) < 65537, 'provider', 502)
            return unpack(content)
    except (urllib.error.URLError, OSError, ValueError):
        raise Problem(502, 'provider') from None


def credentials(db):
    client = os.environ.get('ATH_GITHUB_CLIENT_ID')
    secret = os.environ.get('ATH_GITHUB_CLIENT_SECRET')
    if client and secret:
        return client, secret
    result = db.execute('SELECT client,secret FROM registration WHERE singleton=1').fetchone()
    return tuple(result) if result else None


def start(db, setup, destination):
    app = credentials(db)
    need(not app if setup else app, 'configured' if setup else 'setup', 409)
    need(isinstance(destination, str) and re.fullmatch('[a-zA-Z0-9/_-]{0,90}', destination))
    browser, state, verifier, now = token(), token(), token(), int(time.time())
    with db:
        db.execute('DELETE FROM flows WHERE expires<=?', (now,))
        db.execute('DELETE FROM sessions WHERE expires<=?', (now,))
        need(db.execute('SELECT COUNT(*) FROM flows').fetchone()[0] < 4096, 'limit', 429)
        db.execute('INSERT INTO flows VALUES (?,?,?,?,?,?)',
                   (digest(browser), digest(state), verifier, now + FLOW_TTL, setup, destination))
    if setup:
        details = {
            'url': 'https://github.com/settings/apps/new?state=' + state,
            'manifest': {
                'name': 'AThumbNail Creators', 'url': ORIGIN + HOME,
                'redirect_url': SETUP_CALLBACK, 'callback_urls': [CALLBACK],
                # GitHub validates the nested URL even for a disabled webhook.
                'hook_attributes': {'active': False, 'url': ORIGIN + API + 'webhook'}, 'public': True,
                'default_permissions': {}, 'default_events': []
            }
        }
    else:
        args = {'client_id': app[0], 'redirect_uri': CALLBACK, 'state': state,
                'code_challenge': challenge(verifier), 'code_challenge_method': 'S256',
                'allow_signup': 'true', 'scope': ''}
        details = {'url': 'https://github.com/login/oauth/authorize?' + urllib.parse.urlencode(args)}
    return details, cookie(FLOW, browser, FLOW_TTL)


def finish(db, setup, browser, state, code, send=None, on_signup=None):
    need(browser and state and len(state) <= 120 and len(browser) <= 120, 'state', 403)
    send = send or request_json
    now = int(time.time())
    # Bind the browser as well as state. Consume before contacting GitHub,
    # outside the network call, so two concurrent callbacks cannot both win.
    with db:
        row = db.execute('SELECT * FROM flows WHERE browser=? AND state=? AND expires>? AND setup=?',
                         (digest(browser), digest(state), now, setup)).fetchone()
        need(row, 'state', 403)
        taken = db.execute('DELETE FROM flows WHERE browser=? AND state=?', (row['browser'], row['state']))
        need(taken.rowcount == 1, 'state', 403)
    need(code and re.fullmatch(r'[a-zA-Z0-9._-]{6,240}', code) and code not in ('.', '..'), 'denied')
    if setup:
        need(not credentials(db), 'configured', 409)
        result = send('https://api.github.com/app-manifests/' + code + '/conversions', {})
        need(result.get('owner', {}).get('id') == OWNER, 'owner', 403)
        permissions = result.get('permissions', {})
        need(not permissions or permissions == {'metadata': 'read'}, 'permissions')
        client, secret = result.get('client_id'), result.get('client_secret')
        need(isinstance(client, str) and client and isinstance(secret, str) and secret, 'provider', 502)
        with db:
            saved = db.execute('INSERT OR IGNORE INTO registration VALUES (1,?,?)', (client, secret))
            need(saved.rowcount == 1, 'configured', 409)
            db.execute('DELETE FROM flows WHERE setup=1')
        # The PEM and webhook fields are deliberately not retained.
        return 'ready', None

    app = credentials(db)
    need(app, 'setup', 409)
    auth = send('https://github.com/login/oauth/access_token', {
        'client_id': app[0], 'client_secret': app[1], 'code': code,
        'redirect_uri': CALLBACK, 'code_verifier': row['verifier']
    })
    bearer = auth.get('access_token')
    need(isinstance(bearer, str) and bearer and not auth.get('scope'), 'denied', 401)
    user = send('https://api.github.com/user', bearer=bearer)
    uid, login = user.get('id'), user.get('login')
    need(type(uid) is int and 0 < uid <= 2 ** 53 - 1 and isinstance(login, str) and
         re.fullmatch(r'[a-zA-Z0-9-]{1,39}', login) and user.get('type') == 'User', 'denied', 401)
    with db:
        created = db.execute('INSERT INTO accounts(id,login,joined) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING',
                             (uid, login, now))
        if not created.rowcount:
            db.execute('UPDATE accounts SET login=? WHERE id=?', (login, uid))
        elif on_signup and uid != OWNER:
            on_signup()
        return row['destination'] or 'me', issue_session(db, uid)


def issue_session(db, uid):
    """Called inside the transaction that verified the identity."""
    now, key = int(time.time()), token()
    db.execute('DELETE FROM sessions WHERE expires<=?', (now,))
    db.execute('DELETE FROM sessions WHERE user=? AND sid NOT IN '
               '(SELECT sid FROM sessions WHERE user=? ORDER BY expires DESC,rowid DESC LIMIT 7)', (uid, uid))
    db.execute('INSERT INTO sessions VALUES (?,?,?)', (digest(key), uid, now + SESSION_TTL))
    return cookie(SESSION, key, SESSION_TTL)


def account(db, key):
    if not key or len(key) > 120:
        return None
    return db.execute('''SELECT a.* FROM accounts a JOIN sessions s ON s.user=a.id
                         WHERE s.sid=? AND s.expires>?''', (digest(key), time.time())).fetchone()


def protect(user, key, nonce):
    need(user, 'auth', 401)
    need(isinstance(nonce, str) and nonce.isascii() and
         secrets.compare_digest(nonce, digest('csrf:' + key)), 'csrf', 403)
    return user['id']


def logout(db, key):
    with db:
        db.execute('DELETE FROM sessions WHERE sid=?', (digest(key),))
    return cookie(SESSION, '', 0)
