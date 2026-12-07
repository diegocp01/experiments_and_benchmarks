import * as THREE from 'three';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

export function batchStatic(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const bins = new Map();
  root.traverse(o => {
    if (!o.isMesh || o === root || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible) return;
    const g = o.geometry;
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!g.index, Object.keys(g.attributes).sort().join(',')].join('|');
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(o);
  });
  for (const meshes of bins.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0];
    const gs = meshes.map(o => o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld)));
    const geom = mergeGeometries(gs);
    if (geom) {
      const merged = new THREE.Mesh(geom, first.material);
      merged.castShadow = first.castShadow;
      merged.receiveShadow = first.receiveShadow;
      merged.renderOrder = first.renderOrder;
      root.add(merged);
      meshes.forEach(o=>o.removeFromParent());
    }
    gs.forEach(g=>g.dispose());
  }
  return root;
}
export function seeded(seed) {
  return () => { seed = Math.imul(1664525, seed) + 1013904223 | 0; return (seed >>> 0) / 4294967296; };
}
export const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth = (a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const material = (color, roughness=.7, metalness=0, extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const cube = new THREE.BoxGeometry(1,1,1);
export function mesh(group,geo,mat,x=0,y=0,z=0) {
  const o=new THREE.Mesh(geo,mat);
  o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;group.add(o);return o;
}
export function box(group,mat,x,y,z,w,h,d) {
  const o=mesh(group,cube,mat,x,y,z);o.scale.set(w,h,d);return o;
}
export function cylinder(group,mat,x,y,z,top,bottom,h,sides=24) {
  return mesh(group,new THREE.CylinderGeometry(top,bottom,h,sides),mat,x,y,z);
}
export function beam(group,mat,a,b,r,sides=8) {
  const v=new THREE.Vector3().fromArray(a),w=new THREE.Vector3().fromArray(b),d=w.clone().sub(v);
  const mid=v.add(w).multiplyScalar(.5);const o=cylinder(group,mat,mid.x,mid.y,mid.z,r,r,d.length(),sides);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;
}
export function canvasTexture(w,h,draw) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;return tex;
}
