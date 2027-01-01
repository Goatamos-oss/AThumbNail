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
        public = self.guest.call('/posts')['items'][0]
        self.assertEqual((public['comments'], public['saves'], public['likes']), (0, 1, 1))
        self.assertFalse(public['saved'] or public['liked'])
        self.assertTrue(self.b.call(url)['saved'])
        self.assertEqual(self.b.call(url + '/action', {'action': 'save', 'version': 3, 'on': False})['saves'], 0)
        self.assertEqual(self.b.call(url + '/action', {'action': 'save', 'version': 3, 'on': True})['saves'], 1)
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

    def test_discussion(self):
        self.a.login(11, 'Creator')
        self.b.login(12, 'Reader')
        self.mod.login(account.OWNER)
        other = Browser(self.api)
        other.login(15, 'Other')
        pid = self.a.call('/posts', post(), 201)['id']
        url, comments = '/posts/' + str(pid), '/comments/' + str(pid)
        sample = '/comments/snowbound'
        self.a.call(comments, {'body': 'no draft comments'}, 404)
        self.guest.call(comments, status=404)
        self.mod.call(url + '/action', {'action': 'publish', 'version': 1})
        self.guest.call(comments, {'body': 'No'}, 401)
        self.b.call(comments, {'body': 'No'}, 403, {'X-Ath-CSRF': 'bad'})
        self.b.call(comments, {'body': 'No'}, 403, {'Origin': 'https://foreign.invalid'})
        for invalid in ('  ', '\u200b', '<script>', 'x'*501, 'x\n'*14, None):
            self.b.call(comments, {'body': invalid}, 400)
        self.b.call('/comments/phony-sample', {'body': 'no'}, 404)
        first = self.b.call(comments, {'body': ' 镜头位置\n很有趣！ ', 'author': account.OWNER})
        self.assertEqual(first['author']['id'], 12)
        self.assertEqual(first['body'], '镜头位置\n很有趣！')
        self.b.call(comments, {'body': first['body']}, 409)
        second = self.a.call(comments, {'body': '谢谢！'})
        self.assertTrue(second['creator'])
        page = self.guest.call(comments + '?size=1')
        self.assertEqual(page['total'], 2)
        self.assertEqual(self.guest.call('/posts')['items'][0]['comments'], page['total'])
        self.assertFalse(page['items'][0]['deletable'])
        self.assertEqual(self.guest.call(comments + '?before=' + str(page['before']))['items'][0]['id'], first['id'])
        remove = {'action': 'delete', 'id': first['id']}
        other.call(comments, remove, 403)
        self.a.call(sample, remove, 404)
        other.call(comments, {**remove, 'action': 'report', 'reason': 'Private note'})
        self.guest.call('/comment-reports', status=401)
        self.a.call('/comment-reports', status=403)
        self.assertNotIn('Private note', str(self.a.call(comments)))
        self.assertEqual(self.mod.call('/comment-reports')['items'][0]['reports'], ['Private note'])
        self.mod.call(comments, {**remove, 'action': 'dismiss'})
        self.assertFalse(self.mod.call('/comment-reports')['items'])
        self.a.call(comments, remove)
        self.assertEqual(self.guest.call(url)['comments'], 1)
        note = self.a.call(sample, {'body': '示例也能评论'})
        self.b.call(sample, {'action': 'delete', 'id': note['id']}, 403)
        self.a.call(sample, {'action': 'delete', 'id': note['id']})
        self.a.call(url + '/action', {'action': 'withdraw', 'version': 2})
        self.guest.call(comments, status=404)
        self.b.call(comments, {'body': 'No'}, 404)
        self.a.call(url + '/action', {'action': 'delete', 'version': 3})
        self.mod.call(comments, status=404)
        for i in range(6):
            other.call(sample, {'body': 'reply ' + str(i)})
        other.call(sample, {'body': 'Slow down'}, 429)

    def test_attach_without_unpublishing(self):
        self.a.login(11)
        self.b.login(12)
        self.mod.login(account.OWNER)
        def code(title):
            return wire.pack_recipe(dict(type='template', name=title, desc='', version=1,
                data=dict(version=1, light={}, army={}, background={'kind': 'empty'}, actors=[], fx=[], labels=[])))
        entry = self.a.call('/posts', post(), 201)
        url = '/posts/' + str(entry['id'])
        files = url + '/attachment'
        send = dict(version=2, action='submit', consent=True, share=True, code=code('one'))
        self.a.call(files, {**send, 'version': 1}, 409)
        self.mod.call(url + '/action', {'action': 'pick', 'version': 1})
        original = self.guest.call(url + '/image')
        self.guest.call(files, send, 401)
        self.b.call(files, send, 403)
        self.mod.call(files, send, 403)
        self.a.call(files, {**send, 'code': '{"format":"athumbnail"}'}, 400)
        self.a.call(files, {**send, 'share': False}, 400)
        self.a.call(files, {**send, 'version': 1}, 409)
        self.a.call(files, send)
        self.a.call(files, send, 409)
        self.assertNotIn('attachment', self.guest.call(url))
        self.assertNotIn('attachment', self.b.call(url))
        self.assertEqual(self.mod.call('/posts?feed=review')['total'], 1)
        self.guest.call(url + '/project', status=404)
        first = self.mod.call(url)['attachment']
        self.assertEqual(first['code'], send['code'])
        allow = dict(action='approve', ticket=first['ticket'], version=2)
        self.a.call(files, allow, 403)
        self.b.call(files, allow, 403)
        self.a.call(files, {**allow, 'action': 'withdraw'})
        self.a.call(files, send)
        self.mod.call(files, allow, 409)
        allow['ticket'] = self.mod.call(url)['attachment']['ticket']
        self.mod.call(files, {**allow, 'action': 'return', 'reason': '请修改'})
        self.assertEqual(self.a.call(url)['attachment']['note'], '请修改')
        self.assertNotIn('attachment', self.guest.call(url))
        self.a.call(files, send)
        allow['ticket'] = self.mod.call(url)['attachment']['ticket']
        self.mod.call(files, allow)
        self.assertTrue(self.guest.call(url)['featured'])
        self.assertEqual(self.guest.call(url + '/image'), original)
        self.guest.call(url + '/recipe', status=401)
        self.assertEqual(self.a.call(url + '/recipe').decode(), send['code'])
        self.guest.call(url + '/project?v=2', status=409)
        self.guest.call(url + '/project?v=3', status=401)
        self.assertTrue(self.a.call(url + '/project?v=3'))
        self.a.call(files, {**send, 'version': 3}, 409)
        self.a.call(files, {**send, 'version': 3, 'code': code('two')})
        self.guest.call(url + '/recipe', status=401)
        self.assertEqual(self.a.call(url + '/recipe').decode(), send['code'])
        self.assertEqual(self.mod.call(url)['attachment']['code'], code('two'))
        self.a.call(url + '/action', {'action': 'withdraw', 'version': 3})
        self.assertNotIn('attachment', self.a.call(url))
        self.assertEqual(self.mod.call('/posts?feed=review')['total'], 0)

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
        self.assertNotIn('code',self.guest.call('/feed')['items'][0])
        self.assertNotIn('code',self.guest.call('/posts?feed=workshop&format=editor')['items'][0])
        self.assertNotIn('code',self.guest.call(url))
        self.assertTrue(self.guest.call(url)['locked'])
        self.guest.call(url+'/project',status=401)
        self.guest.call(url+'/recipe',status=401)
        self.b.login(12, 'Other')
        self.assertEqual(self.b.call(url)['code'],code)
        self.assertEqual(self.guest.call('/posts?feed=projects')['total'], 1)
        self.assertEqual(json.loads(self.b.call(url + '/project'))['project'], template['data'])
        self.assertEqual(self.b.call(url + '/recipe').decode(), code)
        self.a.call(url + '/action', {'action': 'withdraw', 'version': 2})
        self.guest.call(url + '/recipe', status=404)
        template['data']['labels'] = [{'id': 'thing', 'file': 'x'}]
        self.a.call('/posts', {**pkt, 'code': wire.pack_recipe(template)}, 400)
        slot = {'w': 1280, 'h': 720, 'color': '#a1Bb90'}
        template['data']['labels'] = [{'id': 'file', 'placeholder': slot}]
        template['data']['background']['placeholder'] = slot
        wire.recipe(wire.pack_recipe(template), 'template')
        for broken in ({'w': True}, {'w': 0}, {'color': '#000'}, {'w': 16384, 'h': 16384}, {'src': 'x'}):
            template['data']['labels'][0]['placeholder'] = {**slot, **broken}
            with self.assertRaises(wire.Problem):
                wire.recipe(wire.pack_recipe(template), 'template')
        template['data']['labels'] = []
        template['data']['background']['kind'] = 'plate'
        with self.assertRaises(wire.Problem):
            wire.recipe(wire.pack_recipe(template), 'template')
        self.a.call('/posts', {**pkt, 'code': code[:-4]}, 400)

    def test_shared_layers(self):
        self.assertTrue(self.guest.call('/session')['layerGroups'])
        item = dict(type='template', name='Groups', desc='', version=1,
                    data=dict(version=1, light={}, army={}, background={'kind': 'empty'},
                              actors=[dict(id='a')], fx=[dict(id='glow', uid='f')], labels=[]))
        inner = dict(id='lg-1', name='组 1', items=['a', 'f'], hidden=False)
        outer = dict(id='lg-2', name='组 2', items=['lg-1'], locked=True)
        def check(groups):
            item['data']['layerGroups'] = groups
            return wire.recipe(wire.pack_recipe(item), 'template')[1]
        self.assertEqual(check([inner, outer]), item)
        for groups in ([inner, dict(outer, items=['f'])], [dict(inner, items=['lg-2']), outer],
                       [dict(inner, items=['not-found'])], [dict(inner, locked=1)], [dict(inner, name='<tag>')],
                       [dict(id='lg-' + str(i), name='组', items=['lg-' + str(i-1)] if i else []) for i in range(9)]):
            with self.assertRaises(wire.Problem):
                check(groups)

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
