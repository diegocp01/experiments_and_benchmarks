import http from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png','.blend':'application/octet-stream','.md':'text/plain'};
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const relative=decodeURIComponent(url.pathname)==='/'?'index.html':decodeURIComponent(url.pathname).slice(1);
    const file=path.resolve(root,relative);
    if(!file.startsWith(root)||relative.split('/').some(s=>s.startsWith('.'))){res.writeHead(403);res.end('Forbidden');return;}
    // BAKE=1 lets a ?bake=...&save page store its finished photo.
    if(process.env.BAKE&&req.method==='PUT'&&relative==='assets/photo.bin'){const chunks=[];for await(const c of req)chunks.push(c);await writeFile(file,Buffer.concat(chunks));res.writeHead(204);res.end();return;}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(Number(process.env.PORT)||5173,'127.0.0.1',()=>console.log(`Light / Matter: http://localhost:${server.address().port}`));
