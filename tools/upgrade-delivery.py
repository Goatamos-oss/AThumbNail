#!/usr/bin/python3 -IB
"""Owner-only update of the already restricted AThumbNail release command.

Use a private directory containing this file and the reviewed publisher.py.
No commands, source files, URLs or paths are accepted over the release key.
No changes to login, SSH, nginx, community data, active site or other services.
"""
import argparse
import hashlib
import os
from pathlib import Path
import re
import stat
import sys
import tempfile

INSTALL = Path('/usr/local/lib/athumbnail-delivery')
COMMAND = INSTALL / 'publisher.py'
HOME = Path('/var/lib/athumbnail-publish')
SITE = HOME / 'site'
USER = 'athpublish'
PRIOR = '102639142e3c131c526b1dc05510e1cd7ea820527911790dc0d215064c766041'


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify_payload(previous, incoming, expected):
    check(re.fullmatch(r'[a-f0-9]{64}', expected) and digest(incoming) == expected,
          'Replacement command failed verification')
    check(incoming.startswith(b'#!/usr/bin/python3 -IB\n') and len(incoming) < 65536,
          'Unexpected replacement command')
    compile(incoming, 'publisher.py', 'exec')
    if previous == incoming:
        return False
    check(digest(previous.replace(b'\r\n', b'\n')) == PRIOR,
          'Unrecognized installed release command. No replacement was made.')
    return True


def inventory_dirs(initial, owner, uid):
    # The first installation made a private, root-owned copy of the static
    # AThumbNail site. Later releases already belong to athpublish. Never grant
    # write access to the original portal or change the ownership of any file.
    if not os.path.lexists(initial):
        return []
    check(not initial.is_symlink() and initial.is_dir() and not initial.is_mount(),
          'Unexpected initial snapshot')
    device = initial.stat().st_dev
    check(sorted(p.name for p in initial.iterdir()) == ['athumbnail'] and
          (initial / 'athumbnail').is_dir(), 'Check initial site layout')
    pending = []
    for folder in [initial, *initial.rglob('*')]:
        info = folder.lstat()
        check(info.st_dev == device and info.st_uid in (owner, uid) and
              not info.st_mode & 0o022, 'Unexpected owner or permissions in initial snapshot')
        if stat.S_ISDIR(info.st_mode):
            check(not folder.is_mount(), 'Unexpected mount')
            if info.st_uid == owner:
                pending.append((folder.relative_to(initial), info.st_dev, info.st_ino))
        else:
            check(stat.S_ISREG(info.st_mode), 'Unexpected entry in initial snapshot')
    return sorted(pending, key=lambda row: len(row[0].parts), reverse=True)


def check_path(path, uid, is_dir=False):
    info = path.lstat()
    check(path.resolve(strict=True) == path and info.st_uid == uid and not info.st_mode & 0o022
          and (stat.S_ISDIR(info.st_mode) if is_dir else stat.S_ISREG(info.st_mode)),
          'Unexpected publisher path or permissions: ' + path.name)


def transfer_dirs(initial, pending, uid, gid):
    # Pin each directory by its device and inode before changing ownership.
    # No symlink traversal, no chown on files. Publish the top directory last.
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY
    for relative, device, inode in pending:
        fd = os.open(initial, flags)
        try:
            for name in relative.parts:
                child = os.open(name, flags, dir_fd=fd)
                os.close(fd)
                fd = child
            info = os.fstat(fd)
            check(info.st_uid == 0 and (info.st_dev, info.st_ino) == (device, inode),
                  'Initial snapshot changed during update')
            os.fchown(fd, uid, gid)
        finally:
            os.close(fd)


def write_command(path, source):
    part = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
            part = Path(out.name)
            out.write(source)
            out.flush()
            os.fchmod(out.fileno(), 0o755)
            os.fsync(out.fileno())
        check(part.read_bytes() == source, 'Short write')
        os.replace(part, path)
    finally:
        if part and part.exists():
            part.unlink()


def upgrade(expected, install):
    import fcntl
    import pwd
    check(os.geteuid() == 0 and sys.flags.isolated and sys.version_info >= (3, 8),
          'Run separately as owner with the isolated system Python')
    account = pwd.getpwnam(USER)
    uid, gid = account.pw_uid, account.pw_gid
    check(uid > 0 and gid > 0 and account.pw_shell == str(COMMAND) and account.pw_dir == str(HOME),
          'Expected the existing restricted account')
    stage = Path(__file__).resolve().parent
    check(stage != INSTALL, 'Use a separate staging directory')
    for folder in (stage, HOME, HOME / '.ssh', INSTALL):
        check_path(folder, 0, True)
    for file in (stage / 'publisher.py', COMMAND, HOME / '.ssh/authorized_keys'):
        check_path(file, 0)
    for folder in (SITE, SITE / 'releases'):
        check_path(folder, uid, True)
    lock = SITE / 'publish.lock'
    check_path(lock, uid)
    with os.fdopen(os.open(lock, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as handle:
        check(stat.S_ISREG(os.fstat(handle.fileno()).st_mode), 'Expected a regular lock')
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        before = COMMAND.read_bytes()
        after = (stage / 'publisher.py').read_bytes()
        replace = verify_payload(before, after, expected)
        initial = SITE / 'releases/initial'
        pending = inventory_dirs(initial, 0, uid)
        if not install:
            print('AThumbNail ready, directories:', len(pending), 'update:', replace)
            return
        # Old command is still functional if interrupted during migration.
        if replace:
            backup = INSTALL / ('publisher.' + PRIOR + '.previous')
            if os.path.lexists(backup):
                check_path(backup, 0)
                check(backup.read_bytes() == before, 'Unexpected prior backup')
            else:
                write_command(backup, before)
        transfer_dirs(initial, pending, uid, gid)
        if replace:
            write_command(COMMAND, after)
        check(COMMAND.read_bytes() == after, 'Verify installed publisher')
        print('AThumbNail command OK', expected[:16], 'dirs', len(pending))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('sha256')
    parser.add_argument('--install', action='store_true')
    args = parser.parse_args()
    try:
        upgrade(args.sha256, args.install)
    except (OSError, RuntimeError, ValueError, KeyError) as exc:
        sys.exit('AThumbNail update stopped: ' + str(exc))
