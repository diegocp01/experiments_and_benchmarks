import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {extname,resolve,sep} from 'node:path'
const port=Number(process.env.PORT||28631)
const root=resolve(import.meta.dirname,'..')
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.ogg':'audio/ogg','.aac':'audio/aac','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.wav':'audio/wav','.woff2':'font/woff2','.svg':'image/svg+xml'}
const server=createServer((req,res)=>{
  try{
    let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(url==='/')url='/index.html'
    const file=resolve(root,'.'+url)
    if(!file.startsWith(root+sep)||!/^\/(assets\/|public\/|index\.html$|MONACO\.html$)/.test(url)||!['GET','HEAD'].includes(req.method)) throw 0
    const info=statSync(file)
    if(!info.isFile())throw 0
    res.writeHead(200,{'Content-Length':info.size,'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Cross-Origin-Opener-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
    if(req.method==='HEAD')res.end()
    else createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch{res.writeHead(404);res.end('Not found')}
})
server.listen(port,'127.0.0.1',()=>console.log('Monaco on http://localhost:'+port+'/'))
