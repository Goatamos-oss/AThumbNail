#!/usr/bin/env python3
"""Install a checked release in a new Amos hub tree. Linux + nginx, Python 3.10+."""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
import uuid
from pathlib import Path

ROUTES = r'''# AThumbNail begin
  location = /athumbnail { return 308 /athumbnail/$is_args$args; }
  location ^~ /athumbnail/ {
    root __BASE__/current;
    index index.html;
    try_files $uri $uri/ =404;
    add_header X-Content-Type-Options nosniff always;
    add_header Access-Control-Allow-Origin "*" always;
    add_header Cache-Control "no-cache" always;
    add_header Referrer-Policy "no-referrer" always;
    location = /athumbnail/editor { return 308 /athumbnail/editor/$is_args$args; }
    location ^~ /athumbnail/editor/ {
      try_files $uri $uri/ =404;
      gzip on;
      gzip_vary on;
      gzip_min_length 1024;
      gzip_comp_level 3;
      gzip_types text/javascript application/javascript text/css application/json;
    }
    location ^~ /athumbnail/downloads/ {
      types { }
      default_type application/octet-stream;
      add_header Content-Disposition "attachment";
      add_header Access-Control-Allow-Origin "*" always;
      add_header Cache-Control "no-cache" always;
      add_header X-Content-Type-Options nosniff always;
    }
  }
# AThumbNail end
'''

# Only mirror successful browser entry points, never hits on the landing page,
# scripts, previews, bots that fetch release metadata or the desktop updater.
# Static downloads and the editor still work if the optional counter is down.
def user_routes(routes):
    visitor = r'''
      set $ath_browser $cookie_ath_browser;
      set $ath_set "";
      if ($ath_browser !~ "^[a-f0-9]{32}$") {
        set $ath_browser $request_id;
        set $ath_set "ath_browser=$ath_browser; Path=/athumbnail/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax";
      }
'''
    privacy = r'''      # Respect browser privacy signals even on direct links.
      set $ath_optout 0;
      if ($cookie_ath_count = off) { set $ath_optout 1; }
      if ($http_dnt = 1) { set $ath_optout 1; }
      if ($http_sec_gpc = 1) { set $ath_optout 1; }
      if ($ath_optout) {
        set $ath_browser "";
        set $ath_set "ath_browser=; Path=/athumbnail/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
      }
      add_header Set-Cookie $ath_set;
'''
    eligible = r'''      if ($ath_browser = "") { set $ath_set ""; }
''' + privacy
    record = visitor + r'''
      if (!-f $request_filename) { return 404; }
      if ($request_method != GET) { set $ath_browser ""; }
      if ($http_sec_fetch_mode = "") { set $ath_browser ""; }
      if ($http_sec_purpose ~* "prefetch|prerender") { set $ath_browser ""; }
      if ($http_purpose = prefetch) { set $ath_browser ""; }
      if ($http_x_athumbnail_probe = 1) { set $ath_browser ""; }
      mirror /athumbnail/_record;
      mirror_request_body off;
'''
    proxy = r'''
      set $args "";
      access_log off;
      proxy_connect_timeout 1s;
      proxy_read_timeout 3s;
      proxy_pass_request_headers off;
      proxy_pass_request_body off;
      proxy_set_header Content-Length "";
      proxy_set_header Host localhost;
      proxy_method GET;
'''
    api = r'''
    # AThumbNail anonymous count
    location = /athumbnail/api/users {
      if ($request_method != GET) { return 405; }
''' + proxy + r'''
      set $ath_set "";
''' + privacy + r'''
      set $ath_forget "";
      if ($ath_optout) { set $ath_forget $cookie_ath_browser; }
      proxy_set_header X-Ath-Forget $ath_forget;
      add_header X-AThumbNail-Count optional;
      proxy_pass http://unix:/run/athumbnail-users.sock:/users;
    }
    location = /athumbnail/api/activity {
      if ($request_method != POST) { return 405; }
      if ($http_origin != "$scheme://$http_host") { return 403; }
      if ($http_sec_fetch_site != same-origin) { return 403; }
      client_max_body_size 1k;
      if ($http_x_athumbnail_probe = 1) { return 204; }
      if ($http_dnt = 1) { return 204; }
      if ($http_sec_gpc = 1) { return 204; }
      if ($cookie_ath_count = off) { return 204; }
      if ($cookie_ath_browser !~ "^[a-f0-9]{32}$") { return 204; }
''' + proxy + r'''      proxy_set_header X-Ath-Session $cookie_ath_browser;
      proxy_pass http://unix:/run/athumbnail-users.sock:/activity;
    }
    location = /athumbnail/api/desktop-active {
      if ($request_method != POST) { return 405; }
      if ($http_origin != "") { return 403; }
      if ($http_cookie != "") { return 403; }
      client_max_body_size 1k;
      if ($http_x_athumbnail_probe = 1) { return 204; }
      if ($http_x_ath_session !~ "^[a-f0-9]{32}$") { return 204; }
''' + proxy + r'''      proxy_set_header X-Ath-Session $http_x_ath_session;
      proxy_set_header X-Ath-Forget $http_x_ath_forget;
      proxy_pass http://unix:/run/athumbnail-users.sock:/desktop-active;
    }
    location = /athumbnail/_record {
      internal;
''' + proxy + r'''
      if ($ath_browser = "") { return 204; }
      proxy_set_header X-Ath-Browser $ath_browser;
      proxy_pass http://unix:/run/athumbnail-users.sock:/record;
    }
    location = /athumbnail/editor/index.html {
''' + record + r'''      if ($http_sec_fetch_mode != navigate) { set $ath_browser ""; }
      if ($http_sec_fetch_dest = iframe) { set $ath_browser ""; }
''' + eligible + r'''
      add_header X-Content-Type-Options nosniff always;
      add_header Cache-Control "private, no-cache" always;
      add_header Referrer-Policy "no-referrer" always;
      try_files $uri =404;
    }
'''
    marker = '    location ^~ /athumbnail/downloads/ {'
    downloads = record + r'''
      if ($uri !~ "^/athumbnail/downloads/AThumbNail-[0-9]+[.][0-9]+[.][0-9]+-win-x64[.]exe$") { set $ath_browser ""; }
'''
    return routes.replace(marker, api + marker + downloads + eligible)

def digest(data):
    return hashlib.sha256(data).hexdigest()

# The small Amos host has no swap. Never keep the installer and a second
# copy downloaded from nginx in RAM, or recopy old releases on every deploy.
def hash_stream(stream, limit):
    hasher = hashlib.sha256()
    total = 0
    while True:
        block = stream.read(256 * 1024)
        if not block:
            return total, hasher.hexdigest()
        total += len(block)
        require(total <= limit, 'Download larger than the manifest')
        hasher.update(block)

def copy_archive(source, destination):
    # Only immutable, versioned, root-owned downloads can share data.
    # New content is always installed into a fresh file, never this inode.
    path = Path(source)
    mode = path.stat()
    if (path.parent.name == 'downloads' and mode.st_uid == 0 and
            mode.st_mode & 0o7777 == 0o644 and path.is_file() and
            re.fullmatch(r'[\w.-]+-\d+\.\d+\.\d+[\w.-]*\.(?:exe|zip|msi)', path.name)):
        try:
            os.link(source, destination)
            return destination
        except OSError:
            pass  # Filesystems without hard links can still use a regular copy.
    return shutil.copy2(source, destination)

def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)

def web_assets(payload, version):
    prefix = payload / 'editor'
    info = json.loads((prefix / 'files.json').read_bytes())
    files = info['files']
    required = {'app.css', 'app.js', 'artwork.js', 'theme-spec.js', 'worker.js', 'icon.svg', 'index.html', 'LICENSES.txt',
                'assets/ember-ridge.webp', 'assets/void-crossing.webp'}
    if tuple(map(int, version.split('.'))) >= (0, 6, 26):
        required.update(('creator-home.js', 'post-details.js', 'interface.js', 'ui-type.js'))
        required.update(f'assets/take-{key}.webp' for key in ('split','frost','pulse','flare','shade','flank'))
    require(info['version'] == version and required <= files.keys() and 78 <= len(files) <= 500,
            'Wrong or incomplete editor')
    for name, expected in files.items():
        require(name in required or name in ('access.js','access.css') or re.fullmatch(r'assets/cover-[A-Z]{1,2}\d{3}\.js', name) or re.fullmatch(r'photos/[a-zA-Z0-9_-]{1,64}\.webp', name),
                'Unknown editor file')
        with (prefix / name).open('rb') as stream:
            length, actual = hash_stream(stream, 24 * 1024 * 1024)
        require(length > 0 and actual == expected, 'Wrong editor asset ' + name)
    html = (prefix / 'index.html').read_text(encoding='utf-8')
    for name in ('app.css', 'app.js', 'artwork.js'):
        require(name + '?v=' + files[name][:16] in html, 'Mismatched web entry')
    return {'editor/' + name for name in [*files, 'files.json']}

def patch_portal(original, card, style):
    html = original
    for slot, block, anchor in [
        ('style', style, '</style>'),
        ('card', card, '<a class="partner" href="/cutecube/">'),
    ]:
        start, end = ('/* AThumbNail ', ' */') if slot == 'style' else ('<!-- AThumbNail ', ' -->')
        opening, closing = start + 'begin' + end, start + 'end' + end
        snippet = opening + '\n' + block.strip() + '\n' + closing
        if opening in html:
            require(html.count(opening) == html.count(closing) == 1, 'Broken portal marker')
            head, tail = html.split(opening)
            html = head + snippet + tail.split(closing)[1]
        else:
            require(html.count(anchor) == 1 and closing not in html, 'Unexpected portal anchor')
            if slot == 'card':
                require('/athumbnail/' not in original, 'Existing link must be reviewed')
                old_count = 'data-zh="共 03 项">Index · 03'
                require(html.count(old_count) == 1, 'Unexpected project count')
                html = html.replace(old_count, 'data-zh="共 04 项">Index · 04')
            html = html.replace(anchor, snippet + '\n' + anchor)
    html = html.replace('我做的网页游戏、课堂实验和研究工具。', '我做的网页游戏、创作工具和研究项目。')
    html = html.replace('My browser games, classroom experiments and research tools.', 'My browser games, creative tools and research projects.')
    # The portal owner chooses which unrelated projects appear on the home page.
    for optional in ['/game/', '/elasticity/']:
        anchor = 'href="' + optional + '"'
        require(original.count(anchor) == html.count(anchor), 'Unexpected portal change ' + optional)
    for link in ['/cutecube/', '/athumbnail/']:
        require('href="' + link + '"' in html, 'Missing link ' + link)
    return html

def swap(base, target):
    temporary = base / ('next-' + uuid.uuid4().hex)
    temporary.symlink_to(target, target_is_directory=True)
    os.replace(temporary, base / 'current')

def publish(opts):
    base = opts.hub.resolve(strict=True)
    current = base / 'current'
    prev = current.resolve(strict=True)
    require(current.is_symlink() and prev.parent == (base / 'releases').resolve(), 'Unexpected hub layout')
    require(re.fullmatch(r'/[a-zA-Z0-9\-_/]+', str(base)), 'Unsupported nginx path')
    require(os.geteuid() == 0 and prev.stat().st_uid == 0, 'Expected root-owned release')
    for name in ('portal/index.html', 'routes.inc', 'portal', 'athumbnail', 'athumbnail/downloads'):
        require(not (prev / name).is_symlink(), 'Refusing linked path ' + name)
    if (prev/'athumbnail').exists():
        require(not any(p.is_symlink() for p in (prev/'athumbnail').rglob('*')), 'Unexpected site symlink')
    routes = (prev / 'routes.inc').read_text(encoding='utf-8')
    require('# AThumbNail restricted delivery' not in routes,
            'This host uses restricted delivery. Run tools/publish.ps1 from the release workstation.')
    old_home = (prev / 'portal/index.html').read_text(encoding='utf-8')
    require('href="/cutecube/"' in old_home and '/cutecube/' in routes, 'Unexpected site')
    fragment = ROUTES.replace('__BASE__', str(base))
    counting = getattr(opts, 'user_count', False) or '# AThumbNail anonymous count' in routes
    if counting:
        fragment = user_routes(fragment)
    if '# AThumbNail begin' in routes:
        require(routes.count('# AThumbNail begin') == routes.count('# AThumbNail end') == 1, 'Check current routes')
        routes = routes.split('# AThumbNail begin')[0] + fragment + routes.split('# AThumbNail end')[1].lstrip('\n')
    else:
        require('/athumbnail' not in routes and not (prev/'athumbnail').exists(), 'Existing destination')
        routes = routes.rstrip() + '\n\n' + fragment
    src = opts.bundle.resolve(strict=True)
    payload = src if opts.downloads_only else src/'athumbnail'
    manifest = (payload/'release.json').read_bytes()
    require(digest(manifest) == opts.manifest, 'Unexpected release manifest')
    meta = json.loads(manifest)
    v, asset = meta['version'], meta['windows']
    require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', v) and meta['project']=='AThumbNail', 'Invalid version')
    file = 'AThumbNail-' + v + '-win-x64.exe'
    require(asset['file']==file, 'Unexpected filename')
    exe = payload/file if opts.downloads_only else payload/'downloads'/file
    require(exe.is_file() and not exe.is_symlink(), 'Expected regular installer file')
    expected = (asset['bytes'], asset['sha256'])
    with exe.open('rb') as stream:
        require(stream.read(2) == b'MZ', 'Invalid installer')
        stream.seek(0)
        require(hash_stream(stream, expected[0]) == expected, 'Unexpected Windows binary')
    root = prev.parent / (time.strftime('%Y%m%d-%H%M%S') + '-athumbnail-' + v + '-' + uuid.uuid4().hex[:6])
    print('Staging', root.name, flush=True)
    shutil.copytree(prev, root, symlinks=True, copy_function=copy_archive)
    site = root/'athumbnail'
    downloads = site/'downloads'
    downloads.mkdir(parents=True, exist_ok=True)
    if opts.downloads_only:
        if not (site/'index.html').exists():
            (site/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>AThumbNail</title>'
                '<h1>AThumbNail</h1><a href="downloads/'+file+'">下载 Windows x64 · v'+v+'</a>', encoding='utf-8')
    else:
        assets = {'index.html','app.js','gallery.js','styles.css','icon.svg','editor.png',
                  'scenes.js','playground.js','art/valley.webp','art/wordmark.svg',
                  'guide/scene.png','guide/pose.png','guide/vault.png','guide/crowd.png','guide/mob.png',
                  'guide/wardrobe.png', 'art/outfit-skin.webp','art/outfit-gear.webp','art/outfit-trim.webp',
                  'guide/headwear.png','art/head-horn.webp','art/head-crown.webp','art/head-pumpkin.webp',
                  'guide/inventory.png','guide/hands.png','art/hands-right.webp','art/hands-left.webp','art/hands-slots.webp'}
        comparisons = 'F056 SH006 SH030 T016 T005 T028 T031 P001 T034 MP011 DO005 DO017 DO005-new DO017-new'
        assets.update('duels/' + item + '.webp' for item in comparisons.split())
        assets.update(f'realms/{name}-{sky}.webp' for name in ('void-crossing','ember-ridge')
                      for sky in ('overworld','nether','end'))
        assets.update('layers/%s.webp' % i for i in range(8))
        for scene, count in [('P001',2), ('F017',1), ('S001',1), ('T046',3)]:
            parts = ['hero','hero-lit']
            for i in range(2, count+1):
                parts.extend(['actor%d' % i, 'actor%d-lit' % i])
            if scene != 'P001':
                parts.extend('0246')
            if scene == 'P001':
                parts.append('backlight')
            if scene in ('F017','P001'):
                parts.append('veil')
            assets.update('studio/%s/%s.webp' % (scene, name) for name in parts)
        gallery = {p.name for p in (payload/'gallery').glob('*.webp')}
        require(len(gallery) == 50 and all(re.fullmatch(r'[A-Z]{1,2}\d{3}\.webp', p) for p in gallery),
                'Invalid gallery')
        assets.update('gallery/' + name for name in gallery)
        for source in payload.rglob('*'):
            require(not source.is_symlink(), 'Linked bundle content')
        assets.update(web_assets(payload, v))
        assets.update(('art/video-intro.webp', 'art/video-winter.webp'))
        if tuple(map(int, v.split('.'))) >= (0, 6, 26):
            assets.add('art/highlights.json')
        assets.update(('community/dashboard.js','community/dashboard.css'))
        assets.update(('system.css', 'community/index.html', 'community/app.js', 'community/styles.css',
                       'community/shelf.js', 'community/themes.js', 'fonts/outfit.woff2', 'fonts/outfit.txt', 'fonts/fraunces.woff2',
                       'fonts/fraunces.txt', 'art/solstice.webp', 'art/solstice-cover.webp',
                       'projects/solstice.athumb', 'projects/ice-rush.athumb', 'projects/end-flight.athumb'))
        for example in ('picture-tools', 'motion-step', 'lens-spin'):
            assets.add(f'art/{example}.webp')
        for demo in ('snowbound', 'pulse', 'stormlight'):
            assets.update((f'art/{demo}.webp', f'art/{demo}-before.webp',
                           f'guide/{demo}.png', f'projects/{demo}.athumb'))
        for look in ('ore-plus', 'paper', 'pop', 'frost', 'end', 'classic', 'ore', 'christmas'):
            assets.add(f'art/ui-{look}.webp')
        for kind in ('model', 'item', 'block', 'text', 'pose', 'character'):
            assets.update((f'art/sample-{kind}.webp', f'projects/sample-{kind}.atw'))
        assets.update(('art/aim-guide.webp', 'art/end-flight.webp', 'art/ice-rush.webp',
                       'guide/aim-compare.png', 'guide/end-build.png', 'guide/ice-rush.png'))
        require('href="editor/"' in (payload / 'index.html').read_text(encoding='utf-8'), 'Missing web launch link')
        # The new tree inherits earlier downloads. Retire both obsolete
        # screenshots here only, keeping the rollback tree unchanged.
        for obsolete in ('art/final-boss.webp', 'guide/final-boss.png'):
            old = site / obsolete
            require(not old.parent.is_symlink() and not old.is_symlink(), 'Linked legacy image')
            old.unlink(missing_ok=True)
        for rel in sorted(assets):
            source = payload/rel
            require(source.is_file() and source.stat().st_size > 0, 'Missing asset ' + rel)
            target = site/rel
            require(not target.is_symlink() and all(not parent.is_symlink()
                    for parent in target.parents if site in parent.parents), 'Linked asset')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(source.read_bytes())
        home = patch_portal(old_home, (src/'home-link.html').read_text(encoding='utf-8'), (src/'home-link.css').read_text(encoding='utf-8'))
        require(file in (site/'index.html').read_text(encoding='utf-8'), 'Wrong version in page')
        (root/'portal/index.html').write_text(home, encoding='utf-8')
        for extra in ['index.html.gz','index.html.br']:
            (root/'portal'/extra).unlink(missing_ok=True)
    (site/'release.json').write_bytes(manifest)
    # Re-publishing a website for an existing version must leave all
    # earlier releases intact, even if a download was linked into this tree.
    installer = downloads/file
    temp = downloads/(file+'.'+uuid.uuid4().hex)
    with exe.open('rb') as stream, temp.open('xb') as dest:
        shutil.copyfileobj(stream, dest, length=256 * 1024)
    with temp.open('rb') as stream:
        require(hash_stream(stream, expected[0]) == expected, 'Installer changed while staging')
    os.replace(temp, installer)
    (downloads/(file+'.sha256')).write_text(asset['sha256']+'  '+file+'\n', encoding='ascii')
    (root/'routes.inc').write_text(routes, encoding='utf-8')
    for f in [site,*site.rglob('*')]:
        require(not f.is_symlink(), 'Unexpected symlink')
        mode = 0o755 if f.is_dir() else 0o644
        if f.stat().st_mode & 0o7777 != mode:
            f.chmod(mode)
    def curl(url):
        return ['curl','-fsS','--max-time','30','--noproxy','*',
                '--resolve','amosgame.com:443:127.0.0.1','https://amosgame.com'+url]
    def probe(url):
        return subprocess.check_output(curl(url))
    def check():
        require(probe('/athumbnail/release.json')==manifest, 'Manifest check failed')
        if counting:
            n = json.loads(probe('/athumbnail/api/users')).get('users')
            require(type(n) is int and n >= 0, 'Invalid user counter')
        with subprocess.Popen(curl('/athumbnail/downloads/'+file), stdout=subprocess.PIPE) as child:
            result = hash_stream(child.stdout, expected[0])
            require(child.wait() == 0 and result == expected, 'Download check failed')
        require(probe('/athumbnail/')==(site/'index.html').read_bytes(), 'Landing page check failed')
        require(probe('/')==(root/'portal/index.html').read_bytes(), 'Portal check failed')
        if not opts.downloads_only:
            require(probe('/athumbnail/editor/')==(site/'editor/index.html').read_bytes(), 'Web editor check failed')
            for name in ('scenes.js','playground.js','art/valley.webp','studio/P001/hero-lit.webp','guide/scene.png',
                         'editor/app.js','editor/app.css','editor/files.json','editor/photos/cabin.webp',
                         'art/aim-guide.webp','art/end-flight.webp','art/ice-rush.webp','guide/end-build.png',
                         'app.js','styles.css','art/wordmark.svg','guide/headwear.png','art/head-horn.webp','art/head-crown.webp','art/head-pumpkin.webp',
                         'guide/inventory.png','guide/hands.png','editor/worker.js',
                         'art/video-intro.webp','art/video-winter.webp',
                         'art/hands-right.webp','art/hands-left.webp','art/hands-slots.webp',
                         'duels/F056.webp','gallery/F056.webp','duels/DO017-new.webp',
                         'realms/void-crossing-end.webp','realms/ember-ridge-nether.webp'):
                require(probe('/athumbnail/'+name)==(site/name).read_bytes(), 'Asset check failed ' + name)
    print('Prior release:',prev.name,'New release:',root.name,flush=True)
    require(current.resolve()==prev, 'A concurrent release replaced current')
    try:
        swap(base, root)
        subprocess.run(['nginx','-t'], check=True)
        subprocess.run(['systemctl','reload','nginx'], check=True)
        time.sleep(1)
        check()
    except BaseException:
        if current.resolve()==root:
            swap(base, prev)
            subprocess.run(['nginx','-t'],check=True)
            subprocess.run(['systemctl','reload','nginx'],check=True)
        raise
    print('VERIFIED',v,asset['sha256'])

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('hub',type=Path)
    ap.add_argument('bundle',type=Path)
    ap.add_argument('manifest', help='Expected SHA-256 of release.json')
    ap.add_argument('--downloads-only',action='store_true')
    ap.add_argument('--user-count', action='store_true', help='Enable the separately installed local user counter')
    args=ap.parse_args()
    os.umask(0o022)
    publish(args)
