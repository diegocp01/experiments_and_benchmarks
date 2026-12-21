import {tail} from './rear.js';
import {front} from './front.js';
import {compass} from './player.js';
import { PI,TAU,S,J,mix,seq,smooth,add,paint,black,rubber,graphite,steel,shadow,alum,tire,red,rear,signal,inset } from './form.js';

export function plate(g,x,y,z,s=1,small=false){
  const w=small?.189:.3048,h=small?.108:.1524;
  g.rig(J.PLATE,[x,y,z]);
  if(g.hi){
    g.box([x,y,z-.013*s],[w+.027,h+.028,.034],black);
    if(s<0&&!small)for(const side of [-1,1]){
      // The plate hangs from the upper fasteners after the lower pair lets go.
      g.box([x+side*.081,y+.028,z+.09],[.029,.047,.143],rubber);
    }
    g.box([x,y,z+.003*s],[w+.012,h+.013,.006],alum);
    for(const side of [-1,1])for(const up of [-1,1]){
      const pin=[x+side*w*.289,y+up*h*.413,z+.009*s];
      g.oval(pin,[.0054,.0054,.0041],alum,7,3);
      g.tube([add(pin,[-.0031,0,.004*s]),add(pin,[.0031,0,.004*s])],.0008,black,3);
    }
  }
  g.patch(1,1,[S.PLATE,0xffffff],(u,v)=>[x+s*(u-.5)*w,y+(v-.5)*h,z+.009*s],s<0);
  g.rig();
}

export function logo(g,x,y,z,s=1,r=.061,style=1){
  const path=(points,d=.015,k=.0055)=>g.tube(points.map(([a,b])=>[x+s*r*a,y+r*b,z+s*d]),k,steel,5);
  if(style===3)return compass(g,x,y,z,s,r);
  if(style===0){
    path([[-.989,.446],[-.127,-.432],[.027,-.468],[.967,.452]],.013,.0063);
    path([[-.651,.518],[.014,-.061],[.679,.513]],.012,.0036);
    return;
  }
  if(style===2){
    g.oval([x,y,z],[r*1.214,r*.581,.012],[S.GLOSS,0x172332],16,5);
    g.tube(seq(18,t=>[x+Math.cos(TAU*t)*r*1.21,y+Math.sin(TAU*t)*r*.581,z+s*.012]),.0052,steel,4);
    path([[-.819,.137],[-.24,-.239],[.464,.312],[.13,-.149],[.81,.038]],.017,.0046);
    return;
  }
  g.oval([x,y,z],[r,r*.745,.011],black,12,4);
  g.tube(seq(18,t=>[x+Math.cos(TAU*t)*r,y+Math.sin(TAU*t)*r*.745,z+s*.009]),.0052,steel,4);
  path([[-.76,-.41],[.11,.59],[.31,.38],[.13,.12],[.76,-.43]]);
}

const mat=[S.RUBBER,0x272728],liner=[S.RUBBER,0x1f2021],lip=[S.SKIRT,0x343438];
function cargoBed(g,p){
  const {W,L,b,Z,belt,width,side,face,windshield}=p;
  const H=belt(1.8),first=b+.086,last=L-.142,span=last-first,z=(first+last)*.5;
  const bottom=.648;
  if(!g.medium){
    g.box([0,H-.033,z],[W*1.784,.109,span+.147],inset);
    return;
  }
  // The wheel housings and tailgate are separate from the recessed load floor.
  g.box([0,bottom,z],[W*1.691,.058,span],liner);
  g.box([0,(bottom+H)*.5,first-.038],[W*1.739,H-bottom+.036,.104],mat);
  g.box([0,(bottom+H)*.5,last+.029],[W*1.736,H-bottom+.086,.071],mat);
  if(g.hi){
    for(let k=-7;k<=7;k++){
      const x=k*.102;
      g.box([x,bottom+.037,z],[.046,.026,span],mat);
      g.box([x,(bottom+H)*.5,first+.019],[.057,H-bottom-.181,.031],liner);
    }
  }
  g.patch(g.hi?12:4,2,paint,(u,v)=>{
    const q=windshield(1,2*u-1,0);
    return [q[0],q[1]-.126*v,mix(q[2],first,v)];
  });
  for(const s of [-1,1]){
    const x=s*(W-.249);
    g.box([x,.788,p.base*.5],[.369,.269,1.034],liner,g.hi?.127:0);
    g.box([s*W*.84,.939,z],[.055,.569,span],liner);
    g.patch(g.hi?8:4,2,paint,(u,v)=>{
      const t=mix(b,Z,u);
      return [s*mix(W*.81,width(t,1),v),belt(t)+.056*(1-v),t];
    },s>0);
    g.box([s*(W-.138),H+.055,z],[.132,.045,span+.133],rubber,g.hi?.015:0);
    g.box([s*(W-.143),H+.009,z],[.119,.083,span+.135],paint);
    if(g.hi){
      for(const d of [first+.175,last-.166]){
        g.box([s*(W-.138),H+.078,d],[.067,.009,.088],inset);
        g.tube([[s*(W-.221),.778,d],[s*(W-.249),.823,d],[s*(W-.219),.863,d]],.01,steel,5);
      }
      // Short bolted strip below the load floor.
      const dz=.64;
      g.box([s*(W+.008),.335,-.184],[.188,.093,2.331],rubber,.032);
      for(const d of [-dz,dz])g.box([s*(W-.078),.365,d-.184],[.218,.148,.083],graphite);
    }
  }
  g.box([0,H+.023,L-.102],[W*1.714,.077,.187],paint,g.hi?.023:0);
  g.box([0,H+.061,L-.109],[W*1.695,.025,.159],rubber);
  const q=face(1,0,.838,.016);
  g.box(q,[.309,.09,.044],black,g.hi?.012:0);
  if(g.hi){
    g.box(add(q,[0,.017,.021]),[.234,.023,.017],steel);
    const mark=face(1,0,.628,.021);logo(g,...mark,1,.083,2);
    for(const s of [-1,1]){
      g.tube(seq(8,v=>face(1,s*mix(.735,.776,v),mix(.298,.971,v),.01)),.004,inset,4);
      g.tube(seq(7,t=>face(1,s*.735*t,.298,.009)),.004,inset,4);
      const badge=face(1,s*.493,.418,.008);
      g.patch(1,1,[S.TEXT,0xffffff],(u,v)=>[badge[0]+(u-.5)*.171,badge[1]+(v-.5)*.039,badge[2]-.013*s*(u-.5),u,.5*v]);
    }
  }
}
function cargoVan(g,p){
  const {W,L,H,panel,belt}=p;
  const h=g.hi,base=belt(1.9);
  if(!g.medium)return;
  const sideW=W*.862;
  // Paired cargo doors, weather seals, reverse hardware and marker lights.
  g.box([0,(H+base)/2-.035,L-.133],[W*1.788,H-base+.056,.233],paint,h?.046:0);
  g.box([0,(H+base)/2,L-.013],[.011,H-base-.049,.015],inset);
  g.box([0,H-.111,L-.006],[.305,.044,.035],[S.BRAKE,0x98222a]);
  g.tube(seq(h?10:6,v=>p.face(1,0,v,.011)),.0051,inset,4);
  // Each stamped rear door has its own rolled edge and latch.
  for(const s of [-1,1]){
    const x=s*W*.853;
    g.box([x,.91+base*.58,L-.009],[.011,(H-base)+.398,.031],inset);
    g.box([s*W*.772,H-.167,L-.014],[.129,.052,.031],red);
    const panelH=H-base-.363;
    const mid=base+.108+panelH*.5;
    const surface=(u,v,d=0)=>{
      const radius=Math.max(Math.abs(u),Math.abs(v));
      const inset=.014*smooth(.712,.912,radius)-.003*smooth(.932,1.,radius);
      return [W*(s*.422+u*.366),mid+panelH*.5*v,L-.012+inset+d];
    };
    const grid=h?[-1,-.931,-.828,-.722,0,.722,.828,.931,1]:[-1,-.718,.718,1];
    g.patch(grid,grid,[S.PAINT,0xededeb],(u,v)=>surface(u,v));
    if(s<0)g.patch(1,1,[S.MARK,0xffffff],(u,v)=>surface((u-.5)*1.31,(v-.5)*.344,.004));
    g.box([s*.119,base-.033,L-.009],[.163,.084,.048],black,h?.019:0);
    g.box([s*.119,base-.018,L+.021],[.141,.018,.021],alum);
    for(let k=0;k<3;k++){
      const y=.716+.753*k;
      g.box([s*sideW,y,L-.047],[.139,.104,.103],rubber,h?.017:0);
      if(h){
        g.box([s*(sideW-.016),y,L+.006],[.104,.061,.033],graphite);
        g.tube([[s*(sideW+.034),y-.071,L+.013],[s*(sideW+.034),y+.071,L+.013]],.016,alum,6,true);
      }
    }
    if(h){
      g.tube([[x,H-.138,L-.008],[x*.939,H-.084,L-.008],[0,H-.084,L-.008]],.005,black,4);
      g.tube(seq(9,v=>panel(s,.337,v,.003)),.0041,black,4);
      g.tube(seq(6,v=>panel(s,.814,v,.003)),.0041,black,4);
      g.tube(seq(11,u=>panel(s,.351+.574*u,.108,.003)),.009,rubber,5);
      g.patch(8,1,[S.PAINT,0xe1e1e1],(u,v)=>panel(s,.349+.536*u,.818+.019*v,.005));
      g.box([s*(W-.082),H-.179,L-.287],[.031,.067,.134],red);
    }
    g.patch(h?14:6,h?6:2,[S.MARK,0xffffff],(u,v)=>p.panel(s,mix(.397,.89,s===1?1-u:u),mix(.218,.756,v),.011));
  }
}

function cargoTail(g,p){
  const {pickup,van,W,L,Z,sill,face,side}=p;
  const h=g.hi,m=g.medium;
  const band=(l,r,b,t,mat,d=.008,n=h?14:m?6:1)=>g.patch(n,h?3:1,mat,(u,v)=>face(1,mix(l,r,u),mix(b,t,v),d));
  if(m){
    band(-.987,.987,.011,pickup?.184:.149,lip,.025);
    band(-.898,.898,pickup?.142:.129,pickup?.243:.164,pickup?alum:rubber,.034);
    const q=face(1,0,pickup?.139:.553,.066);
    plate(g,0,q[1],q[2]);
    if(van){
      const badge=face(1,0,.762,.034);
      if(h)logo(g,...badge,1,.059,1);
    }
    if(pickup)g.box([0,sill-.018,L-.229],[.48,.106,.248],rubber);
  }
  for(const s of [-1,1]){
    const lo=pickup?.412:.338,hi=pickup?.924:.895;
    const lamp=(u,v,d)=>face(1,s*mix(.79,.997,u),mix(lo,hi,v)-.026*u,d);
    const strip=(a,b,c,e,d,mat)=>g.patch(h?6:m?3:1,h?2:1,mat,(u,v)=>lamp(mix(a,b,u),mix(c,e,v),d),s<0);
    if(m){
      strip(-.014,1.01,-.007,1.008,.016,inset);
      strip(.03,.992,.017,.976,.021,red);
      strip(.169,.781,.344,.569,.026,alum);
      strip(.083,.908,.578,.89,.031,rear);
      strip(.068,.91,.098,.299,.031,rear);
      strip(.082,.172,.192,.863,.034,rear);
      strip(.172,.595,.391,.486,.034,[S.REVERSE,0x8e9296]);
      strip(.617,.897,.336,.534,.034,signal);
      g.patch(h?6:2,2,red,(u,v)=>side(s,Z-u*.163,mix(lo,hi,v)-.019,.011),s>0);
      if(h){
        for(let k=0;k<3;k++)strip(.207,.865,.621+.085*k,.65+.085*k,.036,[S.BRAKE,0x7a070b]);
        for(const u of [.342,.711]){
          const q=face(1,s*u,.26,.008);g.oval(q,[.014,.014,.006],graphite,7,4);
        }
        const x=s*.703;
        if(pickup||s>0){
          g.tube([[x,sill+.015,L-.413],[x,sill+.039,L-.023]],.057,alum,12);
          g.tube([[x,sill+.039,L-.042],[x,sill+.039,L-.018]],.051,shadow,12,true);
        }
      }
    }else strip(0,1,.061,.911,.058,rear);
  }
  if(pickup)cargoBed(g,p);
  else cargoVan(g,p);
}
export function fittings(g,p){
  front(g,p,{plate,logo});
  if(p.sedan||p.suv)tail(g,p,{plate,logo});
  else cargoTail(g,p);
}
