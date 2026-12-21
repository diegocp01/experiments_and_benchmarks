// npm run build                  writes both self-contained HTML editions
// npm run build -- --verify      also plays both from disk in offline Chrome
import {build} from 'esbuild'
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const destination=join(root,'deliverables')
const template=await readFile(join(root,'index.html'),'utf8')
const license=(await readFile(join(root,'node_modules/three/LICENSE'),'utf8')).trim()
const game='San Francisco - The Big One'
const title=template.match(/<title>([^<]+)<\/title>/i)?.[1].replace(/\s*[|·–—-]?\s*elevenlabs\.io\s*$/i,'')
assert(title,'Missing game title in index.html')
const editions=[
  {clean:false,name:game+'.html',title:title+' | elevenlabs.io'},
  {clean:true,name:game+' - Clean.html',title}
]
const v3=/[\\/]public[\\/]audio[\\/]v3[\\/].*\.mp3$/i
const cable=await readFile(join(root,'public/audio/v3/cable-1.mp3'),'base64').catch(error=>{
  if(error.code!=='ENOENT')throw error
  return null
})

function credits(clean){
  // Keep the charset declaration in the first 1024 bytes of the document.
  return `<!--
San Francisco · The Big One
${clean?'Clean audio edition.':'Enhanced audio edition. ElevenLabs v3 sound effects for noncommercial use. https://elevenlabs.io/'}

Sources, modifications and license notes

USDA National Agriculture Imagery Program, NAIP 2022 60cm California.
Published by the California Department of Fish and Wildlife.
https://catalog.data.gov/dataset/naip-2022-60cm-california
https://gis.wildlife.ca.gov/images/rest/services/Base_Remote_Sensing/NAIP_2022/ImageServer
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Imagery cropped, reprojected, resampled and recolored. Bridge shadows retouched.
Combined with elevation, shoreline masks, lighting, vegetation and roof colors.

Elevation from USGS 3D Elevation Program. Bay depths from NOAA NCEI CUDEM.
https://www.usgs.gov/3d-elevation-program
https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/CA/
Building footprints from the City and County of San Francisco, PDDL 1.0.
https://data.sf.gov/Geographic-Locations-and-Boundaries/Building-Footprints/ynuv-fyni
https://opendatacommons.org/licenses/pddl/1-0/

Sky, rock and bridge materials derived from Poly Haven assets under CC0.
Qwantani Sunset (Pure Sky), Greg Zaal and Jarod Guest. Cliff Side, James Ray Cock,
Dario Barresi and Jenelle van Heerden. Rocky Terrain, Amal Kumar. Asphalt 01,
Worn Asphalt and Rusty Painted Metal. https://polyhaven.com/license

Traffic character meshes and skin derived from VitruvianGodot, CC0 1.0.
Vitruvian base by Sean Buckley and Olaf Delgado-Friedrichs from Antonia Polygon.
Additional character credits include SirMaxim, Upliner, Mindfront and J Hill.
https://github.com/ibrews/VitruvianGodot/blob/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/NOTICE.md
https://creativecommons.org/publicdomain/zero/1.0/

Pacific FM is fictional, voiced locally with Piper John by Bryce Beattie.
https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/john/medium/MODEL_CARD
CC0 audio excerpts from Freesound and BigSoundBank
Breath by mcroce, Frightened Breathing by nickrave, Crowd in panic by IENBA.
Sea Waves and Splash, Big #1 by Joseph Sardin. Original motor, wind, radio,
bridge, fragment, impact and alarm synthesis, filtering and spatial mix.
See references/audio.md for credits, sources and processing.

Detailed credits and production notes in the source distribution
src/world/README.md
src/fleet/CREDITS.md
src/cabin/README.md

Three.js
${license}
-->`
}

const loader={'.glsl':'text'}
for(const ext of ['bin','jpg','jpeg','webp','png','svg','avif','mp3','wav','ogg','m4a','woff2','wasm'])loader['.'+ext]='dataurl'
const omitV3={name:'omit-v3',setup(ctx){
  // Exclude the bytes even when an audio index declares static imports.
  ctx.onLoad({filter:v3},()=>({contents:'export default "";',loader:'js'}))
}}

async function bundle(edition){
  const {clean,name,title}=edition
  const result=await build({
    absWorkingDir:root,entryPoints:{game:'src/main.js',style:'src/style.css'},
    outdir:'deliverables',write:false,bundle:true,metafile:true,platform:'browser',
    format:'iife',target:'es2022',minify:true,legalComments:'inline',loader,
    define:{__CLEAN_AUDIO__:String(clean)},plugins:clean?[omitV3]:[]
  })
  assert.equal(result.outputFiles.length,2,'Expected one script and one stylesheet')
  for(const file of Object.values(result.metafile.outputs)){
    assert.equal(file.imports.length,0,'Offline build cannot resolve external imports')
  }
  const raw=ext=>result.outputFiles.find(o=>o.path.endsWith(ext)).text
  const script=raw('.js').replace(/<\/script/gi,s=>'<\\'+s.slice(1))
  const css=raw('.css').replace(/<\/style/gi,s=>'<\\'+s.slice(1))
  const styleTag=/<link rel="stylesheet" href="\.\/src\/style\.css">/
  const scriptTag=/<script src="\.\/game\.js"><\/script>/
  assert.match(template,styleTag)
  assert.match(template,scriptTag)
  assert.doesNotMatch(template.replace(styleTag,'').replace(scriptTag,''),/\b(?:src|href)=["'](?!data:)/i)
  // Replacement functions preserve any $ sequences in the minified source.
  const html=template.replace(/<title>[^<]+<\/title>/i,()=>`<title>${title}</title>\n${credits(clean)}`)
    .replace(styleTag,()=>`<style>${css}</style>`)
    .replace(scriptTag,()=>`<script>${script}</script>`)
  if(cable&&clean)assert(!html.includes(cable),'Clean build includes ElevenLabs v3 content')
  const path=join(destination,name)
  await writeFile(path+'.part',html)
  await rename(path+'.part',path)
  const audio=Object.keys(result.metafile.inputs).filter(k=>k.endsWith('.mp3')&&!(clean&&v3.test(join(root,k))))
  console.log(`${name}   ${(Buffer.byteLength(html)/1048576).toFixed(2)} MiB   ${audio.length} MP3 imports`)
}

async function verify(browser,edition){
  const page=await browser.newPage({offline:true,viewport:{width:960,height:540}})
  const issues=[]
  page.on('pageerror',err=>issues.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text().slice(0,480))})
  const url=pathToFileURL(join(destination,edition.name))
  url.search='?paused&quality=1'
  page.on('request',req=>{
    if(req.url()!==url.href&&!/^(data|blob):/.test(req.url()))issues.push('Unexpected request '+req.url().slice(0,160))
  })
  try{
    await page.goto(url.href)
    assert.equal(await page.title(),edition.title)
    await page.waitForFunction(()=>window.bigOne?.ready||document.querySelector('#result')?.textContent.includes('Unable to start'))
    assert.deepEqual(issues,[])
    await page.keyboard.press('p')
    await page.waitForFunction(()=>window.bigOne.sim.time>=.12)
    const stats=await page.evaluate(()=>{
      const b=window.bigOne
      b.pause(true)
      b.look(0,0,1)
      const canvas=document.getElementById('game'),gl=canvas.getContext('webgl2')
      const sample=document.createElement('canvas')
      sample.width=32;sample.height=18
      const ctx=sample.getContext('2d')
      ctx.drawImage(canvas,0,0,32,18)
      const colors=new Set(new Uint32Array(ctx.getImageData(0,0,32,18).data.buffer)).size
      return {time:b.sim.time,view:b.inspect().view,colors,gl:gl.getError(),offline:!navigator.onLine,sound:b.sound.inspect()}
    })
    assert.deepEqual(issues,[])
    assert(stats.offline&&stats.view==='driver'&&stats.gl===0&&stats.colors>32,JSON.stringify(stats))
    assert.equal(stats.sound.samples,edition.clean?2:19)
    assert.equal(stats.sound.clean,edition.clean)
    assert.equal(stats.sound.state,'running')
    assert.deepEqual(stats.sound.errors,[])
    assert(stats.sound.played>0,'Radio never played')
    console.log('Verified from disk',edition.name,stats)
  }finally{await page.close()}
}

await mkdir(destination,{recursive:true})
for(const edition of editions)await bundle(edition)
if(process.argv.includes('--verify')){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu']})
  try{for(const edition of editions)await verify(browser,edition)}
  finally{await browser.close()}
}
