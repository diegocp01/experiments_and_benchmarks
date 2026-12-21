import { S,TAU,PI,seq,add,mix,smooth,clamp,paint,black,steel,alum,graphite,shadow,inset,signal,head,running } from './form.js';
import {playerGrille,projector as detailedProjector,lightGuide,lowerGuide} from './player.js';

// Normalized stations along the moulded front skin. The light housings,
// bumper covers, radar fairing and bonnet all share the same boundary.
const levels=[0,.029,.072,.118,.149,.201,.307,.382,.421,.468,.51,.546,.602,.659,.719,.812,.879,.924,.97,1];
const depth=[.196,.127,.071,.052,.057,.06,.057,.046,.033,.019,.014,.023,.038,.045,.044,.05,.058,.073,.105,.141];
export const noseLevels=(h,m)=>h?levels:m?[0,.121,.381,.509,.724,.914,1]:[0,.31,.758,1];
export function noseProfile({width,Z,L,end,belt,sill,style,sedan,van,pickup}){
  const full=style===0&&!van&&!pickup;
  const tall=van||pickup;
  const lift=sedan?.047:tall?.012:full?.028:.023;
  return (u,v,d=0)=>{
    const x=Math.abs(u);
    let i=1;while(i<levels.length-1&&levels[i]<v)i++;
    const base=mix(depth[i-1],depth[i],(v-levels[i-1])/(levels[i]-levels[i-1]));
    const sweep=.411*x*x+.589*x**7;
    const dome=(1-x*x)*smooth(.117,.998,v);
    const endcap=base*(tall?.581:style===2?.828:sedan?1.049:1)
      +.029*smooth(.547,.704,x)*(1-smooth(.745,.889,x))*(1-smooth(.398,.587,v))
      +.028*smooth(.137,.281,v)*(1-smooth(.429,.558,v))*(1-smooth(.512,.701,x));
    const depthAt=mix(endcap,end,sweep);
    const line=.023*v*v*(1-x*x)-lift*dome*(1-smooth(.935,1,v));
    return [u*width(-Z,v),mix(sill,belt(-Z),v)+line,-L+depthAt-d];
  };
}
const lip=[S.SKIRT,0x29292a],valance=[S.SKIRT,0x121416],bumper=[S.BUMPER,0xffffff],
  lens=[S.LENS,0x23303a],projector=[S.LENS,0x607482],dark=[S.GLOSS,0x15171a],
  chrome=[S.CHROME,0xc3c5c7],matte=[S.RUBBER,0x181c21],fog=[S.LENS,0x9fa9ac],
  grille=[S.GRILLE,0x17191b];

function identity(p){
  const {style,van,pickup}=p;
  const tall=van||pickup;
  return {
    full:style===0&&!tall,urban:style===1&&!tall,luxe:style===3,
    old:style===2,tall,box:van||pickup
  };
}
function lampOutline(p,s){
  const {full,urban,luxe,old,tall}=identity(p);
  const {sedan,pickup,van,face}=p;
  if(luxe)return (u,v,d=0)=>{
    const bow=Math.sin(PI*u),round=.133*Math.abs(2*u-1)**6;
    const x=.523+.476*u+.085*(1-u)*(1-v);
    const bottom=.549+.052*u-.023*bow,top=.878+.034*u+.039*bow;
    return face(-1,s*x,mix(bottom,top,mix(round,1-round,v)),d);
  };
  const low=pickup?.622:van?.573:old?.515:urban?.47:.392;
  const ySurface=(u,v,d=0)=>{
    const lift=(tall?.021:old?.031:urban?.123:full?.11:.064)*u;
    const curve=Math.sin(u*PI);
    const top=(sedan?.88:pickup?.913:van?.758:full?.846:.824)+lift*.706+.024*curve;
    const bottom=(pickup?.439:van?.471:old?.518:full?.710:urban?.596:.616)
      +lift+(tall?0:old?.022:urban?-.067:full?-.069:-.039)*curve;
    const x=mix(low,.999,u)+(1-u)*(1-v)*(tall?.005:old?.041:full?.112:.076);
    return face(-1,s*x,mix(bottom,top,v),d);
  };
  return ySurface;
}
export function headPosition(p){
  const {pickup,van,style}=p;
  const pos=lampOutline(p,1)(pickup||van?.364:style===0?.493:style===3?.402:.365,pickup?.646:.483,.043);
  return [pos[0],pos[1],-pos[2]];
}
export function turnPosition(p){
  const {full,luxe}=identity(p);
  return lampOutline(p,1)(luxe?.878:.837,full?.149:.423,.059);
}
function lamps(g,p,s){
  const {full,urban,luxe,old,tall}=identity(p);
  const {pickup,van,sedan,side,Z,sill,belt}=p,h=g.hi,m=g.medium;
  const f=lampOutline(p,s);
  const strip=(a,b,c,e,d,mat,N=h?10:m?4:1,K=1)=>{
    g.patch(N,K,mat,(u,v)=>f(mix(a,b,u),mix(c,e,v),d),s>0);
  };
  if(!m){
    strip(.04,.922,.067,.903,.064,head);
    return;
  }
  strip(-.014,1.001,-.052,1.058,.014,[S.LAMP_CASE,0x090a0c],h?13:4,h?3:1);
  strip(.003,1,.002,.996,.021,lens,h?12:4,h?3:1);
  strip(.035,.891,.081,.789,.028,[S.LAMP_CASE,0x0b1117],h?10:4,h?2:1);
  if(luxe&&h)lightGuide(g,f,s);
  else if(old||tall){
    strip(.074,.771,.244,.731,.032,alum);
    strip(.038,.919,.813,.933,.039,old?chrome:running);
    strip(.759,.92,.076,.768,.04,signal,h?4:1);
    if(pickup){
      strip(.077,.713,.43,.563,.044,paint);
      strip(.109,.698,.114,.259,.042,running);
      strip(.034,.113,.137,.839,.047,running,2);
    }else{
      strip(.071,.781,.128,.217,.035,steel);
    }
  }else{
    // Cast reflectors and running-light guides. Each model has an individual
    // light signature that remains readable in a small mirror.
    strip(.024,.986,.769,.917,.04,running);
    if(urban){
      strip(.067,.391,.16,.273,.037,steel);
      strip(.084,.152,.218,.799,.043,running,2);
      strip(.76,.912,.274,.709,.04,signal,3);
    }else if(luxe){
      strip(.143,.896,.147,.249,.042,running);
      g.patch(3,1,running,(u,v)=>f(.786+.134*u+.062*v,.162+.69*v,.044),s>0);
      strip(.914,.986,.209,.543,.042,signal,2);
    }else{
      strip(.191,.864,.157,.224,.038,steel);
      strip(.737,.968,.061,.218,.044,signal,2);
      for(let i=0;i<(h?3:1);i++){
        const t=.764+i*.074;
        g.patch(2,1,running,(u,v)=>f(t+.043*u-.047*v,.171+.596*v,.044),s>0);
      }
    }
  }
  // Separate optical barrels sink into the painted reflectors.
  const centers=full?[.338,.526,.666]:urban?[.32,.562]:pickup?[.294,.557]:
    old?[.277,.573]:van?[.334,.604]:[.158,.402,.642];
  if(h){
    const carrier=[S.BLOCK,0x131416],chromeBack=[S.BLOCK,0x434446],
      barrel=[S.BLOCK,0x2b2c2c],foil=[S.BLOCK,0x898a87];
    // The recessed bucket and wiring are revealed when the polycarbonate
    // shell fails. They sit behind the lamp body and remain on the frame.
    g.patch(9,4,carrier,(u,v)=>f(u,mix(-.238,1.063,v),-.238),s>0);
    for(const t of [.274,.446,.614,.738,.877]){
      g.tube([f(t,.023,-.187),f(t,.27,-.174),f(t,.879,-.157),f(t,1,-.21)],.005,chromeBack,5);
    }
    const loom=seq(13,t=>{
      const q=f(.176+.497*t,.537,-.163+.074*Math.sin(t*PI));
      q[1]-=.113*Math.sin(t*PI)+.014*Math.sin(17*t);
      return q;
    });
    g.tube(loom,.0034,[S.BLOCK,0x8e4835],5);
    g.tube(loom.map(q=>add(q,[.003,-.008,.001])),.0046,carrier,5);
    g.tube(loom.map(q=>add(q,[.003,-.005,-.004])),.0026,[S.BLOCK,0x80715f],4);
    for(const i of [1,4,9])g.tube(loom.slice(i,i+2),.0082,barrel,5);
    const socket=loom[7];
    g.box(socket,[.033,.023,.029],barrel);
    g.box(add(socket,[0,-.004,-.013]),[.018,.011,.006],chromeBack);
    for(let i=0;i<centers.length;i++){
      const u=centers[i],v=pickup?.691:old?.54:.483;
      const q=f(u,v,.046);
      const rx=pickup?.049:van?.043:old?.047:full?.025:urban?.039:.032;
      const radius=sedan&&!old?rx*.843:rx;
      const squash=pickup?.931:full?.862:1.;
      const skew=.124+.126*u;
      const curve=t=>[t[0],t[1],t[2]+t[0]*s*skew];
      const ring=(r,d)=>seq(11,t=>{
        const xx=radius*r*Math.cos(TAU*t);
        return add(q,[xx,squash*radius*r*Math.sin(TAU*t),xx*s*skew-d]);
      });
      const cup=f(u,v,-.122);
      const throat=add(cup,[s*.003,(i-1)*.003,-.016]);
      g.tube([add(cup,[0,0,.081]),cup,throat],[radius*.664,radius*.883,radius*.781],barrel,10,true);
      g.tube([throat,add(throat,[0,0,-.002])],radius*.619,carrier,10,true);
      const rim=seq(13,t=>add(throat,[radius*.697*Math.cos(TAU*t),radius*.697*Math.sin(TAU*t),-.001]));
      g.tube(rim.slice(1+i,10+i),.0019,foil,4);
      g.oval(add(throat,[-.007,.006,-.003]),[.004,.004,.0019],foil,6,3);
      if(luxe){
        detailedProjector(g,q,s,i);
        continue;
      }
      g.tube(ring(1.13,.005),.0046,alum,5);
      g.oval(q,[radius,squash*radius,.013],projector,10,5,curve);
      g.oval(add(q,[0,0,-.009]),[radius*.661,radius*.612,.008],i===0||full?head:fog,9,4,curve);
      g.oval(add(q,[-.005,.004,-.017]),[radius*.34,radius*.296,.002],i<2?head:running,7,3,curve);
      if(!old&&i<2)g.tube(ring(.911,.017).slice(5,11),.0032,steel,4);
    }
    if(van||old)for(let j=0;j<6;j++)strip(.756+.029*j,.766+.029*j,.13,.742,.043,alum,1);
    if(!luxe)strip(.071,.889,.943,.982,.043,chrome,7);
  }else strip(.197,.681,.401,.624,.043,head);
  // Wrap the outer lens from the bumper around the side of the fender.
  const lo=(f(1,0)[1]-sill)/(belt(-Z)-sill),upper=(f(1,1)[1]-sill)/(belt(-Z)-sill);
  const length=pickup?.191:van?.223:old?.237:full?.389:.349;
  const wrap=(u,v,d)=>{
    const tuck=smooth(0,1,u);
    const t=mix(mix(lo,upper,v),upper+.018,tall?.641*tuck:.987*tuck);
    const point=side(s,-Z+length*u,t,d);
    point[2]-=.047*Math.max(0,1-u*4);
    return point;
  };
  g.patch(h?7:3,h?2:1,black,(u,v)=>wrap(u,v,.011),s>0);
  g.patch(h?6:3,1,lens,(u,v)=>wrap(u,mix(.121,.913,v),.014),s>0);
  g.patch(h?6:3,1,signal,(u,v)=>wrap(mix(.162,.924,u),mix(tall?.257:.454,.751,v),.018),s>0);
  if(h&&!old)g.patch(4,1,running,(u,v)=>wrap(u*.391,mix(.756,.89,v),.021),s>0);
}
function grilleMesh(g,p){
  const {tall,urban,old,luxe,full}=identity(p);
  const {face,van,sedan,pickup}=p;
  const h=g.hi,m=g.medium;
  const center=(x,v,d)=>face(-1,x,v,d);
  const low=pickup?.396:van?.321:old?.539:luxe?.369:urban?.4:.704;
  const high=pickup?.927:van?.769:old?.832:luxe?.89:urban?.831:.829;
  const A=pickup?.609:van?.571:old?.411:luxe?.51:urban?.481:.412;
  const B=pickup?.618:van?.489:old?.324:luxe?.407:urban?.407:.501;
  const fairing=(u,v,d=.018)=>{
    const width=mix(B,A,v)+(luxe?.043:urban?.025:0)*Math.sin(v*PI);
    const arch=(urban?.049:old?.026:luxe?.017:0)*u*u;
    const y=mix(low,high,v)-arch+.021*v*v*u*u;
    return center(u*width,y,d);
  };
  const band=(a,b,c,e,d,mat,N=h?17:m?6:2,K=1)=>g.patch(N,K,mat,(u,v)=>fairing(mix(a,b,u),mix(c,e,v),d),true);
  if(!m){
    band(-1,1,-.061,1.03,.058,inset);
    return;
  }
  if(full){
    band(-1,1,.063,.901,.012,dark);
    band(-.979,.979,.581,.653,.023,alum);
    if(h)band(-.971,.971,.624,.69,.025,running);
  }else{
    band(-1.023,1.023,-.042,1.041,.012,old||pickup?steel:inset,h?15:6,h?6:2);
    band(-.983,.983,.019,.982,.027,grille,h?13:6,h?7:2);
    if(h){
      if(luxe)playerGrille(g,fairing);
      else if(urban){
        const count=13;
        for(let k=0;k<count;k++){
          const x=(k/(count-1)*2-1)*.898;
          g.patch(1,6,dark,(u,v)=>fairing(x+(u-.5)*.019,.063+.881*v,.034+.007*Math.sin(PI*v)),true);
        }
      }
      if(!luxe){
        const n=pickup?3:old?5:urban?5:4;
        for(let k=0;k<n;k++){
          const v=.113+k*(pickup?.296:.779/(n-1));
          band(-.946,.946,v,v+(pickup?.134:urban?.021:.046),.041,pickup?steel:old?alum:graphite);
        }
      }
    }else{
      for(let k=0;k<3;k++)band(-.931,.931,.171+k*.284,.218+k*.284,.039,old||pickup?alum:dark);
    }
    if(!(h&&luxe))band(-1.,1.,.941,.991,.037,van?black:steel);
    if(urban||luxe&&!h)band(-.999,.999,-.009,.034,.033,alum);
  }
}
function apron(g,p){
  const {tall,old,urban,luxe,full}=identity(p),{van,pickup,sedan,face,sill,W,Z,side}=p;
  const h=g.hi,m=g.medium;
  const f=(u,v,d=.012)=>face(-1,u,v,d);
  const vMax=pickup?.298:van?.318:old?.378:urban?.311:luxe?.337:.461;
  const inWidth=pickup?.48:van?.703:old?.528:luxe?.534:.621;
  const outWidth=pickup?.427:van?.698:old?.443:luxe?.437:.461;
  const strip=(a,b,c,e,d,mat,N=h?18:m?6:2,K=1)=>{
    g.patch(N,K,mat,(u,v)=>f(mix(a,b,u),mix(c,e,v),d),true);
  };
  if(!m){
    strip(-.648,.648,.051,vMax,.058,inset);
    return;
  }
  const lower=(u,v,d=.021)=>{
    const x=mix(inWidth,outWidth,v)*u;
    return f(x,mix(.1,vMax,v)+.024*u*u,d);
  };
  g.patch(h?21:6,h?4:2,lip,(u,v)=>{
    const t=u*2-1;
    const high=.146-.047*Math.sin(PI*Math.abs(t))+.017*Math.cos(3*PI*t);
    return f(t,mix(.004,high,v),.022);
  },true);
  g.patch(h?17:6,h?6:2,valance,(u,v)=>lower(u*2-1,v),true);
  if(h){
    for(let i=0;i<4;i++){
      g.patch(14,1,graphite,(u,v)=>lower(mix(-.942,.942,u),.149+.201*i+.049*v,.031),true);
    }
    g.tube(seq(16,u=>lower(u*2-1,.008,.038)),.008,tall?steel:dark,5);
    g.tube(seq(17,u=>f(mix(-.968,.968,u),.047,.022)),.014,old||pickup?steel:valance,5);
  }
  if(pickup||van){
    strip(-.982,.982,.307,.403,.026,pickup?alum:lip,h?18:7,h?4:1);
  }
  for(const s of [-1,1]){
    const outer=tall||old;
    const duct=(u,v,d)=>{
      const right=mix(.949,tall?.939:old?.961:.896,v);
      const left=mix(tall?.738:old?.654:.69,tall?.609:old?.711:.589,v);
      return f(s*mix(left,right,u),mix(tall?.152:.164,tall?.296:old?.397:.502,v)+.036*u,d);
    };
    const band=(a,b,c,e,d,mat,N=h?7:3,K=1)=>g.patch(N,K,mat,(u,v)=>duct(mix(a,b,u),mix(c,e,v),d),s>0);
    band(.015,.99,-.022,1,.033,shadow,h?8:3,h?4:1);
    band(.132,.914,.081,.921,.039,matte,h?7:3,h?4:1);
    if(h){
      for(let i=0;i<(outer?2:4);i++){
        const v=.127+i*(outer?.476:.213);
        band(.091,.893,v,v+.044,.046,graphite);
      }
      if(!outer){
        band(.808,.889,.075,.917,.047,black,3,4);
        band(.212,.864,.219,.249,.048,alum);
        if(luxe)lowerGuide(g,duct,s);
        if(urban||full)band(.844,.886,.231,.848,.05,running,2,4);
      }
      if(outer||luxe){
        const q=duct(.504,.451,.047);
        const r=pickup?.039:van?.034:.043;
        g.oval(q,[r*1.37,r*1.17,.02],inset,12,5);
        g.oval(add(q,[0,0,-.012]),[r*.978,r*.874,.019],fog,11,5);
        g.tube(seq(14,t=>add(q,[r*1.109*Math.cos(t*TAU),r*.976*Math.sin(t*TAU),-.018])),.005,alum,4);
      }
      const q=f(s*.618,.567,.013);
      g.oval(q,[.013,.013,.004],graphite,8,4);
      g.oval(add(q,[0,0,-.004]),[.01,.01,.003],paint,8,4);
      // A short door seam where the bumper meets the front fender.
      g.tube(seq(9,u=>side(s,-Z+.386*u,.46+.169*u,.004)),.0029,black,4);
      g.patch(5,2,lip,(u,v)=>side(s,-Z+.302*u,.109*v,.009),s>0);
    }
  }
}

export function front(g,p,{plate,logo}){
  const {pickup,van,face,style,old}=p;
  const {full,luxe}=identity(p);
  grilleMesh(g,p);
  apron(g,p);
  for(const side of [-1,1])lamps(g,p,side);
  if(!g.medium)return;
  const y=pickup?.341:van?.348:old?.432:full?.33:.306;
  const q=face(-1,0,y,.062);
  plate(g,0,q[1],q[2]-.009,-1);
  if(!g.hi)return;
  engineBay(g,p);
  const mark=face(-1,0,pickup?.642:van?.544:old?.676:full?.782:.666,luxe?.073:.052);
  logo(g,...mark,-1,full?.048:pickup?.084:.064,style);
  // Recessed shut line and a fine catch below the bonnet.
  g.tube(seq(17,t=>face(-1,mix(-.914,.914,t),.981,.006)),.0042,black,5);
}

// Thin exterior panels can leave the crash structure exposed. This detail
// lies inside the hood and behind the grille, and moves with the chassis.
function engineBay(g,p){
  const {W,L,sill,belt,van,sedan,a,Z,face}=p;
  const radiator=[S.BLOCK,0x1a1c1e],stamp=[S.BLOCK,0x494a4b],
    casting=[S.BLOCK,0x686865],endcap=[S.BLOCK,0x101116];
  const z=-L+.287,top=belt(-Z)-.111,h=top-sill;
  const length=Math.max(.274,a-z-.069);
  g.box([0,sill+h*.56,z+.114],[W*1.269,h*.791,.222],endcap);
  g.box([0,top-.012,z+.041],[W*1.414,.065,.111],stamp,.014);
  g.box([0,sill+h*.323,z-.045],[W*1.542,.119,.112],stamp,.017);
  g.box([0,top-.127,z+length*.562],[W*1.206,.291,length*.816],radiator,.071);
  g.box([0,top-.017,z+length*.629],[W*.684,.111,length*.428],endcap,.037);
  for(let j=0;j<7;j++){
    const y=mix(sill+h*.448,top-.087,j/6);
    g.box([0,y,z-.004],[W*1.195,.008,.018],stamp);
  }
  for(const s of [-1,1]){
    const x=s*W*.61;
    g.box([x,sill+h*.517,z+.055],[.071,h*.724,.146],casting);
    g.box([x,sill+h*.388,z+length*.47],[.139,.16,length],stamp);
    g.box([x*.893,top-.071,z+length*.633],[.192,.197,length*.384],endcap,.025);
    g.tube([[x*.823,top-.091,z+.022],[x*.79,top-.023,z+.172],[x*.788,top+.003,z+length*.52],[x*.527,top-.058,z+length*.614]],.034,radiator,7);
    g.tube([[x*.874,top-.056,z],[x*.873,top-.011,z+.21],[x*.91,top-.032,z+length*.744]],.012,casting,6);
    // A fluted steel rail, pressed gusset and two harness clips sit
    // underneath the fascia. Crushing the polymer corner exposes them.
    const gusset=(u,v)=>face(-1,s*mix(.472,.912,u),mix(.15,.674,v),
      -.092+.012*Math.cos(5.26*PI*u)*Math.sin(PI*v)+.019*v);
    g.patch(11,4,stamp,gusset,s>0);
    for(let i=0;i<2;i++){
      const u=.324+i*.431;
      const clip=add(gusset(u,.427),[0,0,-.034]);
      g.box(clip,[.046,.071,.021],radiator);
      g.tube([add(clip,[0,.012,-.015]),add(clip,[0,.012,-.021])],.011,casting,6,true);
    }
    g.tube(seq(11,u=>add(gusset(u,.498+.118*Math.sin(7.43*u)),[0,0,-.043])),.009,endcap,5);
    g.tube(seq(11,u=>add(gusset(u,.502+.129*Math.sin(7.43*u)),[.016,-.008,-.049])),.0034,[S.BLOCK,0x705939],4);
    // Recess behind the projectors, including the stamped lamp carrier.
    for(let i=0;i<5;i++){
      const q=face(-1,s*mix(.433,.823,i/4),.756,-.197);
      g.tube([[q[0],q[1]-.284,q[2]+.044],q,[q[0],q[1]+.039,q[2]+.164]],[.023,.017,.014],i%2?stamp:radiator,5);
    }
    const carrier=face(-1,s*.633,.653,-.193);
    g.oval(carrier,[.135,.074,.067],stamp,9,5);
    g.tube([add(carrier,[-.151,.053,-.013]),add(carrier,[0,.081,-.031]),add(carrier,[.169,.046,.021])],.014,casting,5);
    g.tube([[s*.159,top-.067,z],[s*.137,top-.03,z-.027],[s*.273,top-.03,z-.027]],.015,casting,5);
  }
}
