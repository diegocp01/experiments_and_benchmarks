import snapshots from '../research/official/snapshots.json'
export const teams=[
  {id:'SpaceXAI',name:'SpaceXSI',short:'SpaceXSI',icon:'grok',color:'#090a0c',paint:'#0d0e11',stripe:'#aeb4bb',ink:'#ffffff',num:'04',x:-5.35},
  {id:'Google',name:'Google DeepMind',short:'DeepMind',icon:'deepmind',color:'#ffcc31',paint:'#ffb600',stripe:'#1755ec',ink:'#111c32',num:'03',x:-2.68},
  {id:'Anthropic',name:'Anthropic',short:'Anthropic',icon:'anthropic',color:'#ff7047',paint:'#ff4819',stripe:'#ffd7ab',ink:'#131118',num:'01',x:0},
  {id:'OpenAI',name:'OpenAI',short:'OpenAI',icon:'openai',color:'#ffffff',paint:'#f8f9fb',stripe:'#23262b',ink:'#090a0d',num:'02',x:2.68},
  {id:'Meta',name:'Meta',short:'Meta',icon:'meta',color:'#5899ff',paint:'#0050f0',stripe:'#65d9ff',ink:'#ffffff',num:'05',x:5.35},
]
export const months='January February March April May June July August September October November December'.split(' ')
export const mix=(a,b,t)=>a+(b-a)*t, sat=t=>Math.max(0,Math.min(t,1)), ease=t=>(t=sat(t),t*t*(3-2*t))
export const distance=t=>47*t+2.15*Math.sin(1.27*t)+2.95*Math.sin(.71*t)-46.5*(1-Math.exp(-.56*t))
export const gateTime=i=>6*i+(i===11?5.78:4.56)
export const gates=months.map((_,i)=>distance(gateTime(i))+2.60)
const frames=[
// Featured Arena releases. Each entry is [time in section, publication index].
// Hold each month-end result through the gate. Timings are editorial.
[[0,0],[1.4,4],[3.9,9]],
[[.75,11],[1.65,13],[2.5,15],[3.28,16],[4.07,20]],
[[.65,23],[1.55,24],[2.85,25],[4,28]],
[[.42,29],[1.4,33],[2.04,35],[2.95,37],[4.06,41]],
[[.45,42],[1.6,47],[2.32,49],[3.44,50],[4.1,51]],
[[.68,53],[1.46,55],[2.84,56],[4.1,61]],
[[.7,63],[1.1,64],[1.65,65],[2.1,66],[2.68,71],[3.25,74],[3.77,76],[4.24,80]],
[[.54,84],[1.2,85],[1.95,87],[2.6,88],[3.42,89],[4.17,93]],
[[.45,96],[.98,98],[1.9,99],[2.46,101],[2.94,103],[3.64,105],[4.29,113]],
[[1.0,119],[2.34,122],[4.06,126]],
[[.85,130],[1.83,133],[2.55,134],[3.13,135],[4.03,137]],
[[.5,138],[1.22,139],[1.95,141],[2.3,141+0.5],[2.85,142],[3.7,143],[5.25,144]]
]
const all=snapshots.flatMap(({labs,time},i)=>['xai','google','anthropic','openai','meta'].map((id,j)=>labs[id]?{
  index:i===141?141.5:i===0||i>=141?i:i+1, lab:teams[j].id, at:time, ...labs[id]
}:null).filter(Boolean))
const keyframes=frames.flatMap((month,i)=>month.map(([t,index])=>{
 const rec=all.filter(r=>r.index===index),rows=teams.map(team=>rec.find(r=>r.lab===team.id))
 if(!rec.length||rows.filter(Boolean).length<(index>=37?5:4))throw Error('Incomplete release '+index)
 const scores=rows.map(r=>r?.rating??null), lead=Math.max(...scores)
 const gaps=scores.map(s=>s==null?29: .082*(lead-s))
 return {at:i*6+t,index,rows,scores,gaps,date:rec[0].at.slice(0,10),order:[0,1,2,3,4].sort((a,b)=>scores[b]-scores[a])}
}))
export const results=frames.map(m=>keyframes.find(k=>k.index===m.at(-1)[1]))
// Smooth distance curves. The checkpoints constrain absolute track locations and
// the interim race releases constrain passes. Between observations the cars
// need time to change speed. Stop the slope of a gap at local extrema, not
// the vehicle velocity. All longitudinal coordinates remain in metres.
const curves=teams.map((team,j)=>{
 const knots=[[0,0]]
 function mark(t,index){
  const frame=keyframes.find(k=>k.index===index)
  knots.push([t,frame.gaps[j]])
 }
 for(let m=0;m<12;m++){
  if(m===1)mark(7.8,11)
  if(m===2)mark(13.13,24)
  if(m===3&&j!==4)mark(20.33,37)
  if(m===4)mark(25.85,49)
  if(m===5){mark(30.3,55);mark(33.09,56)}
  if(m===6){
   if(j===0)mark(37.67,63)
   mark(38.04,66)
   if(j===2||j===3)mark(38.72,71)
  }
  if(m===7)mark(44.44,88)
  if(m===8){mark(49.98,99);if(j===2||j===3)mark(50.74,103)}
  if(m===9)mark(56,122)
  if(m===10){mark(60.94,130);mark(62.01,133)}
  if(m===11){mark(67.81,141);mark(69.6,143)}
  if(j===4&&m<3)continue
  if(m===3&&j===4){knots.push([18.04,29.7]);mark(21.65,37)}
  knots.push([gateTime(m)-.09,results[m].gaps[j]])
  knots.push([gateTime(m)+.74,results[m].gaps[j]])
 }
 const slopes=knots.map(([t,g],i)=>{
  if(!i||i===knots.length-1)return 0
  const [a,b]=knots[i-1],[c,d]=knots[i+1]
  const v=(g-b)/(t-a),w=(d-g)/(c-t)
  return v*w<=0?0:2*v*w/(v+w)
 })
 return t=>{
  let i=0
  while(i<knots.length-1&&knots[i+1][0]<=t)i++
  const [a,x]=knots[i]
  if(i===knots.length-1)return x
  const [b,y]=knots[i+1],u=sat((t-a)/(b-a))
  return mix(x,y,ease(u))+(b-a)*u*(1-u)*((1-u)*slopes[i]-u*slopes[i+1])
 }
})
export function state(t){
 const m=Math.min(11, Math.floor(t/6)),f=t-m*6
 let i=0
 while(i<keyframes.length-1&&keyframes[i+1].at<=t)i++
 const a=keyframes[i],b=keyframes[i+1]||a
 const span=Math.max(.001,Math.min(b.at-a.at,1.18))
 const u=ease(1+(t-b.at)/span), present=u>=.5?b:a
 const d=distance(t)
 const pack=teams.map((team,j)=>{
  const entry=ease((t-18.04)/3.21)
  let x=team.x+.19*Math.sin(.98*t+j*.91)+.16*Math.sin(t*.61+3.7*j)+.63*Math.sin(t*.73)
  if(j===4)x+=(1-entry)*2.2
  let gap=curves[j](t)
  return {team,idx:j,x,s:d-gap,gap,show:j!==4||t>18.04,row:present.rows[j]}
 })
 return {t,m,f,d,pack,present,leader:present.order[0],result:results[m]}
}
