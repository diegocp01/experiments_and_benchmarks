import * as T from 'three';
import {pos} from './mesh.js';
import {V,clearKit} from '../terrace/kit.js';
import {duplicate} from '../terrace/people.js';
import {equipment} from '../terrace/equipment.js';
import {perform} from '../terrace/duties.js';
import {staffMaterials,uniform,roles,prints} from '../terrace/staffSuit.js';

const {PI,cos,sin}=Math;
const tmp=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere();
const stride=256*4;

function batch(root,name,geometry,materials,capacity,far){
  const {mat,depth}=materials;
  const slot=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
  slot.setUsage(T.DynamicDrawUsage);geometry.setAttribute('staffID',slot);
  const mesh=new T.InstancedMesh(geometry,mat,capacity);
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!far;
  mesh.name='Circuit personnel · '+name;
  mesh.customDepthMaterial=depth;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);
  function begin(){mesh.count=0}
  function push(a){
    const i=mesh.count++;
    mesh.setMatrixAt(i,a.matrix);
    slot.setX(i,a.slot);
  }
  function end(){
    mesh.visible=mesh.count>0;
    if(!mesh.visible)return;
    slot.clearUpdateRanges();slot.addUpdateRange(0,mesh.count);slot.needsUpdate=true;
    const matrix=mesh.instanceMatrix;
    matrix.clearUpdateRanges();matrix.addUpdateRange(0,mesh.count*16);matrix.needsUpdate=true;
  }
  return {mesh,begin,push,end};
}
function bodyGeometry(source,lod){
  const geometry=new T.BufferGeometry();
  const {geo,levels}=source.data;
  for(const [key,attribute] of Object.entries(geo.attributes))geometry.setAttribute(key,attribute);
  geometry.setIndex(levels[lod]);return geometry;
}

/**
 * Positions are world-space points at the shoe soles. Yaw zero faces -Z.
 * A seat value gives the height of a chair above that point. Call seal once
 * after populating the circuit. The returned handles can be hidden, recolored
 * or have their flag exchanged without rebuilding GPU buffers.
 */
export function createTrackStaff(scene,terrace) {
  const root=new T.Group();root.name='Commissaires · médias · équipes';scene.add(root);
  const cast=terrace.staffCast.map(actor=>duplicate(actor));
  const list=[],all=[],uniforms=[],gear={},targets=[];
  let atlas;
  function at(options){
    if(atlas)throw Error('Place circuit personnel before calling seal()');
    const i=list.length;
    const {position,yaw=0,role='marshal',phase=(i*1.92347+1.71)%16.9}=options;
    if(!roles.includes(role))throw Error('Unknown circuit role '+role);
    const variant=Math.abs(Math.trunc(options.variant??i));
    const body=variant%cast.length;
    const scale=options.scale??(1+.019*sin(i*5.36+variant));
    const matrix=new T.Matrix4().makeRotationY(yaw+PI);
    matrix.scale(V(scale,scale,scale)).setPosition(position);
    const a={visible:true,flag:'yellow',waving:true,...options,position:position.clone(),body,role,slot:i,
      variant,matrix,phase,scale,seat:options.seat===true?.471:(options.seat||0),fx:-sin(yaw),fz:-cos(yaw),
      pin:V(-.034,.002,.437),yawAim:0,tiltAim:0,interest:0,last:-Infinity,lock:-1};
    list.push(a);return a;
  }
  function seal(){
    if(atlas)return;
    const data=new Float32Array(stride*Math.max(1,list.length));
    atlas=new T.DataTexture(data,256,Math.max(1,list.length),T.RGBAFormat,T.FloatType);
    atlas.name='Circuit personnel · joint palettes';
    atlas.needsUpdate=true;
    if(!list.length)return;
    const labels=prints();
    const bodySizes=cast.map(()=>0),gearSizes={};
    for(const a of list){
      bodySizes[a.body]++;gearSizes[a.role]=(gearSizes[a.role]||0)+1;
      a.row=data.subarray(a.slot*stride,(a.slot+1)*stride);
      uniform(a,cast[a.body]);
      a.shirt=a.tint;a.cloth=a.flag;a.livery=a.team;
    }
    for(const [variant,n] of bodySizes.entries()){
      if(!n)continue;
      const source=cast[variant];
      const near=staffMaterials(atlas,labels,source.data.map,false),far=staffMaterials(atlas,labels,source.data.map,true);
      uniforms[variant]=[0,1,2,3].map(i=>batch(root,source.key+' · '+i,bodyGeometry(source,i),i>=2?far:near,n,i>=2));
      all.push(...uniforms[variant]);
    }
    const detailed=staffMaterials(atlas,labels,null,false),reduced=staffMaterials(atlas,labels,null,true);
    for(const [role,n] of Object.entries(gearSizes)){
      gear[role]=[false,true].map(far=>batch(root,role+' · '+(+far),equipment(role,far),far?reduced:detailed,n,far));
      all.push(...gear[role]);
    }
    clearKit();
  }
  function update({time=0,camera,cars,sim,quality=1}={}){
    if(!atlas)seal();
    if(!list.length)return;
    if(camera){
      camera.updateMatrixWorld(true);
      frustum.setFromProjectionMatrix(tmp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    targets.length=0;
    if(cars?.length){
      for(const car of cars){
        const p=car?.root?.position??car?.position;if(p)targets.push(p);
      }
    }else if(sim?.cars)for(const c of sim.cars)targets.push(pos(c.s,c.d,0));
    const win=!!sim?.player?.finish;
    const scale=(camera?.projectionMatrix.elements[5]??1.65)/1.65;
    const detail=Math.max(.69,Math.min(3.82,scale))*(quality<.72?.79:1);
    const range=148+Math.max(0,detail-1)*46;
    let changed=false,visible=0,solved=0;
    for(const group of all)group.begin();
    for(const a of list){
      if(!a.visible)continue;
      const p=a.position;
      sphere.center.copy(p);sphere.center.y+=a.seat?.697:.947;sphere.radius=a.role==='flag'?1.954:1.241;
      const distance=camera?camera.position.distanceTo(sphere.center):1;
      if(distance>range||camera&&distance>5.3&&!frustum.intersectsSphere(sphere))continue;
      const d=distance/detail;
      const lod=d<6.4?0:d<16.9?1:d<43?2:3;
      const actor=cast[a.body];
      if(a.cloth!==a.flag||a.shirt!==a.tint||a.livery!==a.team){
        uniform(a,actor);a.cloth=a.flag;a.shirt=a.tint;a.livery=a.team;
        changed=true;
      }
      const hz=d<11.6?60:d<25?30:d<42?15:d<74?6:2;
      if(!Number.isFinite(a.last)||Math.floor((time+a.phase)*hz)!==Math.floor((a.last+a.phase)*hz)){
        perform(a,actor,time,targets,win);changed=true;solved++;
      }
      uniforms[a.body][lod].push(a);
      gear[a.role][+(d>13.)].push(a);visible++;
    }
    for(const group of all)group.end();
    if(changed)atlas.needsUpdate=true;
    return {visible,solved};
  }
  return {root,at,seal,update,list};
}
