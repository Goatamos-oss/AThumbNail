"""Local-only integration. No provider calls, real orders, donations or real builds."""
import hashlib
import json
import os
import unittest
from unittest.mock import patch

import community_api as fixture
from community import account, appearance, catalog, support, wire


class SupportTests(unittest.TestCase):
    stop = fixture.CommunityTests.stop

    def setUp(self):
        fixture.CommunityTests.setUp(self)
        self.file = self.api.database.with_name('support.json')
        self.snapshot = self.file.with_name('AThumbNail-0.0.0-preview-win-x64.exe')
        self.sample = b'MZ' + b'test-only' * 18000
        self.snapshot.write_bytes(self.sample)
        self.settings = dict(
            enabled=True, creator='TEST_CREATOR', token='not-a-real-token', binding_key='ab'*32,
            home='https://afdian.com/a/EXAMPLE_ONLY', themes=True,
            colors=['#bcdef1', '#202931', '#14141a'], downloads=True,
            snapshot={'file': self.snapshot.name, 'sha256': hashlib.sha256(self.sample).hexdigest()})
        self.db = catalog.connect(self.api.database)
        self.addCleanup(self.db.close)
        self.t = 1800000000
        self.orders, self.sponsors = [], []
        self.calls = []

        def provider(kind, page):
            self.assertFalse(self.db.in_transaction)
            self.calls.append(kind)
            rows = self.orders if kind == 'order' else self.sponsors
            return dict(list=rows, total_page=1)

        for mock in (patch.object(support, 'CONFIG', self.config()), patch.object(support, 'query', provider),
                     patch.object(support, 'now', lambda: self.t)):
            mock.start()
            self.addCleanup(mock.stop)
        self.a.login(71, 'One')
        self.b.login(72, 'Two')

    def config(self, **overrides):
        self.file.write_bytes(wire.encode({**self.settings, **overrides}))
        self.file.chmod(0o600)
        return support.configuration(self.file)

    def pay(self, code, uid='donor1', order='paid01', months=1, plan='plan-001'):
        self.orders.insert(0, dict(out_trade_no=order, user_id=uid, plan_id=plan, total_amount='5.00',
                                   product_type=0, status=2, remark='thanks ' + code))
        self.sponsors[:] = [s for s in self.sponsors if s['user']['user_id'] != uid]
        self.sponsors.append(dict(user=dict(user_id=uid), last_pay_time=self.t,
                                  current_plan=dict(plan_id=plan, user_id='TEST_CREATOR', product_type=0,
                                                    expire_time=self.t+months*2592000)))
        return self.orders[0]

    def initial(self):
        code = self.a.call('/support/code', {})['code']
        self.assertRegex(code, support.TOKEN)
        self.pay(code)
        self.assertEqual(support.reconcile(self.db), 1)
        return code

    def test_private_appearance_pack(self):
        path = self.file.with_name('interface-pack.v1.json')
        example = dict(version=1, palettes={'sample':['#efffff','#163143','#214865']},
                       icons={'sample':['#202040','#feffcc']},
                       layouts={name:[12,20,12,32,95,10] for name in ('paper','pop','frost','end','ore')},
                       intro=[[50,50,100,50]]*3, internal='never-serialize')
        path.write_text(json.dumps(example))
        path.chmod(0o600)
        # Verify the entitlement boundary separately from the service's signing key.
        with patch.object(support, 'CONFIG', self.config(monthly_plan='plan-001')), \
             patch.object(appearance, 'grant', lambda uid, seconds: dict(owner=uid, seconds=seconds,
                          pack=support.CONFIG['interface'], signature='signed-by-dedicated-fixture')):
            self.assertNotIn('decoration', self.a.call('/session')['user'])
            self.initial()
            dec = self.a.call('/session')['user']['decoration']
            self.assertEqual(dec['owner'], 71)
            self.assertTrue(0 < dec['seconds'] <= 150)
            self.assertNotIn('internal', dec['pack'])
            self.assertNotIn('decoration', self.b.call('/session')['user'])
            self.assertNotIn('decoration', self.guest.call('/creators/71'))
            code = self.a.call('/desktop/code', {})['code'][4:]
            def desktop(op, token):
                return self.guest.call('/desktop/read', dict(action=op,token=token), 200,
                    {'Origin':'https://editor.athumbnail.invalid','Content-Type':'text/plain;charset=UTF-8'})
            grant = desktop('redeem', code)
            self.assertEqual(dec, grant['decoration'])
            self.assertIn('no-store', self.guest.last['Cache-Control'])
            self.assertEqual(dec,desktop('status',grant['token'])['decoration'])
            self.t += support.MAX_AGE+1
            self.assertNotIn('decoration', self.a.call('/session')['user'])
            self.assertNotIn('decoration', desktop('status',grant['token']))
        example['palettes']['sample'][1] = 'url(https://invalid.example/)'
        path.write_text(json.dumps(example))
        self.assertIsNone(support.interface_file(path))

    def test_defaults_and_provider_format(self):
        self.assertEqual(support.payload('abc', '123', dict(a=333), 1624339905)['sign'],
                         'a4acc28b81598b7e5d84ebdc3e91710c')
        self.assertIsNone(support.configuration(None))
        self.assertIsNone(self.config(enabled=False))
        with patch.object(support, 'CONFIG', None):
            self.assertNotIn('support', self.a.call('/session'))
            self.a.call('/support/code', {}, 404)
            self.a.call('/support/theme', status=404)
            self.a.call('/support/snapshot', status=404)
            self.a.call('/posts', fixture.post(video='BV17VCSzfEKP'), 403)
            support.reconcile(self.db)
        self.assertEqual(self.calls, [])
        self.assertNotIn('support', self.guest.call('/session'))
        self.assertIsNone(self.config(downloads=False)['preview'])
        self.assertIsNone(self.config(snapshot={'file': '../'+self.snapshot.name})['preview'])
        self.assertIsNone(self.config(snapshot={'file': self.snapshot.name, 'sha256': '0'*64})['preview'])
        self.assertIsNone(self.config(colors=['#abcdef', '#544afe', 'http://foo'])['theme'])
        with self.assertRaises(wire.Problem):
            self.config(home='https://test.invalid/')
        if os.name == 'posix':
            self.file.chmod(0o644)
            with self.assertRaises(wire.Problem):
                support.configuration(self.file)

    def test_client_flags_are_ignored_and_downloads_reauthorize(self):
        self.a.call('/profile', {'name': 'Artist', 'supporter': True, 'active': True, 'expires': 9999999999})
        self.assertNotIn('supporter', self.guest.call('/creators/71'))
        self.assertFalse(self.a.call('/session')['support']['active'])
        self.guest.call('/support/code', {}, 401)
        self.a.call('/support/code', {}, 403, headers={'X-Ath-CSRF': 'wrong'})
        self.a.call('/support/snapshot?active=1', status=403)
        self.a.call('/support/payment', {'paid': True, 'user': 71}, 404)
        self.a.call('/posts', fixture.post(video='BV17VCSzfEKP'), 403)
        self.initial()
        private = self.a.call('/session')
        self.assertTrue(private['support']['active'])
        self.assertTrue(private['user']['supporter'])
        self.assertEqual(private['support']['preview']['name'], self.snapshot.name)
        self.assertNotIn('support', self.guest.call('/creators/71'))
        self.assertTrue(self.guest.call('/creators/71')['supporter'])
        for secret in [self.settings['token'], self.settings['binding_key'], str(self.snapshot.parent), 'donor1']:
            self.assertNotIn(secret, json.dumps(private))
        for endpoint in ('/support/theme', '/support/snapshot'):
            self.guest.call(endpoint, status=401)
            self.b.call(endpoint, status=403)
            data = self.a.call(endpoint)
            self.assertIn('no-store', self.a.last['Cache-Control'])
            self.assertIn('attachment', self.a.last['Content-Disposition'])
            if endpoint.endswith('theme'):
                self.assertEqual(json.loads(data)['format'], 'AThumbNail.Theme')
            else:
                self.assertEqual(data, self.sample)
        self.snapshot.write_bytes(b'MZwrong')
        self.a.call('/support/snapshot', status=404)
        self.t += support.MAX_AGE
        self.a.call('/support/theme', status=403)
        self.assertNotIn('supporter', self.guest.call('/creators/71'))
        support.reconcile(self.db)
        self.assertTrue(self.a.call('/session')['support']['active'])
        with self.db:
            self.db.execute('UPDATE accounts SET blocked=1 WHERE id=71')
        self.a.call('/support/theme', status=403)

    def test_link_once_renew_and_expire(self):
        code = self.initial()
        expiry = self.a.call('/session')['support']['until']
        self.assertEqual(support.reconcile(self.db), 0)
        self.assertEqual(self.a.call('/session')['support']['until'], expiry)
        sql = '\n'.join(self.db.iterdump())
        for cleartext in [code, 'paid01', 'plan-001', 'donor1', 'thanks']:
            self.assertNotIn(cleartext, sql)
        self.a.call('/support/code', {}, 409)
        self.t += 180
        self.pay('', order='paid02', months=2)
        self.calls.clear()
        self.assertEqual(support.reconcile(self.db), 0)
        self.assertEqual(self.calls, ['sponsor'])
        self.assertEqual(self.a.call('/session')['support']['until'], self.t+5184000)
        self.sponsors[0]['current_plan']['expire_time'] = self.t+20
        support.reconcile(self.db)
        self.t += 20
        self.a.call('/support/snapshot', status=403)
        attempt = self.b.call('/support/code', {})['code']
        self.pay(attempt, order='paid03')
        self.assertEqual(support.reconcile(self.db), 0)
        self.assertTrue(self.a.call('/session')['support']['active'])
        self.assertFalse(self.b.call('/session')['support']['linked'])
        self.sponsors[0]['current_plan'] = {'name': ''}
        support.reconcile(self.db)
        self.assertFalse(self.a.call('/session')['support']['active'])
        self.assertTrue(self.a.call('/session')['support']['linked'])
        self.pay(attempt, uid='other', order='paid01')
        self.assertEqual(support.reconcile(self.db), 0)
        self.assertFalse(self.b.call('/session')['support']['linked'])

    def test_outdated_wrong_or_incomplete_order(self):
        old = self.a.call('/support/code', {})['code']
        self.t += 10
        code = self.a.call('/support/code', {})['code']
        row = self.pay(old)
        self.assertEqual(support.reconcile(self.db), 0)
        row['remark'] = code
        for bad in [dict(status=1), dict(product_type=1), dict(total_amount='0'), dict(remark=code+' '+old),
                    dict(plan_id='wrong'), dict(total_amount=''), dict(total_amount='NaN'), dict(out_trade_no='')]:
            self.orders[:] = [{**row, **bad}]
            self.assertEqual(support.reconcile(self.db), 0)
        self.orders[:] = [row]
        record = self.sponsors[0]
        record['last_pay_time'] = self.t-8
        self.assertEqual(support.reconcile(self.db), 0)
        record['last_pay_time'] = self.t
        record['current_plan']['user_id'] = 'different'
        self.assertEqual(support.reconcile(self.db), 0)
        record['current_plan']['user_id'] = self.settings['creator']
        with patch.object(support, 'query', return_value={'total_page': 5, 'list': []}):
            with self.assertRaises(wire.Problem):
                support.reconcile(self.db)
        self.t += support.CODE_LIFE
        self.assertEqual(support.reconcile(self.db), 0)
        self.assertFalse(self.a.call('/session')['support']['active'])

    def test_priority_review_only_and_bilibili(self):
        self.mod.login(account.OWNER)
        ordinary = self.b.call('/posts', fixture.post(), 201)
        self.initial()
        for url in ['https://other.example/video/BV17VCSzfEKP', 'BV17VCSzfEKP/abc', 'BV17VCSzfEKP.more']:
            self.a.call('/posts', fixture.post(video=url), 400)
        own = self.a.call('/posts', fixture.post(video='https://www.bilibili.com/video/BV17VCSzfEKP/?ref=src'), 201)
        self.assertEqual(own['video'], 'BV17VCSzfEKP')
        url = '/posts/' + str(own['id'])
        queue = '/posts?feed=review&kind=cover'
        self.assertEqual([p['id'] for p in self.mod.call(queue)['items']], [own['id'], ordinary['id']])
        self.assertEqual(self.guest.call('/posts')['total'], 0)
        self.a.call(queue, status=403)
        self.a.call(url+'/action', {'action': 'pick', 'version': 1}, 403)
        self.t += support.MAX_AGE
        self.assertEqual([p['id'] for p in self.mod.call(queue)['items']], [ordinary['id'], own['id']])
        support.reconcile(self.db)
        self.mod.call(url+'/action', {'action': 'pick', 'version': 1})
        self.assertEqual(self.guest.call(url)['video'], own['video'])
        self.t += support.MAX_AGE
        public = self.guest.call(url)
        self.assertNotIn('video', public)
        self.assertNotIn('supporter', public['author'])
        self.assertEqual(public['state'], 'published')


if __name__ == '__main__':
    unittest.main(verbosity=2)
