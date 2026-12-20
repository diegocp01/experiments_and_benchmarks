import * as T from 'three';
import { Parts, fabricTexture } from './meshes.js';
import { seatAt } from './seats.js';

// The folded hands already have a fitted contact pose. Keep the wrists in
// that space and extend each gathered sleeve from the corresponding cuff.
const V=T.Vector3;
const lift=new V(.006,.128,.085);
function fingers(model) {
  const {position,uv,skinIndex}=model.g.attributes;
  const indices=model.g.index.array;
  const hand=new T.BufferGeometry(),parts=[],mapping=new Map();
  const keep=new Uint8Array(position.count),v=new V();
  for(const suffix of ['.L','.R']) {
    const wrist=new V().fromArray(model.meta.joints['hand'+suffix]);
    const elbow=new V().fromArray(model.meta.joints['lowerarm'+suffix]);
    const axis=elbow.sub(wrist).normalize();
    for(let i=0;i<position.count;i++) {
      if(uv.getX(i)>.5||uv.getY(i)<.5)continue;
      const k=skinIndex.getX(i);
      if(k<(suffix==='.L'?5:9)||k>(suffix==='.L'?7:11))continue;
      if(v.fromBufferAttribute(position,i).sub(wrist).dot(axis)<.043)keep[i]=1;
    }
  }
  for(let i=0;i<model.meta.index;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(keep[a]&&keep[b]&&keep[c])for(const n of [a,b,c]) {
      if(!mapping.has(n))mapping.set(n,mapping.size);
      parts.push(mapping.get(n));
    }
  }
  for(const name of ['position','normal','color','uv']) {
    const src=model.g.attributes[name],dst=new Float32Array(mapping.size*src.itemSize);
    for(const [id,k] of mapping)
      for(let i=0;i<src.itemSize;i++)dst[k*src.itemSize+i]=src.getComponent(id,i);
    hand.setAttribute(name,new T.BufferAttribute(dst,src.itemSize));
  }
  hand.setIndex(parts);
  // The upper fingers rest across the knuckles of the other hand.
  // Gather the fingertips a little as the passenger tenses on the jolt.
  const flex=new Float32Array(mapping.size*3);
  for(const [id,k] of mapping) {
    const joint=skinIndex.getX(id),side=joint<8?-1:1;
    const x=position.getX(id),z=position.getZ(id);
    if(joint===6||joint===10) {
      const curl=T.MathUtils.smoothstep(.091-side*x,.059,.138);
      const centre=side<0?-.265:-.259,offset=(centre-z)*curl;
      hand.attributes.position.setZ(k,z+.088*offset);
      flex.set([.0034*side*curl,(side<0?.0027:.00081)*curl,.093*offset],3*k);
    } else if(joint===7||joint===11) {
      const reach=1-T.MathUtils.smoothstep(side*x,.006,.05);
      flex.set([-.0017*side*reach,(side<0?.0021:.0013)*reach,-.0057*reach],3*k);
    }
  }
  hand.morphTargetsRelative=true;
  hand.morphAttributes.position=[new T.BufferAttribute(flex,3)];
  const skin=model.mat.clone();
  // Match the cropped 896 x 480 palm relief to the same padded UV layout
  // as the character's colour atlas. No extra full-body texture is needed.
  const tile=model.mat.userData.tile,f=2048/(tile-5);
  const contour=model.hands;
  contour.repeat.set(2*tile*f/896,2*tile*f/480);
  contour.offset.set((-2.5*f-704)/896,-(tile+2.5)*f/480);
  contour.anisotropy=4;
  skin.normalMap=contour;skin.normalScale.setScalar(.71);
  skin.color.set(0xf5e9e4);skin.roughness=.536;
  const mesh=new T.Mesh(hand,skin);
  mesh.name='Folded hands';mesh.position.copy(lift);
  mesh.receiveShadow=true;mesh.castShadow=true;
  return mesh;
}

function sleeve(parts,cloth,model,d) {
  const side=d<0?'.L':'.R';
  const wrist=new V().fromArray(model.meta.joints['hand'+side]);
  const axis=new V().fromArray(model.meta.joints['lowerarm'+side]).sub(wrist).normalize();
  wrist.add(lift);
  const path=new T.CatmullRomCurve3([
    wrist.clone().addScaledVector(axis,.002),
    wrist.clone().addScaledVector(axis,.026),
    new V(.139*d,.325-.023*d,-.113),
    new V(.171*d,.281-.012*d,-.079),
    new V(.162*d,.228,-.06),
    new V(.118*d,.186,-.089)
  ]);
  const section=(t,r,ao,rib=false)=>{
    const center=path.getPoint(t),axis=path.getTangent(t);
    const a=axis.clone().cross(new V(0,0,1)).normalize(),b=a.clone().cross(axis).normalize();
    return Array.from({length:37},(_,j)=>{
      const phi=Math.PI*j/18,c=Math.cos(phi),s=Math.sin(phi);
      const ripple=Math.sin(71*t+2.7*Math.cos(phi+d))+.6*Math.cos(48*t+4.3*Math.sin(2*phi));
      const wrinkle=rib?.00069*Math.cos(phi*18):.00216*ripple+.00139*Math.cos(7*phi+13*t);
      const v=center.clone().addScaledVector(a,(r+wrinkle)*c).addScaledVector(b,(r*.97+wrinkle)*s);
      return [v.x,v.y,v.z,ao*(.86+.11*ripple+(rib?.095*Math.cos(phi*18):0)),j/13,t*4.2];
    });
  };
  parts.grid(cloth,0x364358,[[0,.018,.39],[.005,.032,.65],[.016,.035,1.02],[.022,.0357,1.18],[.027,.035,.91],
    [.079,.0355,.88],[.122,.0356,.99],[.128,.0362,1.41],[.133,.0361,1.47],[.142,.0356,.77],
    [.152,.036,.93],[.174,.0375,1.15],[.18,.036,.68]]
    .map(([t,r,ao])=>section(t,r,ao,true)));
  parts.grid(cloth,0x445370,Array.from({length:62},(_,i)=>{
    const t=.174+i*.826/61;
    const radius=.035+.011*T.MathUtils.smoothstep(t,.172,.288)+.003*Math.sin(t*3);
    return section(t,radius,i<3?.57+i*.19:1-.38*T.MathUtils.smoothstep(t,.59,.91));
  }));
}

export function viewerArms(root,model) {
  const group=new T.Group(),base=new V().fromArray(seatAt(0,0));
  group.name='Window seat · forearms';
  const hands=fingers(model);
  group.position.copy(base);group.add(hands);
  const knit=fabricTexture('fabric');
  const cloth=new T.MeshStandardMaterial({map:knit,vertexColors:true,roughness:.92,side:T.DoubleSide,bumpMap:knit,bumpScale:.00037});
  const parts=new Parts();
  sleeve(parts,cloth,model,-1);sleeve(parts,cloth,model,1);
  parts.add(group,null,true,'Gathered cuffs');
  root.add(group);
  return s=>{
    const elapsed=Math.max(0,s.t-18);
    const recoil=T.MathUtils.smoothstep(elapsed,.084,.25)-.67*T.MathUtils.smoothstep(elapsed,.35,.89);
    const shake=Math.sin(elapsed*27)*Math.exp(-elapsed*4.7);
    hands.morphTargetInfluences[0]=.079+.049*Math.sin(s.t*1.23)+.82*recoil+.23*T.MathUtils.smoothstep(elapsed,.3,1.1);
    group.position.y=base.y+.0018*Math.sin(s.t*1.49)+.024*recoil+.007*shake;
    group.rotation.set(-.015*recoil,.007*Math.sin(s.t*.71)+.031*recoil,.026*shake);
  };
}
