// Small-scale objects tell the story of the rooms. Nothing here uses an image:
// the coins, reeds, hammered shoes, letters and charcoal are indexed geometry.
import {C,M} from './mesh.js';
import {PI,TAU,cos,sin,random,tint,lerp3} from './math.js';
import {boulder} from './terrain.js';
import {stool} from './props.js';
function pin(g,x,y,z){
 g.rod([x,y,z],[x,y+.025,z+.092],.017,C.iron,M.iron,6);
 g.ball(x,y+.025,z+.092,.024,.023,.023,C.brass,M.gold,6,4);
}
function shoe(g,x,y,z,s=1,flat=false){
 g.tilt(x,y,z,flat?-PI/2:0,PI,()=>{
  const n=14,point=i=>[.129*sin((i/n-.5)*4.42),.151*cos((i/n-.5)*4.42),0];
  for(let j=0;j<n;j++){
   let A=point(j),B=point(j+1);
   g.beam(A,B,.041,.022,0x716b61,M.iron);
   if(j%3===1)g.rod([A[0],A[1],-.017],[A[0],A[1],.017],.009,C.dark,M.black,5);
  }
 },s);
}
function loop(g,x,y,z,r,col=C.dark,scale=1){
 g.at(x,y,z,0,()=>{
  for(let i=0;i<3;i++){
   let last;
   for(let j=0;j<=18;j++){
    const f=TAU*j/18;
    let p=[r*sin(f)*(1-.193*cos(f))+.013*i,1.497*r*cos(f)+.015*i,r*.148*cos(f+1.32*i)];
    if(last)g.rod(last,p,.016,col,M.oak,4);
    last=p;
   }
  }
  g.box(0,r*1.47,.017,.143,.071,.105,C.oak,M.oak);
 },scale);
}
function quill(g,x,y,z){
 g.cyl(x,y+.041,z,.061,.056,.082,0x30353a,M.iron,8);
 g.cyl(x,y+.089,z,.046,.041,.037,C.brass,M.gold,10);
 g.cyl(x,y+.109,z,.031,.033,.006,C.black,M.black,8);
 const tip=[x+.198,y+.48,z-.055],base=[x,y+.088,z];
 g.rod(base,tip,.006,C.pine,M.oak,5,.002);
 for(let i=0;i<13;i++){
  let t=i/13,p=lerp3(base,tip,.33+.639*t);
  for(let side of [-1,1]){
   let d=.047*side*sin(PI*(.11+.83*t));
   let a=lerp3(p,tip,.124);
   g.tri(p,[p[0]+d+.027,p[1]+.062-d*.37,p[2]-.01],a,tint(0xf2deba,1-.091*(i%2)),M.cloth);
  }
 }
}
// The table tells the same story as the world around it. The two colours and
// the watchtower echo the rival standards and the four corners of the keep.
export function campaign(g,x,y,z) {
 g.at(x,y+.002,z,0,()=>{
  const light=0xe3c88d,stone=0xc69754;
  g.box(-.021,.012,.012,.419,.022,.224,stone,M.oak);
  g.box(-.021,.059,.012,.352,.083,.168,light,M.oak);
  for(let j of [-1,1]){
   for(let i=-3;i<=3;i++)g.box(i*.047-.021,.112,j*.071+.012,.027,.025,.022,light,M.oak);
   g.box(-.021,.058,.097*j+.012,.046,.059,.011,C.dark,M.oak);
   for(let s of [-1,1]){
    let u=.166*s-.021,v=.074*j+.012;
    g.cyl(u,.081,v,.037,.033,.136,light,M.oak,10);
    g.cyl(u,.139,v,.039,.039,.023,stone,M.gold,10);
    g.cyl(u,.185,v,.043,.003,.074,C.wine,M.cloth,9);
    g.ball(u,.223,v,.008,.01,.008,C.gold,M.gold,5,3);
   }
  }
  g.box(-.037,.139,0,.118,.123,.114,0xffdeab,M.oak);
  for(let s of [-1,1])g.box(-.037+s*.034,.166,.059,.012,.03,.006,C.dark,M.plain);
  g.cyl(-.037,.233,0,.111,0,.091,C.red,M.cloth,4);
  function pennant(u,v,l,col,s){
   g.cyl(u,l*.5,v,.006,.004,l,C.gold,M.gold,7);
   g.ball(u,l,v,.012,.012,.012,C.gold,M.gold,6,4);
   g.tri([u,l-.013,v],[u+s*.133,l-.035,v+.012],[u,l-.071,v],col,M.cloth);
   g.tri([u,l-.022,v+.002],[u+s*.051,l-.036,v+.007],[u,l-.068,v+.002],C.gold,M.gold);
  }
  pennant(-.037,0,.37,C.red,-1);
  const units=[
   [-.69,-.211],[-.517,-.097],[-.388,.151],[-.321,.312],[.211,-.273],[.419,-.228],[.57,-.167],
   [-1.237,.284],[-1.019,.266],[-1.088,.461],[-.869,.408],[.389,.434],[.596,.511],[.768,.356],[.952,.224],[1.07,.07],[1.156,-.101]
  ];
  for(let i=0;i<units.length;i++){
   const [a,b]=units[i],red=i<7,col=red?C.red:C.blue;
   g.cyl(a,.014,b,.065,.058,.028,C.brass,M.gold,12);
   g.cyl(a,.034,b,.058,.047,.023,col,M.plain,12);
   g.cyl(a,.077,b,.042,.023,.066,col,M.plain,12);
   g.cyl(a,.105,b,.031,.037,.014,C.gold,M.gold,12);
   if(i===7||i===15){
    g.cyl(a,.127,b,.028,.021,.032,col,M.oak,10);
    pennant(a,b,.297,col,i===7?1:-1);
   }else{
    g.ball(a,.137,b,.031,.033,.031,col,M.plain,10,6);
    g.cyl(a,.162,b,.019,.011,.009,C.gold,M.gold,8);
   }
  }
 });
}
export function chapelDetails(g,x,y) {
 const r=random(7206);
 // Incised bronze, jewelled bosses and the hand-stitched frontal.
 g.at(x,y+3.017,-5.397,0,()=>{
  g.box(0,-.491,0,.056,2.716,.036,0xffd485,M.gold);
  g.box(0,0,0,1.49,.046,.036,0xffd485,M.gold);
  g.torus(0,0,0,.316,.043,C.gold,M.gold,24,7);
  for(let j=0;j<16;j++){
   let a=j*TAU/16;
   g.ball(.316*sin(a),.316*cos(a),.033,.014,.014,.013,C.linen,M.plaster,6,4);
  }
  for(let [u,v] of [[0,.833],[.721,0],[-.721,0],[0,0]]){
   g.ball(u,v,.039,.112,.116,.053,C.gold,M.gold,10,7);
   g.ball(u,v,.083,.063,.067,.03,v||u?0x94181a:0x265f66,M.gold,9,5);
  }
 });
 for(let i=0;i<21;i++) {
  let u=x+(i-10)*.052;
  g.rod([u,y+.62,-4.018],[u+.005,y+.534+r(-.022,.037),-4.043],.009,C.gold,M.gold,5,.016);
 }
 for(let s of [-1,1]){
  g.box(x+s*.489,y+1.053,-3.989,.032,.871,.022,C.brass,M.gold);
  g.box(x+s*.444,y+1.053,-3.989,.012,.871,.022,C.gold,M.gold);
 }
 for(let j=0;j<8;j++){
  let a=j*TAU/8;
  if(j%2)g.rod([x+.113*sin(a),y+1.166+.113*cos(a),-3.977],[x+.241*sin(a),y+1.166+.241*cos(a),-3.977],.026,C.gold,M.gold,6,.003);
 }
 // The pages curl out from a stitched spine with a red ribbon between them.
 g.at(x+.079,y+1.527,-4.36,-.095,()=>{
  g.tilt(0,0,0,.077,0,()=>{
   for(let s of [-1,1]){
    g.tilt(0,.04,0,0,s*.14,()=>{
     g.box(s*.172,0,0,.357,.031,.492,0x722719,M.oak);
     g.box(s*.172,.048,0,.333,.066,.462,C.linen,M.plaster);
     for(let j=0;j<5;j++)g.box(s*.172,.022+.012*j,.232,.333,.003,.006,0xa38952,M.plaster);
     g.box(s*.171,.086,0,.336,.012,.467,0xe6cd99,M.plaster);
     for(let j=0;j<14;j++){
      let a=j<3?.114:.042,b=r(.258,.31);
      g.box(s*(a+b)*.5,.094,-.175+j*.027,b-a,.003,j%5?.008:.011,j%5?0x553921:C.red,M.plain);
     }
     g.box(s*.073,.095,-.152,.048,.004,.073,C.red,M.plain);
     g.box(s*.072,.098,-.144,.023,.004,.046,C.gold,M.gold);
     g.box(s*.319,.094,0,.004,.003,.411,C.brass,M.gold);
    });
   }
   g.box(.004,.139,.104,.024,.008,.363,C.red,M.cloth);
   g.beam([.004,.14,.282],[.021,-.024,.309],.021,.008,C.red,M.cloth);
  });
 });
 g.at(x-.528,y+1.527,-4.388,0,()=>{
  g.cyl(0,.027,0,.121,.075,.05,C.brass,M.gold,13);
  g.cyl(0,.143,0,.023,.028,.211,C.gold,M.gold,9);
  g.ball(0,.135,0,.051,.042,.051,C.brass,M.gold,9,5);
  g.cyl(0,.286,0,.031,.121,.131,C.gold,M.gold,16);
  g.cyl(0,.354,0,.119,.119,.011,C.wine,M.plain,16);
 });
 for(let s of [-1,1])for(let j=0;j<3;j++){
  let u=x+s*2.321,v=-2.706+j*1.293;
  g.box(u,y+.927,v+.321,2.855,.067,.142,0x934a20,M.oak);
  for(let a of [-1,1]) {
   g.box(u+a*1.26,y+1.113,v,.165,.089,.745,C.pine,M.oak);
   g.ball(u+a*1.26,y+1.202,v+.211,.064,.083,.067,C.brass,M.gold,9,5);
  }
  for(let i=-4;i<=4;i++){
   g.box(u+i*.236,y+.629,v+.383,.036,.576,.033,C.oak,M.oak);
   g.ball(u+i*.236,y+.774,v+.409,.021,.023,.014,C.brass,M.gold,6,4);
  }
 }
}
export function royalDetails(g,y) {
 const r=random(18973),b=y+.997;
 // Counters, an unsealed message and dark oak leaves carved in the edge.
 for(let s of [-1,1])for(let t of [-1,1]){
  let x=-4.36+2.134*s,z=15.997+t*.931;
  g.cyl(x,b+.022,z,.137,.162,.036,C.brass,M.gold,14);
  g.cyl(x,b+.052,z,.116,.103,.027,C.dark,M.iron,12);
  g.cyl(x,b+.071,z,.089,.09,.018,C.gold,M.gold,12);
 }
 for(let i=0;i<=21;i++){
  let x=-6.673+i*.222;
  g.box(x,b-.082,17.294,.156,.067,.014,0x743812,M.oak);
  if(i%3===0)g.ball(x,b-.082,17.314,.028,.03,.009,C.brass,M.gold,8,4);
 }
 for(let h of [-.137,-.026])g.box(-4.36,b+h,17.291,5.1,.017,.016,0xdaa648,M.gold);
 for(let i=0;i<21;i++){
  let x=-6.398+r(-.182,.126),z=15.502+r(-.202,.251);
  g.cyl(x,b+.006+r(.001,.018),z,.043,.043,.011,i%3?C.brass:C.steel,i%3?M.gold:M.iron,8);
 }
 g.at(-2.295,b+.003,16.61,-.232,()=>{
  g.box(0,.003,0,.347,.009,.358,0xe7cda0,M.plaster);
  g.cyl(.064,.017,.103,.036,.034,.015,C.red,M.plain,8);
  for(let i=0;i<8;i++)g.box(-.024,.011,i*.022-.128,r(.094,.246),.003,.005,C.iron,M.plain);
 });
 quill(g,-2.024,b,16.409);
 // Tufted velvet, newel caps and gilded braid.
 for(let i=0;i<5;i++)for(let j=0;j<7;j++){
  const x=-4.27+(i-2)*.232,u=y+1.267+j*.244;
  g.ball(x,u,11.094,.153,.161,.058,(i+j)%2?0x951928:0x8d1d28,M.cloth,8,5);
  if(i<4&&j<6)g.ball(x+.116,u+.121,11.132,.021,.021,.012,C.gold,M.gold,7,4);
 }
 for(let s of [-1,1]){
  for(let h of [.49,1.016,1.22,3.166,3.392])g.cyl(-4.27+s*.851,y+h,10.965,.145,.149,.083,h<1?C.dark:C.gold,M.gold,11);
  g.box(-4.27+s*.612,y+2.018,11.128,.06,2.058,.048,C.gold,M.gold);
 }
}
export function hotShop(g,y){
 const r=random(9906);
 // Banked coals are partly lit and partly grey. Spots of scale collect
 // around the anvil, with a clear path left for the apprentice.
 for(let i=0;i<117;i++){
  const s=r(.043,.127),x=r(3.004,5.516),z=r(11.081,12.065);
  boulder(g,r,x,y+1.008,z,s,s*r(.492,1.18),s,r.pick([0x2e231d,0x70604c,0xa34522,0x3a2721]),5);
 }
 for(let i=0;i<224;i++){
  const a=r(0,TAU),d=r(.402,1.976),x=4.18+d*sin(a),z=16.574+d*cos(a);
  if(i%3){
   const l=r(.012,.059);
   g.tri([x,y+.018,z],[x+l,y+.018,z+l*.7],[x+.34*l,y+.019,z+1.12*l],r.pick([0x261b13,0x37251c,0x8c7761]),M.rock);
  }else{
   let x=r(2.873,5.411),z=r(12.106,12.673),s=r(.018,.068);
   boulder(g,r,x,y+.023,z,s,s*.75,s*.77,r.pick([0x2b241d,0x192022,0x474237]),4);
  }
 }
 g.at(7.168,y,11.763,-PI/2,()=>{
  for(let h of [1.659,2.314]){
   g.box(0,h,0,2.723,.201,.123,C.dark,M.oak);
   for(let i=0;i<5;i++){
    const x=i*.539-1.081;
    pin(g,x,h,.074);
    if(h>2&&i===4)loop(g,x,h-.196,.163,.152,C.oak);
    else shoe(g,x,h-.093,.136,r(.932,1.394));
   }
  }
 });
 g.at(2.17,y,14.165,.08,()=>{
  g.box(0,.206,0,1.013,.414,.922,0x5e301c,M.plank);
  for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
   const x=(i+.5*j-2)*.187,h=.486+j*.163;
   g.rod([x,h,-.397],[x,h,.472],.102,C.dark,M.oak,8);
   g.rod([x,h,.47],[x,h,.495],.085,C.pine,M.oak,7);
  }
  shoe(g,-.14,.04,.769,.946,true);
 });
 // Pegged staves and a spill by the cooling tub.
 for(let j=0;j<7;j++){
  let a=j*TAU/7;
  g.cyl(4.18+.421*sin(a),y+.216,16.574+.421*cos(a),.028,.031,.424,C.iron,M.iron,6);
 }
 for(let s of [-1,1])for(let d of [-1,1]){
  g.cyl(4.18+.308*s,y+.769,16.574+.192*d,.035,.032,.028,C.brass,M.gold,7);
 }
 g.ball(6.186,y+.006,18.118,.417,.007,.312,0x5a5652,M.iron,10,4);
 stool(g,2.129,y,18.431,false,.794,.253);
}
export function stableDetails(g,y){
 const r=random(87531);
 for(let i=0;i<3;i++){
  const x=8.917+i*1.994;
  for(let s of [-1,1]){
   g.box(x+s*.477,y+3.746,11.186,.047,1.019,.072,0x735539,M.oak);
   g.box(x+s*.477,y+4.256,10.731,.047,.033,.958,C.dark,M.oak);
   g.box(x+s*.819,y+1.002,17.418,.219,.224,.043,C.iron,M.iron);
   for(let h of [.482,1.002])g.ball(x+s*.854,y+h,17.444,.034,.034,.018,C.brass,M.gold,6,4);
  }
  for(let j=0;j<143;j++){
   const px=r(-.891,.891),u=r(3.25,4.207),k=r(.042,.272);
   const a=[x+px,y+u,11.18];
   g.tri(a,[x+px-.058,y+u+.01,11.195],[x+px+r(-.144,.172),y+u-k,11.23+r(0,.112)],r.pick([0x997139,0xf3c672,0xb87623,0x936524]),M.leaf);
  }
  g.box(x,y+.729,16.682,1.216,.444,.427,0x734729,M.plank);
  g.box(x,y+.978,16.682,1.282,.076,.486,C.dark,M.oak);
  g.box(x,y+1.017,16.682,1.181,.013,.39,0x977739,M.dirt);
  for(let j=0;j<79;j++){
   const a=r(0,TAU),px=x+r(-.554,.554),pz=r(16.49,16.886);
   g.tri([px,y+1.021,pz],[px+.016,y+1.022,pz-.035],[px+.088*cos(a),y+r(1.056,1.164),pz+.079*sin(a)],0xc89841,M.leaf);
  }
  if(i===1||i===2){
   pin(g,x+.98,y+1.74,17.467);
   loop(g,x+.98,y+1.453,17.576,.239,i===1?C.pine:C.dark);
  }
 }
 // Loose straw caught on the aisle floor.
 for(let j=0;j<141;j++){
  const x=r(8,13.777),z=r(16.74,18.876);
  g.rod([x,y+.017,z],[x+r(-.246,.246),y+.019,z+r(-.211,.211)],.005,tint(0xcca869,r(.624,1.109)),M.leaf,3);
 }
}
// A tucked-in edge around the mattress and softer folds around the feet.
// The upper seam follows the shoulders. Its facing folds back on itself,
// leaving the head resting on the pillow.
export function coverPoint(i,j){
 const u=i/36-.5,v=j/44;
 const peak=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
 const hem=.011*sin(39*u+2.1*v)+.0075*sin(49*v+47*u);
 const shoulders=.066*peak(v,.09,.19)*peak(u,0,.281);
 const knees=.045*peak(v,.606,.138)*peak(u,0,.23);
 const feet=.147*peak(v,.887,.124)*(peak(u,.082,.092)+peak(u,-.082,.087));
 const middle=.292*peak(u,0,.317)*(1-.278*v);
 const end=.114*v**27;
 const x=u*1.54,z=-.523+1.615*v+.022*sin(15*u+2*v)+.085*peak(u,0,.131)*(1-v)**9;
 return [x,.831+middle+shoulders+knees+feet+hem-.223*(2*u)**10-end,z];
}
export function nightWatch(g,y){
 for(let [x,z,a,col] of [[-6.326,-.298,PI,0x476987],[-3.496,-4.651,0,0x404e69]]){
  g.at(x,y,z,a,()=>{
   const point=coverPoint;
   for(let i=0;i<36;i++)for(let j=0;j<44;j++){
    let edge=j===1||j===3||j===40||j===42||i===2||i===33;
    g.quad(point(i,j+1),point(i+1,j+1),point(i+1,j),point(i,j),edge?0xc49254:col,M.quilt);
   }
   for(let i=0;i<36;i++){
    for(let j=0;j<2;j++){
     const a=point(i,0),b=point(i+1,0);
     const fold=(p,k)=>[p[0],p[1]-.043*k-.055*k*k,p[2]+.024*k*k];
     g.quad(fold(a,j),fold(b,j),fold(b,j+1),fold(a,j+1),j?col:0xead5a3,M.quilt);
    }
   }
   for(let i=0;i<=17;i++){
    const x=(i-8.5)*.077;
    const edge=point((x/1.54+.5)*36,44);
    g.rod(edge,[edge[0]+.023,edge[1]-.143,edge[2]+.059],.012,0xbb996c,M.cloth,4);
   }
  });
 }
 const r=random(4223);
 g.box(-2.146,y+.885,-2.835,.653,.043,.713,0xc8b697,M.cloth);
 g.cyl(-2.136,y+.975,-2.602,.142,.217,.16,0xb68352,M.plaster,14);
 g.cyl(-2.136,y+1.054,-2.602,.191,.201,.012,0x567075,M.iron,14);
 for(let i=0;i<4;i++){
  let x=-2.438+.156*i;
  g.cyl(x,y+.981,-3.165,.051,.064,.149,i%2?0x384935:0x794128,M.plaster,8);
  g.cyl(x,y+1.074,-3.165,.031,.031,.041,C.pine,M.oak,8);
 }
 // Sealed correspondence kept at the foot of the nearest cot.
 for(let k=0;k<3;k++)g.at(-5.966,y+.553,-3.163,r(-.147,.237),()=>{
  g.box(0,.027*k,0,.381,.023,.239,0xbba171,M.plaster);
  g.cyl(.118,.023+.027*k,0,.031,.033,.02,C.wine,M.plain,7);
 });
 // Boots and folded linens on the vacant beds.
 for(let i=0;i<2;i++){
  g.at(-5.417+.251*i,y,-.62,.158+i*.39,()=>{
   g.cyl(0,.214,0,.089,.097,.354,C.dark,M.oak,9);
   g.ball(0,.078,.064,.092,.086,.174,C.dark,M.oak,10,6);
   g.cyl(0,.386,0,.103,.109,.069,C.oak,M.oak,10);
   g.cyl(0,.421,0,.086,.087,.006,C.black,M.black,8);
  });
  g.box(-3.463,y+.823+.103*i,-.319,1.121,.097,.485,i?0xdebb8e:0xc4865e,M.cloth);
 }
}
export function gaol(g,y){
 const r=random(37293);
 for(let j=0;j<3;j++){
  let x=3.235+j*4.203;
  for(let s of [-1,1]){
   for(let k=0;k<(j===2?13:8);k++){
    g.at(x+s*1.329,y+1.996-.112*k,10.547+.042*sin(k*.25),k%2?PI/2:0,()=>g.torus(0,0,0,.069,.014,0x625140,M.iron,9,4));
   }
   for(let h of [.297,2.224,3.353])for(let i=0;i<5;i++){
    g.ball(x+s*.354*(i+1),y+h,15.963,.029,.029,.017,0x8c7459,M.iron,6,3);
   }
  }
  for(let i=0;i<118;i++){
   let X=x+r(-1.746,1.793),z=i%3?r(11.161,13.824):r(14.962,15.74);
   g.rod([X,y+.017,z],[X+r(-.271,.271),y+.019,z+r(-.197,.219)],.007,tint(0xb49c64,r(.41,.983)),M.leaf,3);
  }
  // Short groups of tally marks cut into the stone.
  g.at(x-1.881,y+1.029,13.715,PI/2,()=>{
   for(let k=0;k<=j+1;k++){
    for(let i=0;i<4;i++)g.rod([i*.054,.193*k,0],[i*.054+.014,.193*k+.135,0],.006,0xd6b587,M.stone,4);
    g.rod([-.03,.193*k,0],[.22,.193*k+.145,0],.007,0xd6b587,M.stone,4);
   }
  });
  let X=x-.923,z=14.733;
  g.cyl(X,y+.083,z,.111,.185,.162,0x735543,M.oak,10);
  g.cyl(X,y+.163,z,.153,.166,.015,0x342e22,M.iron,10);
  g.ball(x+.812,y+.357,11.417,.51,.172,.329,0x837357,M.cloth,8,5);
 }
}
