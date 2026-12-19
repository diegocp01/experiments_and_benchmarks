import fs from 'node:fs';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',loader:{'.mp3':'binary','.bin':'binary','.jpg':'dataurl','.png':'dataurl'},minify:true,write:false,target:'es2020',legalComments:'inline'});
let html=fs.readFileSync('src/index.html','utf8').replace('/*STYLES*/',()=>fs.readFileSync('src/style.css','utf8')).replace('/*SCRIPT*/',()=>outputFiles[0].text.replace(/<\/script/ig,'<\\/script'));
html=html.replace(/FONT\[(.*?)\]/g,(_,file)=>{
  const name=file.split('-latin-')[0];
  return 'data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource/'+name+'/files/'+file+'.woff2').toString('base64');
});
const license=['three','@fontsource/barlow','@fontsource/barlow-condensed'].map(dir=>fs.readFileSync('node_modules/'+dir+'/LICENSE','utf8')).join('\n');
fs.mkdirSync('dist',{recursive:true});
const game=html.replace('</html>','<!--\n'+license+'\n--></html>');
for (const name of ['dist/index.html','Times-Square-Lava.html']) fs.writeFileSync(name,game);
console.log('Offline HTML',html.length,'bytes');
