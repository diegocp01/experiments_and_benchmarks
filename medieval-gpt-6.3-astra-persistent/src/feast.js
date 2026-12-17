import {M,C} from './mesh.js';
import {cos,sin,TAU,PI,random,tint,mix,max,smooth,hypot} from './math.js';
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
 g.box(x,y,z,9.18,.023,.564,C.red,M.cloth);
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
 g.at(x-side*.243,y+.013,z,r(-.23,.23)+(side>0?0:PI),()=>{
  g.rod([0,.0,-.017],[.011,.002,.172],.011,0xc28e4c,M.oak,7,.013);
  g.ball(0,0,-.063,.041,.012,.064,0xb58246,M.oak,10,5);
  g.ball(0,.006,-.063,.034,.008,.057,0x6d4023,M.oak,10,5);
 });
 for(let j=0;j<15;j++){
  let a=r(0,TAU),l=r(.157,.296),s=r(.002,.009);
  const u=x+l*cos(a),v=z+.78*l*sin(a);
  g.ball(u,y+.6*s,v,s*1.36,s*.76,s,r.pick([0x9f5821,0xe3bb79,C.linen]),M.plaster,4,3);
 }
 if(index%3===0)g.tilt(x+.306*side,y+.0007,z+.097,-PI/2,0,()=>g.torus(0,0,0,.051,.003,0x571e13,M.plain,13,3));
}
export function platter(g,x,y,z){
 // Glazed fowl on a chased serving dish, with browned onions and herbs.
 const r=random(629);
 g.at(x,y,z,.13,()=>{
  g.cyl(0,.036,0,.271,.392,.073,0x977349,M.gold,24);
  g.cyl(0,.071,0,.333,.354,.022,0x532a17,M.plain,23);
  g.tilt(0,.082,0,PI/2,0,()=>g.torus(0,0,0,.38,.018,C.gold,M.gold,32,5));
  const roast=0xad5222;
  g.ball(0,.214,0,.222,.158,.165,roast,M.plaster,20,12);
  for(let s of [-1,1]){
   g.ball(-.116,.211,.137*s,.116,.081,.078,0x9d3e16,M.plaster,10,7);
   g.ball(.142,.174,.119*s,.123,.084,.09,0xc56a26,M.plaster,12,8);
   g.rod([.171,.181,.117*s],[.302,.291,.137*s],.072,roast,M.plaster,9,.032);
   g.rod([.3,.29,.137*s],[.342,.326,.141*s],.016,0xe5ba78,M.plaster,7);
   for(let k of [-1,1])g.ball(.342,.326,.141*s+.012*k,.021,.021,.016,0xffda9d,M.plaster,9,6);
  }
  for(let i=0;i<20;i++){
   const a=i*TAU/20;
   const x=.284*cos(a),z=.293*sin(a);
   g.ball(x,.116,z,.044,r(.036,.049),.044,r.pick([0xb67729,0xe7b055,0x82141a,0x673231]),M.plaster,8,5);
   for(let j=0;j<3;j++){
    const t=a+r(.47,1.083);
    g.tri([x-.026,.116,z],[x+.118*sin(t),r(.125,.186),z+.105*cos(t)],[x+.031,.102,z+.022],
     tint(0x78a043,r(.483,.96)),M.leaf);
   }
  }
  for(let i=0;i<31;i++){
   const x=r(-.149,.049),z=r(-.083,.083);
   const h=.214+.157*Math.sqrt(max(0,1-(x/.222)**2-(z/.165)**2));
   g.ball(x,h,z,.015,.005,.004,0x566421,M.leaf,5,3);
  }
 });
}
