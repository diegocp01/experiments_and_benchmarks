import {goblet,orchard,longLoaf,broth} from './setting.js';
import {wares,place} from './wares.js';
import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,random,min,max,mix,tint,unit,blend,smooth,hash} from './math.js';

export function cask(g,x,y,z,s=1,col=0x985d35){
 const spin=hash(Math.round(x*817),Math.floor(y*4+z*61),11)*TAU;
 place(g,wares.barrel,x,y,z,s*1.249,spin,blend(0xfff4d6,col,.183));
}
export function crate(g,x,y,z,s=1,a=0,col=C.pine){
 g.at(x,y,z,a,()=>{
  g.box(0,.411,0,1.047,.822,.875,col,M.plank);
  for(let side of [-1,1]){
   for(let h of [.08,.751])g.box(0,h,.454*side,1.092,.114,.072,C.oak,M.oak);
   for(let u of [-.501,.501])g.box(u,.411,.416*side,.086,.852,.146,C.oak,M.oak);
   g.beam([-.46,.133,.48*side],[.46,.685,.48*side],.077,.094,C.oak,M.oak);
  }
 },s);
}
export function sack(g,x,y,z,s=1){
 g.at(x,y,z,.36,()=>{
  g.ball(0,.339,0,.362,.47,.341,0xc4a574,M.cloth,7,6);
  g.cyl(.032,.776,0,.067,.149,.141,0xb49562,M.cloth,7);
  g.cyl(0,.757,0,.109,.106,.041,C.dark,M.oak,7);
 },s);
}
export function stool(g,x,y,z,high=false,scale=1,a=0){
 g.at(x,y,z,a,()=>{
  g.box(0,.443,0,.492,.101,.498,C.oak,M.oak);
  for(let s of [-1,1])for(let t of [-1,1]) {
   let h=high&&t===-1?1.16:.419;
   g.box(s*.184,h*.5,t*.185,.068,h,.068,C.dark,M.oak);
  }
  if(high){
   g.box(0,1.05,-.192,.481,.137,.078,C.oak,M.oak);
   g.box(0,.818,-.19,.442,.078,.062,C.oak,M.oak);
  }
 },scale);
}
export function table(g,x,y,z,w,d,h=.878,col=C.oak){
 const count=Math.max(3,Math.round(d/.268));
 for(let i=0;i<count;i++){
  const v=z+d*((i+.5)/count-.5),length=w+.018*hash(i,count,84);
  g.timber(x,y+h-.058,v,length,.116,d/count-.0016,tint(col,.958+.132*hash(i,45)),.0079);
  for(let sign of [-1,1]){
   const u=x+sign*(w*.5-.163);
   g.cyl(u,y+h-.003,v,.008,.007,.007,0x50351d,M.wrought,7);
  }
 }
 for(let sx of [-1,1]){
  const X=x+sx*(w*.5-.169);
  for(let sz of [-1,1]){
   const Z=z+sz*(d*.5-.188);
   g.timber(X,y+.5*(h-.125),Z,.146,h-.125,.148,C.dark,.01);
   g.timber(X,y+.081,Z,.185,.159,.183,col,.018);
   g.timber(X,y+h-.196,Z,.22,.168,.217,col,.013);
   g.timber(X,y+.172,Z,.166,.023,.167,C.dark,.005);
   g.bevel(X,y+.255,Z,.154,.067,.157,0x66523c,M.wrought,.007);
  }
  g.timber(X,y+.241,z,.16,.126,d-.211,C.dark,.011);
  if(w>2)g.joinery([X,y+.333,z],[X-sx*.468,y+h-.159,z],.12,.134,C.oak);
 }
 g.timber(x,y+.249,z,w-.21,.135,.136,col);
 for(let s of [-1,1])g.timber(x,y+h-.194,z+s*(d*.5-.153),w-.216,.157,.09,C.dark);
}
export function carpet(g,x,y,z,width,depth){
 g.quad([x-width/2,y,z+depth/2],[x+width/2,y,z+depth/2],[x+width/2,y,z-depth/2],[x-width/2,y,z-depth/2],0xffffff,M.carpet,[[0,0],[1,0],[1,1],[0,1]]);
}
export function cup(g,x,y,z,s=1,col=C.brass){
 goblet(g,x,y,z,s,col);
}
export function jug(g,x,y,z,s=1,col=0xa1502f){
 const spin=hash(Math.floor(x*17.3),Math.floor(z*19),264);
 if(spin>.711)place(g,wares.pitcher,x,y,z,1.22*s,spin*TAU,0xffede1);
 else place(g,wares.jug,x,y,z,1.79*s,spin*TAU,blend(0xb1a177,col,.561));
}
export function plate(g,x,y,z,s=1,col=0xb98757){
 place(g,wares.trencher,x,y,z,1.393*s,hash(Math.round(x*31),Math.round(z*43))*TAU,blend(0xffebdb,col,.21));
}
export function produce(g,x,y,z,n=7,s=1,r=random(21)){
 orchard(g,x,y,z,n,s,r);
}
export function loaf(g,x,y,z,s=1){
 longLoaf(g,x,y,z,s);
}
export function pot(g,x,y,z,s=1){
 g.at(x,y,z,hash(39,Math.floor(x*21))*.611,()=>{
  place(g,wares.pan,0,0,0,2.18,.067,0xe3d7bb);
  broth(g,.192);
 },s);
}
export function chandelier(w,x,y,z,d=1.4,r=.92,n=8){
 const g=w.g;
 // Keep each hanging fixture in its own batch. Its candles, light source
 // and the brass ring will all move in the same coordinate system.
 g.flush();
 const first=w.flames.length;
 const pivot=g.point(x,y,z);
 g.at(x,y,z,0,()=>{
  g.rod([0,0,0],[0,-d*.46,0],.016,C.iron,M.iron,6);
  let links=Math.ceil(d*.43/.078);
  for(let j=0;j<links;j++)g.at(0,-.04-j*d*.424/links,0,j*PI/2,()=>g.torus(0,0,0,.053,.012,C.iron,M.iron,11,4));
  for(let j=0;j<2;j++)g.tilt(0,-d+j*.126,0,PI*.5,0,()=>g.torus(0,0,0,r,.044,C.brass,M.gold,36,6));
  for(let i=0;i<n;i++){
   let a=i*TAU/n,X=r*sin(a),Z=r*cos(a);
   if(i%2===0)g.rod([0,-d*.384,0],[X,-d,Z],.021,C.iron,M.iron,5);
   g.cyl(X,-d+.052,Z,.053,.061,.234,C.iron,M.iron,6);
   g.cyl(X,-d+.172,Z,.082,.143,.042,C.gold,M.gold,10);
   g.ball(X,-d-.063,Z,.043,.064,.043,C.gold,M.gold,8,5);
   g.cyl(X,-d-.153,Z,.004,.041,.092,C.brass,M.gold,8);
   for(let s of [-1,1]){
    const t=a+PI/n+s*.097;
    g.rod([X,-d+.011,Z],[r*sin(t),-d+.133,r*cos(t)],.012,C.gold,M.gold,5);
   }
   w.candle(X,-d+.183,Z,.94,0);
  }
  w.light(g.point(0,-d+.355,0),14.9*r,6.68,.43,.133).aim=[0,-1,0];
 });
 g.flush();
 const index=w.static.length-1,light=w.lamps.length-1;
 w.lamps[light].suspended=true;
 w.static[index].userData.suspended=true;
 w.hanging.push({pivot,index,light,d,r,candles:w.flames.slice(first)});
}
export function brazier(w,x,y,z,s=1){
 const g=w.g;
 g.at(x,y,z,0,()=>{
  for(let i=0;i<4;i++)g.at(0,0,0,TAU*i/4,()=>{
   g.beam([0,.02,.39],[0,.913,.22],.073,.085,C.iron,M.iron);
   g.beam([0,.36,.305],[0,.38,-.305],.046,.061,C.iron,M.iron);
  });
  g.cyl(0,.855,0,.23,.48,.302,C.iron,M.iron,11);
  g.cyl(0,.993,0,.505,.515,.047,C.brass,M.gold,11);
  g.cyl(0,1.021,0,.427,.439,.031,0xe35217,M.ember,11);
  w.fire(g.point(0,1.04,0),1.24*s,0,14.43*s,6.1*s);
 },s);
}
export function stack(w,x,y,z,r=random(36),s=1){
 let g=w.g;
 g.at(x,y,z,r(-.18,.17),()=>{
  crate(g,-.545,0,0,.971,.06);crate(g,.573,0,.07,1.023,-.012);
  crate(g,-.055,.85,.032,.833,r(-.17,.17));
  sack(g,.959,.02,.813,.89);cask(g,-.529,.026,.967,.775);
 },s);
}
import {wheel} from './wrights.js';
export {wheel};
export function wagon(w,x,y,z,a=0,s=1){
 let g=w.g;
 g.at(x,y,z,a,()=>{
  g.box(0,.782,0,1.94,.189,3.2,C.oak,M.plank);
  for(let d of [-1,1]){
   for(let i=0;i<3;i++){
    g.box(d*.921,.97+i*.214,0,.094,.17,3.26,C.pine,M.oak);
    g.box(0,.97+i*.214,d*1.58,1.911,.17,.093,C.pine,M.oak);
   }
   for(let t of [-1,1]){
    wheel(g,d*1.092,.669,t*1.056,.672,8);
    g.box(d*.98,1.12,t*1.5,.121,.91,.13,C.dark,M.oak);
   }
   g.beam([d*.64,.727,1.08],[d*.473,.83,3.581],.128,.128,C.oak,M.oak);
  }
  cask(g,-.394,.885,-.804,.973);cask(g,.416,.886,-.874,.899);
  crate(g,.11,.88,.026,.922);sack(g,-.422,.884,.877);sack(g,.374,.883,.963,.915);
 },s);
}
