#!/usr/bin/python3 -IB
"""One-time, owner-run migration for the original AThumbNail community.

Only the modules below, the community frame policy, and the optional
browser-count part of the existing site routes can change. The
deployment key cannot invoke this program. Accounts, authentication code,
the public website, the systemd units and SSH configuration stay in place.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time

RUNTIME = Path('/usr/local/lib/athumbnail-delivery')
BASE = Path('/opt/amos-hub')
SERVICE = 'athumbnail-community.service'
SOCKET = '/run/athumbnail-community.sock'
SOURCE = '03a91d6806603c1f5ca0bf377416d9d7af6b2176'
# Initial installs can still have the original registration manifest. A
# configured community does not need re-registration. Do not rewrite it.
ORIGINAL_AUTH = 'adc11cf220344fd81e017d7356085e8e45630abe6683933042dd781c4a925de2'
BEFORE = {
    '__init__.py': 'bee4211daa902f438bc91d2736aac7c841c46faa6e7fc23f382fb02e12c44eec',
    'account.py': '96712c8861ba963cc62071b225896d4aa7f360de4a66f874c1f6b1c826872dc0',
    'catalog.py': '8fcc59b392a0d18a228272de46fa0adf497e6defd0102b8393f02876cbb6480a',
    'schema.sql': '9486bdbddbe14adf3f8200b3b2069c23c59442b6fc4621d673d4e9aacb0bc99c',
    'server.py': 'f94889d0b4e36f2ae873e4f828a6dbc9eea708b598d1dea86fd3c638bebf6e56',
    'wire.py': 'f8a16d8fce14026f2744b913dabfb29762acf8233333bb04f321b299277176d7',
}
RELEASE_17 = {
    'catalog.py': 'b6b6ba4939fadc37971010d472f080db8a793af024f4fba4a33d48ff31faf336',
    'discussion.py': '2778b0a21d104ec18b475e5258c99359dcf3610e05c75cf2152cf2d811f2471f',
    'schema.sql': 'c907cce0bae837d035ee93cea5970a2712e23a5eb8b51d8118ee4b3d352dd4b6',
    'server.py': '6f0a52f9d15ccea08bb230c40c3986a7507412ff47514447ea80db241dfee389',
    'wire.py': '62e4c71da21a20a60f7f1884d74a62799933e308b9c5a6dad13cab03f60b30b2',
}
INCOMING = {
    'catalog.py': '2be2c292485669f8a84ab9183de87cc55ddb4dc2f7c68414164f6c6dc447a279',
    'discussion.py': '703550eb01e101e9ff0999edf0c8ec56867aff9c6fa95a6834e8950ba46eff03',
    'schema.sql': 'cea34edcf88531fed070018d3513d19693b0e5ddf7befd1a1f5f4a33a0c0a648',
    'server.py': 'e0a750f4f540d9a6e99ebc07b70aba15c0ca51668e3515e65f33bfc701a2cc4d',
    'support.py': '39f97b80c95482b79f1ba2fca28f97dccd4305f5a387636d42ff7dc547574788',
    'wire.py': 'fc2c6bb829f878b3438d3de864a890087388ccf4e345ca480f027eb7713a282c',
}


def need(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def checksum(value):
    return hashlib.sha256(value.replace(b'\r\n', b'\n')).hexdigest()


def trusted(path, folder=False):
    st = path.lstat()
    need(st.st_uid == 0 and st.st_mode & 0o022 == 0 and
         (stat.S_ISDIR(st.st_mode) if folder else stat.S_ISREG(st.st_mode) and st.st_nlink == 1),
         'Unexpected file or owner: ' + path.name)
    return stat.S_IMODE(st.st_mode)


# Pinned fragments keep this one-off migration independent of the checkout on
# the server. Only the anonymous counter routes are touched, never portal rules.
COUNT_17 = 'df39af6dbf1f4e6b0f7caf98f99398045a52a7fc76305182b1b82cc5942c4068'
COUNT_18 = '157c803f148d113e1191a33c01a0aa9f64556e99b2e4ed7646658b57ea0fec97'
NAVIGATE = (b'      if ($http_sec_fetch_mode != navigate) { set $ath_browser ""; }\n'
            b'      if ($http_sec_fetch_dest = iframe) { set $ath_browser ""; }\n')
PRIVACY = b'''      # Respect browser privacy signals even on direct links.
      set $ath_optout 0;
      if ($cookie_ath_count = off) { set $ath_optout 1; }
      if ($http_dnt = 1) { set $ath_optout 1; }
      if ($http_sec_gpc = 1) { set $ath_optout 1; }
      if ($ath_optout) {
        set $ath_browser "";
        set $ath_set "ath_browser=; Path=/athumbnail/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
      }
      add_header Set-Cookie $ath_set;
'''
ELIGIBLE = b'      if ($ath_browser = "") { set $ath_set ""; }\n' + PRIVACY


def count_policy(body):
    begin = b'    # AThumbNail anonymous count\n'
    end = b'      types { }'
    need(body.count(begin) == 1, 'Check count section')
    before, rest = body.split(begin)
    block, end, after = rest.partition(end)
    need(end and b'/athumbnail/downloads/' in block, 'Check downloads location')
    if checksum(block) == COUNT_18:
        return body
    need(checksum(block) == COUNT_17, 'Unrecognized count policy')
    header = b'      add_header Set-Cookie $ath_set;\n'
    start = block.index(b'      set $ath_browser $cookie_ath_browser;')
    first = block.index(header) + len(header)
    # The public total never needs a browser identifier.
    block = (block[:start] + b'      set $ath_set "";\n' + PRIVACY +
             b'\n      add_header X-AThumbNail-Count optional;' + block[first:].replace(header, b''))
    record = b'      proxy_set_header X-Ath-Browser $ath_browser;'
    block = block.replace(record, b'      if ($ath_browser = "") { return 204; }\n' + record)
    editor = b'      mirror_request_body off;\n'
    block = block.replace(editor, editor + NAVIGATE + ELIGIBLE, 1)
    block = block[:-1] + ELIGIBLE + block[-1:]
    need(checksum(block) == COUNT_18, 'Check migrated count policy')
    return before + begin + block + end + after


def policy(value):
    start, stop = b'# AThumbNail begin', b'# AThumbNail end'
    header = b'    location ^~ /athumbnail/community/ {'
    need(value.count(start) == value.count(stop) == 1, 'Unrecognized portal routes')
    prefix, block = value.split(start)
    body, suffix = block.split(stop)
    body = count_policy(body)
    need(body.count(header) == 1, 'Expected one community location')
    first, rem = body.split(header)
    location, last = rem.split(b'\n    }', 1)
    old = b"connect-src 'self'; form-action 'self' https://github.com;"
    new = old.replace(b'form-action', b"frame-src 'self'; form-action")
    need(location.count(b'add_header Content-Security-Policy ') == 1 and
         b"frame-ancestors 'none'" in location and b"default-src 'none'" in location and
         ((location.count(old) == 1 and b'frame-src' not in location) or
          (location.count(new) == 1 and location.count(b'frame-src') == 1)), 'Check current community policy')
    return prefix + start + first + header + location.replace(old, new) + b'\n    }' + last + stop + suffix


def validate(source, current):
    need(set(source) == set(INCOMING), 'Check upgrade package')
    known = {**BEFORE, **INCOMING}
    need(set(BEFORE) <= set(current) <= set(known), 'Check installed files')
    for name, value in current.items():
        valid = {BEFORE.get(name), RELEASE_17.get(name), known[name]}
        if name == 'account.py':
            valid.add(ORIGINAL_AUTH)
        need(checksum(value) in valid,
             'Check installed ' + name + ' (' + checksum(value)[:12] + ')')
    for name, value in source.items():
        need(checksum(value) == INCOMING[name], 'Bad update: ' + name)
        if name.endswith('.py'):
            compile(value, name, 'exec')
    # Check that both the previous schema and the new one are idempotent.
    # This database is temporary and contains no user data.
    db = sqlite3.connect(':memory:')
    try:
        for data in (current, source, source):
            db.executescript(data['schema.sql'].decode('utf-8'))
        for table in ('registration', 'accounts', 'posts', 'comments', 'comment_reports', 'project_queue',
                      'support_codes', 'support_members', 'support_orders', 'support_videos'):
            db.execute('SELECT 1 FROM ' + table + ' LIMIT 0')
        need(db.execute('PRAGMA user_version').fetchone() == (1,), 'Unexpected database version')
    finally:
        db.close()
    return {k: v for k, v in source.items() if k not in current or checksum(current[k]) != checksum(v)}


def fetch():
    result = {}
    for name in INCOMING:
        url = 'https://raw.githubusercontent.com/Goatamos-oss/AThumbNail/' + SOURCE + '/community/' + name
        value = subprocess.check_output(['curl', '-qfsS', '--max-filesize', '131072', '--connect-timeout',
                                         '8', '--retry', '2', '--max-time', '23', url])
        need(checksum(value) == INCOMING[name], 'Download did not match: ' + name)
        result[name] = value
    return result


def local_source(folder):
    for name in INCOMING:
        trusted(folder / name)
    return {name: (folder / name).read_bytes() for name in INCOMING}


def atomic(path, value, mode):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(value)
        tmp.flush()
        os.fchmod(tmp.fileno(), mode)
        os.fsync(tmp.fileno())
    try:
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def endpoint(path):
    raw = subprocess.check_output(['curl', '-qfsS', '--max-time', '8', '--unix-socket',
                                   SOCKET, 'http://localhost/' + path])
    return json.loads(raw)


def health(configured):
    for cycle in range(4):
        try:
            meta = endpoint('session')
            if (meta.get('configured') is configured and meta.get('discussion') is True and
                    meta.get('layerGroups') is True and 'support' not in meta):
                feed = endpoint('comments/ice-rush?size=1')
                if isinstance(feed.get('items'), list):
                    return
        except (ValueError, subprocess.CalledProcessError):
            pass
        if cycle < 3:
            time.sleep(1)
    raise RuntimeError('Community status check failed')


def reload_nginx():
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)


def restart():
    subprocess.run(['systemctl', 'restart', SERVICE], check=True)


def switch(files, current, changes, cfg, old, new, mode, configured):
    installed = []
    changed_cfg = False
    try:
        for name, value in changes.items():
            atomic(files / name, value, 0o644)
            installed.append(name)
        if old != new:
            atomic(cfg, new, mode)
            changed_cfg = True
            reload_nginx()
        if changes:
            restart()
        health(configured)
    except BaseException:
        # Existing processes read code from memory. Restore the exact old
        # modules and restart only this service. Extra empty tables are safe
        # to retain and no user database is replaced during rollback.
        for name in reversed(installed):
            if name in current:
                atomic(files / name, current[name], 0o644)
            else:
                (files / name).unlink()
        try:
            if changed_cfg:
                atomic(cfg, old, mode)
                reload_nginx()
        finally:
            if installed:
                restart()
        raise


def upgrade(source, install):
    import fcntl
    files = RUNTIME / 'community'
    root = (BASE / 'current').resolve(strict=True)
    need(root.parent == BASE / 'releases' and (BASE / 'current').is_symlink(),
         'Check portal symlink')
    for folder in (RUNTIME, files, BASE, root.parent, root):
        trusted(folder, True)
    cfg = root / 'routes.inc'
    mode = trusted(cfg)
    with (RUNTIME / 'run-community.py').open('rb') as lock:
        trusted(RUNTIME / 'run-community.py')
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        current = {}
        for name in {**BEFORE, **INCOMING}:
            entry = files / name
            if os.path.lexists(entry):
                trusted(entry)
                current[name] = entry.read_bytes()
        changes = validate(source, current)
        old = cfg.read_bytes()
        new = policy(old)
        configured = endpoint('session').get('configured')
        need(configured is True, 'Check existing GitHub sign-in')
        print('Checked AThumbNail update. Modules:', len(changes), 'policy:', old != new, flush=True)
        if not install:
            return
        # Back up only the source code and policy. Never read the database
        # or OAuth keys from the owner account.
        backup = RUNTIME / ('before-' + SOURCE[:12])
        if changes or old != new:
            backup.mkdir(mode=0o700, exist_ok=True)
            trusted(backup, True)
            for name, data in {**current, 'routes.inc': old}.items():
                dest = backup / name
                if os.path.lexists(dest):
                    trusted(dest)
                    need(dest.read_bytes() == data, 'Check previous backup: ' + name)
                else:
                    atomic(dest, data, 0o600)
        need(root == (BASE / 'current').resolve(strict=True) and old == cfg.read_bytes(),
             'Portal changed during preflight')
        switch(files, current, changes, cfg, old, new, mode, configured)
        print('AThumbNail community OK. GitHub active. Discussion active. Grouped projects active.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--fetch', action='store_true',
                        help='Get the pinned files from the public repository')
    options = parser.parse_args()
    need(sys.version_info >= (3, 8) and sys.flags.isolated and os.geteuid() == 0,
         'Run as owner with /usr/bin/python3 -IB')
    os.umask(0o077)
    upgrade(fetch() if options.fetch else local_source(Path(__file__).resolve().parents[1] / 'community'),
            options.install)
