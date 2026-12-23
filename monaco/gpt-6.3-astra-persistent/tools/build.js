import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const opt=process.argv.includes('--offline')
const r=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,legalComments:'inline',target:'es2020',format:'iife',define:{__DEVTOOLS__:'true'}})
// Keep the complete notices with both the local script and the single-file build.
const notices=['node_modules/three/LICENSE','references/f1-circuits-LICENSE.md']
 .map(file=>fs.readFileSync(file,'utf8').trim()).join('\n\n')
const code='/*!\n'+notices+'\n*/\n'+r.outputFiles[0].text
fs.mkdirSync('public',{recursive:true})
if(process.argv.includes('--trial')){fs.mkdirSync('cache/trial',{recursive:true});fs.writeFileSync('cache/trial/game.js',code);console.log('Trial bundle',Math.round(code.length/1024)+' KiB');process.exit()}
fs.writeFileSync('public/game.next',code)
fs.renameSync('public/game.next','public/game.js')
console.log('Bundle',Math.round(code.length/1024)+' KiB')
if(opt){
 const types={'.hdr':'application/octet-stream','.bin':'application/octet-stream','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.wav':'audio/wav','.woff2':'font/woff2'}
 const map={}
 for(const f of fs.readdirSync('assets',{recursive:true})){
   const type=types[path.extname(f)]
   if(!type)continue
   map['assets/'+f]='data:'+type+';base64,'+fs.readFileSync('assets/'+f).toString('base64')
 }
 const html=fs.readFileSync('index.html','utf8').replace(/<link rel="stylesheet" href="(public\/[a-z0-9_-]+\.css)">/gi,(_,file)=>'<style>'+fs.readFileSync(file,'utf8')+'</style>').replace('<script src="public/game.js"></script>',()=>'<script>globalThis.__MONACO_PACK__='+JSON.stringify(map)+';\n'+code.replace(/<\/script/gi,'<\\/script')+'</script>')
 fs.writeFileSync('MONACO.html',html)
 console.log('Standalone',Math.round(html.length/1048576)+' MiB')
}
