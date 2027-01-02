"""Short, account-bound appearance grants. Private keys stay in service credentials."""
import base64
import json
import logging
import os
from pathlib import Path
import subprocess
import time
from functools import lru_cache

AUDIENCE = 'athumbnail.appearance.v1'
BIN = '/usr/bin/openssl'
MAX_SECONDS = 150


def _b64(data):
    return base64.b64encode(data).decode('ascii')


def _call(*args, data=None):
    return subprocess.run([BIN, *args], input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, check=True, timeout=2).stdout


@lru_cache(maxsize=1)
def _material(directory):
    folder = Path(directory)
    secret = folder / 'ath-style.pem'
    material = folder / 'ath-finish.json'
    if not secret.is_file() or not material.is_file() or material.stat().st_size > 16384:
        raise ValueError('appearance credentials')
    pack = json.loads(material.read_text(encoding='utf-8'))
    if pack.get('version') != 1 or not all(pack.get(k) for k in ('icons', 'palettes', 'layouts', 'intro')):
        raise ValueError('appearance material')
    key = _call('pkey', '-in', str(secret), '-pubout', '-outform', 'DER')
    return str(secret), _b64(key), pack


@lru_cache(maxsize=256)
def _signed(directory, owner, issued, deadline):
    secret, spki, pack = _material(directory)
    body = json.dumps(dict(aud=AUDIENCE, owner=owner, iat=issued, exp=deadline, pack=pack),
                      sort_keys=True, separators=(',', ':'), allow_nan=False)
    signature = _call('dgst', '-sha256', '-sign', secret, data=body.encode('utf-8'))
    return body, _b64(signature), spki, pack


def grant(uid, seconds):
    """Call only after validating current plan, session and account on each request."""
    directory = os.environ.get('CREDENTIALS_DIRECTORY')
    if not directory or type(uid) is not int or not uid or type(seconds) is not int or seconds <= 0:
        return None
    # Reuse the signature across concurrent requests. Never round the expiry up.
    now = int(time.time())
    issued = now - now % 15
    deadline = min(now + seconds, issued + MAX_SECONDS)
    try:
        body, signature, spki, pack = _signed(directory, uid, issued, deadline)
    except (OSError, ValueError, AttributeError, TypeError, subprocess.SubprocessError):
        logging.warning('Appearance grant unavailable')
        return None
    # Earlier builds read the plain fields. They never confer server privileges.
    return dict(owner=uid, seconds=deadline-now, pack=pack, body=body,
                signature=signature, spki=spki)
