import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const mime = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.mp3':'audio/mpeg', '.jpg':'image/jpeg', '.gz':'application/octet-stream', '.bin':'application/octet-stream'};
const port = Number(process.env.PORT || 4174);
const server = http.createServer(async (req, res) => {
  try {
    let name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (name === '/') name = '/index.html';
    if (!/^\/(index\.html|src\/[\w.-]+|vendor\/[\w.-]+|audio\/[a-z-]+\.mp3|assets\/[a-z0-9-]+\.(?:jpg|bin(?:\.gz)?|json))$/.test(name)) throw Error();
    const data = await readFile(path.join(root, name));
    res.writeHead(200, {'Content-Type': (mime[path.extname(name)] || 'application/octet-stream') + (/\.(?:html|js|json|txt|css)$/.test(name)?'; charset=utf-8':''),
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(data);
  } catch {res.writeHead(404).end('Not found');}
});
server.on('error', e=> {
  if (e.code === 'EADDRINUSE' && !process.env.PORT && server.port < 4190) {
    server.listen(++server.port,'127.0.0.1');
  } else throw e;
});
server.port = port;
server.on('listening',()=>console.log('Vesper Keep  •  http://127.0.0.1:' + server.address().port + '/'));
server.listen(port,'127.0.0.1');
