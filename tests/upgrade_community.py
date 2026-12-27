"""Offline checks for the owner-only migration. No production access."""
from contextlib import closing
import importlib.util
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), ROOT / 'tools' / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


install = load('install-delivery')
up = load('upgrade-community')
CURRENT = {k: (ROOT / 'community' / k).read_bytes() for k in install.MODULES}
MODULES = {k: CURRENT[k] for k in up.INCOMING}
SCHEMA = CURRENT['schema.sql'].decode().split('-- Thread visibility')[0] + 'PRAGMA user_version=1;\n'
deploy = load('deploy-amos')
NEW = install.routes('# Portal\n' + deploy.user_routes(deploy.ROUTES).replace('__BASE__', '/opt/amos-hub')
                     + '# Footer\n').encode()


def previous():
    # Reconstruct the 0.6.17 layout, pinned by its historical checksum.
    old = NEW.replace(up.CLIENT_HEADER, b'').replace(up.ACTIVITY, b'').replace(up.FORGET, b'').replace(b"frame-src 'self'; ", b'').replace(up.ELIGIBLE, b'').replace(up.NAVIGATE, b'')
    old = old.replace(b'      if ($ath_browser = "") { return 204; }\n', b'')
    old = old.replace(b'      set $ath_set "";\n' + up.PRIVACY +
                      b'\n      add_header X-AThumbNail-Count optional;', b'      set $ath_browser $cookie_ath_browser;\n')
    start = old.rindex(b'      set $ath_browser $cookie_ath_browser;')
    visitor = old[start:old.index(b'\n\n      if (!-f', start)]
    old = old.replace(b'      set $ath_browser $cookie_ath_browser;', visitor, 1)
    return old.replace(visitor, visitor + b'\n      add_header Set-Cookie $ath_set;')


OLD = previous()


class Migration(unittest.TestCase):
    def test_policy(self):
        self.assertEqual(up.policy(OLD), NEW)
        self.assertEqual(up.policy(NEW.replace(up.CLIENT_HEADER, b'')), NEW)
        self.assertEqual(up.policy(NEW), NEW)
        for broken in (OLD + OLD, OLD.replace(b"connect-src 'self'", b"connect-src *"),
                       OLD.replace(b'form-action', b'frame-src *; form-action'),
                       OLD.replace(b'community/', b'other/'), OLD.replace(b'$request_id', b'$uri'),
                       NEW.replace(up.CLIENT_HEADER, up.CLIENT_HEADER * 2),
                       NEW.replace(up.CLIENT_HEADER, up.CLIENT_HEADER.replace(b'$remote_addr', b'$http_x_ath_client')),
                       NEW.replace(b'proxy_pass_request_headers off;', b'proxy_pass_request_headers on;'),
                       NEW.replace(b'if ($http_dnt = 1)', b'if ($http_dnt = 0)')):
            with self.assertRaises(RuntimeError):
                up.policy(broken)

    def test_reader_rollback(self):
        source = (ROOT / 'tools' / 'site-users.py').read_bytes()
        self.assertEqual(up.checksum(source), up.READER_18)
        with tempfile.TemporaryDirectory() as folder:
            d = Path(folder)
            cfg = d / 'routes.inc'
            cfg.write_bytes(OLD)
            counter = d / 'reader.py'
            counter.write_bytes(b'old')
            args = d, {}, {}, cfg, OLD, NEW, 0o644, True
            with patch.object(os, 'fchmod', create=True), patch.object(up, 'COUNTER', counter), patch.object(up, 'READER_17', up.checksum(b'old')), \
                 patch.object(up, 'restart_counter') as restart, patch.object(up, 'reload_nginx'), \
                 patch.object(up, 'check_counter'), patch.object(up, 'health') as health:
                health.side_effect = RuntimeError('offline')
                with self.assertRaisesRegex(RuntimeError, 'offline'):
                    up.switch(*args, (b'old', source, 0o644))
                self.assertEqual(counter.read_bytes(), b'old')
                self.assertEqual(cfg.read_bytes(), OLD)
                self.assertEqual(restart.call_count, 2)
                health.side_effect = None
                up.switch(*args, (b'old', source, 0o644))
                self.assertEqual(counter.read_bytes(), source)
                self.assertEqual(restart.call_count, 3)
                with self.assertRaises(RuntimeError):
                    up.switch(*args, (b'old', source, 0o644))

    def test_digest_guards(self):
        self.assertFalse(up.validate(MODULES, CURRENT))
        with patch.object(up, 'ORIGINAL_AUTH', up.checksum(b'earlier')):
            self.assertEqual(up.validate(MODULES, {**CURRENT, 'account.py': b'earlier'}),
                             {'account.py': CURRENT['account.py']})
            with self.assertRaises(RuntimeError):
                up.validate(MODULES, {**CURRENT, 'wire.py': b'earlier'})
        self.assertEqual(set(up.validate(MODULES, {k: v for k, v in CURRENT.items() if k != 'email_login.py'})),
                         {'email_login.py'})
        self.assertTrue(up.validate(MODULES, {k: v for k, v in CURRENT.items() if k != 'discussion.py'}))
        self.assertEqual(set(up.validate(MODULES, {k: v for k, v in CURRENT.items() if k != 'support.py'})),
                         {'support.py'})
        for altered in ({**CURRENT, 'account.py': b''}, {**CURRENT, 'unexpected.py': b''}, {}):
            with self.assertRaises(RuntimeError):
                up.validate(MODULES, altered)
        with self.assertRaises(RuntimeError):
            up.validate({**MODULES, 'server.py': b'# wrong'}, CURRENT)

    def test_remote_source_is_pinned(self):
        with patch.object(up.subprocess, 'check_output') as fetch:
            with self.assertRaises(RuntimeError):
                up.fetch('main')
            fetch.assert_not_called()
            fetch.side_effect = lambda args: MODULES[args[-1].split('/')[-1]]
            self.assertEqual(up.fetch('a'*40), MODULES)
            fetch.side_effect = None
            fetch.return_value = b'unknown version'
            with self.assertRaises(RuntimeError):
                up.fetch('a'*40)

    def test_preserves_legacy_rows(self):
        with closing(sqlite3.connect(':memory:')) as db:
            db.executescript(SCHEMA)
            self.assertFalse(db.execute("SELECT 1 FROM sqlite_master WHERE name='comments'").fetchone())
            db.executescript("""
              INSERT INTO registration VALUES(1,'example','fixture');
              INSERT INTO accounts(id,login,joined) VALUES(1,'artist',1),(2,'fan',2);
              INSERT INTO sessions VALUES('fixture',1,9999999999);
              INSERT INTO posts(id,owner,kind,title,caption,tags,state,created,updated,has_project,sha)
              VALUES(7,1,'cover','Old post','','[]','published',1,2,0,'abc');
              INSERT INTO assets VALUES(7,X'010203','');
              INSERT INTO reactions VALUES(2,7,'save',3);
              INSERT INTO follows VALUES(2,1,4);
            """)
            tables = ('registration', 'accounts', 'sessions', 'posts', 'assets', 'reactions', 'follows')

            def rows():
                return [db.execute('SELECT * FROM ' + t).fetchall() for t in tables]

            before = rows()
            for _ in range(2):
                db.executescript(CURRENT['schema.sql'].decode())
                self.assertEqual(rows(), before)
                self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())
                for name in ('comments', 'comment_reports', 'project_queue',
                             'support_codes', 'support_members', 'support_orders', 'support_videos',
                             'email_settings', 'email_identities', 'email_challenges', 'login_activity'):
                    self.assertEqual(db.execute('SELECT count(*) FROM ' + name).fetchone(), (0,))

    def test_rollback(self):
        with tempfile.TemporaryDirectory() as folder, \
                patch.object(os, 'fchmod', create=True), patch.object(up, 'restart') as restart, \
                patch.object(up, 'reload_nginx') as reload, patch.object(up, 'health') as status:
            root = Path(folder)
            cfg = root / 'routes.inc'
            cfg.write_bytes(OLD)
            initial = {'wire.py': b'previous'}
            (root / 'wire.py').write_bytes(initial['wire.py'])
            args = root, initial, MODULES, cfg, OLD, NEW, 0o644, True
            status.side_effect = RuntimeError('offline')
            with self.assertRaisesRegex(RuntimeError, 'offline'):
                up.switch(*args)
            self.assertEqual(sorted(f.name for f in root.iterdir()), ['routes.inc', 'wire.py'])
            self.assertEqual(cfg.read_bytes(), OLD)
            self.assertEqual((root / 'wire.py').read_bytes(), initial['wire.py'])
            self.assertEqual((restart.call_count, reload.call_count), (2, 2))
            status.side_effect = None
            up.switch(*args)
            self.assertEqual(cfg.read_bytes(), NEW)
            for name in MODULES:
                self.assertEqual((root / name).read_bytes(), MODULES[name])
            self.assertEqual((restart.call_count, reload.call_count), (3, 3))


if __name__ == '__main__':
    unittest.main(verbosity=2)
