import {M,C} from './mesh.js';
import {PI,TAU,random,floor,cos,sin,atan2,abs,hypot,tint,mix,max} from './math.js';

export function lancet(w,x,y,z,width=.9,h=2.2,lit=true,rich=false,point=.26){
 const g=w.g,T=rich?.17:.118,d=rich?.24:.18,c=rich?C.pale:0xaca698;
 g.panel(x,y-.055,z+.012,width+T*.7,h+.14,0x302727,M.black,8,point);
 g.arch(x,y,z+.04,width,h,T,d,c,M.stone,rich?9:6,point);
 g.panel(x,y+.08,z+.026,width-.143,h-.184,lit?(rich?0xffb76c:0xf7a451):0x272627,lit?(rich?M.glass:M.glow):M.black,8,point);
 g.box(x,y-.055,z+.094,width+T*3.2,.14,d+.19,c,M.stone);
 if(width>.7){
  g.box(x,y+h*.39,z+.064,.075,h*.78,.095,C.shadow,M.stone);
  g.box(x,y+h*.57,z+.068,width,.062,.09,C.shadow,M.stone);
 }
 if(rich){
  g.box(x,y+h*.19,z+.067,width,.05,.092,C.iron,M.iron);
  for(let s of [-1,1]){
   g.rod([x,y+h*.55,z+.091],[x+s*width*.37,y+h*.76,z+.091],.036,C.shadow,M.stone,5);
   g.box(x+s*(width+T)*.5,y+h-width*.61,z+.074,T*1.45,.14,.28,C.pale,M.stone);
  }
  g.torus(x,y+h*.804,z+.071,width*.14,.045,C.pale,M.stone,10,4);
  if(lit)w.light(g.point(x,y+h*.48,z+.32),width*1.45,2.1,.55,.08);
 }
}
export function arrowWindow(w,x,y,z,l=false){
 const g=w.g;
 g.box(x,y,z+.06,.45,1.3,.12,0x817c71,M.stone,31);
 g.box(x,y,z+.128,.164,1.09,.028,l?0xffb363:0x2f2318,l?M.glow:M.black);
 g.box(x,y+.132,z+.133,.38,.146,.025,l?0xffaa46:0x33261c,l?M.glow:M.black);
 for(let s of [-1,1])g.box(x,y+s*.68,z+.094,.66,.13,.24,0xbbaf96,M.stone);
}
export function door(w,x,y,z,width=1.7,h=2.96,open=false,stone=C.pale){
 const g=w.g;
 g.arch(x,y,z,width,h,.237,.44,stone,M.stone,9);
 g.panel(x,y,z+.02,width,h,0x211711,M.black);
 if(!open)g.panel(x,y,z+.036,width-.07,h-.067,0x764025,M.oak);
 for(let s of [-1,1]) {
  g.box(x+s*(width*.5+.124),y+.145,z+.05,.43,.29,.54,stone,M.stone);
  g.box(x+s*(width*.5+.124),y+h-width/2-.04,z+.03,.37,.21,.5,stone,M.stone);
  if(!open){
   for(let i=0;i<4;i++)g.box(x+s*width*((i+.5)/8),y+(h-width/2)/2,z+.067,width*.117,h-width/2,.057,0x835034,M.oak);
   for(let pos of [.35,h-width/2-.214])g.box(x+s*width*.33,y+pos,z+.11,width*.34,.089,.04,C.iron,M.iron);
   g.torus(x+s*.16,y+1.18,z+.142,.084,.019,C.brass,M.gold,8,4);
  }
 }
}
export function tapestry(w,x,y,z,width=1.7,h=4.45,enemy=false) {
 const g=w.g;
 g.rod([x-width*.66,y+.035,z],[x+width*.66,y+.035,z],.062,C.brass,M.gold,7);
 for(let s of [-1,1]){
  g.ball(x+s*width*.66,y+.035,z,.097,.097,.097,C.gold,M.gold,6,4);
  g.beam([x+s*width*.39,y,z],[x+s*width*.39,y+.08,z-.47],.056,.052,C.iron,M.iron);
 }
 const n=12;
 function pt(i,b){
  let f=i/n;
  return [x+(f-.5)*width,y-b*(h-width*.35*abs(2*f-1)),z+.12*b+.038*cos(f*TAU*3)+.019*sin(f*TAU*6+b)];
 }
 for(let i=0;i<n;i++)g.quad(pt(i,1),pt(i+1,1),pt(i+1,0),pt(i,0),0xffffff,enemy?M.enemy:M.banner,[[i/n,0],[(i+1)/n,0],[(i+1)/n,1],[i/n,1]]);
}
export function chimney(w,x,y,z,h=3.7,s=1,smoke=true){
 const g=w.g;
 g.at(x,y,z,0,()=>{
  g.box(0,h/2,0,.96,h,.84,0x8f7058,M.stone);
  for(let i=0;i<3;i++)g.box(0,h-.52+i*.21,0,1.02+i*.09,.17,.95+i*.085,C.pale,M.stone);
  g.box(0,h,0,.91,.125,.71,0x231718,M.black);
  if(smoke)w.smoke(g.point(0,h,0),.94*s,.6);
 },s);
}
export function gable(w,x,y,z,width,d,h,opts={}){
 const {roof=C.slate,trim=C.ridge,wall=0xc4ab85,frame=true,spire=false}=opts;
 const g=w.g;
 g.at(x,y,z,0,()=>{
  const l=width*.5+(.34),z1=d*.5+.235;
  for(let s of [-1,1]){
   let a=[-l,y*0,s*z1],b=[0,h,s*z1],c=[l,0,s*z1];
   if(s===1)g.tri(a,c,b,wall,M.plaster);else g.tri(c,a,b,wall,M.plaster);
   let dz=z1*s;
   if(frame) {
    g.box(0,h*.48,dz,.17,h,.18,C.dark,M.oak);
    g.box(0,.11,dz,l*2,.21,.18,C.oak,M.oak);
    for(let j of [-1,1])g.beam([0,.17,dz],[j*l*.65,h*.32,dz],.13,.14,C.dark,M.oak);
   }
   g.beam(a,b,.18,.19,trim,M.iron);g.beam(c,b,.18,.19,trim,M.iron);
   if(spire) {
    g.cyl(0,h+.56,dz,.106,.021,1.45,C.brass,M.gold,7);
    g.ball(0,h+.72,dz,.147,.16,.147,C.gold,M.gold,6,4);
   }
   const e=s*l;
   let v0=[e,0,-s*z1],v1=[e,0,s*z1],v2=[0,h,s*z1],v3=[0,h,-s*z1];
   g.face(v1,v0,v3,v2,roof,M.slate);
   g.box(e,-.02,0,.16,.18,z1*2+.08,trim,M.iron);
  }
  g.box(0,h,0,.217,.24,z1*2+.28,trim,M.iron);
 });
}
export function hipped(w,x,y,z,width,d,h,ratio=.62,col=C.slate){
 const g=w.g;
 g.at(x,y,z,0,()=>{
  let a=width/2,b=d/2,c=a*ratio;
  for(let s of [-1,1]){
   const A=[-a*s,0,b*s],B=[a*s,0,b*s],D=[-c*s,h,0],E=[c*s,h,0];
   g.quad(A,B,E,D,col,M.slate,[[0,0],[width,0],[a+c,hypot(b,h)],[a-c,hypot(b,h)]]);
   g.tri(B,[a*s,0,-b*s],E,col,M.slate,[[0,0],[d,0],[b,hypot(a-c,h)]]);
   g.beam(A,D,.18,.18,C.ridge,M.iron);g.beam(B,E,.18,.18,C.ridge,M.iron);
   g.box(0,0,s*b,width+.13,.19,.19,C.ridge,M.iron);
   g.box(a*s,0,0,.19,.19,d,C.ridge,M.iron);
  }
  g.box(0,h,0,2*c+.5,.23,.24,C.ridge,M.iron);
 });
}
export function roofSpire(w,y,r,h,flag=0,kind=0){
 const g=w.g,n=24;
 function course(a,b,ra,rb,c,m){g.cyl(0,y+h*(a+b)*.5,0,ra*r,rb*r,h*(b-a),c,m,n,false)}
 const tier=kind===1;
 course(-.038,.012,1,1.03,C.ridge,M.iron);
 course(0,.115,1.04,.83,C.slate,M.slate);
 course(.108,.136,.86,.85,C.ridge,M.iron);
 course(.13,.52,.846,tier?.413:.417,C.slate,M.slate);
 let u=.52;
 if(tier){
  course(.50,.542,.44,.42,C.ridge,M.iron);
  course(.54,.69,.345,.345,C.pale,M.stone);
  for(let i=0;i<8;i++)g.at(0,0,0,TAU*i/8,()=>lancet(w,0,y+h*.54,r*.339,r*.236,h*.132,i%3!==0));
  course(.68,.717,.40,.48,C.ridge,M.iron);
  u=.715;
 }
 course(u,1.,tier?.49:.428,.034,C.slate,M.slate);
 for(let i=0;i<10;i++) {
  g.at(0,0,0,TAU*i/10,()=>{
   let q=max(.034,.013*r);
   g.beam([0,y+.13*h,.85*r],[0,y+.52*h,.421*r],q,q,0x778695,M.iron);
   g.beam([0,y+u*h,(tier?.49:.43)*r],[0,y+h,.034*r],q*.84,q*.84,0x6a7180,M.iron);
  });
 }
 g.cyl(0,y+h+.22,0,.147,.025,1,C.brass,M.gold,8);
 g.ball(0,y+h+.14,0,.196,.218,.196,C.gold,M.gold,8,5);
 if(flag)w.pennant(0,y+h+.17,0,flag*.79,flag,false);
}
export function roundTower(w,x,z,r,top,options={}){
 const {roof=0,flag=0,start=6.25,rich=false,banner=false,windowRows=2,tier=false,chim=false,drum=false}=options;
 const g=w.g;
 const n=r<2.4?16:24;
 const seed=random(Math.floor(abs(x*573+z*349)));
 g.at(x,0,z,0,()=>{
  const h=top-start;
  function course(y,h,a,b=a,c=C.stone,m=M.stone){g.cyl(0,y,0,a,b,h,c,m,n)}
  if(h>6&&start>5&&x*x+z*z>17.1**2){
   // Stepped ashlar footing. Its toe is embedded in the rock at the moat.
   const a=r*1.126;
   course((start-.933)/2,start+1.064,r*1.208,a,0x766f60);
   course(3.046,.361,r*1.218,r*1.182,0x918670);
   course(5.701,.282,r*1.174,r*1.174,0x99917c);
   course(5.912,.147,r*1.199,r*1.189,0xb2a383);
  }
  course(start+h/2,h,r,r,C.stone);
  if(h>6) {
   course(start+.66,1.78,r*1.165,r,0x8f8e86);
   course(start+1.64,.26,r+.187,r+.174,C.pale);
  }
  for(let i=0;i<windowRows;i++){
   let y=mix(start+2.05,top-3.3,windowRows===1?1:i/(windowRows-1));
   let count=r<2.4?6:8;
   let maxH=Math.min(2.53,(h-1.15)/(windowRows+1)*.71);
   if(maxH<1.1)continue;
   for(let k=0;k<count;k++){
    if(banner&&k===0)continue;
    g.at(0,0,0,k*TAU/count,()=>{
     const lit=seed()<.55;
     if(i===windowRows-1&&r>1.32)lancet(w,0,y,r-.002,Math.min(.91,r*.32),maxH,lit,rich,.19);
     else arrowWindow(w,0,y+.7,r,lit&&i>0);
    });
   }
   if(i>0)course(y-.41,.142,r+.08,r+.086,0xb8b5af);
  }
  if(banner)tapestry(w,0,top-1.08,r+.239,Math.min(2.14,r*.7),Math.min(6.4,h*.62));
  const count=r>2.2?14:10;
  course(top-1.15,.18,r+.18,r+.12,C.pale);
  course(top-.685,.59,r,r+.274,C.stone);
  for(let i=0;i<count;i++)g.at(0,0,0,i*TAU/count,()=>{
   g.box(0,top-.62,r+.12,Math.min(r*.24,.45),.88,.46,C.stone);
   g.box(0,top-.34,r+.23,Math.min(r*.29,.61),.31,.49,C.pale);
  });
  course(top-.105,.36,r+.44,r+.42,0xc4bca9);
  if(roof){
   course(top+.145,.273,r+.309,r+.33,C.shadow);
   roofSpire(w,top+.27,r+.72,roof,flag,tier?1:0);
   if(chim)chimney(w,r*.46,top,r*.42,3.6,.7);
   if(r>=2.5){
    for(let i=0;i<4;i++)g.at(0,0,0,TAU*i/4,()=>{
     const p=(r+.69)*.789;
     g.box(0,top+1.27,p-.467,1.14,1.34,1.02,C.stone,M.stone);
     lancet(w,0,top+.83,p+.058,.518,.88,i!==2,false,0);
     gable(w,0,top+1.9,p-.49,.86,1.19,.94,{wall:C.stone,frame:false});
    });
   }
  }else{
   course(top+.22,.44,r+.38,r+.38,C.stone);
   course(top+.45,.16,r+.43,r+.43,C.pale);
   course(top+.54,.035,r-.03,r-.03,0x897a68,M.pave);
   for(let i=0;i<count;i++)g.at(0,0,0,i*TAU/count,()=>{
    const d=TAU*(r+.11)/count*.57;
    w.coping(()=>{
     g.box(0,top+.739,r+.121,d,.468,.607,0x9d998e);
     g.box(0,top+1.19,r+.121,d-.009,.435,.594,0xa7a399);
     if(i%3===1)arrowWindowSmall(g,top+1.04,r+.43);
    },()=>g.box(0,top+1.473,r+.121,d+.091,.139,.702,C.pale));
   });
   if(flag)w.pennant(0,top+.56,0,flag*1.33,flag);
   w.torch(.42*r,top+2.27,.34*r,.93,false,9);
   if(r>2.3)w.person('guard',x>25&&z>8?r*.244:-r*.41,top+.55,r*.38,seed(-.9,.9),'watch');
  }
 });
}
function arrowWindowSmall(g,y,z){g.box(0,y,z,.088,.514,.034,0x292321,M.black)}
export function battlement(w,l,y,z,depth=1.12,merlons=true){
 const g=w.g;
 g.box(0,y-.13,z,l,.28,depth+.31,C.pale);
 g.box(0,y+.25,z,l,.58,depth,C.stone);
 g.box(0,y+.55,z,l,.105,depth+.063,C.pale);
 let n=Math.round(l/1.48);
 for(let i=0;i<n;i++){
  let x=(i+.5-n/2)*l/n;
  if(merlons){
   w.coping(()=>g.box(x,y+.986,z,l/n*.54,.83,depth,C.stone),
    ()=>g.box(x,y+1.437,z,l/n*.59,.137,depth+.094,C.pale));
  }
  g.box(x,y-.58,z-.019,.424,.648,depth-.067,C.stone);
  g.box(x,y-.832,z-.11,.36,.45,depth-.05,0x9f9682);
 }
}
