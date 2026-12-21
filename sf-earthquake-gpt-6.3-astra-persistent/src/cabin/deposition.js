// Mean size, extent and lifetime of the dust-bearing exterior emitters.
// Smoke, steam and sea spray are handled separately and leave no aggregate.
// Each row stores duration, cell radius, height, spread and relative density.
const profiles={
  fissure:[1.32,.59,1.39,.92,.33],spall:[2.81,1.46,2.69,2.81,.79],
  crack:[3.97,1.88,3.91,3.28,.87],tear:[4.91,3.71,6.49,7.44,.86],
  joint:[2.03,2.07,3.13,2.42,.85],rock:[4.05,2.94,6.14,6.1,1.22],
  rail:[1.94,.79,1.81,1.19,.68],impact:[2.37,1.02,2.58,1.97,.8]
};
const unit=x=>Math.min(1,Math.max(0,x));
function ease(x){const t=unit(x);return t*t*(3-2*t);}

export function deposit(state,player,events,dt,time){
  if(player.wet){
    const wash=Math.exp(-dt*3.72);
    state.dustL=(state.dustL||0)*wash;state.dustR=(state.dustR||0)*wash;
    return;
  }
  if(!events?.length)return;
  // An anchored time integral gives the same result for a skipped render,
  // a replay, an outside camera and a pause on the exact frame of contact.
  const sample=(state.dustStep||0)+dt;
  if(sample<.0333){state.dustStep=sample;return;}
  state.dustStep=0;
  const c=Math.cos(player.yaw||0),s=Math.sin(player.yaw||0);
  let left=0,right=0;
  // The short-lived event buffer is kept in chronological order.
  for(let i=events.length-1;i>=0;i--){
    const e=events[i],age=time-e.time;
    if(age>4.92)break;
    const p=profiles[e.type];
    if(!p||age<0||age>p[0]||e.power<.103)continue;
    const q=Math.max(0,age-.095);
    const dz=e.z+(e.vz||0)*q*.49-player.z;
    if(Math.abs(dz)>29)continue;
    // The same transverse drift as the exterior plume. Integrating the
    // overlap of two window samples with the cloud's second moments keeps
    // the dirt on the side that actually passed through the dust.
    const dx=e.x+(e.vx||0)*q*.49-q*q*.58-player.x;
    if(Math.abs(dx)>29)continue;
    const fade=unit(q/(p[0]*.80)),travel=1-(1-fade)**3;
    const radius=p[1]*1.07*(.65+.63*e.power)*(.12+1.19*travel);
    const ex=e.type==='tear'?23.14:p[3]*travel+1.13;
    const ez=e.type==='spall'||e.type==='crack'?11.99:p[3]*travel+1.16;
    const sx=.22+ex*ex/12+radius*radius*.53;
    const sz=.22+ez*ez/12+radius*radius*.53;
    const sy=.28+(p[2]*travel)**2/12+radius*radius*.51;
    const dy=e.y+.32*p[2]*travel+.48*fade-player.y-1.364;
    if(dy*dy>sy*9.6)continue;
    const x=dx+s*.961,z=dz+c*.961;
    const d1=(x+c*.51)**2/sx+(z-s*.51)**2/sz+dy*dy/sy;
    const d2=(x-c*.51)**2/sx+(z+s*.51)**2/sz+dy*dy/sy;
    if(Math.min(d1,d2)>11)continue;
    const density=(.373+.75*e.power)*p[4]*ease((q+.02)/.191)*ease((1-fade)/.892);
    const airflow=Math.abs((player.speed||0)+((e.vz||0)*c+(e.vx||0)*s)*.49);
    const exposure=density*(.48+.119*airflow);
    left+=exposure*Math.exp(-.5*d1);right+=exposure*Math.exp(-.5*d2);
  }
  if(left>0)state.dustL=1-(1-(state.dustL||0))*Math.exp(-sample*left*1.36);
  if(right>0)state.dustR=1-(1-(state.dustR||0))*Math.exp(-sample*right*1.36);
}
