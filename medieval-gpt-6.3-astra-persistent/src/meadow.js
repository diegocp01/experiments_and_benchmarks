import {MeshWriter,M} from './mesh.js';
import {instances} from './forest.js';
import {sin,cos,TAU,random,hypot,floor,fbm,tint,smooth,unit,noise} from './math.js';

// Scatter directly on terrain triangles. Even on the sloping ridges the
// stems emerge at the mesh height. Only cells near the moving eye are drawn.
function tuft(r,index){
 const g=new MeshWriter();
 const straw=index===2;
 for(let i=0;i<10;i++){
  const a=TAU*i*.382+index,dx=cos(a),dz=sin(a),offset=r(.015,.295);
  const length=r(.104,.327)*(straw?1.42:1);
  const width=r(.0026,.0063),out=r(.037,.168);
  const col=r.pick(straw?[0xb39956,0x8c733a,0x8e8e57]:[0x758347,0x696936,0x788149,0x545f34]);
  const blade=(s,v)=>[dx*(offset+out*v*v)+s*dz*width*(1-.81*v),v*length-.041,-s*dx*width*(1-.81*v)+dz*(offset+out*v*v)];
  const root=tint(col,.717),tip=tint(col,1.29);
  let k;
  for(let f of [0,.53,1]){
   for(let sign of [-1,1]){
    const n=unit([dx+.263*sign*dz,.08+.93*f,dz-.263*sign*dx]);
    k=g.vertex(blade(sign,f),n,[(sign+1)*.5,f],f===0?root:f===1?tip:col,M.grassBlade);
   }
   if(f>0)g.indices.push(k-3,k-1,k,k-3,k,k-2);
  }
 }
 // Three crossing, bent sprays per clump. Each has a different yaw and
 // width so the broad leaves, oats and wild rye break up the fine blades.
 for(let j=0;j<3;j++){
   const fern=index===1&&j!==1;
   const a=j*TAU/3+r(-.301,.301);
   const fx=cos(a),fz=sin(a),dx=-fz,dz=fx;
   const k=r(.724,1.178),h=(straw?.548:fern?.318:.403)*k,w=(fern?.267:.333)*r(.92,1.103);
   const reach=r(.074,.245),x=reach*fx,z=reach*fz;
   const s=fern?2:0;
   const dye=r.pick(fern?[0x5e7144,0x637046,0x626f44]:straw?[0xa89465,0xa79b72,0x9e9168]:[0x7e875f,0x71764a,0x757d51]);
   const v=(q,t)=>[x+w*q*dx+fx*t*t*.105,t*h-.047,z+w*q*dz+fz*t*t*.105];
   const nor=unit([fx,.612,fz]);
   for(let t of [0,.59]){
    const k=t===0?.59:1;
    g.quad(v(-1,t),v(1,t),v(1,k),v(-1,k),dye,M.herbage,[[s,t],[s+1,t],[s+1,k],[s,k]],nor);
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
   const density=(mobile?2.32:5.537)*smooth(-.43,.36,k+.126)*(1-.735*smooth(80,145,hypot(x,z)));
   const det=dx*ez-dz*ex,amount=floor(.5*Math.abs(det)*density+r());
   if(!amount)continue;
   // Sample the plane gradient once per face so wide sprays follow both
   // cross slopes of a bank without the roots lifting out on one side.
   const dy=p[b+1]-p[a+1],ey=p[c+1]-p[a+1];
   const sx=(dy*ez-ey*dz)/det,sz=(ey*dx-dy*ex)/det;
   const moisture=noise(x*.087,z*.079,3852);
   for(let q=0;q<amount;q++){
    let u=r(),v=r();if(u+v>1){u=1-u;v=1-v}
    let X=x+u*dx+v*ex,Y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]),Z=z+u*dz+v*ez;
    const species=moisture+r(-.163,.163);
    let id=(floor(X/16)*128+floor(Z/16))*3+(species>.74?1:species<.269?2:0);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push([X,Y,Z,r(.63,1.293)*(.939+.249*k),r(0,TAU),r(.936,1.32),sx,sz]);
   }
  }
 }
 let group=[];
 for(const [id,list] of cells){
  const g=instances(shapes[(id%3+3)%3],list);
  const m=addSolid(g,{GROVE:1,MEADOW:1,MEADOW_RADIUS:mobile?31:49},null,null,false);
  group.push(m);
 }
 return eye=>{
  for(let m of group)m.visible=m.geometry.boundingBox.distanceToPoint(eye)<(mobile?31:49);
 };
}
