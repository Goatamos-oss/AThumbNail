'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const listeners = new Set();
ipcRenderer.on('athumbnail:message', (_event, data) => {
  for (const listener of listeners) listener({ data });
});
contextBridge.exposeInMainWorld('athProjectLibrary', 1);
contextBridge.exposeInMainWorld('athDocuments', 1);
contextBridge.exposeInMainWorld('aThumbDesktop', {
  platform: 'macOS',
  arch: process.arch,
  postMessage(message) {
    if (typeof message === 'string' && message.length <= 100) ipcRenderer.send('athumbnail:message', message);
  },
  addEventListener(type, listener) {
    if (type === 'message' && typeof listener === 'function') listeners.add(listener);
  },
  removeEventListener(type, listener) {
    if (type === 'message') listeners.delete(listener);
  }
});
