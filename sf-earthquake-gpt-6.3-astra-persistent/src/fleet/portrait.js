// Public-domain Vitruvian head adapted by tools/fleet-head.py. This asset
// contributes the face only. Hair, eyes, accessories, bodies and poses below
// are independent and driven by the occupants and their vehicle.
import {sculpt,hairline} from './face.js';
import {S,PI,TAU,add,mul,seq} from './form.js';

const cap=[S.CAP,0x363c42],glass=[S.LENS,0x1e2429],shades=[S.LENS,0x32302d];

function coiffure(g,o,size,index,detail){
  const p=(x,y,z)=>add(o,mul([x,y,z],size));
  const hair=[S.HAIR,index===1?0x42281b:0x291b17];
  hairline(g,o,size,index,detail);
  if(index===1){
    g.oval(p(0,.012,.125),mul([.054,.056,.061],size),hair,10,6);
    g.tube([p(0,.006,.126),p(-.008,-.048,.148),p(.012,-.16,.142),p(.028,-.217,.131)],mul([.028,.041,.031],size).concat([.007*size]),hair,8);
  }
  if(index===3){
    const ribbon=[S.FABRIC,0xcc8f61];
    for(const s of [-1,1]){
      g.oval(p(s*.087,.064,.047),mul([.039,.041,.045],size),hair,10,6);
      g.oval(p(s*.106,.051,.051),mul([.028,.033,.037],size),hair,9,5);
      g.tube([p(s*.073,.041,.022),p(s*.08,.044,.029)],[.021*size,.019*size],ribbon,7);
      g.tube([p(s*.082,.033,-.035),p(s*.087,-.009,-.039),p(s*.074,-.042,-.046)],
        [.009,.006,.001].map(x=>x*size),hair,5);
    }
    g.tube(seq(15,t=>p(.094*Math.cos(t*PI),.01+.123*Math.sin(t*PI),-.015)),.0047,ribbon,6);
  }
  if(index===0){
    // Crown, piping and arched bill, masked per driver by the vertex rig.
    const crown=(u,v,d=0)=>{
      const a=u*TAU,b=v*1.446;
      const press=detail?.0023*Math.sin(a*6.)*Math.sin(b*1.83):0;
      return p((.102+d+press)*Math.sin(a)*Math.sin(b),.019+(.131+d)*Math.cos(b),
        .003-(.128+d+press)*Math.cos(a)*Math.sin(b));
    };
    g.patch(detail?34:18,detail?10:5,cap,(u,v)=>crown(u,v),true);
    if(detail){
      for(let i=0;i<6;i++){
        const t=i/6;
        g.tube(seq(12,u=>crown(t,u,.0014)),.0011*size,[S.CAP,0x514f49],4);
      }
      g.tube(seq(32,u=>crown(u,.978,.0017)),.0023*size,[S.CAP,0x212521],5);
      g.tube(seq(21,u=>crown(u,.825,.0006)),.00082*size,[S.CAP,0x5b5750],4);
      g.tube([p(-.041,.056,-.115),p(-.058,.071,-.101),p(-.069,.052,-.093)],
        .002*size,[S.CAP,0xb7b095],5);
    }
    g.patch(12,4,cap,(u,v)=>{
      const x=(u-.5)*2,edge=1-x*x;
      return p(x*.089,.042+.011*edge-.012*v,-.049-.043*edge-v*(.036+.07*edge));
    });
    g.tube(seq(14,u=>{
      const x=(u-.5)*2,edge=1-x*x;
      return p(.089*x,.03+.011*edge,-.085-.113*edge);
    }),.003*size,cap,4);
    g.oval(p(0,.148,.003),mul([.009,.007,.009],size),cap,6,4);
  }
}

export function portrait(g,o,size,index,detail=false){
  const p=(x,y,z)=>add(o,mul([x,y,z],size));
  sculpt(g,o,size,index,detail);
  for(const s of [-1,1]){
    if(detail&&index<2){
      const contour=(u,r=1,d=0)=>{
        const c=Math.cos(u*TAU),a=Math.sin(u*TAU),k=index===1?.826:.695;
        const x=Math.sign(c)*Math.abs(c)**k*r,y=Math.sign(a)*Math.abs(a)**k*r;
        return p(s*(.037+.034*x+.0012*y),.0007+.0229*y+.0028*x,
          -.092+.0127*x+.0049*(r*r-1)+d);
      };
      g.patch(20,4,glass,(u,r)=>contour(u,r),s<0);
      g.tube(seq(24,u=>contour(u)),.0027*size,shades,5);
      g.tube(seq(14,u=>contour(.5*u,1,-.001)),.0034*size,[S.LENS,0x342821],5);
      g.tube([p(s*.068,.010,-.081),p(s*.079,.013,-.059),p(s*.082,.014,.004),p(s*.076,.009,.025)],.0038*size,shades,5);
      g.box(p(s*.075,.012,-.072),mul([.005,.004,.009],size),[S.LENS,0x74654a]);
    }else if(index<2){
      g.oval(p(s*.036,.0002,-.094),mul([.033,.024,.006],size),glass,12,6,t=>[t[0],t[1],t[2]+s*t[0]*.376]);
      g.tube(seq(15,u=>p(s*(.036+.033*Math.cos(u*TAU)),.001+.024*Math.sin(u*TAU),-.094+.012*Math.cos(u*TAU))),.0027*size,shades,4);
      g.tube([p(s*.068,.009,-.079),p(s*.079,.013,-.059),p(s*.081,.013,.004),p(s*.073,.007,.026)],.003*size,shades,4);
    }
  }
  if(index<2)g.tube([p(-.017,.005,-.101),p(0,.009,-.101),p(.017,.005,-.101)],.003*size,shades,4);
  g.oval(p(0,index>=2?-.049:-.059,-.079),mul([.027,.011,.012],size),[S.FABRIC,0x3b201b],7,4);
  coiffure(g,o,size,index,detail);
}
