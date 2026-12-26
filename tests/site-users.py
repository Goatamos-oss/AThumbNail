"""Run with Python 3.10+. Set ATH_NGINX_PATH to test an actual nginx on loopback."""
import concurrent.futures
from contextlib import closing
import hashlib
import http.client
import importlib.util
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import threading
import time
from http.server import HTTPServer

ROOT = Path(__file__).resolve().parents[1]


def module(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


users = module('site-users')
installer = module('deploy-amos')


def request(port, path, headers=None, method='GET'):
    with closing(http.client.HTTPConnection('127.0.0.1', port, timeout=6)) as client:
        client.request(method, '/athumbnail/' + path, headers=headers or {})
        response = client.getresponse()
        return response.status, response.read(), response.getheader('Set-Cookie', '').split(';')[0]


def site(work, binary):
    # Drive the production nginx fragment, using isolated local ports in place
    # of the Linux system socket. Nothing in this test contacts the live site.
    class Counter(HTTPServer):
        request_queue_size = 64

    class Handler(users.Handler):
        def do_GET(self):
            assert not self.headers.get('Cookie')
            assert not self.headers.get('User-Agent')
            assert not self.headers.get('Referer')
            assert 'private' not in self.path
            super().do_GET()

    with Counter(('127.0.0.1', 0), Handler) as server:
        filename = work / 'state.sqlite3'
        ready = threading.Event()

        def serve():
            with closing(users.Users(filename)) as db:
                server.users = db
                ready.set()
                server.serve_forever(poll_interval=0.05)

        thread = threading.Thread(target=serve, daemon=True)
        thread.start()
        assert ready.wait(3)
        with socket.socket() as candidate:
            candidate.bind(('127.0.0.1', 0))
            port = candidate.getsockname()[1]
        (work / 'logs').mkdir()
        (work / 'temp').mkdir()
        tree = work / 'current' / 'athumbnail'
        (tree / 'downloads').mkdir(parents=True)
        (tree / 'editor').mkdir()
        (tree / 'index.html').write_bytes(b'<a href="editor/" id="editor">Editor</a>'
                                           b'<a href="downloads/AThumbNail-0.6.12-win-x64.exe" download id="win">Win</a>')
        (tree / 'editor' / 'index.html').write_bytes(b'editor')
        (tree / 'editor' / 'app.js').write_bytes(b'script')
        file = 'downloads/AThumbNail-0.6.12-win-x64.exe'
        (tree / file).write_bytes(b'EXE payload')
        (tree / (file + '.sha256')).write_bytes(b'checksum')
        routes = installer.user_routes(installer.ROUTES).replace('__BASE__', work.as_posix())
        routes = routes.replace('unix:/run/athumbnail-users.sock:', '127.0.0.1:' + str(server.server_port))
        cfg = 'worker_processes 1;\nerror_log logs/error.log info;\nevents {}\nhttp { access_log off; types { text/html html; }\n'
        cfg += 'server { listen 127.0.0.1:' + str(port) + ';\n' + routes + '\n}\n}\n'
        (work / 'test.conf').write_text(cfg, encoding='utf-8')
        cmd = [binary, '-p', work.as_posix() + '/', '-c', 'test.conf', '-g', 'daemon off; master_process off;']
        proc = subprocess.Popen(cmd, cwd=work, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        try:
            for _ in range(100):
                if proc.poll() is not None:
                    raise AssertionError(proc.stdout.read())
                try:
                    if request(port, '')[0] == 200:
                        break
                except ConnectionError:
                    time.sleep(0.03)
            mode = {'Sec-Fetch-Mode': 'navigate', 'User-Agent': 'browser', 'Referer': 'https://example.com/private'}

            def counter(expected, web=0, desktop=0):
                for _ in range(50):
                    code, body, cookie = request(port, 'api/users', mode)
                    if code == 200 and json.loads(body) == dict(users=expected, active=web+desktop, web=web,
                                                                desktop=desktop, minutes=30):
                        return cookie
                    time.sleep(.03)
                raise AssertionError((expected, code, body[:150]))

            assert not counter(0)
            headers = dict(mode, Cookie='private=not-forwarded')
            assert request(port, '_record', headers)[0] == 404
            assert request(port, 'api/users', headers, 'POST')[0] == 405
            assert request(port, 'editor/app.js', headers)[0] == 200
            assert request(port, file + '.sha256', headers)[0] == 200
            assert request(port, file, headers, 'HEAD')[0] == 200
            assert request(port, file)[::2] == (200, '')
            assert request(port, file.replace('0.6.12', '0.9.5'), headers)[0] == 404
            assert request(port, 'editor/', {**headers, 'Sec-Purpose': 'prefetch'})[1:] == (b'editor', '')
            assert request(port, 'editor/index.html', {**headers, 'Sec-Fetch-Mode': 'cors'})[1:] == (b'editor', '')
            assert request(port, 'editor/', {**headers, 'Sec-Fetch-Dest': 'iframe'})[1:] == (b'editor', '')
            assert request(port, file, {**headers, 'X-AThumbNail-Probe': '1'})[::2] == (200, '')
            for signal in ({'Sec-GPC': '1'}, {'DNT': '1'}, {'Cookie': 'ath_count=off'},
                           {'Cookie': 'ath_count=off; ath_browser=' + 'd' * 32}):
                for path in ('api/users', 'editor/', file):
                    assert request(port, path, {**mode, **signal})[::2] == (200, 'ath_browser=')
            assert not counter(0)
            status, body, a = request(port, 'editor/?private', headers)
            assert (status, body) == (200, b'editor') and a.startswith('ath_browser=') and len(a.split('=')[1]) == 32
            headers = dict(mode, Cookie=a + '; private=not-forwarded')
            counter(1)
            assert request(port, file + '?v=private', headers)[:2] == (200, b'EXE payload')
            with concurrent.futures.ThreadPoolExecutor(4) as pool:
                assert all(status == 200 for status, _, _ in pool.map(
                    lambda _: request(port, 'editor/', headers), range(12)))
            counter(1)
            status, out, new = request(port, file, {**mode, 'Sec-Fetch-Mode': 'no-cors'})
            assert status == 200 and out == b'EXE payload' and new and new != a
            counter(2)
            assert request(port, file, dict(mode, Cookie=new, Range='bytes=1-3'))[0] == 206
            counter(2)
            status, _, direct = request(port, 'editor/', mode)
            assert status == 200 and direct not in ('', a, new)
            counter(3)
            origin = 'http://127.0.0.1:' + str(port)
            headers2 = {**headers, 'Origin': origin, 'Sec-Fetch-Site': 'same-origin'}
            assert request(port, 'api/activity', headers2)[0] == 405
            for bad in ({'Origin': origin + '.other'}, {'Sec-Fetch-Site': 'cross-site'}):
                assert request(port, 'api/activity', {**headers2, **bad}, 'POST')[0] == 403
            for skip in ({'Sec-GPC': '1'}, {'DNT': '1'}, {'Cookie': a + '; ath_count=off'},
                         {'Cookie': 'ath_browser=' + 'e'*32}, {'X-AThumbNail-Probe': '1'}):
                assert request(port, 'api/activity', {**headers2, **skip}, 'POST')[0] == 204
            counter(3)
            # No form field, query, IP, client name or arbitrary header is forwarded.
            for _ in range(3):
                assert request(port, 'api/activity?private', {**headers2, 'X-Ath-Forget': '1'}, 'POST')[0] == 204
            counter(3, web=1)
            device = {'X-Ath-Session': a.split('=')[1]}
            for invalid in ({'Origin': origin}, {'Cookie': a}):
                assert request(port, 'api/desktop-active', {**device, **invalid}, 'POST')[0] == 403
            for _ in range(2):
                assert request(port, 'api/desktop-active', device, 'POST')[0] == 204
            counter(3, web=1, desktop=1)
            assert request(port, 'api/users', {**headers, 'Cookie': a+'; ath_count=off'})[2] == 'ath_browser='
            counter(3, desktop=1)
            assert request(port, 'api/desktop-active', {**device, 'X-Ath-Forget': '1'}, 'POST')[0] == 204
            counter(3)
            expected = 3
            if os.environ.get('ATH_TEST_COUNTER_BROWSER'):
                subprocess.run(['node', str(ROOT / 'tests' / 'user-count-browser.cjs'), str(port)],
                               check=True, timeout=45)
                expected += 2
                counter(expected)
            server.shutdown()
            thread.join(timeout=3)
            server.server_close()
            assert request(port, file, headers)[1] == b'EXE payload'
            assert request(port, 'editor/', headers)[1] == b'editor'
            with closing(users.Users(filename)) as db:
                assert db.count() == expected
            print('PASS nginx mirror, editor and download, no duplicate counts, no credentials, optional service outage')
        except BaseException:
            err = work / 'logs' / 'error.log'
            if err.exists():
                print(err.read_text(errors='replace')[-950:])
            raise
        finally:
            if thread.is_alive():
                server.shutdown()
            if proc.poll() is None:
                proc.terminate()
                proc.wait(5)
            proc.stdout.close()


with tempfile.TemporaryDirectory() as temporary:
    root = Path(temporary)
    identity = 'eab312b1a63f48a8aed0de251862a7c0'
    with closing(users.Users(root / 'users.sqlite3')) as db:
        assert db.count() == 0
        for invalid in ['', 'abc', identity + 'x', 'z' * 32, '0' * 300]:
            assert not db.visit(invalid)
        for _ in range(10):
            assert db.visit(identity)
        assert db.count() == 1
        assert db.conn.execute('SELECT digest FROM visits').fetchone()[0] == hashlib.sha256(bytes.fromhex(identity)).digest()
    assert identity.encode() not in (root / 'users.sqlite3').read_bytes()
    with closing(users.Users(root / 'users.sqlite3')) as db:
        assert db.count() == 1
    tick = [1.]
    with closing(users.Users(root / 'users.sqlite3', clock=lambda: tick[0])) as db:
        db.pulse('web', 'd'*32)
        db.pulse('web', identity)
        db.pulse('desktop', identity)
        assert db.public() == dict(users=1, web=1, desktop=1, active=2, minutes=30)
        tick[0] += 900
        db.pulse('web', identity)
        tick[0] += 899
        assert db.public()['active'] == 2
        tick[0] += 1
        assert db.public()['web'] == db.public()['active'] == 1
        tick[0] += 900
        assert not db.public()['active']
        assert db.conn.total_changes == 0
    print('PASS browser deduplication, desktop isolation, RAM expiry and digest-only storage')
    if binary := os.environ.get('ATH_NGINX_PATH'):
        site(root, binary)
