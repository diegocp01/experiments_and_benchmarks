// Local static server, bound only on this computer. No dependency or internet required.
import { createServer } from 'node:http';
import { createReadStream, statSync, realpathSync, existsSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const directory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || process.argv[2] || 28630);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ktx2':'image/ktx2','.woff2':'font/woff2','.ogg':'audio/ogg','.m4a':'audio/mp4','.wav':'audio/wav','.mp3':'audio/mpeg','.mp4':'video/mp4','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.wasm':'application/wasm','.bin':'application/octet-stream','.hdr':'application/octet-stream','.exr':'application/octet-stream'};
const server=createServer((req,res)=>{
  try {
    if(!['GET','HEAD'].includes(req.method))throw 1;
    let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '') || 'index.html';
    if(!path||path.includes('\\')||path.split('/').some(p=>!p||p.startsWith('.')))throw 1;
    const asset=resolve(directory,'public',path);
    const source=path==='index.html'||/^(?:src|node_modules\/three\/(?:build|examples\/jsm))\/[A-Za-z0-9/._-]+\.(js|css)$/.test(path);
    if(!source&&!existsSync(asset))throw 1;
    const file=realpathSync(source?resolve(directory,path):asset);
    const allowed=source?directory:resolve(directory,'public');
    if(!file.startsWith(allowed+sep) || !statSync(file).isFile())throw 1;
    const {size,mtimeMs}=statSync(file);
    const etag='"'+size+'-'+mtimeMs+'"';
    let h={ETag:etag,'Content-Type':types[extname(file)]||'application/octet-stream','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-cache','Accept-Ranges':'bytes'};
    if(req.headers['if-none-match']===etag && !req.headers.range){res.writeHead(304,h);res.end();return}
    let range=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
    let start=range?+range[1]:0,end=range&&range[2]?Math.min(size-1,+range[2]):size-1;
    if(start>=size&&size||start>end&&size){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
    h['Content-Length']=end-start+1;
    if(range)h['Content-Range']='bytes '+start+'-'+end+'/'+size;
    res.writeHead(range?206:200,h);
    if(req.method=='HEAD')return res.end();
    createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404);res.end('Missing resource')}
});
server.listen(port,'127.0.0.1',()=>console.log('THE LAST FLIGHT   http://localhost:'+port+'/'));
