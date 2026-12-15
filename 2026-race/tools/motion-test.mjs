import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({entryPoints:['src/timing.js'],write:false,bundle:true,platform:'node',format:'esm'})
let {state,gateTime,results,gates}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const dt=1/120,order=results.map(()=>[]),models=new Set()
let minSpacing=1e4,maxAccel=0,top=0,v0,s0
for(let i=0;i<=72*120;i++){
 const t=i*dt,s=state(t)
 const velocities=s.pack.map((obj,j)=>s0?(obj.s-s0.pack[j].s)/dt:0)
 for(const a of s.pack){
  if(!a.show)continue
  if(a.row&&i%2===0)models.add(a.row.model)
  for(const b of s.pack){
   if(!b.show||a.idx===b.idx||Math.abs(a.s-b.s)>5.4)continue
   minSpacing=Math.min(minSpacing,Math.abs(a.x-b.x))
  }
  if(i>1){
   maxAccel=Math.max(maxAccel,Math.abs(velocities[a.idx]-v0[a.idx])/dt)
   top=Math.max(top,velocities[a.idx])
   assert(velocities[a.idx]>0)
  }
  gates.forEach((line,k)=>{
   const before=s0?.pack[a.idx].s??-5
   if(before+2.6<line&&line<=a.s+2.6)order[k].push([a.idx,t+dt*(line-2.6-a.s)/(a.s-before)])
  })
 }
 v0=velocities;s0=s
}
assert.equal(models.size,41)
assert(minSpacing>2.1)
assert(maxAccel<1.6*9.81)
order.forEach((list,k)=>{
 list.sort((a,b)=>a[1]-b[1])
 const rank=results[k].order.filter(id=>results[k].rows[id])
 if(k<11)assert.equal(list.length,rank.length)
 assert.equal(list[0][0],rank[0]);assert(Math.abs(list[0][1]-gateTime(k))<.003)
 assert.deepEqual(list.map(v=>v[0]),rank.slice(0,list.length))
})
console.log('Physical gate crossing sequences verified at 120 Hz. All 41 models shown at 60 fps.')
console.log({minSideBySideCenterSpacingMetres:minSpacing,peakLongitudinalG:maxAccel/9.81,peakSpeedKmh:top*3.6})
