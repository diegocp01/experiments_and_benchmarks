import * as T from '../vendor/three.module.min.js';
import {shots,relative} from './score.js';
import {random,sin,cos,clamp,mix,floor,TAU,smooth,max,min,abs,hypot} from './math.js';
import {waterline,terrainHeight} from './terrain.js';
import {fragment,splitStone} from './rupture.js';
import {MeshWriter,M} from './mesh.js';

// Rasterize the upper surfaces of the set once. Debris can land on roofs,
// steps, battlements and shores without live per-fragment raycasts.
export function contactField(world,open=false) {
 const density=6,extentX=69,extentZ=56,W=2*extentX*density+1,H=2*extentZ*density+1,cells=new Float32Array(W*H);
 // A roof, a projecting ledge and the ground can cover the same cell.
 // Keep the lower surfaces for debris entering from a neighbouring bay.
 const ledges=new Map();
 function record(i,y){
  if(y<=0)return;
  const top=cells[i];
  if(Math.abs(y-top)<.034){if(y>top)cells[i]=y;return}
  if(y>top)cells[i]=y;
  if(!top)return;
  let stack=ledges.get(i);
  if(!stack)ledges.set(i,stack=[]);
  const lower=Math.min(y,top);
  for(let j=0;j<stack.length;j++)if(Math.abs(lower-stack[j])<.094){
   stack[j]=Math.max(stack[j],lower);return;
  }
  stack.push(lower);
 }
 for(const geo of world.static) {
  let b=geo.boundingBox;
  if(geo.userData.area==='pines and meadow'||b.max.y<0||b.min.x>extentX||b.max.x< -extentX||b.min.z>extentZ||b.max.z< -extentZ)continue;
  const p=geo.attributes.position.array,ix=geo.index.array;
  for(let j=0;j<ix.length;j+=3){
   if(open&&geo.attributes.piece?.array[ix[j]*4+3])continue;
   const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;
   const y=p[a+1],Y=p[b+1],T=p[c+1];
   if(max(Y,y,T)<.01)continue;
   const x=(p[a]+extentX)*density,z=(p[a+2]+extentZ)*density,u=(p[b]+extentX)*density,v=(p[b+2]+extentZ)*density,q=(p[c]+extentX)*density,h=(p[c+2]+extentZ)*density;
   const dx=u-x,dz=v-z,ex=q-x,ez=h-z,area=dx*ez-dz*ex;
   if(abs(area)<.039)continue;
   const left=max(0,Math.ceil(min(x,u,q))),right=min(W-1,max(x,u,q)),low=max(0,Math.ceil(min(z,v,h))),high=min(H-1,max(z,v,h));
   for(let k=low;k<=high;k++)for(let i=left;i<=right;i++) {
    let A=((i-x)*ez-(k-z)*ex)/area,B=((k-z)*dx-(i-x)*dz)/area;
    if(A>=-.0001&&B>=-.0001&&A+B<=1.0001){
     const idx=i+k*W;
     record(idx,y+A*(Y-y)+B*(T-y));
    }
   }
  }
 }
 return (x,z,ceiling=Infinity)=>{
  let i=Math.round((x+extentX)*density),j=Math.round((z+extentZ)*density);
  if(i<0||i>=W||j<0||j>=H){
   const h=max(0,terrainHeight(x,z));
   return h>ceiling?0:h;
  }
  const index=i+W*j;
  if(cells[index]<=ceiling)return cells[index];
  let floor=0;
  const stack=ledges.get(index);
  if(stack)for(let k=0;k<stack.length;k++)if(stack[k]<=ceiling)floor=Math.max(floor,stack[k]);
  return floor;
 };
}
const rate=40,steps=rate*12;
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
  if(ground>y+radius+.52){
   ground=field(X,Z,y-radius+.127);
   if(!ground&&waterline(X,Z)>=0)ground=Math.max(radius,Math.min(y-radius,terrainHeight(X,Z)));
  }
  if(Y<ground+radius&&dy<0&&ground<y+radius+.52){
   if(dy< -2.61&&contacts.length<3)contacts.push({x:X,y:ground,z:Z,t:i*dt,wet:ground<=0,power:min(1,abs(dy)*.052)});
   if(ground<=0){
    x=X;z=Z;y=0;wet=true;end=i;put(i);break;
   }
   Y=ground+radius;
   const loss=abs(dy)>1.7?.492:.318;
   dx*=loss;dz*=loss;dy*=-.267;spin*=-.436;
   if(abs(dy)<.48&&hypot(dx,dz)<.293){
    dy=dx=dz=spin=0;
    rest++;
   }else rest=0;
  }else rest=0;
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
 const r=random(87361),shells=[],pieces=[],chips=[],loose=new Map();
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
  for(let i=first;i<last;i++)geo.attributes.piece.setXYZW(i,pt.x,pt.y,pt.z,shells.length+1);
  const origin=pt.toArray();
  const delay=support?support.delay*.98:r(.008,.051)+.021*dist;
  const recover=support?support.recover+.248:r(5.645,6.716);
  const shell={origin,e:match,dist,delay,recover,height:size.y,support,group};
  shells.push(shell);loose.set(group,shell);
 }
 const field=contactField(world,true),writer=new MeshWriter(),transforms=[];
 // Reuse the original blocks until the instant the stress wave reaches
 // them. A separate draw contains the broken pieces, including cut faces.
 for(let [j,shell] of shells.entries()){
  const {e,group,dist,delay,support}=shell;
  const scatter=random(19113+617*j);
  const pressure=(1-smooth(.26,4.38,dist))*e.power;
  for(let [k,block] of group.blocks.entries()){
   const amount=3+Math.round(pressure*2.703)+scatter.int(0,3);
   const {cells}=splitStone(world.static[group.group],block,amount,715+131*j+23*k);
   const radial=Math.atan2(block.centre[0],block.centre[2]);
   const spread=Math.atan2(block.centre[0]-e.to[0],block.centre[2]-e.to[2]);
   const azimuth=radial+.524*Math.atan2(sin(spread-radial),cos(spread-radial));
   const speed=(1.393+2.591*pressure)*scatter(.653,1.372);
   const lift=(support?2.316:1.407)+scatter(-.63,2.19)*pressure;
   for(const cell of cells){
    const {origin,volume}=cell;
    const massSize=Math.cbrt(volume);
    const dim=massSize*.465;
    const push=scatter(.843,1.476)*speed;
    const impulse=(i)=>(origin[i]-block.centre[i])*(3.451+2.7*pressure)+scatter(-.474,.474);
    const angle=azimuth+scatter(-.266,.266);
    const v=[push*sin(angle)+impulse(0),lift+impulse(1),push*cos(angle)+impulse(2)];
    const track=fall(field,origin,v,dim,scatter(-2.238,2.238)/massSize);
    const first=writer.count,begin=writer.indices.length;
    fragment(writer,cell,block.col,scatter.int(1,1e6));
    const id=shells.length+pieces.length+1;
    for(let i=first;i<writer.count;i++)transforms.push(...origin,id);
    pieces.push({origin,track,e,delay,tilt:scatter(),dim,volume,begin,end:writer.indices.length});
   }
  }
 }
 const shape=writer.geometry();
 shape.setAttribute('piece',new T.Float32BufferAttribute(transforms,4));
 shape.setDrawRange(0,0);
 const height=max(1,shells.length+pieces.length);
 const data=new Float32Array(height*8),tex=new T.DataTexture(data,2,height,T.RGBAFormat,T.FloatType);
 for(let e of shots) {
  if(e.water)continue;
  let batch=[];
  const number=e.land>60?Math.round(35+38*e.power):28;
  for(let i=0;i<number;i++){
   const a=r(0,TAU),speed=r(1.96,6.834)*e.power;
   const dim=(i<28?r(.052,.262):r(.021,.091))*min(1.45,e.power)*(e.surface===M.iron?.36:e.surface===M.slate?.79:1);
   const v=[sin(a)*speed,r(1.036,9.735)*Math.sqrt(e.power),cos(a)*speed];
   const n=e.normal,out=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];
   const p=e.to.map((x,i)=>x+n[i]*(dim*.48+.063));
   if(out<0)for(let i=0;i<3;i++)v[i]-=1.61*out*n[i];
   batch.push({track:fall(field,p,v,dim*.715,r(-12.53,11.33)),dim,seed:r(.44,1.39),tilt:r(-.9,.9),length:r(3.76,5.106)});
  }
  chips.push({e,batch});
 }
 let state=[0,0,0,0];
 return {tex,pieces,chips,shells,shape,update(t,collide){
  for(let i=0;i<shells.length;i++){
   const {e,delay,recover,height,support}=shells[i];
   const age=relative(t,e.land)-delay;
   const begin=recover-(support?.24:.913);
   const scale=age<0?1:smooth(begin,recover,age);
   const k=i*8;
   data[k+1]=-.5*height*(1-scale);data[k+4]=scale;
  }
  let first=Infinity,last=0;
  for(let i=0;i<pieces.length;i++){
   const {e,origin,track,delay,tilt,dim,begin,end}=pieces[i];
   const d=relative(t,e.land)-delay;
   const k=(shells.length+i)*8;
   const stop=track.wet?track.duration:max(4.386,track.duration+.852);
   if(d<0||d>stop+1.13){
    data.fill(0,k,k+8);
    continue;
   }
   if(dim>.083)collide(track,d,dim*1.331);
   if(d>stop){data.fill(0,k,k+8);continue}
   first=min(first,begin);last=max(last,end);
   sample(track,d,state);
   const scale=1-smooth(stop-(track.wet?.037:.694),stop,d);
   for(let c=0;c<3;c++)data[k+c]=state[c]-origin[c];
   data[k+3]=state[3];data[k+4]=scale;data[k+5]=tilt;
   data[k+6]=(1-smooth(.021,.82,d))*e.power;
  }
  shape.setDrawRange(last?first:0,last?last-first:0);
  tex.needsUpdate=true;
 }};
}

// Displaced masonry reuses the same lighting and textured surface pass as
// the intact structure, including in the mirror and moving shadow map.
export function rubble(pipe) {
 const writer=new MeshWriter();
 // Smaller chips have a much simpler silhouette than the cut blocks.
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
 const capacity=764;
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
   if(d<0||d>14)continue;
   for(const {track,dim,seed,tilt,length} of batch){
    if(dim>.134)collide(track,d,dim);
    const stop=track.wet?track.duration:max(length,track.duration+.823);
    if(d>=stop||index>=capacity)continue;
    sample(track,d,state);
    let size=dim*(track.wet?1:1-smooth(stop-.68,stop,d));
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
