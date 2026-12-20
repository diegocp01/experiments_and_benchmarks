import * as T from 'three';
import { seatAt } from './seats.js';
import {firstRow,lastRow,unoccupied} from '../stations.js';

// Extra passengers sit behind fixed sight-line occluders. Use permanent
// per-row meshes so zooming never swaps a passenger to another LOD.
async function loadRows() {
  const response=await fetch('./cabin/rows.bin');
  if(!response.ok)throw new Error('Missing local cabin geometry');
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const meta=new DataView(data),result=new Map(),decoder=new TextDecoder();
  let offset=0;
  const read=(type,n)=>{const out=new type(data,offset,n);offset+=out.byteLength;return out};
  while(offset<data.byteLength) {
    const key=decoder.decode(read(Uint8Array,24)).trim();
    const count=meta.getUint32(offset,true);
    offset+=4;
    result.set(key,read(Uint16Array,count));
  }
  return result;
}

function rowGeometry(model,indices) {
  const g=new T.BufferGeometry(),bounds=new T.Box3(),p=new T.Vector3();
  for(const name of ['position','normal','uv','color','ocular'])g.setAttribute(name,model.g.attributes[name]);
  const [blink,shock,smile]=model.g.morphAttributes.position;
  g.setAttribute('closeEyes',blink);
  g.setAttribute('surprise',shock);
  g.setAttribute('soften',smile);
  g.setIndex(new T.BufferAttribute(indices,1));
  for(const index of indices)bounds.expandByPoint(p.fromBufferAttribute(g.attributes.position,index));
  g.boundingBox=bounds;
  return g;
}

// Pale greys, navy, burgundy, ochre and olive. Multiply the underlying
// knit and suiting map, preserving plackets, buttons and stitching.
const dye=[
  [1.52,1.25,1.16],[.72,.71,.78],[.71,.83,1.47],[1.72,.68,.59],
  [.58,.85,.9],[2.12,1.35,.61],[.85,1.15,.72],[.38,.41,.47],
  [1.46,1.16,1.08],[.79,.59,.78],[1.88,1.81,1.62],[.55,.6,.74],
];

// One instanced draw per actor and distance band. Pivot and eye positions
// are taken from that actor's own rig to keep the jaw attached in profile.
export function rowShader(shader,pivots) {
  shader.uniforms.neckPivot={value:new T.Vector3().fromArray(pivots.neck)};
  shader.uniforms.eyeCentre={value:new T.Vector3().fromArray(pivots.eyes)};
  shader.vertexShader=`
    uniform vec3 neckPivot, eyeCentre;
    attribute vec4 pose, expression, dyeColor, features;
    attribute vec3 closeEyes, surprise, soften, ocular;
    varying vec4 passengerEye;
    vec3 rotateHead(vec3 v) {
      return v+2.*cross(pose.xyz,cross(pose.xyz,v)+pose.w*v);
    }
  `+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      float weight=smoothstep(-.026,.094,position.y-neckPivot.y+.69*max(0.,neckPivot.z-position.z-.022));
      weight*=1.-smoothstep(.105,.155,abs(position.x));
      objectNormal=normalize(mix(objectNormal,rotateHead(objectNormal),weight));
      bool hair=uv.x<.5&&uv.y<.5;
      if(hair)vColor.rgb*=expression.w*vec3(1.+features.z,.97,1.-features.z);
      else if(uv.y>.5)vColor.rgb*=uv.x>.5?dyeColor.rgb:vec3(dyeColor.w);
      // In resting poses the eye drops slightly below the line of the
      // head. A lateral glance follows the head turn toward the window.
      vec2 offset=clamp(vec2(1.33*pose.y,.162-1.79*pose.x-.103*expression.y),vec2(-.48),vec2(.61));
      passengerEye=vec4(ocular.xy/196.+offset,ocular.y/196.,features.z);`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed+=closeEyes*expression.x+surprise*expression.y+soften*expression.z;
      float jaw=1.-smoothstep(-.094,.027,position.y-eyeCentre.y);
      float temple=weight*(1.-smoothstep(.084,.132,abs(position.x)));
      transformed.x*=1.+temple*(features.x+features.y*jaw);
      transformed.y+=(position.y-eyeCentre.y)*temple*features.w;
      transformed.z+=(position.z-eyeCentre.z)*temple*features.x*.55;
      transformed=mix(transformed,rotateHead(transformed-neckPivot)+neckPivot,weight);`);
  shader.fragmentShader='varying vec4 passengerEye;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
    if(vMapUv.x>.5&&vMapUv.x<.75&&vMapUv.y>.25&&vMapUv.y<.5){
      float radius=length(passengerEye.xy);
      float lid=1.-smoothstep(.06,.72,passengerEye.z);
      float edge=smoothstep(.93,1.23,radius);
      vec3 iris=vec3(.081,.051,.027)*(1.03+.94*passengerEye.w);
      iris*=.74+.26*smoothstep(.29,.61,radius);
      iris=mix(vec3(.005,.004,.003),iris,smoothstep(.31,.56,radius));
      vec3 white=vec3(.184,.162,.149)*(1.-.53*smoothstep(1.21,2.,radius));
      diffuseColor.rgb=mix(iris,white,edge)*(.46+.54*lid);
      vec2 catchLight=(passengerEye.xy+vec2(.28,-.24))*vec2(.83,1.31);
      diffuseColor.rgb+=vec3(.219,.224,.258)*exp(-29.*dot(catchLight,catchLight));
    }`);
}

export function extraRows(parent,manifest,models) {
  const seats=new Map(),actors=[];
  const occupied=new Set(['0:0',...manifest.map(([,r,c])=>r+':'+c)]);
  const names=[...models.keys()];
  // Two seats separated by several rows can be adjacent in a window-seat
  // view. Prefer distinct faces in the same sightline and nearby seats.
  const personAt=(name,row,col)=>{
    const [x,,z]=seatAt(row,col);
    return {name,row,col,angle:Math.atan2(x+1.544,z+6.47)};
  };
  const people=manifest.map(([name,r,c])=>personAt(name,r,c));
  let seed=89817;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let id=0;
  for(let row=firstRow;row<=lastRow;row++)for(let col=0;col<6;col++) {
    if(occupied.has(row+':'+col))continue;
    if(unoccupied.has(row+':'+col))continue;
    const here=personAt('',row,col),cost=new Map(names.map(k=>[k,0]));
    for(const other of people) {
      const dz=Math.abs(row-other.row),dx=Math.abs(col-other.col);
      if(dz>5)continue;
      const delta=Math.abs(here.angle-other.angle);
      const close=dx<=1&&dz<=1?29:dx<=1&&dz<3?6:0;
      const aligned=delta<.26?13*(1-delta/.26)*(1-dz/6):0;
      cost.set(other.name,cost.get(other.name)+close+aligned);
    }
    let choice=Math.floor(rand()*names.length),best=choice;
    for(let i=0;i<names.length;i++) {
      if(cost.get(names[choice])<cost.get(names[best]))best=choice;
      choice=(choice+3)%names.length;
    }
    choice=best;
    here.name=names[choice];
    people.push(here);
    const key=(Math.abs(row)<=4?'middle':'far')+':'+names[choice];
    if(!seats.has(key))seats.set(key,[]);
    const [x,y,z]=seatAt(row,col);
    const person={x,y,z,height:.965+rand()*.089,width:.92+rand()*.104,
      lean:-.093+rand()*.119,turn:(rand()-.5)*.21,phase:rand()*6.28,delay:.105+rand()*.95,
      tilt:(rand()-.5)*.094,tint:dye[Math.floor(rand()*dye.length)]};
    // Independent seeds for quiet conversations, naps, and looking out.
    // A deterministic roster keeps all sightlines stable across restarts.
    const random=k=>T.MathUtils.euclideanModulo(Math.sin(++id*14.47+k)*8231.4,1);
    const sleeping=random(1)<.123,angle=random(2),r=random(3);
    Object.assign(person,{
      asleep:sleeping,neckTilt:(random(4)-.5)*(sleeping?.51:.18),chin:sleeping?.178:.032-.53*angle,
      look:(random(5)-.5)*.48,interest:(random(6)-.5)*1.18,when:1+random(7)*11,
      turnTo:r<.14?-.45:r<.28?.023:.27+.98*random(8),gasp:.1+.78*random(9),
      flinch:.38+random(10)*.65,period:2.81+random(11)*2.51,
      hair:.28+random(12)*1.32,complexion:.73+random(13)*.43,
      features:[(random(14)-.5)*.178,(random(15)-.5)*.138,(random(16)-.5)*.67,(random(17)-.5)*.143],
    });
    seats.get(key).push(person);
  }
  const matrix=new T.Matrix4(),rot=new T.Quaternion(),angle=new T.Euler(),pos=new T.Vector3(),scale=new T.Vector3();
  const bounds=new T.Box3();
  const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  const update=(s,frustum)=>{
    const j=Math.max(0,s.t-18),kick=Math.sin(22*j)*Math.exp(-j*4.67);
    for(const {mesh,group} of actors) {
      let count=0;
      const {pose,expression,dyeColor,features}=mesh.geometry.attributes;
      for(const a of group) {
        const reaction=j-a.delay;
        const turn=ease(.055,.56,reaction);
        const recoil=ease(.016,.18,reaction)-.78*ease(.29,.96,reaction);
        const onset=ease(.004,.109,reaction);
        const breathe=Math.sin(s.t*1.4+a.phase);
        const pitch=a.lean+.007*breathe+.043*kick-.079*recoil*a.flinch;
        const yaw=a.turn+.013*Math.sin(s.t*.78+a.phase)+turn*.107*a.turnTo;
        pos.set(a.x,a.y,a.z);
        rot.setFromEuler(angle.set(pitch,yaw,a.tilt+.023*kick,'YXZ'));
        scale.set(a.width,a.height+.0034*breathe,a.width);
        matrix.compose(pos,rot,scale);
        if(frustum&&!frustum.intersectsBox(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix)))continue;
        mesh.setMatrixAt(count,matrix);
        const glance=a.asleep?0:ease(0,.78,s.t-a.when)-ease(2.46,3.18,s.t-a.when);
        const yawHead=a.look*(1-turn)+a.interest*glance+.016*breathe+a.turnTo*turn;
        const nod=a.chin*(1-onset)+.012*breathe+.073*glance+.135*recoil+.031*kick;
        rot.setFromEuler(angle.set(nod,yawHead,a.neckTilt*(1-turn)+.018*kick,'YXZ'));
        pose.setXYZW(count,rot.x,rot.y,rot.z,rot.w);
        const blink=(s.t+a.phase)%a.period;
        const startled=ease(0,.055,reaction)-ease(.071,.171,reaction);
        const lid=a.asleep?1-onset:(ease(0,.063,blink)-ease(.078,.171,blink));
        const relaxed=(.129+.338*Math.max(0,-nod)+.026*breathe)*(1-onset);
        const blinkAmount=relaxed+(1-relaxed)*Math.max(lid,startled);
        expression.setXYZW(count,blinkAmount,onset*a.gasp,.54*glance,a.hair);
        dyeColor.setXYZW(count,...a.tint,a.complexion);
        features.setXYZW(count,...a.features);
        count++;
      }
      mesh.visible=count>0;mesh.count=count;
      if(count)mesh.instanceMatrix.needsUpdate=pose.needsUpdate=expression.needsUpdate=dyeColor.needsUpdate=features.needsUpdate=true;
    }
  };
  const ready=Promise.all([loadRows(),...models.values()]).then(([data,...assets])=>{
    for(const [key,group] of seats) {
      const [depth,name]=key.split(':');
      const model=assets.find(asset=>asset.name===name);
      const indices=depth==='middle'&&model.middle?model.middle:data.get(name);
      const geo=rowGeometry(model,indices);
      if(!geo.boundingBox)geo.computeBoundingBox();
      geo.boundingBox.expandByScalar(.12);
      for(const attr of ['pose','expression','dyeColor','features'])
        geo.setAttribute(attr,new T.InstancedBufferAttribute(new Float32Array(group.length*4),4).setUsage(T.DynamicDrawUsage));
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.73,
        map:model.mat.map,alphaTest:.31,alphaToCoverage:true});
      mat.userData.pivots={neck:model.meta.joints.neck,eyes:model.meta.joints.eyes};
      const mesh=new T.InstancedMesh(geo,mat,group.length);
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name='Passenger rows · '+key;
      mesh.receiveShadow=true;
      parent.add(mesh);actors.push({mesh,group});
    }
    update({t:0});
    parent.userData.passengerCount=manifest.length+actors.reduce((acc,a)=>acc+a.group.length,0)+1;
  });
  return {ready,update};
}

// Only the seated viewer's lap is visible directly under the folding table.
export function lap(root,model) {
  const original=model.g;
  const p=original.attributes.position,uv=original.attributes.uv,tri=original.index.array.subarray(0,model.meta.index);
  const g=new T.BufferGeometry(),indices=[];
  for(let i=0;i<tri.length;i+=3) {
    const a=tri[i],b=tri[i+1],c=tri[i+2];
    const cut=Math.max(p.getY(a),p.getY(b),p.getY(c));
    if(cut<.161&&uv.getX(a)>.75)indices.push(a,b,c);
  }
  for(const n of ['position','normal','uv','color'])g.setAttribute(n,original.attributes[n]);
  g.setIndex(indices);
  const body=new T.Mesh(g,model.mat.clone());
  body.material.normalMap=null;
  body.name='Viewer lap';body.receiveShadow=true;body.position.fromArray(seatAt(0,0));
  root.add(body);
}
