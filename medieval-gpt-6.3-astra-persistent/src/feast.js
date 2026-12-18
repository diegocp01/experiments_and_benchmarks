import {place,wares} from './wares.js';
import {M,C} from './mesh.js';
import {cos,sin,TAU,PI,random,tint,mix,max,smooth,hypot,clamp,unit,cross,sub,add,mul,lerp3} from './math.js';
import {relative,shots} from './score.js';

// Looking down each side of the table, keep the silhouettes, temperaments
// and colours of the diners distinct. Two places have just been vacated.
const seats=[
 [['noble',0x783858],['villager',0xb87838],['guard',0xab3134],['monk',0x65332a],['noble',0x215849],
  ['villager',0xa54538],['porter',0x41637c],null,['noble',0x77394a]],
 [['noble',0x274263],['villager',0x47745d],['guard',0x982139],['villager',0xaf5e3e],null,
  ['noble',0x5b477b],['guard',0x901427],['villager',0x346459],['noble',0x9c4a32]]
];
export function guest(i,s){return seats[+(s>0)][i]}
export function interruption(actor,time){
 // A nearby hit travels through the masonry before anyone jumps. The
 // people who were watching the door turn first, others follow the noise.
 const seed=actor.seed;
 let strength=0,turn=0;
 for(const e of shots){
  if(e.water)continue;
  const age=relative(time,e.land);
  if(age<0||age>3)continue;
  const x=e.to[0]-actor.p[0],y=e.to[1]-actor.p[1],z=e.to[2]-actor.p[2];
  const d=hypot(x,y,z);
  const t=age-d*.0032-.079-.098*(1+sin(7*seed));
  const amount=smooth(0,.204,t)*(1-smooth(.397,1.785+.52*cos(seed*13),t));
  const q=amount*(1-smooth(9,28,d))*Math.min(1,e.power)*(.856+.139*sin(seed*22));
  if(q<=strength)continue;
  strength=q;
  turn=Math.sign(x*cos(actor.a)-z*sin(actor.a))*(.83+.196*cos(seed*27))*q;
 }
 return {strength,turn};
}
export function runner(g,x,y,z){
 // Tablet-woven edging, a hanging tasselled end and a lozenge repeat.
 const gold=0xd5a454;
 g.bevel(x,y-.002,z,9.18,.028,.564,0x8c1923,M.brocade,.005);
 for(let side of [-1,1]){
  for(let dz of [.208,.226,.257])g.box(x,y+.013,z+side*dz,9.181,.004,dz===.226?.011:.006,gold,M.cloth);
  const p=(j,u)=>[x+side*(4.588+.054*sin(j*2.77+u*1.15)*u+.039*u),
   y+.012-.582*u+.019*cos(j)*u,z+(j*.02347-.282)*(1+.026*sin(u*4))];
  for(let j=0;j<24;j++){
   for(let i=0;i<6;i++)g.quad(p(j,i/6),p(j+1,i/6),p(j+1,(i+1)/6),p(j,(i+1)/6),
    [1,22].includes(j)||i===5&&j%3===1?gold:C.red,M.cloth);
   const a=p(j,1);
   g.rod(a,[a[0]-.018*side,a[1]-.067-.013*cos(j*32),a[2]+.008*cos(j)],.007,gold,M.cloth,5,.004);
  }
 }
 for(let j=-21;j<=21;j++){
  const a=x+j*.213;
  for(let s of [-1,1]){
   let v=z+s*.201;
   g.tri([a-.058,y+.013,v],[a,y+.013,v-.056*s],[a+.058,y+.013,v],gold,M.cloth);
  }
 }
}
export function placeSetting(g,x,y,z,side,index){
 const r=random(791+index*147+side*16);
 // Hand-carved spoon, crumbs, salt and the ring of a wet goblet.
 place(g,wares.spoon,x-side*.243,y,z,1.092,r(-.23,.23)+(side>0?0:PI));
 for(let j=0;j<15;j++){
  let a=r(0,TAU),l=r(.157,.296),s=r(.002,.009);
  const u=x+l*cos(a),v=z+.78*l*sin(a);
  g.ball(u,y+.6*s,v,s*1.36,s*.76,s,r.pick([0x9f5821,0xe3bb79,C.linen]),M.plaster,4,3);
 }
 if(index%3===0)g.tilt(x+.306*side,y+.0007,z+.097,-PI/2,0,()=>g.torus(0,0,0,.051,.003,0x571e13,M.plain,13,3));
}
// Smooth sections across a whole roast. The sternum, wing ends and
// trussed hocks have different profiles, with a seam at the empty cavity.
function carved(g,rows,colour,n,breast=false){
 const top=rows.length-1;
 const sample=t=>{
  const v=clamp(t,0,top),j=Math.min(top-1,Math.floor(v)),s=v-j;
  const a=rows[j],b=rows[j+1],p=rows[max(0,j-1)],q=rows[Math.min(top,j+2)];
  return a.map((x,k)=>mix(x,b[k],s*s*(3.-2.*s))+.43*s*(1.-s)*((1.-s)*(b[k]-p[k])-s*(q[k]-x)));
 };
 const cut=(a,t)=>{
  const [x,y,z,h,w]=sample(t);
  const u=sin(a),v=cos(a);
  const ripple=.032*sin(5*a+.72*t)+.023*cos(8*a+.963*t)+.012*sin(16*a+.7*sin(4*t));
  const cleft=breast?.086*(1.-smooth(.012,.26,Math.abs(u-.042)))*smooth(.57,.92,v):0.;
  return [x+.0037*sin(4*a+t*.72),y+h*(v*(1.+ripple)-cleft),z+w*u*(1.+ripple)];
 };
 g.room((n+1)*(top*3+1));
 for(let j=0;j<=top*3;j++)for(let i=0;i<=n;i++){
  const a=TAU*i/n,t=j/3,p=cut(a,t);
  const du=sub(cut(a+.005,t),cut(a-.005,t)),dv=sub(cut(a,t+.024),cut(a,t-.024));
  const normal=unit(cross(du,dv));
  const scorch=.91+.081*sin(7*a+3.7*t)+.044*cos(6*a-.56*t)+.031*sin(17*a+1.68*t);
  const dark=.623+.374*smooth(.081,.205,p[1]);
  const k=g.vertex(p,normal,[t*.036,a*.074],tint(colour,scorch*dark),M.roast);
  if(i&&j){const f=k-n-2;g.indices.push(f,f+1,k,f,k,k-1)}
 }
}
function rosemary(g,a,b,width,count,r){
 const axis=unit(sub(b,a)),side=unit(cross(axis,[0,1,0])),rise=unit(cross(side,axis));
 g.rod(a,b,.00116,0x755734,M.oak,5,.00053);
 for(let i=0;i<count;i++){
  const f=(i+r(.14,.78))/count;
  for(let s of [-1,1]){
   const root=lerp3(a,b,f),k=width*r(.63,1.29);
   const dir=unit(add(axis,add(mul(side,s*r(.49,1.27)),mul(rise,r(.021,.78)))));
   const tip=add(root,mul(dir,k)),mid=lerp3(root,tip,.44);
   const delta=mul(unit(cross(dir,rise)),.00161);
   const c=tint(0x647137,r(.637,1.246));
   g.quad(root,sub(mid,delta),tip,add(mid,delta),c,M.leaf);
  }
 }
}
export function platter(g,x,y,z){
 const r=random(629);
 g.at(x,y,z,.227,()=>{
  // A raised copper rim surrounding the dark reflective pan juices.
  g.cyl(0,.007,0,.246,.246,.017,0x664224,M.wrought,48);
  g.cyl(0,.042,0,.258,.378,.069,0xb6844d,M.gold,64);
  g.cyl(0,.077,0,.364,.368,.0067,0x793413,M.broth,58);
  g.tilt(0,.081,0,PI/2,0,()=>{
   g.torus(0,0,0,.379,.0124,0xc09461,M.wrought,64,6);
   g.torus(0,0,.004,.37,.0034,0xefc37d,M.gold,67,6);
  });
  const main=[
   [-.216,.158,0,.003,.006],[-.204,.167,0,.052,.049],[-.173,.197,.004,.096,.09],
   [-.126,.209,.008,.119,.129],[-.074,.219,.008,.132,.153],[-.017,.224,.003,.136,.157],
   [.033,.216,-.002,.133,.146],[.084,.206,-.002,.123,.129],[.128,.187,0,.103,.108],
   [.161,.179,.002,.078,.083],[.179,.165,.002,.059,.071],[.172,.168,.002,.046,.052],
   [.139,.168,.002,.039,.037],[.114,.165,.002,.001,.001]];
  carved(g,main,0xd4772e,47,true);
  for(let s of [-1,1]){
   const t=.016*s;
   const leg=[
    [-.021,.142,.117,.017,.013],[.012,.151,.132,.041,.033],[.09,.163,.142,.076,.065],
    [.136,.173,.142,.086,.07],[.177,.176,.125,.083,.062],[.216,.175,.093,.062,.057],
    [.251,.176+t,.072,.044,.041],[.27,.187+t,.059,.028,.033],[.284,.198+t,.042,.019,.022],
    [.298,.201+t,.031,.006,.011]];
   carved(g,leg.map(([x,y,z,h,w])=>[x,y,z*s,h,w]),s<0?0xb15b21:0xd2782b,27);
   const wing=[
    [-.178,.205,.061,.003,.013],[-.162,.191,.114,.032,.034],[-.127,.185,.151,.056,.048],
    [-.079,.169,.164,.049,.04],[-.031,.167,.16,.043,.027],[.023,.183,.145,.019,.017],
    [.06,.187,.128,.004,.006]];
   carved(g,wing.map(([x,y,z,h,w])=>[x,y+.007*s,z*s,h,w]),0xbc5d23,23);
   g.rod([.278,.195+t,.048*s],[.303,.206+t,.027*s],.014,0x946637,M.plaster,11,.012);
   g.ball(.303,.206+t,.028*s,.015,.012,.012,0x9b682d,M.glaze,11,6);
   for(let j=0;j<3;j++){
    const u=.254+j*.003;
    g.tilt(u,.182+t,.071*s,-.673*s,.244,()=>g.at(0,0,0,1.57,()=>g.torus(0,0,0,.0427,.00134,0x8a5a32,M.cloth,23,5)));
   }
  }
  // Peel and roots, cut fruit and small sprigs gathered into groups.
  for(let i=0;i<24;i++){
   const a=(i+r(-.287,.286))*TAU/24;
   const u=r(.236,.32),x=u*cos(a),z=u*sin(a);
   const scale=r(.029,.052);
   const color=r.pick([0x886320,0xa05b29,0x793012,0xb89144,0x8f4724,0x999033]);
   g.at(x,.079+scale*.56,z,r(0,TAU),()=>{
    g.tilt(0,0,0,r(-.27,.29),r(-.27,.37),()=>{
     g.ball(0,0,0,scale,scale*.779,scale*.858,color,M.glaze,13,9);
     const top=scale*.779;
     g.ball(0,top-.002,0,.009,.0035,.007,0x634323,M.glaze,8,5);
     g.rod([0,top,0],[-.003,top+.009,.004],.004,0x755629,M.oak,5,.00081);
    });
   });
   if(i%2===0){
    const a1=a+.316;
    rosemary(g,[x,.101,z],[.319*cos(a1),.168,.319*sin(a1)],.024,14,r);
   }
  }
  rosemary(g,[-.123,.33,.023],[-.03,.371,.036],.023,16,r);
  rosemary(g,[-.116,.331,.034],[.014,.364,-.043],.018,19,r);
  for(let i=0;i<42;i++){
   const x=r(-.126,.048),z=r(-.062,.062);
   const h=.222+.135*Math.sqrt(max(0,1.-((x+.038)/.232)**2-(z/.155)**2));
   g.ball(x,h-.005,z,.0036,.0021,.0027,0x503520,M.glaze,5,3);
  }
 });
}
