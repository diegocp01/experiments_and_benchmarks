import * as T from './vendor/three.module.js';

// Retain indexed vertices, normals, fabric vertex colours and every painted UV.
export function batchStatic(scene) {
  scene.updateMatrixWorld(true);
  const batches=new Map(),toRemove=[];
  function collect(o) {
    if(o.userData.dynamic||o.userData.keep||o.isInstancedMesh)return;
    if(o.isMesh&&!Array.isArray(o.material)&&o.geometry.attributes.position){
      const k=o.material.uuid+'|'+o.renderOrder+'|'+o.castShadow+'|'+o.receiveShadow+'|'+!!o.geometry.attributes.color;
      if(!batches.has(k))batches.set(k,[]);
      batches.get(k).push(o);
    }
    for(const c of o.children)collect(c);
  }
  collect(scene);
  for(const objects of batches.values()){
    if(objects.length<2)continue;
    const sample=objects[0];
    let n=0,ic=0;
    for(const o of objects){const g=o.geometry;n+=g.attributes.position.count;ic+=g.index?.count??g.attributes.position.count;}
    const pos=new Float32Array(n*3),norm=new Float32Array(n*3),uv=new Float32Array(n*2);
    const color=sample.geometry.attributes.color?new Float32Array(n*3):null;
    const indices=n<65535?new Uint16Array(ic):new Uint32Array(ic);
    let base=0,index=0;const p=new T.Vector3(),normalMatrix=new T.Matrix3();
    for(const o of objects){
      const {position:a,normal:b,uv:c,color:vc}=o.geometry.attributes,idx=o.geometry.index;
      normalMatrix.getNormalMatrix(o.matrixWorld);
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).toArray(pos,(base+i)*3);
        if(b)p.fromBufferAttribute(b,i).applyNormalMatrix(normalMatrix).toArray(norm,(base+i)*3);
        if(c){uv[(base+i)*2]=c.getX(i);uv[(base+i)*2+1]=c.getY(i);}
        if(color&&vc)p.fromBufferAttribute(vc,i).toArray(color,(base+i)*3);
      }
      const reverse=o.matrixWorld.determinant()<0;
      for(let i=0;i<(idx?.count??a.count);i++){
        const j=reverse?Math.floor(i/3)*3+[0,2,1][i%3]:i;
        indices[index++]=base+(idx?idx.getX(j):j);
      }
      base+=a.count;toRemove.push(o);
    }
    const geo=new T.BufferGeometry();geo.setIndex(new T.BufferAttribute(indices,1));
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(norm,3));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));if(color)geo.setAttribute('color',new T.BufferAttribute(color,3));
    geo.computeBoundingSphere();const mesh=new T.Mesh(geo,sample.material);mesh.castShadow=sample.castShadow;mesh.receiveShadow=sample.receiveShadow;mesh.renderOrder=sample.renderOrder;
    scene.add(mesh);
  }
  for(const o of toRemove)o.removeFromParent();
}
