"""Local file capabilities for the Linux host. No WebKit dependencies."""
from contextlib import closing
from pathlib import Path
import base64
import json
import os
import re
import secrets
import sqlite3
import stat
import tempfile
from urllib.parse import quote

MAX_FILE = 145 * 1024 * 1024
MAX_HEADER = 512 * 1024
TOKEN = re.compile('[a-f0-9]{32}')
ITEM = re.compile('p[a-f0-9]{32}')


class Problem(Exception):
    def __init__(self, status=400):
        self.status = status


def require(ok, status=400):
    if not ok:
        raise Problem(status)


def regular(info):
    require(stat.S_ISREG(info.st_mode), 403)
    require(info.st_size <= MAX_FILE, 413)
    return f'{info.st_mtime_ns}-{info.st_size}'


def revision(path):
    try:
        return regular(path.lstat())
    except FileNotFoundError:
        return None


def file_data(path, header=False):
    # A missing or substituted file must not turn into a FIFO/device read.
    require(revision(path) is not None, 404)
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    with os.fdopen(os.open(path, flags), 'rb') as stream:
        stamp = regular(os.fstat(stream.fileno()))
        data = stream.readline(MAX_HEADER) if header else stream.read(MAX_FILE + 1)
        require(len(data) <= MAX_FILE, 413)
        require(stamp == revision(path), 409)
        return data, stamp


def save(path, data, expected, *, export=False):
    require(path.is_absolute() and (export or path.suffix.lower() == '.athumb'))
    require(0 < len(data) <= MAX_FILE, 413)
    require(revision(path) == expected, 409)
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix='.ath-', delete=False) as tmp:
        name = Path(tmp.name)
        try:
            tmp.write(data)
            tmp.flush()
            os.fsync(tmp.fileno())
            tmp.close()
            require(revision(path) == expected, 409)
            if expected is None:
                # An unrelated file created after the picker must survive.
                try:
                    os.link(name, path)
                except FileExistsError:
                    raise Problem(409) from None
            else:
                os.replace(name, path)
        finally:
            name.unlink(missing_ok=True)
    return revision(path)


def library_header(data, key):
    match = re.fullmatch(rb'\{"athumbnailLibrary":"([a-zA-Z0-9+/=]+)",', data.partition(b'\n')[0])
    require(match and len(match[1]) <= MAX_HEADER - 64)
    try:
        meta = json.loads(base64.b64decode(match[1], validate=True))
    except (ValueError, RecursionError):
        raise Problem() from None
    require(isinstance(meta, dict) and meta.get('id') == key)
    return match[1]


class Documents:
    def __init__(self, root):
        root.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.path = root / 'projects.sqlite'
        with closing(sqlite3.connect(self.path)) as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY, path TEXT UNIQUE NOT NULL);
                CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY, value TEXT NOT NULL);
            ''')

    def remember(self, path):
        # Only a GTK file picker or a desktop file-open event calls this.
        path = Path(path).absolute()
        require(path.suffix.lower() == '.athumb')
        require(revision(path) is not None, 404)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('INSERT OR IGNORE INTO documents VALUES(?,?)', (secrets.token_hex(16), str(path)))
            return db.execute('SELECT id FROM documents WHERE path=?', (str(path),)).fetchone()[0]

    def lookup(self, token):
        require(TOKEN.fullmatch(token))
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute('SELECT path FROM documents WHERE id=?', (token,)).fetchone()
        require(row, 404)
        return Path(row[0])

    def read(self, token):
        path = self.lookup(token)
        data, stamp = file_data(path)
        return data, f'{token}:{stamp}:{quote(path.name)}'

    def write(self, token, data, expected):
        path = self.lookup(token)
        require(expected, 409)
        stamp = save(path, data, expected)
        return f'{token}:{stamp}:{quote(path.name)}'

    def write_as(self, path, data):
        stamp = save(path, data, revision(path))
        token = self.remember(path)
        return f'{token}:{stamp}:{quote(path.name)}'

    def choose(self, selected):
        # The folder path comes from the native picker and cannot be set by
        # an imported document. Only generated IDs may name children.
        folder = selected.resolve(strict=True)
        require(folder.is_dir())
        if folder.name != 'AThumbNail Projects':
            folder = folder / 'AThumbNail Projects'
        folder.mkdir(mode=0o700, exist_ok=True)
        require(folder.is_dir() and not folder.is_symlink())
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('INSERT OR REPLACE INTO settings VALUES(?, ?)', ('library', str(folder)))
        return str(folder)

    def folder(self, optional=False):
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute('SELECT value FROM settings WHERE name=?', ('library',)).fetchone()
        if optional and row is None:
            return None
        require(row, 404)
        folder = Path(row[0])
        require(folder.is_dir() and not folder.is_symlink() and folder.resolve() == folder, 404)
        return folder

    def list(self):
        result = bytearray()
        for path in sorted(self.folder().glob('p*.athumb')):
            if not ITEM.fullmatch(path.stem):
                continue
            try:
                header = library_header(file_data(path, header=True)[0], path.stem)
            except (Problem, OSError):
                continue
            result += path.stem.encode() + b' ' + header + b'\n'
            require(len(result) <= 64 * 1024 * 1024, 413)
        return bytes(result)

    def item(self, key, data=None):
        require(ITEM.fullmatch(key))
        path = self.folder() / (key + '.athumb')
        if data is None:
            value = file_data(path)[0]
            library_header(value[:MAX_HEADER], key)
            return value
        library_header(data[:MAX_HEADER], key)
        stamp = revision(path)
        if stamp is not None:
            library_header(file_data(path, header=True)[0], key)
        save(path, data, stamp)
        return b''
