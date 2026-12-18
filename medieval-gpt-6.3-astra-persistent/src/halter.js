import {C,M} from './mesh.js';
import {TAU,PI,cos,sin,random,tint,add,mul,sub,unit,cross,distance,smooth,min,max} from './math.js';

// The post carries a three-strand hawser. Keep the turns a rope diameter
// apart along the pin, with each successive turn hanging a little lower.
// Parameterise the lay by travelled length so the strands keep their pitch
// through the sharp turn at the crown. The two loose ends hang freely.
function line(t){
 const a=TAU*t,h=cos(a),s=sin(a);
 const lift=1-h;
 const x=s*(.158+.016*t)*(.984-.512*h)+.011*lift*sin(3.*a+1.4*t)-.021*lift;
 const y=.0268-lift*(.301+.008*t+.008*sin(2*a-t))+.008*s*lift;
 const z=.048+.034*t+lift*(.013+.016*sin(a+.34*t));
 return [x,y,z];
}
const radial=(u,v,t)=>add(mul(u,cos(t)),mul(v,sin(t)));
function rope(g,rich){
 const turns=3,from=-.263,to=turns+.247;
 const points=rich?1121:482,sides=rich?18:12;
 let length=0;
 const path=[];
 for(let i=0;i<=points;i++){
  const t=from+(to-from)*i/points;
  const p=line(t),T=unit(sub(line(t+.00012),line(t-.00012)));
  const U=unit(cross(T,[0,0,1])),V=unit(cross(T,U));
  if(i)length+=distance(p,path[i-1].p);
  path.push({p,T,U,V,s:length});
 }
 const randomise=random(32573);
 const surface=(row,j)=>{
  const {p,U,V,s}=row;
  const phase=j/sides*TAU;
  const a=phase+TAU*s/.114;
  const w=3.*phase+.059*sin(113.*s);
  const strand=Math.pow(.5+.5*cos(w),.53);
  const r=.00996+.00275*strand+.00031*cos(a*2+.67*s)+.00021*sin(63.*s+w*2);
  return add(p,mul(radial(U,V,a),r));
 };
 const rows=path.map(row=>Array.from({length:sides},(_,j)=>surface(row,j)));
 g.room((sides+1)*(points+1));
 for(let i=0;i<=points;i++){
  const {s}=path[i];
  for(let j=0;j<=sides;j++){
   const k=j%sides;
   const delta=sub(rows[i][(k+1)%sides],rows[i][(k+sides-1)%sides]);
   const along=sub(rows[min(i+1,points)][k],rows[max(i-1,0)][k]);
   const N=unit(cross(delta,along));
   const ang=TAU*j/sides;
   const depth=.5+.5*cos(ang*3);
   const hue=rich?0xb89761:0x8c704b;
   const shade=.741+.269*depth+.063*sin(ang+.429)+.041*sin(s*17+ang*5);
   const id=g.vertex(rows[i][k],N,[j/sides,s],tint(hue,shade),M.hemp);
   if(i&&j)g.indices.push(id-sides-2,id-sides-1,id,id-sides-2,id,id-1);
  }
 }
 // Whipped ends keep the strands from unravelling. Individual loose
 // fibres splay out past the last wrap and along the high points.
 for(let [i,side] of [[0,-1],[points,1]]){
  const {p,T,U,V}=path[i],dir=mul(T,side);
  g.ball(...p,.01,.009,.01,0x90774e,M.cloth,11,6);
  let q;
  for(let j=0;j<=84;j++){
   const a=j*TAU/12;
   const v=add(p,add(mul(dir,-.031+j*.000244),mul(radial(U,V,a),.01256)));
   if(j)g.rod(q,v,.00164,j>64?0x91673a:0x694421,M.cloth,5,.00161,false);
   q=v;
  }
  for(let j=0;j<41;j++){
   const a=randomise(0,TAU),d=radial(U,V,a),len=randomise(.006,.029);
   const r=randomise(.001,.011);
   const A=add(p,mul(d,r));
   const B=add(A,add(mul(dir,len*.58),mul(d,.0023)));
   const D=add(A,add(mul(dir,len),mul(d,randomise(.002,.011))));
   const col=tint(0xc3a779,randomise(.66,1.12));
   g.rod(A,B,.0014,col,M.cloth,4,.00085,false);
   g.rod(B,D,.00086,col,M.cloth,4,.00019,false);
  }
 }
 for(let i=0;i<(rich?230:62);i++){
  const k=randomise.int(1,points-3);
  const {p,U,V,T}=path[k],a=randomise(0,TAU),d=radial(U,V,a);
  const A=add(p,mul(d,.0102));
  const B=add(p,add(mul(d,.0123),mul(T,.007)));
  const D=add(p,add(mul(radial(U,V,a+.54),randomise(.013,.019)),mul(T,randomise(.009,.021))));
  const col=tint(0xd1b886,randomise(.61,1.));
  g.rod(A,B,.00051,col,M.cloth,3,.00046,false);
  g.rod(B,D,.00048,col,M.cloth,3,.000072,false);
 }
}

export function headcollar(g,x,y,z,rich){
 g.at(x,y,z,0,()=>{
  const iron=0x605544,edge=0x907454;
  g.bevel(0,0,.008,.079,.206,.021,iron,M.wrought,.006);
  for(let a of [-1,1]){
   g.rod([0,a*.071,.019],[0,a*.071,.026],.014,0x584c3e,M.wrought,12);
   g.ball(0,a*.071,.024,.011,.011,.0064,edge,M.iron,9,4);
  }
  g.rod([0,0,.007],[0,0,.188],.016,iron,M.wrought,18,.014);
  g.rod([0,0,.017],[0,0,.031],.031,edge,M.wrought,16,.025);
  g.rod([0,0,.172],[0,0,.193],.022,iron,M.wrought,14,.027);
  g.rod([0,-.006,.183],[0,.056,.201],.0213,iron,M.wrought,12,.013);
  g.ball(0,.056,.201,.0145,.0149,.0144,edge,M.wrought,13,7);
  rope(g,rich);
 });
}

export const braid=`
 if(mat==108){
  float cord=tex.x*3.;
  vec4 fray=cloud(vec2(.47*tex.x,2.89*tex.y));
  float a=6.283185*(cord*12.+.137*sin(6.28*cord)+tex.y*14.2+.34*fray.g);
  float yarn=sin(a)*(1.-smoothstep(.93,5.18,fwidth(a)));
  float tuft=smoothstep(.31,.911,fray.b+.154*yarn);
  grain=.973+.124*yarn+.233*(fray.r-.5)+.169*(tuft-.5);
  n=perturb(N,vec2(.318*yarn,.0)+.317*(fray.rg-.5),dx,dy,tx,ty);
  rough=.762+.074*fray.a;
  microAO=.844+.153*cos(6.283185*cord);
 }
`;

