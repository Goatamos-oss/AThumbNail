#!/usr/bin/env python3
"""One-time owner installation on amosgame.com. Never run by the publishing key."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

BASE = Path('/opt/amos-hub')
ACCOUNT = 'athpublish'
HOME = Path('/var/lib/athumbnail-publish')
ROOT = HOME / 'site'
RUNTIME = Path('/usr/local/lib/athumbnail-delivery')
SHELL = RUNTIME / 'publisher.py'
UNIT = Path('/etc/systemd/system')
SOCKET = 'athumbnail-community.socket'
SERVICE = 'athumbnail-community.service'
MODULES = ('__init__.py', 'account.py', 'email_login.py', 'dashboard.py', 'desktop_access.py', 'server.py', 'wire.py', 'catalog.py',
           'discussion.py', 'inbox.py', 'support.py', 'schema.sql')

# Only this exact nginx subtree moves. The existing statistics mirror, editor
# and download locations stay in force. Do not inherit the static CORS header
# on responses that use session cookies. The public editor feed opts in itself.
COMMUNITY = r'''
    # AThumbNail restricted delivery
    location = /athumbnail/community { return 308 /athumbnail/community/$is_args$args; }
    location ^~ /athumbnail/community/ {
      try_files $uri $uri/ =404;
      add_header Referrer-Policy "no-referrer" always;
      add_header Cache-Control "no-cache" always;
      add_header X-Content-Type-Options nosniff always;
      add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; form-action 'self' https://github.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" always;
    }
    location ^~ /athumbnail/api/community/ {
      access_log off;
      error_log /dev/null crit;
      client_max_body_size 2304k;
      client_body_timeout 15s;
      proxy_redirect off;
      proxy_connect_timeout 3s;
      proxy_read_timeout 30s;
      proxy_buffering off;
      proxy_pass_request_headers off;
      proxy_set_header Host localhost;
      proxy_set_header Origin $http_origin;
      proxy_set_header Sec-Fetch-Site $http_sec_fetch_site;
      proxy_set_header X-Ath-CSRF $http_x_ath_csrf;
      proxy_set_header X-Ath-Client $remote_addr;
      proxy_set_header Cookie $http_cookie;
      proxy_set_header Content-Type $content_type;
      add_header X-Frame-Options DENY always;
      proxy_pass http://unix:/run/athumbnail-community.sock:/;
    }
    location ^~ /athumbnail/projects/ {
      types { }
      default_type application/octet-stream;
      add_header Content-Disposition "attachment";
      add_header Cache-Control "no-cache" always;
      add_header X-Content-Type-Options nosniff always;
      try_files $uri =404;
    }
'''

SOCKET_CONFIG = '''[Unit]
Description=AThumbNail community private socket

[Socket]
ListenStream=/run/athumbnail-community.sock
SocketUser={worker}
SocketMode=0600
RemoveOnStop=yes

[Install]
WantedBy=sockets.target
'''

SERVICE_CONFIG = '''[Unit]
Description=AThumbNail community
Requires=athumbnail-community.socket
After=athumbnail-community.socket

[Service]
Type=simple
DynamicUser=yes
StateDirectory=athumbnail-community
StateDirectoryMode=0700
UMask=0077
ExecStart=/usr/bin/python3 -IB /usr/local/lib/athumbnail-delivery/run-community.py
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
CapabilityBoundingSet=
TasksMax=24
MemoryMax=272M
LimitCORE=0
Restart=on-failure
RestartSec=3s
'''

ENTRY = '''import sys
sys.path.insert(0, '/usr/local/lib/athumbnail-delivery')
from community.server import main
main()
'''


def check(test, message):
    if not test:
        raise RuntimeError(message)


def key_entry(b64):
    check(re.fullmatch(r'[A-Za-z0-9+/]{68}', b64), 'Expect one Ed25519 public key, base64 field only')
    raw = base64.b64decode(b64, validate=True)
    check(raw[:19] == b'\0\0\0\x0bssh-ed25519\0\0\0\x20' and len(raw) == 51, 'Invalid public key')
    fingerprint = base64.b64encode(hashlib.sha256(raw).digest()).decode().rstrip('=')
    return ('restrict,command="athumbnail-release" ssh-ed25519 ' + b64 + ' AThumbNail-publish\n',
            'SHA256:' + fingerprint)


def routes(original):
    begin, end = '# AThumbNail begin', '# AThumbNail end'
    check(original.count(begin) == original.count(end) == 1, 'Expect an existing AThumbNail release')
    before, part = original.split(begin)
    part, after = part.split(end)
    current, hook = 'root /opt/amos-hub/current;', '    location = /athumbnail/editor {'
    check(part.count(current) == part.count(hook) == 1 and '/athumbnail/api/community/' not in part
          and '# AThumbNail anonymous count' in part and '/athumbnail/api/users' in part,
          'Existing website routes have changed')
    part = part.replace(current, 'root /var/lib/athumbnail-publish/site/active;')
    return before + begin + part.replace(hook, COMMUNITY + hook) + end + after


def atomic(path, body, mode=0o644):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(body if isinstance(body, bytes) else body.encode())
        os.fchmod(f.fileno(), mode)
    os.replace(f.name, path)


def run(*args):
    subprocess.run(args, check=True, stdin=subprocess.DEVNULL)


def reload_site():
    run('nginx', '-t')
    run('systemctl', 'reload', 'nginx')
    time.sleep(1)


def local_session():
    url = 'http://localhost/session'
    result = subprocess.check_output(['curl', '-qfsS', '--max-time', '12',
                                      '--unix-socket', '/run/athumbnail-community.sock', url])
    check('configured' in json.loads(result), 'Check local community service')


def preflight(expected, key):
    import pwd
    check(os.geteuid() == 0 and sys.version_info >= (3, 8), 'Owner installation requires root and Python 3.8+')
    check(Path(sys.executable).resolve() == Path('/usr/bin/python3').resolve(), 'Use the system Python')
    check('/usr/bin/curl' == shutil.which('curl') or Path('/usr/bin/curl').is_file(), 'Check system curl')
    try:
        pwd.getpwnam(ACCOUNT)
    except KeyError:
        pass
    else:
        raise RuntimeError('Account already exists. Never change an existing user.')
    for target in (RUNTIME, HOME, UNIT / SOCKET, UNIT / SERVICE, Path('/run/athumbnail-community.sock')):
        check(not os.path.lexists(target), 'Installation already exists: ' + str(target))
    current = BASE / 'current'
    prev = current.resolve(strict=True)
    check(current.is_symlink() and prev.parent == BASE / 'releases' and prev.name == expected,
          'Current Amos release changed')
    for path in (prev, prev / 'routes.inc', prev / 'athumbnail'):
        check(not path.is_symlink() and path.stat().st_uid == 0, 'Unexpected release ownership')
    for file in (prev / 'athumbnail').rglob('*'):
        check(not file.is_symlink() and (file.is_file() or file.is_dir()), 'Unexpected special file')
    config = subprocess.check_output(['nginx', '-T'], stderr=subprocess.DEVNULL, text=True)
    worker = re.search(r'(?m)^[ \t]*user[ \t]+([a-z_][a-z0-9_-]*)(?:[ \t]+[a-z_][a-z0-9_-]*)?[ \t]*;', config)
    check(worker and worker[1] != 'root', 'Check nginx worker')
    old = (prev / 'routes.inc').read_bytes()
    return prev, worker[1], old, routes(old.decode()), key_entry(key)


def install(expected, key):
    import pwd
    os.umask(0o022)
    prev, worker, old, new, (line, fingerprint) = preflight(expected, key)
    scripts = Path(__file__).resolve().parent
    channel = scripts.parent / 'community'
    owned, configs = [], []
    created = enabled = changed = False
    try:
        for folder in (RUNTIME, HOME):
            folder.mkdir(mode=0o755)
            owned.append(folder)
        (RUNTIME / 'community').mkdir()
        for name in MODULES:
            atomic(RUNTIME / 'community' / name, (channel / name).read_bytes())
        atomic(RUNTIME / 'run-community.py', ENTRY)
        atomic(RUNTIME / 'routes.before', old, 0o600)
        atomic(SHELL, (scripts / 'publisher.py').read_bytes(), 0o755)
        sys.path.insert(0, str(RUNTIME))
        import publisher
        from community import server  # noqa: F401  check runtime imports before switching
        check(publisher.ROOT == ROOT, 'Inconsistent paths')
        print('Preparing AThumbNail', publisher.validate(prev), flush=True)
        (HOME / '.ssh').mkdir()
        initial = ROOT / 'releases' / 'initial'
        initial.mkdir(parents=True)
        # Only this new copy belongs to the isolated publishing account.
        # The old portal and the installed command stay root-owned.
        shutil.copytree(prev / 'athumbnail', initial / 'athumbnail')
        publisher.validate(initial)
        publisher.switch(ROOT, initial)
        run('useradd', '--system', '--no-create-home', '--no-log-init', '--user-group',
            '--home-dir', str(HOME), '--shell', str(SHELL), '--comment', 'AThumbNail publication only', ACCOUNT)
        created = True
        account = pwd.getpwnam(ACCOUNT)
        check(account.pw_shell == str(SHELL) and account.pw_dir == str(HOME) and account.pw_uid > 0,
              'Unexpected release account')
        # Give ownership only of the new site snapshots, never of the home,
        # the key, the runtime, the configuration or community data.
        for path in initial.rglob('*'):
            check(not path.is_symlink() and (path.is_dir() or path.is_file()), 'Unexpected snapshot entry')
            os.chown(path, account.pw_uid, account.pw_gid, follow_symlinks=False)
        for path in (initial, ROOT / 'releases', ROOT):
            os.chown(path, account.pw_uid, account.pw_gid)
        for name, data in ((SOCKET, SOCKET_CONFIG.format(worker=worker)), (SERVICE, SERVICE_CONFIG)):
            atomic(UNIT / name, data)
            configs.append(UNIT / name)
        run('systemctl', 'daemon-reload')
        enabled = True
        run('systemctl', 'enable', '--now', SOCKET)
        local_session()
        check((BASE / 'current').resolve() == prev and (prev / 'routes.inc').read_bytes() == old,
              'Concurrent publication')
        atomic(prev / 'routes.inc', new)
        changed = True
        reload_site()
        publisher.verify_live(initial)
        result = subprocess.check_output(['curl', '-qfsS', '--max-time', '12', '--noproxy', '*',
                                          '--resolve', 'amosgame.com:443:127.0.0.1',
                                          'https://amosgame.com/athumbnail/api/community/session'])
        check('configured' in json.loads(result), 'Check public community status')
        # Enable the one key last. No changes to sshd, other users or sudoers.
        atomic(HOME / '.ssh/authorized_keys', line)
    except BaseException:
        # Roll back only this invocation's changes. Never remove service data,
        # edit another release or delete a pre-existing account.
        if changed:
            check((prev / 'routes.inc').read_text() == new, 'Concurrent route edit, check manually')
            atomic(prev / 'routes.inc', old)
            reload_site()
        if enabled:
            subprocess.run(['systemctl', 'disable', '--now', SOCKET], check=False)
            subprocess.run(['systemctl', 'stop', SERVICE], check=False)
        for f in configs:
            f.unlink()
        if configs:
            run('systemctl', 'daemon-reload')
        if created:
            run('userdel', ACCOUNT)
        for p in owned:
            check(p in (HOME, RUNTIME) and p.resolve() == p, 'Check installation directory')
            shutil.rmtree(p)
        raise
    print('VERIFIED', ACCOUNT, 'restricted key', fingerprint, 'community socket ready')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('expected_release')
    parser.add_argument('ed25519_public_key_base64')
    args = parser.parse_args()
    install(args.expected_release, args.ed25519_public_key_base64)
