#!/usr/bin/env python3
"""Install the optional, socket-activated AThumbNail counter on the Amos host."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile

SERVICE = """# Managed by AThumbNail
[Unit]
Description=AThumbNail unique browser counter
Requires=athumbnail-users.socket
After=athumbnail-users.socket

[Service]
DynamicUser=yes
StateDirectory=athumbnail-users
StateDirectoryMode=0700
ExecStart=/usr/bin/python3 -IB /usr/local/lib/athumbnail-users/reader.py
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
RestrictAddressFamilies=AF_UNIX
UMask=0077
MemoryMax=64M
"""

SOCKET = """# Managed by AThumbNail
[Unit]
Description=AThumbNail private statistics socket

[Socket]
ListenStream=/run/athumbnail-users.sock
SocketUser={worker}
SocketMode=0600
RemoveOnStop=yes

[Install]
WantedBy=sockets.target
"""


def ensure(test, msg):
    if not test:
        raise RuntimeError(msg)


def install():
    ensure(os.geteuid() == 0 and len(sys.argv) == 2, 'Expected root and the SHA-256 of site-users.py')
    script = Path(__file__).with_name('site-users.py').read_bytes()
    ensure(hashlib.sha256(script).hexdigest() == sys.argv[1], 'Unexpected site-users.py')
    config = subprocess.check_output(['nginx', '-T'], stderr=subprocess.DEVNULL, text=True)
    match = re.search(r'(?m)^[ \t]*user[ \t]+([a-z_][a-z0-9_-]*)(?:[ \t]+[a-z_][a-z0-9_-]*)?[ \t]*;', config)
    ensure(match and match[1] != 'root', 'Could not identify non-root nginx worker')
    unit = Path('/etc/systemd/system')
    runtime = Path('/usr/local/lib/athumbnail-users')
    runtime.mkdir(mode=0o755, parents=True, exist_ok=True)
    data = {runtime/'reader.py': script,
            unit/'athumbnail-users.service': SERVICE.encode(),
            unit/'athumbnail-users.socket': SOCKET.format(worker=match[1]).encode()}
    prior = {}
    for filename, contents in data.items():
        parent = filename.parent
        ensure(parent.resolve() == parent and parent.stat().st_uid == 0 and not parent.stat().st_mode & 0o022,
               'Unexpected system directory')
        ensure(not filename.is_symlink(), 'Refusing linked installation')
        if filename.exists():
            mode = filename.stat()
            ensure(mode.st_uid == 0 and stat.S_ISREG(mode.st_mode) and not mode.st_mode & 0o022,
                   'Expected a protected, regular file')
            old = filename.read_bytes()
            if filename.name == 'reader.py':
                ensure(old.startswith(b'#!/usr/bin/env python3\n"""One browser, one row.'), 'Not an AThumbNail counter')
            else:
                ensure(old.startswith(b'# Managed by AThumbNail\n'), 'Unmanaged service')
            prior[filename] = old

    def write(filename, contents):
        with tempfile.NamedTemporaryFile(dir=filename.parent, delete=False) as stream:
            stream.write(contents)
        node = Path(stream.name)
        node.chmod(0o644)
        node.replace(filename)

    def ctl(*args):
        subprocess.run(['systemctl', *args], check=True)

    socket = 'athumbnail-users.socket'
    service = 'athumbnail-users.service'
    socket_file = unit / socket
    try:
        for filename, contents in data.items():
            if prior.get(filename) != contents:
                write(filename, contents)
        ctl('daemon-reload')
        ctl('enable', '--now', socket)
        if socket_file in prior and prior[socket_file] != data[socket_file]:
            ctl('restart', socket)
        if prior != data:
            ctl('try-restart', service)
        raw = subprocess.check_output(['curl', '-fsS', '--max-time', '8', '--noproxy', '*',
                                       '--unix-socket', '/run/athumbnail-users.sock', 'http://localhost/users'])
        ensure(isinstance(json.loads(raw)['users'], int), 'Counter health check failed')
    except BaseException:
        if socket_file not in prior:
            subprocess.run(['systemctl', 'disable', '--now', socket], check=False)
            subprocess.run(['systemctl', 'stop', service], check=False)
        for filename, contents in data.items():
            if filename in prior:
                write(filename, prior[filename])
            elif filename.is_file() and filename.read_bytes() == contents:
                filename.unlink()
        ctl('daemon-reload')
        if socket_file in prior:
            ctl('restart', socket)
        raise
    print('Counter ready')


if __name__ == '__main__':
    os.umask(0o022)
    install()
