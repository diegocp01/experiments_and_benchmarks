import * as T from 'three';
import {V,batch,smooth,clamp,tau} from './kit.js';
import {loadGuest,axis,trunk,legs,restArm,reach,hand,handBasis,fingerAim} from './people.js';
import {shades,smartPhone,watch,cap,earrings} from './details.js';
import {footprints} from './ambient.js';
import {turnedSleeves} from './portrait.js';
import {groom} from './groom.js';
import {flute} from './champagne.js';

const {sin,cos}=Math;
function gaze(t,offset){
  const value=t*.294+offset;
  const f=value-Math.floor(value);
  return smooth(.19,.211,f)*(1-smooth(.215,.247,f));
}

// The hospitality façade is rotated 0.45 radian from the straight.
function bearing(g,progress) {
  const x=.900447*progress+.434966*14-g.root.position.x;
  const depth=.900447*14-.434966*progress+g.root.position.z;
  return -Math.atan2(x,depth);
}

function film(g,mats){
  shades(g,mats);turnedSleeves(g,mats);
  const phone=smartPhone(mats),clock=watch(mats);
  g.root.add(phone,clock);
  const lens=new T.PerspectiveCamera(55,16/9,.26,5000);
  // An offset crop keeps the straight in frame on the wide rear sensor.
  lens.setViewOffset(496,279,124,49.5,320,180);
  lens.name='Phone · wide lens';lens.position.set(-.005,.026,.012);
  lens.rotation.y=Math.PI;phone.add(lens);
  g.phoneCamera=lens;
  function update(t,carX,win){
    const shot=smooth(8.55,9.79,t)*(1-smooth(11.17,12.71,t));
    const press=smooth(10.02,10.47,t)*(1-smooth(10.68,11.07,t));
    const focus=1-smooth(20,71,Math.abs(carX));
    const look=-clamp(bearing(g,carX+2.5),-.96,1.04)*focus;
    const stage=sin(.63*t)*.04,breath=sin(1.71*t);
    const pitch=.387+.137*focus+.018*breath-.053*shot+.007*press;
    const yaw=.241-.223*look+stage+.048*shot;
    trunk(g,{lean:.148+.019*breath+.074*shot,turn:.028-.229*look-.197*shot,tilt:.194+.061*focus-.096*shot,breath:.006*breath,
      yaw:yaw*.49+.115,bend:.194*shot,roll:-.064+.015*sin(1.333*t),sway:.009*sin(t*.671)-.038*shot,
      lift:-.00065-.009*shot,look:.070-.061*shot,gaze:-.108-.065*look-.088*shot});
    legs(g,.072);
    const phoneQ=axis(pitch,yaw,.018*sin(2.5*t)+.006*cos(1.33*t));
    const centre=V(-.04+.162*sin(yaw)-.155*shot,1.447+.011*breath+.013*focus+.113*shot+(win?.13:0),.011+.372*cos(yaw)+.069*shot);
    const at=(x,y,z)=>V(x,y,z).applyQuaternion(phoneQ).add(centre);
    phone.position.copy(centre);phone.quaternion.copy(phoneQ);
    for(const [side,d] of [['Right',-1],['Left',1]]){
      const h=side+'Hand';
      const q=handBasis(g,side,V(-d*.29,.77,.92).applyQuaternion(phoneQ),V(0,1,-.1).applyQuaternion(phoneQ));
      const wrist=at(.107*d,-.004,.014).sub(g.rest[h+'Middle1'].clone().sub(g.rest[h]).applyQuaternion(q));
      reach(g,side,wrist,V(.269*d,-1,-.162));
      g.setQ(h,q,true);
      const rows=[['Index',.025,.055],['Middle',.008,.045],['Ring',-.011,.053],['Pinky',-.028,.068]];
      for(const [f,y,x] of rows){
        fingerAim(g,side,f,[at(.092*d,y,.027),at((x+.009)*d,y,.019),at((x-.017)*d,y+.001,.017)]);
      }
      const tap=d===-1?press:0;
      // Roll the thumb pad off the display, then onto the shutter at x=-71mm.
      fingerAim(g,side,'Thumb',[at(.082*d,.007,-.048),at((.061+.021*tap)*d,.004-.0019*tap,-.032+.00705*tap),
        at((.047+.00234*tap)*d,.009+.00041*tap,-.018-.01905*tap)]);
      if(d===-1){
        const fore=g.p.RightHand.clone().sub(g.p.RightForeArm).normalize();
        const out=V(-1,.09,0).applyQuaternion(phoneQ);
        const up=V().crossVectors(fore,out).normalize();
        clock.position.copy(g.p.RightHand).addScaledVector(fore,-.047);
        clock.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(up,fore).normalize(),up,fore));
        clock.rotateZ(-.198);
        clock.userData.tick(t);
      }
    }
    g.expressions(t,gaze(t,.013),.012,.21+.03*breath+(win?.36:0));
  }
  return update;
}


// Bring a relaxed palm up behind the stem. Model and grip share a target.
export function serveGlass(g,mats,side='Right') {
  const b=batch('Coupe · half glass',mats);
  flute(b,0,-.079,0,.175);
  const prop=b.finish(g.root),d=side==='Right'?-1:1,h=side+'Hand';
  return (x,y,z,twist=0)=>{
    prop.position.set(x,y,z);
    const local=(u,v,w)=>V(u,v,w).applyAxisAngle(V(0,1,0),twist).add(prop.position);
    const basis=handBasis(g,side,V(-d*.49,.31,.76).applyAxisAngle(V(0,1,0),twist),V(0,1,0));
    const wrist=local(.022*d,.001,.012).sub(deltaFrom(g,h,h+'Middle1').applyQuaternion(basis));
    reach(g,side,wrist,V(.53*d,-.7,-.54));
    g.setQ(h,basis,true);
    for(const [f,Y] of [['Index',.018],['Middle',-.002],['Ring',-.021],['Pinky',-.036]]){
      fingerAim(g,side,f,[local(.007*d,Y,.027),local(-.013*d,Y,.011),local(-.012*d,Y-.008,-.012)]);
    }
    fingerAim(g,side,'Thumb',[local(.014*d,.022,-.042),local(.002*d,.018,-.018),local(-.012*d,.012,-.006)]);
  };
}
function deltaFrom(g,a,b){return g.rest[b].clone().sub(g.rest[a])}

function waiter(g,mats) {
  const b=batch('Service · polished tray',mats);
  b.lathe('inox',0xa7a7a2,0,0,0,[[0,-.005],[.193,-.005],[.202,-.002],[.216,.016],[.214,.018],[.204,.015],[.188,.002],[0,.002]],28);
  b.torus('gold',0xd5bf8f,0,.016,0,.216,.0023,undefined,32);
  for(let i=0;i<5;i++){
    const a=tau*i/5;flute(b,.124*sin(a),.002,.124*cos(a),.189-i*.002);
  }
  const prop=b.finish(g.root);
  return (t,carX,win)=>{
    // Constant pace in the middle. The time integral of the ease ramp drives
    // both the root translation and the two stance phases, preventing skating.
    const start=1.02,duration=10.83,blend=.856,speed=.926;
    const u=clamp(t-start,0,duration);
    const ramp=v=>v*v*v/(blend*blend)*(1-v/(2*blend));
    const walk=smooth(0,blend,u)*(1-smooth(duration-blend,duration,u));
    const travel=(u<blend?ramp(u):u>duration-blend?duration-blend-ramp(duration-u):u-blend*.5)*speed;
    const phase=travel/.994;
    const step=Math.sin(phase*tau),bounce=Math.cos(phase*2*tau);
    g.root.position.x=-4.62+travel;
    g.root.rotation.y=Math.PI/2+.64*(1-walk);
    const breath=sin(t*2.2+.51);
    trunk(g,{lean:.047+.014*walk,yaw:.047*step*walk-.051,turn:.08+.195*cos(t*.9)+.22*(1-walk),tilt:.038+.09*cos(2*t),roll:.03,breath:.007*breath,
      sway:walk*.025*step,lift:-.0007-walk*(.024+.016*bounce),look:.072+.11*sin(1.73*t)});
    for(const [side,d] of [['Right',-1],['Left',1]]){
      const f=side+'Foot',q=side+'ToeBase',target=g.rest[f].clone();
      const cycle=(phase+(d===1?.5:0))%1,swing=clamp(2*cycle-1);
      const high=sin(Math.PI*swing)*walk;
      target.x*=.701-.155*walk;
      const stride=(cycle<.5?.2485-.994*cycle:-.2485+.497*smooth(0,1,swing))*walk;
      target.z+=stride;
      // Compensate the slight heel rise induced by the shoe's blend with
      // the calf. The stance sole stays on the marble throughout the step.
      const settle=1-smooth(0,.049,Math.min(cycle,1-cycle));
      target.y+=.093*high-.029*stride+.0051*walk*settle;
      reach(g,side,target,V(d*.05,0,1),false);
      g.setQ(f,axis(high*.43*cos(swing*Math.PI),d*.048,0),true);
      g.setQ(q,axis(.085*high));
    }
    const loc=V(.212,1.324+.004*breath-.014*bounce*walk,.364);
    prop.position.copy(loc);prop.rotation.z=.007*step;
    const wrist=loc.clone().add(V(.026,-.0644,-.114));
    reach(g,'Left',wrist,V(.413,-1,-.61));
    hand(g,'Left',V(-.169,.044,1),V(1,0,0),.048);
    fingerAim(g,'Left','Thumb',[
      loc.clone().add(V(.093,-.031,-.07)),loc.clone().add(V(.117,-.022,-.05)),loc.clone().add(V(.128,-.019,-.017))
    ]);
    restArm(g,'Right',-.52*walk*cos(phase*tau),.43);
    g.expressions(t,gaze(t,.609),.013,.29+.05*breath);
  };
}

function chat(t,phase) {
  const time=t+phase*6.43,gate=smooth(0,.33,sin(.89*time+.34*sin(time)));
  return gate*(.052+.166*Math.max(0,sin(18.63*time+.95*sin(9.31*time)))+.071*Math.max(0,cos(25.3*time)));
}

const positions=[
  ['luc',-.965,.389,Math.PI+.041],
  ['sara',-1.832,.385,Math.PI-.37],
  ['paul',-4.62,2.24,Math.PI/2],
  ['marc',-3.404,.52,Math.PI-.366],
  ['ana',1.783,.374,Math.PI-.98],
  ['leon',2.759,.532,Math.PI+1.14],
  ['ava',-.963,5.247,-1.09],
  ['oliver',-1.762,5.895,1.98]
];

function bystander(g,mats,seq) {
  const k=g.key, woman=['ana','ava','sara'].includes(k);
  if(k==='marc')cap(g,mats);
  if(woman)earrings(g,mats);
  if(k==='leon'||k==='ana'||k==='sara')shades(g,mats,k==='ana'?0x95563c:0x271710,k==='leon'?2:1);
  const standing=['leon','sara','oliver','ana'].includes(k);
  const raise=standing?serveGlass(g,mats,'Left'):null;
  const flip=['ava','leon'].includes(k)?-1:1;
  const ref=g.root.rotation.y,seed=seq*1.771,delay=.218*seq;
  return (t,carX,win)=>{
    const u=t+seed,breath=sin(u*1.72),notice=(1-smooth(14,83,Math.abs(carX+delay*4.6)));
    const track=clamp((Math.PI-ref)+bearing(g,-5.8+(carX+8.9)*notice),-1.17,1.17);
    const attentive=k==='sara'||k==='marc',inside=k==='ava'||k==='oliver';
    const follow=inside?.124*notice:attentive?.61+.36*notice:.79*notice;
    const relaxed=attentive?.014+.172*sin(.78*u):flip*.17+.086*sin(u*.819);
    const rotation=relaxed*(1-follow)+follow*track;
    const talking=chat(t,seq*.46)*(1-.9*notice);
    const celebrate=win?1:0;
    const gesturing=clamp(talking*5.5);
    trunk(g,{
      lean:.039+.013*breath+(attentive?.102:.063)*notice,
      yaw:.247*rotation,turn:.76*rotation+.045*sin(u*.85),tilt:.042+.034*cos(u*2.41)+.34*follow+.02*gesturing-lookUp(celebrate,u),
      roll:.033*sin(u*.61)-.047*flip,sway:.012*sin(u*.85),lift:-.0003+.001*celebrate*sin(t*5.02),breath:.007*breath,
      gaze:.091*rotation+.036*sin(Math.floor(u*1.52)),look:.051+.122*notice
    });
    legs(g,.031+.016*flip);
    if(raise){
      const cheers=win?.26*(.72+.24*sin(4.53*u)):0;
      raise(.112+.027*sin(.69*u),g.info.height*(.667+.043*(.5+.5*sin(.47*u)))+.008*breath+cheers,.337+.027*sin(.748*u),.032*rotation);
    }else restArm(g,'Left',.07*sin(u),.43);
    const point=attentive?smooth(.31,.96,notice):smooth(.19,.98,.52+.47*sin(u*.81));
    if(k==='marc'||k==='leon'||win){
      const raiseAmount=win?.81+.11*sin(5.742*u):point*(attentive?1:.38);
      const reachDist=(win?.30:.45)*raiseAmount;
      const aiming=!win&&attentive;
      const target=V(-.215-.073*raiseAmount,.943+raiseAmount*(win?1.14:.474),.08+reachDist);
      if(aiming)target.x+=.241*sin(track)*raiseAmount;
      reach(g,'Right',target,V(-.64,-1,-.31));
      if(aiming){
        const pointTo=V(.84*sin(track)*point,-1+.47*point,.31+point*(.81*cos(track)-.1));
        hand(g,'Right',pointTo,V(0,1,.5),.42+.33*point);
        const finger=g.p.RightHandIndex1;
        fingerAim(g,'Right','Index',[.043,.072,.095].map(v=>finger.clone().addScaledVector(pointTo,v)));
      }else{
        hand(g,'Right',V(-.07,1.50*raiseAmount-1,1),V(0,1,.5),.42-.11*raiseAmount);
      }
    }else restArm(g,'Right',.131*sin(u*.81),.69);
    g.expressions(t,gaze(t,seq*.17),talking+(win?.33*Math.max(0,sin(u*4.67)):0),.26+.11*sin(u*.6)+.26*celebrate);
  };
}

function lookUp(celebrate,u){return celebrate*(.098+.044*sin(6*u))}

export async function guests(mats,root) {
  const cast=await Promise.all(positions.map(([key])=>loadGuest(key)));
  const players=cast.map((actor,i)=>{
    const [k,x,z,yaw]=positions[i];
    actor.root.position.set(x,.0036,z);actor.root.rotation.y=yaw;
    if(k==='luc')actor.root.scale.setScalar(1.038);
    const animate=k==='luc'?film(actor,mats):k==='paul'?waiter(actor,mats):bystander(actor,mats,i);
    const hair=['luc','sara','ana','paul'].includes(k)?groom(actor,mats.breeze):null;
    return {actor,animate,hair};
  });
  root.add(...cast.map(g=>g.root));
  const floorShadows=footprints(root,cast);
  let filtered=0,last=-1;
  return {cast,update(t,x,win,distance,xs,view){
    if(xs?.length) {
      let w=0,centre=0;
      for(const d of xs){
        const a=Math.exp(-(d*d)/1436); w+=a;centre+=d*a;
      }
      if(w>.00012)x=centre/w;
    }
    const next=clamp(x,-132,132),dt=t-last;
    filtered=last<0||dt<0||dt>.2?next:filtered+(next-filtered)*(1-Math.exp(-dt*10));
    last=t;
    for(let i=0;i<players.length;i++){
      const {actor,animate,hair}=players[i];
      // Paul and the photographer contribute to the contact map even when the
      // active camera looks just past them. Paul also sets his own position.
      if(i===2||i===0)animate(t,filtered,win);
      actor.root.visible=distance<51&&(!view||view.sees(actor,i));
      if(!actor.root.visible)continue;
      const position=actor.root.position;
      const range=view?Math.hypot(position.x-view.eye.x,1.38-view.eye.y,position.z-view.eye.z)*view.factor:distance;
      if(hair)hair.visible=range<5;
      actor.level(range<(i===0?9:4.8)?0:range<18?1:2);
      if(i!==2&&i!==0)animate(t,filtered,win);
    }
    const lens=cast[0].phoneCamera;
    lens.visible=distance<11&&cast[0].root.visible&&(!view||view.seesPhone(cast[0],lens.parent));
    if(lens.visible)lens.updateWorldMatrix(true,false);
    floorShadows();
  }};
}
