import * as T from 'three';
import { lightCabin } from './cabin/light.js';
import { indirect } from './cabin/indirect.js';
import { passengers } from './cabin/passengers.js';
import { materials } from './cabin/meshes.js';
import { buildShell } from './cabin/shell.js';
import { buildSeats, serving } from './cabin/seats.js';

// If the entire frustum enters the port window surround, nothing else in
// the cabin can be visible. Test the four corners in aircraft-local space
// instead of relying on the bounding spheres of 30 instanced seat rows.
function throughWindow(root,camera) {
  if(!camera)return false;
  root.updateWorldMatrix(true,false);
  const eye=new T.Vector3().copy(camera.position).applyMatrix4(new T.Matrix4().copy(root.matrixWorld).invert());
  const q=root.getWorldQuaternion(new T.Quaternion()).invert().multiply(camera.quaternion);
  const ray=new T.Vector3(),tan=Math.tan(T.MathUtils.degToRad(camera.fov/2));
  for(const a of [-1,1]) for(const b of [-1,1]) {
    ray.set(a*tan*camera.aspect,b*tan,-1).applyQuaternion(q);
    if(ray.x>=-.12)return false;
    const d=(-1.8-eye.x)/ray.x;
    if(Math.abs(eye.z+ray.z*d+6.4)>.308||Math.abs(eye.y+ray.y*d-.65)>.35)return false;
  }
  return true;
}

// An instanced draw otherwise has one bounding sphere for the entire cabin.
// Compact it by the exact local bounds of each seat, window and bin. Shadow
// casters keep a guard volume all the way to the opposite wall in the sun's
// direction, so unseen objects continue to shadow visible ones.
function staticBatches(interior) {
  const groups=[];
  for(const mesh of interior.children) {
    if(!mesh.isInstancedMesh||mesh.count<2)continue;
    const geo=mesh.geometry;
    geo.computeBoundingBox();
    const items=Array.from({length:mesh.count},(_,i)=>{
      const matrix=new T.Matrix4();
      mesh.getMatrixAt(i,matrix);
      const direct=geo.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.012);
      const bounds=direct.clone();
      if(mesh.castShadow) {
        const distance=Math.max(.01,1.94-bounds.min.x);
        bounds.max.x+=distance;
        bounds.min.y-=distance*.42;
        bounds.max.y+=distance*.19;
        bounds.min.z-=distance*.21;
        bounds.max.z+=distance*.49;
      }
      return {bounds,direct,matrix};
    });
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    const batch={mesh,items,ids:items.map((_,i)=>i),visible:items.length,shadows:items.length};
    if(mesh.castShadow) {
      // Keep shadow casters beyond the screen edge in the same instance
      // buffer. Only the depth pass needs to draw that trailing section.
      mesh.onBeforeRender=()=>mesh.count=batch.visible;
      mesh.onAfterRender=()=>mesh.count=batch.shadows;
    }
    groups.push(batch);
  }
  return frustum=>{
    for(const batch of groups) {
      const {mesh,items,ids}=batch;
      let count=0,changed=false;
      const add=i=>{
        if(i!==ids[count]) {
          mesh.setMatrixAt(count,items[i].matrix);ids[count]=i;changed=true;
        }
        count++;
      };
      for(let i=0;i<items.length;i++) {
        const item=items[i];
        item.visible=!frustum||frustum.intersectsBox(item.direct);
        if(item.visible)add(i);
      }
      batch.visible=count;
      if(frustum&&mesh.castShadow)for(let i=0;i<items.length;i++)
        if(!items[i].visible&&frustum.intersectsBox(items[i].bounds))add(i);
      batch.shadows=count;
      if(changed)mesh.instanceMatrix.needsUpdate=true;
      mesh.visible=count>0;mesh.count=count;
    }
  };
}

export function createCabin() {
  const root=new T.Group(),interior=new T.Group();
  root.name='Passenger cabin';interior.name='Interior';
  root.add(interior);
  const mats=materials();
  buildShell(interior,mats,root);
  buildSeats(interior,mats);
  const drink=serving(interior,mats);
  const cull=staticBatches(interior);
  const projection=new T.Matrix4(),frustum=new T.Frustum();
  const cast=passengers(interior);
  let light;
  const ready=Promise.all([cast.ready,indirect()]).then(([,volume])=>{light=lightCabin(root,null,volume)});
  return {root,ready,update(s,dt,view,camera) {
    root.visible=view==='passenger';
    if(!root.visible)return;
    light?.(camera);
    interior.visible=!throughWindow(root,camera);
    if(!interior.visible)return;
    if(camera)frustum.setFromProjectionMatrix(projection.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(root.matrixWorld));
    cull(camera?frustum:null);
    drink(s);cast.update(s,camera?frustum:null);
  }};
}
