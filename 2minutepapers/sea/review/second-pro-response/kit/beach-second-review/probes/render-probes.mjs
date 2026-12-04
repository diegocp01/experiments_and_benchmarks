import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const projectRoot=process.argv[2];
if(!projectRoot)throw new Error('Usage: node render-probes.mjs /path/to/sea');
const {PerspectiveCamera,Vector3,Vector4}=await import(pathToFileURL(resolve(projectRoot,'vendor/three/three.module.js')).href);
// Uses vendored math only, no WebGL.
const camera=new PerspectiveCamera(23.48,16/9,.5,400);
camera.position.set(-18.32,19.15,34.81);camera.lookAt(1.32,.95,-2.62);camera.updateMatrixWorld();
camera.position.set(-10,21,38);camera.lookAt(1.32,.95,-2.62);
const stale=camera.matrixWorld.clone();camera.updateWorldMatrix(true,false);
const fresh=camera.matrixWorld.clone();
const point=new Vector4(0,0,-35,1),a=point.clone().applyMatrix4(stale),b=point.clone().applyMatrix4(fresh);
const cameraError=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
assert(cameraError>1);
const after= camera.matrixWorld.clone();camera.updateMatrixWorld();
assert(after.equals(camera.matrixWorld));

// Vertical cut face z=0, flat bed y=0, water top y=3; camera above/in front.
const eye=new Vector3(0,4,8),p=new Vector3(0,1,0),n=new Vector3(0,0,1);
const incident=p.clone().sub(eye).normalize(),eta=1/1.333,dot=incident.dot(n);
const ray=incident.clone().multiplyScalar(eta).addScaledVector(n,-eta*dot-Math.sqrt(1-eta*eta*(1-dot*dot)));
const originalBack=eye.clone().addScaledVector(p.clone().sub(eye),eye.y/(eye.y-p.y));
const oldThickness=originalBack.distanceTo(p),exit=6.065/-ray.z;
const oldAdvance=Math.min(oldThickness,3/Math.max(Math.abs(ray.y),.2));
const newAdvance=Math.min(exit,p.y/-ray.y);
const actualHit=p.clone().addScaledVector(ray,p.y/-ray.y);
// A texture sample is the bed/camera-ray intersection through the projected endpoint.
function candidate(advance){
 const q=p.clone().addScaledVector(ray,advance),v=q.clone().sub(eye);
 return eye.clone().addScaledVector(v,-eye.y/v.y);
}
const oldHit=candidate(oldAdvance),newHit=candidate(newAdvance);
assert(newHit.distanceTo(actualHit)<1e-12);
assert(oldHit.distanceTo(actualHit)>.01);

// Exact one-dimensional analogue of display + normal caching at a flat wet/high-wall edge.
const N=64,dx=.1,h=Array.from({length:N},(_,i)=>i<32?2:0),bed=Array.from({length:N},(_,i)=>i<32?0:4);
const display=h.map((hc,i)=>{
 let sum=0,weight=0;
 for(let d=-1;d<=1;d++){const j=Math.max(0,Math.min(N-1,i+d)),w=2-Math.abs(d);if(h[j]>.012){sum+=(h[j]+bed[j])*w;weight+=w;}}
 return weight?sum/weight:hc+bed[i];
});
const normals=display.map((_,i)=>new Vector3(-(display[Math.min(N-1,i+1)]-display[Math.max(0,i-1)])/(2*dx),1,0).normalize());
function linear(array,u){const q=u*N-.5,i=Math.floor(q),f=q-i;return array[Math.max(0,Math.min(N-1,i))]*(1-f)+array[Math.max(0,Math.min(N-1,i+1))]*f;}
function normalSample(u){return new Vector3(linear(normals.map(n=>n.x),u),linear(normals.map(n=>n.y),u),0);}
const u0=31/63,u1=32/63;
const geom=new Vector3(-(linear(display,u1)-linear(display,u0))/(N*dx/63),1,0).normalize();
const shading=normalSample(u0).add(normalSample(u1)).normalize();
const angle=Math.acos(Math.min(1,geom.dot(shading)))*180/Math.PI;
assert(linear(h,.5)===1);assert(angle>20);

console.log(JSON.stringify({execution:'Node CPU only; not a WebGL run',camera:{matrixError:Math.max(...fresh.elements.map((v,i)=>Math.abs(v-stale.elements[i]))),worldReconstructionError:cameraError,patchedMatrixMatchesRenderer:true},flatCutFace:{incident:incident.toArray(),refracted:ray.toArray(),oldAdvance,newAdvance,oldCandidate:oldHit.toArray(),actualHit:actualHit.toArray(),oldHitError:oldHit.distanceTo(actualHit),newHitError:newHit.distanceTo(actualHit),oldThickness:oldHit.distanceTo(p),trueThickness:actualHit.distanceTo(p)},wetWallNormals:{waterDepthAtProbe:linear(h,.5),geometryNormal:geom.toArray(),cachedShadingNormal:shading.toArray(),normalAngleErrorDegrees:angle}},null,2));
