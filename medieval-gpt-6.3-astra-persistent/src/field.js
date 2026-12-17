import {bough,reedbed} from './vegetation.js';
import {machines,towers,tents,fires,wagons} from './camp.js';
import {MeshWriter,M,C} from './mesh.js';
import {TAU,PI,random,hash,cos,sin,hypot,atan2,abs,max,min,clamp,floor,tint,fbm,mix,lerp3,smooth} from './math.js';
import {terrainHeight as ground,inside,waterline,road,boulder} from './terrain.js';
import {tapestry} from './masonry.js';
import {wheel,crate,cask,sack,wagon,stack,pot} from './props.js';

// Glowing cracks and individual splinters sit inside the hearth or below
// the torn wall, with cold ash at the perimeter. Use a local random stream
// so dressing a fire never moves troops, lights or scenery elsewhere.
function coalBed(g,radius,seed){
 const r=random(seed);
 g.cyl(0,.051,0,radius,radius*.96,.123,0x241e1b,M.rock,15);
 for(let i=0;i<54;i++){
  const a=r(0,TAU),u=Math.sqrt(r()),d=u*radius;
  const hot=r()>.34+.42*u;
  const s=radius*r(.036,.157);
  g.at(d*sin(a),.114+.059*(1-u),d*cos(a),r(0,TAU),()=>{
   g.ball(0,0,0,.96*s,.66*s,1.42*s,hot?0xd13c0c:0x3a322b,hot?M.charcoal:M.rock,5,3);
  });
 }
}
function tornHem(g,A,B,C,D,r){
 // Serrated outline modelled in geometry, including the shadow silhouette.
 const n=11;
 let last=A,edge=lerp3(A,C,r(.14,.57));
 for(let j=1;j<=n;j++){
  const t=j/n,next=lerp3(A,B,t),tip=lerp3(next,lerp3(C,D,t),r(.07,.57));
  tip[0]+=r(-.073,.073);tip[2]+=r(-.073,.073);
  g.quad(last,next,tip,edge,0x583829,M.scorched);
  if(r()>.37)g.rod(edge,tip,r(.006,.018),0xc44613,M.charcoal,4);
  last=next;edge=tip;
 }
}
function tent(w,x,z,s=1,a=0,burn=false,blue=false) {
 const g=w.g,y=ground(x,z)-.035;
 g.at(x,y,z,a,()=>{
  const n=16,r=2.376,h=2.413,H=4.613;
  const rng=random(Math.floor((x+91.35)*14673+(z+63)*1103));
  const hot=rng(0,TAU),heat=rng(.74,1.12);
  const damage=random(Math.floor((x+70)*1123));
  const fabric=burn?M.scorched:M.cloth;
  const char=a=>burn?smooth(-.36,.69,cos(a-hot)):0;
  const crown=[burn?.741*sin(hot):0,H-(burn?1.39:0),burn?.69*cos(hot):0];
  const col=burn?0x85523c:blue?0x324655:0xbda580;
  g.cyl(0,.02,0,2.295,2.295,.107,0x694e38,M.dirt,12);
  for(let j=0;j<n;j++){
   let t=j*TAU/n,u=(j+1)*TAU/n;
   let p=(theta,y,radius)=>{
    let f=char(theta);
    let d=radius*(1.-f*.143);
    return [sin(theta)*d,y-(y>0?.669*f:0)+.066*sin(5*theta),cos(theta)*d];
   };
   let torn=char((t+u)*.5);
   let shadow=rng(.86,1.115);
   let L=p(t,h,r),R=p(u,h,r),B=p(t,-.861,r*1.122),D=p(u,-.861,r*1.122);
   if(j!==0&&j!==n-1){
    const linen=tint(col,shadow*(1.-torn*.61));
    const U=lerp3(L,R,.47),V=lerp3(B,D,.52);
    U[1]-=rng(.027,.113)+.29*torn;V[2]+=.096*cos(t);
    if(torn<.592){
     g.quad(B,V,U,L,linen,fabric);
     g.quad(V,D,R,U,tint(linen,.938),fabric);
    }else{
     tornHem(g,L,R,lerp3(L,B,.628),lerp3(R,D,.628),damage);
     tornHem(g,B,D,L,R,damage);
    }
    g.beam(L,B,.073,.072,C.oak,torn>.27?M.charcoal:M.oak);
   }else{
    if(j===0)g.tri([0,h,2.375],D,R,col,fabric);
    else g.tri(B,[0,h,2.375],L,col,fabric);
   }
   let k=blue?0x967340:0x344857;
   let shade=burn?0x693f2b:j%2?k:col;
   let mid1=p(t,h+1.12,r*.354),mid2=p(u,h+1.12,r*.354);
   let l=p(t,h,r*1.041),q=p(u,h,r*1.041);
   if(torn<.558){
    g.quad(l,q,mid2,mid1,tint(shade,shadow*(1.-torn*.45)),fabric);
    g.tri(mid1,mid2,crown,tint(shade,shadow),fabric);
    g.tri(l,p((t+u)/2,h-.274,r*1.041),q,burn?0x573427:j%2?k:col,fabric);
   }else{
    tornHem(g,l,q,mid1,mid2,damage);
   }
   if(j%2===0||torn>.31)g.rod(l,crown,burn?.064:.042,burn?0x46291e:C.dark,burn?M.charcoal:M.oak,6);
   if(j%3===1)g.rod(L,p(t,-.34,r*1.476),.021,burn?0x604028:C.pine,M.oak,5);
  }
  g.rod([0,0,0],crown,.091,C.dark,M.oak,7,.052);
  if(!burn)g.cyl(0,H+.073,0,.092,.015,.416,C.brass,M.gold,6);
  if(blue&&!burn)w.pennant(0,H,0,1.762,1.697,true);
  if(burn){
   g.at(1.44*sin(hot),.036,1.44*cos(hot),hot,()=>{
    coalBed(g,1.28,damage.int(1,98254));
    for(let i=0;i<9;i++){
     const side=damage(-.93,.93);
     g.beam([side,.153,damage(-1.25,1.097)],[damage(-.95,.95),damage(.28,.91),damage(-.6,1.041)],.13,.111,C.dark,M.charcoal);
    }
   });
   // Fire climbs the exposed poles. Start at the coals, fabric seam or
   // broken crown, never in the gap left by a missing panel.
   for(let j=0;j<6;j++){
    const a=Math.round((hot/TAU+j/6-.41)*n)*TAU/n,f=char(a);
    const foot=f>.62||j===1;
    const R=foot?1.95:2.376*(1-f*.143);
    const height=foot?.144:h-.669*f-.12+.066*sin(5*a);
    const power=heat*(foot?2.04+1.2*f:.703+1.36*f)*rng(.743,1.176);
    w.fire(g.point(R*sin(a),height,R*cos(a)),s*power,0,j%2?10.7:0,6,3);
   }
   w.fire(g.point(.716*sin(hot),2.865,.69*cos(hot)),4.45*s*heat,2.32*s*heat,61*s*heat,12.27,3);
  }else{
   w.light(g.point(0,1.179,1.067),6*s,4.46,.172);
   w.fire(g.point(.713,.612,1.864),.58*s);
  }
 },s);
}
function campFire(w,x,z,s=1,unattended=false){
 let g=w.g,y=ground(x,z);
 g.at(x,y,z,0,()=>{
  coalBed(g,.861,Math.round((x+91)*689));
  for(let i=0;i<11;i++){
   g.at(0,0,0,i*TAU/11,()=>{
    g.ball(0,.093,1.024,.327,.257,.228,0x776a5c,M.rock,5,4);
    if(i%2===0)g.rod([0,.089,.729],[.184,.466,-.319],.128,C.dark,M.charcoal,8);
   });
  }
  w.fire(g.point(0,.203,0),s*.917,.397*s,14.7*s,6.61*s,4);
  if(unattended)return;
  for(let side of [-1,1]){
   g.rod([side*.977,0,.572],[side*.057,2.377,0],.065,C.oak,M.oak,6);
   g.rod([side*.977,0,-.711],[side*.057,2.34,0],.065,C.oak,M.oak,6);
  }
  g.rod([0,2.262,0],[0,1.25,0],.024,C.iron,M.iron,6);
  pot(g,0,.931,0,1.222);
 },s);
}
function engine(w,x,z,s,a,ruined=false){
 const y=ground(x,z)-.035,g=w.g;
 g.at(x,y,z,a,()=>{
  // Scenic silhouettes, bound wood and worn wheels.
  for(let side of [-1,1]) {
   g.box(side*1.23,.893,0,.32,.461,5.896,C.oak,M.oak);
   for(let i of [-1,1]){
    wheel(g,side*1.699,.874,i*1.952,.86,10);
    g.box(side*1.239,.893,i*1.952,.44,.513,.287,C.iron,M.iron);
    g.beam([side*1.253,.971,2.291*i],[side*.947,3.602,0],.293,.362,0xa56a39,M.oak);
   }
   g.box(side*1.097,2.31,0,.33,3.587,.378,C.dark,M.oak);
  }
  for(let i=0;i<6;i++)g.box(0,.763,i-.275*9,2.83,.212,.417,C.dark,M.plank);
  g.rod([-1.536,3.58,0],[1.536,3.58,0],.216,C.iron,M.iron,8);
  let p=ruined?[.8,2.848,-3.547]:[0,5.062,-4.291];
  const figure=ruined?g:new MeshWriter();
  figure.at(0,ruined?0:-3.58,0,0,()=>{
   figure.beam([0,2.917,1.427],p,.256,.29,C.pine,M.oak);
   figure.ball(...p,.637,.293,.641,C.iron,M.iron,12,6);
   figure.box(0,2.596,1.526,1.39,1.24,1.028,C.oak,M.plank);
   for(let side of [-1,1])figure.box(.482*side,2.621,1.516,.116,1.361,1.121,C.iron,M.iron);
  });
  if(ruined) {
   w.fire(g.point(0,.941,.623),4.328*s,1.973*s,52*s,11.712,3);
   w.fire(g.point(.247,1.854,-.514),3.22*s);
  } else {
   w.fire(g.point(0,5.166,-4.24),.821*s);
   w.carts.push({origin:g.point(0,3.58,0),angle:a,scale:s,shape:figure.geometry(),fire:w.flames.at(-1)});
   w.flyers.push(g.point(0,5.434,-4.241));
   w.torch(1.587,2.419,2.197,.82,false,7,2.48);
  }
 },s);
}
function tower(w,x,z,s,a,burning=false){
 const g=w.g,y=ground(x,z)-.033;
 g.at(x,y,z,a,()=>{
  for(let d of [-1,1]){
   g.box(d*2.347,1.083,0,.493,.658,7.161,C.dark,M.oak);
   for(let j of [-1,1]){
    wheel(g,d*2.742,1.074,2.513*j,1.088,10);
    g.beam([2.417*d,.689,2.943*j],[1.786*d,13.037,1.898*j],.382,.427,C.oak,M.oak);
    for(let i=0;i<4;i++) {
     let h=1.296+i*2.868,r=2.354-i*.14,f=2.8-.22*i;
     g.beam([d*r,h,f*j],[d*(r-.144),h+2.839,-(f-.236)*j],.208,.237,C.pine,M.oak);
     g.beam([d*r,h,f*j],[-d*(r-.144),h+2.842,(f-.231)*j],.183,.214,C.oak,M.oak);
    }
   }
  }
  for(let i=0;i<5;i++) {
   let h=1.296+i*2.868,r=2.354-i*.14,f=2.8-.22*i;
   const wood=burning&&i>=2?M.charcoal:M.plank;
   if(burning&&i>=3){
    // Open the deck above the fire so it can vent through the roof.
    for(let k=-5;k<=5;k++){
     const edge=Math.abs(k)/5,span=(2*f+.604)*(.177+.806*edge**2);
     for(let side of [-1,1]){
      const length=span*(.396+.089*sin(k*23.1+side*42.1));
      g.box(k*(2*r+.49)/11,h,side*(f+.302-length/2),(2*r+.49)/11-.018,.229,length,C.oak,wood);
     }
    }
   }else g.box(0,h,0,2*r+.49,.232,2*f+.604,C.oak,wood);
   for(let s of [-1,1]){
    g.box(r*s,h+.621,0,.226,.971,2*f+.343,0x85532c,wood);
    g.box(r*s,h+1.143,0,.242,.154,2*f+.435,C.pine,burning&&i>=2?wood:M.oak);
    for(let j=0;j<2;j++)g.box(0,h+.41+j*.55,f*s,2*r,.453,.126,C.dark,wood);
   }
   if(i%2===0)w.torch(-r+.151,h+1.97,f-.188,.817,false,7,1.91);
   if(!burning&&i>0&&i<4)w.person('raider',.249,h+.134,-.691,-.84,'watch');
  }
  for(let i=0;i<10;i++){
   const height=burning?4.92+2.49*sin(26.74*i+.31):7.581;
   g.box((i-4.5)*.392,4.5235+height/2,2.622,.367,height,.203,i%2?C.dark:C.oak,burning?M.charcoal:M.plank);
  }
  for(let s of [-1,1]) {
   g.beam([-1.94,4.792,s*2.788],[1.94,11.979,s*2.552],.238,.221,C.oak,M.oak);
   g.at(0,0,0,s*PI/2,()=>{
    if(!burning)tapestry(w,0,12.614,2.303,2.054,5.015,true);
    else {
     g.rod([-1.24,12.614,2.3],[1.24,12.614,2.3],.063,C.dark,M.charcoal);
     tornHem(g,[-1,12.61,2.3],[1,12.61,2.3],[-1,9.82,2.44],[1,9.68,2.44],random(157+s));
    }
   });
  }
  if(burning){
   w.fire(g.point(.473,9.981,-.487),6.473*s,2.492*s,86,14,3);
   w.fire(g.point(-1.52,12.711,1.591),4.283*s,1.61*s,48,11,3);
   w.fire(g.point(-1.517,7.122,2.31),3.117*s,0,24,8,3);
  } else {
   w.pennant(1.742,12.891,-1.767,4.651,3.991,true);
   w.person('raider',.407,12.926,1.203,.14,'watch');
   w.person('raider',-1.131,12.926,-.496,.36,'watch');
  }
 },s);
}
function tree(g,r,x,y,z,h,dead=false){
 let a=r(-.154,.154),b=r(-.125,.125),R=h*.038;
 const top=[x+a*h*.47,y+h,z+b*h*.47],root=[x,y-.19,z];
 const col=r.pick([0x243822,0x354a2e,0x293c26,0x283929,0x344638]);
 g.rod(root,top,R,C.dark,M.oak,6,R*.134);
 const levels=dead?4:9;
 for(let j=0;j<levels;j++){
  let k=.17+j*(.794/levels),f=1-k,d=h*(.213*f+.038)*r(.92,1.092);
  const p=lerp3(root,top,k);
  let rot=r(0,TAU);
  let branches=dead?2:r.int(6,9);
  for(let i=0;i<branches;i++){
   let theta=i/branches*TAU+rot;
   const u=cos(theta),v=sin(theta),l=d*r(.71,1.288);
   const tip=[p[0]+l*u,p[1]+l*r(-.35,.05),p[2]+l*v];
   if(dead){
    tip[1]+=l*.801;
    g.rod(p,tip,R*.576,C.dark,M.oak,5,R*.078);
    for(let k of [.43,.78]){
     let t=lerp3(p,tip,k);
     g.rod(t,[t[0]+v*l*.32,t[1]+.48*l,t[2]+u*.41*l],R*.146,C.dark,M.oak,4,.008);
    }
   }else{
    const clr=tint(col,r(.743,1.411));
    bough(g,p,tip,u,v,l,clr);
   }
  }
 }
}
function landscape(w,r,occupied){
 let g=w.g;
 for(let i=0;i<690;i++){
  let a=r(-PI,PI),q=r(.802,.981);
  let x=66*sin(a)*q,z=54*cos(a)*q;
  if(!inside(x,z,1.48)||z>37||waterline(x,z)<.272||road(x,z)<3.6)continue;
  if(occupied.some(([u,v,d])=>hypot(u-x,v-z)<d+.8))continue;
  let p=fbm(x*.103,z*.092,86);
  if(p<-.17||r()<.32)continue;
  const h=r(2.473,6.592)*(1.18-.62*smooth(-8,37,z));
  tree(g,r,x,ground(x,z)-.171,z,h,r()<.105);
 }
 for(let i=0;i<10331;i++){
  const x=r(-67,67),z=r(-54,42);
  if(!inside(x,z,.642)||waterline(x,z)<.019)continue;
  const k=road(x,z),y=ground(x,z)-.024;
  if(r()<.158){
   let s=r(.051,.215)*(k<1.4?.438:1.231);
   if(k<1.05&&r()<.6)continue;
   boulder(g,r,x,y,z,s,s*r(.342,.821),s*.851,tint(0x7d725c,r(.52,1.28)),4);continue;
  }
  if(k<1.53||fbm(x*.281,z*.31,460,3)<-.24)continue;
  let h=r(.147,.516),m=tint(0x7c7437,r(.679,1.162));
  for(let j=0;j<6;j++){
   let X=x+r(-.142,.139),Z=z+r(-.145,.132);
   let Y=ground(X,Z)-.016;
   g.tri([X,Y,Z],[X+r(-.047,.047),Y,Z+r(-.049,.049)],[X+r(-.112,.165),Y+h*r(.46,1.23),Z+r(-.135,.183)],m,M.grassBlade,[[0,0],[1,0],[.5,.81]]);
  }
 }
}
function verge(w){
 const g=w.g,r=random(65209);
 for(let i=0;i<2150;i++){
  let a=r(0,TAU),s=r.sign(),lane=s*r(1.86,s===1?6.9:4.46);
  let [x,z]=lanePosition(a,lane);
  if(!inside(x,z,.69)||waterline(x,z)<.017)continue;
  const clump=fbm(.43*x,.38*z,903,3);
  if(clump<-.202||r()<.3)continue;
  const soil=r.pick([0x5c5734,0x77723c,0x88834c,0x626738,0x847344]);
  for(let j=0;j<12;j++){
   const q=r(0,TAU),u=sin(q),v=cos(q),off=r(.016,.249);
   let X=x+off*u,Z=z+off*v,Y=ground(X,Z)-.009;
   const h=r(.082,.302)*(.861+clump*.615),d=r(.005,.023),run=r(.04,.243);
   const p=(side,f)=>[X+side*v*d+u*run*f*f,Y+h*f,Z-side*u*d+v*run*f*f];
   const color=tint(soil,r(.813,1.218));
   g.quad(p(-1,0),p(1,0),p(.572,.619),p(-.572,.619),tint(color,.735),M.grassBlade,[[0,0],[1,0],[1,.25],[0,.25]]);
   g.tri(p(-.572,.619),p(.572,.619),p(0,1),color,M.grassBlade,[[0,.25],[1,.25],[.5,.57]]);
  }
 }
 // Raised gravel catches grazing light on the verge and among the wheel ruts.
 for(let i=0;i<1068;i++){
  let a=r(0,TAU),lane=r(-3.43,4.82),[x,z]=lanePosition(a,lane);
  if(!inside(x,z,.74)||waterline(x,z)<.053)continue;
  const shoulder=abs(lane)>1.85;
  const size=r(.023,.069)*(shoulder?1.168:.71);
  for(let j=0;j<r.int(2,7);j++){
   let X=x+r(-.192,.192),Z=z+r(-.124,.124),Y=ground(X,Z);
   const d=size*r(.331,1.632),u=r(0,TAU),up=[X,Y+d*r(.23,.56),Z],rim=[];
   const hue=tint(r.pick([0x655941,0x736862,0x493b2c,0x766958,0x4a4037]),r(.61,1.3));
   for(let n=0;n<5;n++){
    const v=u+TAU*(n+r(-.147,.137))/5;
    rim.push([X+d*sin(v),Y-d*.16,Z+.71*d*cos(v)]);
   }
   for(let n=0;n<5;n++)g.tri(up,rim[n],rim[(n+1)%5],tint(hue,r(.84,1.17)),M.rock);
  }
 }
}
// A fixed, clear band in the terrain is shared by the column and the riders.
import {lanePosition,cavalryAngles,riderGap} from './tracks.js';
export function trail(a,lane=0) {
 const [x,z]=lanePosition(a,lane);
 return [x,ground(x,z)+.024,z];
}
function units(w,r){
 const groups=[[-.49,10],[-1.34,8],[.362,11],[1.391,8],[2.248,10],[3.068,11],[-2.379,11]];
 for(let [base,n] of groups){
  for(let j=0;j<n;j++)for(let i=0;i<3;i++){
   let lane=(i-1)*1.133+r(-.122,.122);
   let a=base+j*.0341+r(-.0021,.0021);
   w.cast.push({role:'raider',p:trail(a,lane),style:'march',a,band:{a,lane,rate:1},standard:j===n-1&&i===1,lamp:j%4===0&&i!==1});
  }
 }
 for(let base of cavalryAngles) {
  for(let j=0;j<5;j++){
   let a=base-riderGap*j,lane=2.681+r(-.219,.24);
   const band={a,lane,rate:-2,horse:true};
   w.cast.push({role:'horse',style:'gallop',p:trail(a,lane),a,band,coat:r.int(0,3)});
   w.cast.push({role:'raider',style:'ride',p:trail(a,lane),a,band});
  }
 }
}
function nearFire(w,x,y,z){
 let closest=null,range=6.37;
 for(const fire of w.flames){
  if(fire.kind!==3||fire.size<3.03||fire.p[1]-y>4.5||fire.p[1]<y-.94)continue;
  const d=hypot(x-fire.p[0],z-fire.p[2]);
  if(d<range){closest=fire;range=d}
 }
 return closest;
}
export function field(w){
 const r=random(846),g=w.g,occupied=[];
 w.section('siege camps',()=>{
  for(let [x,z,s] of machines){engine(w,x,z,s,atan2(-x,-z));occupied.push([x,z,3.56*s])}
  for(let [x,z,s,b] of towers){
   tower(w,x,z,s,atan2(-x,-z),b);occupied.push([x,z,4.29*s]);
  }
  engine(w,-25.374,-40.357,.918,-.391,true);occupied.push([-25,-40,3.34]);
  for(let [x,z,s,b,u] of tents){
   tent(w,x,z,s,atan2(-x,-z)+r(-.56,.53),b,u);occupied.push([x,z,s*2.942]);
  }
  for(let [index,[x,z,s]] of fires.entries()){
   campFire(w,x,z,s);occupied.push([x,z,1.914*s]);
   for(let k=0;k<4;k++){
    const a=k*PI*.5+r(-.27,.27),X=x+1.699*s*sin(a),Z=z+1.699*s*cos(a);
    let role=['warm','toast','watch','call'][(k+index)%4];
    const y=ground(X,Z)+.034;
    const blaze=nearFire(w,X,y,Z);
    if(blaze&&role!=='call')role='watch';
    const look=blaze?atan2(blaze.p[0]-X,blaze.p[2]-Z):role==='call'?atan2(-X,-Z):a+PI;
    w.person('raider',X,y,Z,look,role,{camp:true,blaze});
   }
  }
  for(let [x,z,a] of wagons){
   wagon(w,x,ground(x,z),z,a,1);occupied.push([x,z,2.37]);
  }
  for(let i=0;i<130;i++){
   const a=r(0,TAU),q=r(41.17,50.06),x=q*1.267*sin(a),z=q*cos(a);
   if((x>30&&x<46&&z>23&&z<33)||!inside(x,z,1.92)||occupied.some(([X,Z,R])=>hypot(x-X,z-Z)<R+1.184))continue;
   const y=ground(x,z);
   occupied.push([x,z,1.27]);
   if(i%3===0)stack(w,x,y,z,r,r(.673,1.091));
   else if(i%4===0)w.pennant(x,y,z,r(3.463,6.86),r(1.784,3.619),true);
   else {
    w.torch(x,y+1.692,z,r(.77,1.063),false,8,1.826);
    const a=atan2(-x,-z);
    let X=x+.643*cos(a)+.197*sin(a),Z=z-.643*sin(a)+.197*cos(a);
    const blaze=nearFire(w,X,y,Z);
    if(blaze){
     // Keep a gap between the lookout and the burning canvas. Walk
     // around the torch if the usual position puts him on a guy line.
     const away=atan2(x-blaze.p[0],z-blaze.p[2]);
     if(hypot(X-blaze.p[0],Z-blaze.p[2])<3.6){
      X=x+.912*sin(away+.87);Z=z+.912*cos(away+.87);
     }
    }
    w.person('raider',X,ground(X,Z)+.034,Z,blaze?atan2(blaze.p[0]-X,blaze.p[2]-Z):a,'watch',{camp:true,blaze});
   }
  }
 });
 w.section('pines and meadow',()=>{landscape(w,r,occupied);reedbed(w);verge(w)});
 units(w,r);
}
