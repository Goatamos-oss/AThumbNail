"""Test the actual release policy and failure recovery without credentials or network."""
import base64
import gzip
from contextlib import contextmanager
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

TOOLS = Path(__file__).resolve().parents[1] / 'tools'
sys.path.insert(0, str(TOOLS))
import publisher as pub


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), TOOLS / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


owner = load('install-delivery')
upgrade = load('upgrade-delivery')
legacy = load('deploy-amos')
old = '0.6.13'
new = '0.6.14'


def site(version):
    files = {'index.html': 'editor', 'app.js': 'test', 'app.css': 'css', 'LICENSES.txt': 'text'}
    files.update({'photos/file%d.webp' % i: 'image' for i in range(80)})
    name = 'AThumbNail-' + version + '-win-x64.exe'
    digest = hashlib.sha256(version.encode()).hexdigest()
    info = {'project': 'AThumbNail', 'version': version,
            'windows': {'file': name, 'sha256': digest, 'bytes': len(version)}}
    result = {'athumbnail/editor/' + k: v.encode() for k, v in files.items()}
    manifest = {k: hashlib.sha256(v.encode()).hexdigest() for k, v in files.items()}
    result['athumbnail/editor/files.json'] = json.dumps({'files': manifest, 'version': version}).encode()
    result['athumbnail/index.html'] = name.encode()
    result['athumbnail/downloads/' + name] = version.encode()
    result['athumbnail/downloads/' + name + '.sha256'] = (digest + '  ' + name).encode()
    result['athumbnail/release.json'] = json.dumps(info).encode()
    for path in ('community/index.html', 'community/app.js', 'community/shelf.js', 'system.css'):
        result['athumbnail/' + path] = b'asset'
    return result


def archive(src, extra=None, version=new):
    with tarfile.open(src, 'w:gz') as tar:
        for k, v in site(version).items():
            meta = tarfile.TarInfo(k)
            meta.size = len(v)
            tar.addfile(meta, io.BytesIO(v))
        if extra:
            tar.addfile(extra, io.BytesIO(b'x'))


@contextmanager
def links(root):
    # Windows hosts without developer mode cannot create symlinks. Exercise
    # switch() and current() using real symlinks on the deployment OS.
    if os.name != 'nt':
        yield
        return
    active = []

    def switch(base, dest):
        assert root == base
        active[:] = [dest]

    with patch.object(pub, 'current', lambda r: active[0]), patch.object(pub, 'switch', switch):
        yield


class Policy(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.root = Path(workspace.name).resolve()
        link = links(self.root)
        link.__enter__()
        self.addCleanup(link.__exit__, None, None, None)
        initial = self.root / 'releases' / 'initial'
        for k, v in site(old).items():
            file = initial / k
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(v)
        pub.switch(self.root, initial)
        self.archive = self.root / 'fixture.tar.gz'
        archive(self.archive)
        self.digest = pub.hashfile(self.archive)

    def request(self, line, probe=lambda p: None):
        def fetch(folder, version, suffix, digest):
            self.assertEqual((version, suffix, digest), (new, '-r2', self.digest))
            path = folder / 'bundle'
            path.write_bytes(self.archive.read_bytes())
            return path
        return pub.command(self.root, line, fetch, probe)

    def publish(self, **args):
        return self.request('publish ' + new + '-r2 ' + self.digest, **args)

    def test_only_supported_operations(self):
        for cmd in ('', 'id', 'sh', 'sftp', 'scp -t /tmp', 'status x', 'status\n', 'status; echo 1',
                    'rollback ../../x', 'publish https://invalid.tld', 'publish v0.2.1 ' + self.digest,
                    'publish 0.6.14 ' + self.digest + ' next', 'publish 0.6.14-r0 ' + self.digest):
            with self.subTest(cmd=cmd), self.assertRaises(ValueError):
                self.request(cmd)
        self.assertEqual(self.request('status')['active'], 'initial')

    def test_publish_rollback_and_reuse(self):
        result = self.publish()
        self.assertTrue(result['verified'])
        self.assertEqual(result['active'], self.digest)
        self.assertEqual(self.request('status')['version'], new)
        self.assertEqual(len(list((pub.current(self.root) / 'athumbnail/downloads').glob('*.exe'))), 2)
        self.assertEqual(self.request('rollback initial')['version'], old)
        self.archive.unlink()
        self.assertEqual(self.publish()['version'], new)
        self.assertEqual(self.request('rollback ' + self.digest)['version'], new)

    def push(self, content=None, override=None, **changes):
        raw = self.archive.read_bytes()
        name = 'AThumbNail-' + new + '-amosgame-r2.tar.gz'
        asset = dict(name=name, state='uploaded', digest='sha256:' + self.digest,
                     browser_download_url=pub.SOURCE+'v'+new+'/'+name, size=len(raw))
        asset.update(changes)
        data = dict(tag_name='v' + new, draft=False, prerelease=False, assets=[asset])
        data.update(override or {})
        with patch.object(pub.subprocess, 'check_output', return_value=json.dumps(data).encode()) as lookup:
            memo = pub.command(self.root, 'publish ' + new + '-r2 ' + self.digest + ' --direct',
                               probe=lambda p: None, stream=io.BytesIO(raw if content is None else content))
            self.assertEqual(lookup.call_args[0][0][-1], pub.RELEASE + 'v' + new)
            self.assertEqual(lookup.call_args[1]['stdin'], pub.subprocess.DEVNULL)
            return memo

    def test_direct_release_and_replay(self):
        self.assertTrue(self.request('status')['direct'])
        self.assertTrue(self.push()['verified'])
        self.assertEqual(self.request('rollback initial')['version'], old)
        with self.assertRaises(ValueError):
            self.push(content=b'x')
        self.assertEqual(self.request('status')['active'], 'initial')
        self.assertEqual(self.push()['active'], self.digest)
        self.assertEqual(self.request('status')['version'], new)

    def test_direct_release_metadata(self):
        for args in [dict(name='another.tar.gz'), dict(digest='sha256:'+'0'*64), dict(state='new'),
                     dict(browser_download_url='https://example.invalid/'), dict(size=pub.MAX+1),
                     dict(size=0), dict(size=-1), dict(size=True), dict(override={'draft': True}),
                     dict(override={'prerelease': True}), dict(override={'tag_name': 'v'+old})]:
            with self.subTest(args=args), self.assertRaises(ValueError):
                self.push(**args)
        self.assertEqual(self.request('status')['active'], 'initial')
        self.assertFalse(pub.release(self.root, self.digest).exists())

    def test_direct_stream_boundary(self):
        content = self.archive.read_bytes()
        for damaged in [content[:-2], content+b'x', b'x'+content[1:], b'']:
            with self.assertRaises(ValueError):
                self.push(content=damaged)
        with self.assertRaises(ValueError):
            self.request('publish ' + new + '-r2 ' + self.digest + ' --direct')
        self.assertFalse(pub.release(self.root, self.digest).exists())
        self.assertEqual(self.request('status')['active'], 'initial')

    def test_failure_recovery(self):
        def fail(path):
            self.assertEqual(pub.current(self.root), path)
            raise RuntimeError('test failure')
        with self.assertRaises(RuntimeError):
            self.publish(probe=fail)
        self.assertEqual(self.request('status')['active'], 'initial')
        (pub.release(self.root, self.digest) / 'athumbnail/editor/app.js').write_bytes(b'altered')
        with self.assertRaises(ValueError):
            self.publish()
        self.assertEqual(self.request('status')['active'], 'initial')

    def test_archive_bounds(self):
        for name, kind in (('athumbnail/../escape.js', tarfile.REGTYPE),
                           ('athumbnail/api/exec.py', tarfile.REGTYPE),
                           ('athumbnail/file.js', tarfile.SYMTYPE), ('athumbnail/file.js', tarfile.LNKTYPE),
                           ('athumbnail/index.html', tarfile.REGTYPE), ('/tmp/a.js', tarfile.REGTYPE),
                           ('athumbnail/downloads/fake.exe', tarfile.REGTYPE)):
            meta = tarfile.TarInfo(name)
            meta.size, meta.type = 1, kind
            archive(self.archive, meta)
            self.digest = pub.hashfile(self.archive)
            with self.subTest(name=name, kind=kind), self.assertRaises(ValueError):
                self.publish()
            self.assertEqual(self.request('status')['active'], 'initial')
            self.assertFalse(pub.release(self.root, self.digest).exists())

    def test_stream_checks_trailing_gzip(self):
        with self.archive.open('ab') as sink:
            sink.write(gzip.compress(b'ignored zeros' * 32000))
        self.digest = pub.hashfile(self.archive)
        with patch.object(pub, 'MAX', 160000), self.assertRaises(ValueError):
            self.publish()
        self.assertEqual(pub.current(self.root).name, 'initial')

    def test_retention_is_versioned_and_post_verify(self):
        folder = pub.current(self.root) / 'athumbnail/downloads'
        for minor in range(3, 13):
            version = '0.6.' + str(minor)
            installer = 'AThumbNail-' + version + '-win-x64.exe'
            (folder / installer).write_text(version)
            (folder / (installer + '.sha256')).write_text('historical')
        clone = self.root / 'releases' / ('1' * 64)
        pub.shutil.copytree(pub.current(self.root), clone)
        os.utime(clone, (1, 1))
        (self.root / 'releases' / 'unrelated').mkdir()
        with self.assertRaises(RuntimeError):
            self.publish(probe=lambda p: (_ for _ in ()).throw(RuntimeError()))
        self.assertTrue(clone.exists())
        self.assertEqual(len(list(folder.glob('*.exe'))), 11)
        self.assertTrue(self.request('rollback initial')['verified'])
        self.assertTrue(clone.exists())
        result = self.publish()
        self.assertFalse(clone.exists())
        self.assertTrue((self.root / 'releases' / 'unrelated').is_dir())
        expected = ['0.6.' + str(n) for n in range(14, 8, -1)]
        self.assertEqual(result['retention']['versions'], expected)
        self.assertEqual(result['retention']['snapshotsRemoved'], 1)
        self.assertEqual(self.request('status')['installed'], expected)
        for path in (folder, pub.current(self.root) / 'athumbnail/downloads'):
            self.assertEqual(len(list(path.glob('*.exe'))), len(list(path.glob('*.sha256'))))
            self.assertTrue(all(pub.INSTALLER.fullmatch(p.name)[1] in expected for p in path.iterdir()))
        replay = self.publish()
        self.assertEqual(replay['retention']['filesRemoved'], 0)
        self.assertTrue(self.request('rollback initial')['verified'])

    def test_bounded_releases_after_rollback(self):
        def add(version):
            archive(self.archive, version=version)
            digest = pub.hashfile(self.archive)

            def fetch(folder, v, suffix, sha):
                path = folder / 'bundle'
                path.write_bytes(self.archive.read_bytes())
                return path

            return pub.command(self.root, 'publish ' + version + ' ' + digest, fetch, lambda p: None)

        for n in range(14, 19):
            add('0.6.' + str(n))
        self.assertTrue(self.request('rollback initial')['verified'])
        self.assertEqual(self.request('status')['version'], old)
        self.assertEqual(len(self.request('status')['installed']), 6)
        for n in range(19, 22):
            value = add('0.6.' + str(n))
            versions = ['0.6.' + str(i) for i in range(n, n-6, -1)]
            self.assertEqual(value['retention']['versions'], versions)
            self.assertEqual(self.request('status')['installed'], versions)
            self.assertEqual(len(self.request('status')['releases']), 6)
            downloads = pub.current(self.root) / 'athumbnail/downloads'
            self.assertEqual(len(list(downloads.iterdir())), 12)
            for v in versions:
                name = 'AThumbNail-' + v + '-win-x64.exe'
                self.assertEqual((downloads / name).read_bytes(), v.encode())
                self.assertTrue((downloads / (name + '.sha256')).is_file())
        self.assertFalse((self.root / 'releases/initial').exists())

    def test_retention_refuses_unknown_content(self):
        folder = pub.current(self.root) / 'athumbnail/downloads'
        surprise = folder / 'record.db'
        surprise.write_text('unknown')
        result = self.publish()
        self.assertTrue(result['retentionPending'])
        self.assertEqual(surprise.read_text(), 'unknown')
        self.assertEqual(self.request('status')['version'], new)
        with self.assertRaises(ValueError):
            self.request('prune')

    def test_source_and_checksums(self):
        def simulate(argv, **kwargs):
            self.assertIn('--proto-redir', argv)
            self.assertEqual(argv[-1], pub.SOURCE + 'v' + new + '/AThumbNail-' + new + '-amosgame-r2.tar.gz')
            Path(argv[-2]).write_bytes(self.archive.read_bytes())
        with patch.object(pub.subprocess, 'run', simulate):
            pub.download(self.root, new, '-r2', self.digest)
            with self.assertRaises(ValueError):
                pub.download(self.root, new, '-r2', '0' * 64)
        initial = pub.current(self.root)
        next((initial / 'athumbnail/downloads').glob('*.exe')).write_bytes(b'changed')
        with self.assertRaises(ValueError):
            pub.validate(initial)

    def test_admin_upgrade_only_replaces_a_known_command(self):
        before = b'#!/usr/bin/python3 -IB\n# previous\n'
        source = (TOOLS / 'publisher.py').read_bytes().replace(b'\r\n', b'\n')
        expected = upgrade.digest(source)
        with patch.object(upgrade, 'PRIOR', upgrade.digest(before)):
            self.assertTrue(upgrade.verify_payload(before, source, expected))
            self.assertFalse(upgrade.verify_payload(source, source, expected))
            for previous, update, sha in [(before, source, '0' * 64), (before + b'#', source, expected),
                                         (before, source + b'#', expected), (before, b'bad', upgrade.digest(b'bad'))]:
                with self.assertRaises(RuntimeError):
                    upgrade.verify_payload(previous, update, sha)
        script = self.root / 'publisher.py'
        script.write_bytes(before)
        with patch.object(os, 'fchmod', create=True):
            with patch.object(os, 'replace', side_effect=OSError('interrupted')), self.assertRaises(OSError):
                upgrade.write_command(script, source)
            self.assertEqual(script.read_bytes(), before)
            upgrade.write_command(script, source)
        self.assertEqual(script.read_bytes(), source)
        self.assertEqual(list(self.root.glob('tmp*')), [])

    def test_migration_plan_is_directory_only(self):
        directory = pub.current(self.root)
        self.assertEqual(upgrade.inventory_dirs(self.root / 'missing', 0, 1), [])
        # On Windows the filesystem synthesizes writable mode bits. Project
        # the same fixture as a root-owned POSIX tree for the metadata check.
        real = Path.lstat

        def metadata(path):
            props = list(real(path))
            props[0] &= ~0o022
            props[4] = 0
            return os.stat_result(props)

        with patch.object(Path, 'lstat', metadata):
            pending = upgrade.inventory_dirs(directory, 0, 105)
            self.assertEqual(pending[-1][0], Path('.'))
            self.assertTrue(all((directory / rel).is_dir() for rel, _, _ in pending))
            self.assertIn(Path('athumbnail/downloads'), [rel for rel, _, _ in pending])
            (directory / 'outside').mkdir()
            with self.assertRaises(RuntimeError):
                upgrade.inventory_dirs(directory, 0, 105)

    def test_key_and_nginx(self):
        key = base64.b64encode(b'\0\0\0\x0bssh-ed25519\0\0\0\x20' + b'x' * 32).decode()
        entry, fingerprint = owner.key_entry(key)
        self.assertEqual(entry, 'restrict,command="athumbnail-release" ssh-ed25519 ' + key + ' AThumbNail-publish\n')
        self.assertTrue(fingerprint.startswith('SHA256:'))
        for bad in (key + '\n', key + ' extra', 'a' * 68, 'ssh-rsa ' + key):
            with self.assertRaises(RuntimeError):
                owner.key_entry(bad)
        main = legacy.user_routes(legacy.ROUTES.replace('__BASE__', owner.BASE.as_posix()))
        before, after = 'location /other { }\n', '\nlocation /cutecube { }'
        result = owner.routes(before + main + after)
        self.assertTrue(result.startswith(before) and result.endswith(after))
        self.assertEqual(result.count('mirror /athumbnail/_record;'), 2)
        self.assertIn('root /var/lib/athumbnail-publish/site/active;', result)
        self.assertIn('proxy_pass http://unix:/run/athumbnail-community.sock:/;', result)
        self.assertNotIn('Access-Control-Allow-Origin', owner.COMMUNITY)
        with self.assertRaises(RuntimeError):
            owner.routes(result)
        self.assertIn('DynamicUser=yes', owner.SERVICE_CONFIG)
        self.assertIn('SocketMode=0600', owner.SOCKET_CONFIG)


if __name__ == '__main__':
    unittest.main(verbosity=2)
