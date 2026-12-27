#!/usr/bin/python3 -IB
"""Create the first private SMTP credential on the community host. No mail is sent."""
import getpass
import json
import os
from pathlib import Path
import secrets
import stat
import sys
import tempfile


def prepare(folder, validate):
    folder.mkdir(mode=0o700, exist_ok=True)
    info = folder.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
        raise SystemExit('Use a root-owned, non-writable configuration directory.')
    target = folder / 'ath-email.json'
    if os.path.lexists(target):
        raise SystemExit('Credential already exists. Keep its identity key when updating SMTP settings.')
    host = input('SMTP hostname: ').strip().lower()
    port = int(input('Port [465 TLS / 587 STARTTLS]: ').strip() or '465')
    sender = input('Sender email: ').strip()
    username = input('SMTP username [sender email]: ').strip() or sender
    password = getpass.getpass('SMTP app password (hidden): ')
    config = dict(enabled=True, host=host, port=port, sender=sender, username=username,
                  password=password, key=secrets.token_hex(32))
    temp = tempfile.NamedTemporaryFile(dir=folder, mode='w', encoding='utf-8', delete=False)
    try:
        with temp:
            json.dump(config, temp, indent=2)
            temp.flush()
            os.fsync(temp.fileno())
        if not validate(temp.name):
            raise SystemExit('Invalid mail settings.')
        os.link(temp.name, target)  # never replace an existing identity key
    finally:
        Path(temp.name).unlink(missing_ok=True)
    print('Created', target, 'Store a private backup before enabling email sign-in.')


if __name__ == '__main__':
    if not sys.flags.isolated or os.geteuid() != 0 or not sys.stdin.isatty():
        raise SystemExit('Use sudo /usr/bin/python3 -IB tools/prepare-email.py in a private terminal.')
    os.umask(0o077)
    sys.path.insert(0, '/usr/local/lib/athumbnail-delivery')
    from community import email_login
    try:
        prepare(Path('/etc/athumbnail'), email_login.configuration)
    except (ValueError, email_login.Problem):
        raise SystemExit('Check hostname, port, sender and SMTP credentials.') from None
