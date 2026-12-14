import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
const dev=existsSync('node_modules/esbuild')&&existsSync('node_modules/three')
const load=dev?(await import('./build.mjs')).bundle:()=>readFile('Rise.html','utf8')
const port=Number(process.env.PORT)||4173
const server=createServer(async(req,res)=>{
  if(req.url.split('?')[0]!=='/'){res.writeHead(404).end();return}
  try {
    const html=await load()
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html)
  }catch(err){console.error(err);res.writeHead(500).end('Build failed. See the terminal.')}
})
server.on('listening',()=>console.log('Rise is running at http://127.0.0.1:'+server.address().port))
server.on('error',e=>{if(e.code==='EADDRINUSE')server.listen(0,'127.0.0.1');else throw e})
server.listen(port,'127.0.0.1')
