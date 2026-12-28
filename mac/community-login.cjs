'use strict';

const https = require('node:https');
const { Readable } = require('node:stream');

// Only the official desktop API receives the editor's actual origin.
// No cookies or redirect targets are accepted by this local relay.
async function relay(request, origin, response) {
  try {
    const chunks = [];
    let length = 0;
    for await (const chunk of request.body || []) {
      length += chunk.byteLength;
      if (length > 16384) return response(null, 413);
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks, length);
    return await new Promise((resolve, reject) => {
      const remote = https.request('https://amosgame.com/athumbnail/api/community/desktop/read', {
        method: 'POST',
        signal: request.signal,
        headers: { Origin: origin, 'Content-Type': 'text/plain', 'Content-Length': length, Accept: 'application/json' }
      }, incoming => {
        const code = incoming.statusCode;
        if (code < 200 || code >= 600 || code >= 300 && code < 400) {
          incoming.resume();
          resolve(response(null, 502));
          return;
        }
        const data = [204, 205, 304].includes(code) ? null : Readable.toWeb(incoming);
        if (data === null) incoming.resume();
        resolve(response(data, code, 'application/json; charset=utf-8'));
      });
      remote.once('error', reject);
      remote.setTimeout(4500, () => remote.destroy(new Error('Desktop community timeout')));
      remote.end(body);
    });
  } catch {
    return response(null, 502);
  }
}
module.exports = { relay };
