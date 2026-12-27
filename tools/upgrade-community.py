#!/usr/bin/python3 -IB
"""One-time, owner-run migration for the original AThumbNail community.

Only the pinned modules, community routes and optional counter can change.
The deployment key cannot invoke this program. Existing accounts, private
credentials, the website, systemd units and SSH configuration stay in place.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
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
# Initial installs can still have the original registration manifest.
# A configured community does not need re-registration.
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
RELEASE_18 = {
    'catalog.py': '2be2c292485669f8a84ab9183de87cc55ddb4dc2f7c68414164f6c6dc447a279',
    'discussion.py': '703550eb01e101e9ff0999edf0c8ec56867aff9c6fa95a6834e8950ba46eff03',
    'schema.sql': 'cea34edcf88531fed070018d3513d19693b0e5ddf7befd1a1f5f4a33a0c0a648',
    'server.py': 'e0a750f4f540d9a6e99ebc07b70aba15c0ca51668e3515e65f33bfc701a2cc4d',
    'support.py': '39f97b80c95482b79f1ba2fca28f97dccd4305f5a387636d42ff7dc547574788',
    'wire.py': 'fc2c6bb829f878b3438d3de864a890087388ccf4e345ca480f027eb7713a282c',
}
EMAIL_RELEASE = {
    'catalog.py': '17b7f51f0d9d576ca6e84e060d897e2417861274b2e015421d688d2013c7ee65',
    'schema.sql': '24603a4914bd0267e259f4f554aa3cb070bd05a351df239c21634f35656f16a0',
    'email_login.py': 'c21d63380b9862fe630be883fce56fd6bfd8e2d76ef58806e34bd71eef9aa288',
    'server.py': 'bb63d70461cf48e6b9d4e2ddf8bd89c4ccfdaf96f7070b11c9a46958d846ae1f',
}
DASHBOARD_RELEASE = {
    'catalog.py': 'ca58ba9940153de08672601800b313fb6c35f8fa1a8c02d3f579750a687ea0ed',
    'schema.sql': '6101f366934f21baf7fa880e3ae9c3127450a320d09e146c08f407e3668243fc',
    'server.py': '19d2d3646b1ad09a6d16b9993ad23aa38a33f0fb67633bff0f82104678a3c851',
}
INCOMING = {
    'desktop_access.py': '8cb66ee89b2d9ea4cf71c48b965b8bc4ae6e1cfb7c093cfa1d8aecb84fcf9cd7',
    **RELEASE_18,
    'account.py': '2ab08b21e623c8d8e84fb5fdeca79efb883952639d3959e9eda772c83de2bf33',
    'catalog.py': '495837ad0fbe346e4eec7c514b54c8fdff66de86dd836967440b03a2c385d353',
    'email_login.py': '5d2c392d67024f844b2a0810fb27854f3aec0e70c90f4ce19b1ac82470ce8c5f',
    'dashboard.py': '449e42debcb0e3ff2822e6c9b53b09bb2ea8fef569ca62af1c68333efa335b75',
    'discussion.py': '19c0ad3081487b78a782c7cda0f5f7e352fdd3c7e2b948101a117cc89439cd31',
    'inbox.py': '782b7fa6117b81d3987e3d48a514cbf43fb2203338257960c8863db8151515a2',
    'schema.sql': '3d7eac1c7ce29db5ff8645ea880d98a6d86532e85a98a3e76e976a451d92bd53',
    'server.py': 'a1f7e585d57b0fb70f8e054081c0eed3ea05950679e77a6a716db57ef863b31c',
    'support.py': '39f97b80c95482b79f1ba2fca28f97dccd4305f5a387636d42ff7dc547574788',
}
CLIENT_HEADER = b'      proxy_set_header X-Ath-Client $remote_addr;\n'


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
COUNT_18 = '78dd51692120d9e58dcaf5fa4b9c711b1c1f3877a89fff8ea8f0075a67343b86'
COUNTER = Path('/usr/local/lib/athumbnail-users/reader.py')
COUNTER_SOCKET = '/run/athumbnail-users.sock'
COUNTER_SOURCE = '50b45a8fc4ab5d1ec29d7e34025579112db3a4e0'
READER_17 = '50ae910adf56db9d1efcb14879a628a66b183e4a3eedffa168ab88e8c26bba11'
READER_18 = '5594d4e03d89759cb4b5dd385104de4c99f4110234e195861a66ec692bbf2497'
ACTIVITY = b'''    location = /athumbnail/api/activity {
      if ($request_method != POST) { return 405; }
      if ($http_origin != "$scheme://$http_host") { return 403; }
      if ($http_sec_fetch_site != same-origin) { return 403; }
      client_max_body_size 1k;
      if ($http_x_athumbnail_probe = 1) { return 204; }
      if ($http_dnt = 1) { return 204; }
      if ($http_sec_gpc = 1) { return 204; }
      if ($cookie_ath_count = off) { return 204; }
      if ($cookie_ath_browser !~ "^[a-f0-9]{32}$") { return 204; }

      set $args "";
      access_log off;
      proxy_connect_timeout 1s;
      proxy_read_timeout 3s;
      proxy_pass_request_headers off;
      proxy_pass_request_body off;
      proxy_set_header Content-Length "";
      proxy_set_header Host localhost;
      proxy_method GET;
      proxy_set_header X-Ath-Session $cookie_ath_browser;
      proxy_pass http://unix:/run/athumbnail-users.sock:/activity;
    }
    location = /athumbnail/api/desktop-active {
      if ($request_method != POST) { return 405; }
      if ($http_origin != "") { return 403; }
      if ($http_cookie != "") { return 403; }
      client_max_body_size 1k;
      if ($http_x_athumbnail_probe = 1) { return 204; }
      if ($http_x_ath_session !~ "^[a-f0-9]{32}$") { return 204; }

      set $args "";
      access_log off;
      proxy_connect_timeout 1s;
      proxy_read_timeout 3s;
      proxy_pass_request_headers off;
      proxy_pass_request_body off;
      proxy_set_header Content-Length "";
      proxy_set_header Host localhost;
      proxy_method GET;
      proxy_set_header X-Ath-Session $http_x_ath_session;
      proxy_set_header X-Ath-Forget $http_x_ath_forget;
      proxy_pass http://unix:/run/athumbnail-users.sock:/desktop-active;
    }
'''
FORGET = b'''      set $ath_forget "";
      if ($ath_optout) { set $ath_forget $cookie_ath_browser; }
      proxy_set_header X-Ath-Forget $ath_forget;
'''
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
    record_location = b'    location = /athumbnail/_record {'
    marker = b'      add_header X-AThumbNail-Count optional;'
    block = block.replace(record_location, ACTIVITY + record_location).replace(marker, FORGET + marker)
    need(checksum(block) == COUNT_18, 'Check migrated count policy')
    return before + begin + block + end + after


def policy(value):
    start, stop = b'# AThumbNail begin', b'# AThumbNail end'
    header = b'    location ^~ /athumbnail/community/ {'
    need(value.count(start) == value.count(stop) == 1, 'Unrecognized portal routes')
    prefix, block = value.split(start)
    body, suffix = block.split(stop)
    body = count_policy(body)
    # Keep browser-provided forwarding headers out of the registration limits.
    api = b'    location ^~ /athumbnail/api/community/ {'
    anchor = b'      proxy_set_header X-Ath-CSRF $http_x_ath_csrf;\n'
    need(body.count(api) == 1, 'Expected one community API location')
    before, rest = body.split(api)
    route, after = rest.split(b'\n    }', 1)
    need(route.count(anchor) == 1 and route.count(b'proxy_pass_request_headers off;') == 1 and
         route.count(b'proxy_pass http://unix:/run/athumbnail-community.sock:/;') == 1 and
         route.lower().count(b'x-ath-client') == route.count(CLIENT_HEADER) <= 1,
         'Check community proxy headers')
    route = route.replace(CLIENT_HEADER, b'').replace(anchor, anchor + CLIENT_HEADER)
    body = before + api + route + b'\n    }' + after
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
        valid = {BEFORE.get(name), RELEASE_17.get(name), RELEASE_18.get(name), EMAIL_RELEASE.get(name), DASHBOARD_RELEASE.get(name), known[name]}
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
        for table in ('registration', 'accounts', 'desktop_grants', 'reviewers', 'notifications', 'inbox_setup',
                      'posts', 'comments', 'comment_reports', 'project_queue',
                      'support_codes', 'support_members', 'support_orders', 'support_videos',
                      'email_settings', 'email_identities', 'email_challenges', 'login_activity'):
            db.execute('SELECT 1 FROM ' + table + ' LIMIT 0')
        need(db.execute('PRAGMA user_version').fetchone() == (1,), 'Unexpected database version')
    finally:
        db.close()
    return {k: v for k, v in source.items() if k not in current or checksum(current[k]) != checksum(v)}


def fetch(commit):
    need(re.fullmatch('[0-9a-f]{40}', commit), 'Use the full audited commit id')
    result = {}
    for name in INCOMING:
        url = 'https://raw.githubusercontent.com/Goatamos-oss/AThumbNail/' + commit + '/community/' + name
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


def new_reader(remote):
    if remote:
        url = ('https://raw.githubusercontent.com/Goatamos-oss/AThumbNail/' + COUNTER_SOURCE +
               '/tools/site-users.py')
        value = subprocess.check_output(['curl', '-qfsS', '--max-filesize', '16384', '--connect-timeout',
                                         '8', '--retry', '2', '--max-time', '23', url])
    else:
        path = Path(__file__).resolve().with_name('site-users.py')
        trusted(path)
        value = path.read_bytes()
    need(checksum(value) == READER_18, 'Check counter source')
    return value


def restart_counter():
    subprocess.run(['systemctl', 'restart', 'athumbnail-users.service'], check=True)


def check_counter(before=False):
    raw = subprocess.check_output(['curl', '-qfsS', '--max-time', '8', '--noproxy', '*', '--unix-socket',
                                   COUNTER_SOCKET, 'http://localhost/users'])
    data = json.loads(raw)
    need(type(data.get('users')) is int and data['users'] >= 0, 'Check installed counter')
    if not before:
        need(data.get('minutes') == 30 and
             all(type(data.get(k)) is int and data[k] >= 0 for k in ('web', 'desktop', 'active')) and
             data['active'] == data['web'] + data['desktop'], 'Check active counter')


def switch(files, current, changes, cfg, old, new, mode, configured, reader=None):
    installed = []
    changed_cfg = False
    changed_counter = False
    try:
        if reader:
            prior, source, permissions = reader
            need(checksum(prior) in (READER_17, READER_18) and checksum(source) == READER_18 and
                 COUNTER.read_bytes() == prior, 'Unexpected changes in installed counter')
            if checksum(prior) != checksum(source):
                atomic(COUNTER, source, permissions)
                changed_counter = True
                restart_counter()
            check_counter()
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
            try:
                if changed_counter:
                    atomic(COUNTER, prior, permissions)
                    restart_counter()
            finally:
                if installed:
                    restart()
        raise


def upgrade(source, install, counter_source):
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
        trusted(COUNTER.parent, True)
        reader_mode = trusted(COUNTER)
        prior = COUNTER.read_bytes()
        need(checksum(prior) in (READER_17, READER_18), 'Check installed counter version')
        check_counter(before=True)
        old = cfg.read_bytes()
        new = policy(old)
        configured = endpoint('session').get('configured')
        need(configured is True, 'Check existing GitHub sign-in')
        print('Checked AThumbNail update. Modules:', len(changes), 'policy:', old != new,
              'activity:', checksum(prior) != READER_18, flush=True)
        if not install:
            return
        # Back up only the source code and policy. Never read the database
        # or OAuth keys from the owner account.
        backup = RUNTIME / ('before-access-' + INCOMING['server.py'][:12])
        if changes or old != new or checksum(prior) != READER_18:
            backup.mkdir(mode=0o700, exist_ok=True)
            trusted(backup, True)
            for name, data in {**current, 'routes.inc': old, 'reader.py': prior}.items():
                dest = backup / name
                if os.path.lexists(dest):
                    trusted(dest)
                    need(dest.read_bytes() == data, 'Check previous backup: ' + name)
                else:
                    atomic(dest, data, 0o600)
        need(root == (BASE / 'current').resolve(strict=True) and old == cfg.read_bytes(),
             'Portal changed during preflight')
        switch(files, current, changes, cfg, old, new, mode, configured, (prior, counter_source, reader_mode))
        print('AThumbNail community OK. GitHub active. Discussion active. Grouped projects active.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', action='store_true')
    parser.add_argument('--fetch', metavar='COMMIT',
                        help='Get the hash-pinned modules from this full public commit id')
    options = parser.parse_args()
    need(sys.version_info >= (3, 8) and sys.flags.isolated and os.geteuid() == 0,
         'Run as owner with /usr/bin/python3 -IB')
    os.umask(0o077)
    upgrade(fetch(options.fetch) if options.fetch else local_source(Path(__file__).resolve().parents[1] / 'community'),
            options.install, new_reader(options.fetch))
