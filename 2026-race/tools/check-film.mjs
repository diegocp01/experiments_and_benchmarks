import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
const file=process.env.FILM||'The-2026-Code-Race.mp4'
const probe=process.env.FFPROBE||'ffprobe',ff=process.env.FFMPEG||'ffmpeg'
const info=JSON.parse(execFileSync(probe,['-v','error','-show_streams','-show_format','-show_chapters','-of','json',file]))
fs.writeFileSync('review/film.json',JSON.stringify(info,null,2))
const video=info.streams.find(s=>s.codec_type==='video'),audio=info.streams.find(s=>s.codec_type==='audio')
assert.equal(video.codec_name,'h264');assert.equal(audio.codec_name,'aac')
assert.equal(video.width,2560);assert.equal(video.height,1440);assert.equal(video.r_frame_rate,'60/1')
assert.equal(+video.nb_frames,4560);assert.equal(+audio.sample_rate,48000)
assert.equal(audio.channels,2)
assert(Math.abs(+audio.duration-76)<.04);assert.equal(+video.duration,76)
assert.equal(info.chapters.length,12)
const months=JSON.parse(fs.readFileSync('research/official/monthly.json','utf8'))
info.chapters.forEach((c,i)=>{
 const winner=Object.values(months[i].labs).find(row=>row?.rank===1)
 assert.equal(+c.start_time,i*6)
 assert(c.tags.title.includes(winner.model+' · '+winner.score))
})
console.log('Verified H.264 2560×1440, 60 fps, 4560 frames, 76 seconds, stereo AAC 48 kHz, 12 chapters.')
const tiles=[]
for(let i=0;i<12;i++){
 const t=i===11?73.37:6*i+5.31
 const input=execFileSync(ff,['-hide_banner','-v','error','-ss',String(t),'-i',file,'-frames:v','1','-vf','scale=640:360:flags=lanczos','-c:v','png','-f','image2pipe','-'],{maxBuffer:4*1024**2})
 tiles.push({input,left:i%3*640,top:Math.floor(i/3)*360})
}
await sharp({create:{width:1920,height:1440,channels:3,background:'#0c0e12'}}).composite(tiles).jpeg({quality:95}).toFile('review/chapters.jpg')
console.log('Extracted all 12 checkpoint frames from MP4.')
execFileSync(ff,['-v','error','-xerror','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],{stdio:'inherit'})
console.log('Full video and audio decode passed.')
