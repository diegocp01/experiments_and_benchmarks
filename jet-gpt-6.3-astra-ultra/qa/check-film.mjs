// Decode the whole delivery, including its final fade. Check the image
// sequence, timestamps, stereo channels and the phase of the passing sound.
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {cut} from '../src/edit.js';
import {seconds} from '../src/flight.js';
import {listeners} from '../src/response.js';
const ff=process.env.FFMPEG||'ffmpeg';
const probe=process.env.FFPROBE||ff.replace(/ffmpeg(?=(\.exe)?$)/,'ffprobe');
const common={maxBuffer:24000000};
const file=process.argv[2]||'Afterburn.mp4';
const mode=Number(process.argv[3]??(file.includes('Flyover')?1:3));
const insert=file.includes('Flyover-Short');
const start=insert?1.75:0,length=insert?9:seconds;
const data=JSON.parse(execFileSync(probe,['-v','error','-show_streams','-show_format','-of','json',file],common));
const get=type=>data.streams.find(s=>s.codec_type===type);
const audio=get('audio'),video=get('video');
const fps=48,frames=length*fps,wide=video.width>video.height;
assert.equal(video.codec_name,'h264');
assert.deepEqual([video.width,video.height],wide?[3840,2160]:[1080,1920]);
assert.equal(video.avg_frame_rate,fps+'/1');
assert.equal(Number(video.nb_frames),frames);
assert.equal(video.color_space,'bt709');
assert.equal(audio.channels,2);assert.equal(audio.sample_rate,'48000');
for(const item of [video,audio,data.format]){
  assert(Math.abs(Number(item.duration)-length)<.023);
  assert(Math.abs(Number(item.start_time))<.023);
}
const run=arr=>execFileSync(ff,['-nostdin','-v','error','-xerror','-threads','5','-i',file,...arr,'-'],common);
const w=wide?96:54,h=wide?54:96,size=w*h*3;
const images=run(['-an','-vf','scale='+w+':'+h+':flags=area,format=rgb24','-fps_mode','passthrough','-f','rawvideo']);
assert.equal(images.length,frames*size);
const edits=mode===3?cut.slice(1,-1).map(t=>Math.round(t*fps)):[];
const changes=[],lights=[];
for(let i=0;i<frames;i++){
 let diff=0,light=0;
 for(let j=i*size;j<(i+1)*size;j++){
   const val=images[j];
   light+=val;
   if(i>0)diff+=Math.abs(val-images[j-size]);
 }
 changes.push({i,d:+(diff/size).toFixed(3)});
 lights.push(light/size);
 if(i>0&&(insert||i<frames-3))assert(diff>0,'Repeated image at frame '+i);
 if(insert||i<(length-.48)*fps)assert(light/size>11&&light/size<249,'Blank frame '+i);
}
const spikes=changes.filter(f=>!edits.includes(f.i)).sort((a,b)=>b.d-a.d).slice(0,3);
const crossings=edits.map(i=>changes[i]);
assert(crossings.every(f=>f.d>2.9),'Missing edit '+JSON.stringify(crossings));
assert(Math.max(...lights.slice(0,-24))<245&&(insert||lights.at(-1)<3));
console.log(file,[video.width,video.height],fps+' fps',frames+' frames',audio.codec_name,'stereo',video.color_space);
console.log({crossings,largestOtherChanges:spikes});
const pcm=run(['-vn','-t',String(length),'-ar','32000','-ac','2','-f','f32le']);
const signal=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4);
assert.equal(signal.length,32000*2*length);
let peak=0,peakAt=0,win=0,winTime=0,sum=0,pa=0,pb=0,ab=0;
const ref=join('Sound','Afterburn-'+['Runway','Flyover','Orbit','Film'][mode]+'.wav');
const original=existsSync(ref)?readFileSync(ref):null;
let cross=0,aa=0,bb=0;
for(let i=0;i<signal.length;i++){
 const s=signal[i],u=Math.abs(s),time=i/64000;
 assert(Number.isFinite(s));
 if(peak<u){peak=u;peakAt=time}
 sum+=s*s;
 if((i+1)%1600===0){
    if(sum>win){win=sum;winTime=time-.0125}
    sum=0;
 }
 if(i%2===0){pa+=s*s;pb+=signal[i+1]**2;ab+=s*signal[i+1]}
 if(original&&time<(insert?length-.07:14.3)){
   const raw=original.readInt16LE(44+2*(i+start*64000))/32768;
   cross+=s*raw;aa+=s*s;bb+=raw*raw;
 }
}
const match=original?cross/Math.sqrt(aa*bb):undefined;
const stereo=ab/Math.sqrt(pa*pb),near=listeners[mode===0?0:1].p.sound;
console.log({peak,peakAt,powerPeakAt:winTime,stereoCorrelation:stereo,sourceCorrelation:match});
assert(peak<1&&peak>.52,'Unexpected audio peak');
assert(stereo<.9995&&stereo>-.82);
assert(!original||match>.95,'Encoded audio drift');
if(mode!==2)assert(Math.abs(winTime+start-near)<.25);
