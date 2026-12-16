// Pose an observer from a fixed pair of shoe contacts. Every matrix maps
// rest-space coordinates to deformed mesh space, so hand-held objects can
// be constrained before solving the elbows, regardless of the view.
import {Vector3,Quaternion,Euler} from 'three';
import {clamp,smooth,mix,bell} from './math.js';
import {looseHat} from './hat.js';
import {getState} from './flight.js';
import {recoverySteps,resonator,bake,pressureAt,texturePressure,propagation,windAt} from './response.js';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),Q=()=>new Quaternion(),A=a=>V(...a);
const up=V(0,1,0),pi=Math.PI;
const setEuler=(q,x,y,z)=>q.setFromEuler(new Euler(x,y,z,'YXZ'));
function place(b,anchor,point,q) {
 b.quaternion.copy(q);
 b.position.copy(anchor).applyQuaternion(q).negate().add(point);
}
const fromBone=(out,b,rest)=>out.copy(rest).applyQuaternion(b.quaternion).add(b.position);
const axis=V(),bend=V(),elbow=V(),q=Q(),normal=V(),wanted=V();
function limb(def){
 const a=A(def.a),b=A(def.b),c=A(def.c);
 const link1=b.clone().sub(a),link2=c.clone().sub(b),ray=c.clone().sub(a).normalize();
 const axis1=link1.clone().normalize(),axis2=link2.clone().normalize();
 const pole=link1.clone().addScaledVector(ray,-link1.dot(ray)).normalize();
 const lengths=[link1.length(),link2.length()];
 return {...def,a,b,c,pole,axis1,axis2,lengths};
}
function solve(chain,bones,S,T,root,free=0) {
 const {i,a,b,axis1,axis2,pole,lengths:[l,r]}=chain;
 const length=axis.subVectors(T,S).length();
 if(length<.001)return 0;
 axis.multiplyScalar(1/length);
 bend.copy(pole).applyQuaternion(root);
 bend.x+=free;
 bend.addScaledVector(axis,-bend.dot(axis));
 if(bend.lengthSq()<.001)bend.crossVectors(up,axis);
 bend.normalize();
 const reach=clamp(length,Math.abs(l-r)+.004,l+r-.0009);
 const x=(reach*reach+l*l-r*r)/(2*reach),y=Math.sqrt(Math.max(0,l*l-x*x));
 elbow.copy(S).addScaledVector(axis,x).addScaledVector(bend,y);
 const align=(bone,start,where,old,p2)=>{
    normal.copy(old).applyQuaternion(root);
    wanted.subVectors(p2,where).normalize();
    q.setFromUnitVectors(normal,wanted).multiply(root);
    place(bones[bone],start,where,q);
 };
 align(i,a,S,axis1,elbow);
 align(i+1,b,elbow,axis2,T);
 return Math.max(0,length-reach);
}
const joint=V(),tip=V(),a=V(),b=V(),c=V(),z=V(),rot=Q(),rot2=Q(),rot3=Q();
const pelvis=V(0,.865,0),waist=V(0,.963,0),neck=V(0,1.487,-.012),hairTie=V(0,1.65,.058);
const kit=V(.022,1.639,-.211),strap=V(.02,1.636,-.203);

export function makeBodyAnimator(rig,index){
 const {frame,bones,pose,filming,photo,kid,height,limbs}=rig;
 const {x,y,z:fieldZ}=frame.position;
 const p=propagation(x,y+height*.91,fieldZ);
 const phase=rig.phase+.737*index+Math.sin(index*1.74);
 const end=x>80,sign=fieldZ<0?-1:1;
 // A photographer steadies the lens. A second person tucks a phone against
 // their chest. One turns aside and a bystander shields their hearing.
 const trait=end?[
   [.76,.53,.062,.26,.33,1.03], [.716,.31,.136,.83,.11,.78],
   [1.07,1.24,.107,.14,.68,1.22], [.42,.38,.32,.68,.51,.71],
   [.89,.68,.214,.112,.52,.92]
 ][index-13]??[1,1,.1,.53,.2,1]:[1,1,.07,.53,.2,1];
 const [fold,depth,latency,watch,turn,reset]=trait;
 const offset=(end?.53*sign:0)+Math.sin(phase+.38)*(end?.117:.19);
 frame.rotation.y=(sign===-1?pi:0)+offset;
 const local=frame.quaternion.clone().invert();
 const arms=limbs.arms.map(limb),legs=limbs.legs.map(limb);
 // Recovery step in the direction of the local burst. The other foot
 // stays planted. Take the weight over the support leg before lifting,
 // land the shoe once, and continue the motion over the new stance.
 const notes=recoverySteps[index];
 let footwork=null;
 if(notes){
    const [latency,stride,time,clear]=notes;
    const wind=windAt(p.wash+.416,p),dir=V(wind.x,0,wind.z).normalize().applyQuaternion(local);
    const sign=Math.sign(dir.x)||1;
    const stepLeg=legs[sign<0?0:1];
    const heel=stepLeg.c.clone();
    const offset=dir.multiplyScalar(stride);
    footwork={start:p.wash+latency,duration:time,clear,offset,side:sign,heel,stepLeg,az:-sign*.18};
    rig.footwork=footwork;
 }
 const step=V(),moving=V(),targetLeg=V(),onGround=V();
 const smoothTilt=resonator(3.9,.85),smoothYaw=resonator(3.71,.8);
 const chestPitch=resonator(2.66,.76),chestYaw=resonator(2.49,.83);
 const spine=resonator(3.21,.62),knees=resonator(2.55,.79);
 const catchUp=resonator(5.03,.54),follow=resonator(5.87,.66);
 const sway=resonator(2.06,.48),tuck=resonator(2.83,.8);
 const hairX=resonator(2.93,.29),hairZ=resonator(2.69,.24),strapX=resonator(1.84,.23),strapZ=resonator(1.53,.27);
 const response=.085+.086*(.5+.5*Math.cos(phase*2.73));
 const sensitivity=(photo?.57:kid?1.19:1)*(.88+.21*Math.cos(phase));
 const squint=pose==='ears'||pose==='shade';
 const style=filming?(photo?.18:.39):.72;
 const v={},jet={},wind=V();
 const get=bake(['followYaw','followPitch','bend','twist','crouch','roll','reflex','jolt','lower','hairX','hairZ','strapX','strapZ','windX','windZ','bow','reach','cover','gust'],t=>{
   const age=t-p.sound;
   const jetTime=t+(filming?.044:-.061)-.039*Math.cos(phase);
   getState(jetTime,jet);
   windAt(t,p,v);
   const gust=clamp(v.gust);
   const resistance=windAt(p.wash+(t-p.wash-latency)/reset,p).gust;
   wind.set(v.x,v.y,v.z).applyQuaternion(local);
   const dx=jet.x+1.26-x,dz=(fieldZ-jet.z)*sign,dy=jet.y+2.46-height*.91-y;
   const h=Math.hypot(dx,dz);
   // At the short end, the operator can tilt back but doesn't pivot on
   // planted feet through 180 degrees. The gaze breaks as it leaves view.
   const yaw=end?sign*Math.atan2(-Math.min(dx,-.2),Math.abs(dz)+8*smooth(-43,-6,dx))-offset:
     -Math.atan2(sign*dx,Math.max(3,dz))-offset;
   const track=end?smooth(.081*watch,.48+.43*watch,age):0;
   const check=smooth(.58+latency,1.66+latency,age)*smooth(4.3,2.4,age);
   const glance=smooth(2.83+watch,4.28+watch,age);
   const after=smooth(4.78+.42*turn,5.87+.64*turn,age);
   // One person reviews the recording, one continues to pan, the others
   // glance sideways as they come out of their crouch. Their feet stay put.
   const viewer=index===13,folding=index===15,reframe=index===14;
   let lookBack=glance*(reframe?1.67:folding?1.16:viewer?1.26:1.33);
   let review=viewer?after:folding?.84*after:.0;
   let yawGoal=sign*(-.66*turn-.32*track-lookBack+.17*check)+.092*Math.sin(phase+t*.83);
   let pitchGoal=.138+.24*watch-check*(photo?.52:.73)+glance*(photo?.049:.118);
   yawGoal=mix(yawGoal,sign*(-.91-.13*Math.sin(phase+t*1.38)),review);
   pitchGoal=mix(pitchGoal,-.634+.043*Math.cos(t*1.8+phase),review);
   const aimYaw=mix(yaw,yawGoal,track);
   const aimPitch=mix(clamp(Math.atan2(dy,h),-.14,filming?1.18:1.08),pitchGoal,track);
   const start=age-response;
   const shock=sensitivity*p.pressure*smooth(0,.058,start)*Math.exp(-Math.max(0,start)*4.55);
   const breath=Math.sin(phase+t*(1.61+.23*Math.sin(index)))+.27*Math.sin(t*2.76+phase);
   const tremor=pressureAt(t,p)*texturePressure(age+.002*Math.sin(index),p);
   const jolt=catchUp(shock*.68+tremor*.059);
   const rush=resistance*(.9+.12*Math.cos(phase));
   const brace=clamp(rush*(1+.15*Math.sin(t*15.81+phase)),0,1.24);
   const readiness=smooth(-1.54,-.12,age)*smooth(.95,.2,age)*(.5+.5*Math.sin(phase));
   const crouch=knees(.0057+.0019*breath+.006*readiness+.159*shock+(end?.242*depth:.119)*brace*(.89+.2*Math.sin(phase)));
   const recoil=spine(-.328*shock-(end?.514*fold:.212)*brace-.033*readiness);
   const roll=sway(.027*Math.sin(phase+.711)+.008*breath+.143*shock*Math.sin(phase)+.0064*wind.x*brace);
   const hatReaction=index===17?smooth(1.36,1.87,age)*smooth(4.19,3.29,age):0;
   const yawNow=smoothYaw(mix(aimYaw,1.39-offset,hatReaction)+(filming?.004:.029)*Math.sin(phase+t*1.23));
   const pitch=smoothTilt(aimPitch+hatReaction*(.24-.41*smooth(1.84,2.62,age))-.157*brace*photo+.007*breath-(.38+.32*style)*shock-(end?.53*fold:.28)*brace);
   const bend=chestPitch((filming?-.047:-.026)+.283*aimPitch+.008*breath)+recoil;
   const twist=chestYaw(clamp(mix(aimYaw,1.38-offset,hatReaction)*(filming?.695:.527),-1.03,1.03));
   const bounce=follow(tremor*.029+jolt*.313+.013*brace*Math.cos(phase+t*14));
   const protect=reframe?(.42*track+.49*check)*(1.-glance):viewer?
    .87*track-.15*glance+.02*review:folding?.94*track-.32*glance+.16*review:0.;
   const lower=tuck(clamp(.42*shock+(end?(photo?.76:.99):style*.32)*brace
        +(end?protect:0)+.022*breath));
   const cover=squint?1:(pose==='watch'?smooth(-.7,.24,age)*smooth(3.94,2.32,age):0);
   return [yawNow,pitch,bend,twist,crouch,roll,jolt,bounce,lower,
     hairX(wind.x*.052+roll*.71),hairZ(-wind.z*.043-bend*.42),
     strapX(.036*wind.x-roll*1.42),strapZ(-.031*wind.z+recoil*.47),
     wind.x,wind.z,recoil,.0034*breath+.014*readiness,cover,gust];
 });
 const r={},eye=V(),device=photo?kit:V(0,1.631,-.45);
 const chest=photo?V(.037,1.282,-.291):V(.001,1.218,-.369);
 function update(t,wall){
    get(t,r);
    const breath=Math.sin(wall*2.96+phase);
    const w=rig.body.material.userData.cloth;
    w.set(r.windX,r.windZ,wall+.17*phase);
    const cloth=rig.body.material.userData.folds;
    cloth.set(r.crouch,r.bend,r.lower,r.gust);
    // A blink at pressure arrival is quicker than the following
    // squint. Vary the idle rhythm, response and recovery per observer.
    const expression=rig.body.material.userData.facePose;
    const lid=bell(t-p.sound-response-.056,.069);
    const blink=Math.pow(Math.max(0.,Math.cos(phase+t*(1.31+.43*style))),144.);
    expression.x=clamp(blink+lid+.62*r.gust+.14*Math.max(0.,r.followPitch),.021,.99);
    expression.y=clamp(.052+.51*r.reflex+.37*r.gust+.047*breath);
    const hipLean=-.642*r.crouch+.024*r.bow;
    let recovery=0;
    if(footwork){
      const {start,duration,clear,offset,side,heel,stepLeg,az}=footwork;
      const age=(t-start)/duration,phase=clamp(age),advance=smooth(0,1,phase);
      const arc=Math.sin(pi*phase)**2;
      const load=smooth(-.54,.18,age)*(1-smooth(.26,1.47,age));
      moving.copy(stepLeg.c).addScaledVector(offset,advance);
      moving.y+=clear*arc;
      heel.copy(moving);
      place(bones[stepLeg.footIndex],stepLeg.c,moving,setEuler(rot,-.17*arc*Math.cos(pi*phase),advance*az,0));
      step.copy(offset).multiplyScalar(.55*smooth(-.1,1.47,age));
      step.x-=.044*side*load;
      recovery=.038*load+.041*bell(age-1.2,.31);
    }
    // Transfer weight through the pelvis with two independently constrained shoes.
    a.copy(pelvis);a.y-=r.crouch;a.z-=hipLean;
    a.x+=.023*Math.sin(phase+t*.81)-.072*r.roll+.023*r.twist;
    if(footwork){
      a.add(step);
      a.y-=recovery;
    }
    {
      // Reach limit at the ankle defines the highest admissible pelvis.
      const q=setEuler(rot,.23*r.bend,.262*r.twist,.095*r.roll);
      for(const ch of legs){
        const toe=ch===footwork?.stepLeg?footwork.heel:ch.c;
        targetLeg.subVectors(ch.a,pelvis).applyQuaternion(q);
        onGround.addVectors(targetLeg,a).sub(toe);
        const longest=ch.lengths[0]+ch.lengths[1]-.004;
        const room=Math.sqrt(Math.max(0,longest**2-onGround.x**2-onGround.z**2));
        a.y-=Math.max(0,onGround.y-room);
      }
    }
    place(bones[0],pelvis,a,setEuler(rot,.23*r.bend,.262*r.twist,.095*r.roll));
    fromBone(b,bones[0],waist);
    b.y+=r.reach*.35;
    place(bones[1],waist,b,setEuler(rot,r.bend,r.twist,r.roll));
    fromBone(c,bones[1],neck);
    c.y-=.018*r.reflex;
    rot.copy(bones[1].quaternion).invert();
    setEuler(rot2,r.followPitch-.09*r.reflex,r.followYaw,.014*Math.cos(phase+t*1.174)+.26*r.roll);
    rot.multiply(rot2);
    const diff=2*Math.acos(clamp(Math.abs(rot.w),0,1));
    if(diff>1.05)rot.slerp(new Quaternion(),1-1.05/diff);
    rot.premultiply(bones[1].quaternion);
    place(bones[2],neck,c,rot);
    if(rig.style==='bucket'){
      if(rig.hatFlight&&t>=rig.hatFlight.release)rig.hatFlight.update(t);
      else {
        bones[18].quaternion.copy(bones[2].quaternion);
        bones[18].position.copy(bones[2].position);
      }
    }
    // Weighted camera and phone inertia. Keep both wrists attached while
    // lowering the device away from the face to shield it in the dust.
    fromBone(eye,bones[2],device);
    eye.y-=.03*r.jolt;eye.z-=.016*r.lower;
    fromBone(b,bones[1],chest);
    eye.lerp(b,r.lower);
    setEuler(rot2,photo?-.42:-.689,.073*Math.sin(phase),-.061*Math.cos(phase)).premultiply(bones[1].quaternion);
    setEuler(rot3,-.27*r.jolt+.0035*breath,.014*r.reflex,.128*r.jolt);
    rot.copy(bones[2].quaternion).slerp(rot2,r.lower).multiply(rot3);
    place(bones[12],device,eye,rot);
    fromBone(a,bones[2],hairTie);
    setEuler(rot,clamp(r.hairZ-.05,-.45,.14),.32*r.followYaw,clamp(r.hairX,-.99,.92));
    place(bones[15],hairTie,a,rot);
    fromBone(a,bones[12],strap);
    setEuler(rot,clamp(r.strapZ+.062,.009,.76),.65*r.twist,r.strapX);
    place(bones[16],strap,a,rot);
    for(const ch of legs){
      fromBone(joint,bones[0],ch.a);
      solve(ch,bones,joint,footwork?.stepLeg===ch?footwork.heel:ch.c,bones[0].quaternion,ch.s*.15);
    }
    for(const ch of arms){
      const {s,raised}=ch,h=s===-1?13:14;
      fromBone(joint,bones[1],ch.a);
      const drive=filming?bones[12]:raised?bones[2]:bones[1];
      fromBone(tip,drive,ch.c);
      rot.copy(drive.quaternion);
      if(!raised){
        tip.sub(joint);
        const down=a.set(.044*s+.0016*r.windX,-.533,-.072+.0014*r.windZ+.011*breath);
        tip.lerp(down,.56).add(joint);
        if(pose==='watch'){
          fromBone(b,bones[2],a.set(.151*s,rig.style==='bucket'?1.517:1.561,-.056));
          tip.lerp(b,r.cover);
          a.set(.041*s,0,-.237).applyQuaternion(bones[1].quaternion);
          tip.addScaledVector(a,Math.sin(pi*r.cover));
          rot.slerp(setEuler(rot2,-2.84,0,-s*.23).premultiply(bones[2].quaternion),r.cover);
          // A delayed hand to the now bare crown, then a glance at the hat.
          if(rig.hatFlight&&s===1){
             const u=t-rig.hatFlight.release;
             const reach=smooth(.142,.485,u)*smooth(2.97,2.53,u);
             fromBone(b,bones[2],a.set(.116,1.78,-.034));
             tip.lerp(b,reach);
             a.set(.075,.034,-.017).applyQuaternion(bones[2].quaternion);
             tip.addScaledVector(a,Math.sin(pi*reach));
             rot.slerp(setEuler(rot2,-2.917,-.027,-1.211).premultiply(bones[2].quaternion),reach);
          }
        }
      }
      // Scapular protraction absorbs a small residual when tracking a steep arc.
      const max=ch.lengths[0]+ch.lengths[1]-.003;
      const stretch=tip.distanceTo(joint)-max;
      if(stretch>0){
        a.subVectors(tip,joint).normalize();
        joint.addScaledVector(a,Math.min(.072,stretch));
        tip.addScaledVector(a,-Math.max(0,stretch-.072));
      }
      const short=Math.abs(ch.lengths[0]-ch.lengths[1])+.004;
      if(tip.distanceTo(joint)<short){
         a.subVectors(joint,tip).normalize();
         joint.copy(tip).addScaledVector(a,short);
      }
      place(bones[h],ch.c,tip,rot);
      solve(ch,bones,joint,tip,bones[1].quaternion,!raised?s*(pose==='watch'?r.cover*1.16:.13):0);
    }
 }
 if(end&&rig.style==='bucket')rig.hatFlight=looseHat(rig,p,update);
 return {update,footwork,point:p,measure:t=>get(t),legs,arms};
}
