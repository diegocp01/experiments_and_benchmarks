// All solids, curved masonry and figures are built into indexed, spatially batched meshes.
import * as T from '../vendor/three.module.min.js';
import {PI,TAU,sin,cos,cross,unit,sub,mul,add,hypot,lerp3,distance,tint,hash} from './math.js';
export const M={plain:0,stone:1,slate:2,oak:3,rock:4,dirt:5,grass:6,pave:7,cloth:8,iron:9,gold:10,glow:11,ember:12,stain:13,banner:14,enemy:15,plaster:16,leaf:17,plank:18,skin:19,carpet:20,map:21,black:22,water:23,glass:24,fur:25,mail:26,eye:27,stratum:28,grassBlade:29,quilt:30,lip:31,mouth:32,brocade:33,lid:34,face:35,rein:36,charcoal:37,scorched:38,cutStone:39,stoneTrim:40,wisp:45,ermine:46,gem:47,plume:48,steed:49,saddle:50,cloak:51,canvas:52,spruce:53,herbage:54,leather:55,wrought:56,billet:57,cinder:58,sawn:59,choir:60,unlit:61,enamel:62,vellum:63,nail:64,hart:65,crescent:66,shield:67,buckler:68,apple:69,pomegranate:70,pear:71,pitcher:72,pan:73,barrel:74,trencher:75,spoon:76,basket:77,jug:78,candlestick:79,wax:80,crust:81,glaze:82,broth:83,wineglass:84,linen:85,indexPad:86,indexNail:87,hanging:88,standard:89,roast:90,straw:91,cornea:92,muzzle:93,horseLid:94,firewood:95,castBronze:96,chased:97,bail:98,wristLinen:99,scorchedOak:100,flourHand:101,dough:102,roller:103,board:104,sleeve:105,barHand:106,bailHand:107,hemp:108,jerkin:109,staffHand:110,pitch:111,quiltEdge:112,wineLevel:113,verso:114,recto:115};
export const C={stone:0xa7a39a, pale:0xcec6af, shadow:0x716d66, slate:0x526073, ridge:0x757d83, oak:0x8b5634, pine:0xc4905c, dark:0x503523, iron:0x655f55, steel:0xbec6cc, gold:0xecaf46, brass:0xbe8944, red:0xad2031, wine:0x741729, blue:0x23475c, linen:0xe1c9a3, light:0xffae4d, black:0x211b19};
const O=[0,0,0],X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function uvFor(p,n){
 const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2]);
 if(ay>ax && ay>az) return [p[0],-p[2]];
 return [az>=ax?p[0]:-p[2],p[1]];
}
function basis(p,q) {
 const d=unit(sub(q,p)),u=unit(cross(Math.abs(d[1])>.9?Z:Y,d)),v=cross(u,d);
 return [u,d,v];
}
const unitScale=[1,1,1];
const segments=new Map();
function ring(n){
 if(!segments.has(n))segments.set(n,Array.from({length:n+1},(_,i)=>[sin(TAU*i/n),cos(TAU*i/n)]));
 return segments.get(n);
}
export class MeshWriter {
 constructor({actor=false,chunk=null}={}) {
  this.actor=actor;this.chunk=chunk;this.clear();this.origin=O;this.ex=X;this.ey=Y;this.ez=Z; this.scale=1;this.bone=0;this.palette=0;
 }
 clear(){this.coords=[];this.normals=[];this.uvs=[];this.colours=[];this.indices=[];this.parts=[];this.count=0}
 mark(b=0,p=0){this.bone=b;this.palette=p}
 flush() {
  if(!this.count)return;
  let geo=this.geometry();this.clear();this.chunk(geo);
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.coords,3));
  g.setAttribute('normal',new T.Int16BufferAttribute(this.normals,3,true));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2));
  g.setAttribute('pigment',new T.Uint8BufferAttribute(this.colours,4,true));
  if(this.actor)g.setAttribute('joint',new T.Uint8BufferAttribute(this.parts,2));
  g.setIndex(this.indices);g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
 point(x,y,z) {
  if(Array.isArray(x)) [x,y,z]=x;
  const a=this.ex,b=this.ey,c=this.ez,o=this.origin;
  return [o[0]+a[0]*x+b[0]*y+c[0]*z,o[1]+a[1]*x+b[1]*y+c[1]*z,o[2]+a[2]*x+b[2]*y+c[2]*z];
 }
 vector([x,y,z]){
  const a=this.ex,b=this.ey,c=this.ez;
  return [a[0]*x+b[0]*y+c[0]*z,a[1]*x+b[1]*y+c[1]*z,a[2]*x+b[2]*y+c[2]*z];
 }
 frame(o,ex,ey,ez,fn,s=1) {
  let old=[this.origin,this.ex,this.ey,this.ez,this.scale];
  let x=this.vector(ex),y=this.vector(ey),z=this.vector(ez);
  this.origin=this.point(o);this.ex=mul(x,s);this.ey=mul(y,s);this.ez=mul(z,s);this.scale*=s;
  fn(this);
  [this.origin,this.ex,this.ey,this.ez,this.scale]=old;
 }
 at(x,y,z,a,fn,s=1) {let c=cos(a),d=sin(a);this.frame([x,y,z],[c,0,-d],Y,[d,0,c],fn,s)}
 tilt(x,y,z,rx,rz,fn,s=1){
  let a=cos(rx),b=sin(rx),c=cos(rz),d=sin(rz);
  this.frame([x,y,z],[c,d,0],[-d*a,c*a,b],[d*b,-c*b,a],fn,s);
 }
 vertex(p,n,uv,col,m){
  const x=p[0],y=p[1],z=p[2],a=this.ex,b=this.ey,c=this.ez,o=this.origin;
  this.coords.push(o[0]+a[0]*x+b[0]*y+c[0]*z,o[1]+a[1]*x+b[1]*y+c[1]*z,o[2]+a[2]*x+b[2]*y+c[2]*z);
  const l=32767/this.scale;
  for(let i=0;i<3;i++) this.normals.push(Math.round((a[i]*n[0]+b[i]*n[1]+c[i]*n[2])*l));
  this.uvs.push(uv[0],uv[1]);this.colours.push((col>>16)&255,(col>>8)&255,col&255,m);
  if(this.actor)this.parts.push(this.bone,this.palette);
  return this.count++;
 }
 room(n=4){if(this.chunk && this.count+n>=64000)this.flush()}
 tri(a,b,c,col,m=0,uv=null,n=null) {
  this.room();n=n||unit(cross(sub(b,a),sub(c,a)));
  let i=this.vertex(a,n,uv?uv[0]:uvFor(a,n),col,m);
  this.vertex(b,n,uv?uv[1]:uvFor(b,n),col,m);this.vertex(c,n,uv?uv[2]:uvFor(c,n),col,m);
  this.indices.push(i,i+1,i+2);
 }
 quad(a,b,c,d,col,m=0,uv=null,n=null){
  this.room();n=n||unit(cross(sub(b,a),sub(d,a)));
  let i=this.vertex(a,n,uv?uv[0]:uvFor(a,n),col,m);
  this.vertex(b,n,uv?uv[1]:uvFor(b,n),col,m);this.vertex(c,n,uv?uv[2]:uvFor(c,n),col,m);this.vertex(d,n,uv?uv[3]:uvFor(d,n),col,m);
  this.indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 // u and v follow the grain of each face
 face(a,b,c,d,col,m=0,x=0,y=0,w=distance(a,b),h=distance(a,d)){
  this.quad(a,b,c,d,col,m,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
 }
 box(x,y,z,w,h,d,col=C.stone,m=M.stone,mask=63){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
  let A=[l,b,f],B=[r,b,f],D=[l,t,f],E=[r,t,f],F=[l,b,k],G=[r,b,k],H=[l,t,k],I=[r,t,k];
  if(mask&1)this.quad(A,B,E,D,col,m,null,Z);
  if(mask&2)this.quad(G,F,H,I,col,m,null,[0,0,-1]);
  if(mask&4)this.quad(F,A,D,H,col,m,null,[-1,0,0]);
  if(mask&8)this.quad(B,G,I,E,col,m,null,X);
  if(mask&16)this.quad(D,E,I,H,col,m,null,Y);
  if(mask&32)this.quad(F,G,B,A,col,m,null,[0,-1,0]);
 }
 // Clip each corner in three planes. Each bevel joins its two actual
 // endpoints, so the chips can vary without opening any triangle seams.
 bevel(x,y,z,w,h,d,col=C.stone,m=M.stone,size=.025,wear=.31,uvRule=null) {
  if(size<=0){this.box(x,y,z,w,h,d,col,m);return}
  this.room(96);
  const centre=[x,y,z],extent=[w*.5,h*.5,d*.5],world=this.point(centre);
  const seed=Math.floor(world[0]*1351+world[1]*883+world[2]*2139);
  // Only marked coping stones need the closed mesh again at impact.
  const begin=this.indices.length;
  size=Math.min(size,Math.min(...extent)*.68/(1.+wear));
  if(!uvRule&&m===M.rock){
   const offset=[hash(seed,33)*3.16,hash(seed,107)*3.16];
   uvRule=(p,n)=>{
    const uv=uvFor(p,n);
    return [uv[0]*1.733+offset[0],uv[1]*1.733+offset[1]];
   };
  }
  const corners=[],normals=[];
  for(let i=0;i<8;i++){
   const sign=[i&1?1:-1,i&2?1:-1,i&4?1:-1];
   const gap=extent.map((half,j)=>Math.min(half*.84,size*(1.+wear*(hash(seed,i,j)*2-1))));
   corners.push([0,1,2].map(f=>sign.map((s,k)=>centre[k]+s*(extent[k]-(f===k?0:gap[k])))));
   normals.push(sign);
  }
  const poly=(nodes,dir,radial)=>{
   const verts=nodes.map(([i,axis])=>corners[i][axis]);
   let N=unit(cross(sub(verts[1],verts[0]),sub(verts.at(-1),verts[0])));
   const reverse=N[0]*dir[0]+N[1]*dir[1]+N[2]*dir[2]<0;
   if(reverse)N=mul(N,-1);
   const j=this.count;
   verts.forEach((p,l)=>{
    const axis=nodes[l][1];
    const n=radial?unit(lerp3(N,[axis===0?dir[0]:0,axis===1?dir[1]:0,axis===2?dir[2]:0],.32)):N;
    this.vertex(p,n,uvRule?uvRule(p,N):uvFor(p,N),col,m);
   });
   for(let i=1;i<nodes.length-1;i++)
    if(reverse)this.indices.push(j,j+i+1,j+i);
    else this.indices.push(j,j+i,j+i+1);
  };
  for(let a=0;a<3;a++){
   const b=(a+1)%3,c=(a+2)%3;
   for(let side of [0,1]){
    const j=side<<a,k=1<<b,l=1<<c;
    poly([[j,a],[j|k,a],[j|k|l,a],[j|l,a]],normals[j],false);
    for(let turn of [0,1]){
     const u=j|turn<<b,v=u|l;
     poly([[u,a],[u,b],[v,b],[v,a]],normals[u].map((d,k)=>k===c?0:d),true);
    }
   }
  }
  for(let j=0;j<8;j++)poly([[j,0],[j,1],[j,2]],normals[j],true);
  this.courses?.push({begin,end:this.indices.length,col,centre:world,extent,axes:[this.ex,this.ey,this.ez]});
 }
 // Map the long side onto the grain, regardless of the orientation
 // of the model. Each cut takes a different strip from the same timber.
 timber(x,y,z,w,h,d,col=C.oak,chip=.011,wear=.49,material=M.sawn) {
  const centre=[x,y,z],p=this.point(centre),dim=[w,h,d];
  const a=dim.indexOf(Math.max(w,h,d)),b=(a+1)%3,c=(a+2)%3;
  const seed=Math.round(p[0]*621+p[1]*3923+p[2]*573);
  const u=(.098+Math.floor(hash(seed,33)*5)*.198)*1.15;
  const v=hash(seed,715)*1.15;
  this.bevel(x,y,z,w,h,d,col,material,chip,wear,(q,n)=>{
   const k=Math.abs(n[b])>Math.abs(n[c])?c:b;
   if(Math.abs(n[a])>.906)return [u+q[b]-centre[b],v+q[c]-centre[c]];
   return [u+(q[k]-centre[k])*(Math.min(.771,.197/dim[k])),v+(q[a]-centre[a])*.583];
  });
 }
 joinery(a,b,w,d=w,col=C.oak,chip=.009,wear=.37,material=M.sawn){
  const length=distance(a,b);
  if(length<.001)return;
  const [x,y,z]=basis(a,b);
  this.frame(a,x,y,z,()=>this.timber(0,length/2,0,w,length,d,col,chip,wear,material));
 }
 beam(a,b,w,d=w,col=C.oak,m=M.oak) {
  const h=distance(a,b);if(h<.001)return;
  const [x,y,z]=basis(a,b);this.frame(a,x,y,z,()=>this.box(0,h/2,0,w,h,d,col,m));
 }
 rod(a,b,r,col=C.iron,m=M.iron,n=7,r2=r,cap=true) {
  const h=distance(a,b);if(h<.001)return;
  const [x,y,z]=basis(a,b);this.frame(a,x,y,z,()=>this.cyl(0,h/2,0,r,r2,h,col,m,n,cap));
 }
 cyl(x,y,z,rb,rt,h,col=C.stone,m=M.stone,n=16,cap=true){
  const b=y-h/2,t=y+h/2,cs=ring(n),s=TAU*(rb+rt)/2;
  this.room(n*6+8);
  const l=1/hypot(h,rb-rt),slope=(rb-rt)*l;
  let j=this.count;
  for(let i=0;i<=n;i++){
   let [a,d]=cs[i],normal=[a*h*l,slope,d*h*l];
   this.vertex([x+rb*a,b,z+rb*d],normal,[s*i/n,b],col,m);
   this.vertex([x+rt*a,t,z+rt*d],normal,[s*i/n,t],col,m);
   if(i!==n){this.indices.push(j,j+2,j+3,j,j+3,j+1);j+=2}
  }
  if(cap)for(let u=0;u<2;u++){
   let r=u?rt:rb;if(!r)continue;
   let f=this.count;
   for(let i=0;i<n;i++){
    let [a,d]=cs[i];
    this.vertex([x+r*a,u?t:b,z+r*d],u?Y:[0,-1,0],[x+r*a,z+r*d],col,m);
    if(i>1)u?this.indices.push(f,f+i-1,f+i):this.indices.push(f,f+i,f+i-1);
   }
  }
 }
 ball(x,y,z,rx,ry,rz,col,m=0,n=8,k=5){
  const cs=ring(n);this.room((n+1)*(k+1));
  let f=this.count;
  for(let j=0;j<=k;j++){
   let a=PI*(j/k-.5),h=sin(a),r=cos(a);
   for(let i=0;i<=n;i++){
    let [u,v]=cs[i],p=[x+rx*r*u,y+ry*h,z+rz*r*v],nn=unit([r*u/rx,h/ry,r*v/rz]);
    this.vertex(p,nn,[i/n*TAU*rx,j/k*PI*ry],col,m);
    if(i<n&&j<k){let b=f+n+1;if(j)this.indices.push(f,f+1,b+1);if(j<k-1)this.indices.push(f,b+1,b)}
    f++;
   }
  }
 }
 torus(x,y,z,r,t,col,m=M.iron,n=16,k=5){
  this.room((n+1)*(k+1));let f=this.count;
  for(let i=0;i<=n;i++) {
   let a=TAU*i/n;
   for(let j=0;j<=k;j++){
    let b=TAU*j/k,d=r+t*cos(b);
    this.vertex([x+d*cos(a),y+d*sin(a),z+t*sin(b)],[cos(a)*cos(b),sin(a)*cos(b),sin(b)],[a*r,b*t],col,m);
    let q=f+k+1;if(i<n&&j<k)this.indices.push(f,q,q+1,f,q+1,f+1);f++;
   }
  }
 }
 // A tapered masonry arch assembled from individual voussoirs.
 arch(x,y,z,w,h,t,d,col=C.pale,m=M.stone,n=11,point=0){
  const r=w/2,cy=y+h-r*(1+point);
  for(let side of [-1,1])this.box(x+side*(r+t/2),y+(cy-y)/2,z,t,cy-y,d,col,m);
  const at=(a,r,z)=>[x+cos(a)*r,cy+r*sin(a)*(1+point*(1-Math.abs(cos(a)))),z];
  for(let i=0;i<n;i++) {
   const a=(i+.008)*PI/n,b=(i+.992)*PI/n,T=t*(i===(n>>1)?1.18:1);
   const v=tint(col,.92+.12*((i*711)%17)/16);
   let f=z+d/2,k=z-d/2;
   let A=at(a,r,f),B=at(a,r+T,f),D=at(b,r,f),E=at(b,r+T,f);
   let F=at(a,r,k),G=at(a,r+T,k),H=at(b,r,k),I=at(b,r+T,k);
   this.quad(A,B,E,D,v,m);this.quad(G,F,H,I,v,m);this.quad(D,E,I,H,v,m);
   this.quad(A,D,H,F,v,m);this.quad(B,G,I,E,v,m);this.quad(B,A,F,G,v,m);
  }
 }
 panel(x,y,z,w,h,col,m,n=10,point=0){
  let r=w/2,cy=y+h-r*(1+point),v=(cy-y)/h;
  this.quad([x-r,y,z],[x+r,y,z],[x+r,cy,z],[x-r,cy,z],col,m,[[0,0],[1,0],[1,v],[0,v]]);
  const p=a=>[x+cos(a)*r,cy+sin(a)*r*(1+point*(1-Math.abs(cos(a)))),z];
  for(let i=0;i<n;i++){
   const a=p(i*PI/n),b=p((i+1)*PI/n);
   this.tri([x,cy,z],a,b,col,m,[[.5,v],[.5+(a[0]-x)/w,(a[1]-y)/h],[.5+(b[0]-x)/w,(b[1]-y)/h]]);
  }
 }
}

// Ground normals are sampled on both sides of each point. Colour, material
// and UV seams no longer cause discontinuities in the slope of a hill.
export function loam(g,a,b,c,d,col,m,height) {
 g.room();
 let i=g.count;
 for(let p of [a,b,c,d]){
  let x=p[0],z=p[2],h=.53;
  if(!p.slope)p.slope=unit([height(x-h,z)-height(x+h,z),h*2,height(x,z-h)-height(x,z+h)]);
  g.vertex(p,p.slope,[x,-z],col,m);
 }
 g.indices.push(i,i+1,i+2,i,i+2,i+3);
}
