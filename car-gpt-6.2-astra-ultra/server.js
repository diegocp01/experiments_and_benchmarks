import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.jpg':'image/jpeg', '.png':'image/png', '.woff2':'font/woff2'};
let port = Number(process.env.PORT || 4174);
const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  try {
    const url = new URL(req.url, 'http://localhost');
    const name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type': (types[path.extname(file)] || 'application/octet-stream'), 'Cache-Control':'no-cache'});
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
});
server.on('error', err => {
  if (err.code === 'EADDRINUSE' && !process.env.PORT) server.listen(++port, '127.0.0.1');
  else {console.error(err.message); process.exitCode = 1;}
});
server.on('listening', () => console.log('Nightshift Motor Works    http://localhost:' + port));
server.listen(port, '127.0.0.1');
