import { physicalMap } from '../render/textures.js';
import * as T from 'three';
import { seatAt } from './seats.js';
import { extraRows, lap } from './rows.js';
import { accessories } from './accessories.js';
import { armMotion } from './arms.js';
import { fitThumbs } from './thumbs.js';
import { viewerArms } from './viewer.js';
import { textilesReady } from './textiles.js';
import { sweaterPattern, fitSweater } from './tailor.js';

const loader=new T.TextureLoader();
export async function loadBody(name) {
  const surface='cabin/'+name+'-surface.webp';
  const highResolution=name==='ellis'||name==='officer';
  const [res,atlas,detail,hands,sweater]=await Promise.all([
    fetch('./cabin/'+name+'.bin'),physicalMap(loader,'cabin/'+name+'.webp'),
    highResolution?physicalMap(loader,surface):loader.loadAsync('./'+surface),
    name==='mai'?loader.loadAsync('./cabin/hands-surface.webp'):null,
    name==='ellis'?sweaterPattern():null
  ]);
  if(!res.ok) throw new Error('Cannot load cabin model '+name);
  const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const header=new DataView(data).getUint32(0,true);
  let offset=4+header+(header%2);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,header)));
  const read=(type,n)=>{
    // Byte-packed morph deltas can leave the reduced index list unaligned.
    const size=n*type.BYTES_PER_ELEMENT;
    const out=offset%type.BYTES_PER_ELEMENT?new type(data.slice(offset,offset+size)):new type(data,offset,n);
    offset+=size;
    return out;
  };
  const g=new T.BufferGeometry(),count=meta.count;
  const pos=read(Int16Array,count*3),uv=read(Uint16Array,count*2),indices=read(Uint16Array,meta.index);
  const normals=read(Int8Array,count*3),bone=read(Uint8Array,count*2),weight=read(Uint8Array,count);
  const blink=read(Int8Array,count*3),shock=read(Int8Array,count*3);
  const skinIndex=new Uint8Array(count*4),skinWeight=new Uint8Array(count*4);
  const ocular=new Int16Array(count*3);
  for(const [i,lip,lid] of meta.zones||[]) {
    ocular[3*i]=lip;
    ocular[3*i+1]=lid;
  }
  for(const [i,x,y,light] of meta.handExposure||[]) {
    ocular[3*i]=x;
    ocular[3*i+1]=y;
    ocular[3*i+2]=light;
  }
  // Fit the optical axis to the opening between the two eyelids, which is
  // offset from the centre of the original deformed eye mesh. In millimetres,
  // these are lateral and vertical offsets, radius and depth of the cornea.
  // A spherical sclera stays under the lower lid as the eye rotates.
  const [lateral,vertical,radius,front]=({
    ellis:[1.78,-2.17,12.77,14.95], officer:[1.68,-2.89,12.6,14.88],
    leon:[1.72,-3.08,12.61,14.89], alan:[.11,-1.94,12.92,14.71],
    clare:[.12,-1.49,12.87,14.82], ines:[.28,-1.34,12.87,14.84],
    mai:[-.11,-.89,11.65,12.68], tara:[-.11,-.96,11.65,12.69],
    rhea:[.19,-.81,12.41,14.21]
  })[name];
  const eyeVertex=i=>uv[2*i]>32767&&uv[2*i]<49151&&uv[2*i+1]>16384&&uv[2*i+1]<32767;
  let left=1,right=0;
  for(let i=0;i<count;i++) if(eyeVertex(i)) {
    const x=Math.abs(pos[i*3])/32000;
    left=Math.min(left,x);right=Math.max(right,x);
  }
  const half=(left+right)*.5;
  const [,y,z]=meta.joints.eyes;
  const eyeIndex=Object.keys(meta.joints).length-1;
  const eyeCentre=[half+lateral*.001,y+.00028+vertical*.001,z-.00056+(radius-front)*.001];
  meta.joints['eye.L']=[-eyeCentre[0],eyeCentre[1],eyeCentre[2]];
  meta.joints['eye.R']=eyeCentre;
  for(let i=0;i<count;i++) {
    skinIndex[i*4]=bone[i*2];skinIndex[i*4+1]=bone[i*2+1];
    skinWeight[i*4]=weight[i];skinWeight[i*4+1]=255-weight[i];
    if(eyeVertex(i)) {
      const side=pos[i*3]<0?-1:1;
      skinIndex[i*4]=eyeIndex+(side>0);
      skinWeight[i*4]=255;skinWeight[i*4+1]=0;
      const x=pos[3*i]-side*half*32000,h=pos[3*i+1]-(y+.00028)*32000,d=pos[3*i+2]-(z-.00056)*32000;
      const scale=radius*32/Math.hypot(x,h,d);
      for(let k=0;k<3;k++) {
        const offset=[x,h,d][k]*scale;
        ocular[3*i+k]=Math.round(offset);
        pos[3*i+k]=Math.round(eyeCentre[k]*(k===0?side:1)*32000+offset);
        normals[3*i+k]=Math.round(offset*127/(radius*32));
      }
    }
  }
  if(name==='ellis')fitThumbs(meta,pos,skinIndex,skinWeight);
  const floats=(array,max)=>new T.BufferAttribute(Float32Array.from(array,v=>v/max),3);
  g.setAttribute('position',floats(pos,32000));
  g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
  g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
  g.setAttribute('ocular',new T.BufferAttribute(ocular,3));
  g.setAttribute('skinIndex',new T.BufferAttribute(skinIndex,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(skinWeight,4,true));
  g.setIndex(new T.BufferAttribute(indices,1));
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[floats(blink,8200),floats(shock,3000)];
  const ao=data.byteLength>=offset+count?read(Uint8Array,count):new Uint8Array(count).fill(255);
  if(data.byteLength>=offset+count*3)g.morphAttributes.position.push(floats(read(Int8Array,count*3),8200));
  if(meta.expressions) {
    for(let i=3;i<meta.expressions;i++)g.morphAttributes.position.push(floats(read(Int8Array,count*3),10000));
    g.morphAttributes.normal=Array.from({length:meta.expressions},()=>floats(read(Int8Array,count*3),78));
  }
  if(meta.fold?.length) {
    const curled=new Int16Array(count*3);
    for(const [i,x,y,z] of meta.fold)curled.set([x,y,z],i*3);
    g.morphAttributes.position.push(floats(curled,32000));
  }
  if(meta.reduced) {
    const combined=new Uint16Array(indices.length+meta.reduced);
    combined.set(indices);
    combined.set(read(Uint16Array,meta.reduced),indices.length);
    g.setIndex(new T.BufferAttribute(combined,1));
    g.setDrawRange(0,meta.index);
  }
  const middle=meta.middle?read(Uint16Array,meta.middle):null;
  const colors=new Uint8Array(count*3);
  for(let i=0;i<count;i++)colors.fill(ao[i],i*3,i*3+3);
  g.setAttribute('color',new T.BufferAttribute(colors,3,true));
  if(sweater)fitSweater(g,meta,sweater);
  g.computeBoundingSphere();
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map:atlas,alphaTest:.31,alphaToCoverage:true,vertexColors:true,roughness:.72,side:T.FrontSide});
  const tile=(atlas.image?.width||3072)/2;
  detail.repeat.set(2*tile/(tile-5),4*tile/(3*(tile-5)));
  detail.offset.set(-2.5/(tile-5),1/3-2*(tile+2.5)/(3*(tile-5)));
  detail.anisotropy=4;
  mat.normalMap=detail;mat.normalScale.setScalar(tile===1536?.31:.49);
  mat.userData.tile=tile;
  mat.userData.eyeCentre=new T.Vector3().fromArray(eyeCentre);
  mat.userData.iris=new T.Color(({ellis:0x4d4637,ines:0x5a726a,mai:0x503c2e,leon:0x493427,alan:0x65543e,rhea:0x574333,tara:0x433029,clare:0x536664})[name]??0x493427);
  mat.userData.phone=meta.pose==='phone';
  return {g,mat,meta,name,middle,hands};
}

export function bindRig(model) {
  const {g,mat,meta}=model, joints=meta.joints;
  // Materials share the same image maps, but each eye pair has its own
  // rotation and lid shading. Never share those uniforms between seats.
  const appearance=mat.clone();
  appearance.userData={...mat.userData};
  const skin=new T.SkinnedMesh(g,appearance);
  if(meta.reduced) {
    // Per-seat topology stays fixed through zooms. The shadow pass shares
    // the lower-density index range with the passengers across the aisle.
    const full=()=>g.setDrawRange(0,meta.index);
    const reduced=()=>g.setDrawRange(meta.index,meta.reduced);
    skin.onBeforeRender=full;
    skin.onBeforeShadow=reduced;
    skin.onAfterRender=skin.onAfterShadow=full;
  }
  skin.name='Passenger · '+model.name;
  skin.receiveShadow=true;
  skin.boundingSphere=g.boundingSphere.clone();skin.boundingSphere.radius+=.14;
  const bones={},chain=[];
  for(const [name,point] of Object.entries(joints)) {
    if(name==='eyes')continue;
    const bone=bones[name]=new T.Bone();chain.push(bone);bone.name=name;
    const side=name.slice(-2),key=name.split('.')[0];
    const parentName=({back:'pelvis',neck:'back',head:'neck',eye:'head',upperarm:'back',lowerarm:'upperarm'+side,hand:'lowerarm'+side,thumb:'hand'+side,pad:'thumb'+side})[key];
    const parent=bones[parentName]||skin;
    bone.position.fromArray(point);
    if(parentName)bone.position.sub(new T.Vector3().fromArray(joints[parentName]));
    parent.add(bone);
  }
  skin.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(chain);skin.bind(skeleton);
  appearance.userData.left=bones['eye.L'].quaternion;
  appearance.userData.right=bones['eye.R'].quaternion;
  return {skin,bones};
}

function rig(model,seat,index) {
  const {meta}=model;
  const {skin,bones}=bindRig(model);
  skin.material.userData.headset=index===0;
  skin.material.userData.garment=model.name;
  if(meta.reduced&&(seat[1]>=3||seat[0]===-1&&seat[1]===0))skin.onBeforeRender=skin.onBeforeShadow;
  skin.castShadow=index<6;
  skin.position.fromArray(seatAt(...seat));
  // Some silhouettes recur across the aisle. Vary their proportions,
  // colouring and apparel while keeping one set of maps resident.
  const variation={
    4:[1.039,1.01,[.97,.93,.89],[.86,.92,1.26]],
    5:[1.026,.977,[.58,.44,.4],[1.34,.83,.49]],
    6:[.979,.991,[.32,.29,.26],[.67,.71,.86]],
    9:[.984,.95,[.69,.72,.84],[.62,.76,1.21]],
    10:[1.066,1.032,[1.69,1.29,1.09],[.5,.96,1.36]],
    11:[1.045,.989,[.64,.49,.37],[1.45,.87,.62]]
  }[index];
  if(variation) {
    const [height,width,hair,jacket]=variation;
    skin.scale.set(width,height,width);
    skin.material.userData={...skin.material.userData,hair,jacket};
  }
  const accessoryMotion=accessories(bones,meta,index);
  const gesture=armMotion(meta,bones,index);
  const focus=meta.pose==='phone'||meta.pose==='book',isSleeping=index===1;
  const phase=(index*1.653+2.1)%6.28;
  const delay=[.23,.58,.84,.32,1.06,.44,.19,.38,1.24,.26,.56,.88][index%12];
  const turnAngle=[1.336,.58,-.31,.71,.64,.34,1.13,-.48,.05,.29,.02,-.65,.86][index];
  const gasp=[.61,.98,.3,.94,.65,.28,.69,.85,.18,.47,.12,.36,.48][index];
  const panic=index===1||index===3||index===7;
  const smooth=(from,to,x)=>T.MathUtils.smoothstep(x,from,to);
  const target=new T.Vector3(),sight=new T.Vector3(),inverse=new T.Quaternion(),centre=new T.Vector3();
  const chain=[bones.back,bones.neck,bones.head];
  const eyes=[bones['eye.L'],bones['eye.R']];
  function eyeCentre() {
    centre.copy(eyes[0].position).lerp(eyes[1].position,.5);
    for(let j=2;j>=0;j--)centre.applyQuaternion(chain[j].quaternion).add(chain[j].position);
    return centre.multiply(skin.scale).add(skin.position);
  }
  function lookAt(point,amount) {
    if(amount===0)return;
    target.copy(point).sub(skin.position).divide(skin.scale);
    for(const bone of chain)target.sub(bone.position).applyQuaternion(inverse.copy(bone.quaternion).invert());
    for(const eye of eyes) {
      sight.copy(target).sub(eye.position);
      const pitch=Math.atan2(sight.y,Math.hypot(sight.x,sight.z));
      const yaw=Math.atan2(-sight.x,-sight.z);
      eye.rotation.set(T.MathUtils.lerp(eye.rotation.x,T.MathUtils.clamp(pitch,-.54,.47),amount),
        T.MathUtils.lerp(eye.rotation.y,T.MathUtils.clamp(yaw,-.594,.594),amount),0,'YXZ');
    }
  }
  return {skin,eyeCentre,lookAt,update(s){
    const t=s.t,after=t-18-delay;
    const shock=smooth(.01,index===0?.137:.21,after);
    const hunch=index===0?smooth(.045,.291,after):smooth(.105,.55,after);
    const recover=smooth(.48,1.18,after);
    const startle=shock-.84*recover;
    const jolt=Math.max(0,t-18),impact=Math.sin(30*jolt)*Math.exp(-3.9*jolt);
    const glance=smooth(2+phase,4+phase,t)-smooth(5+phase,6+phase,t);
    const inhale=1.25+.052*(index%9);
    const breathe=(Math.sin(t*inhale+phase)+.12*Math.sin(t*3.1+phase))*(1-.57*shock);
    const fidget=Math.sin(t*(.48+.061*(index%7))+phase)+.4*Math.sin(t*1.32+index);
    const survey=index===0?smooth(10.45,11.27,t)-smooth(12.67,13.51,t):0;
    const eyeLead=index===0?smooth(10.33,10.56,t)-smooth(12.76,13.04,t):0;
    const glanceOut=index===0?smooth(10.29,10.51,t)-smooth(10.91,11.17,t):0;
    const returnToPhone=index===0?smooth(12.71,12.99,t)-smooth(13.22,13.38,t):0;
    const reader=index===2?smooth(11.43,12.09,t)-smooth(13.54,14.32,t):0;
    const readerLead=index===2?smooth(11.29,11.54,t)-smooth(13.43,13.72,t):0;
    const touch=index===4?smooth(8.41,9.18,t)-smooth(9.64,10.37,t):0;
    const adjust=index===4?smooth(9.18,9.5,t)-smooth(9.68,10.08,t):0;
    const ask=index===7?smooth(3.61,4.24,t)-smooth(6.08,6.98,t):0;
    const reply=index===9?smooth(4.37,4.94,t)-smooth(5.9,6.39,t):0;
    const backPitch=-.019+.008*breathe+.011*fidget-.089*startle+.04*impact-.073*hunch;
    const yaw=(index%2===0?1:-1)*(.042*fidget+.076*glance)+hunch*(index%3===1?.18:.072)+(index===0?.074*(1-shock):0);
    const twist=index===0?.154*smooth(.079,.37,after):0;
    bones.back.rotation.set(backPitch,yaw*.39+twist,.009*fidget+.062*impact+.045*startle,'YXZ');
    // While composing a reply he drops his chin a little farther to read
    // the keys, then raises it as the message moves up into the thread.
    const typing=smooth(5.08,5.91,t)-smooth(9.06,9.77,t);
    const basePitch=index===0?-.52-(.09+.076*typing)*(1-survey):focus?-.52:isSleeping?.127:-.056;
    const pitch=basePitch*(1-hunch)+.029*breathe+.05*glance+.107*shock-.149*recover+.052*impact+.427*survey
      -.087*touch+.056*adjust+reply*(.44+.069*Math.sin(7.71*t))+.041*ask-.71*twist+.563*reader;
    const turn=turnAngle*(index===0?smooth(.053,.337,after):smooth(.22,.86,after))+1.202*survey
      -1.125*ask+1.223*reply+.074*touch+.259*reader;
    bones.neck.rotation.set(pitch*.47,yaw*.34+turn*.38,-.02*fidget,'YXZ');
    bones.head.rotation.set(pitch*.53,yaw*.66+turn*.62,.01*fidget+(isSleeping?.147*(1-shock):0),'YXZ');
    const object=gesture(t,after,startle,impact,breathe,fidget,glance,hunch,touch,adjust);
    accessoryMotion?.(t,adjust);
    const eyeMove=(t*.83+phase)%2.91;
    const saccade=smooth(.29,.34,eyeMove)-smooth(.94,1,eyeMove)-.55*(smooth(1.56,1.62,eyeMove)-smooth(2.11,2.15,eyeMove));
    const eyePitch=(focus?-.219:-.026)*(1-hunch)+.032*saccade-.049*glance+.04*impact-.128*recover+.229*eyeLead;
    const eyeYaw=.033*saccade+.013*fidget+.24*turnAngle*smooth(.02,.128,after)-.13*turn+.179*eyeLead;
    const lookingAside=index===0?smooth(10.28,10.64,t)-smooth(12.84,13.37,t):reply+readerLead;
    const tracking=object?(1-lookingAside)*(1-smooth(.01,.128,after)):0;
    if(tracking) {
      // Transform the selected line of text from prop space into head
      // space. Solve each globe independently for near-field convergence.
      target.copy(object.userData.gazePoint);
      target.x+=.006*saccade;
      target.applyQuaternion(object.quaternion).add(object.position)
        .sub(bones.neck.position).applyQuaternion(inverse.copy(bones.neck.quaternion).invert())
        .sub(bones.head.position).applyQuaternion(inverse.copy(bones.head.quaternion).invert());
    }
    for(const [side,sign] of [['.L',1],['.R',-1]]) {
      const eye=bones['eye'+side];
      let pitch=eyePitch,yaw=eyeYaw-sign*(focus?.054:.014)*(1-shock)*(1-eyeLead);
      if(tracking) {
        sight.copy(target).sub(eye.position);
        const down=Math.atan2(sight.y,Math.hypot(sight.x,sight.z));
        const across=Math.atan2(-sight.x,-sight.z);
        pitch=T.MathUtils.lerp(pitch,T.MathUtils.clamp(down,-.61,.41),tracking);
        yaw=T.MathUtils.lerp(yaw,T.MathUtils.clamp(across,-.63,.63),tracking);
      }
      eye.rotation.set(pitch,yaw,0,'YXZ');
    }
    // Extend a ray through the actual window. The eyes converge on the
    // landscape outside and drop toward the fire when the sound hits.
    if(index===0) {
      const flare=smooth(.104,.316,after);
      const fixation=eyeLead+flare;
      if(fixation>0) {
        const mid=eyeCentre();
        target.set(-1.877,.675+.014*saccade-.123*flare,-6.496+.012*fidget+.106*flare+.016*saccade);
        target.sub(mid).multiplyScalar(23).add(mid);
        lookAt(target,fixation);
      }
    }
    if(readerLead>0) {
      const mid=eyeCentre();
      target.set(-1.876,.687+.019*saccade,-6.449+.019*fidget);
      target.sub(mid).multiplyScalar(22).add(mid);
      lookAt(target,readerLead);
    }
    if(glanceOut+returnToPhone>0) {
      // Break the fixation during a long turn. The eyes start the motion,
      // then wait for the head instead of straining at the socket margin.
      for(const eye of eyes) {
        const q=eye.rotation;
        q.y=T.MathUtils.lerp(q.y,T.MathUtils.clamp(q.y,-.314,.433),glanceOut+returnToPhone);
        q.x=T.MathUtils.lerp(q.x,Math.max(-.314,q.x),returnToPhone);
      }
    }
    const blink=(t+phase*1.31+.19*Math.sin(.71*t+phase))%(3.14+.18*(index%7));
    const eyelids=smooth(0,.065,blink)*(1-smooth(.074,.183,blink));
    const startled=smooth(.012,.079,after)*(1-smooth(.087,.21,after));
    // Upper lids follow the pupils down before the rest of a blink.
    const follow=smooth(.09,.53,-bones['eye.L'].rotation.x)*.32*(1-shock);
    const atRest=follow+(index===0?.025-.023*survey:0);
    const refocus=index===0?Math.max(smooth(10.36,10.41,t)-smooth(10.44,10.56,t),
      smooth(12.94,13.008,t)-smooth(13.051,13.181,t)):0;
    const spontaneous=index===0&&t>12.61&&t<13.58?0:eyelids;
    skin.morphTargetInfluences[0]=atRest+(1-atRest)*Math.max(spontaneous,startled,refocus,isSleeping?1-shock:0);
    skin.morphTargetInfluences[1]=shock*gasp*(panic?.91+.09*Math.sin(t*13+phase):1-.43*recover)
      +ask*(.025+.087*Math.abs(Math.sin(10.4*t)))+reply*.068;
    if(skin.morphTargetInfluences.length>2) {
      const smile=index===0?.31*(smooth(3.25,4.13,t)-smooth(6.98,7.85,t))+.25*survey:
        index===5?.4*glance:index===4?.17*glance:0;
      skin.morphTargetInfluences[2]=smile*(1-shock)+.47*ask+.58*reply;
    }
    if(meta.fold?.length)skin.morphTargetInfluences[3]=smooth(0,.74,touch);
    if(meta.expressions) {
      const morph=skin.morphTargetInfluences;
      const reading=smooth(2.9,3.28,t)-smooth(4.17,4.87,t);
      const send=smooth(8.75,9.62,t)-smooth(9.77,10.29,t);
      const settle=smooth(11.33,11.97,t)-smooth(12.9,13.21,t);
      const breath=.5+.45*breathe;
      morph[3]=(.091+.138*typing-.055*survey+.047*breath)*(1-shock)+.632*shock-.123*recover;
      morph[4]=.24*reading+.138*send+.506*survey-.142*settle+.055*breath+.067*shock*(1-recover);
      morph[5]=.079+.181*typing+.184*send+.033*fidget;
      morph[6]=.067+.153*breath+.138*reading+.46*smooth(.27,.47,after);
    }
  }};
}

const manifest=[
  ['ellis',0,1],['mai',0,2],['leon',1,0],['rhea',-1,1],
  ['alan',1,1],['ines',-1,2],['alan',-1,0],['clare',0,3],
  ['ines',0,5],['leon',0,4],['mai',1,3],['ellis',1,5],
  ['tara',1,2],
];
export function passengers(root) {
  const models=new Map(),cast=[];
  let foldedArms;
  for(const [name] of manifest)if(!models.has(name))models.set(name,loadBody(name));
  const rows=extraRows(root,manifest,models);
  const ready=Promise.all(manifest.map(async([name,row,col],i)=>{
    const model=await models.get(name);
    if(i===0)lap(root,model);
    if(i===1)foldedArms=viewerArms(root,model);
    const person=rig(model,[row,col],i);
    cast[i]=person;root.add(person.skin);
  }));
  return {ready:Promise.all([ready,rows.ready,textilesReady()]),update(s,frustum){
    rows.update(s,frustum);
    foldedArms?.(s);
    for(const person of cast)person?.update(s);
    if(s.t>3.52&&s.t<6.75&&cast[7]&&cast[9]) {
      const glance=(a,b)=>T.MathUtils.smoothstep(s.t,a,a+.21)-T.MathUtils.smoothstep(s.t,b,b+.31);
      cast[7].lookAt(cast[9].eyeCentre(),glance(3.52,6.04));
      cast[9].lookAt(cast[7].eyeCentre(),glance(4.31,5.85));
    }
  }};
}
