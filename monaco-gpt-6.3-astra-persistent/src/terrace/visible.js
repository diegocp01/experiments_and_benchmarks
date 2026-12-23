import * as T from 'three';
import {V,clamp} from './kit.js';

// The camera stands inside the bounding spheres of several wide batches.
// Test smaller contiguous index runs in the apartment's own coordinate system,
// so a turn toward the sea can skip the salon entirely, without extra draws.
function runs(m) {
  const {index,attributes:{position}}=m.geometry;
  const size=840, boxes=[];
  for(let first=0;first<index.count;first+=size){
    const box=new T.Box3(),p=V();
    for(let i=first,end=Math.min(first+size,index.count);i<end;i++)box.expandByPoint(p.fromBufferAttribute(position,index.getX(i)));
    box.expandByScalar(.04);boxes.push(box);
  }
  return frustum=>{
    let a=0,b=boxes.length-1;
    if(frustum){
      while(a<=b&&!frustum.intersectsBox(boxes[a]))a++;
      while(b>a&&!frustum.intersectsBox(boxes[b]))b--;
    }
    m.visible=a<=b;
    m.geometry.setDrawRange(a*size,Math.min((b+1)*size,index.count)-a*size);
  };
}

export function visibility(root,groups,table) {
  const frustum=new T.Frustum(),vp=new T.Matrix4(),inv=new T.Matrix4(),eye=V();
  const tableBounds=new T.Box3().setFromObject(table);
  const parts=groups.flatMap(group=>group.children.map(runs));
  const actors=[],phone=new T.Sphere(V(),.108),forward=V();
  const view={
    eye,factor:1,
    seesPhone(actor,model) {
      const center=phone.center.copy(model.position).applyQuaternion(actor.root.quaternion).add(actor.root.position);
      forward.set(0,0,-1).applyQuaternion(model.quaternion).applyQuaternion(actor.root.quaternion);
      return frustum.intersectsSphere(phone)&&forward.dot(eye)>forward.dot(center);
    },
    sees(actor,i) {
      const box=actors[i]??(actors[i]=new T.Box3());
      const {x,z}=actor.root.position;
      // Paul's tray moves east with him. The other bounds include their hands
      // and the swept radius of the phone when filming an approaching car.
      if(actor.key==='paul'){
        box.min.set(x-.43,0,1.70);box.max.set(x+.63,1.96,2.64);
      }else{
        const r=actor.key==='luc'?.374:.538;
        box.min.set(x-r,-.01,z-.61);box.max.set(x+r,2.117,z+.29);
      }
      return frustum.intersectsBox(box);
    }
  };
  return camera=>{
    if(camera){
      camera.updateMatrixWorld();root.updateWorldMatrix(true,false);
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld);
      frustum.setFromProjectionMatrix(vp);
      eye.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
      view.factor=clamp(Math.tan(camera.fov*Math.PI/360)/.602,.11,1.2);
    }
    for(const check of parts)check(camera?frustum:null);
    table.visible=!camera||frustum.intersectsBox(tableBounds);
    return camera?view:null;
  };
}
