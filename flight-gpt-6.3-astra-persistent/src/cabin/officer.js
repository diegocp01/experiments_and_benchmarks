import * as T from 'three';
import { loadBody, bindRig } from './passengers.js';
import { lightCabin } from './light.js';
import { uniform } from './uniform.js';
import { arm } from './arms.js';

const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const seat=new T.Vector3(.534,-.735,.107);
const captain=new T.Vector3(-.456,.068,.04);
const aim=new T.Vector3(),target=new T.Vector3(),reverse=new T.Quaternion(),vector=new T.Vector3();

// Each wrist follows one fixed contact on the paper. Solve from the fitted
// rest pose on every sample, including when jumping straight to an instant.
function holdCard(card,joints,bones) {
  const arms=[arm(joints,bones,-1),arm(joints,bones,1)];
  const center=card.position.clone(),rest=card.quaternion.clone();
  const delta=new T.Quaternion(),angles=new T.Euler(),hand=new T.Vector3();
  return (notes,breath,brace,shift)=>{
    delta.setFromEuler(angles.set(-.064*notes+.012*breath,-.035*notes+shift*.32,.008*breath));
    card.quaternion.copy(delta).multiply(rest);
    card.position.set(.004*notes,.018+.014*notes+.0015*breath+.003*brace,.015+.003*notes).add(center);
    for(const a of arms) {
      hand.copy(a.wrist).sub(center).applyQuaternion(delta).add(card.position);
      a.solve(hand,delta);
    }
  };
}

function headSpace(point,bones,card=false) {
  if(!card)point.sub(seat).sub(bones.back.position).applyQuaternion(reverse.copy(bones.back.quaternion).invert());
  else point.sub(bones.back.position);
  return point.sub(bones.neck.position).applyQuaternion(reverse.copy(bones.neck.quaternion).invert())
    .sub(bones.head.position).applyQuaternion(reverse.copy(bones.head.quaternion).invert());
}

// Alternating looks have different dwell times. The eyes lead the head and
// the head leads the torso. The officer looks at the captain's actual seat,
// not a viewer orbiting the camera.
function perform(s,{skin,bones,card,grip},eye=captain) {
  const t=s.t;
  const look=(a,b,rise=.42,fall=.48)=>smooth(a,a+rise,t)-smooth(b,b+fall,t);
  const low=1-smooth(12,48,s.y??160);
  const landing=s.phase==='rollout'?1:low;
  const crosscheck=look(32.4,33.17,.57,.58)+look(54.33,55.27,.54,.65)+look(86.7,87.88,.61,.43)+look(111.73,112.61,.54,.58);
  const check=look(23.14,24.69,.61,.48)+crosscheck*(1-landing);
  const glance=look(23.032,24.586,.248,.276)+(1-landing)*(
    look(32.288,33.061,.23,.29)+look(54.22,55.16,.22,.26)+look(86.57,87.72,.22,.26)+look(111.61,112.48,.21,.24));
  const notes=(look(27.7,28.48,.51,.59)+look(42.81,44.32)+look(71.08,72.66)+look(95.8,96.7))*(1-landing);
  const cycle=.913*t+.81*Math.sin(.214*t)+.291*Math.cos(.71*t);
  const monitor=T.MathUtils.clamp(.86*look(20.95,22.69)+look(25.44,26.96)+look(29.57,30.76)+.84*look(34.6,36.22)+
    .86*smooth(37.3,38.2,t)*smooth(.24,.83,Math.sin(cycle)),0,1)*(1-.87*landing)*(1-check)*(1-notes);
  // Actual centres of the central engine, right navigation and right
  // flight displays on the tilted instrument panel, in deck coordinates.
  const screen=t<23.3?0:t<28?.665:t<33?.369:t<37?.665:
    [.369,.665,0,.665][Math.floor(cycle/(Math.PI*2))%4];
  const gasp=.294*look(21.2,22.14);
  // A wordless acknowledgement. The nod settles while his eyes are
  // still locked on the captain, before the instrument scan resumes.
  const nod=look(24.11,24.306,.157,.216)+.59*look(32.94,33.08,.131,.16);
  const breath=Math.sin(t*1.71)+.167*Math.sin(t*2.47);
  const shift=.021*Math.sin(1.246*t)+.014*Math.sin(.734*t);
  const load=T.MathUtils.clamp((s.gLoad??1)-1,-.45,.83);
  const vibrate=(s.vibration||0)*Math.sin(t*37);
  const brace=.79*landing+.63*load;
  const yaw=1.36*check+.61*Math.atan2(seat.x-screen,.749)*monitor+.043*notes+shift;
  const pitch=.023-.327*monitor-.598*notes-.019*check+.021*breath-.091*brace+.015*vibrate-.092*nod;
  bones.back.rotation.set(-.013+.006*breath+.03*brace,.061*check,-.004+shift*.132,'YXZ');
  bones.neck.rotation.set(.46*pitch,.43*yaw,-.031*check+.02*vibrate,'YXZ');
  bones.head.rotation.set(.54*pitch,.57*yaw,.032*check+.019*Math.cos(t*1.25),'YXZ');
  grip(notes,breath,brace,shift);
  const jump=smooth(.04,.13,Math.sin(2.45*t))-.5;
  const eyePitch=-.062+.034*jump+.072*glance-.037*brace;
  const eyeYaw=.037*jump;
  headSpace(aim.copy(eye),bones);
  const reading=notes>monitor;
  const lock=reading?smooth(.036,.776,notes):smooth(.07,.72,monitor);
  if(reading) {
    const line=smooth(-.695,.55,Math.sin(5.18*t));
    target.set(-.039+.044*jump,.025-line*.031,.00188).applyQuaternion(card.quaternion).add(card.position);
    headSpace(target,bones,true);
  } else {
    target.set(screen+.052*jump,-.5506+.027*breath,-.8278-.0047*breath);
    headSpace(target,bones);
  }
  for(const [eye,sign] of [[bones['eye.L'],-1],[bones['eye.R'],1]]) {
    vector.copy(target).sub(eye.position);
    const trackingYaw=Math.atan2(-vector.x,-vector.z);
    const trackingPitch=Math.atan2(vector.y,Math.hypot(vector.x,vector.z));
    vector.copy(aim).sub(eye.position);
    const yaw=Math.atan2(-vector.x,-vector.z);
    const pitch=Math.atan2(vector.y,Math.hypot(vector.x,vector.z));
    eye.rotation.set(
      T.MathUtils.lerp(T.MathUtils.lerp(eyePitch,trackingPitch,lock),pitch,glance),
      T.MathUtils.clamp(T.MathUtils.lerp(T.MathUtils.lerp(eyeYaw+sign*.012,trackingYaw,lock),yaw,glance),-.63,.63),
      0,'YXZ');
  }
  const blink=(t+.078*Math.sin(.72*t)+.32)%3.738;
  const lids=smooth(.005,.068,blink)*(1-smooth(.078,.184,blink));
  const atRest=.178*notes+.072*monitor+.063*landing-.018*check;
  skin.morphTargetInfluences[0]=atRest+(1-atRest)*Math.max(lids,look(24.72,24.793,.043,.124),look(23.154,23.198,.041,.119));
  skin.morphTargetInfluences[1]=T.MathUtils.clamp(.013+gasp+.018*breath+load*.076+.038*check-.04*nod,0,.48);
  skin.morphTargetInfluences[2]=.053+.072*brace+.059*nod;
  if(skin.morphTargetInfluences.length>3) {
    // Recognition, a breath in, then a brief lip press during the nod.
    // This officer is silent. His expressions never form syllables.
    const acknowledge=look(23.97,24.415,.18,.304);
    const concern=look(23.17,23.74,.313,.393)+.78*crosscheck;
    skin.morphTargetInfluences[3]=.091+.133*monitor+.118*notes+.185*brace+.121*nod;
    skin.morphTargetInfluences[4]=.072+.044*breath+.47*concern+.219*check-.14*acknowledge;
    skin.morphTargetInfluences[5]=.083+.41*acknowledge+.131*landing+.039*Math.sin(t*3.9+.66);
    skin.morphTargetInfluences[6]=(.235+.168*breath+.43*concern+.11*notes)*(1-.93*acknowledge);
  }
  bones['thumb.L'].rotation.z=.027*notes+.016*breath;
  bones['thumb.R'].rotation.z=-.043*monitor+.01*shift;
}

export function firstOfficer(room,u) {
  const root=new T.Group();
  root.name='First officer';
  root.userData.skipBake=true;
  room.add(root);
  const clip=new T.Matrix4(),frustum=new T.Frustum(),eye=captain.clone();
  const bounds=[
    [.312,-.114,-.213,.75,.205,.151],
    [.233,-.379,-.334,.838,-.029,.181],
    [.238,-.629,-.224,.842,-.348,.179],
    [.292,-.686,-.321,.782,-.579,.152],
    [.292,-.764,-.438,.782,-.664,.152],
    [.294,-.971,-.528,.773,-.741,.152],
    [.292,-1.179,-.689,.776,-.947,-.318],
    [.317,-1.304,-.84,.752,-1.142,-.437]
  ].map(a=>new T.Box3(new T.Vector3().fromArray(a),new T.Vector3().fromArray(a,3)));
  let role,illumination;
  const ready=loadBody('officer').then(model=>{
    role=bindRig(model);
    const {skin,bones}=role;
    skin.name='First officer · monitoring';
    skin.position.copy(seat);
    root.add(skin);
    role.card=uniform(bones,skin.geometry);
    role.grip=holdCard(role.card,model.meta.joints,bones);
    root.traverse(o=>{
      o.userData.skipBake=true;
      if(o.isMesh) {
        o.castShadow=!o.material.transparent;
        o.receiveShadow=true;
        o.frustumCulled=false;
      }
    });
    illumination=lightCabin(root,{room,u});
    perform({t:23},role);
  });
  return {ready,root,update(s,dt,view,camera) {
    root.visible=!!role&&view==='cockpit';
    if(!root.visible)return;
    if(camera) {
      room.updateWorldMatrix(true,false);
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(room.matrixWorld);
      frustum.setFromProjectionMatrix(clip);
      root.visible=bounds.some(box=>frustum.intersectsBox(box));
      if(!root.visible)return;
    }
    eye.copy(captain);
    if(camera) {
      eye.copy(camera.position).applyMatrix4(clip.copy(room.matrixWorld).invert());
      if(eye.distanceToSquared(captain)>.04)eye.copy(captain);
    }
    perform(s,role,eye);
    illumination(camera);
  }};
}
