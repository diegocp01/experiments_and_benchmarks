import {M} from './mesh.js';
import {TAU,sin,cos,sub,cross,unit,random,tint,mix,smooth} from './math.js';

// Coarse, broken sheaves with bent hollow stems and occasional seed heads.
// The blade twists around its centre line. Distinct warm and cold stalks
// reveal how densely the hay is packed even in the lantern's shadow.
const straw=[0xb68d53,0xbba064,0x966f38,0xc6a15d,0xcab57a,0x98743a,0x997e44];
function blade(g,r,start,delta,bend,width,n=4,weight=1){
 const seed=r(),tone=r.pick(straw),a=r(0,TAU),turn=r(-1.7,2.431);
 const flow=unit(delta);
 const side=unit(cross(flow,Math.abs(flow[1])>.94?[0,0,1]:[0,1,0]));
 const up=unit(cross(flow,side));
 const P=f=>start.map((x,i)=>x+delta[i]*f+bend[i]*(f-f*f)*4);
 const point=r()<.46;
 const end=point?.04:r(.514,.882);
 g.room(2*(n+1));
 for(let i=0;i<=n;i++){
  const f=i/n;
  const centre=P(f),dir=unit(sub(P(f+.001),P(f-.001)));
  const b=a+f*turn;
  const radial=side.map((v,j)=>v*cos(b)+up[j]*sin(b));
  const N=unit(cross(dir,radial));
  const w=width*mix(1,end,smooth(.42,1,f));
  const c=tint(tone,(.67+.35*f)*weight);
  for(let d of [-1,1]){
   const p=centre.map((v,j)=>v+d*radial[j]*w);
   const normal=unit(N.map((v,j)=>v+d*radial[j]*.54));
   const k=g.vertex(p,normal,[d,seed*4+f],c,M.straw);
   if(d===1&&i)g.indices.push(k-3,k-1,k,k-3,k,k-2);
  }
 }
 if(n>=4&&seed>.956){
  for(let j=0;j<6;j++){
   const f=.729+.046*j,q=P(f);
   const out=P(f+.109).map((v,i)=>v+side[i]*(j%2?.008:-.008)+.003*up[i]);
   g.rod(q,out,.0031,tint(0xb59b5d,weight),M.cloth,4,.0005);
  }
 }
}
export function manger(g,x,y,id){
 const r=random(17233+id*1541);
 // Stubble trapped under the top layer is darker and stands more upright.
 for(let j=0;j<986;j++){
  const s=r(-.549,.549),z=r(-.171,.171),a=r(0,TAU);
  const t=j/986;
  const shoulder=1.-.627*(s*s*2.5+z*z*13.);
  const h=.012+.084*t*shoulder;
  const length=r(.075,.232),dx=length*sin(a),dz=length*cos(a);
  const under=t<.55;
  const tip=r(.002,.041)+r(-.013,.054)*t;
  blade(g,r,[x+s-dx*.471,y+1.017+h,16.682+z-dz*.471],[dx,tip,dz],
   [r(-.012,.012),r(.004,.019),r(-.011,.011)],r(.00136,.0042),under?2:4,.62+.361*t);
 }
 for(let i=0;i<245;i++){
  const s=r(-.587,.587),front=i%2?1:-1;
  const length=r(.048,.273);
  blade(g,r,[x+s,y+1.069+r(-.008,.035),16.682+.14*front],
    [r(-.127,.127),-length,.137*front],[.018,.061,.036*front],r(.001,.0029),4);
 }
}
export function sheaf(g,rich){
 const r=random(9915);
 for(let j=0;j<(rich?297:33);j++){
  const a=j*2.399963,d=Math.sqrt(r()),x=sin(a)*d,y=cos(a)*d;
  const start=[x*.03,y*.021,-r(.12,.197)];
  const length=r(.409,.612);
  blade(g,r,start,[.044*x,.053*y+r(-.041,.013),length],[-.012*x,.021-.014*y,.005],r(.0017,.0041),rich?6:2,.961);
 }
 for(let z of [-.077,-.068]){
  const p=t=>[.032*sin(t),.022*cos(t),z];
  for(let i=0;i<15;i++)g.rod(p(i*TAU/15),p((i+1)*TAU/15),.00253,0x674926,M.cloth,5);
 }
}
export function bed(g,x,y,id){
 const r=random(5297+id*31);
 for(let j=0;j<627;j++){
  const a=r(0,TAU),w=r(.064,.28);
  const p=[x+r(-.831,.831),y+.031,11.43+r(0,5.793)];
  blade(g,r,p,[sin(a)*w,r(-.006,.063),cos(a)*w],[.018,r(.004,.027),-.009],r(.0016,.0038),2);
 }
}
export function loft(g,x,y,id){
 const r=random(5876+id*313);
 for(let i=0;i<640;i++){
  const h=r(3.262,4.177),a=r(-.489,.489);
  const reach=r(.047,.193)+(h<3.42?.061:0);
  blade(g,r,[x+r(-.881,.881),y+h,11.171],[a*.25,-reach,r(.043,.193)],[.014,.044,.025],r(.0018,.004),2);
 }
}

