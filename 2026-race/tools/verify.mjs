import {build} from 'esbuild'
import assert from 'node:assert/strict'
import fs from 'node:fs'
let script=await build({stdin:{contents:"export * from './src/timing'; export * from './src/track';export * from './src/camera';export {PerspectiveCamera, Vector3} from 'three'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false})
const {state,results,gateTime,teams,path,pt,compose,PerspectiveCamera,Vector3}=await import('data:text/javascript;base64,'+Buffer.from(script.outputFiles[0].contents).toString('base64'))
const checkpoints=JSON.parse(fs.readFileSync('research/official/monthly.json'))
const ids=['xai','google','anthropic','openai','meta']
const stats=[],models=new Set()
for(let i=0;i<12;i++){
 const st=state(gateTime(i)),check=checkpoints[i]
 assert.equal(st.present.date,check.date)
 const order=st.pack.filter(x=>x.show).sort((a,b)=>a.gap-b.gap)
 order.forEach((c,j)=>{
  const correct=check.labs[ids[c.idx]]
  assert.equal(c.row.score,correct.score)
  assert.equal(c.row.model,correct.model)
  assert.equal(correct.rank,j+1)
  assert.equal(Math.round((c.gap/.082+c.row.rating)*10),Math.round(order[0].row.rating*10))
 })
 console.log(st.present.date,order.map(c=>c.team.short+' '+c.row.score).join(' · '))
}
const cam=new PerspectiveCamera(42,16/9,.075,560)
let prev,minimum=100,nearest=100,bad=[],lastCut,a=0
for(let i=0;i<=72*120;i++){
 const st=state(i/120)
 const {cut}=compose(cam,st)
 let best=1000,peak=0,t=st.t
 st.pack.filter(x=>x.show).forEach(c=>{
  const p=pt(c.s,c.x,.5),angle=path(c.s).yaw
  const local=cam.position.clone().sub(p).applyAxisAngle(new Vector3(0,1,0),-angle)
  const offset=Math.hypot(Math.max(0,Math.abs(local.x)-1),Math.max(0,Math.abs(local.z)-2.64),Math.max(0,Math.abs(local.y)-.56))
  if(offset<nearest&&cut!==7)nearest=offset
  const proj=p.project(cam)
  if(proj.z<1&&proj.z>0)best=Math.min(best,Math.hypot(proj.x,proj.y))
  if(c.row)models.add(c.row.model)
  if(prev)minimum=Math.min(minimum,(c.s-prev.pack[c.idx].s)*120)
 })
 if(best>.57||nearest<.08)bad.push([t,best,nearest])
 if(lastCut!==cut){stats.push({cut,worst:0,peak:0,at:0});lastCut=cut}
 if(stats.at(-1).worst<best){stats.at(-1).worst=best;stats.at(-1).at=t}
 prev=st
}
console.log({minimum,nearest,models:models.size},bad.length,bad.slice(0,4),bad.slice(-4))
console.log(stats.map(({cut,worst,at})=>[cut,+worst.toFixed(2),+at.toFixed(2)]))
const all=new Set(JSON.parse(fs.readFileSync('research/official/snapshots.json')).flatMap(x=>Object.values(x.labs).filter(Boolean).map(l=>l.model)))
assert.deepEqual(all,models)
assert(minimum>0)
assert(nearest>.05)
