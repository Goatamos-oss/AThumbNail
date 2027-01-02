"""Small same-origin API. Production accepts only a private systemd Unix socket."""
import http.client
import http.cookies
import os
import re
import shutil
import socket
import sqlite3
import threading
import urllib.parse
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from . import account, catalog, dashboard, desktop_access, discussion, email_login, inbox, support
from .wire import encode, need, Problem, MAX_REQUEST, MAX_TEMPLATE_EFFECTS, unpack


def parameters(s):
    try:
        pairs = urllib.parse.parse_qsl(s, keep_blank_values=True, max_num_fields=14, errors='strict')
    except ValueError:
        raise Problem(400, 'invalid') from None
    result = dict(pairs)
    need(len(result) == len(pairs))
    return result


class Handler(BaseHTTPRequestHandler):
    server_version = 'AThumbNail'
    sys_version = ''

    def log_message(self, *args):
        # Never log callback query strings, authorization codes, cookies or bodies.
        pass

    def reply(self, payload, status=200, headers=None, mime='application/json; charset=utf-8'):
        data = payload if isinstance(payload, bytes) else encode(payload)
        self.begin(status, headers, mime, len(data))
        self.wfile.write(data)

    def begin(self, status, headers, mime, size):
        self.send_response(status)
        self.send_header('Cache-Control', 'no-store, private')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; sandbox")
        self.send_header('Content-Type', mime)
        if getattr(self, 'desktop_origin', None):
            self.send_header('Access-Control-Allow-Origin', self.desktop_origin)
            self.send_header('Vary', 'Origin')
        for k, v in headers or []:
            self.send_header(k, v)
        self.send_header('Content-Length', str(size))
        self.end_headers()

    def benefit(self, db, user, path):
        need(support.CONFIG, 'missing', 404)
        need(support.supported(db, catalog.active(user)), 'support', 403)
        db.rollback()  # never hold a database read lock while streaming a download
        mime = 'application/octet-stream'
        if path == '/support/theme':
            theme = support.CONFIG.get('theme')
            need(theme, 'missing', 404)
            headers = [('Content-Disposition', 'attachment; filename="AThumbNail-Supporter.theme.json"')]
            return self.reply(theme, headers=headers, mime=mime)
        need(self.server.downloads.acquire(blocking=False), 'limit', 429)
        try:
            with support.preview() as (file, name, size):
                self.begin(200, [('Content-Disposition', f'attachment; filename="{name}"')], mime, size)
                try:
                    shutil.copyfileobj(file, self.wfile, 128 * 1024)
                except OSError:
                    self.close_connection = True
        finally:
            self.server.downloads.release()

    def value(self, name):
        cookies = http.cookies.SimpleCookie()
        try:
            cookies.load(self.headers.get('Cookie', ''))
        except http.cookies.CookieError:
            return ''
        return cookies[name].value if name in cookies else ''

    def callback(self, db, params, setup):
        headers = [('Set-Cookie', account.cookie(account.FLOW, '', 0))]
        try:
            dest, cookie = account.finish(db, setup, self.value(account.FLOW), params.get('state'),
                                          params.get('code'), getattr(self.server, 'provider', None),
                                          lambda: email_login.signup(db, self.headers.get('X-Ath-Client')))
            if cookie:
                headers.append(('Set-Cookie', cookie))
            target = account.HOME + '#' + dest
        except (Problem, http.client.HTTPException) as error:
            target = account.HOME + '#login-error/' + getattr(error, 'code', 'provider')
        return self.reply(b'', 303, headers + [('Location', target)])

    def read(self, db, path, query):
        if path in ('/callback', '/registered'):
            return self.callback(db, query, path == '/registered')
        if path == '/feed':
            # Anonymous public metadata only. Never attach a cookie identity.
            # State and owner selectors are deliberately not forwarded.
            args = {'feed': 'workshop', 'format': 'editor', 'page': query.get('page', '1'), 'size': '24'}
            return self.reply(catalog.listing(db, None, args), headers=[('Access-Control-Allow-Origin', '*')])
        key = self.value(account.SESSION)
        user = account.account(db, key)
        uid = user['id'] if user else None
        if path.startswith('/admin/'):
            return self.reply(dashboard.read(db, user, path[len('/admin/'):], query))
        if path == '/notifications':
            need(user, 'auth', 401)
            return self.reply(inbox.listing(db, uid, query))
        if path == '/session':
            info = catalog.session(db, user, key)
            if user:
                info['user']['unread'] = inbox.unread(db, uid)
                info['user']['messageFilters'] = list(inbox.FILTERS)
                info['submissionReceipts'] = True
                info['templateEffects'] = MAX_TEMPLATE_EFFECTS
            if user and not user['blocked'] and (uid == account.OWNER or catalog.reviewer(db, uid)):
                info['user']['reviewer'] = uid != account.OWNER
                info['user']['queue'] = dashboard.tasks(db, uid)
                info['user']['selfReview'] = True
                info['user']['reviewDetails'] = True
            if email_login.CONFIG and not user:
                seconds = email_login.pending(db, self.value(email_login.FLOW))
                if seconds:
                    info['emailPending'] = seconds
            return self.reply(info)
        if path in ('/support/snapshot', '/support/theme'):
            return self.benefit(db, user, path)
        if path == '/comment-reports':
            return self.reply(discussion.reports(db, uid))
        match = re.fullmatch(r'/comments/([0-9a-z-]{1,32})', path)
        if match:
            return self.reply(discussion.listing(db, uid, match[1], query))
        match = re.fullmatch(r'/posts/([0-9]+)/review', path)
        if match:
            return self.reply(catalog.review_detail(db, uid, catalog.number(match[1])))
        match = re.fullmatch(r'/submissions/([0-9a-f]{32})', path)
        if match:
            return self.reply(catalog.receipt(db, uid, match[1]))
        if path == '/posts':
            return self.reply(catalog.listing(db, uid, query))
        match = re.fullmatch(r'/creators/(-?[0-9]+)', path)
        if match:
            return self.reply(catalog.profile(db, catalog.creator_id(match[1]), uid))
        match = re.fullmatch(r'/posts/([0-9]+)(?:/(image|recipe|project))?', path)
        if not match:
            raise Problem(404, 'missing')
        pid, op = catalog.number(match[1]), match[2]
        row = catalog.get_row(db, pid, uid)
        if op:
            if 'v' in query:
                need(catalog.number(query['v']) == row['version'], 'changed', 409)
            payload = catalog.asset(db, pid, uid, op)
            if op == 'image':
                return self.reply(payload, mime='image/png')
            ext = 'athumb' if op == 'project' else 'atw'
            headers = [('Content-Disposition', f'attachment; filename="AThumbNail-{pid}.{ext}"')]
            return self.reply(payload, mime='application/octet-stream', headers=headers)
        return self.reply(catalog.card(db, row, uid, True))

    def write(self, db, path):
        if path == '/desktop/read':
            origins = self.headers.get_all('Origin') or []
            need(len(origins) == 1 and origins[0] in desktop_access.ORIGINS, 'origin', 403)
            self.desktop_origin = origins[0]
            need(not self.headers.get('Cookie') and self.headers.get_content_type() == 'text/plain' and
                 not self.headers.get('Transfer-Encoding'), 'invalid', 400)
            length = self.headers.get('Content-Length', '')
            need(len(self.headers.get_all('Content-Length', [])) == 1 and re.fullmatch('[1-9][0-9]{0,2}', length)
                 and int(length) <= 256, 'size', 413)
            return self.reply(desktop_access.read(db, unpack(self.rfile.read(int(length)))))
        need(self.headers.get_all('Origin') == [account.ORIGIN] and
             self.headers.get('Sec-Fetch-Site', 'same-origin') == 'same-origin', 'origin', 403)
        need(self.headers.get_content_type() == 'application/json' and not self.headers.get('Transfer-Encoding'),
             'invalid', 415)
        length = self.headers.get('Content-Length', '')
        need(len(self.headers.get_all('Content-Length', [])) == 1 and re.fullmatch('[0-9]{1,8}', length)
             and 0 < int(length) <= MAX_REQUEST, 'size', 413)
        key = self.value(account.SESSION)
        user = account.account(db, key)
        login = path in ('/login', '/setup')
        email = path in ('/email/send', '/email/verify')
        if email:
            need(email_login.CONFIG, 'setup', 409)
            need(not user, 'signedIn', 409)
            need(int(length) <= 1024, 'size', 413)
        elif not login:
            uid = account.protect(user, key, self.headers.get('X-Ath-CSRF'))
            if path.startswith('/admin/'):
                need(uid == account.OWNER, 'forbidden', 403)
                need(int(length) <= 256, 'size', 413)
        raw = self.rfile.read(int(length))
        need(len(raw) == int(length))
        data = unpack(raw)
        if path == '/desktop/code':
            return self.reply(desktop_access.issue(db, user, key, data))
        if path == '/admin/reviewers':
            return self.reply(dashboard.set_reviewer(db, user, data))
        if path == '/notifications/read':
            return self.reply(inbox.mark(db, uid, data))
        if email:
            client = self.headers.get('X-Ath-Client')
            if path == '/email/send':
                cookie = email_login.send(db, data.get('email'), client)
                return self.reply({}, headers=[('Set-Cookie', cookie)])
            cookie = email_login.verify(db, data.get('email'), data.get('code'),
                                        self.value(email_login.FLOW), client)
            return self.reply({}, headers=[('Set-Cookie', cookie),
                                           ('Set-Cookie', account.cookie(email_login.FLOW, '', 0))])
        if login:
            result, cookie = account.start(db, path == '/setup', data.get('next', ''))
            return self.reply(result, headers=[('Set-Cookie', cookie)])
        if path == '/logout':
            return self.reply({}, headers=[('Set-Cookie', account.logout(db, key))])
        if path == '/profile':
            return self.reply(catalog.edit_profile(db, user, data))
        if path == '/support/code':
            return self.reply(support.issue(db, user))
        match = re.fullmatch(r'/comments/([0-9a-z-]{1,32})', path)
        if match:
            return self.reply(discussion.comment(db, user, match[1], data))
        match = re.fullmatch(r'/posts/([0-9]+)/attachment', path)
        if match:
            return self.reply(discussion.attachment(db, user, catalog.number(match[1]), data))
        match = re.fullmatch(r'/creators/(-?[0-9]+)/follow', path)
        if match:
            return self.reply(catalog.toggle_follow(db, user, catalog.creator_id(match[1]), data.get('on')))
        if path == '/posts':
            return self.reply(catalog.save(db, user, data), 201)
        match = re.fullmatch(r'/posts/([0-9]+)(/action)?', path)
        if match:
            op = catalog.transition if match[2] else catalog.save
            return self.reply(op(db, user, catalog.number(match[1]), data) if match[2] else
                              op(db, user, data, catalog.number(match[1])))
        raise Problem(404, 'missing')

    def handle_api(self):
        self.desktop_origin = None
        try:
            url = urllib.parse.urlsplit(self.path)
            need(not url.netloc and not url.scheme and not url.fragment and len(self.path) <= 2048)
            with closing(catalog.connect(self.server.database)) as db:
                if self.command == 'GET':
                    if url.path not in ('/callback', '/registered'):
                        db.execute('BEGIN')  # one read snapshot, including visibility checks
                    return self.read(db, url.path, parameters(url.query))
                need(not url.query)
                return self.write(db, url.path)
        except Problem as error:
            self.reply({'error': error.code}, error.status)
        except (TimeoutError, ConnectionError):
            self.close_connection = True
        except (ValueError, RecursionError, TypeError, OverflowError):
            self.reply({'error': 'invalid'}, 400)
        except sqlite3.Error:
            self.reply({'error': 'storage'}, 503)
        except Exception:
            self.reply({'error': 'unavailable'}, 500)

    do_GET = do_POST = handle_api


class Server(ThreadingHTTPServer):
    daemon_threads = False
    request_queue_size = 32
    slots = threading.BoundedSemaphore(8)
    downloads = threading.BoundedSemaphore(2)

    def process_request(self, request, address):
        if not self.slots.acquire(timeout=1):
            return self.shutdown_request(request)
        request.settimeout(15)
        super().process_request(request, address)

    def process_request_thread(self, *args):
        try:
            super().process_request_thread(*args)
        finally:
            self.slots.release()

    def handle_error(self, *args):
        # No tracebacks with user content in the journal.
        pass


def main():
    if os.environ.get('LISTEN_PID') != str(os.getpid()) or os.environ.get('LISTEN_FDS') != '1':
        raise SystemExit('Private systemd socket required')
    os.umask(0o077)
    connection = socket.socket(fileno=3)
    if connection.family != socket.AF_UNIX:
        raise SystemExit('Private Unix socket required')
    dbfile = Path(os.environ['STATE_DIRECTORY']) / 'community.sqlite3'
    catalog.init(dbfile)
    with closing(catalog.connect(dbfile)) as db:
        email_login.start(db)
    support.start(dbfile)
    Server.address_family = socket.AF_UNIX
    with Server('', Handler, bind_and_activate=False) as server:
        server.socket.close()
        server.socket = connection
        server.database = dbfile
        server.serve_forever()


if __name__ == '__main__':
    main()
