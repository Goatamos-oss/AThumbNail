#!/usr/bin/env python3
"""One browser, one row. Only the local nginx mirror can submit a visit."""
import hashlib
import json
import os
import re
import selectors
import socket
import sqlite3
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit


class Users:
    def __init__(self, filename):
        self.conn = sqlite3.connect(filename, timeout=3)
        self.conn.execute('CREATE TABLE IF NOT EXISTS visits (digest BLOB NOT NULL UNIQUE)')

    def visit(self, value):
        if not re.fullmatch('[a-f0-9]{32}', value):
            return False
        key = hashlib.sha256(bytes.fromhex(value)).digest()
        with self.conn:
            self.conn.execute('INSERT OR IGNORE INTO visits(digest) VALUES (?)', (key,))
        return True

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
        elif path == '/users':
            data = json.dumps({'users': self.server.users.count()}).encode()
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
                while ready.select(90):
                    server.handle_request()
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
