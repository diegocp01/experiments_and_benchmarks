import { S,TAU,PI,add,mix,smooth,clamp,seq,black,tire,rubber,red,rear,steel,alum,inset,shadow,paint,signal } from './form.js';

// The rear profiles are shared between the metal skin, lenses, shut lines,
// number-plate recess and lower valance. Separate creases in the profile
// give the road, sky and guardrail their own reflected bands.
const levels=[0,.029,.085,.138,.186,.224,.259,.289,.326,.36,.389,.413,.465,.562,.624,.681,.725,.761,.797,.846,.885,.929,.965,1];
const depths=[.221,.157,.087,.059,.041,.031,.019,.013,.012,.021,.038,.056,.059,.062,.049,.041,.027,.024,.028,.034,.028,.032,.049,.082];
const base=[0,.094,.184,.296,.395,.591,.723,.862,1];

export function rearLevels(h,m){return h?levels:m?base:[0,.27,.754,1]}
function crease(v){
  let k=1;
  while(k<levels.length-1&&levels[k]<v)k++;
  return mix(depths[k-1],depths[k],(v-levels[k-1])/(levels[k]-levels[k-1]));
}
export function tailShape({suv,sedan,width,Z,L,end,belt,sill,style}){
  const full=style===0,luxe=style===3;
  const plateY=full?(suv?.531:.37):luxe?.54:style===1?.534:.57;
  const lift=style===2?.026:suv?.033:.018;
  return (u,v,depth=0)=>{
    const x=Math.abs(u);
    const frame=smooth(.77,1,x);
    const cutY=v-plateY;
    const recessX=1-smooth(.23-.24*cutY,.346-.22*cutY,x);
    const recessY=smooth(-.14,-.091,cutY)*(1-smooth(.088,.133,cutY));
    const cavity=.042*recessX*recessY;
    let z=crease(v)+cavity;
    if(!suv)z=.812*z+.013;
    // Chamfer the corners more sharply above the bumper.
    const curvature=.285*x*x+.715*x**8;
    z=mix(z,end,curvature)+.008*x*(1-x)*Math.cos(v*PI*3);
    const rise=(1-x*x)*(.018*v*v+lift*clamp(1-Math.abs(v-.78)*3.83))+
      .021*Math.sin(PI*x)*smooth(.08,.245,v)*(1-smooth(.26,.443,v));
    return [u*width(Z,v),mix(sill,belt(Z),v)+rise,L-z+depth];
  };
}

const lip=[S.SKIRT,0x212225],bar=[S.LINK,0x6f060a],lampRed=[S.RED,0x570910],lens=[S.GLOSS,0x290c0f];
const trim=[S.BUMPER,0xffffff],shadowTrim=[S.SKIRT,0x0c0e11],brake=[S.BRAKE,0x680a10];

export function tailLens(p,s){
  const {style,old,suv}=p;
  const luxe=style===3,full=style===0,bracket=style===1;
  const low=luxe?.396:bracket?.389:old?.587:suv?.456:.411;
  return (u,v,d=0)=>{
    if(full&&suv){
      const x=mix(low,1,u)+.065*(1.-u)*(1.-v);
      const y=mix(.687+.021*u,.849+.016*u,v)-.012*Math.sin(u*PI);
      return p.face(1,s*x,y,d);
    }
    const bottom=full?.757-.036*u:luxe?.646+.019*u:old?.596+.04*u:.679+.047*u-.023*Math.sin(PI*u);
    const top=full?.847+.044*u:luxe?.795+.071*u:old?.866+.018*u:.799+.123*u;
    const t=mix(low,1,u);
    const trim=full?(1-v)*.078*(1-u):old?.012*(1-u):(1-v)*.113*(1-u);
    const curve=mix(bottom,top,v)-.015*Math.sin(u*PI)+.008*Math.sin(u*2.31);
    return p.face(1,s*(t+trim),curve,d);
  };
}
export function tail(g,p,{plate,logo}){
  const {style,sedan,suv,W,H,L,Z,sill,side,face,old}=p;
  const full=style===0,bracket=style===1,luxe=style===3;
  const h=g.hi,m=g.medium;
  const panel=(x,v,d=0)=>face(1,x,v,d);
  const strip=(u1,u2,v1,v2,d,mat,n=h?21:m?6:2)=>{
    g.patch(n,1,mat,(u,v)=>panel(mix(u1,u2,u),mix(v1,v2,v),d),u1>u2);
  };
  if(!m){
    for(const s of [-1,1]){
      strip(s*.429,s*.974,.717,.883,.062,rear,2);
    }
    return;
  }
  // Recessed number plate with a small stamped surround and a reverse camera.
  const plateY=full?(suv?.531:.37):luxe?.54:style===1?.534:.57;

  const middle=panel(0,plateY,.031);
  plate(g,0,middle[1],middle[2]+.012);
  if(h){
    const under=panel(0,plateY+.114,.015);
    g.box(under,[.432,.013,.029],black);
    g.box(add(under,[0,-.014,.008]),[.038,.022,.027],rubber);
    for(const s of [-1,1])g.box(add(under,[.116*s,-.008,.003]),[.056,.009,.021],alum);
  }
  // Heavy bumper cap and a separate diffuser attached at the lower clips.
  g.patch(h?22:8,h?5:2,lip,(u,v)=>{
    const t=u*2-1;
    const top=.137+.047*Math.exp(-8*t*t)+.013*Math.cos(t*7);
    return panel(t,mix(.001,top,v),.022);
  });
  g.patch(h?21:8,h?4:2,shadowTrim,(u,v)=>panel((u*2-1)*mix(.576,.458,v),mix(.003,.164,v),.031));
  if(!old){
    const skid=(u,v)=>{
      const x=u*2-1;
      return panel(x*.937,.136+.034*(1-x*x)-.041*Math.sin(x*x*PI)+.013*v,.038);
    };
    g.patch(h?22:8,1,suv?alum:lip,skid);
  }
  if(h)for(const t of [-.399,-.249,-.131,0,.131,.249,.399]){
    g.tube([panel(t,.019,.043),panel(t,.068,.046),panel(t,.137,.041)],.011,black,5);
  }
  for(const t of [-1,1]){
    g.patch(h?7:3,1,lens,(u,v)=>panel(t*mix(.591,.94,u),mix(.215,.273,v)-.046*u,.028),t<0);
    g.patch(h?7:3,1,red,(u,v)=>panel(t*mix(.634,.921,u),mix(.234,.261,v)-.044*u,.032),t<0);
    if(h){
      for(const q of [.366,.555,.857]){
        const y=.331+(q>.6?.025:0);
        g.oval(panel(t*q,y,.006),[.012,.012,.0047],alum,8,4);
        g.oval(panel(t*q,y,.008),[.009,.009,.0045],trim,7,4);
      }
      const start=Math.min(.718*W,.692);
      const pairs=full&&suv?2:1;
      // The exhaust shrouds are nested inside an inlet, rather than hanging
      // beneath the rear apron. Sleeves remain fixed to the resonator.
      for(let j=0;j<pairs;j++){
        const x=t*(start+(j-.5*(pairs-1))*.118);
        const y=sill+.097,z=panel(x/W,.104,.04)[2];
        const w=pairs===2?.053:old?.052:.088,ry=old?.038:.046;
        const ring=(r,depth)=>seq(16,a=>{
          const c=Math.cos(TAU*a),s=Math.sin(TAU*a);
          return [x+r*w*Math.sign(c)*Math.abs(c)**.735,y+r*ry*Math.sign(s)*Math.abs(s)**.735,z+depth-.147*t*w*c];
        });
        g.oval([x,y,z-.005],[w+.017,ry+.018,.026],shadow,14,6);
        g.tube(ring(1,.019),.008,old?graphiteDark:alum,5);
        g.oval([x,y,z+.021],[w*.878,ry*.777,.014],inset,14,6,a=>[a[0],a[1],a[2]-.147*t*a[0]]);
        g.tube([[x,y,z-.361],[x,y,z-.05]],.049,graphiteDark,8);
      }
    }
  }
  // Rear lighting signatures. A connected light guide, swept hooks, a
  // vertical estate lens and a split horizontal projector share the housing.
  
  if(full&&suv){
    // Two independent hooked light pipes flank the hatch. The short
    // upper lip shades the rear camera and number plate underneath it.
    strip(-.457,.457,.677,.697,.014,black);
    strip(-.413,.413,.694,.706,.018,alum);
    const mark=panel(0,.809,.017);
    if(h){
      logo(g,...mark,1,.073,style);
      g.patch(1,1,[S.TEXT,0xffffff],(u,v)=>panel((u*2-1)*.123,mix(.731,.769,v),.018).concat(u,.5+v*.5));
      g.tube(seq(16,u=>panel(mix(-.765,.765,u),.396,.006)),.004,alum,5);
      g.tube(seq(15,u=>panel(mix(-.706,.706,u),.953,.007)),.004,black,4);
    }
  }else if(full){
    strip(-.866,.866,.748,.864,.014,lens);
    strip(-.934,.934,.778,.853,.021,lampRed);
    strip(-.953,.953,.812,.833,.031,bar);
    strip(-.445,.445,.731,.797,.032,black);
    if(h){
      g.patch(1,1,[S.TEXT,0xffffff],(u,v)=>panel((u*2-1)*.186,mix(.741,.798,v),.036).concat(u,.5+v*.5));
    }
  }else{
    if(!old||suv)strip(-.564,.564,.668,.691,.012,luxe||old?steel:black);
    const mark=panel(0,.803,.017);
    if(h)logo(g,...mark,1,luxe?.059:.049,style);
    if(luxe)strip(-.416,.416,.696,.712,.022,alum);
  }
  for(const s of [-1,1]){
    const bez=tailLens(p,s);
    const lensStrip=(ua,ub,va,vb,d,mat,n=h?8:3)=>{
      g.patch(n,1,mat,(u,v)=>bez(mix(ua,ub,u),mix(va,vb,v),d),s<0);
    };
    if(h){
      // The outer lamp lens can fracture independently of its socket.
      // These are recessed far enough to remain inside the hatch when it
      // is crumpled but retain the rows of unlit cast reflector cups.
      const tub=[S.BLOCK,0x191819],reflector=[S.BLOCK,0x584845];
      g.patch(8,5,tub,(u,v)=>panel(s*mix(.287,.958,u),mix(.318,.978,v),-.147),s<0);
      g.patch(8,2,[S.BLOCK,0x341d1e],(u,v)=>bez(mix(.01,.909,u),v,-.113),s<0);
      for(let i=0;i<6;i++){
        const u=.117+.126*i;
        const origin=bez(u,.532,-.091);
        g.oval(origin,[.023,.022,.016],reflector,7,3);
        g.oval(add(origin,[0,0,.012]),[.013,.013,.006],tub,6,3);
      }
      g.tube(seq(9,t=>bez(mix(.083,.817,t),.123,-.087)),.007,[S.BLOCK,0x552a28],4);
    }
    if(!full){
      lensStrip(-.027,1,0,1,.021,inset);
      lensStrip(.002,.986,.051,.93,.027,lampRed);
      lensStrip(.037,.839,.352,.771,.032,lens);
      lensStrip(.089,.376,.42,.536,.035,[S.REVERSE,0x626b70]);
    }
    if(full&&suv){
      lensStrip(.004,1,.014,.996,.018,inset);
      lensStrip(.017,1,.077,.949,.024,lampRed);
      lensStrip(.039,.968,.271,.769,.032,lens);
      lensStrip(.047,.897,.707,.877,.041,rear);
      lensStrip(.106,.739,.144,.291,.041,rear);
      lensStrip(.144,.482,.306,.423,.043,[S.REVERSE,0x6f6b6b]);
      const sweep=(u,v)=>bez(.716+.086*u+.129*v,.146+.683*v,.045);
      g.patch(h?3:1,2,rear,sweep,s<0);
      g.patch(h?2:1,2,rear,(u,v)=>bez(.047+.034*u+.029*(1-v),.163+.652*v,.045),s<0);
      lensStrip(.897,1,.507,.828,.039,rear);
      if(h){
        for(let k=0;k<9;k++){
          const u=.148+.062*k;
          lensStrip(u,u+.041,.471,.672,.047,brake,1);
        }
        g.tube(seq(18,u=>bez(u,.923,.036)),.0031,steel,4);
      }else lensStrip(.157,.676,.407,.701,.044,brake,3);
    }else if(full){
      lensStrip(.003,1,.019,1.012,.024,lens);
      lensStrip(.029,1,.072,.945,.03,lampRed);
      lensStrip(.015,1,.568,.761,.039,rear);
      lensStrip(.039,.719,.239,.391,.039,brake);
      if(h){
        lensStrip(.186,.585,.086,.188,.04,[S.REVERSE,0x6c6d73]);
        for(let k=0;k<3;k++)g.patch(2,2,brake,(u,v)=>bez(.679+k*.081+u*.048+v*.074,.255+v*.35,.047),s<0);
      }
    }else if(bracket){
      lensStrip(.029,1,.689,.831,.039,rear);
      lensStrip(.096,.758,.137,.276,.038,rear);
      g.patch(h?5:2,1,rear,(u,v)=>bez(mix(.689,.763,u)+.16*v,mix(.142,.817,v),.04),s<0);
      if(h){
        lensStrip(.131,.681,.317,.35,.041,alum);
        for(let k=0;k<9;k++)lensStrip(.172+.05*k,.204+.05*k,.443,.586,.038,red,1);
      }
    }else if(luxe){
      lensStrip(.045,.951,.164,.267,.043,rear);
      for(let k=0;k<3;k++){
        g.patch(3,1,rear,(u,v)=>bez(.138+.212*k+.167*u+.074*v,.399+.351*v,.04),s<0);
      }
      lensStrip(.853,.931,.273,.878,.041,rear);
    }else{
      lensStrip(.096,.907,.589,.916,.037,rear);
      lensStrip(.084,.93,.082,.246,.037,red);
      lensStrip(.641,.95,.218,.809,.04,rear);
      if(suv)g.patch(h?5:2,1,red,(u,v)=>bez(mix(.742,.918,u),mix(.597,1.322,v),.031),s<0);
    }
    lensStrip(.739,.947,.091,.258,.049,signal,h?4:1);
    if(h){
      const end=full?.367:old?.262:sedan?.501:.422;
      const wrapTop=(bez(1,1)[1]-sill)/(p.belt(Z)-sill);
      const wrapBot=(bez(1,0)[1]-sill)/(p.belt(Z)-sill);
      const curve=(u,v,depth)=>{
        const t=smooth(0,.171,u);
        const q=side(s,Z-u*end,mix(mix(wrapBot,wrapTop,v),wrapTop+.021,Math.pow(u,1.28)*.977),depth*t);
        q[2]+=depth*(1-t);return q;
      };
      g.patch(7,2,lens,(u,v)=>curve(u,v,.012),s>0);
      g.patch(7,1,red,(u,v)=>curve(u,mix(.137,.903,v),.016),s>0);
      g.patch(7,1,rear,(u,v)=>curve(u*.91,mix(full?.57:.68,full?.761:.83,v),.023),s>0);
      const badge=panel(s*.487,full?.529:.465,.015);
      if(!full||s>0)g.patch(1,1,[S.TEXT,0xffffff],(u,v)=>[badge[0]+(u-.5)*.171,badge[1]+(v-.5)*.036,badge[2]-.007*s*(u-.5),u,.5*(v+(s<0?1:0))]);
      const cutZ=luxe?.753:full?.755:.696;
      const line=seq(14,v=>panel(s*(cutZ+.018*v),mix(.43,.98,v),.011));
      const arc=seq(5,u=>panel(s*(cutZ-.083+.083*Math.sin(u*PI*.5)),.43-.066*Math.cos(u*PI*.5),.011));
      g.tube(arc.concat(line.slice(1)),.0039,black,4);
      g.tube(seq(8,t=>panel(s*mix(.0,cutZ-.083,t),.364,.012)),.0037,black,4);
    }
  }
  if(h&&sedan){
    const edge=seq(19,t=>panel(mix(-.919,.919,t),.994,.013));
    g.tube(edge,.013,old?paint:black,5);
  }
}
const graphiteDark=[S.GLOSS,0x282728];
