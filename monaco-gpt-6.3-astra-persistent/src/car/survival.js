import {Build,at,add,sub,scale,abs,mix,cos,sin,PI,TAU,carbon,matte,black,steel,paint,trim,accent,cover,mark,gold,satin} from './geometry.js';

const haloHalf=[
  [.237,.629,.197,.048],[.257,.798,.117,.034],[.264,.928,-.068,.031],
  [.228,.97,-.342,.029],[.143,.988,-.508,.028],[0,.991,-.598,.029]
];
const ring=[...haloHalf.slice(0,-1).map(([x,...a])=>[-x,...a]),...haloHalf.slice().reverse()];
// Fit the inner and upper markings to the actual elliptical titanium tube.
function haloPoint(u,angle,offset=0){
  const h=at(ring,u),d=sub(at(ring,u+.0001),at(ring,u-.0001));
  const l=Math.hypot(...d),xz=Math.hypot(d[0],d[2]);
  const axis=[-d[2]/xz,0,d[0]/xz],up=[-axis[2]*d[1]/l,xz/l,axis[0]*d[1]/l];
  return add(h,add(scale(axis,(h[3]*1.17+offset)*cos(angle)),scale(up,(h[3]+offset)*sin(angle))));
}
export function halo(b,q){
  const n=q===3?28:q===2?12:8;
  const len=q===3?96:q===2?40:20;
  b.patch(n,len,(u,v)=>haloPoint(v,u*TAU),['#191b21',.249,.42,1],true);
  for(const s of [-1,1]){
    b.ellipsoid([.233*s,.633,.188],[.068,.059,.093],cover,12,6,.64);
    if(q>1){
      b.pipe([[s*.276,.641,.169],[s*.267,.701,.148],[s*.25,.785,.116]],.0072,accent,7,2);
      b.lathe([s*.273,.671,.165],'x',[[0,.012],[s*.003,.01],[s*.006,.009],[s*.006,0]],steel,10);
      b.lathe([s*.279,.671,.165],'x',[[0,.004],[s*.001,0]],matte,6);
    }
  }
  b.pipe([[0,.599,-.629,.042],[0,.647,-.614,.022],[0,.696,-.606,.011],[0,.837,-.601,.0105],[0,.929,-.6,.0114],[0,.979,-.597,.021]],.016,carbon,n,3,2.16,[1,0,0]);
  b.ellipsoid([0,.623,-.619],[.038,.031,.055],carbon,n,8,.69);
  if(q>0){
    b.patch(4,len,(u,v)=>haloPoint(v,1.48+.51*u,.0012),paint);
    b.patch(1,len,(u,v)=>haloPoint(v,.57+.097*u,.0013),trim);
    b.patch(1,len,(u,v)=>haloPoint(v,1.392+.074*u,.0015),trim);
    b.patch(2,len,(u,v)=>haloPoint(v,-.934+.169*u,.0011),paint);
    b.patch(2,len,(u,v)=>haloPoint(v,-.757+.041*u,.0014),trim);
    for(const s of [-1,1]){
      const x=.5+s*.161;
      b.patch(q>1?18:8,4,(u,v)=>haloPoint(x+(u-.5)*.078,-.424+.416*v,.0018),mark(s<0?10:13,'#dbd2bd'));
      b.patch(q>1?18:8,4,(u,v)=>haloPoint(x+(u-.5)*.091,.77+.513*v,.0017),mark(s<0?15:17));
      for(const angle of [-.184,1.022]){
        b.patch(7,2,(u,v)=>haloPoint(.5+s*(.085+.026*u),angle+.087*u+(.179-.16*u)*(v-.5),.0018),trim);
      }
    }
    for(const angle of [-.506,.769]){
      b.patch(q>1?22:10,5,(u,v)=>haloPoint(.5-.072+u*.098,angle+.643*v,.0018),mark(1,'#efe9db'));
      b.patch(q>1?8:4,5,(u,v)=>haloPoint(.5+.034+u*.038,angle+.643*v,.0019),mark(4,'#efe9db'));
    }
  }
}

const coaming=[
  // Z, inner X and Y, outer X and Y
  [-.641,.249,.621,.34,.567],[-.531,.21,.618,.374,.576],
  [-.363,.204,.616,.383,.576],[-.155,.203,.619,.382,.578],
  [.047,.191,.644,.367,.582],[.191,.171,.674,.341,.587],[.311,.136,.725,.297,.594]
];
function rail(s,t,w,h=0){
  const [z,x,y,xx,yy]=at(coaming,t);
  const f=w*w*w;
  const crest=(.00823+.0019*cos(t*PI*3.8))*sin(w*PI);
  return [s*mix(x,xx,w),mix(y,yy,f)+crest+h,z];
}

export function cockpitShell(b,q){
  // Tub edge and an uninterrupted padded rim framing the opening.
  for(const s of [-1,1]){
    b.patch(q===3?24:8,24,(u,v)=>rail(s,v,u),['paint',.168,.214,2]);
    b.patch(4,24,(u,v)=>rail(s,v,.783+.205*u,.0016),cover);
    b.patch(1,24,(u,v)=>rail(s,v,.736+.026*u,.0024),trim);
    b.patch(1,24,(u,v)=>rail(s,v,.689+.021*u,.0024),accent);
    b.patch(4,20,(u,v)=>rail(s,v,.032+.078*u,.0023),carbon);
    if(q===3)b.patch(3,26,(u,v)=>rail(s,v,.108+.013*u,.0028+.00053*sin(u*PI)),trim);
    b.patch(3,18,(u,v)=>{
      const [x,y,z]=rail(s,v,0);
      return [x-s*.019*u,y-u*.164,z];
    },carbon);
    b.patch(2,18,(u,v)=>{
      const [x,y,z]=rail(s,v,1);
      return [x+s*.054*u,y-.096*u,z];
    },carbon);
    const inner=coaming.map(([z,x,y])=>[s*(x-.005),y-.009,z]);
    b.pipe(inner,.019,q===3?['#4b1013',.611,.079,5]:matte,q>1?16:6,q>1?4:1,1.2);
    if(q===3){
      // The driver's side pads have a rolled leather edge and a double
      // row of topstitching recessed into the softer strip of material.
      const seam=(u,t)=>{
        const [x,y,z]=rail(s,t,0);
        return [x-s*(.0096+.0059*u),y+.0098-.00213*u,z];
      };
      b.pipe(coaming.map(([z,x,y])=>[s*(x-.006),y+.0093,z]),.00149,['#991715',.55,.061,5],7,4);
      for(let j=0;j<91;j++){
        const t=.038+j*.00854;
        for(let i=0;i<2;i++)b.rod(seam(i,t),seam(i,t+.0054),.00032,['#c76748',.615,.16],4);
      }
    }
    if(q>1){
      for(const t of [.155,.412,.592,.747]){
        const p=rail(s,t,.619,.0025);
        b.lathe(p,'y',[[0,.005],[.0009,.005],[.001,.004],[.001,.001]],satin,10);
        b.lathe(p,'y',[[.001,.002],[.0011,0]],black,6);
      }
      // Follow the curving rim so the labels stay readable from the roll hoop.
      for(const [u0,u1,slot] of [[.181,.281,18],[.316,.439,12],[.609,.683,22]]){
        b.patch(16,6,(u,v)=>rail(s,mix(u0,u1,s===1?u:1-u),.342+.111*v,.00284),mark(slot,'contrast',.209));
      }
      // Gold laurel pair follows the rolled edge beside each glove.
      if(q===3){
        const stem=(p,h)=>rail(s,.472+.102*p,.396+h+.028*(p-.5)**2,.00275);
        b.patch(8,1,(u,v)=>stem(u,.006*v),trim);
        for(let j=0;j<8;j++)for(const sign of [-1,1]){
          b.patch(5,2,(u,v)=>stem(.122*j+.128*u,sign*(.001+.048*u+.024*sin(u*PI)*(v-.5))),trim);
        }
      }
    }
  }
  // Carbon firewall, steering column socket, paddle cables and fasteners.
  b.ellipsoid([0,.401,-.549],[.246,.202,.034],matte,16,8,.48);
  b.pipe([[-.232,.544,-.512],[-.183,.588,-.542],[-.088,.599,-.558],[0,.604,-.563],[.088,.599,-.558],[.183,.588,-.542],[.232,.544,-.512]],.017,carbon,9,2);
  b.rod([0,.535,-.553],[0,.617,-.27],.02,satin,14);
  b.rod([0,.539,-.531],[0,.556,-.475],.033,black,12,1,null,true);
  if(q>1){
    for(const s of [-1,1]){
      b.pipe([[.146*s,.54,-.519],[.152*s,.558,-.465],[.109*s,.539,-.421],[.061*s,.557,-.463],[.028*s,.555,-.494]],.004,black,7,3);
      b.rod([s*.041,.529,-.538],[s*.041,.529,-.511],.006,steel,7,1,null,true);
      b.rod([s*.023,.575,-.541],[s*.023,.575,-.512],.005,steel,7,1,null,true);
    }
    b.face([-.102,.497,-.508],[-.055,.497,-.508],[-.055,.524,-.508],[-.102,.524,-.508],mark(51));
  }
}

export function seatedDriver(b,q){
  const suit=['#182030',.75,.01,5], strap=['#bc170e',.64,.025,5];
  b.ellipsoid([0,.436,.041],[.175,.152,.175],suit,12,6,.67);
  b.ellipsoid([0,.593,.077],[.124,.099,.113],matte,12,6,.83);
  b.ellipsoid([0,.638,.082],[.099,.065,.085],suit,14,6,.74);
  for(const s of [-1,1]){
    b.ellipsoid([.135*s,.511,.08],[.061,.072,.099],suit,10,6);
    b.pipe([[s*.141,.529,.146],[s*.151,.483,.111],[s*.137,.418,.061],[s*.129,.407,.022]],.05,suit,9,2);
    b.pipe([[s*.12,.58,.182],[s*.098,.607,.067],[s*.091,.566,-.043],[s*.054,.407,-.116]],.007,strap,7,q>1?3:1,3.41,[1,0,0]);
    b.box([.079*s,.51,-.083],[.043,.04,.018],satin);
    b.rod([s*.112,.624,.176],[s*.123,.579,.16],.007,black,6);
  }
}
