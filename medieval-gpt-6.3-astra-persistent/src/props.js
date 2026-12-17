import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,random,min,max,mix,tint,unit,blend,smooth,hash} from './math.js';

export function cask(g,x,y,z,s=1,col=0x985d35){
 g.at(x,y,z,0,()=>{
  g.cyl(0,.285,0,.343,.431,.57,col,M.oak,11);
  g.cyl(0,.843,0,.431,.345,.555,col,M.oak,11);
  g.cyl(0,1.118,0,.332,.33,.027,0xb1814a,M.plank,11);
  for(let [h,r] of [[.094,.371],[.408,.423],[.715,.421],[1.029,.375]])
   g.cyl(0,h,0,r,r,.063,C.iron,M.iron,11,false);
 },s);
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
 g.box(x,y+h-.072,z,w,.145,d,col,M.plank);
 for(let sx of [-1,1]){
  for(let sz of [-1,1]){
   let X=x+sx*(w*.5-.169),Z=z+sz*(d*.5-.188);
   g.box(X,y+.5*(h-.125),Z,.146,h-.125,.148,C.dark,M.oak);
   g.box(X,y+.081,Z,.185,.159,.183,col,M.oak);
   g.box(X,y+h-.211,Z,.22,.147,.217,col,M.oak);
  }
  g.box(x+sx*(w*.5-.169),y+.241,z,.16,.126,d-.211,C.dark,M.oak);
 }
 g.box(x,y+.249,z,w-.21,.135,.136,col,M.oak);
 for(let s of [-1,1])g.box(x,y+h-.213,z+s*(d*.5-.153),w-.216,.155,.09,C.dark,M.oak);
}
export function carpet(g,x,y,z,width,depth){
 g.quad([x-width/2,y,z+depth/2],[x+width/2,y,z+depth/2],[x+width/2,y,z-depth/2],[x-width/2,y,z-depth/2],0xffffff,M.carpet,[[0,0],[1,0],[1,1],[0,1]]);
}
export function cup(g,x,y,z,s=1,col=C.brass){
 g.at(x,y,z,0,()=>{
  g.cyl(0,.171,0,.064,.092,.122,col,M.gold,16,false);
  g.cyl(0,.104,0,.032,.067,.032,col,M.gold,12);
  g.cyl(0,.068,0,.023,.018,.112,col,M.gold,10);
  g.cyl(0,.012,0,.073,.052,.024,col,M.gold,14);
  g.cyl(0,.019,0,.056,.054,.011,C.gold,M.gold,14);
  g.cyl(0,.061,0,.032,.03,.019,C.gold,M.gold,10);
  g.cyl(0,.213,0,.086,.086,.006,0x530f18,M.plain,16);
  g.cyl(0,.224,0,.081,.085,.02,0x8d522c,M.gold,16,false);
  g.tilt(0,.23,0,PI/2,0,()=>g.torus(0,0,0,.089,.007,C.gold,M.gold,16,4));
  for(let j=0;j<10;j++){
   const a=j*TAU*.1;
   g.ball(.071*sin(a),.147,.071*cos(a),.007,.015,.007,C.gold,M.gold,6,3);
  }
 },s);
}
export function jug(g,x,y,z,s=1,col=0xa1502f){
 g.at(x,y,z,0,()=>{
  g.cyl(0,.136,0,.127,.188,.271,col,M.plaster,9);
  g.cyl(0,.321,0,.188,.086,.104,col,M.plaster,9);
  g.cyl(0,.421,0,.081,.096,.108,col,M.plaster,9);
  g.cyl(0,.488,0,.109,.114,.048,col,M.plaster,9);
  g.cyl(0,.513,0,.088,.087,.005,0x381e13,M.black,8);
  g.torus(.155,.306,0,.111,.031,col,M.plaster,8,4);
 },s);
}
export function plate(g,x,y,z,s=1,col=0xb98757) {
 g.cyl(x,y+.032*s,z,.108*s,.195*s,.064*s,col,M.iron,10);
 g.cyl(x,y+.066*s,z,.159*s,.172*s,.013*s,0x502c19,M.oak,10);
}
export function produce(g,x,y,z,n=7,s=1,r=random(21)){
 const palette=[0x9d1f12,0xb74a20,0xb1bd44,0x72904b,0xd88425,0xa53517];
 for(let i=0;i<n;i++){
  let size=r(.049,.092)*s;
  const count=n<6?n-1:6,upper=i>=count;
  let a=i*TAU/(upper?max(1,n-count):count)+.54,k=(upper?n-count===1?0:.064:.118)*s;
  let col=r.pick(palette),pear=col===0xb1bd44||col===0x72904b;
  const X=x+k*cos(a),Z=z+k*sin(a),Y=y+.83*size+(upper?.106*s:0);
  g.ball(X,Y,Z,size,.894*size,size,col,M.plaster,9,6);
  if(pear)g.ball(X+.127*size,Y+.617*size,Z,size*.669,.78*size,size*.665,tint(col,1.079),M.plaster,8,5);
  let d=(pear?1.366:.825)*size;
  g.rod([X,Y+d-.012,Z],[X+.028*cos(a),Y+d+.046*s,Z+.019*sin(a)],.005*s,C.dark,M.oak,5,.003*s);
  if(i%3!==1)g.ball(X+size*.37,Y+d+.018*s,Z+.009,size*.477,size*.071,size*.203,0x526838,M.leaf,6,4);
 }
}
export function loaf(g,x,y,z,s=1){
 // Score the dough along three tapered slits before baking the crust.
 const n=s<.6?12:24,k=s<.6?7:14;
 g.room((n+1)*(k+1));
 for(let i=0;i<=n;i++){
  const u=(i/n-.5)*PI,U=sin(u),r=cos(u);
  for(let j=0;j<=k;j++){
   const a=TAU*j/k,v=cos(a)*r,w=sin(a)*r;
   const f=hash(i,j%k,657)-.5;
   let cut=0;
   for(let c of [-.454,0,.454]){
    let d=(U-c-.26*w)**2*78+w*w*2.02;
    cut=max(cut,(1-smooth(.21,1.12,d))*smooth(.0,.56,v));
   }
   const H=v*(1-.139*cut+.029*f);
   const crust=tint(blend(0x9b4715,0xd58538,smooth(.94,.11,v)),1+.158*f);
   const color=blend(crust,0xf2c77a,cut);
   const p=[x+U*.188*s,y+max(.004,.086+.106*H)*s,z+.134*w*s];
   const normal=unit([.68*U,1.21*v,w]);
   let q=g.vertex(p,normal,[U*.23,w*.16],color,M.plaster),b=q+k+1;
   if(i<n&&j<k)g.indices.push(q,q+1,b,q+1,b+1,b);
  }
 }
}
export function pot(g,x,y,z,s=1){
 g.at(x,y,z,0,()=>{
  g.ball(0,.231,0,.327,.227,.331,0x504843,M.iron,16,9);
  g.cyl(0,.374,0,.298,.292,.188,0x554f47,M.iron,17,false);
  g.cyl(0,.461,0,.293,.292,.012,0x95421a,M.plain,17);
  g.tilt(0,.463,0,PI*.5,0,()=>g.torus(0,0,0,.291,.024,0x82715c,M.iron,17,6));
  for(let d of [-1,1])g.torus(d*.329,.396,0,.083,.02,C.iron,M.iron,11,5);
  for(let i=0;i<12;i++) {
   const k=.222*hash(i,36)**.5;
   g.ball(k*sin(i*1.71),.468,k*cos(i*1.71),.034,.017,.027,i%3?0xce7228:0x687033,M.plain,6,4);
  }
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
export function wheel(g,x,y,z,r=.723,n=10){
 g.at(x,y,z,PI/2,()=>{
  g.torus(0,0,0,r-.08,.089,C.oak,M.oak,16,5);g.torus(0,0,0,r,.037,C.iron,M.iron,16,4);
  for(let j=0;j<n/2;j++) {
   let u=cos(j*TAU/n)*(r-.08),v=sin(j*TAU/n)*(r-.08);
   g.beam([u,v,0],[-u,-v,0],.066,.063,C.pine,M.oak);
  }
  g.rod([0,0,-.215],[0,0,.215],.143,C.dark,M.oak,9);
  g.rod([0,0,-.23],[0,0,.23],.076,C.iron,M.iron,9);
 });
}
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
