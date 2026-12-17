import {MeshWriter,M} from './mesh.js';
import {instances} from './forest.js';
import {sin,cos,TAU,random,hypot,floor,fbm,tint,smooth,unit} from './math.js';

// Scatter directly on terrain triangles. Even on the sloping ridges the
// stems emerge at the mesh height. Only cells near the moving eye are drawn.
function tuft(r,index){
 const g=new MeshWriter();
 const straw=index===2;
 for(let i=0;i<13;i++){
  const a=TAU*i*.382+index,dx=cos(a),dz=sin(a),offset=r(.004,.164);
  const length=r(.127,.31)*(straw?1.38:1);
  const width=r(.005,.017),out=r(.053,.237);
  const col=r.pick(straw?[0xb39956,0x8c733a,0x8e8e57]:[0x758347,0x696936,0x788149,0x545f34]);
  const blade=(s,v)=>[dx*(offset+out*v*v)+s*dz*width*(1-.81*v),v*length-.041,-s*dx*width*(1-.81*v)+dz*(offset+out*v*v)];
  const root=tint(col,.52),tip=tint(col,1.21);
  let k;
  for(let f of [0,.53,1]){
   for(let sign of [-1,1]){
    const n=unit([dx+.263*sign*dz,.08+.93*f,dz-.263*sign*dx]);
    k=g.vertex(blade(sign,f),n,[(sign+1)*.5,f],f===0?root:f===1?tip:col,M.grassBlade);
   }
   if(f>0)g.indices.push(k-3,k-1,k,k-3,k,k-2);
  }
  if(straw&&i%5===1){
   const [x,h,z]=blade(0,1);
   g.tri([x-.012,h-.04,z-.012],[x+.013,h-.043,z+.011],[x+.044*dx,h+.094,z+.044*dz],0xc5b680,M.grassBlade,[[0,.91],[1,.91],[.5,1]]);
  }
 }
 return g.geometry();
}
export function meadow(world,addSolid,mobile){
 const r=random(51276),cells=new Map();
 const shapes=[tuft(r,0),tuft(r,1),tuft(r,2)];
 const patches=[...world.static.filter(g=>g.userData.area==='earth and shoreline'),...world.districts.slice(0,world.basinChunks)];
 for(const g of patches){
  let {position,pigment}=g.attributes,ix=g.index.array,p=position.array;
  for(let j=0;j<ix.length;j+=3){
   const i=ix[j];
   if(pigment.array[i*4+3]!==M.grass)continue;
   let a=i*3,b=ix[j+1]*3,c=ix[j+2]*3;
   const x=p[a],z=p[a+2];
   if(x*x+z*z>154**2)continue;
   const dx=p[b]-x,dz=p[b+2]-z,ex=p[c]-x,ez=p[c+2]-z;
   let k=fbm(x*.214,z*.247,775,3);
   const density=(mobile?2.35:4.86)*smooth(-.43,.36,k+.126)*(1-.735*smooth(80,145,hypot(x,z)));
   const amount=floor(.5*Math.abs(dx*ez-dz*ex)*density+r());
   for(let q=0;q<amount;q++){
    let u=r(),v=r();if(u+v>1){u=1-u;v=1-v}
    let X=x+u*dx+v*ex,Y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]),Z=z+u*dz+v*ez;
    let id=floor(X/16)*128+floor(Z/16);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push([X,Y,Z,r(.59,1.41)*(.92+.37*k),r(0,TAU),r(.79,1.216)]);
   }
  }
 }
 let group=[];
 for(const list of cells.values()){
  const g=instances(r.pick(shapes),list);
  const m=addSolid(g,{GROVE:1,MEADOW:1},null,null,false);
  group.push(m);
 }
 return eye=>{
  for(let m of group)m.visible=m.geometry.boundingBox.distanceToPoint(eye)<(mobile?31:49);
 };
}
