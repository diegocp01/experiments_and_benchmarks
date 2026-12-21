import * as T from 'three';
import {Parts,grid,mix,clamp,TAU,pose,cat,mesh,group,V,ease} from './shapes.js';
import {F} from './finish.js';
import {key} from './legends.js';

const quilt=[0x443f3e,.58,0,10];
const bolster=[0x343032,.54,0,1];
const welt=[0x73513a,.61,0,1];
const sunken=[0x161619,.63,0,1];

function ribbon(fn,n,width,axis){
  return grid(1,n,(u,v)=>{
    const pt=fn(v);pt[axis]+=(u-.5)*width;return pt;
  });
}
function couture(p,fn,n=30,parallel=0){
  const rows=parallel?[-parallel,parallel]:[0];
  for(const shift of rows){
    p.add(ribbon(v=>{const pt=fn(v);pt[0]+=shift;return pt;},n,.0016,0),F.thread);
  }
}
function headrest(p,x,y,z,w,h,tilt=-.05){
  p.local(pose(x,y,z,tilt),a=>{
    for(const s of [-1,1]){
      a.drum(F.satin,s*w*.267,-h*.53,0,.009,.009,.119,0,0,0,10);
      a.drum(F.rubber,s*w*.267,-h*.74,0,.018,.018,.021,0,0,0,12);
    }
    a.box(bolster,0,0,.008,w,h,.153,.057,.041,0,0,0,7);
    a.box(F.rim,0,-.002,-.032,w*.977,h*.91,.106,.063,.033,0,0,0,7);
    for(const s of [-1,1]){
      const t=s*w;
      a.pipe(welt,[[t*.376,-h*.37,-.071],[t*.398,-h*.23,-.079],[t*.397,h*.23,-.078],[t*.34,h*.392,-.068],[t*.295,h*.432,-.054]],.0014,16,5);
      a.pipe(F.thread,[[t*.336,-h*.345,-.084],[t*.349,-h*.22,-.085],[t*.349,h*.248,-.085],[t*.304,h*.374,-.081]],.00055,12,4);
      a.pipe(welt,[[t*.429,-h*.382,-.03],[t*.479,-h*.212,-.038],[t*.478,h*.218,-.038],[t*.421,h*.390,-.024]],.00146,13,5);
      a.pipe(F.thread,[[t*.451,-h*.323,-.039],[t*.487,-h*.202,-.028],[t*.487,h*.213,-.026],[t*.416,h*.401,-.024]],.00065,12,4);
    }
  });
}

function bucket(p,x){
  p.local(pose(x,.637,.206),a=>{
    // Rail, shaker-resistant frame and seat cushion.
    for(const s of [-1,1]) {
      a.box(F.nickel,.197*s,-.176,-.18,.037,.025,.558,.011,.007);
      a.box(F.void,.193*s,-.148,-.158,.048,.037,.48,.011);
    }
    a.box(F.trim,0,-.118,-.177,.526,.176,.558,.067,.050,-.04);
    a.box(F.rim,0,-.021,-.206,.538,.144,.534,.069,.044,.064);
    a.box(sunken,0,.022,-.22,.373,.084,.509,.040,.032,.05);
    const base=(u,v)=>{
      const z=-.462+v*.466,row=Math.abs(u-.5)*2;
      const front=.014*ease(.075,0,v);
      const step=.005*Math.pow(.5+.5*Math.cos(6*Math.PI*v+.29*row),3.);
      const lift=.006*(1-row*row)+.0023*(Math.cos(u*8*Math.PI)+Math.cos(v*10*Math.PI));
      return [(u-.5)*.355,.071-z*.049+lift-step-front,z];
    };
    a.add(grid(26,34,base,true),quilt);
    for(const s of [-1,1]){
      a.box(bolster,.207*s,.033,-.223,.110,.142,.504,.052,.045,.074,0,-.14*s,5);
      a.pipe(F.trim,[[.154*s,.059,.005],[.163*s,.078,-.171],[.158*s,.093,-.34],[.159*s,.093,-.434],[.168*s,.049,-.467]],.0037,14,5);
      a.pipe(welt,[[.194*s,.088,.005],[.189*s,.101,-.178],[.191*s,.113,-.361],[.19*s,.117,-.428],[.194*s,.070,-.477]],.0017,13,5);
      a.box(F.void,s*.248,-.055,-.092,.044,.064,.105,.022,.008);
      a.drum(F.nickel,.272*s,-.056,-.083,.022,.022,.008,0,0,Math.PI/2,12);
    }
    for(const z of [-.313,-.160])a.pipe(sunken,[[-.159,.075-z*.051,z],[0,.075-z*.051,z+.016],[.159,.075-z*.051,z]],.0014,10,5);
    a.box(F.black,0,.331,.061,.504,.683,.134,.079,.048,.152,0,0,6);
    a.box(F.trim,0,.276,.142,.425,.424,.046,.059,.019,.151);
    a.box(F.void,0,.274,.179,.379,.016,.008,.007);
    // The front textile is a moulded surface with sewn transverse pleats.
    function back(u,v) {
      const w=2*u-1,t=v;
      const width=.162+.023*ease(.61,.91,t)-.016*ease(.91,1,t);
      const d=.026*(1-w*w)*Math.cos(t*2.8-1.23);
      const pleat=.004*ease(.15,.28,v)*ease(.91,.79,v)*Math.pow(.5+.5*Math.cos(10*Math.PI*v+.28*w*w),2);
      const padding=.0018*(Math.cos(u*8*Math.PI)+Math.cos(v*10*Math.PI));
      return [w*width,.062+t*.594,-.076+.113*t-d-pleat+padding+.009*ease(.93,1,t)];
    }
    a.add(grid(28,46,back,true),quilt);
    for(const s of [-1,1]){
      const shoulder=(u,v)=>{
        const angle=u*TAU;
        const upper=ease(.741,1,v);
        const radius=Math.sqrt(Math.max(.0003,1-Math.pow(clamp((v-.855)/.145),2)));
        const w=.055+.014*Math.sin(v*3.9)+.012*ease(.55,.81,v);
        const x=s*(.201-.021*Math.cos(v*4.4)-.039*upper+w*Math.cos(angle)*radius);
        const z=-.048+.134*v+(.088+.026*Math.sin(v*4))*Math.sin(angle)*radius;
        return [x,.038+v*.639,z];
      };
      a.add(grid(24,24,shoulder,s>0,true),bolster);
      for(const [u,f,r] of [[.655,sunken,.0031],[.702,welt,.0015],[.802,sunken,.0018]]){
        a.pipe(f,Array.from({length:13},(_,i)=>shoulder(u,.006+i*.081)),r,16,5);
      }
      couture(a,v=>shoulder(.682,v*.94+.02),28,.0023);
      a.pipe([0x8e7157,.64],Array.from({length:18},(_,i)=>shoulder(.916,.06+i*.053)),.00065,19,4);
      a.box(key('AIR BAG',F.trim),s*.271,.38,.062,.048,.018,.006,.002,.001,.12,s*Math.PI/2,.19);
    }
    a.box(bolster,0,.637,.087,.423,.084,.122,.039,.033,.094,0,0,7);
    headrest(a,0,.805,.117,.282,.229,.041);
    const s=x>0?-1:1;
    a.box(F.rubber,s*.268,.089,-.113,.035,.097,.059,.014,.009,.296);
    a.box([0x9a3026,.56],s*.268,.138,-.102,.027,.015,.053,.007,.004,.296);
  });
}

function bench(p){
  p.box(F.void,0,.517,1.100,1.634,.202,.538,.071,.056);
  p.box(bolster,0,.640,1.105,1.635,.184,.561,.072,.061,.046);
  p.box(bolster,0,.934,1.358,1.646,.633,.194,.099,.056,.15);
  for(const s of [-1,1]){
    const x=s*.514;
    p.box(quilt,x,.702,1.09,.414,.496,.097,.045,.034,-Math.PI/2+.052);
    p.box(quilt,x,.984,1.273,.412,.497,.086,.039,.038,.137);
    for(const side of [-1,1]){
      const a=x+.210*side;
      p.box(F.rim,a,.963,1.279,.114,.501,.158,.053,.046,.14);
      p.pipe(welt,[[a,.721,1.179],[a,.962,1.199],[a,1.167,1.228],[a,1.197,1.242]],.0019,11,5);
    }
    for(let j=0;j<4;j++) {
      const y=.816+j*.096;
      p.pipe(sunken,[[x-.17,y,1.226+(y-.984)*.139],[x,y+.009,1.229+(y-.984)*.139],[x+.17,y,1.226+(y-.984)*.139]],.0019,6,5);
    }
    headrest(p,x,1.362,1.427,.275,.185,.075);
    p.box(F.web,s*.712,.969,1.178,.045,.625,.004,.001,.001,.142,0,.125*s);
    p.box(F.gun,s*.73,1.080,1.186,.057,.035,.011,.005);
    p.box(F.void,s*.307,.715,.990,.036,.084,.064,.015);
    p.box([0x9a271e,.61],s*.307,.758,.992,.033,.014,.046,.004);
  }
  p.box(bolster,0,.954,1.248,.419,.448,.107,.035,.025,.148);
  p.box(F.nickel,0,1.160,1.217,.076,.021,.014,.007);
  headrest(p,0,1.246,1.439,.220,.126,.055);
  for(const s of [-1,1]) {
    p.box(F.trim,s*.747,1.341,1.341,.064,.065,.087,.017);
    p.pipe(F.web,[[s*.756,1.355,1.346],[s*.754,1.232,1.232],[s*.75,1.176,1.202]],.016,5,5);
  }
}

function garment(p){
  const denim=[0x253244,.84,0,4];
  const coat=F.canvas;
  p.box(denim,-.407,.753,.038,.338,.222,.221,.074,.043,-.133);
  p.box(coat,-.407,.991,.073,.436,.461,.217,.111,.062,.117);
  p.box(coat,-.407,1.116,.095,.475,.178,.216,.089,.082,.085);
  p.pipe(F.void,[[-.407,1.193,-.018],[-.407,.976,-.049],[-.407,.795,-.061]],.0055,17,8);
  for(let j=0;j<74;j++){
    const x=-.407+(j%2===0?.0019:-.0019),u=j/73;
    p.box(F.gun,x,1.194-.397*u,-.025-.044*u,.004,.0028,.0021);
  }
  p.box(F.nickel,-.405,.870,-.065,.013,.019,.005,.004);
  p.box(F.gun,-.406,.854,-.071,.008,.027,.003,.003,.001,-.16,.24,.025);
  p.pipe(F.trim,[[-.578,1.186,.018],[-.504,1.20,-.017],[-.416,1.184,-.024],[-.305,1.199,-.012],[-.237,1.182,.013]],.009,23,8);
  for(const s of [-1,1]){
    const x=-.407+s*.123;
    const thigh=(u,v)=>{
      const a=u*TAU,x0=-.407+s*mix(.096,.145,v);
      const wrinkles=.0037*Math.sin((v+.05*Math.sin(a*2))*43)+.0038*Math.sin((v-.094*Math.cos(a))*21);
      const r=mix(.11,.077,v)+wrinkles;
      return [x0+r*Math.cos(a),.751+.052*v+.009*Math.sin(v*6.28)+r*.96*Math.sin(a),.102-.566*v];
    };
    p.add(grid(23,31,thigh,false,true),denim);
    for(const [r,f] of [[.0018,[0x152332,.76]],[.00076,[0x604832,.59]]]){
      p.pipe(f,Array.from({length:29},(_,i)=>thigh((s<0?.382:.117)+r*7,i/28)),r,31,4);
    }
    p.ball(denim,x+s*.021,.79,-.46,.083,.092,.093,0,0,0,15);
    p.pipe(denim,[[x+s*.017,.755,-.474],[x+s*.01,.641,-.555],[x,.524,-.723]],.07,9,12);
    p.box(F.rubber,x,.495,-.779,.121,.095,.225,.044,.023,-.148);
    p.box(F.trim,x,.468,-.772,.128,.030,.234,.014,.01,-.148);
    p.pipe(F.trim,[[-.407+s*.149,1.141,.001],[-.407+s*.136,1.026,-.036],[-.407+s*.138,.929,-.055]],.003,10,5);
  }
}
function belt(body,material,s){
  const mount=new Parts(s<0?'Driver belt guide':'Passenger belt guide');
  mount.box(F.trim,.746*s,1.312,.367,.067,.13,.108,.032,.014);
  mount.box(F.gun,.714*s,1.344,.370,.017,.031,.064,.007,.005);
  mount.box(F.rubber,.696*s,1.332,.379,.019,.064,.059,.008);
  mount.finish(body,material);
}

export function seating(body,material){
  const fixed=new Parts('Rear seats & shoulder restraints');bench(fixed);fixed.finish(body,material);
  const front=new Parts('Hide and perforated leather seats');
  for(const s of [-1,1]){
    bucket(front,.43*s);belt(body,material,s);
  }
  front.add(ribbon(v=>[.698+.025*v,1.327-v*.674,.37-v*.254],9,.042,0),F.web);
  front.box(F.nickel,.717,.916,.194,.050,.041,.008,.004,.003,.367);
  front.box(F.trim,.729,.902,.174,.033,.065,.011,.005,.004,.367);
  front.finish(body,material);
  const driver=new Parts('Driver lap & jacket');garment(driver);driver.finish(body,material);
  const web=new Parts('Belt webbing');
  const steps=26;
  const edge=[0x515155,.64,0,4];
  for(let j=0;j<2;j++){
    web.add(grid(1,steps,(u,v)=>[u,v,0]),F.web);
    for(let i=0;i<2;i++)web.add(grid(1,steps,(u,v)=>[u,v,0]),edge);
  }
  const band=web.finish(body,material),attr=band.geometry.attributes.position;
  band.frustumCulled=false;
  let previous=-1;
  return ({player:p})=>{
    const tension=clamp(Math.max(p.brake||0,-(p.az||0)*.115,p.hit||0));
    if(Math.abs(previous-tension)<.012)return;
    previous=tension;
    const lap=cat([[-.695,.695,.088],[-.677,.819,-.074],[-.588,.878,-.119],[-.436,.878-.009*tension,-.111+.022*tension],
      [-.30,.881-.011*tension,-.130+.018*tension],[-.21,.867,-.102],[-.169,.802,.015],[-.16,.781,.094]]);
    const chest=cat([[-.697,1.341,.375],[-.665,1.25,.085],[-.606,1.218,-.019],
       [-.467,1.110,-.056+tension*.019],[-.327,.982,-.077+tension*.024],[-.23,.895,-.121+tension*.014],
       [-.186,.854,-.077],[-.174,.818,-.016],[-.163,.781,.095]]);
    for(const [k,line] of [chest,lap].entries())for(let j=0;j<=steps;j++){
      const v=j/steps;
      const point=line.getPoint(v),t=line.getTangent(v);
      const across=(k?V(.0,.31,1):V(-t.y,t.x,-.51)).projectOnPlane(t).normalize();
      for(let bank=0;bank<3;bank++)for(let i=0;i<2;i++){
        const d=bank===0?(i?1:-1)*.022:(bank===1?-1:1)*(.0187+.001*i);
        const index=2*((k*3+bank)*(steps+1)+j)+i;
        const h=bank?.0005:0;
        attr.setXYZ(index,point.x+d*across.x,point.y+d*across.y+h,point.z+d*across.z-h);
      }
    }
    attr.needsUpdate=true;band.geometry.computeVertexNormals();
  };
}
