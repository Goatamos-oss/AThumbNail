#!/usr/bin/env python3
"""One browser, one row. Separate RAM-only window for real editor use."""
from collections import OrderedDict
import hashlib
import json
import os
import re
import selectors
import socket
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit


WINDOW = 30 * 60
MAX_ACTIVE = 24000  # Keep the tiny socket service well within its memory budget.


class Users:
    def __init__(self, filename, clock=time.monotonic):
        self.clock = clock
        self.active = OrderedDict()
        self.web = 0
        self.conn = sqlite3.connect(filename, timeout=3)
        self.conn.execute('CREATE TABLE IF NOT EXISTS visits (digest BLOB NOT NULL UNIQUE)')

    def visit(self, value):
        if not re.fullmatch('[a-f0-9]{32}', value):
            return False
        key = hashlib.sha256(bytes.fromhex(value)).digest()
        with self.conn:
            self.conn.execute('INSERT OR IGNORE INTO visits(digest) VALUES (?)', (key,))
        return True

    def expire(self):
        cutoff = self.clock() - WINDOW
        while self.active and next(iter(self.active.values())) <= cutoff:
            self.web -= self.active.popitem(last=False)[0][0] == 'web'

    def pulse(self, channel, value, forget=False):
        if channel not in ('web', 'desktop') or not re.fullmatch('[a-f0-9]{32}', value):
            return
        digest = hashlib.sha256(bytes.fromhex(value)).digest()
        key = (channel, digest)
        self.expire()
        if forget:
            if self.active.pop(key, None) is not None:
                self.web -= channel == 'web'
            return
        if key in self.active:
            self.active.move_to_end(key)
        else:
            if len(self.active) >= MAX_ACTIVE:
                return
            # A web pulse alone must never create an entry in the lifetime total.
            if channel == 'web' and not self.conn.execute(
                    'SELECT 1 FROM visits WHERE digest=?', (digest,)).fetchone():
                return
            self.web += channel == 'web'
        self.active[key] = self.clock()

    def public(self):
        self.expire()
        return dict(users=self.count(), active=len(self.active), minutes=WINDOW // 60,
                    web=self.web, desktop=len(self.active) - self.web)

    def count(self):
        return self.conn.execute('SELECT count(*) FROM visits').fetchone()[0]

    def close(self):
        self.conn.close()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/record':
            self.server.users.visit(self.headers.get('X-Ath-Browser', ''))
            self.send_response(204)
            self.end_headers()
        elif path in ('/activity', '/desktop-active'):
            self.server.users.pulse('web' if path == '/activity' else 'desktop',
                                    self.headers.get('X-Ath-Session', ''),
                                    self.headers.get('X-Ath-Forget') == '1')
            self.send_response(204)
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
        elif path == '/users':
            if self.headers.get('X-Ath-Forget'):
                self.server.users.pulse('web', self.headers['X-Ath-Forget'], True)
            data = json.dumps(self.server.users.public()).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            self.send_error(404)


def run(connection, filename):
    class LocalHTTP(HTTPServer):
        address_family = socket.AF_UNIX

    with LocalHTTP('', Handler, bind_and_activate=False) as server:
        server.socket.close()
        server.socket = connection
        server.timeout = 1
        server.users = Users(filename)
        try:
            # The socket stays available while the service is idle.
            with selectors.DefaultSelector() as ready:
                ready.register(connection, selectors.EVENT_READ)
                while True:
                    if ready.select(90):
                        server.handle_request()
                    else:
                        # Keep unexpired activity when no one is looking at the counter.
                        server.users.expire()
                        if not server.users.active:
                            break
        finally:
            server.users.close()


def main():
    # nginx sends no original headers, IP, URL parameters or request body.
    if os.environ.get('LISTEN_PID') != str(os.getpid()) or os.environ.get('LISTEN_FDS') != '1':
        raise SystemExit('The local AThumbNail systemd socket is required')
    connection = socket.socket(fileno=3)
    if connection.family != socket.AF_UNIX:
        raise SystemExit('Use the private Unix socket')
    run(connection, Path(os.environ['STATE_DIRECTORY']) / 'visits.sqlite3')


if __name__ == '__main__':
    main()
