// Export exactly the buffer sources used in the standalone file, including
// the 16-bit round trip before the film edit. No browser or encoder needed.
import {soundBeds} from '../src/mixer.js';
import {filmSound} from '../src/edit.js';
import {seconds} from '../src/flight.js';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const frequency=32000,frames=frequency*seconds,bytes=soundBeds();
const master=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
class PCM {
 constructor({length=frames,sampleRate=frequency}={}){
   this.sampleRate=sampleRate;this.length=length;
   this.channels=[new Float32Array(length),new Float32Array(length)];
 }
 getChannelData(n){return this.channels[n]}
}
globalThis.AudioBuffer=PCM;
const tracks=[0,1,2].map(index=>{
 const t=new PCM();
 for(let i=0;i<frames;i++)for(let j=0;j<2;j++){
   t.channels[j][i]=master[index*frames*2+i*2+j]/32768;
 }
 return t;
});
tracks.push(filmSound(tracks));
function writeWave(path,samples) {
 const data=Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength),header=Buffer.alloc(44);
 header.write('RIFF',0);header.writeUInt32LE(36+data.length,4);
 header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);
 header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);
 header.writeUInt32LE(frequency,24);header.writeUInt32LE(frequency*4,28);
 header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);
 header.write('data',36);header.writeUInt32LE(data.length,40);
 writeFileSync(path,Buffer.concat([header,data]));
}
const names=['Runway','Flyover','Orbit','Film'];
const dest=process.env.AUDIO_DIR||tmpdir();
mkdirSync(dest,{recursive:true});
tracks.forEach((buffer,k)=>{
 const out=new Int16Array(2*buffer.length);
 const [a,b]=buffer.channels;
 let peak=0,p=0,h=0,r=0;
 const levels=[];
 for(let i=0;i<a.length;i++){
   const x=a[i],y=b[i];
   if(!Number.isFinite(x+y)||Math.max(Math.abs(x),Math.abs(y))>=1)throw Error('Invalid audio sample '+i);
   out[i*2]=Math.round(x*32767);out[i*2+1]=Math.round(y*32767);
   if(Math.max(Math.abs(x),Math.abs(y))>peak) {peak=Math.max(Math.abs(x),Math.abs(y));p=i/buffer.sampleRate}
   h+=x*x+y*y;
   if((i+1)%buffer.sampleRate===0){levels.push(Math.round(10*Math.log10(h/(2*buffer.sampleRate))));r+=h;h=0}
 }
 console.log(names[k],'peak',+peak.toFixed(3),'at',+p.toFixed(3),'level',Math.round(10*Math.log10(r/(2*a.length))),levels.join(' '));
 if(process.argv.includes('--wav'))writeWave(join(dest,'Afterburn-'+names[k]+'.wav'),out);
 else writeFileSync(join(dest,'afterburn-'+k+'.s16'),out);
});
