import {build} from 'esbuild'
const {outputFiles}=await build({entryPoints:['src/timing.js'],write:false,bundle:true,platform:'node',format:'esm'})
let {state}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
let incr=1/120
for(let j=0;j<5;j++){
 let a=Array.from({length:8641},(_,i)=>state(i*incr).pack[j])
 let v=a.map((c,k)=>k===0?0:(c.s-a[k-1].s)*120)
 let peak=[]
 for(let i=2;i<v.length;i++){
  let acc=(v[i]-v[i-1])*120/9.81
  if(!a[i].show)continue
  peak.push([acc,i/120])
 }
 peak.sort((a,b)=>Math.abs(b[0])-Math.abs(a[0]))
 let worst=[],rest=peak
 while(worst.length<5&&rest.length){let p=rest[0];worst.push(p.map(x=>+x.toFixed(2)));rest=rest.filter(x=>Math.abs(x[1]-p[1])>.9)}
 console.log(j,Math.max(...v).toFixed(1),worst)
}
