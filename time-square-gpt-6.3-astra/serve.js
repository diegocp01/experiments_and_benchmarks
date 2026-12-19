import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const game=new URL('./dist/index.html',import.meta.url);
const server=createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(req.url.split('?')[0])){
    res.writeHead(404);res.end();return;
  }
  const html=readFileSync(game);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,'Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:html);
});
server.listen(Number(process.env.PORT||4178),'127.0.0.1',()=>{
  console.log('Times Square running at http://127.0.0.1:'+server.address().port+'/');
});
