import http from 'node:http';
import { bundle } from './build.mjs';
import fs from 'node:fs';
const port = Number(process.env.PORT || 4165);
http
  .createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    if (!['/', '/Enterprise.html', '/index.html', '/Comparison.html'].includes(path))
      return res.writeHead(404).end();
    try {
      const html =
        path === '/Comparison.html'
          ? fs.readFileSync('Comparison.html')
          : process.argv.includes('--dev')
            ? await bundle()
            : fs.readFileSync('Enterprise.html');
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' }).end(html);
    } catch (e) {
      res.writeHead(500).end(e.message);
    }
  })
  .listen(port, '127.0.0.1', () => console.log('USS Enterprise at http://127.0.0.1:' + port + '/'));
