import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg'};
let port=Number(process.env.PORT || 4173);
const server=http.createServer(async(req,res)=>{
  try {
    if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405).end();return;}
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(root+path.sep)||!(await stat(file)).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Scene':'night-shift'});
    if(req.method==='HEAD')res.end();else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404).end();}
});
server.on('listening',()=>console.log('Night Shift is ready at http://localhost:'+port));
server.on('error',error=>{
  if(error.code!=='EADDRINUSE'){console.error(error.message);process.exitCode=1;return;}
  const probe=http.get({hostname:'127.0.0.1',port,path:'/',method:'HEAD',timeout:900},res=>{
    res.resume();
    if(res.headers['x-scene']==='night-shift'){console.log('Night Shift is running at http://localhost:'+port);return;}
    retry();
  });
  function retry(){if(process.env.PORT){console.error('The specified port is in use.');process.exitCode=1;}else server.listen(++port,'127.0.0.1');}
  probe.on('error',retry);probe.on('timeout',()=>probe.destroy());
});
server.listen(port,'127.0.0.1');
