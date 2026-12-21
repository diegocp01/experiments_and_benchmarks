// The SUV switches renderers at the camera boundary. Sample the same
// sheet metal and bent laminate in either view, including the cowl.
import {hoodPoint,windshield} from '../cabin/shell.js';
import {S,TAU,PI,clamp,mix,smooth,seq,add,lerp3,rubber,black,alum,steel,graphite,head,running,signal} from './form.js';

export function frontGlass(u,v,d=0){
  const q=windshield(.5+.5*u,v);
  q[2]-=d;
  return q;
}

export function playerSheet({width,belt,Z}){
  const join=1.017*.821/width(-Z,1);
  const bonnet=(u,v)=>{
    const t=clamp((Math.abs(u)-join)/(1-join));
    const rail=mix(-Z,-1.073,v);
    const w=1.017*(.821+.028*v);
    const x=Math.abs(u)<=join?u*w/join:Math.sign(u)*mix(w,width(rail,1),t);
    const q=hoodPoint(x,v);
    if(t>0){
      q[1]=mix(q[1],belt(rail),smooth(0,1,t));
      q[2]=mix(q[2],rail,t*t);
    }
    return q;
  };
  return {join,bonnet};
}

export function cowl(g,sheet){
  const {bonnet}=sheet;
  const channel=(u,v)=>{
    const x=2*u-1;
    const q=lerp3(bonnet(x,1),frontGlass(x,0),v);
    q[1]-=.034*Math.sin(v*Math.PI);
    return q;
  };
  g.patch(38,6,rubber,channel,true);
  g.tube(seq(26,t=>channel(t,.79)),.007,black,6);
  for(const side of [-1,1]){
    const x=.695*side;
    const hinge=[x,1.068,-1.235+.20*x*x];
    const below=add(hinge,[0,-.053,0]);
    g.tube([below,hinge,add(hinge,[0,.008,0])],[.021,.021,.013],graphite,12,true);
    g.tube([hinge,add(hinge,[0,.012,0])],.009,alum,6,true);
    const blade=(t,h)=>{
      const x=side*mix(.064,.732,t);
      return [x,1.087+h+.005*t-.008*x*x,-1.193+.219*x*x+.005*t];
    };
    g.tube(seq(14,t=>blade(t,-.007)),.0042,rubber,5);
    g.tube(seq(14,t=>blade(t,.001)),.0056,black,6);
    g.tube(seq(14,t=>blade(t,.006)),.00155,alum,4);
    const center=blade(.49,.004);
    g.tube([hinge,[x*.92,1.088,-1.167],[side*.548,1.095,-1.178],center],.0065,black,7);
    g.box(center,[.077,.017,.021],rubber,.004);
    for(const t of [.02,.25,.736,.981])g.box(blade(t,.001),[.016,.013,.017],black);
    for(let j=0;j<19;j++){
      const station=.5+side*(.059+.0147*j);
      g.tube([channel(station,.29),channel(station,.65)],.0032,[S.RUBBER,0x101112],4);
    }
  }
}

const bright=[S.CHROME,0xd6d7d5],satin=[S.CHROME,0x797c7d];
const bezel=[S.LAMP_CASE,0x14171c],tint=[S.LENS,0x343e47];

// The grille bars are pressed over a recessed perforated screen. Dark
// returns are visible at an angle and underneath a folded leading lip.
export function playerGrille(g,f){
  const bar=[S.RUBBER,0x1b1d20],edge=[S.RIM,0x5e6062];
  for(let i=0;i<13;i++){
    const x=(i-6)*.145;
    const points=(u,v)=>{
      const arch=Math.sin(PI*v);
      const slope=.009*arch;
      const x0=x*(.978+.013*arch);
      return f(x0+.017*(u-.5),.049+.902*v,.026+slope+.007*Math.sin(PI*u));
    };
    g.patch(3,9,bar,points,true);
    g.patch(1,9,graphite,(u,v)=>f(x*(.978+.013*Math.sin(PI*v))+(u-.513)*.005,
      .049+.902*v,.033+.009*Math.sin(PI*v)),true);
  }
  for(let i=0;i<5;i++){
    const y=.167+i*.164;
    g.patch(17,3,bar,(u,v)=>f(1.86*(u-.5),y+.057*v,.031+.019*Math.sin(PI*v)),true);
    g.patch(17,1,edge,(u,v)=>f(1.86*(u-.5),y+.039+.007*v,.048),true);
  }
  const chamfer=(a,v,d)=>{
    const r=1.+(v-.5)*.069;
    const shape=t=>Math.sign(t)*Math.abs(t)**.334;
    const u=shape(Math.cos(a))*r;
    return f(u,.5+.485*shape(Math.sin(a))*r,d);
  };
  g.patch(64,4,bar,(u,v)=>chamfer(u*TAU,v,.025+.024*Math.sin(PI*v)));
  g.tube(seq(64,t=>chamfer(TAU*t,.451,.049)),.0031,edge,5);
  // Radar fairing and camera recess sit flush under the enamel medallion.
  g.patch(7,5,black,(u,v)=>f((u-.5)*.213,.217+.561*v,.051),true);
  const camera=f(0,.281,.057);
  g.tube([camera,add(camera,[0,0,-.009])],.015,graphite,11,true);
  g.oval(add(camera,[0,0,-.009]),[.011,.011,.005],tint,9,5);
}

// Each projector has its own convex lens, retaining clips and reflector.
// The two outboard modules can remain illuminated after an offset hit.
export function projector(g,q,s,index){
  const radius=[.035,.041,.036][index],skew=s*(.138+.075*index);
  const pt=(a,r,d)=>{
    const x=radius*r*Math.cos(a);
    return add(q,[x,radius*r*Math.sin(a),x*skew-d]);
  };
  const profile=(mat,r0,r1,d0,d1,n=20)=>g.patch(n,1,mat,
    (u,v)=>pt(TAU*u,mix(r0,r1,v),mix(d0,d1,v)));
  profile(bezel,1.068,1.273,.006,-.018);
  profile(satin,1.025,1.083,.012,.007);
  profile(bright,.941,1.027,.011,.013);
  profile(tint,.622,.96,.005,.012);
  for(let i=0;i<11;i++){
    const a=TAU*i/11;
    g.patch(2,1,i%2?bright:alum,(u,v)=>pt(a+.098+.369*u,.685+.193*v,.009+.003*v));
  }
  const core=index===1?.653:.567;
  g.patch(20,4,head,(u,v)=>pt(TAU*u,core*v,.019-.009*v*v));
  profile(running,core,.689,.01,.007);
  for(let i=0;i<3;i++){
    const a=TAU*(i+.47)/3;
    g.patch(3,1,graphite,(u,v)=>pt(a+.156*u,1.091+.139*v,.012-.013*v));
  }
  g.tube(seq(14,t=>pt(.231+2.36*t,.817,.013)),.0013,bright,4);
}

export function lightGuide(g,f,s){
  const top=t=>.79+.073*Math.sin(PI*t);
  const bottom=t=>.097+.013*Math.cos(PI*t);
  // A black rubber gutter separates the polycarbonate shell from the fender.
  for(const edge of [0,1]){
    g.tube(seq(20,u=>f(u,edge,.025)),.0069,bezel,6);
    g.tube(seq(20,u=>f(u,edge?.97:.022,.03)),.0027,satin,5);
  }
  for(const t of [.008,.943])g.tube(seq(9,v=>f(t,v,.023)),.006,bezel,5);
  const strip=(a,b,path,width,depth,mat,n=10)=>{
    g.patch(n,1,mat,(u,v)=>{
      const t=mix(a,b,u);
      return f(t,path(t)+width*v,depth);
    },s>0);
  };
  strip(.028,.931,top,.103,.032,bright,17);
  strip(.066,.909,top,.027,.037,running,17);
  strip(.067,.865,bottom,.071,.034,satin);
  strip(.081,.858,bottom,.019,.036,running);
  g.patch(3,3,signal,(u,v)=>f(.803+.114*u+.037*v,.192+.565*v,.039),s>0);
  for(let j=0;j<5;j++){
    g.patch(1,3,alum,(u,v)=>f(.805+.022*j+.005*u+.037*v,.194+.561*v,.042),s>0);
  }
  const bolts=[f(.048,.443,.034),f(.777,.197,.037)];
  for(const q of bolts){
    g.tube([q,add(q,[0,0,-.003])],.005,alum,6,true);
    g.tube([add(q,[-.002,0,-.004]),add(q,[.002,0,-.004])],.0007,black,3);
  }
}

export function lowerGuide(g,f,s){
  g.patch(13,3,bezel,(u,v)=>f(.027+.941*u,.778+.237*v,.052),s>0);
  g.patch(13,2,tint,(u,v)=>f(.047+.883*u,.818+.15*v,.056),s>0);
  for(let i=0;i<17;i++){
    const t=.061+.051*i;
    for(const y of [.839,.901])g.patch(1,1,running,(u,v)=>f(t+.042*u,y+.046*v,.061),s>0);
  }
  g.tube(seq(12,t=>f(.054+.876*t,.824,.063)),.0025,satin,5);
}

// Same vertical capsule and four-point compass as the steering wheel.
export function compass(g,x,y,z,s,r){
  const at=(u,v,d)=>[x+u*r,y+v*r,z+s*d];
  const arc=(k,scale,d)=>{
    const upper=k<=12;
    const a=(upper?k:k-13)*PI/12+(upper?0:PI);
    return at(.558*scale*Math.cos(a),.557*scale*Math.sin(a)+(upper?.541:-.541),d);
  };
  const n=26;
  const rim=(mat,r0,r1,d0,d1)=>g.patch(n,1,mat,(u,v,k)=>arc(k%n,mix(r0,r1,v),mix(d0,d1,v)),s>0);
  rim(satin,.976,1.,-.014,.012);
  rim(bright,1.,.947,.012,.017);
  rim(alum,.947,.814,.017,.018);
  const enamel=[S.GLOSS,0x10171e];
  g.patch(n,3,enamel,(u,v,k)=>lerp3(at(0,0,.022),arc(k%n,.819,.018),v),s>0);
  const mid=at(0,0,.029);
  for(const t of [-1,1]){
    const p=at(.253*t,0,.022),cap=at(.392*t,0,.021);
    g.quad(at(0,.814,.022),mid,p,p,t>0?bright:alum);
    g.quad(at(0,-.814,.022),mid,p,p,t<0?bright:alum);
    g.quad(at(0,.119,.022),mid,cap,cap,steel);
    g.quad(at(0,-.119,.022),mid,cap,cap,satin);
  }
}
