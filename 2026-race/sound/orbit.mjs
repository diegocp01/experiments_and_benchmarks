// Build a single compressed bank of loopable, level-matched engine and airflow
// recordings. Each segment has wraparound padding to absorb AAC priming.
import {execFileSync as run} from 'node:child_process'
import {writeFileSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('.',import.meta.url))
const ff=process.env.FFMPEG||'ffmpeg', rate=48000, pad=rate/2, xf=rate*.44
const sources=[
 [['cruise1',.12,3.97],['onboard4',2.1,6.1],['cruise4',6.27,11.84],['engine3',5.84,9.28]],
 [['engine1',3.52,8.74],['cruise3',.36,6.74],['engine4',3.21,7.52]],
 [['engine4',1.22,10.38],['cruise2',.14,7.3],['engine1',5.13,8.98]],
 [['engine2',2.37,8.94],['cruise4',6.51,11.94],['engine4',2.4,8.87]],
 [['cruise3',.55,8.61],['engine3',5.87,9.32],['engine2',3.23,7.18]],
 [['wind3',.03,9.93],['wind5',.1,9.96]],
 [['crowd1',3.88,10.7]]
]
const parts=[], regions=[]
let offset=0
for(const selection of sources){
 const clips=selection.map(([name,a,b])=>{
  const buf=run(ff,['-v','error','-ss',String(a),'-t',String(b-a),'-i',dir+'samples/'+name+'.wav','-af','highpass=f=45','-ac','1','-ar','48000','-f','f32le','-'],{maxBuffer:5000000})
  const x=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
  const rms=Math.sqrt(x.reduce((sum,y)=>sum+y*y,0)/x.length)
  for(let i=0;i<x.length;i++)x[i]=Math.tanh(.153*x[i]/rms)
  return x
 })
 const size=clips.reduce((n,c)=>n+c.length-xf,0), loop=new Float32Array(size+pad*2)
 let start=0
 for(const x of clips){
  for(let i=0;i<x.length;i++){
   const weight=Math.sin(Math.PI*.5*Math.min(1,i/xf,(x.length-1-i)/xf))
   loop[pad+(start+i)%size]+=weight*x[i]
  }
  start+=x.length-xf
 }
 loop.copyWithin(0,size,size+pad)
 loop.copyWithin(size+pad,pad,2*pad)
 regions.push([(offset+pad)/rate,(offset+pad+size)/rate])
 parts.push(Buffer.from(loop.buffer))
 offset+=loop.length
}
run(ff,['-y','-v','error','-f','f32le','-ar','48000','-ac','1','-i','pipe:0','-c:a','aac','-b:a','144k','-movflags','+faststart',dir+'orbit.m4a'],{input:Buffer.concat(parts)})
writeFileSync(dir+'orbit.json',JSON.stringify(regions))
console.log('Free camera audio bank, '+(offset/rate).toFixed(2)+' seconds, '+readFileSync(dir+'orbit.m4a').length+' bytes')
