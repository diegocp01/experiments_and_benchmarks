import * as THREE from 'three/webgpu';
import {Fn,If,Break,vec3,vec4,float,int,ivec3,instanceIndex,textureStore,texture3D,depth,modelWorldMatrix,cameraViewMatrix,cameraProjectionMatrix,cameraPosition,mix,varying} from 'three/tsl';
import {RaymarchingBox} from 'three/addons/tsl/utils/Raymarching.js';
export function createSurface(renderer,scene,fluid){
 const tex=new THREE.Storage3DTexture(64,32,32);tex.type=THREE.HalfFloatType;tex.minFilter=tex.magFilter=THREE.LinearFilter;
 const copy=Fn(()=>{const i=int(instanceIndex),x=i.div(1024),y=i.div(32).mod(32),z=i.mod(32);textureStore(tex,ivec3(x,y,z),vec4(fluid.cellBufferFloat.element(instanceIndex).w.div(fluid.restDensity),0,0,1));})().compute(64*32*32);
 const density=texture3D(tex),sample=p=>density.sample(p).level(0).r;
 const particleUV=varying(fluid.particleBuffer.element(instanceIndex).get('position'));
 fluid.particles.material.opacityNode=mix(sample(particleUV).lessThan(.38).select(1,0),1,fluid.particleMode);fluid.particles.material.alphaTest=.5;
 const mat=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide});
 mat.fragmentNode=Fn(()=>{
  const hit=vec3(0).toVar(),found=float(0).toVar();
  RaymarchingBox(144,({positionRay})=>{If(sample(positionRay.add(.5)).greaterThan(.38),()=>{hit.assign(positionRay);found.assign(1);Break();});});
  found.lessThan(.5).discard();
 const world=modelWorldMatrix.mul(vec4(hit,1));const clip=cameraProjectionMatrix.mul(cameraViewMatrix).mul(world);depth.assign(clip.z.div(clip.w)).toStack();
  const p=hit.add(.5),ex=vec3(1/64,0,0),ey=vec3(0,1/32,0),ez=vec3(0,0,1/32);
  const n=vec3(sample(p.sub(ex)).sub(sample(p.add(ex))),sample(p.sub(ey)).sub(sample(p.add(ey))),sample(p.sub(ez)).sub(sample(p.add(ez)))).div(vec3(24/64,12/32,12.13/32)).normalize();
  const view=cameraPosition.sub(world.xyz).normalize();const fresnel=float(1).sub(n.dot(view).max(0)).pow(5);
  const light=vec3(-.4,1,.7).normalize(),diff=n.dot(light).max(0),spec=n.dot(light.add(view).normalize()).max(0).pow(90);
  const color=mix(vec3(.015,.18,.22).mul(diff.mul(.65).add(.5)),vec3(.57,.70,.71),fresnel.mul(.8)).add(spec.mul(.85));
  return vec4(color,1);
 })();
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat);mesh.scale.set(24,12,12.13);mesh.position.y=6;mesh.frustumCulled=false;scene.add(mesh);
 return {mesh,copy,update(){renderer.compute(copy);}};
}
