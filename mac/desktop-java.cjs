'use strict';

const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { Readable } = require('node:stream');
const path = require('node:path');

const java = path.join(process.resourcesPath, 'java', process.arch, 'bin', 'java');
const jar = path.join(process.resourcesPath, 'java', 'desktop-support.jar');
const options = { ...process.env };
for (const key of ['JAVA_TOOL_OPTIONS', 'JDK_JAVA_OPTIONS', '_JAVA_OPTIONS', 'CLASSPATH']) {
  delete options[key];
}

async function request(operation, args, maxBytes) {
  const child = spawn(java, ['-Xmx96m', '-jar', jar, operation, ...args], {
    env: options, stdio: ['ignore', 'pipe', 'ignore']
  });
  let processError, ending;
  // Resolve on close so transfer can check the process status after stdout ends.
  const closed = new Promise(resolve => {
    child.on('error', error => { processError = error; });
    child.once('close', code => { ending = code; resolve(); });
  });
  const timer = setTimeout(() => child.kill('SIGKILL'), operation === 'hoplite' ? 90000 : 12000);
  const chunks = child.stdout.iterator({ destroyOnReturn: false });
  let pending = Buffer.alloc(0);
  try {
    await once(child, 'spawn');
    while (pending.length < 8) {
      const result = await chunks.next();
      if (result.done) throw processError || new Error('Desktop helper returned no result');
      pending = Buffer.concat([pending, result.value]);
    }
    const status = pending.readUInt32BE(0), length = pending.readUInt32BE(4);
    pending = pending.subarray(8);
    clearTimeout(timer);
    if (![200, 204, 404, 409, 413].includes(status) || length > maxBytes ||
        (status !== 200 && length !== 0) || pending.length > length) {
      throw new Error('Invalid desktop helper response');
    }
    if (length === 0) {
      await closed;
      if (ending !== 0) throw processError || new Error('Desktop helper failed');
      return { status, length, body: status === 200 && maxBytes ? new Uint8Array() : null };
    }

    async function* stream() {
      let count = pending.length;
      try {
        if (count) yield pending;
        for (;;) {
          const { value, done } = await chunks.next();
          if (done) break;
          count += value.length;
          if (count > length) throw new Error('Desktop helper response was too long');
          yield value;
        }
        await closed;
        if (ending !== 0 || count !== length) {
          throw processError || new Error('Desktop helper transfer was interrupted');
        }
      } finally {
        if (ending === undefined) child.kill('SIGKILL');
      }
    }

    return { status, length, body: Readable.toWeb(Readable.from(stream(), { objectMode: false })) };
  } catch (error) {
    clearTimeout(timer);
    child.kill('SIGKILL');
    child.stdout.destroy();
    throw error;
  }
}

module.exports = { request };
