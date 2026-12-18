// Each lamp has a small frustum. Crop the big scenery batches once, then only
// resubmit the triangles and skinned characters that can cast into that frustum.
import * as T from '../vendor/three.module.min.js';
import {chamber} from './section.js';

function staticSlice(geo,area) {
 if(!area.intersectsBox(geo.boundingBox))return;
 const {position}=geo.attributes,source=geo.index.array,points=position.array;
 const pick=[],a=area.min,b=area.max;
 for(let i=0;i<source.length;i+=3) {
  let u=source[i]*3,v=source[i+1]*3,w=source[i+2]*3;
  if(Math.max(points[u],points[v],points[w])<a.x||Math.min(points[u],points[v],points[w])>b.x||
     Math.max(points[u+1],points[v+1],points[w+1])<a.y||Math.min(points[u+1],points[v+1],points[w+1])>b.y||
     Math.max(points[u+2],points[v+2],points[w+2])<a.z||Math.min(points[u+2],points[v+2],points[w+2])>b.z)continue;
  pick.push(source[i],source[i+1],source[i+2]);
 }
 if(!pick.length)return;
 const result=new T.BufferGeometry();
 result.setIndex(pick);
 for(let k of Object.keys(geo.attributes))result.setAttribute(k,geo.attributes[k]);
 return result;
}
export function lampShadows(world,u,renderer,mobile) {
 const tile=mobile?256:512,full=tile*4;
 const atlas=new T.WebGLRenderTarget(full,full);
 atlas.depthTexture=new T.DepthTexture(full,full,T.UnsignedIntType);
 atlas.depthTexture.compareFunction=T.LessEqualCompare;
 atlas.depthTexture.minFilter=atlas.depthTexture.magFilter=T.LinearFilter;
 const transforms=Array.from({length:16},()=>new T.Matrix4());
 Object.assign(u,{lampVP:{value:transforms},lampMap:{value:atlas.depthTexture},lampTexel:{value:1/full}});
 const lamps=[];
 for(const l of world.lamps){
  if(!l.aim||lamps.length===16)continue;
  const index=lamps.length;
  l.shadow=index+1;
  const camera=new T.PerspectiveCamera(136,1,l.basket?.423*l.basket:.22,l.range+.2);
  camera.position.set(...l.p);
  if(l.aim[1]===-1)camera.up.set(0,0,-1);
  const target=new T.Vector3(...l.aim).normalize();
  const center=camera.position.clone().addScaledVector(target,l.range*.45);
  camera.lookAt(target.add(camera.position));camera.updateMatrixWorld();
  transforms[index].multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const area=new T.Box3().setFromCenterAndSize(camera.position,new T.Vector3().setScalar(l.range*2+.22));
  if(l.aim[1]===-1)area.max.y=camera.position.y;
  const scene=new T.Scene();
  const volume=new T.Sphere(camera.position.clone(),l.range+.284);
  lamps.push({camera,scene,center,area,index,light:l,frame:-20,seen:-2,volume,room:chamber(...l.p)});
 }
 function addGeometry(geometry,depth){
  if(!depth)return;
  for(const l of lamps){
   let part=staticSlice(geometry,l.area);
   if(!part)continue;
   const mesh=new T.Mesh(part,depth);
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
   l.scene.add(mesh);
  }
 }
 function addPeople(mesh,depth,group) {
  // Share the high-detail skin and the moving bone texture with the main pass.
  const src=mesh.geometry;
  for(const l of lamps) {
   let candidates=group.filter(actor=>{
    if(actor.band)return false;
    const points=actor.route||[actor.p],box=new T.Box3();
    for(const p of points)box.expandByPoint(new T.Vector3(...p));
    box.min.addScalar(-1.12);box.max.add(new T.Vector3(1.12,2.74,1.12));
    return box.intersectsBox(l.area);
   });
   if(!candidates.length)continue;
   let g=new T.InstancedBufferGeometry();
   g.index=src.index;
   for(const key of Object.keys(src.attributes))if(key!=='personData')g.setAttribute(key,src.attributes[key]);
   const data=new Float32Array(4*candidates.length);
   candidates.forEach((actor,i)=>{data[i*4]=actor.id;data[i*4+1]=+(actor.role==='horse')});
   g.setAttribute('personData',new T.InstancedBufferAttribute(data,4));
   g.instanceCount=candidates.length;
   const copy=new T.Mesh(g,depth);
   copy.frustumCulled=false;copy.matrixAutoUpdate=false;
   l.scene.add(copy);
  }
 }
 const temp=new T.Vector3(),active=[];
 let tick=0;
 function draw(frame,camera,force,frustum,observer,raw){
  if(!lamps.length)return;
  if(!tick){
   renderer.setRenderTarget(atlas);
   renderer.clear();
  }
  tick++;
  active.length=0;
  // Only the full shading pass uses moving lamp shadows. The reflection
  // uses the baked shell. Warm every newly exposed tile before drawing it.
  for(const l of lamps){
   if(!raw){
    if(!frustum.intersectsSphere(l.volume))continue;
    if(!camera.userData.opening&&observer!==6&&observer!==9){
     const sameFloor=observer>=0&&observer<=1&&l.room<=1||
        observer>=2&&observer<=4&&l.room>=2&&l.room<=4;
     if(!sameFloor&&observer!==l.room)continue;
    }
   }
   active.push(l);
   const p=temp.copy(l.center).project(camera);
   const visible=Math.max(Math.abs(p.x),Math.abs(p.y))<1.14&&p.z<1;
   const d=l.center.distanceTo(camera.position);
   l.priority=l.seen!==tick-1?Infinity:(frame-l.frame)*(visible?1:.26)/Math.max(4,d);
   l.seen=tick;
  }
  active.sort((a,b)=>b.priority-a.priority);
  atlas.scissorTest=true;
  for(let i=0;i<active.length;i++){
   const spot=active[i],id=spot.index;
   if(!force&&i>0&&Number.isFinite(spot.priority))break;
   // Move a shadow projection only when its tile is actually redrawn.
   // This keeps lamp coordinates and depth in agreement between updates.
   if(spot.light.suspended){
    spot.camera.position.set(...spot.light.p);
    spot.camera.updateMatrixWorld();
    transforms[id].multiplyMatrices(spot.camera.projectionMatrix,spot.camera.matrixWorldInverse);
   }
   atlas.viewport.set((id%4)*tile,Math.floor(id/4)*tile,tile,tile);
   atlas.scissor.copy(atlas.viewport);
   renderer.setRenderTarget(atlas);
   renderer.render(spot.scene,spot.camera);
   spot.frame=frame;
  }
 }
 return {addGeometry,addPeople,draw};
}
