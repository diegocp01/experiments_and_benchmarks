// The single HTML build uses the standard images by default. --gpu also
// embeds prefiltered mip chains for devices with native ASTC decoding.
import {build} from 'esbuild';
import {readFile,readdir,mkdir,open,rename,stat} from 'node:fs/promises';
import {extname,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)),'..'));
const gpu=process.argv.includes('--gpu');
const file=process.env.FLIGHT_HTML||'output/THE LAST FLIGHT.html';
const stage=file+'.part';
await mkdir(dirname(file),{recursive:true});
const [template,css,license,files]=await Promise.all([
  readFile('index.html','utf8'),readFile('src/style.css','utf8'),
  readFile('node_modules/three/LICENSE','utf8'),readdir('public',{recursive:true})
]);
const source=await build({
  stdin:{contents:`import {readLocal} from './tools/offline.js';
    __readFlightAsset=readLocal;
    import('./src/main.js');`,resolveDir:process.cwd(),sourcefile:'offline-entry.js'},
  target:['es2022'],bundle:true,format:'iife',write:false,
  minify:true,legalComments:'inline',treeShaking:true,charset:'utf8',
  define:{fetch:'__readFlightAsset',__COMPACT_FLIGHT__:String(!gpu)}
});
const js=source.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
let intro=template.replace(/<link rel="stylesheet".*?>/,'<style>'+css+'</style>')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
  .split('<script type="module"')[0];
// Keep the game's opening frame before the bulk asset data in the document.
for(const name of ['first-window.webp','first-tall.webp']){
  intro=intro.replace('./'+name,'data:image/webp;base64,'+(await readFile('public/'+name)).toString('base64'));
}
const media={'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp3':'audio/mpeg',
  '.bin':'application/octet-stream','.gz':'application/octet-stream'};
const out=await open(stage,'w');
let total=0;
try{
  await out.writeFile(intro+'\n<!-- THE LAST FLIGHT\n'+
    'Shore imagery adapted from NAIP 2022 California, USDA via California Department of Fish and Wildlife.\n'+
    'https://data.ca.gov/%40california-department-of-fish-and-wildlife/naip-2022-60cm-california\n'+
    'https://creativecommons.org/licenses/by/4.0/\n\nThree.js\n'+license+'\n-->\n');
  for(const path of files.sort()){
    if(path.startsWith('first-'))continue;
    if(!gpu&&path.startsWith('gpu/'))continue;
    const mime=media[extname(path).toLowerCase()];
    if(!mime||!/^[-a-zA-Z0-9_./]+$/.test(path))continue;
    const contents=await readFile('public/'+path);
    await out.writeFile('<script type="application/octet-stream" data-tlf="'+path+'" data-mime="'+mime+'">');
    await out.writeFile(contents.toString('base64'));
    await out.writeFile('</script>\n');total++;
  }
  await out.writeFile('<script>(()=>{let __readFlightAsset;\n'+js+'\n})();</script></body></html>\n');
}finally{await out.close()}
await rename(stage,file);
console.log(file,total,'assets',((await stat(file)).size/1048576).toFixed(2),'MiB',gpu?'native + portable':'portable');

