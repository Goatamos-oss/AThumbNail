#!/usr/bin/python3 -IB
"""Forced command for the unprivileged AThumbNail release key.

Only public release archives under the project's fixed GitHub repository are
accepted. No shell, user-defined URL or executable hook. The optional upload
accepts one bounded archive on stdin after a GitHub release metadata check.
No code from the archive is ever run by the publisher.
"""
import contextlib
import errno
import gzip
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

HOME = Path('/var/lib/athumbnail-publish')
ROOT = HOME / 'site'
CURL = '/usr/bin/curl'
SOURCE = 'https://github.com/Goatamos-oss/AThumbNail/releases/download/'
RELEASE = 'https://api.github.com/repos/Goatamos-oss/AThumbNail/releases/tags/'
MAX = 128 * 1024 * 1024
VERSION = r'[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}'
SHA = r'[0-9a-f]{64}'
ID = '(?:initial|' + SHA + ')'
FILES = re.compile(r'athumbnail/(?:[a-zA-Z0-9_-]{1,64}/){0,5}[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}'
                   r'\.(?:css|js|json|html|svg|webp|png|txt|woff2|athumb|atw|exe|exe\.sha256)')
EXTRAS = {'home-link.html', 'home-link.css', 'deploy-amos.py', 'install-users.py', 'site-users.py'}
KEEP = 6  # active release plus five distinct earlier versions
INSTALLER = re.compile(r'AThumbNail-(' + VERSION + r')-win-x64\.exe(?:\.sha256)?')


def check(test, message):
    if not test:
        raise ValueError(message)


def hashfile(file):
    result = hashlib.sha256()
    with file.open('rb') as stream:
        for part in iter(lambda: stream.read(262144), b''):
            result.update(part)
    return result.hexdigest()


class LimitedTarReader:
    """Count decompressed bytes, including metadata and trailing data."""
    def __init__(self, source):
        self.source = source
        self.remaining = MAX * 2

    def read(self, size):
        block = self.source.read(min(size, self.remaining + 1))
        self.remaining -= len(block)
        check(self.remaining >= 0, 'Archive too big')
        return block


def unpack(archive, directory, version):
    exe = 'athumbnail/downloads/AThumbNail-' + version + '-win-x64.exe'
    found, total = set(), 0
    # Bound the uncompressed archive as well as the extracted files, including
    # PAX headers. Construct target names ourselves and ignore metadata.
    with gzip.open(archive, 'rb') as zipped:
        source = LimitedTarReader(zipped)
        with tarfile.open(fileobj=source, mode='r|', bufsize=262144) as tar:
            for entry in tar:
                name = entry.name
                check(entry.isfile() and not entry.issparse() and 0 < entry.size <= MAX,
                      'Only ordinary site files accepted')
                total += entry.size
                check(name not in found and total <= MAX * 2 and len(found) < 2500, 'Bad bundle size')
                found.add(name)
                if name in EXTRAS:
                    continue
                check(FILES.fullmatch(name) and '..' not in name, 'Invalid path')
                if name.startswith('athumbnail/downloads/') or '.exe' in name:
                    check(name in (exe, exe + '.sha256'), 'Unexpected installer')
                target = directory / name
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open('xb') as dest, tar.extractfile(entry) as src:
                    shutil.copyfileobj(src, dest, 262144)
                check(target.stat().st_size == entry.size, 'Truncated asset')
                target.chmod(0o644)
        # Finish gzip CRC and size checks even when tar stopped at a zero block.
        while source.read(262144):
            pass
    validate(directory, version, True)


def validate(directory, version=None, community=False):
    check(directory.is_dir() and not directory.is_symlink(), 'Release missing')
    site = directory / 'athumbnail'
    check(not site.is_symlink() and site.is_dir(), 'Missing site root')
    info = json.loads((site / 'release.json').read_bytes())
    v = info['version']
    check(info['project'] == 'AThumbNail' and re.fullmatch(VERSION, v) and (version is None or v == version),
          'Wrong project or version')
    name = 'AThumbNail-' + v + '-win-x64.exe'
    meta, exe = info['windows'], site / 'downloads' / name
    check(meta['file'] == name and exe.stat().st_size == meta['bytes'] and
          hashfile(exe) == meta['sha256'], 'Wrong installer')
    check(Path(str(exe) + '.sha256').read_text('ascii').split() == [meta['sha256'], name],
          'Checksum file mismatch')
    check(name in (site / 'index.html').read_text('utf-8'), 'Homepage mismatch')
    editor = site / 'editor'
    manifest = json.loads((editor / 'files.json').read_bytes())
    files = manifest['files']
    check(manifest['version'] == v and {'app.js','app.css','index.html','LICENSES.txt'} <= files.keys()
          and 76 <= len(files) <= 500, 'Editor mismatch')
    for item, digest in files.items():
        check(FILES.fullmatch('athumbnail/editor/' + item) and '..' not in item and
              hashfile(editor / item) == digest, 'Editor content mismatch')
    if community:
        for asset in ('community/index.html', 'community/shelf.js', 'community/app.js', 'system.css'):
            check((site / asset).is_file(), 'Community missing')
    return v


def download(directory, version, suffix, checksum):
    name = 'AThumbNail-' + version + '-amosgame' + suffix + '.tar.gz'
    url = SOURCE + 'v' + version + '/' + name
    dest = directory / 'site.tar.gz'
    subprocess.run([CURL, '-q', '--fail', '--silent', '--show-error', '--location',
                    '--max-redirs', '4', '--proto', '=https', '--proto-redir', '=https',
                    '--retry', '1', '--max-filesize', str(MAX), '--connect-timeout', '20',
                    '--max-time', '360', '--output', str(dest), url],
                   stdin=subprocess.DEVNULL, env={'PATH': '/usr/bin:/bin'}, check=True, timeout=770)
    check(dest.stat().st_size <= MAX and hashfile(dest) == checksum, 'Archive checksum mismatch')
    return dest


def published_size(version, suffix, checksum):
    """Never trust an uploaded archive's local hash as proof of publication."""
    tag = 'v' + version
    name = 'AThumbNail-' + version + '-amosgame' + suffix + '.tar.gz'
    url = SOURCE + tag + '/' + name
    data = subprocess.check_output(
        [CURL, '-q', '--fail', '--silent', '--proto', '=https', '--max-filesize', '2097152',
         '--connect-timeout', '12', '--max-time', '25', '--retry', '1',
         '--header', 'Accept: application/vnd.github+json',
         '--user-agent', 'AThumbNail-release', RELEASE + tag],
        stdin=subprocess.DEVNULL, env={'PATH': '/usr/bin:/bin'}, timeout=55)
    meta = json.loads(data)
    check(meta.get('tag_name') == tag and meta.get('draft') is False and meta.get('prerelease') is False,
          'Not a public stable release')
    matches = [a for a in meta['assets'] if a.get('name') == name]
    check(len(matches) == 1, 'Site asset is missing or ambiguous')
    a = matches[0]
    check(a.get('browser_download_url') == url and a.get('state') == 'uploaded'
          and a.get('digest') == 'sha256:' + checksum, 'Site asset metadata mismatch')
    size = a.get('size')
    check(type(size) is int and 0 < size <= MAX, 'Invalid published size')
    return size


def receive(directory, version, suffix, checksum, stream):
    size = published_size(version, suffix, checksum)
    dest = directory / 'site.tar.gz'
    digest = hashlib.sha256()
    with dest.open('xb') as out:
        while size:
            block = stream.read(min(262144, size))
            check(block, 'Upload truncated')
            size -= len(block)
            digest.update(block)
            out.write(block)
    check(not stream.read(1) and digest.hexdigest() == checksum, 'Upload size or checksum mismatch')
    return dest


def release(root, item):
    check(re.fullmatch(ID, item), 'Unknown release')
    return root / 'releases' / item


def current(root):
    p = (root / 'active').resolve(strict=True)
    check(p == release(root, p.name), 'Wrong active site')
    return p


def switch(root, new):
    check(new == release(root, new.name) and new.is_dir() and not new.is_symlink(), 'Bad release')
    pointer = root / '.next'
    with contextlib.suppress(FileNotFoundError):
        pointer.unlink()
    pointer.symlink_to('releases/' + new.name, target_is_directory=True)
    pointer.replace(root / 'active')


def verify_live(directory):
    def local(tail, limit):
        return [CURL, '-q', '--fail', '--silent', '--max-time', '18', '--max-filesize', str(limit),
                '--noproxy', '*', '--resolve', 'amosgame.com:443:127.0.0.1',
                '--header', 'X-AThumbNail-Probe: 1', 'https://amosgame.com/athumbnail/' + tail]

    def get(tail):
        return subprocess.check_output(local(tail, 2097152), stdin=subprocess.DEVNULL,
                                       env={'PATH': '/usr/bin:/bin'}, timeout=20)
    site = directory / 'athumbnail'
    for name, target in (('', 'index.html'), ('release.json', 'release.json'), ('editor/', 'editor/index.html')):
        check(get(name) == (site / target).read_bytes(), 'Live verification failed')
    info = json.loads((site / 'release.json').read_bytes())['windows']
    digest, size = hashlib.sha256(), 0
    with subprocess.Popen(local('downloads/' + info['file'], info['bytes']), stdin=subprocess.DEVNULL,
                          env={'PATH': '/usr/bin:/bin'}, stdout=subprocess.PIPE) as client:
        for block in iter(lambda: client.stdout.read(262144), b''):
            size += len(block)
            check(size <= info['bytes'], 'Excessive download size')
            digest.update(block)
        check(client.wait(timeout=20) == 0 and size == info['bytes'] and digest.hexdigest() == info['sha256'],
              'Download verification failed')
    check(type(json.loads(get('api/users')).get('users')) is int, 'Counter unavailable')
    if (site / 'community/index.html').is_file():
        check(get('community/') == (site / 'community/index.html').read_bytes(), 'Community verification failed')
        check('configured' in json.loads(get('api/community/session')), 'Community service unavailable')


def stage(root, previous, dest, version, suffix, sha, fetch):
    check(shutil.disk_usage(root).free >= MAX * 5, 'Not enough space to stage')
    with tempfile.TemporaryDirectory(dir=root) as work:
        tmp = Path(work)
        archive = fetch(tmp, version, suffix, sha)
        unpack(archive, tmp, version)
        archive.unlink()
        folder = tmp / 'athumbnail/downloads'
        for file in carried_installers(root, previous, version):
            if (folder / file.name).exists():
                continue
            try:
                os.link(file, folder / file.name)
            except OSError as why:
                if why.errno not in (errno.EPERM, errno.EXDEV, errno.EACCES):
                    raise
                shutil.copyfile(file, folder / file.name)
        tmp.chmod(0o755)
        tmp.rename(dest)


def version_key(version):
    return tuple(map(int, version.split('.')))


def carried_installers(root, previous, version):
    """Budget links before staging. A rollback must not strand newer packages."""
    packages = {}
    try:
        records, _ = inventory(root)
        # Prefer complete pairs from the release which created the installer.
        for folder, primary, files in records:
            for file, v in files.items():
                digest = Path(str(file) + '.sha256')
                if file.suffix == '.exe' and digest in files and (v not in packages or v == primary):
                    packages[v] = (file, digest)
    except (OSError, KeyError, ValueError, TypeError):
        # Never read through an invalid backup. Only carry known public pairs
        # from the previously verified site if another snapshot is unusual.
        packages.clear()
        folder = previous / 'athumbnail/downloads'
        if folder.is_dir() and folder.resolve(strict=True) == folder and not folder.is_mount():
            for file in folder.iterdir():
                m = INSTALLER.fullmatch(file.name)
                if not m or file.suffix != '.exe':
                    continue
                pair = (file, Path(str(file) + '.sha256'))
                if all(p.is_file() and not p.is_symlink() for p in pair):
                    packages[m[1]] = pair
    older = sorted((v for v in packages if version_key(v) < version_key(version)), key=version_key, reverse=True)
    for v in older[:KEEP-1]:
        yield from packages[v]


def inventory(root):
    """Return validated paths only. Never follow user-created links or mounts."""
    releases = root / 'releases'
    check(releases.resolve(strict=True) == releases, 'Unexpected releases path')
    records, installed = [], set()
    for folder in releases.iterdir():
        if not re.fullmatch(ID, folder.name):
            continue
        check(folder.resolve(strict=True) == folder and not folder.is_mount() and folder.is_dir(),
              'Invalid snapshot')
        site = folder / 'athumbnail'
        check(list(folder.iterdir()) == [site] and site.is_dir() and not site.is_symlink()
              and not site.is_mount(), 'Unexpected snapshot contents')
        downloads = site / 'downloads'
        check(downloads.is_dir() and not downloads.is_symlink() and not downloads.is_mount(),
              'Invalid download directory')
        meta = site / 'release.json'
        check(not meta.is_symlink() and meta.is_file() and meta.stat().st_size <= 65536, 'Bad release record')
        data = json.loads(meta.read_bytes())
        version = data['version']
        check(data['project'] == 'AThumbNail' and re.fullmatch(VERSION, version) and
              data['windows']['file'] == 'AThumbNail-' + version + '-win-x64.exe', 'Wrong snapshot')
        files = {}
        for file in downloads.iterdir():
            m = INSTALLER.fullmatch(file.name)
            check(m and not file.is_symlink() and file.is_file(), 'Unrecognized download')
            files[file] = m[1]
            if file.suffix == '.exe':
                installed.add(m[1])
        check(downloads / data['windows']['file'] in files, 'Missing primary installer')
        records.append((folder, version, files))
    return records, installed


def retention_plan(root, active):
    # Do not discard newer snapshots on a deliberate rollback or downgrade.
    check(current(root) == active, 'Active site changed')
    records, installed = inventory(root)
    newest = sorted(installed, key=version_key, reverse=True)
    if not any(d == active and v == newest[0] for d, v, _ in records):
        return [], [], []
    retained = newest[:KEEP]
    keep = {}
    for d, v, _ in sorted(records, key=lambda rec: (rec[0].stat().st_mtime_ns, rec[0].name)):
        if v in retained:
            keep[v] = d
    keep[newest[0]] = active
    old, files = [], []
    for directory, version, entries in records:
        if keep.get(version) == directory:
            files.extend(file for file, v in entries.items() if v not in retained)
        else:
            check(directory != active and directory.parent == root / 'releases', 'Protected snapshot')
            for path in directory.rglob('*'):
                check(not path.is_symlink() and ((path.is_dir() and not path.is_mount()) or
                      (path.is_file() and FILES.fullmatch(path.relative_to(directory).as_posix()))),
                      'Unknown data in old snapshot')
            old.append(directory)
    return retained, old, files


def prune_verified(root, active):
    # No network command accepts a path, retention count or deletion request.
    # Hold the same publication lock throughout verification and retention.
    keep, old, files = retention_plan(root, active)
    check(current(root) == active, 'Active release changed')
    for folder in old:
        check(folder.parent == root / 'releases' and folder != active and
              folder.resolve(strict=True) == folder and re.fullmatch(ID, folder.name), 'Unsafe snapshot')
        shutil.rmtree(folder)
    for f in files:
        check(f == f.resolve(strict=True) and f.is_file() and INSTALLER.fullmatch(f.name) and
              f.parent.parent.parent.parent == root / 'releases', 'Unexpected installer path')
        f.unlink()
    return {'versions': keep, 'snapshotsRemoved': len(old), 'filesRemoved': len(files)}


def command(root, cmd, fetch=download, probe=verify_live, stream=None, receive_timeout=None):
    previous = current(root)
    if cmd == 'status':
        result = {'active': previous.name, 'version': validate(previous), 'direct': True, 'keep': KEEP,
                  'releases': sorted(p.name for p in (root / 'releases').iterdir() if re.fullmatch(ID, p.name))}
        try:
            result['installed'] = sorted(inventory(root)[1], key=version_key, reverse=True)
        except (OSError, KeyError, ValueError, TypeError):
            result['retentionPending'] = True
        return result
    send = re.fullmatch(r'publish (' + VERSION + r')(-r[1-9][0-9]{0,2})? (' + SHA + r')( --direct)?', cmd)
    back = re.fullmatch('rollback (' + ID + ')', cmd)
    if send:
        version, rev, sha, direct = send.groups()
        dest = release(root, sha)
        if direct:
            check(stream is not None, 'Missing upload')
            def upload(folder, v, suffix, checksum):
                if receive_timeout:
                    signal.alarm(receive_timeout)
                try:
                    return receive(folder, v, suffix, checksum, stream)
                finally:
                    if receive_timeout:
                        signal.alarm(0)
            if not dest.exists():
                stage(root, previous, dest, version, rev or '', sha, upload)
            else:
                # Drain and verify a repeated upload before reusing the snapshot.
                with tempfile.TemporaryDirectory(dir=root) as work:
                    upload(Path(work), version, rev or '', sha)
        elif not dest.exists():
            stage(root, previous, dest, version, rev or '', sha, fetch)
        validate(dest, version, True)
    elif back:
        dest = release(root, back[1])
        version = validate(dest)
    else:
        raise ValueError('Release key permits only status, publish and rollback')
    switch(root, dest)
    try:
        probe(dest)
    except BaseException:
        switch(root, previous)
        raise
    result = {'active': dest.name, 'previous': previous.name, 'version': version, 'verified': True}
    if send:
        try:
            result['retention'] = prune_verified(root, dest)
        except (OSError, KeyError, ValueError, TypeError):
            # Never roll back a healthy site just because maintenance failed.
            result['retentionPending'] = True
    return result


def main():
    import fcntl
    import pwd
    os.umask(0o022)
    check(sys.argv[1:] == ['-c', 'athumbnail-release'], 'Interactive login disabled')
    check(not sys.stdin.isatty(), 'Terminal disabled')
    check(os.getuid() != 0 and pwd.getpwuid(os.getuid()).pw_name == 'athpublish', 'Restricted account only')
    check(ROOT.resolve() == ROOT and (ROOT / 'releases').resolve() == ROOT / 'releases', 'Not a release root')
    cmd = os.environ.get('SSH_ORIGINAL_COMMAND', '')
    with (ROOT / 'publish.lock').open('a') as lock:
        # Active is an atomically replaced pointer to immutable directories.
        # Status can still inspect the site during a slow transfer.
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            check(cmd == 'status', 'Another publication is in progress')
            print(json.dumps(dict(command(ROOT, 'status'), busy=True)))
            return
        # Limit a stalled upload without interrupting the live check/rollback.
        def timeout(signum, frame):
            raise ValueError('Upload timed out')
        signal.signal(signal.SIGALRM, timeout)
        print(json.dumps(command(ROOT, cmd, stream=sys.stdin.buffer, receive_timeout=600)))


if __name__ == '__main__':
    try:
        main()
    except Exception as err:
        print('Publication refused:', str(err) if isinstance(err, ValueError) else type(err).__name__,
              file=sys.stderr)
        sys.exit(1)
