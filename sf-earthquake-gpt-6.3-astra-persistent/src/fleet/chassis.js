import {S,J,TAU,seq,add,mix,steel,alum,graphite} from './form.js';

const iron=[S.BLOCK,0x474341],cast=[S.BLOCK,0x685f55],pipe=[S.BLOCK,0x8a7e6f],
  frame=[S.BLOCK,0x28282a],painted=[S.BLOCK,0x343638],hose=[S.RUBBER,0x222020];

// The underside is visible from below a ruptured panel and during a roll.
// Keep the load-bearing members above each vehicle's running clearance.
export function undertray(g,spec,kind,sill){
  if(!g.hi||kind==='bike')return;
  const {base,w,l}=spec;
  const heavy=kind==='bus'||kind==='truck',pickup=kind==='pickup'||kind==='van';
  const axle=base*.5,L=l*.5,rail=heavy?.478:pickup?.447:.411;
  const floor=sill??(kind==='bus'?.365:.453);
  const gap=heavy?.11:.051,y=floor-gap;
  if(heavy)g.box([0,.566,0],[1.336,.387,l-.522],frame);
  for(const s of [-1,1]){
    const x=rail*s;
    g.box([x,floor+.036,0],[heavy?.133:.087,gap*1.31+.069,l-.734],frame);
    g.box([x,y+.011,0],[heavy?.167:.104,.014,l-.803],painted);
    for(let i=0;i<5;i++){
      const z=mix(-axle+.076,axle-.076,i/4);
      g.tube([[x,y-.001,z],[x,y+.017,z]],heavy?.02:.013,cast,6,true);
    }
    if(!heavy){
      // Box sills, longitudinal fuel lines, retaining straps and outriggers.
      g.box([s*(w*.5-.205),floor+.019,0],[.112,.063,base-.784],frame);
      for(const z of [-.568,.053,.678])g.box([s*.637,floor,z],[.357,.046,.058],painted);
      g.tube([[s*.254,floor-.019,-axle+.061],[s*.302,floor-.024,-axle+.387],
        [s*.301,floor-.024,axle-.179],[s*.268,floor+.035,axle-.011]],.009,hose,5);
      for(let i=0;i<3;i++)g.box([s*(.487+.061*i),floor-.004,.044],[.037,.019,base-.994],painted);
    }
  }
  // Sump with cooling ribs, bell housing and prop shaft.
  g.box([0,floor,-axle],[.582,gap*1.75,.564],iron,.039);
  for(let k=-3;k<=3;k++)g.box([.06*k,y-.001,-axle],[.025,.026,.49],painted);
  const tube=(pts,r,m=iron,n=8)=>g.tube(pts,r,m,n,true);
  const shaft=heavy?.079:.044;
  tube([[0,floor+.081,-axle+.191],[0,floor+.052,-axle+.413],[0,floor,-axle+.533]],
    [heavy?.197:.135,heavy?.136:.093,shaft],iron);
  tube([[0,floor,-axle+.497],[0,floor,axle-.073]],shaft,painted);
  for(const z of [-axle+.529,.046,axle-.256])tube([[0,floor,z],[0,floor,z+.049]],shaft+.013,cast);
  g.oval([0,floor+.068,axle],[.189,gap+.074,.204],iron,12,7);
  for(const s of [-1,1]){
    const z=s*axle;
    g.box([0,floor+.029,z+.25*s],[rail*2+.262,gap+.074,.142],frame);
    g.box([0,floor+.056,z-.221*s],[rail*2+.14,gap+.104,.086],painted);
    for(const side of [-1,1])g.box([side*.24,floor+.021,z],[.189,.109,.588],frame);
  }
  if(heavy){
    for(let i=0;i<7;i++){
      const z=mix(-L+.563,L-.651,i/6);
      g.box([0,floor-.021,z],[1.623,.091,.107],painted);
    }
    for(const s of [-1,1]){
      const x=s*.749;
      tube([[x,.562,-.867],[x,.562,.876]],.182,cast,12);
      for(const z of [-.666,.669])tube([[x,.562,z],[x,.562,z+.068]],.192,frame,10);
    }
    return;
  }
  // Heat shield, catalyst, silencer and a bifurcation to both tailpipes.
  const exhaust=floor-.007;
  g.box([-.146,floor+.002,-.073],[.213,.024,base-.796],cast);
  tube([[-.103,floor+.057,-axle],[-.156,exhaust,-axle+.269],[-.155,exhaust,-.643],
    [-.149,exhaust,.632],[-.182,exhaust,axle-.201],[-.22,floor+.101,axle+.052],
    [-.204,exhaust,axle+.366]],pickup?.036:.031,pipe);
  tube([[-.155,exhaust,-.76],[-.155,exhaust,-.694],[-.155,exhaust,-.423],[-.155,exhaust,-.362]],
    [.034,.058,.058,.032],cast);
  for(let i=0;i<4;i++)g.box([-.148,floor-.009,-.199+i*.237],[.229,.019,.019],iron);
  const muffler=L-.429;
  g.box([0,floor+.035,muffler],[.885,.158,.302],pipe,.057);
  for(const t of [-1,1]){
    g.box([t*.291,floor+.031,muffler],[.04,.171,.313],iron);
    const x=Math.min(.359*w,.692);
    tube([[t*.391,floor+.023,muffler],[t*.536,floor+.044,muffler-.056],
      [t*x,floor+.094,L-.413],[t*x,floor+.097,L-.123]],.041,iron);
  }
  g.box([.169,floor+.021,.328],[.278,.126,.741],painted,.028);
  for(const z of [.112,.536])g.box([.169,y+.011,z],[.309,.016,.036],cast);
}

export function hubHardware(g,kind,i,o,w,rimR,style){
  const heavy=kind==='truck'||kind==='bus',side=Math.sign(o[0]),front=i<2;
  const [x,r,z]=o;
  // Knuckle and caliper follow steering and jounce, but never spin with
  // the brake rotor. Profile coordinates are offset and radius in metres.
  g.rig(J.KNUCKLE+i,o);
  const color=heavy?iron:style===3?[S.BLOCK,0xb84828]:style===1?cast:[S.BLOCK,0x6b6662];
  const a0=front?1.271:-1.666;
  const polar=(a,offset,radius)=>add(o,[side*offset*w,radius*rimR*Math.cos(a),radius*rimR*Math.sin(a)]);
  const profile=[[.449,.536],[.624,.512],[.697,.548],[.733,.784],[.681,.868],[.411,.868],[.377,.741],[.398,.589],[.449,.536]];
  g.patch(profile.length-1,7,color,(u,v,i)=>{
    const [offset,radius]=profile[i];
    const a=a0+(v-.5)*.969;
    return polar(a,offset-.058*(2*v-1)**6,radius-.043*(2*v-1)**6);
  });
  for(const d of [-1,1]){
    const a=a0+d*.34;
    g.wheel(polar(a,.721,.659),[[0,.012],[side*.007,.012],[side*.007,0]],cast,6,side<0);
    g.tube([polar(a,.536,.849),polar(a,.709,.824),polar(a,.724,.675),polar(a,.681,.533)],.005,iron,5);
  }
  g.tube([polar(a0-.18,.713,.632),polar(a0,.74,.638),polar(a0+.18,.713,.632)],.005,alum,5);
  g.tube([[x,r,z],[x-.191*side,r,z]],.068,painted,7);

  // Blend the moving outer ball joint back into the fixed inner pivots.
  g.rig(J.LINKAGE+i,o);
  const inboard=heavy&&!front?.466:.247;
  const joint=x-side*inboard;
  const y=r-.091;
  g.tube([[.035*side,r-.013,z],[joint,r,z],[x-.106*side,r,z]],heavy?.092:.042,frame,8);
  for(const d of [-1,1]){
    const spring=[.191*side,y+.022,z+.272*d];
    g.tube([spring,[joint-.063*side,y-.026,z+.055*d],[joint,y,z]],[.039,.029,.038],painted,6);
    g.tube([[.112*side,y+.022,z+.272*d],[.25*side,y+.022,z+.272*d]],.047,iron,6);
  }
  const seat=[joint,r+.036,z],top=[joint-.058*side,r+.433,z+.047];
  g.tube([[joint,y,z],seat,top],[.048,.038,.023],iron,7);
  g.tube([seat,top],.019,steel,7);
  for(const t of [0,1]){
    const a=t?top:seat;
    g.tube([a,add(a,[0,.022,0])],.089,frame,9);
  }
  const windings=heavy?4:5;
  g.tube(seq(7*windings,t=>[mix(seat[0],top[0],t)+.069*Math.cos(TAU*windings*t),
    mix(seat[1],top[1],t),mix(seat[2],top[2],t)+.069*Math.sin(TAU*windings*t)]),heavy?.015:.011,graphite,4);
  g.tube([[joint+.038*side,r+.016,z+.061],[joint+.041*side,r+.081,z+.138],
    [joint-.073*side,r+.154,z+.163],[joint-.119*side,r+.321,z+.092]],.009,hose,5);
  if(front)g.tube([[side*.14,r,z+.123],[joint,r-.01,z+.18],[x-.113*side,r-.013,z+.116]],.017,cast,6);
  g.rig();
}
