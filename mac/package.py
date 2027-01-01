"""Rebuild the universal macOS test archive on a non-Mac build host.
Use only a locally trusted AThumbNail Electron shell with both Java runtimes.
Ad-hoc signature, not Developer ID. A real Mac is required for launch QA.
"""
import argparse
import copy
from hashlib import sha256, sha1
import json
from pathlib import Path, PurePosixPath
import plistlib
import posixpath
import stat
import struct
import subprocess
import tempfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
mac = root / 'mac'
prefix = 'AThumbNail.app/Contents/'
app = 'Resources/app/'
seal = '_CodeSignature/CodeResources'
binary = 'MacOS/Electron'


def check_slice(b, info, resources):
    assert bytes(b[:4]) == b'\xcf\xfa\xed\xfe'
    j = 32
    for _ in range(struct.unpack_from('<I', b, 16)[0]):
        cmd, length = struct.unpack_from('<II', b, j)
        if cmd == 29:
            end, n = struct.unpack_from('<II', b, j+8)
            sig = b[end:end+n]
            break
        j += length
    else:
        raise ValueError('Missing code signature')
    assert struct.unpack_from('>I', sig)[0] == 0xfade0cc0
    kind, k = struct.unpack_from('>II', sig, 12)
    assert kind == 0
    cd = sig[k:]
    magic, _, _, flags, start, _, slots, pages, limit = struct.unpack_from('>9I', cd)
    width, algo, _, shift = struct.unpack_from('4B', cd, 36)
    assert magic == 0xfade0c02 and slots >= 3 and flags & 2 and limit == end
    digest = {1: sha1, 2: sha256}[algo]
    for index, value in [(-1, info), (-3, resources)]:
        assert cd[start+width*index:start+width*(index+1)] == digest(value).digest()
    assert pages == (end + (1<<shift) - 1) >> shift
    for page in range(pages):
        assert cd[start+width*page:start+width*(page+1)] == digest(b[page<<shift:min(end,(page+1)<<shift)]).digest()
    return digest(cd[:struct.unpack_from('>I', cd, 4)[0]]).digest()[:20]


def check_macho(blob, info, resources):
    magic, count = struct.unpack_from('>II', blob)
    assert magic == 0xcafebabe and count == 2
    arch = set()
    for i in range(count):
        cpu, _, offset, size, _ = struct.unpack_from('>5I', blob, 8 + 20*i)
        arch.add(cpu)
        b = memoryview(blob)[offset:offset+size]
        check_slice(b, info, resources)
    assert arch == {0x01000007, 0x0100000c}


def build(args):
    meta = json.loads((root/'package.json').read_text('utf8'))
    version = meta['version']
    dest = root / 'dist' / f'AThumbNail-{version}-mac-universal.zip'
    dest.parent.mkdir(exist_ok=True)
    assert dest.resolve() != Path(args.shell).resolve()
    with ZipFile(args.shell) as z, ZipFile(args.editor) as editor, tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        plist = plistlib.loads(z.read(prefix+'Info.plist'))
        identifier = plist['CFBundleIdentifier']
        assert identifier == 'com.goatamos.athumbnail' and plist['CFBundleExecutable'] == 'Electron'
        plist.update(CFBundleShortVersionString=version, CFBundleVersion=version+'.'+str(meta['windowsRevision']))
        info = plistlib.dumps(plist)
        r = plistlib.loads(z.read(prefix+seal))
        files = {n: editor.read(n) for n in editor.namelist() if n.startswith('editor/') or n in ('LICENSE','THIRD_PARTY.md')}
        assert len([n for n in files if n.startswith('editor/assets/cover-')]) >= 100
        files.update({p.name:p.read_bytes() for p in mac.glob('*.cjs')})
        files['editor/desktop.js'] = (mac/'desktop.js').read_bytes()
        files['package.json'] = json.dumps(dict(name='athumbnail',productName='AThumbNail',version=version,main='main.cjs')).encode()
        for name in ['Electron-LICENSE','Electron-LICENSES.chromium.html']:
            files[name] = z.read(prefix+app+name)
        for table in ('files','files2'):
            r[table] = {k:v for k,v in r[table].items() if not k.startswith(app)}
            for n, data in files.items():
                assert not n.startswith('/') and '..' not in PurePosixPath(n).parts and '\\' not in n
                r[table][app+n] = sha1(data).digest() if table == 'files' else {'hash2':sha256(data).digest()}
        resources = plistlib.dumps(r)
        for file, data in [('Info.plist',info),('CodeResources',resources),('Electron',z.read(prefix+binary))]:
            (folder/file).write_bytes(data)
        subprocess.run([args.signer, 'sign', '--binary-identifier',identifier, '--info-plist-file','Info.plist',
                        '--code-resources-file','CodeResources','Electron','signed'],check=True,cwd=folder)
        signed = (folder/'signed').read_bytes()
        check_macho(signed, info, resources)
        replacements = {prefix+binary:signed,prefix+seal:resources,prefix+'Info.plist':info}
        with ZipFile(dest,'w',compression=ZIP_DEFLATED,compresslevel=6) as out:
            for entry in z.infolist():
                n = entry.filename
                if not n.startswith(prefix) or n.startswith(prefix+app) or any(k.startswith('._') for k in PurePosixPath(n).parts):
                    continue
                assert '..' not in PurePosixPath(n).parts and '\\' not in n
                if stat.S_ISLNK(entry.external_attr>>16):
                    end = posixpath.normpath(posixpath.join(posixpath.dirname(n), z.read(entry).decode()))
                    assert end.startswith(prefix),n
                out.writestr(copy.copy(entry),replacements[n] if n in replacements else z.read(entry))
            for n, data in sorted(files.items()):
                entry = ZipInfo(prefix+app+n)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                out.writestr(entry,data,compress_type=ZIP_DEFLATED)
            out.writestr('LICENSE',files['LICENSE'])
            out.writestr('README.txt',('AThumbNail '+version+' · macOS 13+ · Apple Silicon / Intel\n'
                         '测试版，未经 Apple 公证。需要符合设备安全策略的运行环境。\n'
                         'Beta build. Ad-hoc signed, not notarized.\n').encode())
        with ZipFile(dest) as result:
            assert len(result.namelist()) == len(set(result.namelist()))
            assert result.testzip() is None
            for n, v in r['files2'].items():
                if 'hash2' in v:
                    assert sha256(result.read(prefix+n)).digest() == v['hash2'],n
            for n in (binary,'Resources/java/arm64/bin/java','Resources/java/x64/bin/java'):
                assert (result.getinfo(prefix+n).external_attr >> 16) & 0o111, n
    digest = sha256(dest.read_bytes()).hexdigest()
    Path(str(dest)+'.sha256').write_bytes(f'{digest}  {dest.name}\n'.encode())
    print('PASS Mac universal',version,len(files),dest.stat().st_size,digest)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--shell',required=True)
    parser.add_argument('--editor',required=True)
    parser.add_argument('--signer',required=True)
    build(parser.parse_args())
