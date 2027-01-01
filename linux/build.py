#!/usr/bin/env python3
"""Build a deterministic, architecture-independent Debian package on any OS."""
import argparse
import datetime
import gzip
import hashlib
import io
import json
import lzma
import os
from pathlib import Path, PurePosixPath
import re
import tarfile

ROOT = Path(__file__).resolve().parents[1]
EDITOR = ROOT / 'editor'
APP = 'usr/share/athumbnail'
DOC = 'usr/share/doc/athumbnail'
LICENSE = 'https://github.com/Goatamos-oss/AThumbNail'


def text(path):
    return path.read_text(encoding='utf-8')


def source(path):
    if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
        raise ValueError(f'Unexpected source path {path}')
    return path.read_bytes() if path.suffix in {'.litematic', '.nbt', '.png', '.webp'} else text(path).encode()


def payload():
    # Package only editor entry points and catalogued assets. Development
    # reference sheets, local saves and Windows integration stay out.
    html = text(EDITOR / 'index.html').replace(' file:', '')
    assets = set(re.findall(r'(?:src|href)="((?:assets/|vendor/)?[\w.-]+\.(?:svg|js|css))"', html))
    if not {'desktop.js', 'studio.js', 'project-files.js', 'usage.js', 'icon.svg', 'blockbench.js'} <= assets:
        raise ValueError('Incomplete editor')
    if any('..' in n or 'reference-previews' in n for n in assets):
        raise ValueError('Unexpected editor asset')
    buildings = json.loads(text(EDITOR / 'buildings/sources.json'))
    for item in buildings:
        if not re.fullmatch('[a-z0-9-]+', item['id']) or item['format'] not in ('nbt', 'litematic'):
            raise ValueError('Unexpected structure')
        name = 'buildings/' + item['id'] + '.' + item['format']
        if hashlib.sha256(source(EDITOR / name)).hexdigest() != item['sha256']:
            raise ValueError('Check ' + name)
        assets.add(name)
    icons = [p.relative_to(EDITOR).as_posix() for p in (EDITOR / 'assets').glob('icon-*.png')]
    if len(icons) != 12:
        raise ValueError('Expected 12 app icons')
    assets.update(icons)
    if 'toolkit-ui.js' in assets:
        assets.update(('assets/ath-sfx-index.js','assets/ath-sfx-groups.js'))
    assets.update("assets/"+f.name for f in (EDITOR / "assets").glob("cover-*.js"))
    assets.update(['assets/ember-ridge.webp', 'assets/void-crossing.webp', 'buildings/sources.json'])
    if 'perform-takes.js' in assets:
        assets.update(f'assets/take-{key}.webp' for key in ('split', 'frost', 'pulse', 'flare', 'shade', 'flank'))
    data = {f'{APP}/editor/{name}': source(EDITOR / name) for name in assets - {'desktop.js'}}
    data[f'{APP}/editor/index.html'] = html.encode()
    data[f'{APP}/editor/desktop.js'] = source(ROOT / 'linux/desktop.js')
    for art in ('solstice.webp','highlights.json','stormlight.webp','video-intro.webp','video-winter.webp'):
        data[f'{APP}/editor/assets/{art}'] = source(ROOT / 'site/art' / art)
    data['usr/bin/athumbnail'] = source(ROOT / 'linux/athumbnail.py')
    data[f'{APP}/documents.py'] = source(ROOT / 'linux/documents.py')
    data['usr/share/icons/hicolor/scalable/apps/athumbnail.svg'] = source(EDITOR / 'icon.svg')
    data['usr/share/applications/athumbnail.desktop'] = source(ROOT / 'linux/athumbnail.desktop')
    data['usr/share/mime/packages/athumbnail.xml'] = source(ROOT / 'linux/athumbnail.xml')
    data[f'{DOC}/copyright'] = ('AThumbNail\nSource: ' + LICENSE + '\n\n').encode() + source(ROOT / 'LICENSE')
    data[f'{DOC}/THIRD_PARTY.md'] = source(ROOT / 'THIRD_PARTY.md')
    data[f'{DOC}/LINUX.md'] = source(ROOT / 'docs/LINUX.md')
    for license_file in sorted((EDITOR / 'vendor').glob('*-LICENSE.txt')):
        data[f'{DOC}/vendor/{license_file.name}'] = source(license_file)
    return data


def archive(files, stamp):
    tree = {}
    for name, raw in files.items():
        p = PurePosixPath(name)
        if p.is_absolute() or '..' in p.parts or name != p.as_posix():
            raise ValueError(name)
        for parent in p.parents:
            tree[str(parent)] = None
        tree[name] = raw
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w', format=tarfile.GNU_FORMAT) as tar:
        for name, raw in sorted(tree.items()):
            entry = tarfile.TarInfo('.' if name == '.' else './' + name)
            entry.mtime, entry.uname, entry.gname = stamp, 'root', 'root'
            entry.mode = 0o755 if raw is None or name == 'usr/bin/athumbnail' else 0o644
            if raw is None:
                entry.type = tarfile.DIRTYPE
                tar.addfile(entry)
            else:
                entry.size = len(raw)
                tar.addfile(entry, io.BytesIO(raw))
    return output.getvalue()


def member(name, data, stamp):
    head = f'{name:<16}{stamp:<12}{0:<6}{0:<6}{"100644":<8}{len(data):<10}`\n'.encode('ascii')
    if len(head) != 60:
        raise ValueError('Invalid ar member')
    return head + data + (b'\n' if len(data) & 1 else b'')


def build(folder):
    meta = json.loads(text(ROOT / 'package.json'))
    version = meta['version']
    debian_revision = meta.get('debianRevision', 1 + meta.get('windowsRevision', 0))
    if type(debian_revision) is not int or debian_revision < 1:
        raise ValueError('Check Debian package revision')
    if not re.fullmatch(r'\d+\.\d+\.\d+', version) or f"C.version='{version}'" not in text(EDITOR / 'updater.js'):
        raise ValueError('Check version')
    date = re.search(re.escape(f"'{version}':") + r"\{\s*date:'(\d{4}-\d{2}-\d{2})'", text(EDITOR / 'releases.js'))
    if not date:
        raise ValueError('Missing release date')
    default = int(datetime.datetime.fromisoformat(date.group(1) + 'T00:00:00+00:00').timestamp())
    stamp = int(os.environ.get('SOURCE_DATE_EPOCH', default))
    files = payload()
    size = sum((len(data) + 1023) // 1024 for data in files.values())
    control = f"""Package: athumbnail
Version: {version}-{debian_revision}
Architecture: all
Section: graphics
Priority: optional
Maintainer: AThumbNail contributors <Goatamos-oss@users.noreply.github.com>
Homepage: {LICENSE}
Installed-Size: {size}
Depends: python3 (>= 3.10), python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 (>= 2.46), gir1.2-soup-3.0, ca-certificates, shared-mime-info, bubblewrap, xdg-dbus-proxy
Recommends: fonts-noto-cjk
Description: Layered thumbnail editor with a voxel scene composer
 Combine editable layers, character poses, worlds and block models.
 Open and save local .athumb projects and export covers to PNG.
 The first use of vanilla assets requires an internet connection.
"""
    meta = gzip.compress(archive({'control': control.encode()}, stamp), mtime=stamp)
    body = lzma.compress(archive(files, stamp), preset=3)
    dest = folder / f'athumbnail_{version}-{debian_revision}_all.deb'
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = b'!<arch>\n' + member('debian-binary', b'2.0\n', stamp)
    data += member('control.tar.gz', meta, stamp) + member('data.tar.xz', body, stamp)
    dest.write_bytes(data)
    checksum = hashlib.sha256(data).hexdigest()
    dest.with_name(dest.name + '.sha256').write_bytes(f'{checksum}  {dest.name}\n'.encode())
    print(dest.name, len(files), 'files,', len(data), 'bytes, SHA-256', checksum)
    return dest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'dist')
    build(parser.parse_args().output)
