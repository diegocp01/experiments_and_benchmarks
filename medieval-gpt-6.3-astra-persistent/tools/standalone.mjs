// Pack the same WebGL scene and its audio worker into a self-contained
// page. Give the audio thread its own complete script, as an offline
// worker cannot rely on resolving the main window's imports.
import {extname} from 'node:path/posix';
import {build} from 'esbuild';
import {readFile,writeFile,rename,readdir,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const out=process.argv[2]||'Vesper-Keep-Nightfall.html';
if(!out.endsWith('.html')||out==='index.html')throw Error('Supply a separate .html output path');
const source=name=>readFile(name,'utf8');
const base64=async name=>(await readFile(name)).toString('base64');
const data=async name=>'data:image/jpeg;base64,'+await base64(name);
let html=(await source('index.html')).split('<script>\nif (location.protocol')[0];
if(!html.includes('id="veil"')||html.includes('</body>'))throw Error('Unexpected index.html');
html=html.replace('<link rel="stylesheet" href="src/views.css">','<style>'+await source('src/views.css')+'</style>');
const covers=['assets/view-landscape.jpg','assets/view-portrait.jpg'];
for(const name of covers)html=html.replace(name,await data(name));
const legal=['vendor/three.LICENSE.txt','CREDITS.md'];
const quote=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const license=(await Promise.all(legal.map(source))).join('\n\n');
html+='<script type="text/plain" id="credits">'+license.replaceAll('</script>','<\\/script>')+'</script>\n';
html+=`<script>
const VesperPack=(()=>{
 const urls=new Map();
 function put(file,content,type){
  urls.set(file,URL.createObjectURL(new Blob([content],{type})));
 }
 function file(path){
  if(!urls.has(path))throw Error('No local file '+path);
  return new URL(urls.get(path));
 }
 return {
  data(name,type,b64){
   let bytes;
   if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(b64);
   else{
    const raw=atob(b64);
    bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   }
   put(name,bytes,type);
   document.currentScript.remove();
  },
  file
 };
})();
</script>\n`;
const tmp=out+'.part-'+process.pid;
await writeFile(tmp,html);
const add=chunk=>writeFile(tmp,chunk,{flag:'a'});
const all=[];
for(const dir of ['assets','audio']){
 for(const name of (await readdir(dir)).sort()){
  const path=dir+'/'+name;
  if(covers.includes(path)||name.startsWith('.'))continue;
  const kind={'.bin':'application/octet-stream','.gz':'application/octet-stream','.jpg':'image/jpeg','.json':'application/json','.mp3':'audio/mpeg'}[extname(name)];
  if(!kind)throw Error('Unrecognized asset '+path);
  const value=await base64(path);
  await add('<script>VesperPack.data('+quote(path)+','+quote(kind)+',"'+value+'")</script>\n');
  all.push(path);
 }
}
const inputs=new Set();
for(const entry of ['src/composition.js','src/main.js']){
 const result=await build({
   entryPoints:[entry],bundle:true,format:entry==='src/main.js'?'esm':'iife',platform:'browser',
   target:'es2022',write:false,metafile:true,legalComments:'inline',
   plugins:[{name:'offline-files',setup(builder){
    builder.onLoad({filter:/\/src\/files\.js$/},()=>({contents:'export const local=VesperPack.file;'}));
   }}],
   external:['node:fs/promises']
 });
 for(const file of Object.keys(result.metafile.inputs))inputs.add(file);
 const js=result.outputFiles[0];
 if(js.text.includes('import.meta.url'))throw Error('Use files.js for resources in '+entry);
 await add('<script>VesperPack.data('+quote(entry)+',"text/javascript","'+Buffer.from(js.contents).toString('base64')+'")</script>\n');
}
await add(`<script>
import(VesperPack.file('src/main.js').href).catch(error=>{
 console.error(error);
 document.getElementById('veil').textContent='The scene could not load. Open the complete file in a browser with WebGL 2.';
});
</script>
</body></html>\n`);
await rename(tmp,out);
const digest=createHash('sha256').update(await readFile(out)).digest('hex');
console.log(out,inputs.size,'modules,',all.length+covers.length,'files,',(await stat(out)).size,'bytes',digest);
