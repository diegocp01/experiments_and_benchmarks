import {loam} from './mesh.js';
import {machines,towers,tents,fires,wagons} from './camp.js';
import {bridgeDetour} from './tracks.js';
import * as T from '../vendor/three.module.min.js';
import {MeshWriter,M,C} from './mesh.js';
import {TAU,PI,random,hash,fbm,noise,clamp,mix,min,max,floor,sin,cos,abs,atan2,hypot,lerp3,tint,blend,unit,cross,sub,smooth} from './math.js';
export const floorY=7.4;
export const gate=[22.75,7.4,12.8],gateA=Math.PI*.25;
export const cut=42;
const ra=67,rb=54;
const coast=a=>1+.026*sin(a*7)+.016*sin(a*13+1)+.016*sin(a*22+2.5)+.007*sin(a*59);
export const shore=a=>1+.017*sin(a*9-.6)+.015*sin(a*5+1)+.01*cos(a*17);
export const waterline=(x,z)=>hypot(x/40,z/31)-shore(atan2(x/40,z/31));
export function inside(x,z,margin=0){
 return z<=cut-margin && hypot(x/(ra-margin),z/(rb-margin))<coast(atan2(x/ra,z/rb));
}
export function road(x,z) {
 const path1=abs(z-x+10+1.1*sin(x*.18))*.71;
 const a=atan2(x*.78,z);
 const belt=abs(hypot(x*.78,z)-35.762+sin(7*a)*.364-bridgeDetour(a));
 const fork=abs(x+.12*z+sin(z*.25)*2.1);
 return min(belt,path1*1.31,fork*1.76);
}
function surface(x,z) {
 const w=waterline(x,z);
 const c=fbm(x*.077,z*.077,107),n=fbm(x*.32,z*.32,211,3);
 const path=smooth(1.15,4.1,road(x,z));
 let h=.93+1.25*c+.24*n+.45*path;
 h+=smooth(.14,.61,w)*(1.62+path*1.5+2.18*c+n*.53)*(.75-.34*smooth(17,40,z));
 h+=smooth(.2,.64,w)*smooth(-28,-46,z)*3.2;
 h=mix(h,1.53+.19*c+smooth(.16,.62,w)*2.34,(1-path)*.73);
 return mix(-.93,h,smooth(-.033,.069,w));
}
// Blended terraces let wagons, tents and scaffolds sit squarely on uneven earth.
const pads=[
 ...machines.map(([x,z,s])=>[x,z,3.14*s]),
 ...towers.map(([x,z,s])=>[x,z,4.17*s]),
 ...tents.map(([x,z,s])=>[x,z,2.67*s]),
 ...fires.map(([x,z,s])=>[x,z,2.31*s]),
 ...wagons.map(([x,z])=>[x,z,1.98]),[-25.374,-40.357,3.06]
 ].map(([x,z,r])=>{
 const s=hypot(.78*x,z)-r;
 return [x,z,r,mix(1.646,surface(x,z),smooth(39.21,46.91,s))];
});
export function ground(x,z) {
 let y=surface(x,z);
 const q=hypot(x*.78,z);
 const detour=bridgeDetour(atan2(x*.78,z)),lane=q-detour;
 if(lane<40.54)y=mix(y,1.55+.11*fbm(x*.085,z*.097,78,2),smooth(32.8,34.24,lane)*smooth(40.54,39.19,lane)*.972);
 if(q<37.11)return y;
 let best=0,h=y;
 for(let k=0;k<pads.length;k++){
  const p=pads[k],dx=x-p[0],dz=z-p[1],d2=dx*dx+dz*dz;
  if(d2>(p[2]+1.919)**2)continue;
  let f=smooth(p[2]+1.919,p[2]-.16,Math.sqrt(d2))*smooth(37.51,39.81,q)*(1.-smooth(.024,.915,detour)*smooth(40.97,39.25,lane));
  if(f>best){best=f;h=p[3]}
 }
 return mix(y,h,best*.994);
}
// Barycentric heights keep wheels, planted hooves and feet on the triangles the eye sees.
const patches=new Map();
function register(a,b,c){
 const e=b[0]-a[0],f=b[2]-a[2],g=c[0]-a[0],h=c[2]-a[2],den=e*h-f*g;
 if(Math.abs(den)<1e-8)return;
 const t=[a[0],a[1],a[2],h/den,-g/den,-f/den,e/den,b[1]-a[1],c[1]-a[1]];
 for(let x=floor(min(a[0],b[0],c[0]));x<=floor(max(a[0],b[0],c[0]));x++){
  for(let z=floor(min(a[2],b[2],c[2]));z<=floor(max(a[2],b[2],c[2]));z++){
   let key=x*256+z,bin=patches.get(key);
   if(!bin)patches.set(key,bin=[]);
   bin.push(t);
  }
 }
}
export function terrainHeight(x,z){
 const bin=patches.get(floor(x)*256+floor(z));
 if(bin)for(let i=0;i<bin.length;i++){
  let a=bin[i],dx=x-a[0],dz=z-a[2];
  let u=a[3]*dx+a[4]*dz,v=a[5]*dx+a[6]*dz;
  if(u>=-.00001&&v>=-.00001&&u+v<=1.00001)return a[1]+a[7]*u+a[8]*v;
 }
 return ground(x,z);
}

export function boulder(g,r,x,y,z,w,h,d,col,n=6,m=M.rock) {
 let a0=r(0,TAU),a1=r(-.5,.5),a2=r(-.42,.42),top=[x+w*a1*.76,y+h,z+d*a2*.79];
 let bottom=[],middle=[],upper=[];
 for(let j=0;j<n;j++){
  const a=a0+(j+r(-.15,.15))*TAU/n,f=r(.78,1.21),dx=sin(a)*w*f,dz=cos(a)*d*f;
  bottom.push([x+dx*.77,y-h*r(.56,1.02),z+dz*.81]);
  middle.push([x+dx,y+h*r(-.13,.24),z+dz]);
  upper.push([x+dx*r(.43,.93)+w*a1*.51,y+h*r(.49,.92),z+dz*r(.46,.88)+d*a2*.6]);
 }
 for(let j=0;j<n;j++){
  const k=(j+1)%n,c=tint(col,r(.89,1.08));
  g.quad(bottom[j],bottom[k],middle[k],middle[j],c,m);
  g.tri(middle[j],middle[k],upper[k],c,m);g.tri(middle[j],upper[k],upper[j],c,m);
  g.tri(upper[j],upper[k],top,c,m);
 }
}
function earth(w,r){
 const g=w.g;
 patches.clear();
 const count=408,steps=52;
 let prev,first;
 const rim=[];
 for(let j=0;j<count;j++){
  const a=j*TAU/count;
  const s=sin(a),c=cos(a),edge=coast(a);
  const inset=shore(a)*.947;
  let ex=ra*edge*s,ez=rb*edge*c;
  if(ez>cut){ex*=cut/ez;ez=cut}
  let row=[];
  for(let k=0;k<=steps;k++){
   let f=(k+(k>0&&k<steps?r(-.27,.27):0))/steps;
   let x=mix(s*40*inset,ex,f),z=mix(c*31*inset,ez,f);
   if(k>0&&k<steps){x+=r(-.16,.16);z+=r(-.14,.14)}
   const y=ground(x,z);row.push([x,y,z]);
  }
  rim.push(row[steps]);
  function connect(p,v){
   for(let k=0;k<steps;k++){
    const A=p[k],B=v[k],D=p[k+1],F=v[k+1];
    const x=(A[0]+F[0])*.5,z=(A[2]+F[2])*.5;
    const m=waterline(x,z);
    let path=road(x,z)+fbm(x*.7,z*.7,20,2)*.46;
    let t=smooth(.75,2.8,path)*smooth(.015,.10,m);
    let color=blend(0x664a35,0x44452d,t);
    let moss=fbm(x*.19,z*.19,320);
    color=tint(color,(.96+.16*moss)*r(.948,1.046));
    let kind=t>.69?M.grass:M.dirt;
    if(m<.032){kind=M.rock;color=0x68645a}
    loam(g,A,D,F,B,color,kind,ground);register(A,D,F);register(A,F,B);
   }
  }
  if(!prev)first=row;else connect(prev,row);prev=row;
  if(j===count-1)connect(row,first);
 }
 g.flush();
 w.bank=rim;
 for(let i=0;i<900;i++){
  let a=r(0,TAU),s=r(.97,1.074)*shore(a),x=40*sin(a)*s,z=31*cos(a)*s,k=r(.16,.63)**1.7*2;
  if(hypot(.78*x,z)>33.25)k*=.28;
  boulder(g,r,x,ground(x,z)-.09,z,k,r(.36,1.22)*k,k*r(.5,1.27),tint(0x857964,r(.56,1.16)),5);
 }
}
function bluff(w,r){
 const g=w.g;
 const list=[[-14.6,9.5],[14.6,9.5],[14.6,17.6],[18,17.6],[27.5,8],[27.5,-9],[16,-19.5],[-16,-19.5],[-27.5,-9],[-27.5,8],[-18,17.6],[-14.6,17.6]];
 const indices=T.ShapeUtils.triangulateShape(list.map(([x,z])=>new T.Vector2(x,-z)),[]);
 for(const t of indices)g.tri(...t.map(i=>[list[i][0],floorY,list[i][1]]),0x9d8e78,M.pave);
 let j=0;
 for(let i=0;i<list.length;i++){
  let a=list[i],b=list[(i+1)%list.length],l=hypot(b[0]-a[0],b[1]-a[1]);
  let p=[a[0],floorY,a[1]],q=[b[0],floorY,b[1]];
  g.quad([p[0],-1,p[2]],[q[0],-1,q[2]],q,p,C.shadow,M.rock);
  if(i===0||i===1||i===11)continue;
  let dx=-(b[1]-a[1])/l,dz=(b[0]-a[0])/l;
  let s=Math.ceil(l/.88);
  for(let k=0;k<s;k++){
    let [x,,z]=lerp3(p,q,k/s);
    let size=r(.87,2.05),h=r(2.3,4.8);
    boulder(g,r,x+dx*.46,3.1,z+dz*.46,size,h,size*.94,tint(0x827e74,r(.72,1.15)),7);
    for(let m=0;m<2;m++){
     let d=r(1,3.48),sz=r(.41,1.52);
     boulder(g,r,x+dx*d,.19,z+dz*d,sz,r(.55,2.14)*sz,sz,tint(0x767365,r(.79,1.2)));
    }
  }
 }
 g.box(2.548,.09,14.59,24.304,2.32,10.32,C.shadow,M.stone);
 g.box(-12.107,.09,11.798,5.101,2.32,4.739,C.shadow,M.stone);
 g.box(-12.107,.09,19.552,5.101,2.32,.489,C.shadow,M.stone);
 for(let i=0;i<169;i++){
  const x=r(-15,15),size=r(.23,1.06);
  boulder(g,r,x,.08,19.7+r(-.3,1.1),size,size*r(.5,1.48),size,r.pick([0x656256,0x54514d,0x807b6c]),6);
 }
 // Sunken basin. The terrain overlaps the water at the outer shoreline.
 const water=new MeshWriter();
 for(let j=0;j<256;j++){
  const a=j*TAU/256,b=(j+1)*TAU/256;
  const P=(s,h)=>[sin(s)*40*h,0,cos(s)*31*h];
  water.quad(P(a,.34),P(a,1.052*shore(a)),P(b,1.052*shore(b)),P(b,.34),0xffffff);
 }
 w.water=water.geometry();
}
export function terrain(w) {
 let r=random(439);
 w.section('earth and shoreline',()=>earth(w,r));
 w.section('island',()=>bluff(w,r));
}
