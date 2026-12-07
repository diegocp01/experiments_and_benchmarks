import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml'
};
let port = Number(process.env.PORT || 4177);
const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
    if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Scene': 'ember-park'
    });
    if (req.method === 'HEAD') res.end();
    else
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});
const localUrl = () => 'http://localhost:' + port;
server.on('listening', () => console.log('Ember Park is ready at ' + localUrl()));
server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  const probe = http.get({ hostname: '127.0.0.1', port, path: '/', method: 'HEAD', timeout: 900 }, (res) => {
    res.resume();
    if (res.headers['x-scene'] === 'ember-park') {
      console.log('Ember Park is running at ' + localUrl());
      return;
    }
    retry();
  });
  function retry() {
    if (process.env.PORT) {
      console.error('The specified port is in use.');
      process.exitCode = 1;
      return;
    }
    server.listen(++port, '127.0.0.1');
  }
  probe.on('error', retry);
  probe.on('timeout', () => probe.destroy());
});
server.listen(port, '127.0.0.1');
