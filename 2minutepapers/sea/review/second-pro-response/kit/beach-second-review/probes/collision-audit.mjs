import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
if(!root)throw new Error('Usage: node collision-audit.mjs /absolute/path/to/sea');
registerHooks({resolve(spec,ctx,next){
 if(spec==='three')return next(pathToFileURL(root+'/vendor/three/three.module.js').href,ctx);
 if(spec.startsWith('three/addons/'))return next(pathToFileURL(root+'/vendor/three/addons/'+spec.slice(13)).href,ctx);
 return next(spec,ctx);
}});
const THREE=await import('three');
const {buildShore,buildBed,ground,L,W}=await import(pathToFileURL(root+'/shore.js').href);
const {heightEnvelope}=await import(pathToFileURL(root+'/collision.js').href);
const n=512,nz=n/2,scene=new THREE.Scene(),shared={uFoamTex:{value:null}};
const placed=buildShore(scene,shared);const bed=buildBed(n,nz,placed);
const meshGround=heightEnvelope([placed.colliders[0]],L,W,n,nz,()=>-Infinity);
const indices=[];const terrainErrors=[];let maxPositive=0,positiveCount=0,sumSquared=0,counts={};
for(let k=0;k<bed.length;k+=4){
 if(bed[k+1]>.5)indices.push(k/4);
 else {
  const difference=bed[k]-meshGround[k];
  if(difference>1e-7)positiveCount++;
  maxPositive=Math.max(maxPositive,difference);sumSquared+=difference*difference;
  terrainErrors.push({index:k/4,difference});
 }
}
terrainErrors.sort((a,b)=>b.difference-a.difference);
const ray=new THREE.Raycaster(),sampledMeshes=new Map(),oldTestErrors=[];
const rayAt=k=>{const i=k%n,j=Math.floor(k/n);ray.set(new THREE.Vector3((i+.5)/n*L-L/2,40,W/2-(j+.5)/nz*W),new THREE.Vector3(0,-1,0));return ray.intersectObjects(placed.colliders,false)[0];};
for(let t=0;t<64;t++){
 const k=indices[Math.floor((t+.5)*indices.length/64)],hit=rayAt(k),idx=placed.colliders.indexOf(hit.object);
 sampledMeshes.set(idx,(sampledMeshes.get(idx)||0)+1);
 counts[hit.object.geometry.type]=(counts[hit.object.geometry.type]||0)+1;
 oldTestErrors.push(hit?Math.abs(hit.point.y-bed[k*4]):Infinity);
}
const worst=terrainErrors.slice(0,12).map(item=>{
 const hit=rayAt(item.index);return {...item,x:(item.index%n+.5)/n*L-L/2,z:W/2-(Math.floor(item.index/n)+.5)/nz*W,bed:bed[item.index*4],actualRayHeight:hit.point.y,rayDifference:bed[item.index*4]-hit.point.y};
});
console.log(JSON.stringify({grid:n,colliderCount:placed.colliders.length,obstacleCells:indices.length,terrainCells:terrainErrors.length,terrainEnvelopeExcessCount:positiveCount,terrainEnvelopeExcessMax:maxPositive,terrainEnvelopeExcessRms:Math.sqrt(sumSquared/terrainErrors.length),sampledMeshCount:sampledMeshes.size,sampleTypes:counts,sampledMeshes:[...sampledMeshes],old64SampleMaxError:Math.max(...oldTestErrors),worstTerrainCells:worst},null,2));
