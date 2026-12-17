"""Offline check for the assembled release and the Linux deployer's rollback.

Optional developer dependency: pyfakefs. No browser, host, daemon or real hub
is contacted. Run after tools/pack-web.ps1.
"""
import hashlib
import importlib.util
import json
import tarfile
import sys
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
with tarfile.open(dist / ('AThumbNail-' + version + ('-winter' if '--winter' in sys.argv else '-amosgame') + '.tar.gz')) as archive:
    for entry in archive:
        assert entry.isfile() and entry.name not in payload
        assert all(piece not in ('.', '..', '') for piece in entry.name.split('/'))
        assert '\\' not in entry.name and ':' not in entry.name
        payload[entry.name] = archive.extractfile(entry).read()
assert payload['deploy-amos.py'] == src.read_bytes()
assert payload['athumbnail/release.json'] == manifest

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
    current = hub / 'current'
    current.symlink_to(root, target_is_directory=True)
    opts = SimpleNamespace(hub=hub, bundle=incoming, manifest=digest, downloads_only=False)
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
        if not rel:
            rel = 'portal/index.html'
        elif rel.endswith('/'):
            rel += 'index.html'
        return (current / rel).read_bytes()

    # Native Windows CopyFile2 cannot see the emulated POSIX paths.
    def duplicate(source, destination, symlinks):
        assert symlinks and source == root and destination.parent == root.parent
        for item in source.rglob('*'):
            target = destination / item.relative_to(source)
            if item.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(item.read_bytes())

    deployer.shutil = SimpleNamespace(copytree=duplicate)

    deployer.subprocess = SimpleNamespace(run=command, check_output=response)
    deployer.os = SimpleNamespace(geteuid=helpers.get_uid, replace=FakeOsModule(fake.fs).replace)
    deployer.time = SimpleNamespace(strftime=lambda _format: '20261217-010000', sleep=lambda _seconds: None)
    try:
        deployer.publish(opts)
    except RuntimeError as error:
        assert 'Asset check failed' in str(error) and broken in str(error)
    else:
        raise AssertionError('A stale asset should roll back')
    assert current.resolve() == root and len(calls) == 4
    assert not (root / 'athumbnail/release.json').exists()
    broken = None
    deployer.publish(opts)
    assert current.resolve() != root and len(calls) == 6
    for rel, content in payload.items():
        if rel.startswith('athumbnail/'):
            assert (current / rel).read_bytes() == content, rel
    assert (current / 'athumbnail/downloads/previous.exe').read_bytes() == b'older'
    assert (current / 'cutecube/index.html').read_bytes() == b'partner'
    assert (current / 'portal/index.html').read_text().count('href="/athumbnail/"') == 1
    assert (current / 'routes.inc').read_text().count('# AThumbNail begin') == 1
    print('PASS simulated stale asset rollback, portal, historical downloads and', len(payload), 'package files')
