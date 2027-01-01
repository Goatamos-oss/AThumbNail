"""Build single-architecture macOS archives from a verified AThumbNail universal ZIP."""
import argparse
import copy
from hashlib import sha1, sha256, file_digest
import os
from pathlib import Path, PurePosixPath
import plistlib
import posixpath
import stat
import struct
import subprocess
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

from package import prefix, binary, seal, check_slice, check_macho

CPUS = {'arm64': 0x0100000c, 'x64': 0x01000007}
FAT = bytes.fromhex('cafebabe')
THIN = bytes.fromhex('cffaedfe')


def mach_slice(data, cpu):
    # Use the original Mach-O bytes and embedded signature of the chosen CPU.
    magic, count = struct.unpack_from('>II', data)
    assert magic == 0xcafebabe and count == 2
    slices = {}
    for i in range(count):
        code, _, offset, size, _ = struct.unpack_from('>5I', data, 8 + 20*i)
        assert 48 <= offset < offset+size <= len(data)
        assert data[offset:offset+4] == THIN and struct.unpack_from('<I', data, offset+4)[0] == code
        slices[code] = memoryview(data)[offset:offset+size]
    assert set(slices) == set(CPUS.values())
    return bytes(slices[cpu])


def binary_id(data):
    # Nested stand-alone helpers are sealed by their CodeDirectory hash.
    j = 32
    for _ in range(struct.unpack_from('<I', data, 16)[0]):
        cmd, length = struct.unpack_from('<II', data, j)
        if cmd == 29:
            sig = struct.unpack_from('<I', data, j+8)[0]
            assert struct.unpack_from('>I', data, sig)[0] == 0xfade0cc0
            kind, offset = struct.unpack_from('>II', data, sig+12)
            assert kind == 0
            cd = sig + offset
            magic, size = struct.unpack_from('>II', data, cd)
            assert magic == 0xfade0c02 and data[cd+37] == 2 and cd+size <= len(data)
            return sha256(data[cd:cd+size]).digest()[:20]
        j += length
    raise ValueError('Helper is not signed')


def resign(signer, executable, info, resources):
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for name, data in [('Info.plist', info), ('CodeResources', resources), ('binary', executable)]:
            (folder/name).write_bytes(data)
        subprocess.run([signer, 'sign', '--binary-identifier', plistlib.loads(info)['CFBundleIdentifier'],
                        '--info-plist-file', 'Info.plist', '--code-resources-file', 'CodeResources',
                        'binary', 'signed'], check=True, cwd=folder)
        return (folder/'signed').read_bytes()


def bundles(z):
    roots = [n[:-len(seal)] for n in z.namelist() if n.endswith('/'+seal) and n.startswith(prefix)]
    for root in sorted(roots, key=len, reverse=True):
        framework = root.endswith('/Versions/A/')
        info = z.read(root+('Resources/' if framework else '')+'Info.plist')
        meta = plistlib.loads(info)
        main = meta.get('CFBundleExecutable') or meta['CFBundleName']
        exe = root+('' if framework else 'MacOS/')+main
        yield root, info, exe


def unwanted(name, arch):
    other = 'x64' if arch == 'arm64' else 'arm64'
    snapshot = 'x86_64' if other == 'x64' else 'arm64'
    return (name.startswith(prefix+'Resources/java/'+other+'/') or
            name.endswith('/Resources/v8_context_snapshot.'+snapshot+'.bin'))


def prepare(z, arch, signer):
    changed = {}
    for f in z.infolist():
        if f.filename.startswith(prefix) and not unwanted(f.filename, arch) and f.file_size >= 8:
            with z.open(f) as stream:
                magic = stream.read(4)
            if magic == FAT:
                changed[f.filename] = mach_slice(z.read(f), CPUS[arch])
    # Work inside-out. The parent must seal the new child executable, while
    # frameworks may seal dylibs or ShipIt as ordinary files.
    ids = {}
    for root, info, exe in bundles(z):
        body = z.read(root+seal)
        rules = plistlib.loads(body)
        for table in ['files', 'files2']:
            files = rules[table]
            for key, entry in list(files.items()):
                name = root+key
                if unwanted(name, arch):
                    del files[key]
                elif table == 'files2' and 'cdhash' in entry:
                    code = ids[name] if name in ids else binary_id(changed[name])
                    entry.update(cdhash=code, requirement='cdhash H"'+code.hex()+'"')
                elif name in changed:
                    if table == 'files2':
                        entry['hash2'] = sha256(changed[name]).digest()
                    elif isinstance(entry, dict):
                        entry['hash'] = sha1(changed[name]).digest()
                    else:
                        files[key] = sha1(changed[name]).digest()
        if rules != plistlib.loads(body):
            body = changed[root+seal] = plistlib.dumps(rules)
            changed[exe] = resign(signer, changed[exe], info, body)
        bundle = root.removesuffix('Contents/').removesuffix('Versions/A/').rstrip('/')
        ids[bundle] = check_slice(memoryview(changed[exe]), info, body)
    assert prefix+binary in changed
    return changed

def verify(path, arch):
    with ZipFile(path) as z:
        names = set(z.namelist())
        assert len(names) == len(z.infolist())
        native = set()
        for f in z.infolist():
            name = f.filename
            assert not unwanted(name, arch) and '..' not in PurePosixPath(name).parts
            if stat.S_ISLNK(f.external_attr >> 16):
                target = posixpath.normpath(posixpath.join(posixpath.dirname(name), z.read(f).decode()))
                assert target.startswith(prefix), name
            with z.open(f) as stream:
                header = stream.read(8)
            assert header[:4] != FAT, name
            if header[:4] == THIN:
                assert struct.unpack_from('<I', header, 4)[0] == CPUS[arch], name
                native.add(name)
        for n in (prefix+binary, prefix+'Resources/java/'+arch+'/bin/java'):
            assert n in native and z.getinfo(n).external_attr >> 16 & 0o111, n
        assert prefix+'Resources/java/desktop-support.jar' in names
        assert any(n.endswith('/Electron Framework') for n in native)
        snapshot = 'x86_64' if arch == 'x64' else 'arm64'
        assert any(n.endswith('/v8_context_snapshot.'+snapshot+'.bin') for n in names)
        ids = {}
        for root, info, exe in bundles(z):
            body = z.read(root+seal)
            bundle = root.removesuffix('Contents/').removesuffix('Versions/A/').rstrip('/')
            assert exe in native and z.getinfo(exe).external_attr >> 16 & 0o111
            ids[bundle] = check_slice(memoryview(z.read(exe)), info, body)
            rules = plistlib.loads(body)
            for k, v in rules['files'].items():
                assert sha1(z.read(root+k)).digest() == (v['hash'] if isinstance(v, dict) else v), k
            for k, v in rules['files2'].items():
                name = root+k
                if 'cdhash' in v:
                    code = ids[name] if name in ids else binary_id(z.read(name))
                    assert v['cdhash'] == code and code.hex() in v['requirement'], k
                elif 'symlink' in v:
                    assert z.read(name).decode() == v['symlink'], name
                else:
                    assert sha256(z.read(name)).digest() == v['hash2'], name
        assert z.testzip() is None
        print(arch, len(native), 'native binaries,', len(ids), 'verified bundle signatures', flush=True)


def split(src, signer, output):
    assert src.name.endswith('-mac-universal.zip')
    with src.open('rb') as stream:
        checksum = file_digest(stream, 'sha256').hexdigest()
    assert Path(str(src)+'.sha256').read_text('utf8').split() == [checksum, src.name]
    output.mkdir(exist_ok=True, parents=True)
    with ZipFile(src) as z, tempfile.TemporaryDirectory(dir=output) as tmp:
        info = z.read(prefix+'Info.plist')
        check_macho(z.read(prefix+binary), info, z.read(prefix+seal))
        version = plistlib.loads(info)['CFBundleShortVersionString']
        assert src.name == 'AThumbNail-'+version+'-mac-universal.zip'
        for arch, label in [('arm64','Apple Silicon'), ('x64','Intel')]:
            dest = Path(tmp)/src.name.replace('universal', arch)
            changed = prepare(z, arch, signer)
            with ZipFile(dest, 'w', compression=ZIP_DEFLATED, compresslevel=6) as out:
                for f in z.infolist():
                    n = f.filename
                    if unwanted(n, arch):
                        continue
                    data = changed[n] if n in changed else z.read(n)
                    if n == 'README.txt':
                        data = data.replace(b'Apple Silicon / Intel', label.encode())
                    out.writestr(copy.copy(f), data)
            del changed
            verify(dest, arch)
            with dest.open('rb') as stream:
                digest = file_digest(stream, 'sha256').hexdigest()
            Path(str(dest)+'.sha256').write_bytes(f'{digest}  {dest.name}\n'.encode())
            print('PASS', dest.name, dest.stat().st_size, digest, flush=True)
        for f in Path(tmp).iterdir():
            os.replace(f, output/f.name)


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('This build requires Python assertions')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, required=True)
    parser.add_argument('--signer', required=True)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    split(args.archive, args.signer, args.out or args.archive.parent)
