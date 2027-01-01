#!/usr/bin/python3 -IB
"""AThumbNail for GTK. Only installed resources may run in the embedded view."""
import os
import threading
import time
from pathlib import Path, PurePosixPath
import re
import sqlite3
import sys
from urllib.parse import urlsplit, unquote

import gi

gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
gi.require_version('Soup', '3.0')
from gi.repository import Gio, GLib, Gtk, Soup, WebKit2 as WebKit

APP = Path('/usr/share/athumbnail')
sys.path.insert(0, str(APP))
from documents import Documents, MAX_FILE, Problem, file_data, require

ORIGIN = 'athumbnail://editor'
ENTRY = ORIGIN + '/index.html'
TYPES = {'.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
         '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png',
         '.json': 'application/json', '.litematic': 'application/octet-stream',
         '.nbt': 'application/octet-stream'}


def respond(req, data=b'', status=200, mime='text/plain', token=None):
    if isinstance(data, str):
        data = data.encode()
    reader = Gio.MemoryInputStream.new_from_bytes(GLib.Bytes.new(data))
    response = WebKit.URISchemeResponse.new(reader, len(data))
    response.set_status(status, None)
    headers = Soup.MessageHeaders.new(Soup.MessageHeadersType.RESPONSE)
    headers.append('Content-Type', mime)
    headers.append('Cache-Control', 'no-store')
    headers.append('X-Content-Type-Options', 'nosniff')
    if token:
        headers.append('X-Project-File', token)
    response.set_http_headers(headers)
    response.set_content_type(mime)
    req.finish_with_response(response)


def read_body(req):
    stream = req.get_http_body()
    require(stream is not None)
    data = bytearray()
    while True:
        chunk = stream.read_bytes(1024 * 1024).get_data()
        if not chunk:
            break
        require(len(data) + len(chunk) <= MAX_FILE, 413)
        data.extend(chunk)
    return bytes(data)


def send_activity(identity, forget):
    # Fixed HTTPS destination and a short-lived random session. No redirects.
    import http.client
    headers = {'X-Ath-Session': identity}
    if forget:
        headers['X-Ath-Forget'] = '1'
    connection = http.client.HTTPSConnection('amosgame.com', timeout=4.5)
    try:
        connection.request('POST', '/athumbnail/api/desktop-active', b'', headers)
        connection.getresponse().close()
    except (OSError, http.client.HTTPException):
        pass  # Offline editing is always available.
    finally:
        connection.close()


class Studio(Gtk.Application):
    def __init__(self):
        super().__init__(application_id='com.amosgame.AThumbNail', flags=Gio.ApplicationFlags.HANDLES_OPEN)
        self.window = self.view = None
        self.ready = self.picking = False
        self.activity_task = None
        self.next_activity = 0
        self.waiting = []
        self.english = not GLib.get_language_names()[0].startswith('zh')
        self.home = Path(GLib.get_user_data_dir()) / 'athumbnail'
        self.cache = Path(GLib.get_user_cache_dir()) / 'athumbnail'
        self.docs = Documents(self.home)

    def label(self, zh, en):
        return en if self.english else zh

    def do_activate(self):
        if self.window is not None:
            self.window.present()
            return
        self.window = Gtk.ApplicationWindow(application=self, title='AThumbNail')
        self.window.set_default_size(1360, 850)
        self.window.set_icon_name('athumbnail')
        self.window.connect('destroy', self.on_close)
        data = WebKit.WebsiteDataManager(base_data_directory=str(self.home / 'webkit'),
                                         base_cache_directory=str(self.cache / 'webkit'))
        context = WebKit.WebContext.new_with_website_data_manager(data)
        context.set_sandbox_enabled(True)
        context.register_uri_scheme('athumbnail', self.on_request)
        security = context.get_security_manager()
        security.register_uri_scheme_as_secure('athumbnail')
        security.register_uri_scheme_as_display_isolated('athumbnail')
        security.register_uri_scheme_as_cors_enabled('athumbnail')
        self.view = WebKit.WebView.new_with_context(context)
        self.view.get_settings().set_enable_webgl(True)
        self.view.connect('decide-policy', self.on_policy)
        self.view.connect('web-process-terminated', self.on_terminated)
        self.view.connect('notify::title', self.on_title)
        manager = self.view.get_user_content_manager()
        manager.connect('script-message-received::desktop', self.on_message)
        manager.register_script_message_handler('desktop')
        self.window.add(self.view)
        self.window.show_all()
        token = self.waiting.pop(0) if self.waiting else None
        self.view.load_uri(ENTRY + ('#open-' + token if token else ''))

    def on_close(self, *_):
        self.ready = False
        self.window = self.view = None

    def on_title(self, view, *_):
        self.window.set_title(view.get_title() or 'AThumbNail')

    def notice(self, text):
        dialog = Gtk.MessageDialog(transient_for=self.window, modal=True,
                                   message_type=Gtk.MessageType.WARNING, buttons=Gtk.ButtonsType.CLOSE, text=text)
        dialog.run()
        dialog.destroy()

    def on_terminated(self, *_):
        self.ready = False
        self.notice(self.label('编辑器进程意外结束。请重新启动并检查本机恢复副本。',
                               'The editor closed unexpectedly. Restart and check local recovery.'))
        self.window.close()

    def do_open(self, files, number, hint):
        failed = False
        for item in files[:8]:
            try:
                path = item.get_path()
                require(path and len(self.waiting) < 8)
                self.waiting.append(self.docs.remember(path))
            except (Problem, OSError, ValueError):
                failed = True
        self.do_activate()
        self.dispatch()
        if failed:
            self.notice(self.label('无法打开文件。请选择本机可读的 .athumb 工程。',
                                   'Choose a readable .athumb file on this device.'))

    def dispatch(self):
        while self.ready and self.waiting:
            token = self.waiting.pop(0)
            # The only interpolated value is a host-generated, validated ID.
            require(re.fullmatch('[0-9a-f]{32}', token))
            self.view.evaluate_javascript('window.CoverStudio.app.desktop.enqueue("' + token + '");void 0',
                                          -1, None, None, None, None)

    def on_message(self, manager, result):
        if not self.view or self.view.get_uri().split('#')[0] != ENTRY:
            return
        value = result.get_js_value().to_string()
        if value == 'ready':
            self.ready = True
            self.dispatch()
        elif self.ready and re.fullmatch(r'activity:(use|clear):[a-f0-9]{32}', value):
            _, action, identity = value.split(':')
            forget = action == 'clear'
            if not forget and time.monotonic() < self.next_activity:
                return
            self.next_activity = 0 if forget else time.monotonic() + 60
            previous = self.activity_task

            def update():
                if previous:
                    previous.join()
                send_activity(identity, forget)

            self.activity_task = threading.Thread(target=update, daemon=True)
            self.activity_task.start()
        elif value in ('en', 'zh-CN'):
            self.english = value == 'en'
        elif re.fullmatch(r'icon:[a-z]{2,12}', value):
            icon = APP / 'editor/assets' / ('icon-' + value[5:] + '.png')
            if icon.is_file():
                self.window.set_icon_from_file(str(icon))
            elif value == 'icon:default':
                self.window.set_icon_name('athumbnail')

    def on_policy(self, view, decision, kind):
        if kind == WebKit.PolicyDecisionType.RESPONSE:
            return False
        action = decision.get_navigation_action()
        uri = action.get_request().get_uri()
        if kind == WebKit.PolicyDecisionType.NAVIGATION_ACTION and uri.split('#')[0] == ENTRY:
            decision.use()
        else:
            decision.ignore()
            if uri.startswith('https://') and action.is_user_gesture():
                try:
                    Gio.AppInfo.launch_default_for_uri(uri, None)
                except GLib.Error:
                    self.notice(self.label('请检查默认浏览器设置。', 'Check the default browser settings.'))
        return True

    def pick(self, mode, suggested=''):
        require(not self.picking, 409)
        self.picking = True
        try:
            action = {'open': Gtk.FileChooserAction.OPEN, 'folder': Gtk.FileChooserAction.SELECT_FOLDER,
                      'save': Gtk.FileChooserAction.SAVE, 'export': Gtk.FileChooserAction.SAVE}[mode]
            title, accept = {
                'open': (self.label('打开工程', 'Open project'), self.label('打开', 'Open')),
                'folder': (self.label('选择项目库目录', 'Projects folder'), self.label('选择', 'Choose')),
                'save': (self.label('工程另存为', 'Save project as'), self.label('保存', 'Save')),
                'export': (self.label('导出文件', 'Export file'), self.label('保存', 'Save')),
            }[mode]
            dialog = Gtk.FileChooserNative.new(title, self.window, action, accept, self.label('取消', 'Cancel'))
            dialog.set_local_only(True)
            if mode == 'open':
                formats = Gtk.FileFilter()
                formats.set_name('AThumbNail')
                for ext in ('athumb', 'cccover', 'json'):
                    formats.add_pattern('*.' + ext)
                dialog.add_filter(formats)
            if mode in ('save', 'export'):
                dialog.set_do_overwrite_confirmation(True)
                dialog.set_current_name(Path(suggested).name)
            result = dialog.run()
            name = dialog.get_filename() if result == Gtk.ResponseType.ACCEPT else None
            dialog.destroy()
            if not name:
                return None
            path = Path(name)
            if mode == 'save' and path.suffix.lower() != '.athumb':
                path = path.with_name(path.name + '.athumb')
                require(not path.exists(), 409)
            return path
        finally:
            self.picking = False

    def local(self, req, op):
        require(self.view and self.view.get_uri().split('#')[0] == ENTRY, 403)
        headers = req.get_http_headers()
        require(headers and headers.get_one('X-AThumbNail-Local') == 'library', 403)
        method = req.get_http_method()
        if (method, op) == ('GET', 'status'):
            return respond(req, str(self.docs.folder(True) or ''))
        if (method, op) == ('POST', 'choose'):
            path = self.pick('folder')
            return respond(req, self.docs.choose(path)) if path else respond(req, status=204)
        if (method, op) == ('GET', 'list'):
            return respond(req, self.docs.list())
        if op.startswith('item/') and method in ('GET', 'POST'):
            data = read_body(req) if method == 'POST' else None
            return respond(req, self.docs.item(op[5:], data), mime='application/json')
        if (method, op) == ('POST', 'document/open'):
            path = self.pick('open')
            if not path:
                return respond(req, status=204)
            if path.suffix.lower() in ('.cccover', '.json'):
                return respond(req, file_data(path)[0], mime='application/json')
            data, ticket = self.docs.read(self.docs.remember(path))
            return respond(req, data, mime='application/json', token=ticket)
        if method == 'GET' and op.startswith('document/read/'):
            data, ticket = self.docs.read(op.removeprefix('document/read/'))
            return respond(req, data, mime='application/json', token=ticket)
        if method == 'POST' and op.startswith('document/save/'):
            token = op.removeprefix('document/save/')
            return respond(req, self.docs.write(token, read_body(req), headers.get_one('X-Project-Revision')))
        if method == 'POST' and op in ('document/save-as', 'export'):
            suggested = unquote(headers.get_one('X-Project-Name') or '')
            require(0 < len(suggested) <= 180 and not re.search(r'[/\\\x00-\x1f]', suggested))
            payload = read_body(req)
            if op == 'export':
                require(Path(suggested).suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp', '.zip', '.nbt',
                                                         '.litematic', '.json', '.athumb', '.mcpack', '.psd',
                                                         '.wav', '.ogg', '.gif', '.webm', '.mp3'))
                path = self.pick('export', suggested)
                if not path:
                    return respond(req, status=204)
                require(path.suffix.lower() == Path(suggested).suffix.lower())
                from documents import save, revision
                save(path, payload, revision(path), export=True)
                return respond(req)
            require(suggested.lower().endswith('.athumb'))
            path = self.pick('save', suggested)
            return respond(req, self.docs.write_as(path, payload)) if path else respond(req, status=204)
        raise Problem(404)

    def creator_shelf(self, req, feed, page):
        # Keep the GTK event loop free while the public gallery loads.
        def fetch():
            from http.client import HTTPSConnection
            conn = HTTPSConnection('amosgame.com', timeout=8)
            data, status = b'', 502
            try:
                resource = 'community/posts?size=16&feed=' + feed + '&page=' + page if feed else 'users'
                conn.request('GET', '/athumbnail/art/highlights.json' if feed == 'highlights' else '/athumbnail/api/' + resource)
                res = conn.getresponse()
                if res.status == 200 and res.getheader('Content-Type', '').startswith('application/json'):
                    body = res.read(524289)
                    if len(body) <= 524288:
                        data, status = body, 200
            except Exception:
                pass
            finally:
                conn.close()
            GLib.idle_add(respond, req, data, status, 'application/json')
        threading.Thread(target=fetch, daemon=True).start()

    def on_request(self, req, *_):
        try:
            uri = urlsplit(req.get_uri())
            require(uri.scheme == 'athumbnail' and uri.netloc == 'editor' and req.get_web_view() == self.view, 403)
            shelf = re.fullmatch(r'/local/community/shelf/(featured|popular|latest|projects)/([1-9]\d{0,3})', uri.path)
            if (shelf or uri.path in ('/local/community/metrics', '/local/community/highlights')) and not uri.query and req.get_http_method() == 'GET':
                require(req.get_http_headers().get_one('X-AThumbNail-Local') == 'creator-shelf', 403)
                return self.creator_shelf(req, *(shelf.groups() if shelf else ('highlights' if uri.path.endswith('/highlights') else None, None)))
            if uri.path.startswith('/local/library/'):
                return self.local(req, uri.path.removeprefix('/local/library/'))
            require(req.get_http_method() == 'GET', 405)
            require(re.fullmatch(r'/(?:assets/|buildings/|vendor/)?[a-zA-Z0-9_.-]+', uri.path), 404)
            name = PurePosixPath(uri.path)
            require(name.suffix in TYPES, 404)
            path = APP / 'editor' / str(name.relative_to('/'))
            require(path.is_file() and path.resolve().is_relative_to(APP / 'editor'), 404)
            return respond(req, path.read_bytes(), mime=TYPES[name.suffix])
        except Problem as exc:
            respond(req, status=exc.status)
        except (OSError, ValueError, sqlite3.Error, GLib.Error):
            respond(req, status=500)


if __name__ == '__main__':
    GLib.set_prgname('athumbnail')
    GLib.set_application_name('AThumbNail')
    os.umask(0o077)
    sys.exit(Studio().run(sys.argv))
