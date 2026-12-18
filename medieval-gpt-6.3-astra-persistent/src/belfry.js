// The alarm bell pivots on a timber axle. A second shorter pendulum models
// the weight inside it. Both are driven by exactly the strikes in the score.
import {edging,turn} from './setting.js';
import {slatePlane} from './roofs.js';
import {MeshWriter,M,C} from './mesh.js';
import {bells,relative} from './score.js';
import {sin,cos,PI,TAU,mix,smooth,clamp,tint} from './math.js';
const centre=[0,31.788,2.164];
export function bellFrame(w){
 const g=w.g;
 g.at(...centre,0,()=>{
  g.box(0,-1.617,-.28,2.466,.19,1.835,C.shadow);
  g.box(0,-1.466,-.28,2.504,.12,1.911,C.pale);
  g.box(0,.265,-.26,2.4,.189,1.669,C.dark,M.oak);
  for(let s of [-1,1]){
   g.beam([s*.96,-2.428,-.939],[s*.96,-1.675,.311],.155,.164,C.dark,M.oak);
   g.box(s*.99,-1.818,.277,.221,.233,.213,C.oak,M.oak);
   for(let z of [-.563,.489]){
    g.box(s*1.056,-.618,z,.147,1.583,.149,C.oak,M.oak);
    for(let y of [-1.303,.037])g.box(s*1.056,y,z,.208,.109,.196,C.brass,M.gold);
   }
   g.beam([s*1.059,-.386,.496],[s*.588,.198,.49],.118,.125,C.dark,M.oak);
   g.beam([s*1.359,.236,.66],[0,.986,.66],.164,.178,C.ridge,M.stone);
   const front=s>0?.66:-1.266,back=s>0?-1.266:.66;
   const face=[[s*1.379,.244,front],[s*1.379,.244,back],[0,.977,back],[0,.977,front]];
   g.face(...face,0x263345,M.slate);
   slatePlane(g,...face);
   g.tri([0,.92,.589],[s*1.256,.268,.589],[0,.268,.589],C.oak,M.oak);
  }
  g.rod([0,.99,-1.25],[0,.99,.687],.081,C.ridge,M.iron,9);
  g.box(0,.583,.612,.122,.512,.118,C.dark,M.oak);
  g.ball(0,.539,.712,.116,.116,.092,C.brass,M.gold,12,7);
  g.rod([0,0,-1.22],[0,0,.71],.102,C.iron,M.iron,10);
  g.box(0,.072,.557,.284,.341,.153,C.dark,M.oak);
  g.ball(0,0,.699,.084,.084,.044,C.brass,M.gold,10,5);
  w.light(g.point(0,-.729,-.677),1.72,2.82,.35,.053);
 });
}
// Distances down from the axle. The same profile is used to turn the
// inside of the bell and solve the first contact of the iron ball.
const inside=[[.283,.061],[.293,.134],[.318,.226],[.353,.276],[.405,.295],[.507,.299],
 [.609,.307],[.738,.322],[.844,.349],[.928,.382],[.983,.407],[1.037,.439],[1.087,.474],[1.129,.504]];
const outside=[[.215,.091],[.227,.145],[.243,.203],[.26,.276],[.304,.333],
 [.338,.349],[.376,.353],[.402,.35],[.458,.347],[.543,.351],[.609,.358],
 [.672,.365],[.739,.378],[.802,.396],[.859,.417],[.899,.437],[.935,.466],
 [.967,.491],[.992,.522],[1.019,.556],[1.041,.57],[1.079,.582],[1.104,.584],[1.118,.578],[1.129,.566]];
const pivot=.292,arm=.811,ball=.116;
export function clearanceOfBell(angle){
 const y=pivot+arm*cos(angle),x=arm*Math.abs(sin(angle));
 let gap=1;
 for(let i=1;i<inside.length;i++){
  const [v,u]=inside[i-1],[V,U]=inside[i],dx=U-u,dy=V-v;
  const t=clamp(((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy));
  gap=Math.min(gap,Math.hypot(u+t*dx-x,v+t*dy-y)-ball);
 }
 return gap;
}
const strikeAngle=(()=>{
 let a=0,b=.51;
 for(let i=0;i<32;i++){
  const m=(a+b)*.5;
  if(clearanceOfBell(m)>0)a=m;else b=m;
 }
 return a;
})();
export function bellPose(t){
 let angle=0,tongue=0;
 for(let i=0;i<bells.length;i++){
  const u=relative(t,bells[i]);
  if(u<-.614||u>1.791)continue;
  const direction=i%2===0?1:-1;
  const force=direction*smooth(-.614,-.094,u)*(1-smooth(.072,1.791,u));
  angle+=force*.566*cos(u*4.163+.112);
  // The swinging mouth overtakes the trailing clapper. At the toll
  // reverse its velocity, then let the rebound ring down freely.
  const q=u<0?(1+2.673*u)*cos(1.866*u):
   Math.exp(-1.621*u)*(cos(6.127*u)+.082*sin(6.127*u));
  tongue-=force*strikeAngle*q;
 }
 return [angle,tongue];
}
const lip=0xd6a665,bronze=0xa97f4b,patina=0x5a573a;
function mould(g){
 const n=96;
 turn(g,outside.slice().reverse().map(([d,r])=>[-d,r]),n,bronze,M.castBronze);
 turn(g,inside.map(([d,r])=>[-d,r]),n,0x674832,M.castBronze);
 turn(g,[[-1.129,.504],[-1.132,.519],[-1.132,.55],[-1.129,.566]],n,0xb98754,M.chased);
 turn(g,[[-.215,.091],[-.213,.0001]],48,bronze,M.castBronze);
 turn(g,[[-.283,.0001],[-.283,.061]],48,0x4d331c,M.wrought);
 for(let [y,r,t] of [[1.115,.576,.0043],[1.093,.582,.0032],[1.05,.574,.0064],[1.031,.568,.009],
   [.987,.521,.0065],[.918,.452,.0049],[.856,.416,.011],[.83,.407,.0045],
   [.644,.362,.0045],[.613,.359,.0067],[.59,.356,.0054],[.435,.348,.0047],
   [.401,.35,.0092],[.369,.351,.005],[.337,.349,.0068],[.269,.288,.0072]]){
  edging(g,-y,r,t,lip,M.chased,t>.006?96:72);
 }
 const radius=y=>{
  const i=outside.findIndex(p=>p[0]>y),[a,b]=outside[i-1],[c,d]=outside[i];
  return mix(b,d,(y-a)/(c-a));
 };
 // Staggered rope mouldings around the waist and quatrefoil reliefs,
 // all placed on the curved surface rather than facing the lens.
 for(const [mid,cycles,depth] of [[.385,48,.009],[.602,42,.009],[.873,56,.011]]){
  const p=t=>{
   const d=mid+depth*sin(TAU*t*cycles);
   return [(radius(d)+.002)*sin(TAU*t),-d,(radius(d)+.002)*cos(TAU*t)];
  };
  for(let i=0;i<cycles*5;i++)g.rod(p(i/(cycles*5)),p((i+1)/(cycles*5)),.00381,lip,M.chased,5,.00381,false);
 }
 for(let j=0;j<15;j++){
  const angle=TAU*j/15;
  const pos=(x,y,h=.003)=>{
   const R=radius(y)+h,a=angle+x/R;
   return [R*sin(a),-y,R*cos(a)];
  };
  const petal=(a,d)=>pos(d*sin(a),.515-d*cos(a));
  const ring=t=>{
   const a=TAU*t,r=.044+.01*cos(4*a);
   return petal(a,r);
  };
  for(let i=0;i<24;i++)g.rod(ring(i/24),ring((i+1)/24),.0046,lip,M.chased,5,.0046,false);
  for(let i=0;i<4;i++){
   const a=i*PI/2;
   g.rod(petal(a,.012),petal(a,.039),.0096,lip,M.chased,6,.0027);
   g.ball(...petal(a,.022),.011,.011,.011,bronze,M.chased,7,5);
  }
  g.ball(...pos(0,.515,.009),.015,.015,.015,lip,M.chased,8,6);
  g.ball(...pos(.072,.513),.0058,.0058,.0058,lip,M.chased,6,4);
  for(const s of [-1,1]){
   let start=pos(0,.802);
   for(let i=1;i<=8;i++){
    const f=i/8,q=pos(.079*f*s,.802-.113*Math.sin(f*1.57)**.739);
    g.rod(start,q,.00486,lip,M.chased,6,.00486,false);start=q;
   }
  }
  g.ball(...pos(0,.805),.01,.011,.01,patina,M.chased,7,5);
 }
}
export function hangBell(pipe){
 const g=new MeshWriter();
 g.timber(0,-.086,0,.631,.131,.246,C.dark,.014);
 g.box(0,-.034,0,.446,.138,.249,0x664326,M.oak);
 for(let s of [-1,1]){
  g.bevel(.253*s,-.087,0,.054,.15,.263,patina,M.wrought,.007);
  for(let a of [-1,1])g.ball(s*.253,-.077,a*.136,.014,.017,.007,lip,M.chased,10,5);
  g.torus(s*.119,-.174,0,.084,.024,bronze,M.castBronze,40,8);
  for(let a of [-1,1]){
   g.beam([s*.151,-.103,a*.091],[s*.111,-.245,a*.086],.028,.035,0x755136,M.wrought);
   g.ball(s*.127,-.242,a*.093,.041,.032,.041,bronze,M.castBronze,10,6);
  }
 }
 mould(g);
 const shell=pipe.addSolid(g.geometry(),{BELL:1});
 shell.position.set(...centre);
 g.clear();
 g.cyl(0,-.388,0,.028,.023,.777,C.iron,M.wrought,24);
 g.ball(0,0,0,.049,.049,.049,C.iron,M.wrought,16,8);
 g.ball(0,-arm,0,ball,ball,ball,0x765949,M.wrought,40,28);
 for(const y of [-.062,-.113,-.632,-.668])edging(g,y,.029,.0066,tint(C.brass,.736),M.wrought,28);
 turn(g,[[-1.021,.033],[-1.009,.055],[-.993,.058],[-.964,.038],[-.903,.027],[-.887,.023]],23,C.brass,M.wrought);
 g.cyl(0,-1.022,0,.034,.033,.005,C.iron,M.wrought,24);
 const tongue=pipe.addSolid(g.geometry(),{BELL:1});
 return t=>{
  let [a,b]=bellPose(t);
  shell.rotation.z=a;shell.updateMatrix();
  tongue.position.set(pivot*sin(a),centre[1]-pivot*cos(a),centre[2]);
  tongue.rotation.z=a+b;tongue.updateMatrix();
 };
}
