import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as esbuild from 'esbuild'
const root=fileURLToPath(new URL('../',import.meta.url))
const port=Number(process.env.PORT||8230)
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.mp4':'video/mp4','.woff2':'font/woff2','.svg':'image/svg+xml','.wasm':'application/wasm'}
const ctx=await esbuild.context({entryPoints:[root+'src/main.js'],bundle:true,write:false,target:'es2022',format:'iife',loader:{'.bin':'dataurl','.jpg':'dataurl','.webp':'dataurl','.png':'dataurl','.mp3':'dataurl','.wav':'dataurl','.woff2':'dataurl','.glsl':'text'},logLevel:'warning'})
let latest
const server=createServer(async(req,res)=>{
 try{
  let name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1)||'index.html'
  let path=resolve(root,name)
  if(!path.startsWith(root)||name.startsWith('.')||name.includes('/.'))throw Error()
  let body
  if(name==='game.js'){
   try{latest=(await ctx.rebuild()).outputFiles[0].contents}catch(e){if(!latest)throw e}
   body=latest
  } else {if((await stat(path)).isDirectory())path+='/index.html';body=await readFile(path)}
  res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':body.byteLength,'X-Content-Type-Options':'nosniff'})
  res.end(body)
 }catch(e){res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found')}
})
server.listen(port,'127.0.0.1',()=>console.log('San Francisco • http://127.0.0.1:'+port+'/'))
