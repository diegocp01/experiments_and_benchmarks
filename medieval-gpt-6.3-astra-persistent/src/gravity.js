import * as T from '../vendor/three.module.min.js';
import {shots,relative} from './score.js';
import {random,sin,cos,clamp,mix,floor,TAU,smooth,max,min,abs,hypot} from './math.js';
import {waterline,terrainHeight} from './terrain.js';
import {MeshWriter,M} from './mesh.js';

// Rasterize the upper surfaces of the set once. Debris can land on roofs,
// steps, battlements and shores without live per-fragment raycasts.
export function contactField(world) {
 const density=5,W=401,H=321,cells=new Float32Array(W*H);
 for(const geo of world.static) {
  let b=geo.boundingBox;
  if(b.max.y<0||b.min.x>40||b.max.x< -40||b.min.z>32||b.max.z< -32)continue;
  const p=geo.attributes.position.array,ix=geo.index.array;
  for(let j=0;j<ix.length;j+=3){
   const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;
   const y=p[a+1],Y=p[b+1],T=p[c+1];
   if(max(Y,y,T)<.01)continue;
   const x=(p[a]+40)*density,z=(p[a+2]+32)*density,u=(p[b]+40)*density,v=(p[b+2]+32)*density,q=(p[c]+40)*density,h=(p[c+2]+32)*density;
   const dx=u-x,dz=v-z,ex=q-x,ez=h-z,area=dx*ez-dz*ex;
   if(abs(area)<.039)continue;
   const left=max(0,Math.ceil(min(x,u,q))),right=min(W-1,max(x,u,q)),low=max(0,Math.ceil(min(z,v,h))),high=min(H-1,max(z,v,h));
   for(let k=low;k<=high;k++)for(let i=left;i<=right;i++) {
    let A=((i-x)*ez-(k-z)*ex)/area,B=((k-z)*dx-(i-x)*dz)/area;
    if(A>=-.0001&&B>=-.0001&&A+B<=1.0001){
     const idx=i+k*W;
     cells[idx]=max(cells[idx],y+A*(Y-y)+B*(T-y));
    }
   }
  }
 }
 return (x,z)=>{
  let i=Math.round((x+40)*density),j=Math.round((z+32)*density);
  if(i<0||i>=W||j<0||j>=H)return max(0,terrainHeight(x,z));
  return cells[i+W*j];
 };
}
const rate=40,steps=rate*5;
export function fall(field,origin,velocity,radius,spin){
 const poses=new Float32Array((steps+1)*4),contacts=[];
 let [x,y,z]=origin,[dx,dy,dz]=velocity;
 let theta=0,dt=1/rate,end=steps,wet=false,rest=0;
 const put=i=>{
  poses[i*4]=x;poses[i*4+1]=y;poses[i*4+2]=z;poses[i*4+3]=theta;
 };
 put(0);
 for(let i=1;i<=steps;i++){
  let X=x+dx*dt,Y=y+(dy-4.905*dt)*dt,Z=z+dz*dt;
  dy-=9.81*dt;theta+=spin*dt;
  let ground=field(X,Z);
  // A high discontinuity against a wall reflects the outward component.
  if(i>3&&ground>y+radius+.257&&field(x,z)<=y+radius){
   if(field(X,z)>y+radius){dx*=-.41;X=x}
   if(field(x,Z)>y+radius){dz*=-.41;Z=z}
   if(field(X,Z)>y+radius){dx*=-.6;dz*=-.6;X=x;Z=z}
   ground=field(X,Z);spin*=-.79;
  }
  if(Y<radius&&ground>y+radius+.52){
   // In a deep overhang the highest surface may be well above the fragment.
   // The base is still solid, or water where the fragment is over the moat.
   ground=waterline(X,Z)<0?0:radius;
  }
  if(Y<ground+radius&&dy<0&&ground<y+radius+.52){
   if(dy< -2.61&&contacts.length<3)contacts.push({x:X,y:ground,z:Z,t:i*dt,wet:ground<=0,power:min(1,abs(dy)*.052)});
   if(ground<=0){
    y=0;wet=true;end=i;put(i);break;
   }
   Y=ground+radius;
   dx*=.62;dz*=.62;dy*=-.353;spin*=-.63;
   if(abs(dy)<.62&&hypot(dx,dz)<.48)rest++;
  }
  x=X;y=Y;z=Z;
  put(i);
  if(rest>=3){end=i;break}
 }
 return {poses:poses.slice(0,(end+1)*4),contacts,wet,duration:end/rate};
}
export function sample(track,t,out){
 let f=clamp(t,0,track.duration)*rate,i=floor(f),k=f-i;
 const p=track.poses,j=min(p.length-4,i*4);
 for(let c=0;c<4;c++)out[c]=mix(p[j+c],p[min(p.length-4,j+4)+c],k);
 return out;
}
export function fractures(world){
 const field=contactField(world),r=random(87361),pieces=[],chips=[],loose=new Map();
 const box=new T.Box3(),pt=new T.Vector3(),size=pt.clone();
 for(const group of world.breaks){
  const {first,last}=group,geo=world.static[group.group];
  box.makeEmpty();
  for(let i=first;i<last;i++)box.expandByPoint(pt.fromBufferAttribute(geo.attributes.position,i));
  box.getCenter(pt);box.getSize(size);
  let match,dist=10;
  for(let e of shots){
   if(e.water||e.land<60||e.power<1.03)continue;
   let gap=hypot(pt.x-e.to[0],pt.y-e.to[1],pt.z-e.to[2]);
   if(gap<dist&&gap<1.22+1.083*e.power){match=e;dist=gap}
  }
  const support=loose.get(group.support);
  // A coping stone may break off by itself, but it always falls when the
  // two courses below it go. Keep its return anchored to the restored wall.
  if(support)match=support.e;
  if(!match)continue;
  if(!geo.attributes.piece)geo.setAttribute('piece',new T.BufferAttribute(new Float32Array(4*geo.attributes.position.count),4));
  for(let i=first;i<last;i++)geo.attributes.piece.setXYZW(i,pt.x,pt.y,pt.z,pieces.length+1);
  const angle=Math.atan2(pt.x,pt.z)+r(-.88,.88),force=r(2.11,5.623)*match.power;
  const origin=pt.toArray();
  const track=fall(field,origin,[force*sin(angle),r(2.74,6.718),force*cos(angle)],min(.33,size.y*.49),r(-6.9,7.1));
  const delay=support?support.delay*.98:r(.01,.112)+.026*dist;
  const recover=support?support.recover+.248:r(5.645,6.716);
  const body={origin,track,e:match,delay,tilt:r(),recover,height:size.y,support};
  pieces.push(body);loose.set(group,body);
 }
 const data=new Float32Array(max(1,pieces.length)*8),tex=new T.DataTexture(data,2,max(1,pieces.length),T.RGBAFormat,T.FloatType);
 for(let e of shots) {
  if(e.water)continue;
  let batch=[];
  for(let i=0;i<28;i++){
   const a=r(0,TAU),speed=r(1.96,6.834)*e.power;
   const dim=r(.068,.33)*min(1.45,e.power)*(e.surface===M.iron?.36:e.surface===M.slate?.79:1);
   const v=[sin(a)*speed,r(1.036,9.735)*Math.sqrt(e.power),cos(a)*speed];
   const n=e.normal,out=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];
   const p=e.to.map((x,i)=>x+n[i]*(dim*.48+.063));
   if(out<0)for(let i=0;i<3;i++)v[i]-=1.61*out*n[i];
   batch.push({track:fall(field,p,v,dim*.715,r(-12.53,11.33)),dim,seed:r(.44,1.39),tilt:r(-.9,.9),length:r(3.76,5.106)});
  }
  chips.push({e,batch});
 }
 let state=[0,0,0,0];
 return {tex,pieces,chips,update(t,collide){
  for(let i=0;i<pieces.length;i++){
   const {e,origin,track,delay,tilt,recover,height,support}=pieces[i];
   const d=relative(t,e.land)-delay;
   sample(track,d,state);
   const begin=recover-(support?.24:.913);
   const reset=d>begin;
   const scale=reset?smooth(begin,recover,d):1-smooth(track.wet?track.duration-.145:3.9,track.wet?track.duration:4.607,d);
   const k=i*8;
   for(let c=0;c<3;c++)data[k+c]=reset?0:state[c]-origin[c];
   if(reset)data[k+1]=-.5*height*(1-scale);
   data[k+3]=reset?0:state[3];data[k+4]=scale;data[k+5]=tilt;
   if(d>0&&d<6)collide(track,d,.418);
  }
  tex.needsUpdate=true;
 }};
}

// Displaced masonry reuses the same lighting and textured surface pass as
// the intact structure, including in the mirror and moving shadow map.
export function rubble(pipe) {
 const writer=new MeshWriter();
 // The loose splinters have fractured facets. Large intact coping
 // stones continue to use the exact masonry that was on the wall.
 const top=[-.261,.619,.184],bottom=[.258,-.58,-.129];
 const rim=[[.91,-.11,-.497],[.414,.179,.713],[-.523,-.201,.586],[-.836,.191,.015],[-.571,-.15,-.692],[.297,.136,-.471]];
 for(let j=0;j<rim.length;j++){
  const a=rim[j],b=rim[(j+1)%rim.length];
  writer.tri(top,b,a,0x9e9382,M.rock);
  writer.tri(bottom,a,b,0x806f5e,M.rock);
 }
 const base=writer.geometry(),geo=new T.InstancedBufferGeometry();
 geo.index=base.index;
 for(let k in base.attributes)geo.setAttribute(k,base.attributes[k]);
 const capacity=464;
 const center=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
 const spin=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
 geo.setAttribute('offset',center);geo.setAttribute('spin',spin);
 center.setUsage(T.DynamicDrawUsage);spin.setUsage(T.DynamicDrawUsage);
 const m=new T.Mesh(geo);m.frustumCulled=false;
 pipe.addSolid(geo,{CHIP:1},null,m);
 const state=[0,0,0,0];
 const active=pipe.damage;
 return (t,collide)=>{
  active.update(t,collide);
  let index=0;
  for(const {e,batch} of active.chips){
   const d=relative(t,e.land);
   if(d<0||d>5.74)continue;
   for(const {track,dim,seed,tilt,length} of batch){
    if(dim>.134)collide(track,d,dim);
    if(d>=length||(track.wet&&d>track.duration)||index>=capacity)continue;
    sample(track,d,state);
    let size=dim*(1-smooth(length-.68,length,d));
    if(track.wet)size*=1-smooth(track.duration-.059,track.duration,d);
    center.setXYZW(index,state[0],state[1],state[2],size);
    spin.setXYZW(index,state[3],tilt,e.surface===M.slate?-seed:seed,sin(17.93*tilt));
    index++;
   }
  }
  geo.instanceCount=index;
  center.needsUpdate=true;spin.needsUpdate=true;
 };
}
