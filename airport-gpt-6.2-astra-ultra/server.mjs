import http from 'node:http';
import {createReadStream, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.',import.meta.url));
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    const file = path.resolve(root,'.'+decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root) || !statSync(file).isFile()) throw Error();
    res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
    createReadStream(file).pipe(res);
  } catch {res.writeHead(404);res.end('Not found');}
});
const port = Number(process.env.PORT || 4173);
server.on('error',err=>{if(err.code==='EADDRINUSE' && !process.env.PORT) server.listen(0,'127.0.0.1');else throw err;});
server.listen(port,'127.0.0.1',()=>console.log('Meridian International is ready at http://localhost:'+server.address().port));
