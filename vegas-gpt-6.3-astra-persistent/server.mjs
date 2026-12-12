import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', txt: 'text/plain' }
const server = createServer(async (req, res) => {
  try {
    let path = new URL(req.url, 'http://localhost').pathname
    if (path === '/') path = '/index.html'
    if (!/^\/(index\.html|(src|vendor)\/[\w.-]+\.(js|txt|css))$/.test(path)) throw Error()
    const data = await readFile(fileURLToPath(new URL('.' + path, import.meta.url)))
    res.writeHead(200, {
      'Content-Type': types[path.split('.').pop()] + '; charset=UTF-8',
      'Cache-Control': 'no-cache'
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
let port = Number(process.env.PORT || 4173)
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && !process.env.PORT) server.listen(++port, '127.0.0.1')
  else throw e
})
server.listen(port, '127.0.0.1', () => console.log('Bellagio • http://127.0.0.1:' + port))
