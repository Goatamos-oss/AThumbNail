"""Local-only HTTP integration checks using a non-network identity provider."""
import base64
import http.client
import json
import os
import secrets
import struct
import sys
import tempfile
import threading
import unittest
import urllib.parse
import zlib
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from community import account, catalog, wire, server


def image(color=101):
    def chunk(key, v):
        return struct.pack('>I', len(v)) + key + v + struct.pack('>I', zlib.crc32(key + v))
    raw = (wire.PNG + chunk(b'IHDR', struct.pack('>IIBBBBB', 64, 36, 8, 2, 0, 0, 0)) +
           chunk(b'tEXt', b'Author\x00private metadata') +
           chunk(b'IDAT', zlib.compress((b'\x00' + bytes([color, 58, 208]) * 64) * 36)) +
           chunk(b'IEND', b''))
    return 'data:image/png;base64,' + base64.b64encode(raw).decode()


def post(state='pending', idx=1, **kw):
    return {'kind': 'cover', 'title': '黄昏山谷', 'caption': '从山崖望向峡谷', 'tags': ['风景', '冒险'],
            'state': state, 'consent': True, 'image': image(idx), **kw}


class Provider:
    """Return fixtures only to the HTTP server created by this test."""
    def __init__(self):
        self.users = {}

    def __call__(self, url, payload=None, bearer=None):
        if url.startswith('https://api.github.com/app-manifests/'):
            return dict(client_id='UNIT_ONLY', client_secret='UNIT_SECRET', permissions={},
                        owner=dict(id=account.OWNER if 'correct' in url else 333))
        if url == 'https://github.com/login/oauth/access_token':
            assert len(payload['code_verifier']) == 43
            assert payload['redirect_uri'] == account.CALLBACK
            assert payload['client_id'] == 'UNIT_ONLY'
            if payload['code'] == 'notvalid':
                return {'error': 'bad_verification_code'}
            return {'access_token': payload['code']}
        assert url == 'https://api.github.com/user'
        return self.users[bearer]


class Browser:
    def __init__(self, api):
        self.api = api
        self.cookies = {}
        self.csrf = ''
        self.last = {}

    def call(self, url, data=None, status=200, headers=None):
        c = http.client.HTTPConnection(*self.api.server_address, timeout=4)
        h = {'Cookie': '; '.join(f'{k}={v}' for k, v in self.cookies.items())}
        if data is not None:
            h.update({'Origin': account.ORIGIN, 'X-Ath-CSRF': self.csrf, 'Content-Type': 'application/json'})
        c.request('POST' if data is not None else 'GET', url,
                  json.dumps(data) if data is not None else None, {**h, **(headers or {})})
        response = c.getresponse()
        self.last = dict(response.getheaders())
        for name, value in response.getheaders():
            if name == 'Set-Cookie':
                assert all(i in value for i in ['SameSite=Lax', 'Secure', 'HttpOnly', 'Path=' + account.API])
                k, v = value.split(';')[0].split('=', 1)
                self.cookies[k] = v
        b = response.read()
        c.close()
        assert response.status == status, (url, status, response.status, b[:200])
        return json.loads(b) if b and response.getheader('Content-Type').startswith('application/json') else b

    def login(self, uid, name='Tester'):
        link = self.call('/login', {'next': 'mine'})['url']
        params = urllib.parse.parse_qs(urllib.parse.urlsplit(link).query)
        assert 'scope' not in params and params['code_challenge_method'] == ['S256']
        code = secrets.token_hex(12)
        self.api.provider.users[code] = {'type': 'User', 'id': uid, 'login': name}
        self.call('/callback?code=' + code + '&state=' + params['state'][0], status=303)
        assert self.last['Location'] == account.HOME + '#mine'
        info = self.call('/session')
        self.csrf = info['csrf']
        return info['user']


class CommunityTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, ATH_GITHUB_CLIENT_SECRET='UNIT_SECRET', ATH_GITHUB_CLIENT_ID='UNIT_ONLY')
        env.start()
        self.addCleanup(env.stop)
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.api = server.Server(('127.0.0.1', 0), server.Handler)
        self.api.provider = Provider()
        self.api.database = Path(self.folder.name) / 'qa.db'
        catalog.init(self.api.database)
        self.thread = threading.Thread(target=self.api.serve_forever, args=(.02,))
        self.thread.start()
        self.addCleanup(self.stop)
        self.guest, self.a, self.b, self.mod = (Browser(self.api) for _ in range(4))

    def stop(self):
        self.api.shutdown()
        self.api.server_close()
        self.thread.join()

    def test_one_app_and_owner(self):
        os.environ['ATH_GITHUB_CLIENT_ID'] = ''
        self.assertFalse(self.a.call('/session')['configured'])
        self.a.call('/login', {}, 409)
        for label, expected in [('invalid', '#login-error/owner'), ('correct', '#ready')]:
            data = self.a.call('/setup', {})
            self.assertEqual(data['manifest']['default_permissions'], {})
            self.assertEqual(data['manifest']['default_events'], [])
            self.assertEqual(data['manifest']['url'], 'https://amosgame.com/athumbnail/community/')
            self.assertEqual(data['manifest']['hook_attributes'], {
                'active': False, 'url': 'https://amosgame.com/athumbnail/api/community/webhook'})
            self.assertEqual(data['manifest']['redirect_url'], account.SETUP_CALLBACK)
            self.assertEqual(data['manifest']['callback_urls'], [account.CALLBACK])
            params = urllib.parse.urlsplit(data['url']).query
            self.a.call('/registered?code=' + label + '&' + params, status=303)
            self.assertTrue(self.a.last['Location'].endswith(expected))
        self.a.call('/setup', {}, 409)
        self.assertTrue(self.a.call('/session')['configured'])
        self.assertFalse(self.a.login(99, 'Goatamos-oss')['official'])
        self.assertTrue(self.b.login(account.OWNER, 'renamed')['official'])

    def test_login_csrf_session_and_replay(self):
        self.a.call('/login', {}, 403, {'Origin': 'https://other.invalid'})
        self.a.call('/login', {'next': 'https://outside.invalid'}, 400)
        url = self.a.call('/login', {})['url']
        state = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)['state'][0]
        link = '/callback?code=notvalid&state=' + state
        old = dict(self.a.cookies)
        self.b.call(link, status=303)
        self.assertTrue(self.b.last['Location'].endswith('/state'))
        self.a.call(link, status=303)
        self.assertTrue(self.a.last['Location'].endswith('/denied'))
        self.a.cookies = old
        self.a.call(link, status=303)
        self.assertTrue(self.a.last['Location'].endswith('/state'))
        self.a.login(77)
        self.a.call('/posts', post(), 403, {'X-Ath-CSRF': ''})
        self.a.call('/posts', post(), 403, {'Origin': 'null'})
        self.a.call('/posts', post(), 415, {'Content-Type': 'text/plain'})
        self.a.call('/profile', {'name': 'Star', 'bio': '草地'})
        self.assertEqual(self.a.login(77, 'NewName')['name'], 'Star')
        self.assertEqual(self.guest.call('/creators/77')['login'], 'NewName')
        snap = dict(self.a.cookies)
        self.a.call('/logout', {})
        self.a.cookies = snap
        self.assertIsNone(self.a.call('/session')['user'])
        with catalog.connect(self.api.database) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM accounts').fetchone()[0], 1)
        db.close()

    def test_privacy_review_feed_and_recall(self):
        self.guest.call('/posts', post(), 401)
        self.guest.call('/posts?feed=mine', status=401)
        self.a.login(7)
        self.b.login(9)
        self.mod.login(account.OWNER)
        draft = self.a.call('/posts', post('draft'), 201)
        url = '/posts/' + str(draft['id'])
        for x in [self.b, self.guest, self.mod]:
            x.call(url, status=404)
            x.call(url + '/image', status=404)
        self.b.call('/posts?feed=review', status=403)
        self.b.call('/posts?feed=reports', status=403)
        self.guest.call('/posts?feed=reports', status=401)
        self.assertFalse(self.mod.call('/posts?feed=review')['total'])
        self.a.call(url + '/action', {'action': 'submit', 'version': 1, 'consent': True})
        self.assertEqual(self.mod.call('/posts?feed=review')['total'], 1)
        self.guest.call(url, status=404)
        self.a.call(url + '/action', {'action': 'pick', 'version': 2}, 403)
        self.mod.call(url + '/action', {'action': 'pick', 'version': 1}, 409)
        self.mod.call(url + '/action', {'action': 'pick', 'version': 2})
        self.b.call(url + '/action', {'action': 'unfeature', 'version': 3}, 403)
        self.assertEqual(self.guest.call('/posts?feed=featured')['total'], 1)
        self.assertEqual(self.guest.call('/posts?q=' + urllib.parse.quote('冒险 黄昏'))['total'], 1)
        self.assertNotIn(b'metadata', self.guest.call(url + '/image'))
        self.guest.call(url + '/project', status=404)
        self.guest.call(url + '/recipe', status=404)
        self.assertEqual(self.guest.call('/feed')['total'], 0)
        self.assertEqual(self.guest.last.get('Access-Control-Allow-Origin'), '*')
        self.b.call(url + '/action', {'action': 'delete', 'version': 3}, 403)
        self.b.call(url, post(version=3), 403)
        for action in ['like', 'like', 'save']:
            self.b.call(url + '/action', {'action': action, 'version': 3, 'on': True})
        self.assertEqual(self.guest.call(url)['likes'], 1)
        self.assertNotIn('Access-Control-Allow-Origin', self.guest.last)
        self.assertEqual(self.b.call('/posts?feed=saved')['total'], 1)
        self.b.call('/creators/7/follow', {'on': True})
        self.assertEqual(self.b.call('/posts?feed=following')['total'], 1)
        self.b.call(url + '/action', {'action': 'report', 'version': 3, 'reason': '请检查'})
        self.assertEqual(self.mod.call('/posts?feed=reports')['total'], 1)
        self.assertNotIn('reports', self.a.call(url))
        self.mod.call(url + '/action', {'action': 'return', 'version': 3, 'reason': '请修改'})
        self.guest.call(url + '/image', status=404)
        self.assertEqual(self.a.call(url)['note'], '请修改')
        self.assertEqual(self.b.call('/posts?feed=saved')['total'], 0)
        self.a.call(url, post(version=4, title='重投'), 200)
        self.a.call(url + '/action', {'action': 'withdraw', 'version': 5})
        self.a.call(url + '/action', {'action': 'delete', 'version': 6})
        self.a.call(url, status=404)

    def test_projects_and_workshop(self):
        self.a.login(11)
        self.mod.login(account.OWNER)
        template = {'type': 'template', 'name': 'scene', 'desc': '', 'version': 1,
                    'data': {'version': 1, 'light': {}, 'army': {}, 'background': {'kind': 'empty'},
                             'actors': [], 'fx': [], 'labels': []}}
        code = wire.pack_recipe(template)
        pkt = post(kind='template', code=code, share=True)
        self.a.call('/posts', {**pkt, 'share': False}, 400)
        self.a.call('/posts', {**pkt, 'kind': 'block'}, 400)
        entry = self.a.call('/posts', pkt, 201)
        self.a.call('/posts', pkt, 409)
        self.assertFalse(self.guest.call('/feed')['items'])
        url = '/posts/' + str(entry['id'])
        self.guest.call(url + '/project', status=404)
        self.mod.call(url + '/action', {'action': 'publish', 'version': 1})
        self.assertEqual(self.guest.call('/feed')['items'][0]['code'], code)
        self.assertEqual(self.guest.call('/posts?feed=projects')['total'], 1)
        self.assertEqual(json.loads(self.guest.call(url + '/project'))['project'], template['data'])
        self.assertEqual(self.guest.call(url + '/recipe').decode(), code)
        self.a.call(url + '/action', {'action': 'withdraw', 'version': 2})
        self.guest.call(url + '/recipe', status=404)
        template['data']['labels'] = [{'id': 'thing', 'file': 'x'}]
        self.a.call('/posts', {**pkt, 'code': wire.pack_recipe(template)}, 400)
        self.a.call('/posts', {**pkt, 'code': code[:-4]}, 400)

    def test_validation_and_quota(self):
        self.a.login(25)
        self.a.call('/posts', post(title='<script>'), 400)
        self.a.call('/posts', post('published'), 400)
        self.a.call('/posts', post(image='data:image/svg+xml,abc'), 400)
        self.a.call('/posts', post(image=image()[:-12]), 400)
        self.a.call('/posts', post(consent=False), 400)
        for i in range(3):
            item = self.a.call('/posts', post(idx=i), 201)
            self.a.call('/posts/%s/action' % item['id'], {'action': 'delete', 'version': 1})
        self.a.call('/posts', post(), 429)
        self.a.call('/posts', post('draft'), 201)


if __name__ == '__main__':
    unittest.main(verbosity=2)
