"""Optional passwordless sign-in without persisting raw addresses or codes."""
import hashlib
import hmac
import ipaddress
import os
import re
import secrets
import smtplib
import ssl
import stat
import threading
import time
from email.message import EmailMessage
from pathlib import Path

from . import account
from .wire import Problem, encode, need, unpack

CONFIG = None
DOMAINS = ('qq.com', '163.com', '126.com', 'foxmail.com', 'yeah.net', 'sina.com',
           '139.com', '189.cn', 'outlook.com', 'hotmail.com')
FLOW = '__Secure-ath_email'
TTL = 300
HOUR_LIMIT = 200
DAY_LIMIT = 1000
SEND_SLOTS = threading.BoundedSemaphore(2)
DOMAIN = re.compile(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}')


def private_mode(path, meta):
    if not meta.st_mode & 0o077:
        return True
    # systemd can grant DynamicUser read access via an ACL. The ACL mask
    # shows up as the group bits on this root-owned, read-only runtime copy.
    folder = Path('/run/credentials/athumbnail-community.service')
    if (path != folder / 'ath-email.json' or os.environ.get('CREDENTIALS_DIRECTORY') != str(folder)
            or meta.st_uid != 0 or meta.st_gid != 0 or stat.S_IMODE(meta.st_mode) != 0o440):
        return False
    parent = folder.lstat()
    return (stat.S_ISDIR(parent.st_mode) and parent.st_uid == parent.st_gid == 0 and
            stat.S_IMODE(parent.st_mode) == 0o550)


def configuration(path):
    if not path:
        return None
    path = Path(path)
    meta = path.lstat()
    need(path.is_absolute() and stat.S_ISREG(meta.st_mode) and meta.st_size <= 8192 and
         (os.name != 'posix' or private_mode(path, meta)), 'config')
    config = unpack(path.read_bytes())
    if config.get('enabled') is not True:
        return None
    config.setdefault('domains', list(DOMAINS))
    config.setdefault('port', 465)
    need(DOMAIN.fullmatch(config.get('host', '')) and type(config['port']) is int and config['port'] in (465, 587) and
         re.fullmatch(r'[\x21-\x7e]{1,254}', config.get('username', '')) and
         re.fullmatch(r'[\x20-\x7e]{1,512}', config.get('password', '')) and
         re.fullmatch(r'[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,63}', config.get('sender', ''), re.ASCII) and
         re.fullmatch(r'[0-9a-fA-F]{64}', config.get('key', '')) and
         isinstance(config['domains'], list) and 1 <= len(config['domains']) <= 40 and
         all(len(d) <= 189 and DOMAIN.fullmatch(d) for d in config['domains']), 'config')
    config['key'] = bytes.fromhex(config['key'])
    return config


def start(db):
    global CONFIG
    CONFIG = None
    try:
        folder = os.environ.get('CREDENTIALS_DIRECTORY')
        path = Path(folder) / 'ath-email.json' if folder else None
        config = configuration(path if path and path.exists() else None)
        if config:
            # Changing the SMTP password is safe. A different identity key
            # would silently create duplicate accounts for existing users.
            stamp = hmac.digest(config['key'], b'ath-email-key-v1', 'sha256').hex()
            with db:
                db.execute('INSERT OR IGNORE INTO email_settings VALUES (1,?)', (stamp,))
                need(db.execute('SELECT stamp FROM email_settings WHERE singleton=1').fetchone()[0] == stamp,
                     'config')
            CONFIG = config
    except Exception:
        print('Email login disabled. Check private mail configuration and identity key.', flush=True)


def tag(*parts):
    return hmac.new(CONFIG['key'], encode(parts), hashlib.sha256).hexdigest()


def recipient(value):
    need(isinstance(value, str) and value.isascii() and len(value) <= 254, 'email')
    address = value.strip(' ').lower()
    local, _, domain = address.rpartition('@')
    # Only deliver to the canonical address. No tagged aliases, comments,
    # display names, multiple recipients or user-selected mail servers.
    need(domain in CONFIG['domains'] and re.fullmatch(r'[a-z0-9_-]+(?:\.[a-z0-9_-]+)*', local)
         and len(local) <= 64, 'email')
    return address


def network(value):
    # Supplied by the private Nginx socket, never X-Forwarded-For.
    try:
        ip = ipaddress.ip_address(value)
    except ValueError:
        raise Problem(503, 'mailUnavailable') from None
    if ip.version == 6:
        ip = ip.ipv4_mapped or ipaddress.ip_network((ip, 64), strict=False).network_address
    return tag('network', str(ip))


def throttle(db, bucket, now, *limits):
    # Call inside a single write transaction, including the account insert.
    for maximum, seconds in limits:
        count = db.execute('SELECT count(*) FROM login_activity WHERE bucket=? AND moment>?',
                           (bucket, now - seconds)).fetchone()[0]
        need(count < maximum, 'signupLimit' if bucket.startswith('new:') else 'mailLimit', 429)
    db.execute('INSERT INTO login_activity VALUES (?,?)', (bucket, now))


def signup(db, client):
    if CONFIG:
        now = int(time.time())
        db.execute('DELETE FROM login_activity WHERE moment<=?', (now - 86400,))
        throttle(db, 'new:' + network(client), now, (3, 3600), (8, 86400))


def deliver(address, code):
    msg = EmailMessage()
    msg['From'] = 'AThumbNail <' + CONFIG['sender'] + '>'
    msg['To'] = address
    msg['Subject'] = 'AThumbNail 社区登录验证码'
    msg.set_content(f'你的登录验证码是 {code}，5 分钟内有效。请勿转发或告诉他人。\n'
                    '如果不是你本人操作，请忽略此邮件。\n\n'
                    f'Your AThumbNail sign-in code is {code}. It expires in 5 minutes. '
                    'Do not share it. Ignore this email if you did not request it.', cte='base64')
    context = ssl.create_default_context()
    host, port = CONFIG['host'], CONFIG['port']
    with (smtplib.SMTP_SSL(host, port, timeout=8, context=context) if port == 465 else
          smtplib.SMTP(host, port, timeout=8)) as smtp:
        if port == 587:
            smtp.starttls(context=context)
        smtp.login(CONFIG['username'], CONFIG['password'])
        smtp.send_message(msg)


def send(db, value, client):
    address = recipient(value)
    identity, source = tag('address', address), network(client)
    browser, code = account.token(), f'{secrets.randbelow(1000000):06d}'
    ticket = account.digest(browser)
    need(SEND_SLOTS.acquire(blocking=False), 'mailLimit', 429)
    try:
        now = int(time.time())
        with db:
            db.execute('DELETE FROM login_activity WHERE moment<=?', (now - 86400,))
            db.execute('DELETE FROM email_challenges WHERE expires<=?', (now,))
            throttle(db, 'to:' + identity, now, (1, 60), (5, 3600), (10, 86400))
            throttle(db, 'from:' + source, now, (12, 600), (40, 3600))
            throttle(db, 'all', now, (HOUR_LIMIT, 3600), (DAY_LIMIT, 86400))
            db.execute('INSERT OR REPLACE INTO email_challenges VALUES (?,?,?,?,5)',
                       (identity, ticket, tag('code', ticket, identity, code), now + TTL))
        # SMTP must never hold a SQLite lock. Failed sends still consume quota.
        try:
            deliver(address, code)
        except (OSError, smtplib.SMTPException, ValueError):
            with db:
                db.execute('DELETE FROM email_challenges WHERE identity=? AND browser=?', (identity, ticket))
            raise Problem(503, 'mailUnavailable') from None
    finally:
        SEND_SLOTS.release()
    return account.cookie(FLOW, browser, TTL)


def pending(db, browser):
    """Let a refreshed login form resume without persisting an email in the browser."""
    if not browser or len(browser) > 120:
        return 0
    found = db.execute('SELECT expires FROM email_challenges WHERE browser=? AND attempts>0',
                       (account.digest(browser),)).fetchone()
    return max(0, found[0] - int(time.time())) if found else 0


def verify(db, value, code, browser, client):
    identity = tag('address', recipient(value))
    need(browser and len(browser) <= 120 and isinstance(code, str) and re.fullmatch('[0-9]{6}', code),
         'mailCode', 401)
    ticket = account.digest(browser)
    with db:
        db.execute('BEGIN IMMEDIATE')
        now = int(time.time())
        row = db.execute('''SELECT proof FROM email_challenges WHERE identity=? AND browser=?
                            AND expires>? AND attempts>0''', (identity, ticket, now)).fetchone()
        need(row, 'mailCode', 401)
        if secrets.compare_digest(row['proof'], tag('code', ticket, identity, code)):
            db.execute('DELETE FROM email_challenges WHERE identity=?', (identity,))
            owner = db.execute('SELECT user FROM email_identities WHERE identity=?', (identity,)).fetchone()
            if owner:
                uid = owner['user']
            else:
                signup(db, client)
                # The GitHub provider accepts only positive numbers. A handle
                # with an underscore cannot be a GitHub login either.
                while True:
                    uid = -(100000000 + secrets.randbelow(900000000))
                    if db.execute('INSERT INTO accounts(id,login,joined) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING',
                                  (uid, f'ath_{-uid}', now)).rowcount:
                        break
                db.execute('INSERT INTO email_identities VALUES (?,?)', (identity, uid))
            return account.issue_session(db, uid)
        db.execute('UPDATE email_challenges SET attempts=attempts-1 WHERE identity=?', (identity,))
    # Commit the failed attempt before raising the HTTP error.
    raise Problem(401, 'mailCode')
