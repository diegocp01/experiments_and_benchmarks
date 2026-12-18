// Portable contact sheet. Use the player's small previews, so opening the
// index doesn't decode forty 4K images or start another WebGL scene.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gallery,shelves} from '../src/vistas.js';
import {replace,sha,sourceDigest} from './capture.mjs';

const dir=process.env.DEST||'review/nightfall';
const info=JSON.parse(await readFile(join(dir,'index.json'),'utf8'));
const {width,height,list,digest}=info;
if(digest!==await sourceDigest())throw Error('The stills are from a different scene');
if(list.length!==gallery.length||new Set(list.map(v=>v.sha256)).size!==list.length)
 throw Error('Missing or repeated photos in the gallery');
const esc=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
let links='';
for(const [i,[id,name,set,sec]] of gallery.entries()){
 const shot=list[i],file=id+'.jpg';
 if(shot.id!==id||shot.name!==name||shot.sec!==sec||sha(await readFile(join(dir,file)))!==shot.sha256)
  throw Error('Check '+file+' against the original camera and render');
 const jpg=await readFile('assets/view-'+file);
 links+='<a href="'+file+'" class="set'+set+'"><img width="360" height="203" alt="" src="data:image/jpeg;base64,'+jpg.toString('base64')+'">'+
  '<span><small>'+String(i+1).padStart(2,'0')+'</small>'+esc(name)+'</span></a>\n';
}
const filters=shelves.map((name,i)=>'<label><input type="radio" name="group" value="'+i+'"'+(i?'':' checked')+'><span>'+esc(name)+' <small>'+(i?gallery.filter(v=>v[2]===i).length:list.length)+'</small></span></label>').join('');
const css=shelves.slice(1).map((_,i)=>'body:has(input[value="'+(i+1)+'"]:checked) main a:not(.set'+(i+1)+'){display:none}').join('\n');
const html=`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Vesper Keep · Nightfall · Photographs</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;max-width:1740px;padding:clamp(20px,4vw,72px) clamp(14px,4vw,65px);background:#101317;color:#f6ebd9;font:15px/1.4 system-ui,sans-serif}
header{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:12px 32px;margin:0 0 18px}
h1{margin:0;font:normal clamp(37px,4.6vw,68px)/1.05 Georgia,serif;letter-spacing:-.038em}
h1 span{color:#d6b789;font-style:italic;white-space:nowrap}
p{font-size:13px;color:#c5bcae;margin:0 0 .2em}
nav{display:flex;flex-wrap:wrap;border-block:1px solid #39362e;margin-bottom:clamp(14px,2.4vw,30px);gap:0 clamp(8px,2.5vw,40px)}
label{position:relative;cursor:pointer;font-size:14px;color:#cdc9c2}
input{position:absolute;width:1px;height:1px;opacity:0}
label span{display:block;padding:13px 0 12px;border-block:2px solid transparent}
label:hover span,input:checked+span{color:#ffdb9e;border-bottom-color:currentColor}
input:focus-visible+span,a:focus-visible{outline:2px solid #e4c08b;outline-offset:3px}
main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(16px,1.75vw,32px) clamp(12px,1.5vw,24px)}
a{color:inherit;text-decoration:none;min-width:0}
img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#191c20}
a:hover{color:#ffdb9e}
a:hover img{outline:1px solid #d6b789;outline-offset:2px}
a span{display:block;margin-top:9px;font:normal clamp(17px,1.45vw,22px)/1.18 Georgia,serif}
small{font:11px/1.1 ui-monospace,monospace;color:#ba9e78}
a small{display:inline-block;margin-right:10px;vertical-align:.16em}
@media(max-width:1100px){main{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:760px){main{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){nav{justify-content:space-between}label{font-size:13px}nav small{display:none}p{font-size:12px}a small{display:none}}
@media(max-width:359px){main{grid-template-columns:1fr}label{font-size:12px}h1{font-size:31px}}
${css}
</style>
<header><h1>Vesper Keep <span>Nightfall</span></h1>
<p>Choose a photograph to open it at ${width} × ${height}.</p></header>
<nav aria-label="Filter photographs">${filters}</nav>
<main>${links}</main>
</html>`;
await replace(join(dir,'index.html'),html);
console.log(list.length,'verified photographs,',width,height,join(dir,'index.html'));
