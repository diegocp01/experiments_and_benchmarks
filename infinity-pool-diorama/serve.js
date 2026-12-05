import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error();
    response.writeHead(200, {'Content-Type':mime[extname(file)] || 'application/octet-stream','Cache-Control':'no-cache'});
    if(request.method === 'HEAD') response.end();
    else createReadStream(file).on('error',()=>response.destroy()).pipe(response);
  } catch {
    response.writeHead(404);response.end('Page not found');
  }
});
let port=Number(process.env.PORT || 4173);
server.on('error',error=>{
  if(error.code==='EADDRINUSE' && !process.env.PORT){ server.listen(++port,'127.0.0.1'); }
  else{console.error(error.message);process.exit(1);}
});
server.listen(port,'127.0.0.1',()=>console.log('Marina Bay Sands is ready at http://127.0.0.1:'+server.address().port));
