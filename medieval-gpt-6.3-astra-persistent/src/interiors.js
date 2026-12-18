import {newel,tread,baluster} from './newel.js';
import {barRadius} from './palm.js';
import {bakeboard} from './bakery.js';
import {highSeat} from './seat.js';
import {andirons} from './hearth.js';
import {wares,place} from './wares.js';
import {chartSheet,writingBoard,dispatches} from './treasury.js';
import {anvil,firebox} from './foundry.js';
import {campaign,chapelDetails,royalDetails,hotShop,stableDetails,nightWatch,gaol} from './dressing.js';
import {underpass} from './underpass.js';
import {court} from './council.js';
import {runner,placeSetting,platter,guest} from './feast.js';
import {M,C} from './mesh.js';
import {TAU,PI,random,hypot,max,floor,cos,sin,tint,mix,lerp3} from './math.js';
import {door,lancet,tapestry,battlement,chimney} from './masonry.js';
import {table,carpet,cup,plate,produce,loaf,jug,pot,stool,crate,cask,sack,stack,brazier,chandelier,wagon} from './props.js';
import {boulder,ground} from './terrain.js';

const levels=[1.32,7.41,12.71,19.79];
function pier(g,x,y,z,h,r=.29){
 g.cyl(x,y+h*.5,z,r,r*.91,h,0xb9ad95,M.stone,9);
 for(let s of [0,1]){
  const t=s?-1:1;
  for(let [v,b,r1,r2] of [[.13,.266,1.52,1.52],[.325,.147,1.38,1.17],[.452,.1,1.12,1.11]]){
   g.cyl(x,y+h*s+v*t,z,r*(s?r2:r1),r*(s?r1:r2),b,C.pale,M.stone,9);
  }
 }
}
function vault(g,x,y,z,w,h,d,t=.264,c=C.pale){
 const radius=w*.5,rise=Math.min(w*.28,h*.43),n=18;
 for(let k=0;k<n;k++) {
  const a=k*PI/n,b=(k+1)*PI/n;
  const point=(theta,offset,depth)=>[x+cos(theta)*(radius+offset),y+h-rise+sin(theta)*(rise+offset),z+depth];
  let A=point(a,0,d),B=point(b,0,d),C1=point(a,t,d),D=point(b,t,d),K=point(a,0,0),L=point(b,0,0);
  g.quad(A,C1,D,B,tint(c,.92+(k*531%17)*.009),M.stone);
  g.quad(A,B,L,K,c,M.stone);
  g.quad(C1,[C1[0],y+h+t+.032,C1[2]], [D[0],y+h+t+.032,D[2]],D,0x94877a,M.stone);
 }
 for(let s of [-1,1])g.box(x+s*(radius+t*.5),y+(h-rise)*.5,z+d*.5,t,h-rise,d,c,M.stone);
}
function gallery(w){
 const g=w.g;
 // Each slab has a real stairwell in the western bay.
 for(let i=0;i<levels.length;i++){
  const y=levels[i],c=i===3?0x938978:0x9c7f64,m=i===3||!i?M.pave:M.plank;
  g.box(2.51,y-.194,14.67,24.22,.386,10.31,c,m);
  g.box(-12.08,y-.194,11.872,4.96,.386,4.714,c,m);
  g.box(.009,y-.336,19.76,29.3,.415,.39,i===1||!i?C.stone:C.dark,i===1||!i?M.stone:M.oak);
  g.box(2.51,y-.089,19.845,24.28,.153,.268,i===1?C.pale:C.pine,i===1?M.stone:M.oak);
  if(i===0)continue;
  for(let k=0;k<13;k++){
   let x=-9.13+1.925*k;
   g.box(x,y-.479,14.86,.228,.332,10.73,C.dark,M.oak);
   g.box(x,y-.395,20.14,.279,.347,.128,C.oak,M.oak);
  }
 }
 // Rear and side walls, facing the inner ward.
 // The masonry sits below the floorboards, including the lowest slab.
 g.box(0,10.185,9.766,29.24,18.36,.577,C.stone);
 for(let s of [-1,1]) {
  g.box(14.345*s,10.196,14.54,.61,18.408,10.43,C.stone);
  g.at(s*14.661,0,14.231,s*PI/2,()=>{
   for(let i of [-1,1]) {
    lancet(w,i*1.94,8.82,0,.827,2.31,i>0);
    lancet(w,i*1.94,14.32,0,1.25,3.81,i<0,true);
   }
  });
 }
 g.at(0,0,9.44,PI,()=>{
  for(let x of [-11.36,-6.81,-3.5,3.5,6.81,11.36]){
   lancet(w,x,14.93,0,1.25,3.19,x>0,true);
   if(Math.abs(x)<10)lancet(w,x,8.996,0,.78,2.08,x<0);
  }
  for(let x of [-9,0,9]){door(w,x,7.43,0,2.04,3.19);w.torch(x+1.71,9.73,.456,.85,true)}
  for(let h of [12.49,18.91])g.box(0,h,0,29.22,.34,.624,C.pale);
  for(let x of [-13,-5.2,5.2,13])g.box(x,13.547,.031,.62,11.53,.48,C.pale);
 });
 // Framed openings join the spaces along the spine.
 for(let i=0;i<3;i++){
  let y=levels[i],h=levels[i+1]-y-.53;
  let pillars=i===0?[-9.52,-4.34,.84,5.173,9.515,14.027]:i===1?[-9.5,1.07,7.4,14.046]:[-9.5,1.07,14.045];
  for(let x of pillars)pier(g,x,y,19.537,h,i===2?.309:.266);
  if(i===0){
   for(let j=0;j<pillars.length-1;j++){
    let a=pillars[j],b=pillars[j+1];
    vault(g,(a+b)/2,y,19.02,b-a-.57,h-.294,.612,.275,C.stone);
   }
  }
  for(let x of (i===1?[1.07,7.4]:[1.07])){
   g.at(x,y,14.849,PI/2,()=>{
    for(let s of [-1,1])g.box(s*3.18,h*.5,0,3.39,h,.37,i===1?0x948375:C.stone);
    g.arch(0,0,0,2.86,3.71,.227,.501,C.pale,M.stone,11);
    g.box(0,(h+3.51)/2,0,3,h-3.51,.423,C.stone);
   });
  }
  if(i>0){
   for(let j=0;j<pillars.length-1;j++){
    let a=pillars[j],b=pillars[j+1];
    for(let side of [-1,1]) {
     let x=side===-1?a:b;
     const wood=i===2?C.oak:C.dark;
     g.beam([x,y+h-1.93,19.64],[x-side*1.92,y+h-.127,19.64],.203,.23,wood,M.oak);
     g.beam([x,y+h-1.019,19.621],[x-side*1.04,y+h-.099,19.621],.151,.185,wood,M.oak);
     g.box(x-side*.951,y+h-.551,19.64,.125,.921,.167,wood,M.oak);
     g.box(x-side*.147,y+h-.597,19.64,.22,1.38,.248,wood,M.oak);
    }
   }
  }
  for(let x of [-14.28,14.28])g.box(x,y+h/2,19.61,.64,h,.79,C.stone);
  if(i===2){
   for(let x of [-9.396,1.071,13.89]){
    for(let s of [-1,1])g.box(x+s*.292,y+2.21,19.59,.157,4.415,.41,C.pale);
    g.box(x,y+4.451,19.59,1,.258,.784,C.pale);
   }
  }
 }
 // Parapet above the hall, with a walkway behind it.
 g.at(0,0,10,PI,()=>battlement(w,29,19.77,0,.711));
 for(let s of [-1,1])g.at(14.22*s,0,14.76,PI*s*.5,()=>battlement(w,9.976,19.77,0,.75));
 battlement(w,29.28,19.76,19.478,.645);
 for(let x of [-12.52,-8.1,-2.84,2.92,8.12,13.19]){
  if(x===-12.52)continue;
  w.person('guard',x,19.79,18.725,0,'watch');
  if(x===8.12||x===-8.1)w.torch(x-1.28,21.47,18.744,.926);
 }
 g.box(2.38,19.838,13.325,23.819,.112,5.124,0x72655b,M.pave);
 for(let x of [-5,6])g.box(x,19.954,13.356,2.38,.14,1.831,0x654834,M.plank);
 w.person('runner',0,19.798,17.087,0,'route',{route:[[-9.06,19.83,17.09],[11.7,19.83,17.09]],trips:6});
 w.pennant(-13.89,19.82,13.173,4.87,3.87);
 w.pennant(13.81,19.82,12.54,4.49,3.5);
 chimney(w,-7.77,19.82,11.416,2.87,1.08);
 chimney(w,4.06,19.82,11.82,2.72,.93);
 stack(w,10.74,19.87,12.73);
}
function stairs(w){
 const g=w.g,x=-11.81,z=16.822;
 newel(g,x,z);
 const land=[];
 for(let i=-1;i<3;i++){
  let a=i===-1?-5.906:levels[i],b=levels[i+1];
  const steps=[32,26,24,31][i+1];
  let prev,seq=[];
  for(let j=0;j<=steps;j++){
   let y=mix(a,b,j/steps),theta=TAU*j/steps+PI*.5;
   const track=i===1||i===-1?1.524:1.021;
   g.at(x,y,z,theta,()=>{
    let h=1.991*Math.tan(PI/steps)*1.017;
    tread(g,h,i*97+j,track);
    if(j>0&&j<steps-1)baluster(g,i===2||j%3===1);
    let q=g.point(0,.821,1.966);
    if(prev&&j>1&&j<steps)land.push([prev,q]);prev=q;
    seq.push(g.point(0,.008,track));
   });
  }
  // Step off the fan of narrow treads before turning on the flat landing.
  // Keep the walking distance per step constant along the short approaches.
  const step=hypot(...seq[1].map((n,k)=>n-seq[0][k]));
  const count=Math.round((x+2.374-seq[0][0])/step);
  for(let j=0;j<count;j++){
   seq.unshift([seq[0][0]+step,a+.008,z]);
   seq.push([seq.at(-1)[0]+step,b+.008,z]);
  }
  w.person(['porter','maid','page','runner'][i+1],x,a,z,0,'route',{route:seq,offset:[.017,.554,.28875,.218][i+1],trips:[2,3,3,4][i+1],stairs:true,treads:true,landing:count,carry:i<0,lamp:i===2});
  g.at(-14.044,a,16.637,PI*.5,()=>w.torch(0,2.271,.403,.857,true,8.41));
  g.box(-9.642,a-.137,16.822,.738,.27,.711,C.pale,M.stone);
  if(i>0)g.box(-11.86,a+.34,14.133,4.65,.678,.26,C.dark,M.oak);
 }
 g.box(-9.642,levels[3]-.137,16.822,.738,.27,.711,C.pale,M.stone);
 for(let [a,b] of land)g.rod(a,b,.056,0x825031,M.oak,12);
}
function hearth(w,x,y,z,width=3.4,forge=false){
 let g=w.g;
 g.at(x,y,z,0,()=>{
  const d=width*.71,h=forge?1.35:1.81;
  g.box(0,h*.5,0,d,h,.423,0x321e16,M.black);
  g.arch(0,0,.17,d,h,.275,.911,0x938374,M.stone,11);
  g.bevel(0,h+.39,.14,width,.312,1.173,C.pale,M.stoneTrim,.046);
  g.bevel(0,h+.69,.028,width*.833,.31,.82,C.stone,M.stone,.036);
  g.box(0,h+1.859,0,width*.587,2.19,.805,0x8c7260);
  g.box(0,.084,.51,width,.171,1.56,C.stone);
  for(let j=-1;j<=1;j++){
   if(!forge&&j===0)andirons(g);
   if(forge)w.fire(g.point(j*.578,1.053,1.163),j===0?.721:.484,0,j?0:3.6,5.37);
   else {
    w.fire(g.point(j*.382,.332,.691),j===0?.875:.693,0,j?0:12.4,6.53,5);
    w.flames.at(-1).vessel=g.point(0,.734,.823);
    // Place the light behind the back log. Keep the pan's base outside
    // the shadow tracer's emitter radius so the broth stays in shade.
    if(j===0)w.lamps.at(-1).p=g.point(-.406,.679,.508);
   }
  }
  if(!forge){
   g.rod([-d*.55,1.62,.812],[d*.55,1.62,.812],.032,C.iron,M.wrought,18);
   g.rod([0,1.62,.812],[0,1.466,.812],.018,C.iron,M.wrought,8);
   for(let sign of [-1,1])for(let j=0;j<13;j++){
    const k=(j+.437)/13;
    g.at(.452*k*sign,1.521-.544*k,.823-.039*k*sign,j%2?.84:-.312,()=>{
     g.tilt(0,0,0,0,sign*.695,()=>g.torus(0,0,0,.037,.0081,C.iron,M.wrought,20,7));
    });
   }
   pot(g,0,.734,.823,1.22);
  }
 });
}
function council(w){
 const g=w.g,y=levels[2];
 carpet(g,-4.406,y+.026,15.746,8.964,6.46);
 // Royal map table. Scrolls, brass markers and the rival standards.
 const x=-4.36,z=15.997;
 table(g,x,y+.034,z,5.09,2.58,.945,0x9a5730);
 const b=y+.996,rail=y+.979;
 writingBoard(g,x,rail,z);
 chartSheet(g,x,b,z);
 for(let s of [-1,1]){
  for(let d of [-1,1]){
   let a=x+s*2.134,c=z+d*.931;
   w.candle(a,rail+.079,c,1.17,1.125);
   g.box(a,b-.191,c,.128,.391,.14,C.brass,M.gold);
  }
 }
 campaign(g,x,b,z);
 for(let side of [-1,1])cup(g,x+side*2.025,rail,z+.149,.958);
 dispatches(g,x+2.109,rail,z-.302);
 // The raised high seat below the house standard.
 g.box(-4.27,y+.122,11.57,4.928,.241,2.89,0x7d6a53,M.plank);
 carpet(g,-4.27,y+.25,11.718,3.32,2.608);
 highSeat(g,y);
 tapestry(w,-4.27,y+6.298,10.49,2.991,3.483);
 for(let x of [-6.382,-2.146]){
   lancet(w,x,y+1.116,10.09,1.343,4.679,true,true,.51);
   w.torch(x,y+2.021,10.815,.862,false,6,1.814);
 }
 for(let i=0;i<8;i++)w.candle(-5.45+i*.351,y+.236,12.63,.75+(i%3)*.182,.28);
 door(w,-8.674,y,10.116,1.953,3.45);
 royalDetails(g,y);
 court.forEach(([role,d,e,a],seat)=>{
  w.person(role,x+d,y+(seat===0?.052:.046),z+e,a,role==='guard'?'watch':'council',{court:seat});
 });
 for(let side of [-1,1])w.person('guard',x+side*3.2,y,12.398,side*-.26,'watch');
 w.person('runner',-8.27,y,15.82,0,'route',{route:[[-8.32,y+.021,10.74],[-8.37,y+.021,13.68],[-7.37,y+.038,14.106]],trips:8});
 chandelier(w,-4.37,19.27,15.64,2.24,1.328,10);
 for(let x of [-9.4,1.071])g.at(x,y,19.46,PI,()=>w.torch(0,2.931,.626,.845,true,5.8));
}
function banquet(w) {
 const g=w.g,r=random(8419),y=levels[2];
 carpet(g,7.58,y+.028,15.838,11.722,5.182);
 const x=7.7,z=15.803;
 table(g,x,y+.034,z,9.112,1.691,.865);
 const t=y+.917;
 runner(g,x,t,z);
 for(let i=0;i<9;i++){
  let xx=x+(i-4)*.928;
  for(let s of [-1,1]){
   plate(g,xx,t-.018,z+s*.582,.916);
   if(r()<.52)produce(g,xx,t+.002,z+s*.58,5,.87,r);
   else loaf(g,xx,t+.002,z+s*.563,.713);
   const diner=guest(i,s),food=(i+s+3)%3===0;
   placeSetting(g,xx,t-.016,z+s*.581,s,i);
   if(!diner||food)cup(g,xx+s*.278,t-.015,z+s*.61,.76);
   let p=z+s*(1.246+(diner?.043*cos(i*7.441+s):.213));
   const yaw=(s===1?PI:0)+(diner?.144:.36)*sin(i*18.12-s*9);
   stool(g,xx,y+.037,p,i%2===0,1,yaw);
   if(!diner)continue;
   const [role,colour]=diner;
   w.person(role,xx,y+.041,p,yaw,'eat',{food,colour});
  }
  if(i%3===0)jug(g,xx,t+.012,z,.923+.126*cos(i),[0x964428,0x416a58,0x8c4121][i/3]);
  else if(i===4)platter(g,xx,t+.012,z);
  else if(i%3===1){
   plate(g,xx,t+.013,z,1.42);produce(g,xx,t+.043,z,10,1.29,r);
  }else w.candle(xx,t+.013,z,1.128,1.381);
 }
 hearth(w,7.7,y,10.241,3.712);
 for(let i=0;i<4;i++){
  let X=[2.648,4.64,10.63,12.61][i];
  lancet(w,X,y+2.047,10.112,1.197,3.893,i!==2,true,.476);
  g.box(X,y+1.742,10.542,.473,.16,.907,C.brass,M.gold);
  w.candle(X,y+1.82,10.836,1.162,.674);
 }
 for(let X of [4.757,10.621]) {
  chandelier(w,X,19.241,15.836,2.47,1.136,8);
  table(g,X,y,10.962,2.846,1.029,.95);
  for(let i=-1;i<=1;i++)jug(g,X+i*.619,y+.95,10.955,1+r(-.08,.22),r.pick([C.pine,C.wine,C.brass]));
 }
 tapestry(w,7.711,18.883,10.94,1.83,2.58);
 w.person('maid',2.82,y,15.702,1.39,'carry');
 w.person('maid',9.85,y,12.9,0,'route',{route:[[3.48,y,12.93],[11.727,y,12.99]],trips:7,carry:true});
 w.person('minstrel',13.421,y,14.61,-1.025,'music');
 w.person('noble',12.865,y,17.016,-2.36,'toast');
 w.torch(13.443,y+2.654,18.61,.931,false,7.4,2.656);
}
function kitchens(w) {
 const g=w.g,y=levels[1],r=random(9929);
 hearth(w,-6.348,y,10.478,3.791);
 w.lamps.at(-1).aim=[.3,.11,1];
 // Hanging copper vessels and a row of herbs.
 for(let h of [1.24,2.05])g.box(-1.493,y+h,10.576,3.9,.129,.791,C.oak,M.oak);
 for(let i=0;i<7;i++){
  let x=-3.01+i*.513;
  jug(g,x,y+1.31,10.58,r(.73,1.129),r.pick([0x8c4a23,0xd6a453,0x75925e]));
  if(i%2)w.candle(x,y+2.125,10.531,.984,.458);
  else pot(g,x,y+2.126,10.532,.624);
 }
 table(g,-3.989,y,15.29,6.196,1.703,.9,0xb57946);
 for(let i=0;i<7;i++){
  let x=-6.59+i*.853,z=15.173+r(-.253,.321);
  if(i===1){pot(g,x,y+.901,z);w.simmer=g.point(x,y+1.099,z);}
  else if(i===5)jug(g,x,y+.901,z);
  else if(i%2===0){place(g,wares.basket,x,y+.899,z,1.574,r(-.31,.31));produce(g,x,y+.933,z,9,1.351,r)}
  else loaf(g,x,y+.9,z,1.53);
 }
 for(let j=0;j<3;j++)loaf(g,-6.42+j*.398,y+.907,15.896,.851);
 g.rod([-6.24,y+3.52,12.012],[-1.37,y+3.52,12.012],.034,C.iron,M.iron,7);
 for(let j=0;j<8;j++){
  const x=-6.027+j*.61,d=r(.23,.77);
  g.rod([x,y+3.54,12.012],[x,y+3.43-d,12.012],.014,C.iron,M.iron,5);
  if(j%2===1){
   g.rod([x,y+3.22-d,11.981],[x,y+3.22-d,12.138],.237,0xba672e,M.gold,11);
   g.rod([x,y+3.22-d,12.14],[x,y+3.22-d,12.155],.186,0x57301d,M.iron,11);
  }else for(let k=0;k<5;k++)g.ball(x+r(-.125,.125),y+3.289-d+r(-.146,.115),12.036+r(-.094,.094),.067,.125,.082,0x838339,M.leaf,5,4);
 }
 table(g,-2.433,y,18.698,2.723,.876,.813);
 for(let i=0;i<3;i++)jug(g,-3.31+i*.49,y+.825,18.772,r(.77,1.09));
 w.candle(-1.47,y+.826,18.704,1.24,2.63);
 for(let i=0;i<4;i++)sack(g,-8.937+i*.68,y,18.68+.254*sin(i*2.77),r(.82,1.13));
 cask(g,-8.706,y,17.713,1.132);
 stack(w,-12.064,y,11.523,r,1.124);
 door(w,-9.3,y,10.087,1.728,3.056);
 w.torch(-9.62,y+2.766,13.724,.94,false,7.9,2.78);
 // Flour, dough, board and a stone mortar. Their places match the hands.
 bakeboard(g,-5.016,y,14.674);
 // The baker works by one candlestick, in the space behind the stockpot.
 // Preserve the flicker phases of the rest of the keep.
 const sequence=w.seed;
 w.seed=random(10349);
 w.candle(-5.62,y+.901,14.704,.927,1.48);
 w.seed=sequence;
 g.at(-3.378,y+.901,15.93,0,()=>{
  g.cyl(0,.034,0,.138,.119,.067,C.pale,M.stone,14);
  g.cyl(0,.12,0,.121,.181,.153,C.pale,M.stone,14,false);
  g.cyl(0,.171,0,.165,.163,.007,0x627039,M.leaf,14);
  g.tilt(0,.183,0,PI/2,0,()=>g.torus(0,0,0,.174,.015,0xaaa28a,M.stone,16,6));
  for(let j=0;j<14;j++)g.ball(.128*cos(j*.46),.187,.118*sin(j*.46),.024,.018,.025,j%3?0x738132:0xa63c1d,M.leaf,6,4);
 });
 w.person('cook',-5.016,y,14.117,0,'roll');
 w.person('maid',-3.378,y,16.537,PI,'grind');
 w.person('cook',-7.512,y,12.036,2.136,'stir');
 w.person('maid',-1.011,y,12.621,-1.867,'carry');
 w.person('page',0,y,0,0,'route',{route:[[-8.8,y,12.878],[-7.719,y,16.582],[-5.719,y,17.315],[-.39,y,17.232],[.253,y,15.746],[2.031,y,15.74]],trips:5,carry:true});
 chandelier(w,-4.175,y+4.887,15.198,1.431,.971,6);
}
function smithy(w){
 const y=levels[1],g=w.g;
 hearth(w,4.227,y,10.578,3.837,true);
 firebox(w,y);
 for(let k=-2;k<=2;k++)w.fire([4.26+.493*k,y+1.041,11.402],.516+.167*cos(k*.981),0,k===0?6.5:0,5.93);
 w.lamps.at(-1).aim=[0,.045,1];
 let ax=4.18,az=16.574;
 anvil(w,ax,y,az);
 table(g,6.42,y,13.618,1.035,3.935,.914);
 for(let i=0;i<4;i++){
  let z=12.184+i*.751;
  g.torus(6.44,y+1.076,z,.142,.029,C.iron,M.iron,8,4);
  g.box(6.192,y+.959,z,.413,.108,.132,C.steel,M.iron);
 }
 for(let i=0;i<6;i++)g.rod([1.96+i*.152,y,11.578],[2.17+i*.13,y+.54,10.43],.107,C.oak,M.oak,7);
 cask(g,6.43,y,18.49,.951);
 g.cyl(6.43,y+1.078,18.49,.316,.32,.014,0x436771,M.iron,11);
 g.at(1.069,y,19.44,PI,()=>w.torch(0,2.476,.552,.823,true,5.4));
 hotShop(g,y);
 w.person('smith',ax-.222,y,az-.719,.023,'smith');
 w.person('page',5.628,y,17.661,-2.341,'watch');
}
import {bed as strawBed} from './straw.js';
function stable(w){
 const g=w.g,y=levels[1];
 for(let i=0;i<3;i++){
  let x=8.917+i*1.994;
  g.box(x,y+.164,10.856,1.841,.348,1,0xa97932,M.plank);
  w.person('horse',x,y+.019,15.44,i%2?-.078:.06,'stable',{coat:i});
  strawBed(g,x,y,i);
  for(let s of i?[1]:[-1,1]){
   // One shared partition per pair of stalls. The exposed end stays
   // flush with the centre of the mortise in the post.
   const U=x+s*.997;
   for(let j=0;j<27;j++){
    const v=10.32+(j+.5)*.257;
    g.timber(U,y+.692,v,.113,1.363,.254,tint(0x915f3b,.83+.171*sin(7.252*j+i)),.004);
   }
   g.timber(U,y+2.45,17.369,.191,4.961,.202,0x725038,.011);
   g.timber(U,y+1.466,13.912,.194,.214,7.109,0xb57c4a,.011);
   g.joinery([U,y+3.317,17.39],[U,y+4.797,15.678],.138,.144,C.dark);
   for(const h of [.514,.999,1.466]){
    g.bevel(U,y+h,17.474,.147,.061,.012,0x544a3e,M.wrought,.004);
    for(let side of [-1,1])g.ball(U+side*.046,y+h,17.481,.012,.012,.008,C.iron,M.iron,10,6);
   }
  }
  g.timber(x,y+.514,17.312,1.9,.173,.179,0x9e6c41,.009);
  g.timber(x,y+.999,17.312,1.9,.148,.157,0xbc8650,.009);
  g.box(x,y+3.15,10.697,1.945,.163,.924,C.dark,M.oak);
  g.box(x,y+3.749,10.734,1.814,.981,.881,0xc59e54,M.plaster);
 }
 stableDetails(g,y);
 w.person('groom',10.516,y,17.816,2.976,'tend',{lamp:true});
 w.torch(8.105,y+2.663,18.037,.945,false,10.271,2.669);
 w.lamps.at(-1).aim=[.51,-.25,-1];
 w.torch(13.833,y+2.714,17.791,.924,false,11.838,2.74);
 w.lamps.at(-1).aim=[-.889,-.32,-.451];
 for(let i=0;i<2;i++)sack(g,12.411+i*.67,y,18.712);
}
function store(w){
 const y=levels[0],g=w.g,r=random(5533);
 for(let j=0;j<3;j++) {
  let x=-12.071+j*4.912;
  for(let h of [0,1.397,2.777]) {
   let count=j===0?3:4;
   for(let i=0;i<count;i++){
    let u=x+(i-count*.5+.5)*1.047;
    if(j===0||i===0)cask(g,u,y+h,11.064,r(.937,1.119));
    else if(j===1)sack(g,u,y+h,11.118,r(.873,1.143));
    else crate(g,u,y+h,11.038,r(.762,.959),.047);
   }
   g.box(x,y+h+1.302,11.143,4.656,.162,1.793,C.oak,M.oak);
  }
  for(let s of [-1,1])g.box(x+s*2.171,y+2.255,11.819,.183,4.517,.235,C.dark,M.oak);
  stack(w,x+.716,y,13.673,r,r(.818,1.09));
 }
 for(let j=0;j<4;j++)cask(g,-8.813+j*.951,y,18.532,1.079);
 for(let j=0;j<3;j++)sack(g,-7.772+j*.97,y,17.568,1.078);
 stack(w,-2.016,y,17.618,r,1.147);
 for(let x of [-9.52,-4.34,.84])g.at(x,y,19.41,PI,()=>w.torch(0,2.372,.463,.813,true,5.426));
 w.torch(-7.323,y+3.365,11.904,.878,false,7.791,3.37);
 w.person('porter',-6.46,y,15.653,0,'route',{route:[[-9.08,y,15.997],[-5.92,y,15.531],[-1.369,y,15.601],[.641,y,14.592]],trips:5,carry:true});
}
function prison(w){
 const y=levels[0],g=w.g;
 for(let j=0;j<3;j++) {
  let x=3.235+j*4.203,z=15.851;
  for(let s of [-1,1]){
   g.box(x+s*2.033,y+2.697,12.906,.257,5.376,5.912,0x746f61,M.stone);
   g.box(x+s*2.038,y+2.662,z,.422,5.29,.484,0x827762,M.stone);
  }
  g.box(x,y+4.396,z,4.11,2.072,.54,0x7c6e5d,M.stone);
  for(let k=-5;k<=5;k++){
   const u=x+k*.352;
   g.cyl(u,y+1.733,z,barRadius,barRadius,3.476,0x75665b,M.wrought,j===0?34:13);
   for(const h of [.029,.264,.358,2.143,2.297,3.291]){
    g.cyl(u,y+h,z,.0366,.0364,.041,0x776456,M.wrought,10);
    g.cyl(u,y+h+.021,z,.0393,.0398,.0107,0x9c7552,M.wrought,10);
   }
  }
  for(let h of [.298,2.219,3.366])g.bevel(x,y+h,z+.031,4.078,.114,.142,C.iron,M.wrought,.012,.541);
  for(let s of [-1,1]){
   const X=x+s*.881;
   g.bevel(X,y+1.727,z+.025,.062,3.456,.092,0x665d56,M.wrought,.009,.478);
   for(let h of [.298,2.219,3.366]){
    g.cyl(X,y+h,z+.109,.049,.049,.218,0x785d46,M.wrought,12);
    g.cyl(X,y+h+.114,z+.109,.059,.056,.024,C.iron,M.wrought,14);
    g.cyl(X,y+h-.112,z+.109,.055,.059,.022,C.iron,M.wrought,14);
   }
  }
  // A boxed ward lock and a loose pull on the hinge stile. The first
  // two bars to its right are clear all the way down to the cross rail.
  g.at(x-.841,y+.997,z+.125,0,()=>{
   g.bevel(0,0,0,.339,.263,.109,0x67513d,M.wrought,.021,.336);
   g.bevel(0,0,.049,.287,.218,.033,0x957559,M.wrought,.011,.431);
   for(let a of [-1,1])for(let b of [-1,1])g.ball(.114*a,b*.082,.063,.016,.016,.011,0xa88a6c,M.wrought,9,5);
   g.torus(-.043,.013,.066,.029,.007,C.brass,M.gold,19,6);
   g.ball(-.043,.013,.056,.024,.023,.014,C.black,M.black,12,7);
   g.box(-.043,-.019,.067,.017,.047,.004,C.black,M.black);
   g.rod([.059,.048,.067],[.059,.048,.111],.019,0xa18869,M.wrought,13);
   g.torus(.059,-.013,.095,.058,.011,0xc5a881,M.wrought,29,8);
  });
  g.box(x,y+.136,11.471,2.843,.246,1.28,C.oak,M.plank);
  g.box(x,y+.332,11.521,2.736,.195,1.14,0x9f7d43,M.cloth);
  if(j===0)w.person('prisoner',x+.528,y,z-.498,0,'plead',{gate:z,bar:.176});
  else w.person('prisoner',x+.521,y,14.863,-.19,'watch');
  if(j!==1)w.person('prisoner',x-.469,y,12.124,.28,'sit');
  for(let s of [-1,1])g.torus(x+s*1.337,y+2.121,10.507,.194,.039,C.iron,M.iron,8,5);
  if(j===1)w.torch(x-.865,y+2.786,10.548,.813,true,6.897);
  else w.light([x,y+1.674,13.392],j===0?4.938:2.748,4.573,j===0?.986:.734);
 }
 gaol(g,y);
 // Raking light across the two iron bars held by the prisoner. Keep
 // a dim light behind him to separate his shoulders from the next cot.
 w.torch(5.287,y+2.108,16.597,.921,true,10.863);
 w.lamps.at(-1).aim=[-1,-.391,-.717];
 // The light on the opposite wall returns through the bars.
 w.light([3.072,y+1.885,17.204],4.856,4.106,.846,.122);
 w.torch(9.554,y+2.635,16.396,1.033,true,9.62);
 w.lamps.at(-1).aim=[-.24,-.3,-1];
 w.person('guard',2.35,y,18.549,-.56,'watch');
 w.person('guard',0,y,0,0,'route',{route:[[3.612,y,17.227],[12.074,y,17.512]],trips:4});
 stool(g,12.888,y,18.669,true,1,-2.599);
 cask(g,13.713,y,18.041);w.candle(13.713,y+1.054,18.041,1.137);
}
export function interiors(w) {
 w.section('vaults and stairs',()=>{gallery(w);stairs(w)});
 w.section('hall furnishings',()=>{council(w);banquet(w)});
 w.section('workshops',()=>{kitchens(w);smithy(w);stable(w)});
 w.section('undercroft',()=>{store(w);prison(w)});
 w.section('upper chambers',()=>upper(w));
 w.section('courtyard',()=>courtyard(w));
 w.section('escape passage',()=>passage(w));
 w.section('under the moat',()=>underpass(w));
}

import {cot as bed} from './linen.js';
function upper(w){
 let g=w.g,y=20.454;
 g.box(0,y-.102,-2.572,17.958,.203,7.858,0x957662,M.plank);
 g.box(-1.268,y+4.012,-2.628,.52,8.026,7.634,C.stone);
 let columns=[-7.649,-1.268,7.466];
 for(let x of columns)pier(g,x,y,1.132,7.993,.306);
 for(let i=0;i<2;i++){
  const x=columns[i],z=columns[i+1];
  vault(g,(x+z)/2,y,.646,z-x-.66,7.651,.65,.332,C.pale);
 }
 for(let i=0;i<2;i++){
  let u=-6.326+i*2.83;
  bed(g,u,y,-4.651,i?0x315261:C.wine);
  bed(g,u,y,-.298,i?C.wine:0x305469,-1);
  lancet(w,u,y+2.216,-6.566,1.233,3.946,i===1,true,.53);
  crate(g,u-.125,y,-3.139,.618);
  // At pillow height, reflected candlelight catches a closed eyelid.
  w.light([u+(i?-.358:.571),y+1.936,i?-4.816:.273],i?2.793:3.412,2.91,.92,.114);
  w.torch(u+1.176,y+3.171,-6.172,.811,true,7.731);
 }
 g.box(-4.271,y+5.341,-2.644,6.133,.302,7.502,C.dark,M.plank);
 for(let x of [-6.014,-4.137,-2.121]) {
  g.box(x,y+5.153,-2.649,.137,.26,7.548,C.oak,M.oak);
  cask(g,x,y+5.502,-1.093,.827);crate(g,x+.804,y+5.503,-1.227,.733);
 }
 table(g,-2.137,y,-2.832,1.172,1.156,.87);
 nightWatch(g,y);
 w.candle(-2.577,y+.875,-2.842,1.26,3.742);
 w.torch(-1.601,y+2.539,.354,.7,false,5.291,2.537);
 w.light([-5.401,y+2.117,-1.364],1.73,4.522,.71).aim=[0,-1,0];
 w.person('maid',-5.501,y,-2.057,.71,'carry',{bedside:[-6.269,21.488,.408]});
 w.person('villager',-3.473,y+.752,-4.653,0,'sleep');
 w.person('page',-6.323,y+.773,-.239,PI,'sleep');
 w.person('page',-3.566,y,-1.632,1.482,'sit');
 // Amber stained glass lights the choir, backed by a traceried rose.
 const x=3.123,z=-6.286;
 function rose(x,y,z,R){
  const n=36;
  for(let i=0;i<n;i++){
   const a=i*TAU/n,b=(i+1)*TAU/n;
   g.tri([x,y,z],[x+R*cos(a),y+R*sin(a),z],[x+R*cos(b),y+R*sin(b),z],0xffffff,M.stain,
    [[.5,.5],[.5+.5*cos(a),.5+.5*sin(a)],[.5+.5*cos(b),.5+.5*sin(b)]]);
  }
  g.torus(x,y,z,R+.078,.153,C.pale,M.stone,32,7);
  g.torus(x,y,z+.049,.5*R,.048,C.brass,M.gold,24,5);
  for(let j=0;j<12;j++){
   const a=j*TAU/12;
   g.rod([x+R*.43*cos(a),y+R*.43*sin(a),z+.046],[x+R*cos(a),y+R*sin(a),z+.046],.035,C.dark,M.oak,5);
  }
 }
 rose(x,y+5.633,z,1.641);
 for(let s of [-1,1]){
  let X=x+s*2.796;
  g.panel(X,y+2.047,z,1.556,4.346,0xffffff,M.choir,12,.589);
  g.arch(X,y+2.047,z+.043,1.547,4.336,.178,.311,C.pale,M.stone,12,.589);
  g.box(X,y+3.613,z+.036,.092,3.119,.178,C.shadow,M.stone);
  pier(g,x+s*1.902,y,z+.12,7.904,.213);
  g.cyl(X,y+1.106,z+.761,.11,.072,2.216,C.brass,M.gold,8);
  w.candle(X,y+2.213,z+.761,1.431,2.75);
 }
 for(let j=0;j<3;j++)g.box(x,y+.093+j*.17,-4.876-.19*j,7.133-j*.43,.18,3.294-j*.386,C.pale,M.stone);
 table(g,x,y+.54,-4.589,3.047,1.114,.936,C.pine);
 // The hem and embroidered frontal are continuous with the altar cloth.
 for(let d of [-1,1])for(let j=0;j<3;j++)w.candle(x+d*(.78+.287*j),y+1.521,-4.653,.81+j*.218,.759);
 g.box(x,y+2.529,-5.51,.176,2.731,.148,C.brass,M.gold);
 g.box(x,y+3.017,-5.503,1.493,.153,.151,C.gold,M.gold);
 for(let s of [-1,1])for(let i=0;i<3;i++){
  let X=x+s*2.321,Z=-2.706+i*1.293;
  g.box(X,y+.39,Z,2.77,.167,.579,C.oak,M.plank);
  g.box(X,y+.623,Z+.321,2.819,.623,.114,C.dark,M.oak);
  for(let d of [-1,1])g.box(X+d*1.26,y+.561,Z,.136,1.133,.699,C.oak,M.plank);
  if(i!==1||s>0)w.person(i%2?'villager':'monk',X+s*.48,y,Z-.067,PI,'pray');
 }
 carpet(g,x,y+.047,-1.087,1.546,4.364);
 chapelDetails(g,x,y);
 w.person('monk',x-.496,y+.537,-3.616,.441,'bless');
 w.person('villager',x+.398,y,-.436,-2.917,'kneel');
 chandelier(w,x,28.168,-1.245,2.242,1.261,9);
 for(let s of [-1,1]){
  w.torch(x+3.839*s,y+2.863,.429,.953,true,7.319);
  w.light([x+2.278*s,y+4.27,-5.028],3.225,4.214,1);
 }
}
function passage(w){
 let g=w.g,r=random(3281);
 let y=-5.906;
 // Subterranean passage continues behind the cut, deep enough to cross underneath the moat.
 for(let s of [-1,1])g.box(s*14.49,-4.357,37.796,25.88,6.81,1.038,0x615547,M.rock);
 g.box(0,-1.756,37.796,3.171,1.608,1.038,0x615547,M.rock);
 g.box(0,y-.692,40.45,52.703,1.36,4.276,0x695744,M.rock);
 g.box(0,y-.017,40.197,50.318,.073,3.663,0x866645,M.dirt);
 g.box(0,-1.728,39.581,53.674,.776,5.09,0x615047,M.rock);
 for(let x=-25;x<=25;x+=5){
  let z=41.27;
  if(x!==0)g.box(x,y+2.201,z,.347,4.567,.467,C.dark,M.oak);
  if(x!==0)g.box(x,y+2.201,38.562,.347,4.563,.467,C.dark,M.oak);
  g.box(x,y+3.919,39.945,.488,.333,3.723,C.oak,M.oak);
  if(x<25){
   for(let s of [-1,1]){
    let X=x+2.5+s*2.44;
    if(Math.abs(X)<.162)continue;
    g.beam([X,y+2.663,z],[X-1.133*s,y+3.664,z],.182,.192,C.oak,M.oak);
    g.beam([X,y+2.662,38.655],[X-1.133*s,y+3.665,38.651],.162,.193,C.oak,M.oak);
   }
   for(let j=0;j<6;j++)g.box(x+2.491,y+3.759,38.822+j*.514,5.013,.209,.481,C.dark,M.oak);
  }
  if(x%10===0)w.torch(x===0?-1.744:x+.163,y+2.379,x===0?39.382:38.952,1.04,true,9.393);
  if(x===0)w.torch(1.747,y+2.379,39.382,.935,true,8.437);
  if(x<25&&x!==0&&x!==15){
   if(x%10!==0)stack(w,x+1.22,y,38.781,r,.83);
   else cask(g,x+1.21,y+.041,38.971,.887);
  }
 }
 for(let i=0;i<140;i++){
  let x=r(-25.362,25.362),sz=r(.21,.863);
  boulder(g,r,x,-1.694,41.923,sz,sz*r(.561,1.212),sz*.62,r.pick([0x725340,0x59432f,0x49362e]),5);
  boulder(g,r,x,-6.551,42.017,sz,sz*r(.823,1.176),sz*.81,r.pick([0x605246,0x55463d,0x765845]),5);
 }
 for(let s of [-1,1])for(let j=0;j<13;j++){
  let X=s*(24.998+r(-.412,2.012));
  boulder(g,r,X,y+r(-.81,3.49),41.206,r(.716,1.98),r(.78,1.93),r(.78,1.76),0x65544b);
 }
 for(let i=0;i<179;i++){
  let size=r(.047,.289);
  boulder(g,r,r(-24,24),y-.064,r(40.966,41.969),size,size*r(.574,.964),size*.87,0x644934,5);
 }
 for(let s of [-1,1])g.box(s*1.823,y+1.695,38.465,.587,3.523,.367,0x6d6251,M.stone);
 g.arch(0,y+.02,38.704,3.013,3.267,.316,.516,0x8a765d,M.stone,11);
 g.box(0,y+3.605,38.245,4.14,.706,.553,0x6d6251,M.stone);
 for(let side of [-1,1]){
  g.box(side*2.172,y+1.903,41.19,.21,3.804,.229,C.oak,M.oak);
  g.beam([side*2.162,y+2.907,41.19],[side*1.316,y+3.721,41.19],.149,.148,C.pine,M.oak);
 }
 g.box(0,y+3.824,41.19,4.68,.218,.297,C.oak,M.oak);
 g.box(0,y-.012,38.709,3.174,.054,.628,C.shadow);
 // Stone steps lead up to a concealed opening in the field.
 for(let i=0;i<21;i++){
  let h=.179*i;
  g.box(17.227+i*.363,y+h*.5,39.772,.371,h+.085,1.914,0x847566,M.stone);
 }
 for(let i=0;i<3;i++){
  let X=-15.182+i*2.727;
  w.person(i===1?'villager':'page',X,y,40.178,1.58,'route',{route:[[X,y,40.585],[i*2.681-1.671,y,40.448],[10.67+i*2.781,y,40.362]],trips:2,offset:.265,carry:i!==1});
 }
 w.person('guard',-2.294,y,39.562,.12,'watch');
 w.person('villager',8.71,y,39.681,-1.003,'kneel');
 let exitSteps=[];
 for(let i=-3;i<=10;i++){
  let x=17.227+i*(i<0?hypot(.363,.179):.363);
  exitSteps.push([x,y+.044+max(0,i)*.179,39.773]);
 }
 w.person('porter',0,y,0,0,'route',{route:exitSteps,trips:5,stairs:true,treads:true});
 w.torch(19.463,y+2.734,40.968,.828,false,9.3,2.741);
}
function courtyard(w){
 const g=w.g,y=7.409;
 g.at(-12.351,y,6.56,0,()=>{
  for(let j=0;j<14;j++)g.at(0,0,0,TAU*j/14,()=>g.box(0,.541,1.206,.552,1.081,.393,C.pale,M.stone));
  g.cyl(0,.763,0,1.087,1.087,.016,0x2c4c5c,M.iron,16);
  for(let s of [-1,1])g.box(s*1.192,1.627,0,.193,3.243,.187,C.oak,M.oak);
  g.box(0,3.017,0,2.849,.257,.289,C.dark,M.oak);
  g.rod([0,3.12,0],[0,1.227,0],.023,C.pine,M.oak);
  pot(g,0,1.001,0,.87);
 });
 wagon(w,16.774,y,3.698,-.21,.814);
 for(let [x,z] of [[8.02,2.196],[-7.344,3.472],[18.636,7.363],[-17.636,4.613],[19.978,6.88],[-22.983,-5.669],[10.46,-17.369],[-6.488,-17.369]])stack(w,x,y,z);
 for(let [x,z] of [[-14.56,8.4],[15.318,7.629],[5.66,2.783],[-4.743,3.18],[-10.858,-16.513],[19.21,7.132]])brazier(w,x,y,z,.939);
 const r=random(432);
 for(let i=0;i<9;i++){
  let z=4.281+i*.513;
  w.person(i===3?'runner':i%3?'villager':'porter',0,y,0,0,'route',{
   route:[[14.26-i*.091,y,z],[6.673,y,z],[2.83-i*.573,y,z],[1.981-i*.573,y,3.476]],
   trips:i===3?7:4,offset:i/9,carry:i%3===0
  });
 }
 for(let i=0;i<3;i++)w.person(i%2?'guard':'villager',0,y,0,0,'route',{route:[[-15.491+.557*i,y,4.119],[-15.389+.536*i,y,-3.714],[-15.284+.549*i,y,-8.952],[-15.286+.554*i,y,-13.481]],trips:i===0?6:3,offset:i*.2});
 for(let s of [-1,1]){
  w.person('guard',s*2.06,y+.276,2.452,s*-.328,'watch');
  w.person('runner',0,y,0,0,'route',{route:[[s*12.113,y,-15.476],[s*7.22,y,-15.386],[s*3.427,y,-14.447]],trips:8});
 }
}
