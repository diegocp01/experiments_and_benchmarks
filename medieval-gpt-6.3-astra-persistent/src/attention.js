import {shots,relative,flare,storms,arc} from './score.js';
import {mod,sin,cos,atan2,hypot,smooth,phase,clamp} from './math.js';

// Individual fixations have a short acquisition, a dwell and a relaxed
// release. A nearby flash interrupts a fixation. The shoulders follow the
// gaze and a much faster reflex lowers the head on contact.
export function attention(person,m,t){
 const {id,seed,style}=person,[x,y,z]=m.point;
 const patrol=style==='watch',run=m.speed>2.1;
 const beat=mod((t/80)*(14+id%8)+seed,1);
 const fix=smooth(.04,.118,beat)*(1-smooth(.396,.593,beat));
 const target=sin(phase(t,4+id%5)+seed*19.21);
 const search=(patrol?.88:run?.346:.569)*target*fix;
 let yaw=search,nod=.06*fix*cos(seed*37.35+phase(t,8)),flinch=0,focus=0;
 const latency=.093+.149*(.5+.5*sin(5.13*seed));
 for(let i=0;i<shots.length;i++){
  const e=shots[i],age=relative(t,e.land)-latency;
  if(age< -1.51||age>2.811)continue;
  const ax=e.to[0]-x,az=e.to[2]-z,ay=e.to[1]-y-1.617;
  const dist=hypot(ax,ay,az);
  if(dist>52)continue;
  const delta=atan2(ax,az)-m.angle;
  const bearing=atan2(sin(delta),cos(delta));
  const visible=1-smooth(1.49,2.97,Math.abs(bearing));
  const turn=smooth(-1.28,-.88,age)*(.22+.78*visible)*(1.-smooth(1.29,2.53,age));
  const alert=turn*(1-smooth(9,52,dist))*(patrol?.997:.71);
  flinch=Math.max(flinch,smooth(-.139,.058,age)*(1-smooth(.112,.914,age))*(e.water?.387:1)*(1-smooth(5,31,dist)));
  if(alert<=focus)continue;
  yaw=search*(1-alert)+alert*clamp(bearing,-.997,.997);
  nod=-alert*clamp(atan2(ay+Math.max(0,-age)*13,.1+hypot(ax,az)),-.32,.77);
  focus=alert;
 }
 // Camp hands lower their cups when the thunder sounds. Sentries nearest a
 // gust of heat turn aside and raise a forearm before looking back.
 let recoil=0;
 if(person.camp){
  for(const s of storms){
   const range=hypot(x-s.place[0],z-s.place[2]);
   const age=relative(t,s.time+.794)-latency;
   const sound=smooth(0,.112,age)*(1-smooth(.173,1.25,age));
   flinch=Math.max(flinch,sound*(1-smooth(8,79,range))*.91);
  }
  const f=person.blaze;
  if(f){
   const distance=hypot(x-f.p[0],z-f.p[2]);
   const heat=flare(t-latency-.16,f.seed);
   recoil=smooth(.88,1.164,heat)*(1-.42*smooth(2.7,6.4,distance));
   yaw+=((id%2?1:-1)*.69*recoil-yaw*.58)*(1-focus);
   nod+=(-.322+.539*recoil)*(1-focus);
  }
 }
 // A tower lookout sees a heavy stone rising over the nearer wall.
 // The eyes lead the turn. Update the fixation along the actual arc
 // until the guard has to duck behind his shield.
 let stone=null,follow=0,eyes=0;
 if(patrol&&person.role==='guard'&&y>14){
  for(const e of shots){
   if(e.power<1.7||!e.source||e.water)continue;
   const dt=relative(t,e.launch);
   if(dt<.7||dt>e.flight)continue;
   const d=hypot(e.to[0]-x,e.to[1]-y-1.61,e.to[2]-z);
   if(d>20)continue;
   const p=arc(e,e.source,dt);
   const a=atan2(p[0]-x,p[2]-z)-m.angle;
   const bearing=atan2(sin(a),cos(a));
   const alert=(1-smooth(1.693,2.37,Math.abs(bearing)))*(1-smooth(12,20,d));
   const acquire=dt-.734-latency;
   const release=1-smooth(-.782,-.29,dt-e.flight);
   const intent=alert*release;
   eyes=intent*smooth(-.106,.044,acquire);
   if(!eyes)continue;
   stone=p;
   follow=intent*smooth(.008,.569,acquire);
   yaw+=(clamp(bearing,-1.555,1.555)-yaw)*follow;
   focus=Math.max(focus,eyes);
  }
 }
 return {yaw,nod,flinch,focus,recoil,stone,follow,eyes};
}
