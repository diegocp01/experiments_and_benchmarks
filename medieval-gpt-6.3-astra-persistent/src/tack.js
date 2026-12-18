import {M,C,MeshWriter} from './mesh.js';
import {PI,TAU,sin,cos,max,min,smooth,random,tint,unit,cross,sub,lerp3} from './math.js';
import {bridle} from './bridle.js';
import {muzzle} from './muzzle.js';
import {strand} from './groom.js';

const leather=0x482b1c,hide=0x70432b,brass=0x946337;
function tape(g,path,r=.012,pigment=leather){
 for(let i=1;i<path.length;i++)g.rod(path[i-1],path[i],r,pigment,M.leather,10,r,false);
 for(let i=1;i<path.length-1;i++)g.ball(...path[i],r,r,r,pigment,M.leather,10,6);
}
function hairs(g,r,ride){
 const salt=(x)=>tint(0xf1dcc7,x);
 // Back edge of the fitted horse at x=0. Entries are height, depth
 // and signed weight on the adjacent joint (body +, head -). The
 // strands start below that surface, including the locks by the ears.
 const ridge=[
  [.32,-.212,.97],[.35,-.178,.91],[.38,-.15,.81],[.41,-.129,.69],
  [.44,-.113,.57],[.47,-.098,.44],[.5,-.086,.31],[.53,-.077,.21],
  [.56,-.071,.14],[.59,-.064,.08],[.62,-.057,.05],[.65,-.047,.02],
  [.68,-.034,.01],[.71,-.02,0],[.74,-.004,0],[.77,.013,0],
  [.8,.035,-.01],[.83,.062,-.04],[.86,.098,-.16],[.88,.127,-.3],
  [.89,.148,-.42],[.895,.161,-.5]
 ];
 g.mark(1,2);
 let j=1;
 for(let i=0;i<579;i++){
  const u=(i+r())/579,s=i%4===0?1:-1;
  const height=.333+.561*u;
  while(ridge[j][0]<height)j++;
  const [y,z,k]=ridge[j-1],[Y,Z,K]=ridge[j];
  const v=(height-y)/(Y-y);
  const back=z+(Z-z)*v+.021+r(-.006,.009);
  const anchor=Math.round((k+v*(K-k))*124)+128;
  const tucked=i%5===2||i%7===4;
  const wind=tucked?r(-.014,.054):ride?r(.107,.258):r(.047,.094),roll=r(.019,.057);
  const fringe=i%3!==0;
  const long=r(.81,1.31)*(s<0?1:.69);
  const off=r(-.013,.014),angle=r(0,TAU);
  const radius=(i%7===0?.0127:i%3===0?.0061:i%5===0?.0038:.00121)*r(.52,1.357);
  const path=t=>{
   const bend=sin(t*PI*.5);
   const twist=.013*sin(5.31*t+13*u)+.008*sin(9.72*t+angle);
   const pitch=roll*sin(3.96*t)-long*(.121+(fringe?.068:.046))*t*t;
   const width=(.206-.068*u+(tucked?.041:0))*(.492+.51*long);
   return [off+s*(.009+width*bend+twist*t),
    height+pitch+.009*t*sin(t*8+17*u),
    back-wind*(.44*t+.56*bend)-.044*sin(3.31*t)+twist*t];
  };
  // Pack a constant weight into the even integer part of the
  // longitudinal UV. The fraction still has subpixel precision.
  const start=g.uvs.length;
  strand(g,path,[s*.731,.41,-.867],radius,salt(r(.543,1.03)),i+1,16,M.wisp);
  for(let j=start+1;j<g.uvs.length;j+=2)g.uvs[j]+=2*anchor;
 }
 g.mark(2,2);
 for(let i=0;i<147;i++){
  let k=r(-.057,.057),len=r(.086,.213),a=r(-.035,.036);
  const bend=r(.039,.072),phase=r(0,TAU);
  strand(g,t=>[k*(.747+t*.459)-.031*t+.008*sin(5.24*t+phase),
   .198+bend*sin(4.254*t)-len*t*t,
   .076+.222*sin(1.654*t)+a*t+.012*sin(t*6.87+phase)*t],
   [0,.71,1],(i<33?.0079:i%4===0?.00394:.00114)*r(.59,1.23),salt(r(.531,1.03)),i+1,15,M.wisp);
 }
 // A short parting behind the bridle. The crown belongs to the head
 // joint, so leave some overlap with the weighted neck locks below it.
 for(let i=0;i<113;i++){
  const x=r(-.025,.024),z=r(-.066,.009),side=i%5===0?1:-1;
  const height=r(.041,.066),len=r(.142,.233),flare=r(.024,.127);
  const phase=r(0,TAU),twist=r(.017,.054);
  strand(g,t=>[x+side*(flare*t*t+.009*sin(t*6.8+phase)*t),
   .21+height*sin(t*3.38)-twist*t*t,
   z-len*t+.006*sin(6.1*t+phase)*t],[.712*side,.854,-.241],
   (i%3===1?.0063:.00166)*r(.497,1.171),salt(r(.517,.963)),i+3,14,M.wisp);
 }
 g.mark(15,2);
 for(let i=0;i<182;i++){
  const a=TAU*r(),len=r(.825,1.261),size=r(.087,.139),u=r(0,TAU);
  const p=t=>{
   const radius=.04+size*sin(2.877*t)+.013*t;
   return [(radius*cos(a)+.024*sin(u+8*t))*(1.-.16*t),+.003-len*t,
    +.106-.766*t-.134*sin(t*PI)+radius*sin(a)+.018*cos(t*9.7+u)];
  };
  strand(g,p,[cos(a),-.39,sin(a)],(i<54?.024:i<88?.009:.0026)*r(.57,1.18),salt(r(.543,.954)),i,10,M.wisp);
 }
}
function saddle(g,r){
 for(let s of [-1,1]){
  const p=(u,v)=>{
   const end=smooth(.48,1,v),fall=max(0,(v-.556)/.444),a=min(1,v/.556)*PI*.5;
   const z=-.673+.961*u+end*(.051-.083*u)-.018*sin(5.67*u+11.732*v)*end;
   const height=.441+.033*cos(6.44*z+2.31)+.087*smooth(.113,.331,z);
   const crease=.019*sin(29*u+3.2*v)+.011*sin(52*u-4.21*v)+.016*cos(18*u+v);
   const w=.388+.007*cos(12*z)+.021*end+crease*(.193+.864*end);
   const corner=smooth(.294,.521,Math.abs(u-.5));
   const h=height*cos(a)-fall*(.329-.075*corner+.056*sin(u*3.21)+.021*sin(9.231*u))+.024*end*cos(u*TAU);
   return [s*w*sin(a),h,z];
  };
  const n=28,m=22;
  g.mark(0,4);
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=i/n,v=j/m;
   let a=sub(p(u+.005,v),p(u-.005,v)),b=sub(p(u,v+.005),p(u,v-.005));
   let normal=unit(cross(a,b)).map(x=>x*s);
   const h=g.vertex(p(u,v),normal,[u,v],0xcbbfb1,50);
   if(i&&j){
    if(s>0)g.indices.push(h-n-2,h-n-1,h,h-n-2,h,h-1);
    else g.indices.push(h-n-2,h,h-n-1,h-n-2,h-1,h);
   }
  }
  // Russet straps moulded over the ribcage, a narrow brass buckle and
  // an iron tread either side of the rider's boot.
  g.mark(0);
  for(let u of [.466,.673]){
   const points=Array.from({length:14},(_,i)=>{
    const v=i/14;
    const x=p(u+.084*v,v*.942);x[0]+=s*.012;return x;
   });
   tape(g,points,.019,leather);
   g.at(s*.412,.104,u*.96-.631,s*PI/2,()=>g.torus(0,0,0,.026,.0054,brass,M.gold,12,5));
  }
  tape(g,[[s*.173,.425,.021],[s*.338,.292,.038],[s*.398,.14,.061],[s*.417,-.044,.094],[s*.409,-.116,.123]],.0131);
  g.at(s*.408,-.167,.122,PI/2*s,()=>{
   g.torus(0,0,0,.105,.00874,0x73695d,M.iron,18,6);
   g.box(0,-.094,0,.125,.014,.094,0x59504a,M.iron);
  });
 }
 g.mark(0);
 g.ball(0,.454,-.081,.264,.073,.327,hide,M.oak,23,12);
 g.ball(0,.498,-.379,.281,.128,.098,leather,M.oak,21,11);
 g.ball(0,.504,.221,.208,.109,.077,leather,M.oak,19,11);
 // Travel roll secured behind the cantle.
 g.rod([-.304,.436,-.512],[.304,.436,-.512],.086,0x584537,M.cloth,20);
 for(let s of [-1,1]){
  g.rod([s*.193,.436,-.512],[s*.234,.436,-.512],.091,leather,M.oak,16);
  g.at(.31*s,.435,-.512,s*PI/2,()=>{
   for(let i of [.025,.048,.071])g.torus(0,0,0,i,.007,0x63523e,M.cloth,19,6);
  });
 }
}
export function horseTack(actor){
 const g=new MeshWriter({actor:true}),r=random(1423),ride=actor.style==='gallop';
 bridle(g,ride);hairs(g,r,ride);muzzle(g,ride);
 if(ride)saddle(g,r);
 return g.geometry();
}

