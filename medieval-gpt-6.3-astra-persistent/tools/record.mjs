// Deterministic frame capture. Each timestamp samples the same scene and Web
// Audio arrangement as the interactive site, independent of encoding speed.
import {browser} from './browser.mjs';
import {audioFrom} from './export-audio.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile,stat} from 'node:fs/promises';
import {dirname} from 'node:path';
import {tour,takes} from '../src/direction.js';
import {flashAt} from '../src/score.js';
import {loop} from '../src/math.js';

const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const out=process.argv[2]||'review/Vesper-Keep-Valley.mp4';
const ffmpeg=process.env.FFMPEG_BIN||'ffmpeg';
const fps=Number(process.env.FPS||60);
const [width,height]=(process.env.SIZE||'2880x1620').split('x').map(Number);
const [fw,fh]=(process.env.OUTPUT_SIZE||'1920x1080').split('x').map(Number);
const quality=Number(process.env.QUALITY||.99);
const frames=fps*loop;
const start=performance.now();
await mkdir(dirname(out),{recursive:true});
await mkdir('review/work',{recursive:true});
const b=await browser();
let encoder,errors=[];
try {
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1});
 p.on('console',m=>{if(['error','warning'].includes(m.type())){console.log(m.type(),m.text().slice(0,1000));if(m.type()==='error')errors.push(m.text())}});
 p.on('pageerror',e=>{console.error(e);errors.push(String(e))});
 await p.goto(new URL('?review&scale=1&'+(process.env.ARGS||''),base).toString());
 await p.waitForFunction(()=>window.vesper);
 console.log('Chrome ready',await p.evaluate(()=>[vesper.info().people,vesper.pipe.damage.pieces.length,vesper.info().ready]));
 const cues=await p.evaluate(async()=>{
  const {bells,shots,storms}=await import('/src/score.js');
  return {bells,shots,storms};
 });
 await audioFrom(p);
 if(errors.length)throw Error(errors[0]);
 const params=['-hide_banner','-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-i','review/work/mix.wav','-map','0:v','-map','1:a',
  '-vf','scale='+fw+':'+fh+':flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
  '-c:v','libx264','-preset',process.env.PRESET||'fast','-crf',process.env.CRF||'16','-g',String(fps*5),
  '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Vesper Keep | Siege of the Valley',out];
 encoder=spawn(ffmpeg,params,{stdio:['pipe','inherit','inherit']});
 let error;
 const done=once(encoder,'close').catch(e=>{error=e;return [-1]});
 encoder.stdin.on('error',e=>{error=e});
 let log=[],lastTitle='';
 for(let i=0;i<frames;i++){
  const t=i/fps,cam=tour(t);
  const stage=takes.findLast(s=>s[0]<=t);
  if(stage[1]!==lastTitle){
   const seconds=((performance.now()-start)/1000).toFixed(1);
   console.log(i+'/'+frames,'·',t+'s',stage[1],'· rendered in',seconds+'s');
   lastTitle=stage[1];
  }
  if(error)throw error;
  if(errors.length)throw Error(errors[0]);
  const result=await p.evaluate(({t,quality})=>{
   const data=vesper.seek(t,'tour');
   const canvas=vesper.pipe.renderer.domElement;
   const image=canvas.toDataURL('image/jpeg',quality).split(',')[1];
   return [image,data.render.triangles,vesper.pipe.u.flash.value,vesper.pipe.u.time.value,vesper.orbit.state.slice()];
  },{t,quality});
  if(Math.abs(result[3]-t)>1.e-7||Math.abs(flashAt(t)*.617-result[2])>1.e-5)throw Error('Visual cue drift at '+i);
  // A different aspect ratio may reframe the distance only.
  if(cam.slice(0,5).some((x,j)=>Math.abs(x-result[4][j])>1.e-6))throw Error('Director drift at '+i);
  const buf=Buffer.from(result[0],'base64');
  if(buf.length<1000)throw Error('Empty frame '+i);
  if(!encoder.stdin.write(buf))await once(encoder.stdin,'drain');
  log.push([i,result[1],result[2],buf.length,result[3],result[4]]);
 }
 encoder.stdin.end();
 const [code]=await done;
 if(code!==0||error)throw error||Error('Encoder exited with code '+code);
 const cutList=takes.map(([time,name])=>[Math.ceil(time*fps),name]);
 await writeFile('review/work/capture.json',JSON.stringify({out,frames,width,height,fw,fh,fps,log,cutList,cues}));
 console.log('Completed',out,(await stat(out)).size,'bytes in',((performance.now()-start)/1000).toFixed(2),'seconds');
}finally {
 if(encoder&&encoder.exitCode==null)encoder.kill();
 await b.close();
}
