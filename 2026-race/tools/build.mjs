import { build } from 'esbuild'
import fs from 'node:fs'
const file=f=>fs.readFileSync(f,'base64')
const assets={road:'data:image/jpeg;base64,'+file('assets/road.jpg'),normal:'data:image/jpeg;base64,'+file('assets/grit.jpg'),sun:file('assets/sun.hdr')}
for(const name of ['anthropic','openai','deepmind','meta','grok'])for(const type of ['','-text']){
 const svg=fs.readFileSync('node_modules/@lobehub/icons-static-svg/icons/'+name+(name==='meta'&&type?'-brand':type)+'.svg','utf8')
 const wide=svg.match(/viewBox="0 0 (.*?) /)[1]
 assets[name+type]=type?svg.replace('height="1em"','height="256" width="'+Math.round(+wide*256/24)+'"'):svg
}
const notices=['Independent animation. Scores by Arena.ai, through 13 December 2026. https://arena.ai/ai-race-2026/data and https://arena.ai/leaderboard/code/webdev. The leaderboard archive is CC BY 4.0. https://creativecommons.org/licenses/by/4.0/','The lab names and marks identify the original providers. Logo vectors from LobeHub Icons. MIT, copyright LobeHub.', 'CC0 lighting and textures from Poly Haven. Hilly Terrain 01 by Greg Zaal. Asphalt 01 by Charlotte Baglioni and Dario Barresi.',...['three','@fontsource-variable/inter','@fontsource/barlow-condensed'].map(name=>fs.readFileSync('node_modules/'+name+'/LICENSE','utf8'))].join('\n\n')
const soundCredit = 'Sound effects generated with ElevenLabs SFX v3. Stereo film mix and spatial free camera. https://elevenlabs.io/'
if(fs.existsSync('sound/orbit.m4a')){
 assets.orbit=file('sound/orbit.m4a')
 assets.regions=JSON.parse(fs.readFileSync('sound/orbit.json','utf8'))
}
const out=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,legalComments:'inline',format:'iife'})
let html=fs.readFileSync('src/shell.html','utf8').replace('</head>',()=>'<script type="text/plain" id="credits">'+notices+'\n\n'+soundCredit+'</script></head>')
for (const style of ['normal','italic'])html=html.replace('@barlow-'+style,file('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-'+style+'.woff2'))
html=html.replace('@inter',file('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'))
const sound=fs.existsSync('sound/race.m4a')?'data:audio/mp4;base64,'+file('sound/race.m4a'):''
fs.writeFileSync('index.html',html.replace('@assets',()=>JSON.stringify({...assets,sound})).replace('@js',()=>out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')))
