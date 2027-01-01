"""Public, bounded interchange formats for AThumbNail Community."""
import base64
import binascii
import json
import math
import re
import struct
import zlib

TYPES = ('template', 'pose', 'character', 'text', 'model', 'item', 'block', 'texture')
MAX_COVER = 1536 * 1024
MAX_TEMPLATE_EFFECTS = 48
MAX_REQUEST = 2359296
PNG = b'\x89PNG\r\n\x1a\n'


class Problem(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code
        super().__init__(code)


def need(condition, code='invalid', status=400):
    if not condition:
        raise Problem(status, code)


def string(value, limit, required=False, code='invalid', multiline=False):
    need(isinstance(value, str) and len(value) <= limit, code)
    value = value.strip()
    need(not required or value, code)
    single = value.replace('\n', '') if multiline else value
    need(not re.search(r'[\x00-\x1f\x7f-\x9f<>\ud800-\udfff\u202a-\u202e\u2066-\u2069]', single), code)
    return value


def unpack(raw):
    def unique(pairs):
        result = dict(pairs)
        need(len(result) == len(pairs))
        return result

    try:
        obj = json.loads(raw.decode('utf-8'), object_pairs_hook=unique,
                         parse_constant=lambda value: need(False))
    except (ValueError, RecursionError, UnicodeError):
        raise Problem(400, 'invalid') from None
    need(isinstance(obj, dict))
    return obj


def encode(data):
    return json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')


def inflate(blob, length, raw, error):
    try:
        stream = zlib.decompressobj(-15 if raw else 15)
        data = stream.decompress(blob, length + 1)
    except zlib.error:
        raise Problem(400, error) from None
    need(len(data) == length and stream.eof and not stream.unused_data and not stream.unconsumed_tail, error)
    return data


def b64(value, error, web=False):
    try:
        return base64.b64decode(value + '=' * (-len(value) % 4) if web else value,
                                altchars=b'-_' if web else None, validate=True)
    except (binascii.Error, ValueError):
        raise Problem(400, error) from None


def png_image(uri, kind='cover'):
    # Canvas uploads are single-frame 8-bit RGB/RGBA. Rebuild the PNG without
    # retaining comments, EXIF, palettes, trailing content or external data.
    error = 'image'
    prefix = 'data:image/png;base64,'
    need(isinstance(uri, str) and uri.startswith(prefix), error)
    cover = kind == 'cover'
    need(len(uri) <= (MAX_COVER * 4 // 3 + len(prefix) if cover else 200000), 'size', 413)
    raw = b64(uri[len(prefix):], error)
    need(raw.startswith(PNG) and len(raw) > 44, error)
    offset = 8
    pixels = bytearray()
    header = end = None
    while offset + 12 <= len(raw):
        length, name = struct.unpack_from('>I4s', raw, offset)
        stop = offset + length + 12
        need(stop <= len(raw), error)
        block = raw[offset + 8:stop - 4]
        need(zlib.crc32(name + block) == struct.unpack_from('>I', raw, stop - 4)[0], error)
        if name == b'IHDR':
            need(offset == 8 and length == 13, error)
            header = block
        elif name == b'IDAT':
            pixels += block
        elif name == b'IEND':
            need(stop == len(raw) and not length, error)
            end = True
        else:
            need(name[:1].islower() and name != b'acTL', error)
        offset = stop
    need(header and end and pixels, error)
    w, h, bits, color, comp, filt, interlace = struct.unpack('>IIBBBBB', header)
    need((bits, comp, filt, interlace) == (8, 0, 0, 0) and color in (2, 6), error)
    need(w > 0 and h > 0 and max(w, h) <= (1600 if cover else 512), error)
    if cover:
        need(w * h <= 1440000 and min(w, h) >= 32, error)
    if kind in ('block', 'item'):
        need(w == h and w <= 128, error)
    if kind == 'texture':
        need(w == 2 * h and w % 64 == 0, error)
    stride = 1 + w * (3 if color == 2 else 4)
    raster = inflate(pixels, stride * h, False, error)
    need(max(raster[::stride]) <= 4, error)

    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data))

    return PNG + chunk(b'IHDR', header) + chunk(b'IDAT', bytes(pixels)) + chunk(b'IEND', b''), w, h


def guard(value, depth=0):
    if isinstance(value, dict):
        need(depth <= 11 and len(value) <= 512, 'recipe')
        for key, child in value.items():
            need(re.fullmatch('[a-zA-Z0-9_-]{1,64}', key) and key not in {
                '__proto__', 'prototype', 'constructor', 'toString', 'valueOf',
                'file', 'files', 'depthFile', 'pathOnDisk', 'ownerToken', 'localPath', 'originals',
                'playerToken', 'customSkins', 'access_token', 'cookies', 'trace', 'packPath'
            }, 'recipe')
            guard(child, depth + 1)
    elif isinstance(value, list):
        need(depth <= 11 and len(value) <= 512, 'recipe')
        for child in value:
            guard(child, depth + 1)
    elif isinstance(value, str):
        string(value, 260, code='recipe', multiline=True)
        need(not re.search(r'(?:^file-|(?:https?|file|blob|data|javascript):|[a-z]:[\\/]|\\\\)', value, re.I),
             'recipe')
    elif value is not None:
        need(isinstance(value, (int, float)) and abs(value) <= 100000 and math.isfinite(value), 'recipe')


def check_swatch(value):
    need(isinstance(value, dict) and set(value) == {'w', 'h', 'color'} and
         all(type(value[k]) is int and 1 <= value[k] <= 16384 for k in ('w', 'h')) and
         value['w'] * value['h'] <= 33554432 and isinstance(value['color'], str) and
         re.fullmatch('#[0-9a-fA-F]{6}', value['color']), 'recipe')


def check_layers(data):
    """Mirror the editor's flat, single-parent folder format before publishing."""
    if 'layerGroups' not in data:
        return
    groups = data['layerGroups']
    need(isinstance(groups, list) and len(groups) <= 160, 'recipe')
    ids = set()
    for kind in ('actors', 'labels', 'fx'):
        for item in data[kind]:
            key = item.get('uid') or item['id']
            need(isinstance(key, str) and key and key not in ids, 'recipe')
            ids.add(key)
    count = len(ids)
    for group in groups:
        need(isinstance(group, dict) and set(group) <= {'id', 'name', 'items', 'locked', 'hidden'}, 'recipe')
        key = group.get('id')
        name = group.get('name')
        need(isinstance(key, str) and re.fullmatch(r'lg-[a-zA-Z0-9_-]{1,64}', key) and key not in ids, 'recipe')
        need(isinstance(name, str) and name.strip() == name and 0 < len(name.encode('utf-16-le')) <= 128 and
             not re.search(r'[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]', name), 'recipe')
        need(isinstance(group.get('items'), list) and len(group['items']) <= count + 160 and
             all(isinstance(group.get(k, False), bool) for k in ('hidden', 'locked')), 'recipe')
        ids.add(key)
    owner = {}
    for group in groups:
        for key in group['items']:
            need(isinstance(key, str) and key in ids and key not in owner, 'recipe')
            owner[key] = group['id']
    for group in groups:
        key = group['id']
        level = 1
        while key in owner:
            level += 1
            need(level <= 8, 'recipe')
            key = owner[key]


def checksum(raw):
    n = 2166136261
    for byte in raw:
        n = ((n ^ byte) * 16777619) & 0xffffffff
    return f'{n:08x}'


def recipe(code, kind):
    """Accept only the editor's ATW1 schema. Never unpickle or run user code."""
    need(isinstance(code, str) and len(code) <= 61030, 'recipe')
    found = re.fullmatch(r'ATW1:([1-9][0-9]{1,5}):([0-9a-f]{8}):([A-Za-z0-9_-]{1,61000})', code)
    need(found and 30 < int(found[1]) <= 524288, 'recipe')
    raw = inflate(b64(found[3], 'recipe', True), int(found[1]), True, 'recipe')
    need(found[2] == checksum(raw), 'recipe')
    item = unpack(raw)
    need(kind in TYPES and set(item) == {'type', 'version', 'name', 'desc', 'data'} and
         item['type'] == kind and item['version'] == 1, 'recipe')
    string(item['name'], 40, True, 'recipe')
    string(item['desc'], 120, code='recipe')
    data = item['data']
    need(isinstance(data, dict), 'recipe')
    if kind in ('model', 'block', 'texture', 'item'):
        need(set(data) == ({'png', 'w', 'h', 'cuboids'} if kind == 'model' else {'png', 'w', 'h'}), 'recipe')
        cleaned, w, h = png_image(data['png'], kind)
        need(data['w'] == w and data['h'] == h, 'recipe')
        if kind == 'model':
            mesh = data['cuboids']
            need(isinstance(mesh, dict) and {'blocks', 'right', 'left'} <= set(mesh) <=
                 {'blocks', 'right', 'left', 'head'} and isinstance(mesh['blocks'], list) and
                 1 <= len(mesh['blocks']) <= 96, 'recipe')
            guard(mesh)
            for block in mesh['blocks']:
                need(isinstance(block, list) and len(block) == 11 and type(block[4]) is bool and
                     all(isinstance(v, list) and len(v) == 3 for v in block[:4]), 'recipe')
            for hand in ['right', 'left'] + (['head'] if 'head' in mesh else []):
                need(isinstance(mesh[hand], list) and len(mesh[hand]) == 3 and
                     all(isinstance(v, list) and len(v) == 3 for v in mesh[hand]), 'recipe')
        if b64(data['png'].split(',')[1], 'image') != cleaned:
            data['png'] = 'data:image/png;base64,' + base64.b64encode(cleaned).decode()
            code = pack_recipe(item)
    else:
        guard(data)
        if kind == 'template':
            bg = data.get('background')
            need(isinstance(bg, dict) and bg.get('kind') in ('plate', 'empty') and not bg.get('view') and
                 data.get('version') == 1 and isinstance(data.get('light'), dict) and
                 isinstance(data.get('army'), dict) and set(data) <= {
                     'name', 'ref', 'version', 'renderVersion', 'light', 'army', 'background', 'actors',
                     'labels', 'fx', 'duel', 'lens', 'frame', 'layerGroups', 'platformRatio', 'cropPosition', 'lensFX', 'weather2D'
                 }, 'recipe')
            for key, limit in [('actors', 32), ('labels', 120), ('fx', MAX_TEMPLATE_EFFECTS)]:
                rows = data.get(key)
                need(isinstance(rows, list) and len(rows) <= limit and
                     all(isinstance(row, dict) and isinstance(row.get('id'), str) for row in rows), 'recipe')
            check_layers(data)
            if 'placeholder' in bg:
                need(bg['kind'] == 'empty', 'recipe')
                check_swatch(bg['placeholder'])
            for row in data['labels']:
                if row['id'] == 'file' or 'placeholder' in row:
                    need(row['id'] == 'file' and not row.get('pixelArt'), 'recipe')
                    check_swatch(row.get('placeholder'))
        elif kind in ('pose', 'character'):
            need(data.get('format') == 'athumbnail-' + kind and data.get('version') == 1 and
                 isinstance(data.get('angles' if kind == 'pose' else 'look'), dict), 'recipe')
        else:
            need(isinstance(data.get('text'), str) and isinstance(data.get('id'), str), 'recipe')
    return code, item


def pack_recipe(item):
    raw = encode(item)
    compressor = zlib.compressobj(7, zlib.DEFLATED, -15)
    packed = compressor.compress(raw) + compressor.flush()
    blob = base64.urlsafe_b64encode(packed).decode().rstrip('=')
    need(len(blob) <= 61000 and len(raw) <= 524288, 'recipe')
    return f'ATW1:{len(raw)}:{checksum(raw)}:{blob}'


def project(code):
    _, obj = recipe(code, 'template')
    return encode({'format': 'athumbnail', 'version': 1, 'skinProfiles': 1, 'project': obj['data'],
                   'files': {}, 'custom': None, 'customName': ''})
