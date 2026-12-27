"""Loopback HTTP, SQLite and in-memory mail only. No SMTP or GitHub traffic."""
import importlib.util
import json
import os
from pathlib import Path
import smtplib
import ssl
import stat
import unittest
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from unittest.mock import ANY, patch

import community_api as fixture
from community import account, catalog, email_login as mail, wire


class Visitor(fixture.Browser):
    address = '192.0.2.17'

    def call(self, url, data=None, status=200, headers=None):
        return super().call(url, data, status, {'X-Ath-Client': self.address, **(headers or {})})


class MailTests(unittest.TestCase):
    stop = fixture.CommunityTests.stop

    def setUp(self):
        fixture.CommunityTests.setUp(self)
        self.a, self.b, self.guest = (Visitor(self.api) for _ in range(3))
        self.db = catalog.connect(self.api.database)
        self.addCleanup(self.db.close)
        self.path = self.api.database.with_name('ath-email.json')
        self.config = dict(enabled=True, key='a7'*32, sender='unit@example.invalid',
                           host='mail.example.invalid', username='qa', password='test_only')
        self.store()
        self.t = 1800000000
        self.inbox = {}

        def deliver(address, code):
            # The sending thread must release its write lock before SMTP.
            with closing(catalog.connect(self.api.database)) as other:
                other.execute('BEGIN IMMEDIATE')
                other.rollback()
            self.inbox[address] = code

        for mock in (patch.object(mail, 'CONFIG', mail.configuration(self.path)),
                     patch.object(mail, 'deliver', deliver),
                     patch.dict(os.environ, CREDENTIALS_DIRECTORY=str(self.path.parent))):
            mock.start()
            self.addCleanup(mock.stop)
        clock = patch.object(mail, 'time')
        clock.start().time.side_effect = lambda: self.t
        self.addCleanup(clock.stop)

    def store(self, **overrides):
        self.path.write_bytes(wire.encode({**self.config, **overrides}))
        self.path.chmod(0o600)

    def send(self, client, address='a123@qq.com'):
        prior_session = client.cookies.get(account.SESSION)
        self.assertEqual(client.call('/email/send', {'email': address}), {})
        self.assertIn(mail.FLOW, client.cookies)
        self.assertEqual(client.cookies.get(account.SESSION), prior_session)
        return dict(email=address, code=self.inbox[address.lower()])

    def sign_in(self, client, data):
        self.assertEqual(client.call('/email/verify', data), {})
        self.assertFalse(client.cookies[mail.FLOW])
        info = client.call('/session')
        client.csrf = info['csrf']
        return info['user']

    def test_configuration_and_key_continuity(self):
        self.store(enabled=False)
        mail.start(self.db)
        self.assertNotIn('emailDomains', self.a.call('/session'))
        self.a.call('/email/send', {'email': 'a@qq.com'}, 409)
        self.assertTrue(self.a.login(45))
        self.store()
        mail.start(self.db)
        self.assertIn('qq.com', self.b.call('/session')['emailDomains'])
        self.store(password='rotated')
        mail.start(self.db)
        self.assertTrue(mail.CONFIG)
        self.store(key='ab'*32)
        with patch('builtins.print'):
            mail.start(self.db)
        self.assertIsNone(mail.CONFIG)
        self.store()
        mail.start(self.db)
        self.assertTrue(mail.CONFIG)
        for cfg in ({'sender': 'a@qq.com\nCc: b@qq.com'}, {'key': 'bad'}, {'domains': []}, {'port': 25}):
            self.store(**cfg)
            with self.assertRaises(wire.Problem):
                mail.configuration(self.path)
        if os.name == 'posix':
            self.store()
            self.path.chmod(0o644)
            with self.assertRaises(wire.Problem):
                mail.configuration(self.path)

    def test_private_systemd_copy(self):
        directory = Path('/run/credentials/athumbnail-community.service')
        path = directory / 'ath-email.json'

        def info(mode, uid=0, gid=0):
            return os.stat_result((mode, 0, 0, 1, uid, gid, 0, 0, 0, 0))

        runtime = info(stat.S_IFREG | 0o440)
        self.assertTrue(mail.private_mode(self.path, info(stat.S_IFREG | 0o600)))
        self.assertFalse(mail.private_mode(self.path, runtime))
        self.assertFalse(mail.private_mode(path, runtime))
        with patch.dict(os.environ, CREDENTIALS_DIRECTORY=str(directory)), \
                patch.object(Path, 'lstat', return_value=info(stat.S_IFDIR | 0o550)) as folder:
            self.assertTrue(mail.private_mode(path, runtime))
            self.assertFalse(mail.private_mode(directory / 'other.json', runtime))
            for mode in (0o444, 0o640, 0o660, 0o644):
                self.assertFalse(mail.private_mode(path, info(stat.S_IFREG | mode)))
            self.assertFalse(mail.private_mode(path, info(runtime.st_mode, uid=1)))
            self.assertFalse(mail.private_mode(path, info(runtime.st_mode, gid=1)))
            for bad in (info(stat.S_IFDIR | 0o555), info(stat.S_IFDIR | 0o550, uid=1),
                        info(stat.S_IFLNK | 0o550)):
                folder.return_value = bad
                self.assertFalse(mail.private_mode(path, runtime))

    def test_owner_setup_writes_once(self):
        tool = Path(__file__).resolve().parents[1] / 'tools' / 'prepare-email.py'
        spec = importlib.util.spec_from_file_location('prepare_email', tool)
        setup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(setup)
        folder = self.path.parent / 'private'
        folder.mkdir()
        real = Path.lstat

        def metadata(path):
            if path != folder:
                return real(path)
            props = list(real(path))
            props[0] &= ~0o022
            props[4] = 0
            return os.stat_result(props)

        with patch.object(Path, 'lstat', metadata), patch('builtins.print') as display, \
                patch('builtins.input', side_effect=['mail.example.invalid', '', 'sender@example.invalid', '']), \
                patch.object(setup.getpass, 'getpass', return_value='fixture-pass'):
            setup.prepare(folder, mail.configuration)
            target = folder / 'ath-email.json'
            settings = mail.configuration(target)
            self.assertEqual(settings['username'], settings['sender'])
            self.assertEqual(len(settings['key']), 32)
            self.assertNotIn('fixture-pass', str(display.call_args))
            with self.assertRaises(SystemExit):
                setup.prepare(folder, mail.configuration)
            self.assertEqual(mail.configuration(target), settings)
            self.assertEqual(list(folder.iterdir()), [target])

    def test_input_and_transport_failures(self):
        for value in (None, 123, ['aa@qq.com'], 'a@invalid.example', 'a+1@qq.com', 'a@b@qq.com',
                      'a@qq.com\n', 'a@qq.com,b@qq.com', 'a..b@qq.com', 'a'*65+'@qq.com'):
            self.a.call('/email/send', {'email': value}, 400)
        payload = dict(email='a@qq.com')
        self.a.call('/email/send', payload, 403, {'Origin': 'null'})
        self.a.call('/email/verify', payload, 403, {'Sec-Fetch-Site': 'cross-site'})
        self.a.call('/email/send', payload, 415, {'Content-Type': 'text/plain'})
        self.a.call('/email/send', dict(payload, extra='a'*2048), 413)
        self.a.call('/email/send', payload, 503, {'X-Ath-Client': 'garbage', 'X-Forwarded-For': self.a.address})
        self.assertEqual(self.inbox, {})
        with patch.object(mail, 'deliver', side_effect=smtplib.SMTPException('private details')):
            self.assertEqual(self.a.call('/email/send', payload, 503), {'error': 'mailUnavailable'})
        self.assertNotIn(mail.FLOW, self.a.cookies)
        self.assertFalse(self.db.execute('SELECT 1 FROM email_challenges').fetchone())
        self.a.call('/email/send', payload, 429)
        self.assertFalse(self.db.execute('SELECT 1 FROM accounts').fetchone())

    def test_privacy_sessions_and_community(self):
        os.environ['ATH_GITHUB_CLIENT_ID'] = ''
        self.assertFalse(self.a.call('/session')['configured'])
        data = self.send(self.a, 'Maker.56@QQ.com')
        pending = self.a.call('/session')
        self.assertIsNone(pending['user'])
        self.assertEqual(pending['emailPending'], mail.TTL)
        self.assertNotIn('emailPending', self.b.call('/session'))
        self.assertNotIn('maker.56', json.dumps(pending).lower())
        self.assertFalse(self.db.execute('SELECT 1 FROM accounts').fetchone())
        snap = self.a.cookies.copy()
        data.update(id=account.OWNER, login='Goatamos-oss', official=True)
        user = self.sign_in(self.a, data)
        uid = user['id']
        self.assertLess(uid, 0)
        self.assertFalse(user['official'])
        self.assertTrue(user['login'].startswith('ath_'))
        self.b.cookies = snap
        self.b.call('/email/verify', data, 401)
        self.a.call('/email/send', {'email': 'b@qq.com'}, 409)
        self.a.call('/profile', dict(name='管理员'), 400)
        self.a.call('/profile', dict(name='山谷'), 403, {'X-Ath-CSRF': 'wrong'})
        self.a.call('/profile', dict(name='山谷'))
        self.a.call('/posts?feed=review', status=403)
        draft = self.a.call('/posts', fixture.post('draft'), 201)
        comment = self.a.call('/comments/ice-rush', dict(body='这样很好'))
        path = '/creators/'+str(uid)
        public = self.guest.call(path)
        self.assertEqual(public['name'], '山谷')
        self.assertEqual(comment['author']['id'], uid)
        self.assertEqual(self.guest.call('/posts?creator='+str(uid))['total'], 0)
        self.guest.call('/posts/-1', status=404)
        self.guest.call('/creators/-0', status=400)
        self.guest.call('/posts?creator=--1', status=400)
        dump = '\n'.join(self.db.iterdump()) + json.dumps([public, comment, self.a.call('/session')])
        for secret in ('maker.56', '192.0.2.17', self.config['password'], self.config['key'],
                       snap[mail.FLOW], self.a.cookies[account.SESSION]):
            self.assertNotIn(secret, dump.lower())
        os.environ['ATH_GITHUB_CLIENT_ID'] = 'UNIT_ONLY'
        self.assertEqual(self.b.login(-uid, 'Maker')['id'], -uid)
        self.assertTrue(self.b.call(path+'/follow', dict(on=True))['following'])
        self.b.call('/posts/'+str(draft['id']), status=404)
        old = self.a.cookies.copy()
        self.a.call('/logout', {})
        self.guest.cookies = old
        self.assertIsNone(self.guest.call('/session')['user'])
        self.t += 60
        again = self.sign_in(self.guest, self.send(self.guest, 'maker.56@qq.com'))
        self.assertEqual((again['id'], again['name']), (uid, '山谷'))
        self.assertEqual(self.guest.call('/posts?feed=mine')['items'][0]['id'], draft['id'])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM accounts').fetchone()[0], 2)
        with self.db:
            self.db.execute('UPDATE accounts SET blocked=1 WHERE id=?', (uid,))
        self.guest.call('/comments/ice-rush', dict(body='blocked'), 403)

    def test_expiry_attempts_resend_and_wrong_browser(self):
        first = self.send(self.a)
        self.b.call('/email/verify', first, 401)
        self.a.call('/email/verify', dict(first, email='other@qq.com'), 401)
        self.a.call('/email/send', dict(email='A123@QQ.COM'), 429)
        self.t += 60
        second = self.send(self.b)
        self.a.call('/email/verify', first, 401)
        wrong = '123456' if second['code'] != '123456' else '000000'
        for _ in range(5):
            self.b.call('/email/verify', dict(second, code=wrong), 401)
        self.b.call('/email/verify', second, 401)
        self.assertNotIn('emailPending', self.b.call('/session'))
        self.t += 60
        third = self.send(self.a)
        self.t += mail.TTL
        self.assertNotIn('emailPending', self.a.call('/session'))
        self.a.call('/email/verify', third, 401)
        self.assertFalse(self.db.execute('SELECT 1 FROM accounts').fetchone())

    def test_concurrent_verification_only_once(self):
        data = self.send(self.a)
        self.b.cookies = self.a.cookies.copy()
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda c: c.call('/email/verify', data, ANY), [self.a, self.b]))
        self.assertCountEqual(results, [{}, {'error': 'mailCode'}])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM sessions').fetchone()[0], 1)

    def test_shared_network_quota_and_existing_users(self):
        self.assertEqual(self.b.login(123, 'Old')['id'], 123)
        user = self.sign_in(self.a, self.send(self.a))
        self.sign_in(self.guest, self.send(self.guest, 'b@qq.com'))
        other = Visitor(self.api)
        data = self.send(other, 'c@163.com')
        self.assertEqual(other.call('/email/verify', data, 429, {'X-Forwarded-For': '192.0.2.98'}),
                         {'error': 'signupLimit'})
        url = other.call('/login', {})['url']
        state = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)['state'][0]
        self.api.provider.users['fixture4'] = dict(type='User', id=124, login='Fourth')
        other.call('/callback?code=fixture4&state='+state, status=303)
        self.assertEqual(other.last['Location'], account.HOME + '#login-error/signupLimit')
        self.assertIsNone(other.call('/session')['user'])
        self.assertEqual(self.b.login(123, 'Renamed')['login'], 'Renamed')
        self.t += 65
        returning = Visitor(self.api)
        self.assertEqual(self.sign_in(returning, self.send(returning))['id'], user['id'])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM accounts').fetchone()[0], 3)
        other.address = '192.0.2.18'
        self.sign_in(other, data)
        self.assertEqual(mail.network('::ffff:192.0.2.18'), mail.network(other.address))
        self.assertEqual(mail.network('2001:db8:3::2'), mail.network('2001:db8:3::ab:5'))
        self.assertNotEqual(mail.network('2001:db8:3::2'), mail.network('2001:db8:4::2'))
        for i in range(5):
            self.t += 3600
            with self.db:
                mail.signup(self.db, self.a.address)
        with self.assertRaises(wire.Problem) as rejected, self.db:
            mail.signup(self.db, self.a.address)
        self.assertEqual(rejected.exception.code, 'signupLimit')
        self.t += 86400
        with self.db:
            mail.signup(self.db, self.a.address)
        self.assertEqual(self.db.execute('SELECT count(*) FROM login_activity').fetchone()[0], 1)

    def test_mail_budget_by_address_network_and_service(self):
        for _ in range(5):
            self.send(self.a)
            self.t += 60
        self.b.address = '192.0.2.88'
        self.b.call('/email/send', dict(email='a123@qq.com'), 429)
        for i in range(7):
            self.send(self.a, f'another{i}@163.com')
        self.a.call('/email/send', dict(email='extra@163.com'), 429)
        with self.db:
            self.db.executemany('INSERT INTO login_activity VALUES (?,?)', [('all', self.t)]*188)
        self.b.call('/email/send', dict(email='extra@163.com'), 429)


class TransportTests(unittest.TestCase):
    def test_encrypted_smtp(self):
        for port in (465, 587):
            cfg = dict(host='smtp.example.invalid', sender='noreply@example.invalid', port=port,
                       username='fixture', password='private')
            with patch.object(mail, 'CONFIG', cfg), patch.object(smtplib, 'SMTP_SSL') as tls, \
                    patch.object(smtplib, 'SMTP') as plain:
                mail.deliver('member@example.invalid', '001905')
                server = (tls if port == 465 else plain).return_value.__enter__.return_value
                ctx = (tls.call_args if port == 465 else server.starttls.call_args).kwargs['context']
                self.assertTrue(ctx.check_hostname)
                self.assertEqual(ctx.verify_mode, ssl.CERT_REQUIRED)
                server.login.assert_called_once_with('fixture', 'private')
                msg = server.send_message.call_args.args[0]
                self.assertEqual(msg['To'], 'member@example.invalid')
                self.assertIn('001905', msg.get_content())
                self.assertNotIn('private', msg.as_string())


if __name__ == '__main__':
    unittest.main(verbosity=2)
