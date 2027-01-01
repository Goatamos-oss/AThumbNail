"""Offline package and file tests. No desktop settings or system files are changed."""
from contextlib import contextmanager
import base64
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'linux'))
import build
from documents import Documents, Problem, MAX_FILE


class EditorFiles(unittest.TestCase):
    def setUp(self):
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.path = Path(box.name)
        self.store = Documents(self.path / 'app')
        self.name = self.path / '骑战 100% .athumb'
        self.original = b'{"project":{"name":"test"}}'

    @contextmanager
    def problem(self, code):
        with self.assertRaises(Problem) as result:
            yield
        self.assertEqual(result.exception.status, code)

    def test_named_file_reopens_saves_and_conflicts(self):
        ticket = self.store.write_as(self.name, self.original)
        token, stamp, name = ticket.split(':')
        self.assertEqual(unquote(name), self.name.name)
        self.assertNotIn(str(self.path), ticket)
        other = Documents(self.path / 'app')
        self.assertEqual(other.remember(self.name), token)
        self.assertEqual(other.read(token), (self.original, ticket))
        saved = other.write(token, self.original + b'\n', stamp)
        self.assertEqual(self.store.read(token)[0], self.original + b'\n')
        self.assertEqual(self.store.read(token)[1], saved)
        with self.problem(409):
            self.store.write(token, b'older', stamp)
        self.name.write_bytes(b'changed outside AThumbNail')
        with self.problem(409):
            other.write(token, b'no', saved.split(':')[1])
        self.assertEqual(self.name.read_bytes(), b'changed outside AThumbNail')
        self.name.unlink()
        with self.problem(409):
            self.store.write(token, b'no', stamp)
        self.assertFalse(self.name.exists())
        self.assertFalse(list(self.path.glob('.ath-*')))

    def test_ids_cannot_be_filenames(self):
        self.name.write_bytes(b'one')
        for name in (str(self.name), '../etc/passwd', '0' * 31, 'file:///tmp/thing.athumb', 'p' + 'a' * 32):
            with self.problem(400):
                self.store.read(name)
        with self.problem(404):
            self.store.read('a' * 32)
        with self.problem(400):
            self.store.write_as(self.name.with_suffix('.py'), self.original)
        self.assertEqual(self.name.read_bytes(), b'one')

    def test_shelf_roundtrip(self):
        self.assertIsNone(self.store.folder(True))
        key = 'p' + 'f' * 32
        dest = Path(self.store.choose(self.path))
        self.assertEqual(self.store.choose(dest), str(dest))
        with self.problem(400):
            self.store.item('../../local')
        with self.problem(400):
            self.store.item(key, b'bad')
        header = base64.b64encode(json.dumps({'id': key, 'updated': 1}).encode())
        data = b'{"athumbnailLibrary":"' + header + b'",\n"project":{}}'
        self.store.item(key, data)
        self.assertEqual(self.store.list(), key.encode() + b' ' + header + b'\n')
        new = Documents(self.path / 'app')
        self.assertEqual(new.item(key), data)
        with self.problem(400):
            new.item('p' + 'b' * 32, data)
        path = dest / (key + '.athumb')
        path.write_bytes(self.original)
        self.assertEqual(new.list(), b'')
        with self.problem(400):
            new.item(key, data)
        self.assertEqual(path.read_bytes(), self.original)

    def test_unsupported_files(self):
        with self.name.open('wb') as stream:
            stream.truncate(MAX_FILE + 1)
        with self.problem(413):
            self.store.remember(self.name)
        self.name.unlink()
        self.name.mkdir()
        with self.problem(403):
            self.store.remember(self.name)

    def test_substituted_link(self):
        self.name.write_bytes(b'original')
        token = self.store.remember(self.name)
        path = self.path / 'other'
        self.name.rename(path)
        try:
            self.name.symlink_to(path)
        except OSError:
            self.skipTest('Symbolic links unavailable on host')
        with self.problem(403):
            self.store.read(token)
        with self.problem(403):
            self.store.write(token, b'overwrite', '0-0')
        self.assertEqual(path.read_bytes(), b'original')


class Package(unittest.TestCase):
    def test_data(self):
        with tempfile.TemporaryDirectory() as dest:
            file = build.build(Path(dest))
            info = json.loads((ROOT / 'package.json').read_bytes())
            revision = info.get('debianRevision', 1 + info.get('windowsRevision', 0))
            package_version = f"{info['version']}-{revision}"
            self.assertEqual(file.name, f'athumbnail_{package_version}_all.deb')
            data = file.read_bytes()
            sha = hashlib.sha256(data).hexdigest()
            self.assertEqual(Path(str(file) + '.sha256').read_text(), f'{sha}  {file.name}\n')
            self.assertEqual(data[:8], b'!<arch>\n')
            pos, parts = 8, {}
            while pos < len(data):
                h = data[pos:pos + 60]
                self.assertEqual(h[58:60], b'`\n')
                size = int(h[48:58])
                parts[h[:16].strip().decode()] = data[pos + 60:pos + 60 + size]
                pos += 60 + size + (size % 2)
            self.assertEqual(list(parts), ['debian-binary', 'control.tar.gz', 'data.tar.xz'])
            self.assertEqual(parts['debian-binary'], b'2.0\n')
            with tarfile.open(fileobj=io.BytesIO(parts['control.tar.gz'])) as control:
                fields = control.extractfile('./control').read().decode()
                self.assertIn(f'Version: {package_version}\n', fields)
                self.assertIn('Architecture: all\n', fields)
                self.assertIn('gir1.2-webkit2-4.1', fields)
                self.assertEqual(control.getnames(), ['.', './control'])
            with tarfile.open(fileobj=io.BytesIO(parts['data.tar.xz'])) as payload:
                paths = payload.getnames()
                self.assertTrue(all(p == '.' or p.startswith('./usr') and '..' not in p for p in paths))
                self.assertTrue(all(m.uid == 0 and m.gid == 0 and not m.issym() for m in payload))
                self.assertEqual(payload.getmember('./usr/bin/athumbnail').mode, 0o755)
                for name in ('./usr/bin/athumbnail', './usr/share/athumbnail/documents.py'):
                    compile(payload.extractfile(name).read(), name, 'exec')
                editor = './usr/share/athumbnail/editor/'
                self.assertIn(editor + 'blockbench.js', paths)
                self.assertIn(editor + 'assets/solstice.webp', paths)
                self.assertIn(editor + 'perform-takes.js', paths)
                for key in ('split', 'frost', 'pulse', 'flare', 'shade', 'flank'):
                    name = f'assets/take-{key}.webp'
                    image = payload.extractfile(editor + name).read()
                    self.assertEqual(image[8:12], b'WEBP', name)
                    self.assertEqual(image, (ROOT / 'editor' / name).read_bytes(), name)
                self.assertNotIn('reference-previews', ' '.join(paths))
                self.assertIn(b'athumbnail://editor', payload.extractfile(editor + 'desktop.js').read())
                self.assertNotIn(b' file:', payload.extractfile(editor + 'index.html').read())
                self.assertIn('./usr/share/doc/athumbnail/copyright', paths)
                self.assertIn('./usr/share/mime/packages/athumbnail.xml', paths)


if __name__ == '__main__':
    unittest.main(verbosity=2)
