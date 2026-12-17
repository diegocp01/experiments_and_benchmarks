import * as T from '../vendor/three.module.min.js';
import {gate,waterline,floorY,terrainHeight} from './terrain.js';
import {country} from './valley.js';
import {abs,cos,sin,mix,hypot,min,max,floor,clamp,smooth} from './math.js';
import {M} from './mesh.js';

const diagonal=Math.SQRT1_2;
export function footing(x,z,outer=country){
 const u=(x-gate[0]+z-gate[2])*diagonal;
 const b=abs(x-gate[0]-z+gate[2])*diagonal;
 if(u>=-6.21&&u<=18.21&&b<2.18)return floorY+.06-.377*max(0,u-2.9);
 // The ward follows the eight sides of the enclosing curtain.
 if(abs(x)<25.5&&z> -17.75&&z<16.87&&abs(x)-z<33.04&&abs(x)+z<33.6)return floorY;
 if(waterline(x,z)<.025||hypot(x,z)>203)return -Infinity;
 return hypot(x,z)<40?terrainHeight(x,z):outer(x,z);
}
const key=(x,z)=>floor(x/2)*1024+floor(z/2);
// The outside hills use larger triangles than the original floodplain.
// Interpolate within the rendered facet to avoid a floating or buried eye.
export function hills(world){
 const bins=new Map();
 for(const geo of world.districts.slice(0,world.basinChunks)){
  const a=geo.attributes.position.array,ix=geo.index.array;
  for(let j=0;j<ix.length;j+=3){
   const m=ix[j]*3,n=ix[j+1]*3,r=ix[j+2]*3,x=a[m],z=a[m+2];
   if(x*x+z*z>216**2)continue;
   const a1=a[n]-x,b1=a[n+2]-z,a2=a[r]-x,b2=a[r+2]-z;
   const det=a1*b2-a2*b1;
   if(abs(det)<1e-8)continue;
   const facet=[x,z,a[m+1],b2/det,-a2/det,-b1/det,a1/det,a[n+1]-a[m+1],a[r+1]-a[m+1]];
   const ix0=floor(min(x,a[n],a[r])/2),ix1=floor(max(x,a[n],a[r])/2);
   const iz0=floor(min(z,a[n+2],a[r+2])/2),iz1=floor(max(z,a[n+2],a[r+2])/2);
   for(let i=ix0;i<=ix1;i++)for(let k=iz0;k<=iz1;k++){
    const id=i*1024+k;
    if(!bins.has(id))bins.set(id,[]);
    bins.get(id).push(facet);
   }
  }
 }
 return (x,z)=>{
  const bin=bins.get(key(x,z));
  if(bin)for(let q of bin){
   const dx=x-q[0],dz=z-q[1];
   const u=q[3]*dx+q[4]*dz,v=q[5]*dx+q[6]*dz;
   if(u>=-.00001&&v>=-.00001&&u+v<=1.00001)return q[2]+q[7]*u+q[8]*v;
  }
  return terrainHeight(x,z);
 };
}
// Index the actual built triangles lazily. This keeps a walking viewer out
// of narrow posts, carts, trees and flying buttresses as well as walls.
export function obstacles(world){
 const cells=new Map(),skip=new Set([M.grassBlade,M.grass,M.dirt,M.leaf,M.pave,M.glow]);
 for(const geo of [...world.static,...world.districts.slice(world.basinChunks)]){
  const arr=geo.attributes.position.array,index=geo.index.array,pig=geo.attributes.pigment.array;
  if(geo.boundingBox.min.y>30||geo.boundingBox.max.y<.55)continue;
  for(let j=0;j<index.length;j+=3){
   const i=index[j],a=i*3,b=index[j+1]*3,c=index[j+2]*3;
   if(skip.has(pig[i*4+3]))continue;
   const h=max(arr[a+1],arr[b+1],arr[c+1]),l=min(arr[a+1],arr[b+1],arr[c+1]);
   if(h<.55||l>32)continue;
   const x0=floor((min(arr[a],arr[b],arr[c])-.31)/2),x1=floor((max(arr[a],arr[b],arr[c])+.31)/2);
   const z0=floor((min(arr[a+2],arr[b+2],arr[c+2])-.31)/2),z1=floor((max(arr[a+2],arr[b+2],arr[c+2])+.31)/2);
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const k=x*1024+z;
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(arr,a,b,c,l,h);
   }
  }
 }
 const trunks=world.trees.filter(([x,y,z])=>hypot(x,z)<207);
 const A=new T.Vector3(),B=A.clone(),C=A.clone(),eye=A.clone(),q=A.clone();
 const wall=new T.Triangle(A,B,C);
 function blocked(x,y,z){
  if(!Number.isFinite(y))return true;
  if(hypot(x,z)>76)for(const [u,,v,h] of trunks)if((x-u)**2+(z-v)**2<(.25+h*.017)**2)return true;
  const tris=cells.get(key(x,z));
  if(!tris)return false;
  for(let j=0;j<tris.length;j+=6){
   if(tris[j+4]>y+1.91||tris[j+5]<y+.38)continue;
   const p=tris[j];
   A.fromArray(p,tris[j+1]);B.fromArray(p,tris[j+2]);C.fromArray(p,tris[j+3]);
   for(let h of [1.63,1.15,.67]){
    eye.set(x,y+h,z);wall.closestPointToPoint(eye,q);
    if(q.distanceToSquared(eye)<.0784)return true;
   }
  }
  return false;
 }
 // A line test through the same spatial index shortens a tracking camera
 // that would otherwise pass behind a wall, post or tree trunk.
 const from=new T.Vector3(),dir=from.clone(),ray=new T.Ray(from,dir);
 blocked.clearance=(state,r)=>{
  let [x,y,z,a,b]=state;
  from.set(x,y,z);dir.set(sin(a)*cos(b),sin(b),cos(a)*cos(b));
  let previous=-Infinity;
  for(let t=0;t<r+.29;t+=.29){
   const k=key(x+dir.x*t,z+dir.z*t);
   if(k===previous)continue;
   previous=k;
   const tris=cells.get(k);
   if(!tris)continue;
   const h=y+dir.y*t;
   for(let j=0;j<tris.length;j+=6){
    if(tris[j+4]>h+3||tris[j+5]<h-3)continue;
    const p=tris[j];
    A.fromArray(p,tris[j+1]);B.fromArray(p,tris[j+2]);C.fromArray(p,tris[j+3]);
    if(!ray.intersectTriangle(A,B,C,false,q))continue;
    const d=q.distanceTo(from);
    if(d>.42&&d<r+.146)r=max(.38,d-.146);
   }
  }
  return r;
 };
 return blocked;
}
export function pedestrian(world){
 const keys=new Set();
 let hit,field,active=false,lens=1,fov=1,speed=0,pace=0;
 const p=[0,0,0];
 function enter(){
  if(active)return;
  hit??=obstacles(world);field??=hills(world);
  p[0]=37.16;p[2]=27.21;p[1]=footing(p[0],p[2]);
  active=true;speed=0;pace=0;lens=fov=1;
 }
 function advance(dx,dz){
  const x=p[0]+dx,z=p[2]+dz,y=footing(x,z,field);
  if(abs(y-p[1])>.428||hit(x,y,z))return false;
  p[0]=x;p[1]=y;p[2]=z;
  return true;
 }
 let rise=0,head=0;
 function step(dt,state,goal){
  let u=+keys.has('KeyD')-keys.has('KeyA'),v=+keys.has('KeyW')-keys.has('KeyS');
  const mag=hypot(u,v),sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
  let a=state[3],b=state[4],m=dt*(sprint?5.69:2.53)/max(1,mag);
  const dx=m*(u*cos(a)-v*sin(a)),dz=m*(-u*sin(a)-v*cos(a));
  const steps=Math.ceil(m/.107);let distance=0;
  if(mag)for(let i=0;i<steps;i++){
   if(advance(dx/steps,dz/steps)||advance(dx/steps,0)||advance(0,dz/steps))distance+=m/steps;
  }
  if(!dt){rise=p[1];head=0}
  fov=mix(fov,lens,1-Math.exp(-dt*14));
  speed=mix(speed,distance/max(dt,.0001),1-Math.exp(-dt*11));
  pace+=distance*(sprint?3.19:4.438);head+=dt;
  rise=mix(rise,p[1],1-Math.exp(-dt*24));
  let bob=.011*sin(head*2.89)+min(.052,speed*.014)*sin(2*pace);
  let side=min(.041,speed*.013)*cos(pace),d=7.5;
  const center=[p[0]+side*cos(a)-d*cos(b)*sin(a),rise+1.661+bob-d*sin(b),p[2]-side*sin(a)-d*cos(b)*cos(a)];
  for(let i=0;i<3;i++)state[i]=goal[i]=center[i];
  state[5]=goal[5]=d;
 }
 const clearance=(state,r)=>{hit??=obstacles(world);return hit.clearance(state,r)};
 return {enter,keys,step,p,clearance,get active(){return active},get fov(){return fov},zoom(s){lens=clamp(lens*s,.237,1.26)},leave(){active=false;keys.clear()}};
}
