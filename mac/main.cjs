'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, net, nativeImage, safeStorage, session, shell } = require('electron');
const fs = require('node:fs/promises');
const { createReadStream, constants } = require('node:fs');
const { Readable } = require('node:stream');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const javaHost = require('./desktop-java.cjs');
const documents = require('./documents.cjs');

const origin = 'https://editor.athumbnail.invalid';
const home = origin + '/editor/index.html';
const title = 'AThumbNail';
const MiB = 1024 * 1024;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.nbt': 'application/octet-stream', '.litematic': 'application/octet-stream'
};

let window, editorReady = false, lastFolder, update, quitting = false;
const projects = new Map();
let projectLibrary, onlineMaps;
const appIcons = new Set('glacier apricot christmas jade cobalt ink porcelain doom graduation allcaps grass ender'.split(' '));
const editorURL = url => url === home || url?.startsWith(home + '#');
const post = message => {
  if (window && !window.isDestroyed() && editorURL(window.webContents.getURL())) {
    window.webContents.send('athumbnail:message', message);
  }
};

function deliver() {
  if (!editorReady) return;
  for (const [id, project] of projects) {
    if (project.sent) continue;
    project.sent = true;
    post('project:open:' + id);
  }
}

function queueFile(file) {
  if (!path.isAbsolute(file) || path.extname(file).toLowerCase() !== '.athumb' || projects.size >= 8) return;
  projects.set(randomUUID().replaceAll('-', ''), { file, sent: false, opened: false });
  if (window && !window.isDestroyed()) window.focus();
  else if (app.isReady()) createWindow();
  deliver();
}

function response(body, status, type, length) {
  const headers = {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin'
  };
  if (type) headers['Content-Type'] = type;
  if (length !== undefined) headers['Content-Length'] = String(length);
  return new Response(body, { status, headers });
}

async function readProject(id) {
  const project = projects.get(id);
  if (!project || project.opened) return response(null, 404);
  project.opened = true;
  try {
    const { status, length, body } = await javaHost.request('project', [project.file], 145 * MiB);
    if (status !== 404) return response(body, status, status === 200 ? 'application/octet-stream' : undefined, length);
  } catch { /* Preserve the original reader if the Java runtime cannot respond. */ }
  let file;
  try {
    const info = await fs.stat(project.file);
    if (!info.isFile()) return response(null, 404);
    file = await fs.open(project.file, constants.O_RDONLY | constants.O_NONBLOCK);
    const actual = await file.stat();
    if (!actual.isFile()) return response(null, 404);
    if (actual.size > 145 * MiB) return response(null, 413);
    const stream = file.createReadStream();
    file = undefined;
    return response(Readable.toWeb(stream), 200, 'application/octet-stream', actual.size);
  } finally {
    if (file) await file.close();
  }
}

async function hoplite() {
  const root = path.join(app.getPath('home'), 'Library/Application Support/minecraft/downloads');
  try {
    const { status, length, body } = await javaHost.request('hoplite', [root], 48 * MiB);
    if (status === 200) return response(body, status, 'application/zip', length);
  } catch { /* Use the original scanner if the Java runtime cannot respond. */ }
  if (!(await fs.lstat(root)).isDirectory()) return response(null, 404);
  const candidates = [];
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  for (const dir of await fs.readdir(root, { withFileTypes: true })) {
    if (!dir.isDirectory() || !uuid.test(dir.name)) continue;
    const folder = path.join(root, dir.name);
    try {
      for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
        if (!entry.isFile() || !/^[0-9a-f]{40}$/i.test(entry.name)) continue;
        const name = path.join(folder, entry.name);
        const info = await fs.lstat(name).catch(() => null);
        if (info?.isFile() && info.size > 0 && info.size <= 48 * MiB) candidates.push({ name, time: info.mtimeMs });
        if (candidates.length >= 1200) break;
      }
    } catch { /* Ignore unavailable cache folders. */ }
    if (candidates.length >= 1200) break;
  }
  candidates.sort((a, b) => b.time - a.time);
  for (const { name } of candidates.slice(0, 220)) {
    try {
      const { stdout } = await exec('/usr/bin/unzip', ['-Z1', name], { timeout: 3500, maxBuffer: 2 * MiB });
      const entries = new Set(stdout.split(/\r?\n/));
      const item = 'assets/civilization/models/item/';
      if (!entries.has('pack.mcmeta') || !entries.has(item + 'glider/hoplite/normal.json') ||
          !(entries.has(item + 'tools/midas_sword/normal.json') || entries.has(item + 'tools/poseidon_trident/normal/default.json'))) continue;
      const handle = await fs.open(name, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.size > 48 * MiB) continue;
        const bytes = await handle.readFile();
        if (bytes.length === info.size) return response(bytes, 200, 'application/zip', bytes.length);
      } finally {
        await handle.close();
      }
    } catch { /* Ignore malformed or expired resource packs. */ }
  }
  return response(null, 404);
}

async function updateFile([, id, version, size]) {
  const length = Number(size);
  if (update || length < 1 || length > 512 * MiB) return response(null, 404);
  const controller = new AbortController();
  update = { id, controller };
  const deadline = setTimeout(() => controller.abort(), 240000);
  try {
    const file = title + '-' + version + '-mac-universal.zip';
    const url = 'https://github.com/Goatamos-oss/AThumbNail/releases/download/v' + version + '/' + file;
    const remote = await net.fetch(url, { bypassCustomProtocolHandlers: true, signal: controller.signal, credentials: 'omit' });
    const end = new URL(remote.url);
    if (!remote.ok || !remote.body || end.protocol !== 'https:' ||
        !['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'].includes(end.hostname) ||
        Number(remote.headers.get('content-length')) > length) return response(null, 502);
    const parts = [];
    let total = 0;
    for await (const chunk of remote.body) {
      total += chunk.length;
      if (total > length) return response(null, 502);
      parts.push(chunk);
      post('update:bytes:' + id + ':' + total);
    }
    if (total !== length) return response(null, 502);
    return response(new Blob(parts), 200, 'application/octet-stream', length);
  } finally {
    controller.abort();
    clearTimeout(deadline);
    update = undefined;
  }
}

async function serve(request) {
  const url = new URL(request.url);
  if (url.origin !== origin) return net.fetch(request, { bypassCustomProtocolHandlers: true });
  const shelf = /^\/local\/community\/shelf\/(featured|popular|latest|projects)\/([1-9]\d{0,3})$/.exec(url.pathname);
  if ((shelf || url.pathname === '/local/community/metrics' || url.pathname === '/local/community/highlights') && !url.search && request.method === 'GET' && request.headers.get('X-AThumbNail-Local') === 'creator-shelf') {
    if (!window || !editorURL(window.webContents.getURL())) return response(null, 404);
    try {
      const resource = url.pathname === '/local/community/highlights' ? 'art/highlights.json' : shelf ? 'api/community/posts?size=16&feed=' + shelf[1] + '&page=' + shelf[2] : 'api/users';
      const data = await net.fetch('https://amosgame.com/athumbnail/' + resource,
        {credentials:'omit', redirect:'error', cache:'no-store', bypassCustomProtocolHandlers:true, signal:AbortSignal.timeout(8000)});
      if (!data.ok || !data.headers.get('content-type')?.startsWith('application/json')
          || +data.headers.get('content-length') > 524288) return response(null, 502);
      const chunks = [];
      let total = 0;
      for await (const b of data.body) {
        if ((total += b.length) > 524288) return response(null, 502);
        chunks.push(Buffer.from(b));
      }
      return response(Buffer.concat(chunks), 200, 'application/json; charset=utf-8');
    } catch { return response(null, 502); }
  }
  if (url.pathname === '/local/community/desktop/read' && !url.search) {
    if (!window || !editorURL(window.webContents.getURL()) || request.method !== 'POST'
        || request.headers.get('X-AThumbNail-Local') !== 'desktop-community') return response(null, 404);
    return require('./community-login.cjs').relay(request, origin, response);
  }
  if (url.pathname.startsWith('/local/maps/') && !url.search) {
    if (!window || !editorURL(window.webContents.getURL()) || request.headers.get('X-AThumbNail-Local') !== 'maps') return response(null, 404);
    return onlineMaps(request, url.pathname.slice('/local/maps/'.length));
  }
  if (url.pathname.startsWith('/local/library/') && !url.search) {
    if (!window || !editorURL(window.webContents.getURL()) || request.headers.get('X-AThumbNail-Local') !== 'library') return response(null, 404);
    try {
      const route = url.pathname.slice('/local/library/'.length);
      return route.startsWith('document/') ? await documents.route(request, route.slice(9), window, dialog, response) : await projectLibrary(request, route, window);
    }
    catch { return response(null, 404); }
  }
  if (request.method !== 'GET') return response(null, 405);
  const local = request.headers.get('X-AThumbNail-Local');
  try {
    if (url.pathname.startsWith('/local/') && !url.search) {
      if (!window || !editorURL(window.webContents.getURL())) return response(null, 404);
      const project = /^\/local\/project\/([0-9a-f]{32})$/.exec(url.pathname);
      if (local === 'project' && project) {
        const file = projects.get(project[1])?.file;
        const result = await readProject(project[1]);
        return file ? await documents.attach(file, result) : result;
      }
      if (local === 'models' && url.pathname === '/local/hoplite-pack') return await hoplite();
      const file = /^\/local\/update\/([0-9a-f]{32})\/((?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2})\/([1-9]\d{0,8})$/.exec(url.pathname);
      if (local === 'update' && file) return await updateFile(file);
    }
    const resource = url.pathname === '/favicon.ico' ? '/editor/icon.svg' : decodeURIComponent(url.pathname);
    if (!/^\/editor\/(?:(?:assets|buildings|vendor)\/)?[a-zA-Z0-9._-]+$/.test(resource)) return response(null, 404);
    const type = mime[path.extname(resource)];
    if (!type) return response(null, 404);
    const filename = path.join(__dirname, resource);
    const info = await fs.stat(filename);
    if (info.isFile()) return response(Readable.toWeb(createReadStream(filename)), 200, type, info.size);
  } catch { /* Surface unavailable resources as a failed request. */ }
  return response(null, 404);
}

function shortcut() {
  return path.join(app.getPath('desktop'), 'AThumbNail.app');
}
function bundle() {
  return path.resolve(process.execPath, '../../..');
}
async function shortcutTarget() {
  try {
    return await fs.readlink(shortcut());
  } catch (error) {
    if (['ENOENT', 'EINVAL'].includes(error.code)) return null;
    throw error;
  }
}

async function shortcutState(action) {
  try {
    const { status } = await javaHost.request('shortcut', [shortcut(), bundle(), action || 'state'], 0);
    if (status === 200 || status === 204) {
      post('desktop:state:' + (status === 200 ? 'ready' : 'off'));
      return;
    }
  } catch { /* Keep desktop controls available if the Java runtime cannot respond. */ }
  let state = 'off';
  try {
    const existing = await shortcutTarget();
    if (action === 'repair' && existing !== bundle()) await fs.symlink(bundle(), shortcut(), 'dir');
    if (action === 'remove' && existing === bundle()) await fs.unlink(shortcut());
    state = await shortcutTarget() === bundle() ? 'ready' : 'off';
  } catch {
    state = 'partial';
  }
  post('desktop:state:' + state);
}

function openLink(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' && url.origin !== origin && !url.username && !url.password) {
      void shell.openExternal(url.href).catch(() => {});
    }
  } catch { /* Ignore invalid external links. */ }
}

async function closeWindow(event, current) {
  if (current.allowClose) return;
  event.preventDefault();
  if (current.flushing) return;
  current.flushing = true;
  let timer;
  try {
    await Promise.race([
      current.webContents.executeJavaScript('Promise.resolve(window.CoverStudio?.app?.flushDraft?.()).then(() => true)'),
      new Promise((_, reject) => { timer = setTimeout(reject, 5000); })
    ]);
  } catch {
    const result = await dialog.showMessageBox(current, {
      type: 'warning', title, message: '无法确认草稿已保存。仍然退出吗？',
      buttons: ['返回编辑', '退出'], defaultId: 0, cancelId: 0
    });
    if (result.response !== 1) {
      current.flushing = false;
      quitting = false;
      return;
    }
  } finally {
    clearTimeout(timer);
  }
  current.allowClose = true;
  current.close();
  if (quitting) app.quit();
}

function createWindow() {
  if (window) return;
  const current = new BrowserWindow({
    width: 1400, height: 900, minWidth: 720, minHeight: 520,
    title, backgroundColor: '#101114', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window = current;
  current.on('close', event => { void closeWindow(event, current); });
  current.on('closed', () => {
    update?.controller.abort();
    for (const [id, project] of projects) if (project.sent) projects.delete(id);
    window = undefined;
    editorReady = false;
  });
  current.once('ready-to-show', () => current.show());
  current.webContents.setWindowOpenHandler(({ url }) => {
    openLink(url);
    return { action: 'deny' };
  });
  current.webContents.on('will-navigate', (event, url) => {
    if (editorURL(url)) return;
    event.preventDefault();
    openLink(url);
  });
  current.webContents.on('will-attach-webview', event => event.preventDefault());
  const first = projects.entries().next().value;
  if (first) first[1].sent = true;
  current.loadURL(home + (first ? '#open-' + first[0] : '')).catch(error => {
    dialog.showErrorBox(title, '编辑器未能启动。\n' + error.message);
    current.allowClose = true;
    current.close();
  });
}

function setMenus(en) {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' },
      { label: en ? 'File' : '文件', submenu: [{
        label: en ? 'Open Project…' : '打开工程…', accelerator: 'Cmd+O', click: async () => {
          const options = { properties: ['openFile'], filters: [{ name: 'AThumbNail 工程', extensions: ['athumb'] }] };
          const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
          if (!result.canceled) result.filePaths.forEach(queueFile);
        }
      }, { role: 'close', label: en ? 'Close Window' : '关闭窗口' }] },
      { role: 'editMenu', label: en ? 'Edit' : '编辑' },
      { label: en ? 'View' : '显示', submenu: [{ role: 'togglefullscreen', label: en ? 'Toggle Full Screen' : '切换全屏', accelerator: 'Ctrl+Cmd+F' }] },
      { role: 'windowMenu', label: en ? 'Window' : '窗口' }
    ]));
}

ipcMain.on('athumbnail:message', (event, message) => {
  if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame ||
      !editorURL(event.senderFrame.url) || typeof message !== 'string') return;
  if (/^desktop:language:(en|zh-CN)$/.test(message)) {
    setMenus(message.endsWith(':en'));
    return;
  }
  if (message.startsWith('desktop:icon:')) {
    const id = message.slice('desktop:icon:'.length);
    if (id === 'default' || appIcons.has(id)) {
      const icon = nativeImage.createFromPath(id === 'default'
        ? path.join(process.resourcesPath, 'AThumbNail.icns')
        : path.join(__dirname, 'editor', 'assets', 'icon-' + id + '.png'));
      if (!icon.isEmpty()) app.dock?.setIcon(icon);
    }
    return;
  }
  if (message === 'desktop:ready') {
    editorReady = true;
    void shortcutState();
    deliver();
  } else if (message === 'desktop:repair') {
    void shortcutState('repair');
  } else if (message === 'desktop:remove') {
    void shortcutState('remove');
  } else if (message === 'desktop:defaults') {
    void dialog.showMessageBox(window, {
      title: '设置 .athumb 打开方式', message: '在 Finder 中选择一个 .athumb 工程，按 ⌘I 打开「显示简介」。',
      detail: '在「打开方式」中选择 AThumbNail，然后点「全部更改」。'
    });
  } else if (/^project:done:[0-9a-f]{32}$/.test(message)) {
    projects.delete(message.slice('project:done:'.length));
  } else if (update && message === 'update:cancel:' + update.id) {
    update.controller.abort();
  }
});

app.on('open-file', (event, file) => {
  event.preventDefault();
  queueFile(file);
});
app.on('before-quit', event => {
  if (!window || window.allowClose) return;
  event.preventDefault();
  quitting = true;
  window.close();
});
app.on('activate', () => { if (app.isReady()) createWindow(); });

if (!app.requestSingleInstanceLock()) {
  app.exit();
} else {
  app.on('second-instance', (_event, args) => {
    args.forEach(queueFile);
    if (app.isReady()) createWindow();
    window?.focus();
  });
  process.argv.slice(1).forEach(queueFile);
  app.whenReady().then(() => {
    lastFolder = app.getPath('pictures');
    projectLibrary = require('./library-mac.cjs').createLibrary(app, dialog, response);
    onlineMaps = require('./online-maps.cjs').createMaps(net.fetch, response, require('./map-key.cjs').mapKeyStore(app, safeStorage));
    const profile = session.defaultSession;
    profile.protocol.handle('https', serve);
    profile.setPermissionRequestHandler((contents, permission, callback) => {
      callback(editorURL(contents?.getURL()) && ['clipboard-sanitized-write', 'fileSystem'].includes(permission));
    });
    profile.setPermissionCheckHandler((contents, permission) =>
      editorURL(contents?.getURL()) && ['clipboard-sanitized-write', 'fileSystem'].includes(permission));
    profile.on('will-download', (event, item, contents) => {
      const filename = path.basename(item.getFilename());
      const ext = path.extname(filename).toLowerCase().slice(1);
      if (!editorURL(contents?.getURL()) || !item.getURL().startsWith('blob:' + origin + '/') ||
          !/^(athumb|cccover|jpg|jpeg|png|webp|zip|mcpack|psd|wav|ogg|gif|webm|mp3|json|csv|litematic|nbt)$/.test(ext)) {
        event.preventDefault();
        return;
      }
      item.setSaveDialogOptions({
        title: ext === 'athumb' ? '保存封面工程' : '保存到电脑',
        defaultPath: path.join(lastFolder, filename), filters: [{ name: ext.toUpperCase(), extensions: [ext] }]
      });
      item.once('done', (_event, state) => {
        if (state === 'completed') lastFolder = path.dirname(item.getSavePath());
        if (state === 'interrupted') dialog.showErrorBox(title, '保存中断，请检查目标文件夹和可用空间后重试。');
      });
    });
    setMenus(false);
    createWindow();
  }).catch(error => {
    dialog.showErrorBox(title, error.message);
    app.exit(1);
  });
}
