// Tyre rubber in the material coordinates of the deck. Each skid sample
// belongs to one panel so its trace bends and falls with that piece.
import {clamp,smooth,STEP,rng} from '../math.js'
import {castGravel} from './debris.js'
import {sin,cos} from './scalars.js'
const {abs,min,max,sqrt}=Math
const capacity=3456
export function imprint(sim,a){
 if(abs(a.z-sim.player.z)>135||a.wet||!a.contact||abs(a.speed)<2.1)return
 const t=sim.time,weighted=abs(a.speed)
 let hand=a.control.hand
 for(let j=0;j<4;j++){
  const w=a.wheels[j],g=w.surface
  if(!w.contact||!g.ok)continue
  const pressure=clamp(w.force*a.inv/3,.28,1)
  let wear=max(w.slip,a.control.brake>.66?(a.control.brake-.66)*1.45:0,hand&&j>=2?1:0)
  if(j>1&&g.crack>.226&&weighted>5.2&&t-(w.kick||0)>.171&&abs(a.z-sim.player.z)<68){
   w.kick=t
   castGravel(sim,a,w,j,pressure)
  }
  if(wear<.123)continue
  let k=w.rubber??=( {t:-2,i:0,lane:0,x:0,u:0,len:0} )
  let x=g.local,u=g.v*STEP
  let dx=x-k.x,du=u-k.u,d=sqrt(dx*dx+du*du)
  if(t-k.t<.187&&g.i===k.i&&g.lane===k.lane&&d<2.3){
   if(d<.375)return
   const marks=sim.tracks
   let index=sim.imprintNumber++%capacity
   let record=marks[index]??={}
   record.i=g.i;record.lane=g.lane;record.x0=k.x;record.x1=x;record.u0=k.u;record.u1=u
   record.w=a.kind==='bike'?.076:a.kind==='bus'||a.kind==='truck'?.168:.119
   record.r=du/d;record.f=-dx/d;record.d=d;record.length=k.len;record.ink=clamp(wear*.97)*(.56+.44*pressure)
   k.len+=d
  }else k.len=0
  k.x=x;k.u=u;k.t=t;k.i=g.i;k.lane=g.lane
 }
}
