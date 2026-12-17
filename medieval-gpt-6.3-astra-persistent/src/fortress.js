import {ivy} from './vegetation.js';
import {bellFrame} from './belfry.js';
import {M,C} from './mesh.js';
import {PI,TAU,random,hypot,sin,cos,abs,atan2,max,mix,floor,tint,lerp3} from './math.js';
import {gate,gateA,floorY,ground} from './terrain.js';
import {roundTower,lancet,arrowWindow,door,tapestry,gable,hipped,roofSpire,chimney,battlement} from './masonry.js';
function curtain(w,a,b,y=14.2){
 const g=w.g,dx=b[0]-a[0],dz=b[1]-a[1];
 let l=hypot(dx,dz),angle=-atan2(dz,dx);
 const herbs=random(Math.floor(6181+dx*478+dz*15));
 g.at(a[0]+dx/2,0,a[1]+dz/2,angle,()=>{
  g.box(0,(y+5.5)/2,0,l,y-5.5,2.28,0x999891);
  g.box(0,y-.11,0,l,.22,2.77,0xa8967b,M.pave);
  g.box(0,7.84,0,l,.34,2.62,C.pale);
  g.box(0,8.22,0,l,.226,2.47,C.shadow);
  g.box(0,y-1.15,0,l,.228,2.53,C.pale);
  g.box(0,y+.21,-1.2,l,.47,.34,C.shadow);
  g.box(0,y+.49,-1.2,l,.114,.45,C.pale);
  battlement(w,l,y,1.06,.75);
  let n=Math.round(l/5.1);
  for(let i=0;i<n;i++){
   let x=(i+.5-n/2)*l/n;
   arrowWindow(w,x,y-2.59,1.141,i%3===0);
   if(i<n-1){
    g.box(x+l/(n*2),9.25,1.19,.867,5.96,.94,C.stone);
    g.box(x+l/(n*2),12.22,1.15,.96,.25,1.16,C.pale);
    g.box(x+l/(n*2),8.1,1.38,1.15,2.96,1.10,C.stone);
   }
   if(i<n-1&&herbs()<.85){
    ivy(g,x+l/(n*2)-.372,12.214,1.731,herbs,herbs(2.266,4.147));
   }
   if(herbs()<.45)ivy(g,x+herbs(-.71,.66),7.98,1.326,herbs,herbs(.544,2.124));
   if(i%2===1)w.torch(x,y+1.57,.35,.87);
   else if(Math.abs(x)<l*.5-4.221&&!(y>16&&Math.abs(x-1)<4))
    w.person('guard',x,y,.183,0,'watch');
   if(i%3===1&&n>2)tapestry(w,x+.75,y-1.27,1.376,1.21,3.59);
  }
  if(y<16){
   for(let s of [-1,1])w.person('guard',s*(l*.5-4.82),y,.215,s*.157,'watch');
  }
  const limit=l*.5-4.251;
  if(y>16){
   for(let s of [-1,1])w.person('guard',0,y,-.47,1.57,'route',{route:[g.point(s*limit,y,-.568),g.point(s*4.942,y,-.568)],trips:7});
  }else if(l>12)w.person('guard',0,y,-.47,1.57,'route',{route:[g.point(-limit,y,-.568),g.point(limit,y,-.568)],trips:6});
 });
}
function gatehouse(w){
 const g=w.g;
 g.at(gate[0],floorY,gate[2],gateA,()=>{
  // Section of the gateway above a genuine vaulted passage.
  const r=2.53,cy=3.17;
  for(let s of [-1,1]){
   g.box(s*3.82,5.29,0,2.58,10.58,6.3,C.stone);
   g.at(0,0,0,s===1?0:PI,()=>{
    g.arch(0,0,3.225,5.06,5.7,.47,.63,C.pale,M.stone,15);
    g.arch(0,0,2.781,4.82,5.58,.25,.47,0x817a69,M.stone,11);
    g.box(0,6.44,3.214,7.26,.296,.282,C.pale);
    for(let x of [-1.82,-.93,0,.93,1.82])lancet(w,x,7.11,3.16,.57,1.93,true);
    for(let x of [-2.33,2.33])w.torch(x,3.209,3.897,1.24,true,13);
    battlement(w,8.53,10.54,3.22,.78);
   });
  }
  for(let i=0;i<18;i++){
   const p=t=>[r*cos(t*PI/18),cy+r*sin(t*PI/18)];
   let [x,y]=p(i),[u,v]=p(i+1);
   for(let s of [-1,1])g.quad([x,y,3.15*s],[u,v,3.15*s],[u,6.087,3.15*s],[x,6.087,3.15*s],C.stone,M.stone);
   g.quad([x,y,-3.15],[x,y,3.15],[u,v,3.15],[u,v,-3.15],0x827b6e,M.stone);
  }
  g.box(0,8.31,0,5.08,4.53,6.29,C.stone);
  g.box(0,-.22,0,6.76,.44,6.3,0x756553,M.pave);
  for(let i=-6;i<=6;i++){
   let x=i*.349;
   let y=2.88-.17*(i%2);
   g.box(x,y+1.41,2.44,.14,2.86,.13,C.iron,M.iron);
   g.cyl(x,y-.18,2.44,.01,.112,.39,C.iron,M.iron,4);
  }
  for(let i=0;i<4;i++)g.box(0,3.19+i*.44,2.52,4.81,.106,.099,C.iron,M.iron);
  for(let s of [-1,1]){
   g.box(s*2.33,1.6,.49,.27,3.22,3.58,C.dark,M.plank);
   for(let i=0;i<3;i++)g.box(s*2.26,.46+i*1.2,.49,.28,.168,3.67,C.iron,M.iron);
  }
  g.box(0,11.58,-.58,5.26,2.05,4.04,C.stone,M.stone);
  for(let x of [-1.63,0,1.63])lancet(w,x,10.81,1.455,1,1.42,x!==0,true);
  hipped(w,0,12.61,-.58,6.29,5.14,3.68,.5);
  w.pennant(0,16.24,-.58,3.53,3.4);
  g.torus(0,6.35,3.494,.566,.097,C.gold,M.gold,16,6);
  g.panel(0,5.893,3.485,.94,.98,0xffffff,M.banner,8);
  // Board deck, trussed approach, handrails and hanging links.
  let first=2.9,last=18.19;
  const yAt=t=>.044-(t-first)*.377;
  let step=(last-first)/42;
  for(let i=0;i<42;i++){
    let t=first+(i+.5)*step;
    g.tilt(0,yAt(t),t,.361,0,()=>g.box(0,-.085,0,5.21,.23,step*1.057,tint(C.oak,.88+(i*31%17)*.018),M.oak));
  }
  for(let s of [-1,1]){
   g.beam([s*2.27,-.236,first],[s*2.27,yAt(last)-.236,last],.36,.49,C.dark,M.oak);
   for(let i=0;i<7;i++){
    let t=3.53+i*2.351, y=yAt(t);
    g.cyl(s*2.31,y*.5-3.33,t,.28,.209,y+8.88,C.oak,M.oak,9);
    for(let j=0;j<2;j++)g.cyl(s*2.31,y+.919-.72*j,t,.259,.263,.106,C.iron,M.iron,9);
    if(i===2||i===6)w.torch(s*2.31,y+2.02,t,.84);
    if(i<6)g.beam([s*2.31,y-3.16,t],[s*2.31,yAt(t+2.35)-.53,t+2.35],.18,.245,C.dark,M.oak);
   }
   g.beam([s*2.34,yAt(3.43)+.88,3.43],[s*2.34,yAt(17.75)+.88,17.75],.19,.18,C.oak,M.oak);
   for(let i=0;i<38;i++){
    let k=i/37,z=3.57+6.96*k,y=mix(6.28,yAt(z)+.15,k)-.74*sin(k*PI);
    g.tilt(s*2.438,y,z,-.685,0,()=>g.at(0,0,0,i%2?0:1.57,()=>g.torus(0,0,0,.189,.041,C.iron,M.iron,9,4)));
   }
   w.person('guard',s*1.672,.058,2.433,s*.23,'watch');
  }

  for(let i=0;i<6;i++){
   let x=(i%2?1:-1)*(.273+.466*Math.floor(i/2));
   w.person(i%3===0?'guard':'villager',x,0,0,0,'route',{route:[g.point(x,.004,-3.4),g.point(x,.004,2.72),g.point(x,yAt(2.91)+.037,2.91),g.point(x,yAt(15.7)+.037,15.7)],trips:4,offset:i/6});
  }
 });
 for(let s of [-1,1]){
  roundTower(w,gate[0]+s*3.504,gate[2]-s*3.504,3.19,19.27,{rich:true,flag:0,banner:true});
 }
}
function keep(w){
 const g=w.g;
 const width=21,d=13.6,z=-5.69;
 g.box(0,13.44,z,width,13.99,d,C.stone);
 g.box(0,20.136,-9.55,width,17,5.91,C.stone);
 for(let s of [-1,1]){
  g.box(s*9.65,24.5,-2.75,1.67,8.67,7.7,C.stone);
  g.at(0,0,0,s===1?0:PI,()=>{
   let Z=s===1?1.115:12.5;
   for(let x of [-7.2,-5.38,-3.56,3.56,5.38,7.2]){
    lancet(w,x,14.72,Z,.99,3.68,x!==3.56,true);
    if(Math.abs(x)>4.8)lancet(w,x,9.21,Z,.725,1.95,x>0);
    if(s===-1)lancet(w,x,22.12,Z,.93,3.97,x!==-5.38,true);
   }
   for(let x of [-2.43,2.43]) {
    g.box(x,13.34,Z+.21,.673,11.68,.57,C.pale,M.stone);
    g.box(x,18.58,Z+.21,.9,.3,.72,C.pale,M.stone);
    g.box(x,8.1,Z+.21,.96,1.43,.72,C.stone,M.stone);
    w.torch(x,10.32,Z+.943,1.1,true);
   }
   door(w,0,7.44,Z+.021,3.5,5.37,false);
   tapestry(w,0,18.574,Z+.298,2.34,4.7);
   g.box(0,13.06,Z,18.32,.31,.62,C.pale);
  });
  g.at(10.511*s,0,-5.7,s*PI/2,()=>{
   for(let j of [-1,1]){
    lancet(w,j*1.47,9.57,0,.865,2.32,j===-1);
    lancet(w,j*1.47,15.26,0,1.18,3.46,true,true);
    lancet(w,j*1.47,22.41,0,1.14,3.51,j===-1,true);
   }
   g.box(0,18.2,.06,.81,21.32,.63,C.stone);
   for(let h of [10.4,16.1,21.45,27.25])g.box(0,h,.06,1.12,.273,.96,C.pale);
  });
 }
 for(let h of [8.27,13.11,19.98]){
  g.box(0,h,z,width+.63,.285,d+.65,C.pale);
  g.box(0,h+.276,z,width+.39,.267,d+.39,C.shadow);
 }
 g.box(0,28.71,z,21.81,.553,14.32,C.pale);
 g.box(0,29.04,z,22.44,.23,14.61,C.shadow);
 hipped(w,0,29.12,z,22.84,14.86,7.47,.62);
 for(let j of [-1,0,1]) {
  let x=j*4.72;
  g.box(x,30.67,-.19,2.621,3.23,2.625,C.stone);
  gable(w,x,32.23,-.02,2.56,2.58,2.27,{frame:false,spire:true,wall:C.stone});
  lancet(w,x,29.57,1.135,1.229,2.2,j!==0,true,.34);
  for(let s of [-1,1])g.box(x+s*1.14,30.69,1.144,.25,3.12,.28,C.pale);
 }
 bellFrame(w);
 for(let x of [-7.07,-2.36,2.36,7.07]){
  g.box(x,29.813,1.11,.596,1.77,.823,C.pale);
  g.cyl(x,31.495,1.11,.582,.025,1.86,C.slate,M.slate,6);
 }
 // A cluster of roof lanterns and the asymmetric royal donjon.
 g.at(-4.18,0,-9.13,0,()=>{
  g.box(0,32,0,9.26,10.97,8.43,C.stone);
  for(let j=0;j<4;j++)g.at(0,0,0,j*PI/2,()=>{
   let d=j%2?4.637:4.224;
   for(let x of [-2.47,-1.21,0,1.21,2.47])lancet(w,x,34.27,d,.742,2.19,(j+Math.floor(x))%3!==0);
   battlement(w,j%2?8.94:9.74,37.509,d,.594);
   for(let x of [-3.36,3.36])g.box(x,34.07,d,.474,6.01,.518,C.pale);
  });
  for(let h of [33.615,37.3])g.box(0,h,0,9.77,.292,8.99,C.pale);
  g.box(0,39.14,0,6.59,3.3,6.32,C.stone);
  for(let j=0;j<4;j++)g.at(0,0,0,j*PI/2,()=>{
    for(let x of [-1.82,0,1.82])lancet(w,x,38.55,j%2?3.309:3.168,1,1.96,true,true);
  });
  hipped(w,0,40.76,0,7.94,7.61,7.3,.19);
  w.pennant(0,47.97,0,3.95,5.86);
  for(let x of [-4.24,4.24])for(let z of [-3.99,3.99]){
   g.cyl(x,36.22,z,.842,1.127,5.13,C.stone,M.stone,12);
   g.cyl(x,38.77,z,1.249,1.212,.28,C.pale,M.stone,12);
   g.at(x,38.9,z,0,()=>roofSpire(w,0,1.36,4.06));
  }
 });
 roundTower(w,-10.15,.16,3.281,31.24,{roof:11.2,flag:3.6,rich:true,banner:true,windowRows:4,tier:true});
 roundTower(w,10.08,.049,2.865,27.72,{roof:9.93,rich:true,banner:true,windowRows:4});
 roundTower(w,9.31,-10.97,3.631,33.78,{roof:10.14,rich:true,flag:3.78,tier:true,windowRows:4});
 roundTower(w,-10.585,-11.44,2.87,27.1,{roof:8.575,windowRows:3});
 chimney(w,5.15,32,-8.13,6.3);
 chimney(w,6.62,31.32,-8.13,6.36,.85);
 g.box(0,7.529,1.99,6.97,.29,2.14,0xa79886,M.pave);
}
function cottage(w,x,z,a,width,d,y,height,style=0){
 const g=w.g;
 g.at(x,y,z,a,()=>{
  g.box(0,height*.5,0,width,height,d,style?0xb39169:0xd9bb83,M.plaster);
  g.box(0,1.42,0,width+.12,2.85,d+.12,C.stone,M.stone);
  let n=Math.round(width/1.78);
  for(let s of [-1,1]){
   g.at(0,0,0,s===1?0:PI,()=>{
    let z=d*.5+.07;
    for(let i=0;i<=n;i++){
     let x=(i-n/2)*width/n;
     g.box(x,height*.5,z,.155,height,.154,C.dark,M.oak);
     if(i<n&&height>4.37){
      if(i%2===0)lancet(w,x+width/n/2,3.591,z,.77,1.11,s===1);
      else {
       g.beam([x,2.93,z],[x+width/n,height-.08,z],.125,.135,C.oak,M.oak);
       g.beam([x+width/n,2.93,z],[x,height-.08,z],.122,.13,C.oak,M.oak);
      }
     }
    }
    for(let h of [2.91,height-.09])g.box(0,h,z,width+.27,.19,.17,C.dark,M.oak);
    door(w,0,0,z+.06,1.37,2.38,false);
    w.torch(width*.33,2.17,z+.4,.81,true,6.1);
   });
   g.box(s*width*.5,height-.09,0,.14,.19,d+.28,C.dark,M.oak);
   for(let zz of [-.25,.25])g.at(s*(width*.5+.078),0,d*zz,s*PI/2,()=>{
    lancet(w,0,1.08,0,.71,1.25,s===1);
    if(height>4.5)lancet(w,0,3.53,0,.78,1.24,s===-1);
   });
  }
  gable(w,0,height,0,width+.23,d+.18,width*.585,{roof:style?0x6b5144:C.slate});
  chimney(w,width*.21,height+.028,-.18*d,width*.58,.81,style===1);
 });
}
export function fortress(w){
 const outer=[[-17.4,16.86],[-26.55,7.84],[-26.55,-8.4],[-15.6,-18.76],[15.65,-18.76],[26.62,-8.41],[26.62,8.26]];
 w.section('ramparts',()=>{
  for(let i=0;i<outer.length-1;i++)curtain(w,outer[i+1],outer[i],i===3?16.8:14.46);
  const config=[[3.22,20.73,8.63,3.22],[3.3,18.83,0,3.64],[3.38,21.53,8.77,0],[3.56,22.27,0,3.49],[3.5,20.86,8.9,2.79],[3.57,19.95,0,3.65]];
  for(let i=0;i<6;i++){
   const [r,top,roof,flag]=config[i];
   roundTower(w,...outer[i],r,top,{roof,flag,banner:i!==3,windowRows:2,rich:i===0});
  }
  roundTower(w,-.92,-18.88,3.46,21.25,{roof:7.28,banner:true,windowRows:2});
 });
 w.section('gate and bridge',()=>gatehouse(w));
 w.section('donjon and spires',()=>keep(w));
 w.section('inner ward',()=>{
  cottage(w,-20.63,1.96,1.3,6.94,6.48,floorY,5.45,1);
  cottage(w,-19.29,-6.27,1.41,5.98,5.82,floorY,5.27);
  cottage(w,20.65,-1.05,-1.49,6.86,5.36,floorY,5.88);
  cottage(w,18.72,-8.46,-1.96,5.35,5.7,floorY,5.29,1);
  cottage(w,-18.6,9.49,.7,4.68,4.21,floorY,4.97,0);
 });
}
