import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
export async function bundle(){
  const result=await build({entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'eof',write:false,format:'iife'})
  const js=result.outputFiles[0].text.replaceAll('</script','<\\/script')
  const html=await readFile('index.html','utf8')
  const credit=await readFile('node_modules/three/LICENSE','utf8')
  return html.replace('<script type="module" src="./src/main.js"></script>',()=>'<script>/*\n'+credit+'\n*/\n'+js+'</script>')
}
if(import.meta.main)await writeFile('Rise.html',await bundle())
