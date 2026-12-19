"""Exercise the counter installer in an isolated in-memory Linux filesystem."""
import hashlib
import importlib.util
import sys
from pathlib import Path
from types import SimpleNamespace

from pyfakefs import helpers
from pyfakefs.fake_filesystem import OSType
from pyfakefs.fake_filesystem_unittest import Patcher

src = Path(__file__).resolve().parents[1] / 'tools' / 'install-users.py'
script = src.with_name('site-users.py').read_bytes()
spec = importlib.util.spec_from_file_location('install_counter', src)
mod = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = mod
spec.loader.exec_module(mod)

with Patcher() as fake:
    fake.fs.os = OSType.LINUX
    helpers.set_uid(0)
    assert type(mod.Path('/')).__module__.startswith('pyfakefs')
    mod.__file__ = '/incoming/install-users.py'
    fake.fs.create_file('/incoming/site-users.py', contents=script)
    fake.fs.create_file('/var/lib/athumbnail-users/visits.sqlite3', contents=b'preserve existing users')
    unit = Path('/etc/systemd/system')
    unit.mkdir(parents=True, mode=0o755)
    reader = Path('/usr/local/lib/athumbnail-users/reader.py')
    calls = []
    def run(args, **kwargs):
        assert args[0] == 'systemctl'
        calls.append(args)
    def output(args, **kwargs):
        if args[0] == 'nginx':
            return 'user nginx nginx;\n'
        assert args[0] == 'curl' and '--unix-socket' in args
        return b'{"users":3}' if healthy else b'{}'
    mod.os = SimpleNamespace(geteuid=lambda: 0)
    mod.sys = SimpleNamespace(argv=['install-users.py', hashlib.sha256(script).hexdigest()])
    mod.subprocess = SimpleNamespace(run=run, check_output=output, DEVNULL=-1)
    healthy = False
    try:
        mod.install()
        raise AssertionError('Missed failed health check')
    except KeyError:
        assert not reader.exists() and not list(unit.iterdir())
    healthy = True
    mod.install()
    assert 'SocketUser=nginx\n' in (unit/'athumbnail-users.socket').read_text()
    assert 'DynamicUser=yes' in (unit/'athumbnail-users.service').read_text()
    assert reader.read_bytes() == script
    calls.clear()
    mod.install()
    assert not any('try-restart' in c for c in calls)
    reader.write_bytes(b'external content')
    try:
        mod.install()
        raise AssertionError('Replaced unrelated service')
    except RuntimeError:
        assert reader.read_bytes() == b'external content'
    assert Path('/var/lib/athumbnail-users/visits.sqlite3').read_bytes() == b'preserve existing users'
print('PASS installation, failed health check rollback, reinstallation, existing state and unexpected file guard')
