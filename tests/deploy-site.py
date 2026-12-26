"""Offline check for the assembled release and the Linux deployer's rollback.

Optional developer dependency: pyfakefs. No browser, host, daemon or real hub
is contacted. Run after tools/pack-web.ps1.
"""
import argparse
import hashlib
import importlib.util
import json
import io
import shutil
import tarfile
from pathlib import Path
from types import SimpleNamespace

from pyfakefs import helpers
from pyfakefs.fake_filesystem import OSType
from pyfakefs.fake_os import FakeOsModule
from pyfakefs.fake_filesystem_unittest import Patcher

ROOT = Path(__file__).resolve().parents[1]
dist = ROOT / 'dist'
manifest = (dist / 'release.json').read_bytes()
version = json.loads(manifest)['version']
digest = hashlib.sha256(manifest).hexdigest()
home = (dist / 'amosgame/index.html').read_bytes()
src = ROOT / 'tools/deploy-amos.py'
spec = importlib.util.spec_from_file_location('site_deployer', src)
deployer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deployer)

payload = {}
parser = argparse.ArgumentParser()
variant = parser.add_mutually_exclusive_group()
variant.add_argument('--winter', action='store_true')
variant.add_argument('--revision', type=int, default=0)
args = parser.parse_args()
if not 0 <= args.revision <= 999:
    parser.error('--revision must be between 0 and 999')
suffix = 'winter' if args.winter else 'amosgame'
if args.revision:
    suffix += f'-r{args.revision}'
with tarfile.open(dist / f'AThumbNail-{version}-{suffix}.tar.gz') as archive:
    for entry in archive:
        assert entry.isfile() and entry.name not in payload
        assert all(piece not in ('.', '..', '') for piece in entry.name.split('/'))
        assert '\\' not in entry.name and ':' not in entry.name
        payload[entry.name] = archive.extractfile(entry).read()
assert payload['deploy-amos.py'] == src.read_bytes()
for tool in ('install-users.py', 'site-users.py'):
    assert payload[tool] == (src.parent / tool).read_bytes()
assert payload['athumbnail/release.json'] == manifest
for rel in ('editor/worker.js', 'art/video-intro.webp', 'art/video-winter.webp'):
    assert payload['athumbnail/' + rel] == (dist / 'amosgame/athumbnail' / rel).read_bytes()
for name in ('video-intro.webp', 'video-winter.webp'):
    assert b'src="art/' + name.encode() + b'"' in payload['athumbnail/index.html']

with Patcher() as fake:
    fake.fs.os = OSType.LINUX
    helpers.set_uid(0)
    # Linux owner checks run against an in-memory tree, including on Windows.
    hub = Path('/sandbox/amos')
    root = hub / 'releases/last'
    incoming = Path('/sandbox/bundle')
    assert type(hub).__module__.startswith('pyfakefs')
    for rel, data in payload.items():
        fake.fs.create_file(str(incoming / rel), contents=data)
    fake.fs.create_file(str(root / 'portal/index.html'), contents=home)
    fake.fs.create_file(str(root / 'routes.inc'), contents='# /cutecube/\n' + deployer.ROUTES.replace('__BASE__', str(hub)))
    fake.fs.create_file(str(root / 'cutecube/index.html'), contents=b'partner')
    fake.fs.create_file(str(root / 'athumbnail/downloads/previous.exe'), contents=b'older')
    retired = ['athumbnail/art/final-boss.webp', 'athumbnail/guide/final-boss.png']
    for name in retired:
        assert name not in payload
        fake.fs.create_file(str(root / name), contents=b'retired example')
    historical = 'athumbnail/downloads/AThumbNail-0.5.6-win-x64.exe'
    existing = 'athumbnail/downloads/' + json.loads(manifest)['windows']['file']
    for name in [historical, existing]:
        fake.fs.create_file(str(root / name), contents=b'keep rollback bytes')
        (root / name).chmod(0o644)
    current = hub / 'current'
    current.symlink_to(root, target_is_directory=True)
    opts = SimpleNamespace(hub=hub, bundle=incoming, manifest=digest, downloads_only=False, user_count=True)
    calls = []
    broken = 'realms/ember-ridge-nether.webp'

    def command(argv, check):
        assert check and argv in (['nginx', '-t'], ['systemctl', 'reload', 'nginx'])
        calls.append(tuple(argv))

    def response(argv):
        assert argv[0] == 'curl' and argv[-1].startswith('https://amosgame.com/')
        rel = argv[-1][len('https://amosgame.com/'):]
        if broken and rel.endswith(broken):
            return b'out-of-date'
        if rel == 'athumbnail/api/users':
            return b'{"users": 17}'
        if not rel:
            rel = 'portal/index.html'
        elif rel.endswith('/'):
            rel += 'index.html'
        return (current / rel).read_bytes()

    # Native Windows CopyFile2 cannot see the emulated POSIX paths.
    def duplicate(source, destination, symlinks, copy_function):
        assert symlinks and source == root and destination.parent == root.parent
        for item in source.rglob('*'):
            target = destination / item.relative_to(source)
            if item.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                copy_function(item, target)

    def mock_copy(src, dst):
        dst.write_bytes(src.read_bytes())
        return dst

    class CheckedStream(io.BytesIO):
        def read(self, size=-1):
            assert 0 < size <= 256 * 1024
            return super().read(size)

    class Fetch:
        def __init__(self, argv, stdout):
            assert stdout == 'PIPE'
            self.stdout = CheckedStream(response(argv))

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            self.stdout.close()

        def wait(self):
            return 0

    deployer.shutil = SimpleNamespace(copytree=duplicate, copy2=mock_copy, copyfileobj=shutil.copyfileobj)
    deployer.subprocess = SimpleNamespace(run=command, check_output=response, Popen=Fetch, PIPE='PIPE')
    fake_os = FakeOsModule(fake.fs)
    deployer.os = SimpleNamespace(geteuid=helpers.get_uid, replace=fake_os.replace, link=fake_os.link)
    deployer.time = SimpleNamespace(strftime=lambda _format: '20261217-010000', sleep=lambda _seconds: None)
    try:
        deployer.publish(opts)
    except RuntimeError as error:
        assert 'Asset check failed' in str(error) and broken in str(error)
    else:
        raise AssertionError('A stale asset should roll back')
    assert current.resolve() == root and len(calls) == 4
    assert not (root / 'athumbnail/release.json').exists()
    assert (root / existing).read_bytes() == b'keep rollback bytes'
    broken = existing
    try:
        deployer.publish(opts)
    except RuntimeError as error:
        assert 'Download check failed' in str(error)
    else:
        raise AssertionError('An incomplete EXE should roll back')
    assert current.resolve() == root and len(calls) == 8
    broken = 'editor/app.js'
    try:
        deployer.publish(opts)
    except RuntimeError as error:
        assert 'Asset check failed' in str(error) and broken in str(error)
    else:
        raise AssertionError('A stale editor should roll back')
    assert current.resolve() == root and len(calls) == 12
    broken = None
    deployer.publish(opts)
    assert current.resolve() != root and len(calls) == 14
    assert (root / existing).read_bytes() == b'keep rollback bytes'
    assert (root / historical).stat().st_ino == (current / historical).stat().st_ino
    assert (root / existing).stat().st_ino != (current / existing).stat().st_ino
    for rel, content in payload.items():
        if rel.startswith('athumbnail/'):
            assert (current / rel).read_bytes() == content, rel
    assert (current / 'athumbnail/downloads/previous.exe').read_bytes() == b'older'
    for name in retired:
        assert not (current / name).exists()
        assert (root / name).read_bytes() == b'retired example'
    assert (current / 'cutecube/index.html').read_bytes() == b'partner'
    after = (current / 'portal/index.html').read_text(encoding='utf-8')
    assert after.count('class="ath-project"') == 1
    for link in ('/game/', '/elasticity/', '/cutecube/'):
        anchor = 'href="' + link + '"'
        assert after.count(anchor) == home.decode('utf8').count(anchor)
    assert (current / 'routes.inc').read_text(encoding='utf-8').count('# AThumbNail begin') == 1
    assert (current / 'routes.inc').read_text(encoding='utf-8').count('# AThumbNail anonymous count') == 1
    for tool in ('deploy-amos.py', 'site-users.py', 'install-users.py'):
        assert not (current / 'athumbnail' / tool).exists()
    print('PASS simulated stale image, bad installer and web app rollback, portal, historical links, streamed check and', len(payload), 'package files')
