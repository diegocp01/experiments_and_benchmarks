import {browser} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
export async function audioFrom(p,{musicOnly=false}={}) {
 const first=performance.now();
 let [size,sr,peak]=await p.evaluate(async musicOnly=>{
  window.mix=musicOnly?await vesper.renderAudio({musicOnly}):await vesper.filmBuffer();
  let max=0;
  for(let c=0;c<2;c++) {
   const data=mix.getChannelData(c);
   for(let i=0;i<data.length;i++)max=Math.max(max,Math.abs(data[i]));
  }
  return [mix.length,mix.sampleRate,max];
 },musicOnly);
 if(!musicOnly){
  const count=await p.evaluate(()=>vesper.sound.state.recordings);
  if(count!==10)throw Error('Incomplete soundscape, loaded '+count+' of 10 recordings');
  console.log('ElevenLabs sounds decoded',count);
 }
 if(!Number.isFinite(peak)||peak>=1||peak<.03)throw new Error('Invalid mix peak '+peak);
 console.log('Stereo audio rendered in', Math.round(performance.now()-first),'ms',size,'frames @',sr,'peak',peak);
 const pcm=Buffer.alloc(4*size),slice=sr*2;
 for(let i=0;i<size;i+=slice) {
  let s=await p.evaluate(({i,slice})=>{
   let n=Math.min(mix.length-i,slice),bytes=new Int16Array(2*n),v=new Uint8Array(bytes.buffer);
   for(let j=0;j<2;j++){
    let line=mix.getChannelData(j);
    for(let k=0;k<n;k++)bytes[k*2+j]=Math.round(line[i+k]*32767);
   }
   let str='';for(let k=0;k<v.length;k+=8192)str+=String.fromCharCode(...v.subarray(k,k+8192));
   return btoa(str);
  },{i,slice});
  Buffer.from(s,'base64').copy(pcm,i*4);
 }
 let header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);
 header.writeUInt32LE(sr,24);header.writeUInt32LE(sr*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
 await mkdir('review/work',{recursive:true});
 await writeFile(musicOnly?'review/work/score.wav':'review/work/mix.wav',Buffer.concat([header,pcm]));
}
if(process.argv[1]?.endsWith('/export-audio.mjs')){
 const b=await browser();
 try{
 let p=await b.newPage({viewport:{width:1024,height:640}});
 p.on('console',m=>console.log(m.type(),m.text().slice(0,400)));
 p.on('pageerror',console.error);
 await p.goto(url+'?review');await p.waitForFunction(()=>window.vesper);
 await audioFrom(p,{musicOnly:process.argv.includes('--music')});
 }finally{await b.close()}
}
