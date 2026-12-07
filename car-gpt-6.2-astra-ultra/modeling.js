import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

export const standard = (color, metalness=0, roughness=.55, props={}) => new T.MeshStandardMaterial({color,metalness,roughness,...props});
export const vec = (x,y,z) => new T.Vector3(x,y,z);
const cube=new T.BoxGeometry(1,1,1), cylinder=new T.CylinderGeometry(1,1,1,12);
export function mesh(parent, geo, mat, x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat); m.position.set(x,y,z); parent.add(m); return m;
}
export function box(parent,mat,x,y,z,w,h,d) {
  const m=mesh(parent,cube,mat,x,y,z);m.scale.set(w,h,d);return m;
}
export function rod(parent,mat,a,b,r,rect=0) {
  const v=vec(...a), w=vec(...b), d=w.clone().sub(v);
  const m=mesh(parent,rect?cube:cylinder,mat);
  m.position.copy(v.addScaledVector(d,.5));m.scale.set(r,d.length(),rect||r);
  m.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return m;
}
export function stroke(parent,mat,pts,r) {
  const curve=new T.CatmullRomCurve3(pts.map(p=>vec(...p)));
  return mesh(parent,new T.TubeGeometry(curve,Math.max(9,pts.length*4),r,6,false),mat);
}
export function patch(parent,material,uCount,vCount,fn) {
  const verts=[], uv=[], idx=[];
  for(let i=0;i<=uCount;i++) for(let j=0;j<=vCount;j++){
    const u=i/uCount, v=j/vCount;
    verts.push(...fn(u,v)); uv.push(u,v);
    const a=i*(vCount+1)+j;
    if(i<uCount && j<vCount) idx.push(a,a+vCount+1,a+1, a+vCount+1,a+vCount+2,a+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return mesh(parent,g,material);
}
// Fold immobile components into one draw per finish, retaining moving groups separately.
export function batch(group) {
  const bins=new Map(), local=new T.Matrix4();
  group.updateWorldMatrix(true,true);
  const inv=group.matrixWorld.clone().invert();
  group.traverse(object=>{
    if(!object.isMesh) return;
    const g=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
    g.applyMatrix4(local.multiplyMatrices(inv,object.matrixWorld));
    for(const key of Object.keys(g.attributes)) if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);
    if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));
    if(!bins.has(object.material))bins.set(object.material,[]);
    bins.get(object.material).push(g);
  });
  group.clear();
  for(const [mat,geos] of bins){
    const merged=mergeGeometries(geos);
    for(const geo of geos)geo.dispose();
    const m=mesh(group,merged,mat);m.castShadow=!mat.transparent;m.receiveShadow=true;
  }
  return group;
}
export function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function rng(seed) {
  return () => {seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
