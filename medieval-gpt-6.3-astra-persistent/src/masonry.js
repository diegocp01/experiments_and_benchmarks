import {ridge,slateCone,slatePlane,blindRose,finial,fascia} from './roofs.js';
import {M,C} from './mesh.js';
import {PI,TAU,random,hash,floor,cos,sin,atan2,abs,hypot,tint,mix,max,unit,cross,sub,smooth} from './math.js';

export function lancet(w,x,y,z,width=.9,h=2.2,lit=true,rich=false,point=.26){
 const g=w.g,T=rich?.17:.118,d=rich?.308:.237,c=rich?C.pale:0xafa698;
 const world=g.point(x,y,z);
 const seed=hash(Math.floor(world[0]*445),Math.floor(world[1]*839),Math.floor(world[2]*333));
 const tinting=seed<.162?.61:seed<.396?.787:seed<.874?.964:1.092;
 const colour=tint(rich?0xffe4b9:0xffd093,tinting,tinting*(.922+.08*seed),tinting);
 g.panel(x,y-.055,z+.012,width+T*.7,h+.14,0x302727,M.black,8,point);
 g.arch(x,y,z+.081,width,h,T,d,c,M.stone,rich?13:9,point);
 g.panel(x,y+.051,z+.037,width-.086,h-.127,lit?colour:0xa9b5cc,lit?M.glass:M.unlit,11,point);
 g.bevel(x,y-.055,z+.121,width+T*3.2,.14,d+.19,c,M.rock,.017);
 g.bevel(x,y-.148,z+.124,width+T*2.11,.078,d+.111,tint(c,.726),M.rock,.013);
 // Shadowed inner jamb and limestone return at the glass.
 const end=h-.5*width*(1+point);
 for(let s of [-1,1]){
  g.bevel(x+s*(width*.5-.012),y+end*.5,z+.091,.068,end,.123,tint(c,.618),M.rock,.008);
  if(rich||h>1.48){
   g.cyl(x+s*(width*.5+.039),y+end*.5,z+d*.5+.082,.043,.043,end,tint(c,.85),M.rock,9);
   for(let level of [.079,end-.077])g.bevel(x+s*(width*.5+.042),y+level,z+d*.5+.056,.15,.111,.176,c,M.rock,.015);
  }
 }
 if(width>.7){
  g.bevel(x,y+h*.39,z+.124,.077,h*.78,.159,C.shadow,M.rock,.01);
  g.bevel(x,y+h*.57,z+.123,width,.076,.129,C.shadow,M.rock,.007);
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
 const g=w.g,base=0xa29683;
 g.at(x,y,z,0,()=>{
  // Splayed reveals meet a slit set behind the lip. The dark backing
  // prevents the pale wall texture showing through from the other side.
  g.box(0,0,.039,.453,1.329,.079,0x291f1a,M.black,31);
  if(l){
   g.box(0,0,.084,.093,1.167,.008,0xd79349,M.glow);
   g.box(0,.132,.085,.347,.078,.01,0xb57b40,M.glow);
  }
  for(let s of [-1,1]){
   g.bevel(0,s*.666,.113,.689,.153,.282,tint(base,s>0?1.166:.867),M.rock,.015);
   for(let j of [-1,1]){
    const a=j<0?-.579:.214,b=j<0?.054:.581;
    g.bevel(s*.178,(a+b)/2,.131,.211,b-a,.202,tint(base,.961+.061*s*j),M.rock,.019,.536);
    g.at(.066*s,(a+b)/2,.142,-s*.24,()=>g.box(0,0,0,.033,b-a,.125,0x584d40,M.rock));
   }
   g.bevel(s*.249,.132,.127,.102,.158,.187,tint(base,.821),M.rock,.009);
  }
 });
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
 const p=g.point(x,y,z),seed=hash(Math.round(76*p[0]),Math.round(182*p[2]),Math.round(123*p[1]));
 const n=40,m=26,weight=mix(.76,1.,seed);
 const tabs=width>2.01?9:7;
 const point=(u,v)=>{
  const down=1.-v,arch=1.-abs(2*u-1);
  const gap=sin((tabs-1)*PI*u)**2;
  const phi=seed*TAU;
  const drain=.027*gap*(1.-down*.741);
  const tuck=.023*cos((tabs-1)*TAU*u+.771*down)*Math.exp(-5.23*down);
  const fold=TAU*(u*3.281+.123*sin(6.37*u+phi+4.87*down)+.161*down);
  const billow=(.132+.041*cos(2.1*phi+down*3.74))*down;
  const warp=(.017+.017*down)*sin(fold)+.014*sin(fold*1.76+phi)+.0068*cos(fold*3.54+.619*phi);
  const hem=.039*cos(4*fold+.751*phi)+.026*sin(5.37*fold)*sin(fold);
  return [x+width*((u-.5)*(1.-.054*sin(PI*down))+.029*down*down*sin(phi+1.83*down)),
   y-.084-drain-down*(h-.078-width*.32*(1-arch))+.059*down*warp+hem*.214*down**6,
   z+billow+width*weight*(tuck+warp*(.18+.82*smooth(0,.23,down)))+.022];
 };
 g.room((n+1)*(m+1));
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m;
  const du=sub(point(u+.001,v),point(u-.001,v)),dv=sub(point(u,v+.001),point(u,v-.001));
  const k=g.vertex(point(u,v),unit(cross(du,dv)),[u,v],tint(0xfff7ec,.911+.083*seed),enemy?M.standard:M.hanging);
  if(i&&j){const a=k-n-2;g.indices.push(a,a+1,k,a,k,k-1)}
 }
 for(let i=0;i<tabs;i++){
  const u=(i+.134)/(tabs-.732),t=point(u,1);
  // Doubled leather loops take the load at the rail.
  const X=t[0],w=.037*width;
  for(let s of [-1,1]){
   g.beam([X,y+.026,z+.061*s],[X,t[1]-.046,t[2]+s*.009],w,.018,0x60331e,M.leather);
  }
  g.tilt(X,y+.036,z,0,PI/2,()=>g.cyl(0,0,0,.071,.071,w,0x613720,M.leather,9,false));
  g.ball(X,t[1]-.023,t[2]+.018,.012,.013,.008,C.brass,M.gold,6,4);
 }
}
export function chimney(w,x,y,z,h=3.7,s=1,smoke=true){
 const g=w.g;
 g.at(x,y,z,0,()=>{
  g.box(0,h/2,0,.96,h,.84,0x8f7058,M.stone);
  g.bevel(0,h-.714,0,1.066,.067,.98,0x948574,M.rock,.015);
  for(let i=0;i<3;i++)g.box(0,h-.52+i*.21,0,1.02+i*.09,.17,.95+i*.085,C.pale,M.stone);
  g.box(0,h,0,.91,.125,.71,0x231718,M.black);
  for(const side of [-1,1]){
   g.bevel(0,h+.046,side*.442,1.193,.151,.194,0x675f54,M.rock,.019,.845);
   g.bevel(side*.494,h+.046,0,.203,.141,.713,0x716452,M.rock,.018,.746);
  }
  if(smoke)w.smoke(g.point(0,h,0),.94*s,.6);
 },s);
}
export function gable(w,x,y,z,width,d,h,opts={}){
 const {roof=C.slate,trim=C.ridge,wall=0xc4ab85,frame=true,spire=false}=opts;
 const g=w.g;
 g.at(x,y,z,0,()=>{
  const l=width*.5+(.34),z1=d*.5+.235;
  for(let s of [-1,1]){
   let a=[-l,0,s*z1],b=[0,h,s*z1],c=[l,0,s*z1];
   if(s===1)g.tri(a,c,b,wall,M.plaster);else g.tri(c,a,b,wall,M.plaster);
   let dz=z1*s;
   if(frame) {
    g.box(0,h*.48,dz,.17,h,.18,C.dark,M.oak);
    g.box(0,.11,dz,l*2,.21,.18,C.oak,M.oak);
    for(let j of [-1,1])g.beam([0,.17,dz],[j*l*.65,h*.32,dz],.13,.14,C.dark,M.oak);
   }
   if(!frame&&s>0)blindRose(g,h,l,dz,spire);
   const dressed=spire?0x9b9b91:trim;
   for(let p of [a,c]){
    g.beam(p,b,.18,.19,dressed,spire?M.rock:M.iron);
    g.rod([p[0],.062,p[2]+.051*s],[0,h+.064,dz+.051*s],.059,C.ridge,M.iron,8);
   }
   if(spire) {
    g.cyl(0,h+.56,dz,.106,.021,1.45,C.brass,M.gold,7);
    g.ball(0,h+.72,dz,.147,.16,.147,C.gold,M.gold,6,4);
   }
   const e=s*l;
   let v0=[e,0,-s*z1],v1=[e,0,s*z1],v2=[0,h,s*z1],v3=[0,h,-s*z1];
   g.face(v1,v0,v3,v2,tint(roof,.5),M.slate);
   slatePlane(g,v1,v0,v3,v2,roof);
   g.box(e,-.02,0,.16,.18,z1*2+.08,trim,M.iron);
  }
  ridge(g,[0,h+.049,-z1-.147],[0,h+.049,z1+.147],.126,trim);
 });
}
export function hipped(w,x,y,z,width,d,h,ratio=.62,col=C.slate){
 const g=w.g;
 g.at(x,y,z,0,()=>{
  let a=width/2,b=d/2,c=a*ratio;
  for(let s of [-1,1]){
   const A=[-a*s,0,b*s],B=[a*s,0,b*s],D=[-c*s,h,0],E=[c*s,h,0];
   g.quad(A,B,E,D,tint(col,.507),M.slate,[[0,0],[width,0],[a+c,hypot(b,h)],[a-c,hypot(b,h)]]);
   g.tri(B,[a*s,0,-b*s],E,tint(col,.507),M.slate,[[0,0],[d,0],[b,hypot(a-c,h)]]);
   slatePlane(g,A,B,E,D,col);
   slatePlane(g,B,[a*s,0,-b*s],E,E,col);
   ridge(g,A,D,.123);ridge(g,B,E,.123);
   g.box(0,0,s*b,width+.13,.19,.19,C.ridge,M.iron);
   g.box(a*s,0,0,.19,.19,d,C.ridge,M.iron);
   g.at(0,0,0,s>0?0:PI,()=>fascia(g,width,b));
   g.at(0,0,0,s*PI*.5,()=>fascia(g,d,a));
  }
  ridge(g,[-c-.199,h+.041,0],[c+.199,h+.041,0],.158);
 });
}
export function roofSpire(w,y,r,h,flag=0,kind=0){
 const g=w.g,n=24;
 function course(a,b,ra,rb,c,m){
  const pitched=m===M.slate;
  g.cyl(0,y+h*(a+b)*.5,0,ra*r,rb*r,h*(b-a),pitched?tint(c,.471):c,m,pitched?48:n,false);
  if(pitched)slateCone(g,y+h*a,ra*r,y+h*b,rb*r,c);
 }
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
   let q=max(.038,.018*r);
   g.rod([0,y+.13*h,.85*r+.012],[0,y+.52*h,.421*r+.012],q*.76,0x798794,M.iron,7,q*.62);
   g.rod([0,y+u*h,(tier?.49:.43)*r+.015],[0,y+h,.034*r+.015],q*.632,0x737d82,M.iron,7,q*.483);
  });
 }
 finial(g,y+h,r);
 if(flag)w.pennant(0,y+h+.17,0,flag*.79,flag,false);
}
export function roundTower(w,x,z,r,top,options={}){
 const {roof=0,flag=0,start=6.25,rich=false,banner=false,windowRows=2,tier=false,chim=false,drum=false}=options;
 const g=w.g;
 const n=r<2.4?24:40;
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
     // The east side of the western tower shares the stairwell wall.
     if(k===options.partyWall)return;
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
   const w=Math.min(r*.24,.45);
   g.bevel(0,top-.878,r+.103,.81*w,.389,.354,tint(C.stone,.877),M.rock,.028,.531);
   g.bevel(0,top-.578,r+.168,w,.319,.429,C.stone,M.rock,.017);
   g.bevel(0,top-.34,r+.23,Math.min(r*.29,.61),.31,.49,C.pale,M.rock,.022,.564);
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
     const aged=hash(i,Math.floor(891*x),Math.floor(733*z));
     g.bevel(0,top+.669,r+.121,d,.262,.607,tint(0x9d998e,.913+.157*aged),M.rock,.024,.738);
     const slit=i%3===1,gap=slit?.116:.01;
     for(let s of [-1,1])g.bevel(s*(d+gap)*.25,top+1.101,r+.121,(d-gap)*.5-.006,.594,.594,
      tint(0xa7a399,.857+.178*aged+s*.061),M.rock,.026,.69);
    },()=>g.bevel(0,top+1.477,r+.121,d+.091,.157,.702,tint(C.pale,.931+.104*sin(i*7.41)),M.rock,.026,.71));
   });
   if(flag)w.pennant(0,top+.56,0,flag*1.33,flag);
   w.torch(.42*r,top+2.27,.34*r,.93,false,9);
   if(r>2.3){
    const veteran=x>25&&z>8;
    w.person('guard',veteran?r*.244:-r*.41,top+.55,r*.38,seed(-.9,.9),'watch',{veteran});
   }
  }
 });
}
export function battlement(w,l,y,z,depth=1.12,merlons=true){
 const g=w.g;
 g.bevel(0,y-.13,z,l,.28,depth+.31,C.pale,M.stone,.023,.477);
 g.box(0,y+.25,z,l,.58,depth,C.stone);
 g.bevel(0,y+.52,z,l,.107,depth+.063,C.pale,M.stone,.016,.421);
 let n=Math.round(l/1.48);
 for(let i=0;i<n;i++){
  let x=(i+.5-n/2)*l/n;
  if(merlons){
   const scale=.913+.137*hash(i,Math.floor(l*341));
   w.coping(()=>{
    const wide=l/n*.545;
    g.bevel(x,y+.77,z,wide,.395,depth,tint(0xaea596,scale),M.rock,.031,.663);
    const split=wide*(.514+.153*cos(i*71.5));
    g.bevel(x-wide/2+split/2,y+1.166,z,split-.006,.389,depth,tint(0xb1ad9e,scale*.938),M.rock,.024,.736);
    g.bevel(x+split/2,y+1.166,z,wide-split-.006,.389,depth,tint(0xa6a294,scale),M.rock,.021,.674);
   },()=>g.bevel(x,y+1.437,z,l/n*.593,.153,depth+.094,tint(C.pale,scale),M.rock,.026,.751));
  }
  g.bevel(x,y-.58,z-.019,.424,.648,depth-.067,C.stone,M.rock,.029,.51);
  g.bevel(x,y-.832,z-.11,.36,.45,depth-.05,0x9f9682,M.rock,.024,.642);
 }
}
