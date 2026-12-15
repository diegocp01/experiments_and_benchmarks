import {spawn} from 'node:child_process'
import fs from 'node:fs'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
const fps=Number(process.env.FPS||60),frames=process.env.OUT||'review/frames'
const months='January February March April May June July August September October November December'.split(' ')
const metadata=[';FFMETADATA1','title=The 2026 Code Race','comment=Five labs on Code Arena WebDev | January to December 13, 2026 | Data from https://arena.ai/ai-race-2026/data and https://arena.ai/leaderboard/code/webdev | Independent visualization. Sound effects generated with ElevenLabs SFX v3 (https://elevenlabs.io/).']
const checks=JSON.parse(fs.readFileSync('research/official/monthly.json','utf8'))
for(let i=0;i<12;i++){
 const [lab,leader]=Object.entries(checks[i].labs).find(([,row])=>row?.rank===1)
 const team={anthropic:'Anthropic',openai:'OpenAI',google:'Google DeepMind',meta:'Meta',xai:'SpaceXSI'}[lab]
 const title=months[i]+(i===11?' 13 leader':' winner')+' — '+team+' · '+leader.model+' · '+leader.score
 metadata.push('[CHAPTER]','TIMEBASE=1/1000','START='+i*6000,'END='+(i===11?76000:6000*(i+1)),'title='+title)
}
fs.writeFileSync('review/chapters.txt',metadata.join('\n')+'\n')
const out=process.env.FILM||'The-2026-Code-Race.mp4'
const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
 '-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
 '-i','sound/race.wav','-f','ffmetadata','-i','review/chapters.txt',
 '-map','0:v:0','-map','1:a:0','-map_metadata','2','-map_chapters','2','-metadata:s:a:0','handler_name=Race Mix · ElevenLabs SFX v3',
 '-vf','scale=iw:ih:flags=accurate_rnd+full_chroma_int:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
 '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv',
 '-c:v','libx264','-preset','fast','-crf','16.5','-threads','6','-g',String(2*fps),
 '-force_key_frames','expr:gte(t,n_forced*6)','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',
 out
],{stdio:['pipe','inherit','inherit']})
const done=once(encoder,'exit')
for(let i=0;i<76*fps;i++){
 const name=frames+'/'+String(i).padStart(5,'0')+'.jpg'
 const start=Date.now()
 for(;;){
  if(encoder.exitCode!==null)throw Error('Encoding stopped at '+name)
  if(fs.existsSync(name)){
   const data=fs.readFileSync(name)
   if(data.length>1000&&data.at(-2)===255&&data.at(-1)===217){
    if(!encoder.stdin.write(data))await once(encoder.stdin,'drain')
    break
   }
  }
  if(Date.now()-start>120000)throw Error('Missing frame '+name)
  await sleep(90)
 }
 if(i%360===0)console.log('Encoding',months[i/360]||'closing shot',i)
}
encoder.stdin.end()
const [code]=await done
if(code!==0)throw Error('ffmpeg exit '+code)
console.log('Encoded',out,fs.statSync(out).size)
