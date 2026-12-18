import {tower} from './siege-tower.js';
import {smoulder} from './scorch.js';
import {battery} from './battery.js';
import {pavilion} from './pavilion.js';
import {bough,reedbed} from './vegetation.js';
import {machines,towers,tents,fires,wagons} from './camp.js';
import {engine} from './engines.js';
import {M,C} from './mesh.js';
import {TAU,PI,random,hash,cos,sin,hypot,atan2,abs,max,min,clamp,floor,tint,fbm,mix,lerp3,smooth} from './math.js';
import {terrainHeight as ground,inside,waterline,road,boulder} from './terrain.js';
import {crate,cask,sack,wagon,stack,pot} from './props.js';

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
function tent(w,x,z,s=1,a=0,burn=false,blue=false) {
 if(!burn)return pavilion(w,x,z,s,a,blue);
 const g=w.g,y=ground(x,z)-.035;
 g.at(x,y,z,a,()=>{
  const n=16,h=2.413;
  const rng=random(Math.floor((x+91.35)*14673+(z+63)*1103));
  const hot=rng(0,TAU),heat=rng(.74,1.12);
  const seed=Math.floor((x+70)*1123),damage=random(seed);
  const char=a=>smooth(-.36,.69,cos(a-hot));
  g.cyl(0,.02,0,2.295,2.295,.107,0x694e38,M.dirt,20);
  smoulder(g,hot,seed,x>30&&z>30);
  // Preserve the original emitter sequence that the storm, sound and
  // watchmen respond to, independent of the cloth tessellation.
  for(let i=0;i<2*n-2;i++)rng();
  {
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
   // The main column starts on the roof. Additional tongues reach up
   // from inside the shelter and remain visible through the torn cloth.
   const flash=w.flames.at(-1);
   w.flames.push({p:g.point(.365*sin(hot),.127,.365*cos(hot)),seed:flash.seed+1.57,size:2.016*s*heat,kind:3});
   w.flames.push({p:g.point(-1.147*sin(hot),.181,-1.147*cos(hot)),seed:flash.seed+3.14,size:1.692*s*heat,kind:3});
   if(x>30&&z>30){
    // A fallen length of the ridge pole at the torn southern wall.
    const start=[.339,.084,-2.882],end=[1.741,.147,-2.268];
    g.rod(start,end,.089,C.dark,M.firewood,11,.064);
    for(let i=0;i<105;i++){
     const p=lerp3(start,end,damage(-.31,1.17));
     const z=p[2]+damage(-.611,.564),x=p[0]+damage(-.299,.397),d=damage(.017,.084);
     const ash=damage()>.332;
     const [px,py,pz]=g.point(x,0,z),y=(ground(px,pz)-py)/s;
     g.ball(x,y+.013,z,d,d*.422,.631*d,ash?0x493b35:0xc65d29,ash?M.rock:M.cinder,5,3);
    }
    w.flames.push({p:g.point(1.127,.11,-2.532),seed:flash.seed+.43,size:1.229*s,kind:3});
   }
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
function tree(g,r,x,y,z,h,dead=false){
 let a=r(-.154,.154),b=r(-.125,.125),R=h*.026;
 const top=[x+a*h*.47,y+h,z+b*h*.47],root=[x,y-.19,z];
 const col=r.pick([0x243822,0x354a2e,0x293c26,0x283929,0x344638]);
 g.rod(root,top,R,C.dark,M.oak,6,R*.134);
 const tw=random(Math.floor(2106543+x*91431+z*74211));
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
    const mount=lerp3(root,top,k+tw(-.038,.053));
    const rise=tw(-.291,.066)+.201*k;
    const end=[mount[0]+l*u,mount[1]+rise*l,mount[2]+l*v];
    bough(g,mount,end,u,v,l,clr);
    if(tw()>.197){
     const cusp=lerp3(root,top,k+tw(.022,.1)),yaw=theta+tw(.141,.526);
     const d=l*tw(.679,.974),X=cos(yaw),Z=sin(yaw);
     bough(g,cusp,[cusp[0]+X*d,cusp[1]+tw(-.41,.022)*d,cusp[2]+Z*d],X,Z,d,tint(clr,.816));
    }
   }
  }
 }
 if(!dead){
  for(let i=0;i<21;i++){
   let a=TAU*i*.618,k=tw(.891,.99),m=lerp3(root,top,k),l=h*(1.-k+.026)*tw(.282,.717);
   bough(g,m,[m[0]+cos(a)*l,m[1]+l*tw(.039,.602),m[2]+sin(a)*l],cos(a),sin(a),l,tint(col,tw(.842,1.15)));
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
  // Clear room for the swinging arms, their crews and the backstays.
  if(machines.some(([u,v,s])=>hypot(u-x,v-z)<s*7.54))continue;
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
  let h=r(.093,.387),m=tint(0x766f43,r(.679,1.162));
  for(let j=0;j<6;j++){
   let X=x+r(-.142,.139),Z=z+r(-.145,.132);
   let Y=ground(X,Z)-.016;
   g.tri([X,Y,Z],[X+r(-.014,.014),Y,Z+r(-.015,.015)],[X+r(-.112,.165),Y+h*r(.46,1.23),Z+r(-.135,.183)],m,M.grassBlade,[[0,0],[1,0],[.5,.81]]);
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
   const h=r(.082,.302)*(.861+clump*.615),d=r(.003,.012),run=r(.04,.227);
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
import {lanePosition,cavalryAngles,riderGap,leadHorse,leadLane} from './tracks.js';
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
   if(a===leadHorse)lane=leadLane;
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
  const [a,b,c]=machines[0];
  const guns=battery(w,a,ground(a,b)-.035,b,atan2(-a,-b),c);
  w.carts.push(guns[0]);w.flyers.push(guns[0].muzzle);
  occupied.push([a,b,3.56*c]);
  for(let [x,z,s] of machines.slice(1)){engine(w,x,z,s,atan2(-x,-z));occupied.push([x,z,3.56*s])}
  w.carts.push(guns[1]);w.flyers.push(guns[1].muzzle);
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
 // Terrain dressing and changing the density of the pines must not
 // shift footfalls, horse colours or the paths through the camp.
 units(w,random(3088954863));
}
