"""Optional, private Afdian reconciliation. There is deliberately no endpoint
for supplying a paid flag, an order, an amount or a sponsorship identity.
The editor stays usable without an account, a plan or an API connection.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import stat
import threading
import time
import urllib.error
import urllib.request
from contextlib import closing, contextmanager
from pathlib import Path

from . import account
from .wire import Problem, encode, need, unpack

# Set only after an operator explicitly enables the service with a private
# file outside the website, database, repo, download and delivery trees.
CONFIG = None
CODE_LIFE = 86400
MAX_AGE = 3600
MAX_PAGES = 50
TOKEN = re.compile(r'(?<![A-Z0-9])ATH(?:-[A-Z2-7]{4}){4}(?![A-Z0-9])')
VIDEO = re.compile(r'(?:https?://(?:www\.)?bilibili\.com/video/)?(BV[a-zA-Z0-9]{10})/?(?:[?#].*)?')
PREVIEW = re.compile(r'AThumbNail-[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,5}-preview-win-x64\.exe')
_WAKE = threading.Event()


def now():
    return int(time.time())


def configuration(path):
    if not path:
        return None
    path = Path(path)
    need(path.is_absolute() and not path.is_symlink(), 'config')
    meta = path.stat()
    need(stat.S_ISREG(meta.st_mode) and meta.st_size <= 8192 and
         (os.name != 'posix' or (meta.st_mode & 0o077) == 0), 'config')
    data = unpack(path.read_bytes())
    if data.get('enabled') is not True:
        return None
    # Never take a file name from the client. An unavailable optional pack
    # must not interrupt sign-in or existing support benefits.
    data['interface'] = interface_file(path.with_name('interface-pack.v1.json'))
    need(re.fullmatch(r'https://afdian\.com/a/[A-Za-z0-9_-]{1,80}/?', data.get('home', '')) and
         re.fullmatch(r'[A-Za-z0-9_-]{8,80}', data.get('creator', '')) and
         re.fullmatch(r'[\x21-\x7e]{12,256}', data.get('token', '')) and
         re.fullmatch(r'[a-fA-F0-9]{64}', data.get('binding_key', '')), 'config')
    # The palette and file paths are operator data, never bundled with the editor.
    colors = data.get('colors')
    data['theme'] = None
    if data.get('themes') is True and isinstance(colors, list) and len(colors) == 3 and all(
            isinstance(c, str) and re.fullmatch(r'#[0-9a-fA-F]{6}', c) for c in colors):
        palette = dict(zip(('accent', 'card', 'bg'), colors))
        view = dict(layout='frost', palette='custom', custom=palette, density='standard', radius=12,
                    fontSize=14, motion=True, blur=True, follow=False)
        data['theme'] = encode(dict(format='AThumbNail.Theme', version=1, appearance=view, font='system'))
    # Offer no preview unless the separately authorized file and hash exist.
    data['preview'] = None
    if data.get('downloads') is True and isinstance(data.get('snapshot'), dict):
        snap = data['snapshot']
        p = path.parent / str(snap.get('file', ''))
        if (PREVIEW.fullmatch(str(snap.get('file', ''))) and not p.is_symlink() and p.is_file() and
                re.fullmatch('[a-f0-9]{64}', str(snap.get('sha256', '')))):
            with p.open('rb') as stream:
                st = os.fstat(stream.fileno())
                if not (0 < st.st_size <= 128 * 1024 * 1024 and stream.read(2) == b'MZ'):
                    return data
                stream.seek(0)
                sha = hashlib.sha256()
                for chunk in iter(lambda: stream.read(131072), b''):
                    sha.update(chunk)
                if hmac.compare_digest(sha.hexdigest(), snap['sha256']):
                    data['preview'] = (p, stamp(st), sha.hexdigest())
    return data


def stamp(st):
    return st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns


def interface_file(path):
    """Accept only bounded numbers and hex colours. No CSS, HTML, links or scripts."""
    try:
        if path.is_symlink() or not path.is_file():
            return None
        with path.open('rb') as stream:
            st = os.fstat(stream.fileno())
            if not stat.S_ISREG(st.st_mode) or (os.name == 'posix' and st.st_mode & 0o077):
                return None
            data = stream.read(16385)
        if len(data) > 16384:
            return None
        src = unpack(data)
        def color_table(key, count):
            rows = src[key]
            need(isinstance(rows, dict) and 0 < len(rows) <= 64)
            for name, row in rows.items():
                need(re.fullmatch(r'[a-z][a-z0-9-]{0,23}', name) and name not in ('constructor', 'prototype'))
                need(isinstance(row, list) and len(row) == count and all(
                    isinstance(v,str) and re.fullmatch(r'#[0-9a-fA-F]{6}', v) for v in row))
            return rows
        def vector(row, count):
            need(isinstance(row, list) and len(row) == count and
                 all(type(n) is int and 0 <= n <= 100 for n in row))
            return row
        need(src.get('version') == 1 and isinstance(src['layouts'], dict))
        layouts = {name: vector(src['layouts'][name], 6) for name in ('paper','frost','pop','end','ore')}
        need(isinstance(src['intro'], list) and 3 <= len(src['intro']) <= 12)
        return dict(version=1, palettes=color_table('palettes', 3), icons=color_table('icons', 2),
                    layouts=layouts, intro=[vector(row, 4) for row in src['intro']])
    except (OSError, ValueError, KeyError, TypeError, AttributeError, Problem):
        return None


def interface_grant(db, uid):
    """Private session response only. Never add this to a public user card."""
    if not supported(db, uid):
        return None
    row = db.execute('SELECT plan,expires,checked FROM support_members WHERE user=?', (uid,)).fetchone()
    plan = CONFIG.get('monthly_plan') or CONFIG.get('pro_plan')
    if not row or not plan or not hmac.compare_digest(row['plan'], key('plan', plan)):
        return None
    from . import appearance
    t = now()
    return appearance.grant(uid, min(150, row['expires'] - t, row['checked'] + MAX_AGE - t))


def key(kind, value):
    # Token rotation must not break previously established bindings.
    return hmac.new(bytes.fromhex(CONFIG['binding_key']), encode([CONFIG['creator'], kind, value]),
                    hashlib.sha256).hexdigest()


def supported(db, uid):
    if not CONFIG or not uid:
        return False
    t = now()
    return bool(db.execute('''SELECT 1 FROM support_members m JOIN accounts a ON a.id=m.user
                          WHERE m.user=? AND m.expires>? AND m.checked>? AND NOT a.blocked''',
                           (uid, t, t-MAX_AGE)).fetchone())


def summary(db, user):
    if not CONFIG or not user or user['blocked']:
        return None
    uid = user['id']
    info = db.execute('SELECT expires,checked FROM support_members WHERE user=?', (uid,)).fetchone()
    pending = db.execute('SELECT expires FROM support_codes WHERE user=? AND expires>?', (uid, now())).fetchone()
    live = supported(db, uid)
    out = dict(home=CONFIG['home'], linked=bool(info), active=live, pending=pending[0] if pending else 0,
               until=info['expires'] if info else 0, theme=live and bool(CONFIG.get('theme')))
    if live and CONFIG.get('preview'):
        path, meta, sha = CONFIG['preview']
        out['preview'] = dict(name=path.name, sha256=sha, bytes=meta[2])
    return out


def issue(db, user):
    from . import catalog
    need(CONFIG, 'missing', 404)
    uid = catalog.active(user)
    raw = base64.b32encode(secrets.token_bytes(10)).decode('ascii')
    code = 'ATH-' + '-'.join(raw[i:i+4] for i in range(0, 16, 4))
    t = now()
    with db:
        db.execute('BEGIN IMMEDIATE')
        catalog.limit(db, uid, 'support-code', 6, 3600)
        need(not db.execute('SELECT 1 FROM support_members WHERE user=?', (uid,)).fetchone(), 'bound', 409)
        db.execute('DELETE FROM support_codes WHERE expires<=? OR user=?', (t, uid))
        db.execute('INSERT INTO support_codes VALUES (?,?,?,?)', (uid, key('code', code), t, t+CODE_LIFE))
    _WAKE.set()
    return {'code': code, 'until': t+CODE_LIFE}


def canonical_video(text):
    need(isinstance(text, str) and len(text) <= 512, 'video')
    tag = VIDEO.fullmatch(text.strip())
    need(tag, 'video')
    return tag[1]


def video(db, post, uid, text):
    db.execute('DELETE FROM support_videos WHERE post=?', (post,))
    if text:
        need(supported(db, uid), 'support', 403)
        db.execute('INSERT INTO support_videos VALUES (?,?)', (post, canonical_video(text)))


def payload(uid, token, params, ts):
    # Match the published Afdian API wire format exactly, including JSON
    # serialization. This vendor signature is not used for binding codes.
    raw = json.dumps(params, ensure_ascii=False, separators=(',', ':'))
    sign = hashlib.md5(f'{token}params{raw}ts{ts}user_id{uid}'.encode()).hexdigest()
    return dict(user_id=uid, ts=ts, params=raw, sign=sign)


def query(kind, page):
    need(kind in ('order', 'sponsor') and 1 <= page <= MAX_PAGES, 'provider', 502)
    body = payload(CONFIG['creator'], CONFIG['token'], {'page': page}, now())
    req = urllib.request.Request('https://afdian.com/api/open/query-' + kind, data=encode(body),
                                 headers={'Content-Type': 'application/json', 'Accept': 'application/json'})
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), account.NoRedirect())
    try:
        with client.open(req, timeout=7) as response:
            raw = response.read(2097153)
            need(response.status == 200 and len(raw) <= 2097152, 'provider', 502)
    except (OSError, urllib.error.URLError):
        raise Problem(503, 'provider') from None
    response = unpack(raw)
    need(response.get('ec') == 200, 'provider', 502)
    return response.get('data')


def pages(kind):
    expected = None
    for page in range(1, MAX_PAGES+1):
        data = query(kind, page)
        need(isinstance(data, dict), 'provider', 502)
        total, rows = data.get('total_page'), data.get('list')
        need(isinstance(rows, list) and len(rows) <= 50 and all(isinstance(r, dict) for r in rows)
             and type(total) is int and 0 <= total <= MAX_PAGES and (not rows or total)
             and (expected is None or expected == total) and (rows or total <= 1), 'provider', 502)
        expected = total
        yield from rows
        if page >= total:
            return


def identifier(v):
    return isinstance(v, str) and re.fullmatch('[a-zA-Z0-9_-]{1,96}', v)


def paid_order(o):
    amount = o.get('total_amount')
    return (str(o.get('status')) == '2' and str(o.get('product_type')) == '0' and
            isinstance(amount, str) and re.fullmatch(r'[0-9]{1,9}(?:\.[0-9]{1,2})?', amount) and
            int(amount.replace('.', '')) > 0 and all(identifier(o.get(k)) for k in ('user_id', 'out_trade_no', 'plan_id')))


def digest_orders(codes):
    # Paid orders establish a binding only. The sponsor API is authoritative
    # for subsequent time extensions, shortened plans and early cancellation.
    result = []
    for row in pages('order'):
        if not paid_order(row):
            continue
        donor = key('user', row['user_id'])
        msg = row.get('remark')
        matches = TOKEN.findall(msg.upper()) if isinstance(msg, str) and len(msg) <= 2048 else []
        code = key('code', matches[0]) if len(matches) == 1 else ''
        if code in codes:
            result.append((donor, code, key('order', row['out_trade_no']), key('plan', row['plan_id'])))
    return result


def current_plans(wanted):
    if not wanted:
        return {}
    result = {}
    for row in pages('sponsor'):
        member = row.get('user')
        need(isinstance(member, dict) and identifier(member.get('user_id')), 'provider', 502)
        donor = key('user', member['user_id'])
        if donor not in wanted:
            continue
        need(donor not in result, 'provider', 502)
        plan = row.get('current_plan')
        paid = row.get('last_pay_time')
        need(isinstance(plan, dict), 'provider', 502)
        if (str(plan.get('product_type')) == '0' and identifier(plan.get('plan_id')) and
                plan.get('user_id', CONFIG['creator']) == CONFIG['creator'] and
                type(plan.get('expire_time')) is int and 0 < plan['expire_time'] < 253402300800 and
                type(paid) is int and 0 < paid <= now()+60):
            result[donor] = (key('plan', plan['plan_id']), plan['expire_time'], paid)
        else:
            result[donor] = ('', 0, 0)
    return result


def reconcile(db):
    """One pull, one short write transaction. No network I/O under a DB lock."""
    if not CONFIG:
        return 0
    start = now()
    codes = {r[0] for r in db.execute('SELECT digest FROM support_codes WHERE expires>?', (start,))}
    bound = {r[0] for r in db.execute('SELECT donor FROM support_members')}
    orders = digest_orders(codes) if codes else []
    plans = current_plans(bound | {o[0] for o in orders})
    t, count = now(), 0
    with db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('DELETE FROM support_codes WHERE expires<=?', (t,))
        for donor in bound:
            plan, until, _ = plans.get(donor, ('', 0, 0))
            db.execute('''UPDATE support_members SET plan=?,expires=?,checked=?
                          WHERE donor=? AND checked<=?''', (plan, until, t, donor, start))
        for donor, code, order, plan in orders:
            if donor in bound:
                continue
            current, until, paid = plans.get(donor, ('', 0, 0))
            if current != plan or until <= t:
                continue
            # Recheck after the network round trip. No binding transfer on a
            # repeated remark, an expired membership or a new GitHub login.
            row = db.execute('''SELECT c.user FROM support_codes c JOIN accounts a ON a.id=c.user
                                WHERE c.digest=? AND c.expires>? AND c.issued<=? AND NOT a.blocked''',
                             (code, t, paid)).fetchone()
            if (not row or db.execute('SELECT 1 FROM support_orders WHERE digest=?', (order,)).fetchone()
                    or db.execute('SELECT 1 FROM support_members WHERE donor=? OR user=?', (donor, row[0])).fetchone()):
                continue
            db.execute('INSERT INTO support_members VALUES (?,?,?,?,?)', (row[0], donor, plan, until, t))
            db.execute('INSERT INTO support_orders VALUES (?,?,?)', (order, row[0], t))
            db.execute('DELETE FROM support_codes WHERE user=?', (row[0],))
            bound.add(donor)
            count += 1
    return count


@contextmanager
def preview():
    need(CONFIG.get('preview'), 'missing', 404)
    path, meta, _ = CONFIG['preview']
    try:
        stream = os.fdopen(os.open(path, os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) |
                                   getattr(os, 'O_BINARY', 0)), 'rb')
    except OSError:
        raise Problem(404, 'missing') from None
    with stream:
        need(stamp(os.fstat(stream.fileno())) == meta, 'missing', 404)
        yield stream, path.name, meta[2]


def start(dbfile):
    global CONFIG
    try:
        CONFIG = configuration(os.environ.get('ATH_SUPPORT_CONFIG'))
    except Exception:
        CONFIG = None
        print('Support disabled. Check private configuration.', flush=True)
    if not CONFIG:
        return

    def sync():
        from . import catalog
        while True:
            _WAKE.clear()
            try:
                with closing(catalog.connect(dbfile)) as db:
                    reconcile(db)
            except Exception:
                # Suppress third-party responses/URLs, remarks, tokens and
                # identity data even in the systemd journal. Fail closed.
                print('Support sync unavailable. Will retry.', flush=True)
            _WAKE.wait(timeout=300)
            time.sleep(15)  # batch code requests from different sessions

    threading.Thread(target=sync, name='support', daemon=True).start()
