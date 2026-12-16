import {finder} from './finder.js';
import {makeBodyAnimator} from './body.js';
import {glNoise,smooth} from './math.js';
import * as THREE from 'three';

// All measurements are in metres, in a neutral standing pose looking along -Z.
// The knitted waist and collar interpolate between the hips, spine and neck.
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
const V = (p) => new THREE.Vector3(...p);
const mix = (x,y,f) => x+(y-x)*f;
const ink = 0x191c20, sole = 0xb7ada0, trim = 0x40454a, silver = 0x92928e;
const complexion = [0xc78c68,0xda9e76,0xaa6b4d,0x754634,0xe3aa88,0xbd7c5b];
const hair = [0x35271f,0x543421,0x211c18,0x191719,0x94603b,0x211a17];
// height, shirt, trousers, hat, skin, pose, physique, backpack, hair/hat
const looks = [
  [1.83,0x38434c,0x8e826b,0x284053,0,'long', 0,0x716148,'cap'],
  [1.68,0xc47b2d,0x38404a,0x713323,1,'phone',1,0,'pony'],
  [1.28,0xbb4725,0x334757,0x6c2921,4,'ears',2,0,'defenders'],
  [1.79,0x526558,0x343134,0xd98841,2,'watch',0,0,'cap'],
  [1.76,0x863f32,0x292e32,0x6a6b6d,3,'phone',0,0,'hood'],
  [1.71,0xd1c4a7,0x374044,0x692d21,5,'zoom',1,0x56382c,'cap'],
  [1.65,0x496556,0x6f7067,0xe8e2cd,4,'shade',1,0,'loose'],
  [1.82,0xb3a181,0x586166,0x98906f,0,'watch',0,0x32404a,'bucket'],
  [1.88,0x315065,0x262728,0x262123,3,'zoom',0,0,'none'],
  [1.72,0x793c2c,0x222631,0xd0b892,2,'portrait',1,0x343631,'cap'],
  [1.75,0x2e3438,0x58614e,0x954c25,1,'shade',0,0,'none'],
  [1.55,0x768692,0x272e38,0x323533,0,'ears',2,0,'cap']
];

function sculpt(shirt,pants,styleTag) {
  const pos = [], colors = [], idx = [], joints = [], weights = [], uv = [];
  let joint = 0,motion=0;
  const drape=[],surfaces=[],mimic=[];
  let change=0;
  const pigmentTag = new Map();
  // Register each original pigment once before multiplying by vertex occlusion.
  function tag(color,v){const c=new THREE.Color(color);pigmentTag.set(c.r*1.2+c.g*2.1+c.b,v)}
  for(const v of complexion)tag(v,[1,0,0,0]);
  for(const v of hair)tag(v,[0,1,0,0]);
  tag(shirt,[0,0,1,styleTag]);tag(pants,[0,0,.46,0]);
  const hard=[0,0,0,0];
  const flesh=new Set(complexion.map(c=>new THREE.Color(c).r));
  const pigment = new THREE.Color();
  const vertex = (x,y,z,light,level=0) => {
    const c = pigment;
    pos.push(x,y,z);
    surfaces.push(...(pigmentTag.get(c.r*1.2+c.g*2.1+c.b)??hard));
    // Bind two small facial deformations in head space. Keep helmets,
    // glasses, phones and the rest of the body rigid in this pass.
    if(change===1){
      const jaw=smooth(1.59,1.556,y)*smooth(-.038,-.118,z);
      mimic.push(0,jaw);
    }else if(change===2)mimic.push(1,0);
    else if(change===3)mimic.push(.13,0);
    else if(change===4)mimic.push(0,.93);
    else mimic.push(0,0);
    if(flesh.has(c.r)) uv.push(.5,.5);
    else uv.push((x+.71*z)*3.2,(y+.51*z)*3.2);
    colors.push(c.r*light, c.g*light, c.b*light);
    drape.push(typeof motion==='function'?motion(x,y,z):motion);
    if(typeof joint==='function'){
      const [a,b,w,c=0,w2=0]=joint(x,y,z,level);
      joints.push(a,b,c,0);weights.push(Math.max(0,1-w-w2),w,w2,0);
    }else if(joint < 0) {
      const w = joint === -1 ? clamp((y-.92)/.26) : clamp((y-1.46)/.12);
      const base = joint === -1 ? 0 : 1;
      joints.push(base, base+1,0,0); weights.push(1-w,w,0,0);
    } else {
      joints.push(joint,0,0,0); weights.push(1,0,0,0);
    }
  };
  function bridge(start,n,count,cap=true) {
    const end = start+(count-1)*n;
    for(let i=start; i<end; i++) {
      const next = (i-start+1)%n===0 ? i-n+1 : i+1;
      idx.push(i,i+n,next, next,i+n,next+n);
    }
    if(cap) for(let j=1;j<n-1;j++) {
      idx.push(start,start+j,start+j+1, end,end+j+1,end+j);
    }
  }
  // Each section is [height, half-width, half-depth, x, z, ambient shade].
  function loft(col,rows,n=14,p=1,deform) {
    const start = pos.length / 3;
    pigment.set(col);
    let row=0;
    for(const [y,rx,rz,cx=0,cz=0,l=1] of rows) {
      for(let i=0;i<n;i++) {
        const a = TAU*i/n, s=Math.sin(a), c=-Math.cos(a);
        const x=cx+rx*(p===1?s:Math.sign(s)*Math.pow(Math.abs(s),p));
        const z=cz+rz*(p===1?c:Math.sign(c)*Math.pow(Math.abs(c),p));
        if(deform) vertex(...deform(x,y,z,l,a,s,c,row));
        else vertex(x,y,z,l);
      }
      row++;
    }
    bridge(start,n,rows.length);
  }
  function box(col,[x,y,z],w,h,d,b=.005,n=12) {
    const yy=y-h/2, r=w/2, v=d/2, q=Math.min(b,h*.42,r*.62,v*.62);
    loft(col,[[yy,r-q,v-q,x,z,.7],[yy+q,r,v,x,z,.92],
      [yy+h-q,r,v,x,z],[yy+h,r-q,v-q,x,z,1.07]],n,.235);
  }
  function oval(col,[x,y,z],rx,ry,rz,n=10,steps=6) {
    const rows=[];
    for(let i=0;i<=steps;i++) {
      const a = (i/steps-.5)*3.08;
      rows.push([y+Math.sin(a)*ry,rx*Math.cos(a),rz*Math.cos(a),x,z,.88+.18*i/steps]);
    }
    loft(col,rows,n);
  }
  // Parallel-transported tubes avoid twists in cuffs, shoelaces and straps.
  // Nodes are [x,y,z,radius,ambient shade,aspect].
  function path(col,nodes,n=8,axis) {
    const start = pos.length / 3;
    pigment.set(col);
    let lateral=axis?V(axis):null;
    for(let i=0;i<nodes.length;i++) {
      const [x,y,z,r,l=1,k=1]=nodes[i];
      const tangent=V(nodes[Math.min(nodes.length-1,i+1)]).sub(V(nodes[Math.max(0,i-1)])).normalize();
      if(!lateral || Math.abs(lateral.dot(tangent))>.985)
        lateral = Math.abs(tangent.x)<.9 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1);
      lateral.addScaledVector(tangent,-lateral.dot(tangent)).normalize();
      const vertical=tangent.clone().cross(lateral);
      for(let j=0;j<n;j++) {
        const a=TAU*j/n, u=r*Math.cos(a), v=-r*k*Math.sin(a);
        vertex(x+lateral.x*u+vertical.x*v,y+lateral.y*u+vertical.y*v,z+lateral.z*u+vertical.z*v,l,i);
      }
    }
    bridge(start,n,nodes.length);
  }
  function line(col,r,points,n=6) { path(col,points.map(([x,y,z])=>[x,y,z,r]),n); }
  function sleeve(col,a,b,profile,n=12) {
    path(col,profile.map(([f,r,l,k])=>[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),r,l,k]),n);
  }
  function finish(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('surfaceID',new THREE.Float32BufferAttribute(surfaces,4));
    g.setAttribute('expression', new THREE.Float32BufferAttribute(mimic,2));
    g.setAttribute('drape',new THREE.Float32BufferAttribute(drape,1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints,4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights,4));
    g.setIndex(idx);
    g.computeVertexNormals();
    const body=new THREE.SkinnedMesh(g,mat);
    const bones=Array.from({length:19},()=>new THREE.Bone());
    body.add(...bones);body.bind(new THREE.Skeleton(bones));
    body.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.91,0),1.42);
    body.castShadow=body.receiveShadow=true;
    return {body,bones};
  }
  return {loft,box,oval,path,line,sleeve,finish,set bone(v){joint=v;},set expression(v){change=v;},set cloth(v){motion=v;}};
}
function person(seed,mat) {
  const id=((seed%looks.length)+looks.length)%looks.length;
  const [height,shirt,pants,cap,tone,pose,build,pack,style]=looks[id];
  const skin=complexion[tone], strands=hair[tone], slim=build===1, kid=build===2;
  const hood=style==='hood', long=pose==='long', photo=long||pose==='zoom';
  const phone=pose==='phone'||pose==='portrait', filming=photo||phone;
  const width=slim?.87:kid?.88:1;
  const b=sculpt(shirt,pants,id===8?1:id===1?2:id===4?3:0), {loft,box,oval,path,line,sleeve}=b;
  const limbs={arms:[],legs:[]};
  const phase=seed*2.39, side=[-1,1];
  const arch=.118+Math.sin(phase)*.024+(filming?.021:0);
  const stride=(photo?.132:.087)*Math.cos(phase+.55)+.03*Math.sin(phase*2.1);
  const socks = id===1||id===5||id===9 ? 0xd4c7b0 : ink;
  const shoes = id===2||id===11 ? 0x334351 : id===1||id===7||id===0 ? 0x66503b : 0x232529;
  for (const s of side) {
    const footIndex=s===-1?3:17;
    b.bone=footIndex;
    const x=s*arch,z=s*stride;
    const foot=dz=>x-s*dz*.155;
    loft(sole,[[.003,.05,.14,foot(-.061),z-.061,.35],[.009,.059,.152,foot(-.062),z-.062,.6],
      [.031,.06,.154,foot(-.061),z-.061],[.038,.057,.151,foot(-.061),z-.061,.85]],12,.69);
    loft(shoes,[[.033,.056,.15,foot(-.061),z-.061,.58],[.051,.058,.15,foot(-.06),z-.06],
      [.071,.057,.145,foot(-.061),z-.061],[.086,.052,.105,foot(-.028),z-.028],
      [.115,.05,.078,x,z-.002,.78],[.125,.049,.071,x,z,.48]],12,.77);
    for(let i=0;i<4;i++){
      const dz=-.082-.014*i, y=.111-.006*i;
      line(socks,.003,[[foot(dz)-.03,y-.007,z+dz],[foot(dz),y,z+dz],[foot(dz)+.03,y-.007,z+dz]],4);
    }
    box(trim,[x,.098,z+.073],.021,.053,.009);
    const thigh=.096*s, knee=s*(arch*.65+.034), dz=z*.52-.027;
    const index=(s===-1?4:6);
    limbs.legs.push({i:index,footIndex,s,a:[thigh,.865,0],b:[knee,.485,dz],c:[x,.105,z]});
    b.bone=(x,y)=>{
       if(y>.72)return [index,0,smooth(.742,.911,y)];
       if(y<.194)return [footIndex,index+1,smooth(.087,.185,y)];
       return [index+1,index,smooth(.425,.562,y)];
    };
    b.cloth=(x,y)=>.13*smooth(.115,.24,y)*smooth(.49,.306,y);
    const tight=slim?.85:1;
    loft(pants,[
      [.097,.063,.078,x,z,.57],[.106,.072,.083,x,z,.82],[.137,.075,.086,x,z-.006],
      [.153,.063,.075,x,z,.72],[.185,.069,.078,x,z],[.206,.062,.073,x,z,.87],
      [.235,.062,.073,mix(x,knee,.29),mix(z,dz,.28)],[.29,.067,.082,mix(x,knee,.416),mix(z,dz,.39)+.003],
      [.325,.069,.086,mix(x,knee,.557),mix(z,dz,.475)+.012],[.359,.072,.089,mix(x,knee,.672),mix(z,dz,.61)+.009],
      [.387,.074,.088,mix(x,knee,.757),mix(z,dz,.734)+.006],[.415,.068,.08,mix(x,knee,.8),mix(z,dz,.82)+.008,.86],
      [.436,.072,.082,knee,dz+.011,.75],[.456,.073,.086,knee,dz+.006],
      [.485,.069,.083,knee,dz,.83],[.515,.074,.092,knee,dz],
      [.527,.072,.09,knee,dz,.77],[.551,.08,.095,knee,dz,.9],
      [.582,.081,.098,mix(knee,thigh,.31),dz*.81-.008],[.616,.089,.105,mix(knee,thigh,.47),dz*.68-.009],
      [.66,.093,.114,mix(knee,thigh,.64),dz*.47-.01],[.695,.097,.115,mix(knee,thigh,.712),dz*.381-.006],
      [.72,.101,.117,mix(knee,thigh,.77),dz*.306-.004,.92],
      [.765,.103,.119,thigh,dz*.19,.89],[.817,.105,.126,thigh,.005,.87],
      [.849,.098,.118,.092*s,.001,.85],[.879,.088,.109,.089*s,0,.84],[.925,.075,.096,.082*s,0,.53]
     ],20,.91,(px,y,pz,l,a,u,v,j)=>{
      const tension=.5+.5*Math.sin(y*77.+a*1.81+phase+s*.72);
      const pinch=1-clamp(Math.min(Math.abs(y-.468)*10,Math.abs(y-.174)*11,Math.abs(y-.83)*14));
      const crease=Math.sin(a*3+j*1.9+phase+s)*.0038+(.008*pinch+.005)*(tension-.6)+.0038*Math.cos(7*a+y*11.);
      const posX=y<.43?mix(x,knee,y/.43):mix(knee,thigh,(y-.43)/.41);
      const fit=mix(tight,1,clamp((y-.63)/.22));
      return [mix(posX,px,fit)+crease*u,y+Math.sin(a*2+j*2.1+s)*.009,
        pz+crease*v,l*(.931+.109*tension-.14*pinch*(1-tension)+.05*Math.sin(a*5+phase)-.21*clamp(-u*s)*clamp((y-.35)*2))];
    });
    if([0,3,7,10].includes(id)){
      box(pants,[s*.183,.667,dz*.5-.01],.031,.151,.142,.012);
      box(pants,[s*.19,.72,dz*.5-.01],.027,.057,.153,.007);
      box(trim,[s*.2045,.704,dz*.5-.01],.004,.015,.014);
    }
  }
  b.bone=0;b.cloth=0;
  loft(pants,[[.811,.084,.069,0,0,.5],[.84,.166,.107,0,0,.73],[.857,.183,.12,0,.004,.86],
    [.892,.183,.124,0,.001,.78],[.948,.146,.098,0,0,.5]],18,.76);
  // Rear seams are evaluated on the actual moving cloth below, so they
  // cannot float off the seat even when the hip flexes very deeply.
  b.bone=-1;
  b.cloth=(x,y)=>.056+.94*smooth(1.25,.897,y);
  // The loose hem overhangs the waistband, with compression folds in the sides.
  const fit = slim?.92:kid?.95:1;
  const chest = slim?.173:.197;
  const bulk = hood?.023:0;
  const seam = [
    [.894,.201,.142,.54],[.9,.207,.147,.86],[.918,.208,.148,1],[.94,.203,.143,.9],
    [.969,.203,.145,1],[.994,.196,.141,.84],[1.019,.201,.148,1],
    [1.045,.193,.145,.88],[1.073,.196,.143,.99],[1.098,.186,.135,.87],[1.112,.187,.136,1],
    [1.14,.187,.137,.995],[1.16,.181,.132,.89],[1.178,.184,.133,.96],[1.191,.187,.133,.95],
    [1.225,chest,.133,1],[1.28,chest+.007,.14,1],[1.339,chest+.008,.143,1],
    [1.38,chest+.01,.133,1],[1.419,chest+.022,.119,1],[1.446,chest+.023,.108,1],
    [1.462,chest+.011,.099,1],[1.48,chest-.022,.09,.98],[1.491,.112,.087,.87],
    [1.493,.103,.086,.64],[1.496,.1,.087,1.03],[1.506,.088,.081,1],[1.51,.08,.077,1],[1.504,.058,.053,.51]
  ];
  loft(shirt,seam.map(([y,w,d,l])=>[y,w*(y>1.2?1:mix(1.011,fit,clamp((y-.946)/.14)))+bulk,d*mix(1.084,fit,clamp((y-.942)/.13))+bulk*clamp((1.495-y)*15),0,-.027*clamp((y-.94)*2.75),l]),
    46,.87,(x,y,z,l,a,s,c,j)=>{
      const ripple=Math.sin(9*a+y*2+phase)+.48*Math.sin(a*6-y*6+phase);
      const fold=(.009*(1-clamp((y-1.09)*3.5))+.002)*ripple;
      const heightBias=(.007*Math.sin(a*3+phase+j*1.7)+.005*s*Math.cos(phase+j))*clamp((1.492-y)*19);
      const bunching=clamp((1.16-y)*8)*(.011*Math.sin(2*a+phase)+.005*Math.sin(4*a-1.7*phase));
      const collarDrop=clamp((y-1.425)*14)*.03*clamp(-c);
      const ao=1-.32*Math.pow(Math.abs(s),5)*clamp((y-1.03)*4)-.1*clamp((1.2-y)*5);
      const tensile=Math.sin(46*y+7*a+phase)*Math.sin(15*y-2*a)*(.4+.6*Math.abs(s));
      const pressure=clamp((1.475-y)*10);
      const wrinkle=(.0108*tensile+.0047*Math.sin(51*y-3*a)+
        .0047*Math.sin(24*y+5*a)*Math.sin(7*a+phase))*pressure;
      return [x+(fold+wrinkle)*s,y+heightBias+bunching-collarDrop,z+(fold+wrinkle)*c,l*ao*(.914+ripple*.129+tensile*.187)];
    });
  b.bone=1;b.cloth=0;
  if(hood) {
    // The empty hood hangs in loose folds behind the collar.
    b.cloth=(x,y)=>smooth(1.464,1.184,y)*.72;
    loft(shirt,[[1.148,.036,.014,-.029,.161,.43],[1.169,.064,.029,-.021,.17,.66],
       [1.214,.108,.048,-.027,.147,.91],[1.272,.137,.042,-.017,.148,.82],
       [1.316,.166,.048,-.012,.15,1.11],[1.365,.159,.047,-.007,.143,.87],
       [1.414,.178,.052,.003,.131,1.04],[1.443,.15,.068,0,.086,.72],
       [1.459,.11,.063,-.006,.046,.32]],24,.73,(x,y,z,l,a,u,v,k)=>{
        const f=Math.sin(a*3.1+.3*k)+.55*Math.sin(a*7.-.6*k);
        return [x+.009*f,y+.017*f+.031*u*u,z+f*.017*v,l*(.92+.214*f)];
       });
    b.cloth=.15;
    const hoodRim=[];
    for(let i=0;i<=20;i++){
      const a=TAU*i/20;
      hoodRim.push([.157*Math.sin(a),1.481+.021*Math.cos(a)-.006*Math.cos(3*a),.017+.156*Math.cos(a),.031,.9+.1*Math.cos(a*5)]);
    }
    path(shirt,hoodRim,10);b.cloth=(x,y)=>.58*smooth(1.46,1.24,y);
    for(const s of side) line(sole,.003,[[s*.053,1.468,-.129],[s*.05,1.438,-.151],[s*.044,1.419,-.169],[s*.069,1.348,-.186],[s*.071,1.269-.014*s,-.192]]);
  }
  b.cloth=0;
  if(pack) {
    for(const s of side) {
      path(pack,[[s*.17,1.034,.121,.024,.68,.42],[s*.22,1.162,-.038,.032,.74,.36],
        [s*.163,1.284,-.139,.032,1,.39],[s*.143,1.408,-.125,.034,1,.42],
        [s*.145,1.479,-.06,.035,1,.45],[s*.135,1.494,.023,.036,1,.45],[s*.103,1.426,.143,.028,.86,.41]],10,[1,0,0]);
      box(ink,[s*.166,1.282,-.152],.055,.034,.024);
      path(ink,[[s*.158,1,.15,.015,.7,.45],[s*.188,1.073,.19,.018,1,.4],[s*.17,1.191,.23,.018,1,.4]],6);
    }
    box(ink,[0,1.202,.133],.313,.425,.094,.043,16);
    loft(pack,[[.966,.118,.051,0,.22,.44],[.982,.151,.082,0,.214,.68],[1.029,.17,.093,0,.21,.92],
      [1.19,.163,.093,0,.205,1],[1.359,.15,.081,0,.183,1],[1.411,.13,.059,0,.166,1],[1.435,.08,.038,0,.164,1]],20,.62);
    box(pack,[0,1.111,.29],.271,.197,.094,.03,16);
    box(ink,[0,1.163,.339],.221,.007,.004);
    box(silver,[-.093,1.145,.342],.009,.034,.006);
    box(0x16191a,[0,1.305,.286],.076,.039,.008);
    box(sole,[0,1.307,.291],.042,.006,.003);
    line(ink,.012,[[-.059,1.412,.152],[-.044,1.474,.124],[.044,1.474,.124],[.059,1.412,.152]]);
    for(const s of side) {
      line(trim,.006,[[s*.151,1.04,.274],[s*.143,1.232,.262],[s*.132,1.35,.238],[s*.091,1.411,.215],[0,1.427,.202]]);
      box(ink,[s*.133,1.095,.335],.019,.112,.015);
      box(trim,[s*.133,1.076,.343],.026,.03,.018);
      // Sun-catching edge of the zip, a pull and a webbing adjuster.
      line(ink,.0036,[[s*.145,1.017,.28],[s*.14,1.201,.276],[s*.112,1.373,.242],[s*.064,1.41,.226]],6);
      box(silver,[s*.144,1.203,.279],.009,.014,.008,.002,8);
      b.cloth=(x,y)=>.349*smooth(1.211,1.144,y);
      line(ink,.0032,[[s*.144,1.206,.276],[s*.146,1.167,.287],[s*.135,1.155,.289],[s*.14,1.202,.276]],5);
      b.cloth=0;
      box(ink,[s*.197,1.113,.088],.039,.018,.031);
    }
  }
  b.bone=-2;
  loft(skin,[[1.427,.096,.087,0,-.013,.4],[1.467,.081,.074,0,-.017,.64],
    [1.486,.069,.068,0,-.019,.73],[1.506,.061,.064,0,-.021,.83],
    [1.538,.059,.062,0,-.024,.78],[1.557,.064,.065,0,-.027,.7],[1.607,.071,.078,0,-.032,.48]],26,1,
    (x,y,z,l,a,u,v)=>{
       const muscle=Math.sin(5*a+y*17.)+.36*Math.sin(8*a-y*21.);
       return [x+.0026*u*muscle,y,z+.0026*v*muscle,l*(1.+.061*muscle)];
    });
  b.bone=2;
  const buzz=style==='none', hat=style==='cap'||style==='bucket';
  // Cross-sections around the eyes and philtrum. The temple narrows under
  // the hair and the jaw lifts toward the ear without a visible rim.
  const stubble=[0,8,3,10].includes(id),fem=slim?.945:1.;
  mat.userData.beard=stubble?1:0;
  b.expression=1;
  const eyeY=1.638+(slim?.002:0);mat.userData.eyeLine=eyeY;
  const cheek=(x,y,xx,yy,w,h)=>Math.exp(-(((Math.abs(x)-xx)/w)**2+((y-yy)/h)**2));
  const face=[
    [1.533,.021,.042,0,-.073,.43],[1.537,.036,.052,0,-.074,.57],
    [1.542,.044,.061,0,-.072,.81],
    [1.55,.054,.069,0,-.067,.86],[1.557,.061,.073,0,-.062,.98],
    [1.565,.065,.075,0,-.06,.89],[1.574,.069,.08,0,-.058,.81],
    [1.58,.071,.082,0,-.057,.97],
    [1.585,.072,.086,0,-.053,.95],[1.594,.074,.091,0,-.048,.93],
    [1.605,.078,.091,0,-.046,.957],[1.618,.081,.094,0,-.042,1.06],
    [1.629,.082,.094,0,-.041,.87],[1.638,.082,.093,0,-.041,.84],
    [1.646,.081,.094,0,-.042,.8],[1.654,.081,.096,0,-.043,.95],
    [1.662,.081,.1,0,-.043,1.03],[1.671,.081,.101,0,-.042,.98],
    [1.69,.082,.101,0,-.041,.97],[1.711,.082,.102,0,-.039,.88],
    [1.735,.074,.091,0,-.036,.81],[1.756,.058,.072,0,-.035,.78],
    [1.775,.025,.039,0,-.03,.65]];
  loft(skin,face,54,.914,(x,y,z,l,a,u,v)=>{
     const front=clamp(-v*1.25);
     const socket=cheek(x,y,.032,eyeY,.019,.012)*front;
     const malar=cheek(x,y,.045,1.617,.027,.017)*front;
     const chin=cheek(x,y,0,1.552,.024,.012)*front;
     const lip=cheek(x,y,0,1.58,.024,.014)*front;
     const brow=cheek(x,y,.029,1.656,.03,.013)*front;
     const jaw=.028*clamp((1.615-y)/.069)*clamp(v+.996);
     const smallW=1.-(slim?.105:0.)*clamp((1.623-y)*14);
     const growth=stubble?front*smooth(1.591-.012*Math.cos(67*x),1.564,y):0;
     return [x*fem*smallW,y+jaw,z+.004*socket-.0056*malar-.0026*lip-.003*chin-.0023*brow,
       l*(1.-.26*socket+.12*malar-.27*clamp(v)-.43*growth)*(hat?.87:1)];
  });
  const lip=tone===3?0x65392f:0x995a4e;
  const jawColor=tone===3?0x41261e:0x694535;
  // A skin-toned alar wing, nostrils and a continuous bridge.
  loft(skin,[[1.594,.007,.009,0,-.138,.51],[1.6,.014,.012,0,-.142,.57],
    [1.605,.015,.013,0,-.145,.74],[1.611,.011,.013,0,-.147,1.16],
    [1.616,.009,.013,0,-.145,1.027],[1.627,.008,.011,0,-.142,.938],
    [1.645,.009,.008,0,-.137,.868],[1.659,.011,.009,0,-.135,.961]],14);
  for(const s of side){
     oval(skin,[s*.011,1.606,-.144],.006,.006,.008,8,4);
     oval(jawColor,[s*.009,1.601,-.153],.0041,.0019,.0027,6,4);
  }
  // Lips curve into the cheeks. Leave a dark oral wedge behind them
  // so a small intake of breath never opens a hole through the head.
  b.expression=0;
  oval(jawColor,[0,1.5777,-.1368],.021,.0067,.0055,20,9);
  path(lip,[[-.023,1.58,-.134,.0007],[-.011,1.581,-.14,.0022],[0,1.58,-.141,.0031],[.012,1.581,-.14,.0022],[.023,1.58,-.134,.0007]],9);
  b.expression=4;
  path(lip,[[-.021,1.578,-.134,.00072],[-.009,1.576,-.14,.00271],[0,1.5749,-.141,.00326,1.08],[.009,1.576,-.14,.00274],[.021,1.578,-.134,.00084]],9);
  b.expression=0;
  line(jawColor,.00108,[[-.022,1.579,-.135],[-.009,1.577,-.142],[0,1.577,-.143],[.021,1.578,-.135]]);
  for(const s of side) {
    oval(skin,[s*.081*fem,1.623,-.033],.014,.033,.02,12);
    oval(lip,[s*.092*fem,1.624,-.035],.004,.021,.011,10);
    line(skin,.0027,[[s*.094*fem,1.626,-.044],[s*.093*fem,1.646,-.038],[s*.091*fem,1.648,-.026],[s*.091*fem,1.628,-.023]]);
    if(slim)oval(sole,[s*.087,1.598,-.028],.0045,.0045,.0045,6,4);
    const sx=s*.034;
    b.expression=3;
    line(strands,.0034,[[s*.014,1.653,-.141],[s*.027,1.657,-.139],[s*.044,1.659,-.13],[s*.058,1.653,-.117]],5);
    b.expression=2;
    oval(0x95847d,[sx,eyeY,-.1283],.0147,.0047,.0061,16,6);
    oval(0x332921,[sx,eyeY,-.134],.0058,.0044,.0028,10,5);
    oval(ink,[sx,eyeY,-.135],.0027,.0029,.0022,8,4);
    line(jawColor,.00137,[[s*.018,eyeY,-.134],[s*.029,eyeY+.004,-.135],[s*.04,eyeY+.004,-.134],[s*.051,eyeY,-.121]],6);
    b.expression=0;
    if(!photo&&style!=='defenders') {
      // Curved, tapered sunglass lenses, narrow temples and reflected sky.
      const wrap=(x,y,z,l,a,u,v)=>[x,y+Math.abs(x)*.038,z+.245*Math.abs(x),l];
      const shape=[[-.02,.009],[-.017,.022],[-.009,.028],[.004,.031],[.016,.032],[.019,.028],[.02,.013]];
      const glass=(color,d,k)=>loft(color,shape.map(([h,w])=>[eyeY+h*k,w*k,.005,s*.037,d,h>=0?1.26:.77]),12,.36,wrap);
      glass(ink,-.151,1);glass(id%3===0?0x404d4e:0x27343d,-.153,.847);
      line(ink,.0038,[[s*.064,1.65,-.136],[s*.079,1.65,-.116],[s*.087,1.651,-.033],[s*.084,1.642,-.014]]);
      line(0x788691,.00128,[[s*.06,1.648,-.144],[s*.046,1.651,-.148],[s*.032,1.651,-.151]],4);
    }
  }
  if(!photo&&style!=='defenders')line(ink,.0033,[[-.012,1.642,-.147],[0,1.65,-.151],[.012,1.642,-.147]]);
  // Shape the temple and nape to the cranium. Short hair is tapered at
  // the edge, with small, curved groups of strands above the forehead.
  if(buzz||hood){
    const crown=buzz?1.783:1.796;
    function scalp(a,t){
      const u=Math.sin(a),v=-Math.cos(a),toward=Math.max(0.,-v);
      const temple=Math.exp(-(((v+.235)*4.62)**2));
      const mid=1.641+.045*toward-.057*Math.max(.0,v);
      const y0=mid-.026*temple+(buzz?.015:.0)
        +.006*Math.sin(a*4+phase)+.0027*Math.cos(a*15+phase);
      const y=mix(y0,crown,t);
      let i=0;
      while(i<face.length-2&&face[i+1][0]<y)i++;
      const f=clamp((y-face[i][0])/(face[i+1][0]-face[i][0]));
      const at=k=>mix(face[i][k],face[i+1][k],f);
      const fall=Math.sqrt(clamp((crown-y)/(crown-1.773)));
      const fringe=Math.pow(Math.max(.0,Math.sin(t*Math.PI)),.85);
      const clump=.53*Math.sin(19*a-3*t+phase)+.25*Math.sin(32*a+7*t);
      const d=.00108+smooth(.0,.058,t)*(buzz?.0061:.0096)+
        fringe*Math.max(.0016,.005+.013*toward+.006*Math.sin(a*8.+phase+5*t)+.0048*clump)*(buzz?.56:1.);
      const q=Math.sign(u)*Math.pow(Math.abs(u),.914);
      const k=Math.sign(v)*Math.pow(Math.abs(v),.914);
      const x=(at(1)+d)*q*fall;
      const z=at(4)+(at(2)+d)*k*fall;
      return [x+(buzz?.0011:.0042)*fringe,y,z,.71+clump*.27+.24*fringe];
    }
    const rows=Array.from({length:23},(_,i)=>[i,1,1]);
    loft(strands,rows,56,1,(x,y,z,l,a,s,c,j)=>scalp(a,j/22));
    for(let i=0;i<107;i++){
      const a=i*2.399+phase;
      const length=.39+.37*(.52+.47*Math.cos(i*1.78));
      const start=.014+.05*(.5+.5*Math.cos(i*7.09));
      const sign=.08*Math.sin(i*4.55)+.061;
      const lock=[];
      for(let j=0;j<=6;j++){
         const f=j/6;
         const t=(1-f)*length+f*start;
         const [x,y,z]=scalp(a+f*sign,t);
         const r=(buzz?.00117:.00188)*(.92+.64*Math.sin(f*Math.PI))*(1.-.81*f*f);
         lock.push([x,y,z,r,.78+.32*Math.sin(i*6.17+f)]);
      }
      path(strands,lock,5);
    }
  }else{
  loft(strands,[[1.679,.083,.099,0,-.039,.63],[1.695,.09,.108,0,-.039],
    [1.71,.091,.11,0,-.038],[1.739,.085,.101,0,-.035],[1.767,.065,.082,0,-.032],
    [1.784,.041,.054,0,-.03],[1.79,.008,.015,0,-.027]],22,.94,
    (x,y,z,l,a,s,c,j)=>{
      const fall=(.049+.056*c)*Math.pow(1-j/6,1.94);
      const d=(hat?-.001:buzz?.003:.006)+(hat?0:.0047*Math.cos(11*a+j*.5))-.013*clamp(c)*clamp(1-j);
      return [x+s*d,y-fall+.006*Math.sin(a*5),z+c*d+(hat?0:.016)*clamp(c)*Math.sin(Math.PI*(j/6)),l*(1+.17*Math.cos(a*8+j*.23))];
    });
  // Thin flyaway strands interrupt the smooth silhouette around the hairline.
  if(!hat) for(let i=0;i<123;i++) {
    const a=2.399*i;
    const drop=.012+.018*Math.sin(i*4.89);
    const dx=.003*Math.sin(i*.321);
    const u=Math.sin(a),v=Math.cos(a);
    const l=1.727+drop;
    const h=1.628-.041*v+.019*Math.cos(i*.67);
    path(strands,[[.08*u,l,.086*v-.033,.00144,.72],
      [(.094+dx)*u,l-.016,.115*v-.037,.0021,1],
      [(.091+dx)*u,h+.047,(.115+dx)*v-.037,.00176,1.13],
      [.082*u,h,.096*v-.026,.00056,.84]],4);
  }
  }
  b.bone=(x,y)=>[2,15,smooth(1.655,1.433,y)];
  b.cloth=(x,y)=>.7*smooth(1.61,1.355,y);
  if(slim&&style!=='loose') {
    const off=id===1?.026:-.019;
    path(strands,[[0,1.659,.039,.035],[0,1.649,.079,.031,.61],[0,1.624,.105,.041],
      [off,1.56,.131,.051],[off+.007,1.463,.137,.045],[off+.026,1.39,.159,.027],
      [off+.058,1.348,.151,.008]],14);
    line(ink,.034,[[0,1.649,.079],[0,1.638,.091]],10);
    for(let i=0;i<19;i++) {
      const f=(i-9)/9;
      line(i%2===0?0x4b3023:strands,i%3===1?.0017:.0031,[[.025*f,1.647,.115],[off+.041*f,1.57,.18-.021*f*f],
        [off+.004+.041*f,1.467,.18-.018*f*f],[off+.029+.022*f,1.392,.185-.016*f*f],[off+.051+.009*f,1.353+.011*f,.155]]);
    }
    for(let k=0;k<20;k++){
      const s=Math.sin(k*1.47),v=Math.cos(k*2.3);
      path(strands,[[.032*s,1.633,.105,.0022],
        [off+.048*s,1.578,.133+.049*v,.0018,1.2],
        [off+.046*s,1.439,.153+.047*v,.00125,1.13],
        [off+.041+.029*s,1.366,.179+.027*v,.0011],
        [off+.066+.021*s,1.327+.019*v,.161+.022*v,.00029]],4);
    }
  } else if(style==='loose') {
    for(let i=-12;i<=12;i++) {
      const a=i*.135;
      const loosen=.024*Math.cos(i*2.591);
      const drop=.038*Math.sin(i*4.09);
      path(strands,[[.075*Math.sin(a),1.713,.078*Math.cos(a)-.028,.018],
        [.082*Math.sin(a),1.62,.089*Math.cos(a)-.021,.02],
        [.092*Math.sin(a+.063),1.562,.113*Math.cos(a)-.012+loosen*.206,.022,.87],
        [.097*Math.sin(a+.07),1.514,.119*Math.cos(a)+loosen*.475,.021,1.15],
        [.112*Math.sin(a+.08),1.454,.138*Math.cos(a)+.017+loosen*.62,.017],
        [.121*Math.sin(a+.106)+loosen*.377,1.407+drop*.416,.142*Math.cos(a)+.035+loosen,.012],
        [.119*Math.sin(a+.131)+loosen*.643,1.355+drop*.69,.149*Math.cos(a)+.027+loosen,.009],
        [.121*Math.sin(a+.19)+loosen,1.329+drop,.15*Math.cos(a)+.044+loosen,.001]],7);
    }
    for(let i=0;i<114;i++){
      const a=1.694*Math.sin(i*1.4831),u=Math.sin(a),v=Math.cos(a);
      const w=.006*Math.sin(i*.81),tip=.072*Math.sin(i*8.81);
      path(strands,[[.089*u,1.662,.113*v-.031,.0016],
       [.097*u+w,1.59,.119*v-.019,.0021],
       [.101*Math.sin(a+.08),1.514,.13*v+.018+w,.0016,1.52],
       [.126*Math.sin(a+.116)+w,1.435+tip*.2,.159*v+.036-w,.00159,1.39],
       [.124*Math.sin(a+.131)+w*2.,1.365+tip*.66,.163*v+.045+w,.00096],
       [.119*Math.sin(a+.187)+3*w,1.313+tip,.163*v+.044+2*w,.00028]],3);
    }
  }
  b.bone=2;b.cloth=0;
  if(style==='cap') {
    loft(cap,[[1.671,.096,.115,0,-.04,.55],[1.677,.097,.116,0,-.04,.98],
      [1.7,.097,.115,0,-.04],[1.741,.092,.111,0,-.04],[1.773,.071,.084,0,-.039],
      [1.791,.041,.048,0,-.037],[1.797,.007,.008,0,-.036]],22,.91);
    loft(cap,[[1.67,.087,.065,0,-.162,.32],[1.677,.089,.066,0,-.162,.97],
      [1.681,.088,.065,0,-.16,1.04]],16,.76,(x,y,z,l)=>[x,y-.013*(x/.089)**2+.12*(z+.162),z,l]);
    oval(cap,[0,1.798,-.037],.01,.006,.01,8,4);
    oval(strands,[0,1.682,.074],.034,.019,.005,12,5);
    box(cap,[0,1.673,.078],.099,.015,.007);
    box(silver,[.025,1.673,.082],.017,.011,.005);
    for(let i=0;i<6;i++){
      const a=TAU*i/6, u=Math.sin(a),v=Math.cos(a);
      line(cap,.0017,[[u*.097,1.688,v*.117-.04],[u*.094,1.742,v*.112-.04],
        [u*.07,1.774,v*.085-.039],[u*.041,1.792,v*.048-.037],[0,1.798,-.036]],4);
      oval(ink,[u*.092,1.743,v*.111-.04],.0035,.0035,.0035,6,4);
    }
    line(sole,.004,[[-.026,1.718,-.154],[0,1.735,-.154],[.025,1.718,-.154]],5);
  } else if(style==='bucket') {
    b.bone=18;
    // Turn the inside out under the brim so the hollow crown reads in flight.
    loft(cap,[[1.774,.074,.09,0,-.039,.16],[1.674,.096,.114,0,-.039,.33],[1.637,.146,.171,0,-.039,.62],[1.643,.148,.174,0,-.039,1.03],
      [1.683,.103,.125,0,-.039,.77],[1.69,.105,.125,0,-.039],[1.776,.093,.111,0,-.039],[1.79,.084,.104,0,-.039]],24,1,
      (x,y,z,l,a,s,c,j)=>[x,y+Math.max(0,.013-Math.abs(j-2)*.005)*Math.sin(a*4),z,l]);
    for(let k=0;k<9;k++) {
      const a=k*TAU/9,s=Math.sin(a),c=Math.cos(a);
      line(0x888365,.0015,[[.104*s,1.693,.125*c-.039],[.095*s,1.773,.113*c-.039],[.085*s,1.79,.105*c-.039]],4);
      if(k%3)oval(ink,[.098*s,1.74,.12*c-.039],.0035,.0033,.0035,5,4);
    }
    loft(0x5d5946,[[1.689,.106,.126,0,-.039],[1.711,.104,.124,0,-.039]],22);
  } else if(style==='defenders') {
    const band=[];
    for(let i=0;i<=14;i++)band.push([.115*Math.cos(i*PI/14),1.63+.178*Math.sin(i*PI/14),-.03]);
    line(ink,.014,band,8);
    for(const s of side) {
      oval(ink,[s*.102,1.625,-.039],.028,.069,.054,12);
      oval(0xeaa72a,[s*.124,1.625,-.039],.029,.061,.048,12);
      box(ink,[s*.154,1.63,-.04],.009,.033,.03);
    }
  }
  b.bone=12;
  const lensX=.033,lensY=1.643;
  if(photo) {
    box(ink,[lensX,lensY,-.203],.169,.112,.082,.012);
    box(0x151619,[.096,1.63,-.224],.042,.102,.092,.01);
    box(trim,[lensX,lensY+.05,-.194],.055,.047,.058);
    box(ink,[lensX,lensY+.009,-.159],.051,.043,.041);
    box(0x363d40,[.024,1.63,-.16],.083,.052,.006);
    oval(trim,[.091,1.699,-.202],.019,.011,.019);
    oval(silver,[.104,1.686,-.249],.009,.006,.009);
    // Recessed front glass, scalloped rubber grip, zoom marks and a deep hood.
    const barrel=long?0xc6c2b5:0x303136;
    let at=.237;
    const parts=[
      [trim,.044,.028],[barrel,.052,.019],[ink,.052,.036],[barrel,.051,.032],
      [0x973326,.053,.005],[barrel,.052,.023],[ink,.054,.04],[barrel,.056,long?.091:.027],
      [ink,.057,.011],[barrel,.061,.027],[ink,.064,long?.089:.047]
    ];
    for(const [col,r,d] of parts) {
      const edge=Math.min(.003,d*.25);
      sleeve(col,[lensX,lensY,-at],[lensX,lensY,-at-d],
        [[0,r-edge,.54],[.11,r,.94],[.89,r,1],[1,r-edge,.83]],16);
      at+=d;
    }
    line(0x101419,.06,[[lensX,lensY,-at],[lensX,lensY,-at-.002]],18);
    line(0x2f4047,.051,[[lensX,lensY,-at-.002],[lensX,lensY,-at-.003]],18);
    line(0x161923,.043,[[lensX,lensY,-at-.003],[lensX,lensY,-at-.004]],18);
    b.bone=(x,y)=>[12,16,smooth(1.656,1.424,y)];
    b.cloth=(x,y)=>.29*smooth(1.59,1.25,y);
    line(ink,.009,[[-.043,1.657,-.21],[-.106,1.536,-.187],[-.134,1.28,-.227],[-.148,1.149,-.239],
      [-.114,1.12,-.227],[-.075,1.155,-.204],[.138,1.495,-.207],[.107,1.656,-.213]]);
  }
  const portrait=pose==='portrait', pw=portrait?.079:.161, ph=portrait?.161:.079, py=1.631, pz=-.45;
  if(phone){
    box(ink,[0,py,pz],pw,ph,.016,.006,16);
    for(const s of side) oval(trim,[pw*.32,py+ph*.25+s*.009,pz-.011],.009,.009,.004,8,4);
  }
  for(const s of side) {
    const cup=pose==='ears', shade=pose==='shade'&&s===1;
    const raised=filming||shade||cup;
    const index=s===-1?8:10,handIndex=s===-1?13:14;
    b.cloth=0;
    const shoulder=[s*.194*width,1.412,-.014];
    let elbow,wrist,hand;
    if(photo) {
      elbow=s===1?[.333*width,1.268,-.159]:[-.192*width,1.19,-.205];
      wrist=s===1?[.147,1.565,-.217]:[-.03,1.545,long?-.415:-.349];
      hand=s===1?[.133,1.619,-.23]:[-.019,1.594,wrist[2]-.025];
    } else if(phone) {
      elbow=[.245*s*width,1.295,-.286]; wrist=[s*(pw*.5+.04),py-.071,pz+.037]; hand=[s*(pw*.5+.017),py-.023,pz+.003];
    } else if(cup) {
      const offset=(style==='defenders'?.163:.116)*s;
      elbow=[.363*s,1.295,-.135]; wrist=[offset+.041*s,1.559,-.061]; hand=[offset,1.609,-.05];
    } else if(shade) {
      elbow=[.354,1.467,-.216]; wrist=[.148,1.67,-.163]; hand=[.092,1.686,-.157];
    } else {
      elbow=[s*.24*width,1.123,.017+.046*Math.sin(phase+s)];
      wrist=[s*.233*width,.868,-.065]; hand=[s*.23*width,.807,-.087];
    }
    limbs.arms.push({i:index,s,raised,a:shoulder,b:elbow,c:wrist});
    const fit=width*(kid?1.01:1);
    const rr=(profile)=>profile.map(([f,r,v])=>[f,r*fit,v]);
    if(!hood){
      // A continuous tube follows a fillet through the elbow, including the
      // tight folds made when the photographer brings a camera to eye level.
      const a=V(shoulder), mid=V(elbow), end=V(wrist);
      const upper=mid.clone().sub(a).normalize(), fore=end.clone().sub(mid).normalize();
      const normal=upper.clone().cross(fore).normalize(), angle=upper.angleTo(fore);
      const radius=Math.min(.052,.107/Math.max(.001,Math.tan(angle/2)));
      const tangent=radius*Math.tan(angle/2), inside=normal.clone().cross(upper);
      const before=mid.clone().addScaledVector(upper,-tangent);
      const after=mid.clone().addScaledVector(fore,tangent);
      const center=before.clone().addScaledVector(inside,radius);
      const node=(p,r,v)=>[p.x,p.y,p.z,r*fit,v];
      const arm=[node(a.clone().lerp(mid,.28),.068,.53),
        node(a.clone().lerp(mid,.52),.06,.66),node(a.clone().lerp(mid,.615),.057,.83)];
      for(let i=0;i<=8;i++){
        const point=center.clone().addScaledVector(inside.clone().applyAxisAngle(normal,angle*i/8),-radius);
        arm.push(node(point,.046-.004*Math.sin(PI*i/8),.95));
      }
      arm.push(node(after.clone().lerp(end,.18),.047,1),
        node(after.clone().lerp(end,.31),.044,.98),
        node(after.clone().lerp(end,.61),.035,.98),node(after.clone().lerp(end,.9),.027,.92),
        node(after.clone().lerp(end,1.06),.027,.9));
      b.bone=(x,y,z,row)=>row>12?[index+1,handIndex,smooth(13.5,16,row)]:[index,index+1,smooth(2,12,row)];
      path(skin,arm,14,normal.toArray());
    }else{
      b.bone=index+1;
      sleeve(skin,elbow,wrist,[[.7,.035,.88],[.93,.03,.94],[1.056,.028,.88]],12);
    }
    b.bone=(x,y,z,row)=>[1,index,smooth(-1.5,3.2,row)];
    b.cloth=(x,y,z)=>.19*smooth(.165,.26,Math.abs(x));
    if(!hood) {
      sleeve(shirt,shoulder,elbow,rr([[-.18,.031,.81],[-.106,.069,1],[0,.086,1],[.21,.087,.83],[.29,.083,1],
        [.45,.078,.94],[.543,.078,.89],[.56,.081,1.05],[.602,.081,1],[.609,.071,.62]]),14);
    } else {
      sleeve(shirt,shoulder,elbow,[[-.185,.044,.87],[-.127,.083,1],[.04,.095,1],[.24,.093,.87],[.38,.08,1],[.64,.081,.92],
        [.72,.075,.75],[.82,.08,1],[.926,.073,.83],[1,.075,1],[1.155,.051,.85],[1.22,.024,.71]],14);
      b.bone=index+1;
      sleeve(shirt,elbow,wrist,[[-.18,.03,.83],[-.089,.068,1],[.009,.077,.85],[.27,.073,1],[.42,.067,.94],[.6,.062,.87],
        [.67,.065,1],[.76,.055,.91],[.79,.061,1],[.837,.039,.8],[.942,.04,.9],[.958,.035,.74]],14);
    }
    b.bone=index+1;b.cloth=0;
    if(s===-1 && !hood && !kid) {
      sleeve(ink,elbow,wrist,[[.776,.034,.74],[.79,.035,1],[.869,.034,1],[.883,.032,.68]],10);
      const centre=V(elbow).lerp(V(wrist),.828);
      box(trim,[centre.x-.028,centre.y,centre.z],.022,.042,.038);
    }
    b.bone=handIndex;
    sleeve(skin,wrist,hand,[[-.177,.027,.83],[.5,.033,.96],[1,.035,1],[1.33,.024,.9]],9);
    const [hx,hy,hz]=hand;
    if(phone||photo&&s===1) {
      for(let i=0;i<4;i++) {
        const y=hy+.048-i*.019;
        path(skin,[[hx+s*.012,hy+.012-i*.006,hz,.012],[hx+s*.008,y,hz-.026,.01],
          [hx-s*.013,y,hz-.04,.01],[hx-s*.034,y-.007,hz-.036,.008,.8]],6);
      }
      line(skin,.011,[[hx,hy,hz+.01],[hx-.021*s,hy+.009,hz+.022],[hx-.043*s,hy+.023,hz+.016]]);
    } else if(photo) {
      for(let i=0;i<4;i++) {
        const z=hz+i*.017;
        path(skin,[[hx,hy-.015,hz+.022,.011],[hx,hy+.015,z,.011],[-.033,1.638,z,.01],[-.023,1.658,z,.008]],6);
      }
      line(skin,.012,[[hx,hy-.017,hz],[.041,hy-.016,hz+.013],[.076,hy,hz+.022],[.084,hy+.019,hz+.033]]);
    } else if(shade) {
      oval(skin,[.073,1.686,-.167],.048,.019,.042);
      for(let i=0;i<4;i++)line(skin,.009,[[.067,1.69,hz+.014-i*.017],[.014,1.688,hz+.018-i*.017],[-.012,1.68,hz+.021-i*.017]]);
    } else {
      const sign=cup?1:-1;
      for(let i=0;i<4;i++) {
        const z=hz+.023-i*.015;
        path(skin,[[hx,hy,hz,.012],[hx,hy+.039*sign,z,.011],[hx-s*.009,hy+.073*sign,z,.009],
          [hx-s*.022,hy+(.083-.006*Math.abs(i-2))*sign,z,.007,.83]],6);
      }
      line(skin,.011,[[hx,hy,hz-.008],[hx,hy+sign*.01,hz-.044],[hx-s*.01,hy+sign*.04,hz-.049]]);
    }
  }
  const rig=b.finish(mat);
  if(phone)finder(rig.bones[12],0,py,pz+.00854,pw-.009,ph-.009);
  return {...rig,filming,photo,kid,height,phase,limbs,pose,style};
}

export function makeSpectators(placements) {
  const root=new THREE.Group();
  root.name='Observation rail · spotters';
  // A tiled, mipmapped weave keeps the nearby clothing from reading as plastic.
  const fibers=new Uint8Array(128*128*4);
  let n=110103;
  for(let i=0;i<128*128;i++){
    n=Math.imul(1664525,n)+1013904223>>>0;
    const value=205+(n>>>27)+((i+(i>>7))%3===0?16:0);
    fibers.set([value,value,value,255],i*4);
  }
  const weave=new THREE.DataTexture(fibers,128,128);
  weave.wrapS=weave.wrapT=THREE.RepeatWrapping;
  weave.magFilter=THREE.LinearFilter;
  weave.minFilter=THREE.LinearMipmapLinearFilter;
  weave.generateMipmaps=true;
  weave.needsUpdate=true;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,map:weave,roughness:.87,bumpMap:weave,bumpScale:.00038});
  const people=placements.map(([x,y,z,seed],i)=>{
    const mat=material.clone();
    const cloth=new THREE.Vector3(),facePose=new THREE.Vector4();
    mat.userData.facePose=facePose;
    mat.userData.cloth=cloth;
    const folds=new THREE.Vector4();
    mat.userData.folds=folds;
    const flutter=s=>{
      s.uniforms.cloth={value:cloth};
      s.uniforms.facePose={value:facePose};
      s.vertexShader='attribute float drape; attribute vec2 expression;uniform vec4 facePose; uniform vec3 cloth;\n'+s.vertexShader.replace('#include <skinning_vertex>',`
        if(expression.x>0.){
          transformed.y+=(facePose.z-.0007-position.y)*expression.x*facePose.x;
          transformed.z+=.0023*expression.x*facePose.x;
        }
        if(expression.y>0.){
          transformed.y-=.0054*expression.y*facePose.y;
          transformed.z+=.0027*expression.y*facePose.y;
        }
        #include <skinning_vertex>
        if(drape>0.){
          vec2 local=cloth.xy;
          float q=length(local);
          float phase=cloth.z*15.+position.x*27.+position.y*17.;
          float beat=.8*sin(phase+2.4*sin(position.z*17.+cloth.z*4.7))+.41*sin(phase*1.71);
          transformed.xz+=drape*(.00191+.00111*beat)*local;
          float roll=sin(phase*.77+position.y*57.+3.2*beat);
          transformed.xz+=drape*q*.00046*vec2(roll,beat);
          transformed.y+=drape*(.00041+.00091*beat+.00036*roll)*q;
        }`);
    };
    mat.onBeforeCompile=s=>{
      flutter(s);
      s.uniforms.folds={value:folds};
      s.vertexShader='attribute vec4 surfaceID;varying vec4 mask;varying vec3 restPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        mask=surfaceID;restPos=position;
      `);
      s.fragmentShader='uniform vec3 cloth;uniform vec4 folds,facePose;varying vec4 mask;varying vec3 restPos;\n'+glNoise+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // A crease pattern in bind space travels with the skinned garment.
        vec2 clothST=vec2(restPos.x+restPos.z*.628,restPos.y+.183*restPos.z);
        float mottled=fbm(clothST*26.);
        float grit=noise(clothST*119.);
        float fold=sin(143.*restPos.y+mottled*3.45+25.*restPos.x);
        float stretch=noise(vec2(7.14*clothST.x,41.*clothST.y+1.5*mottled));
        float fabric=mask.z;
        float back=step(.006,restPos.z);
        float nape=smoothstep(1.26,1.44,restPos.y)*back;
        float scuff=1.-smoothstep(.075,.349,restPos.y);
        float tone=.604+.343*mottled+.176*grit+.203*stretch+.053*fold;
        vec2 denim=vec2(abs(restPos.x),restPos.y);
        float leg=step(.2,fabric)*(1.-step(.76,fabric));
        float pocket=0.;
        if(leg>.0){
          // Fold the top hem, stitch the patch along its tapered sides,
          // and abrade the kneecap and seat slightly more than the shins.
          vec2 p=vec2(abs(denim.x-.104),denim.y-.808);
          float d=max(p.x-.062,max(-p.y-.068+p.x*.32,p.y-.055));
          float aaf=.0012+fwidth(d);
          float patchFace=1.-smoothstep(-.001,aaf,d);
          pocket=back*patchFace;
          float seam=1.-smoothstep(.0006,aaf,abs(d+.0046));
          float stitch=1.-smoothstep(.0005,aaf,abs(d+.0106));
          float dash=.6+.4*sin(896.*(p.x+p.y));
          float rim=(1.-smoothstep(.0006,aaf,abs(d)))*back;
          float wear=exp(-pow(abs(denim.y-.469)*9.1,2.))+.53*exp(-pow(abs(denim.y-.791)*9.3,2.));
          diffuseColor.rgb*=.93+.277*stretch+.094*wear-.216*rim+.084*pocket;
          diffuseColor.rgb+=vec3(.030,.020,.014)*back*(seam*.9+stitch*dash*.7);
        }
        // Shorter compression folds pool at the back of the knees as
        // people squat. The tension field turns with the torso and sleeves.
        float knee=exp(-pow(abs(restPos.y-.456)*12.6,2.))*leg;
        float elbow=smoothstep(.155,.257,abs(restPos.x))*step(.79,fabric);
        float under=1.-smoothstep(.88,1.26,restPos.y);
        float slack=clamp((.22+.81*under)+.63*abs(folds.y)+.41*folds.w,0.,1.5);
        float strain=knee*clamp(folds.x*3.61,.0,1.)+elbow*(.44+.45*folds.z);
        float bias=restPos.x*42.+restPos.z*76.+mottled*3.2;
        float flutterPhase=dot(cloth.xy,restPos.xz)*2.3+cloth.z*19.;
        float windPhase=.68*folds.w*sin(flutterPhase+34.*restPos.y);
        float lineA=sin(restPos.y*(103.+13.*strain)+bias+windPhase);
        float lineB=sin(185.*restPos.y-bias*.62+noise(clothST*8.)*12.+windPhase);
        float ridges=.57*lineA+.43*lineB;
        float bands=exp(-11.*pow(abs(ridges+.29*mottled+.38),2.));
        float fabricAA=1.-smoothstep(.005,.032,max(fwidth(restPos.y),fwidth(restPos.x)));
        float rib=exp(-pow(abs(restPos.y-.919)*49.,2.))*step(.76,fabric);
        float hem=1.-smoothstep(.001,.0036+fwidth(restPos.y),abs(restPos.y-.925+.006*mottled));
        float closure=pow(abs(sin(restPos.x*579.+restPos.z*166.)),1.5);
        float threadHeight=(.00089*ridges-.00108*bands)*(.67*slack+.86*strain+.38)
                         +.0008*stretch+.00053*grit+.00154*hem*rib+.00038*closure*rib;
        float stress=fabricAA*(.045*ridges-.083*bands)*(.69*slack+.77*strain+.46);
        tone*=1.+stress-.134*rib+.086*hem*rib-.062*closure*rib;
        diffuseColor.rgb*=mix(1.,tone,fabric);
        // Double top-stitch along the outside of each trouser leg.
        float sideLeg=smoothstep(.114,.167,abs(restPos.x))*(1.-smoothstep(.878,.903,restPos.y));
        float thread=abs(abs(restPos.z-.038*sin(restPos.y*6.1)-.034*sign(restPos.x))-.0041);
        float doubleSeam=(1.-smoothstep(.0006,.002+fwidth(thread),thread))*leg*sideLeg;
        diffuseColor.rgb+=vec3(.027,.019,.012)*doubleSeam;
        // Slightly different dusting and wear along the rubber sole.
        float soleLine=(1.-smoothstep(.037,.046,restPos.y))*(1.-step(.1,fabric));
        float moulding=1.-smoothstep(.00061,.0019+fwidth(restPos.y),abs(restPos.y-.026));
        diffuseColor.rgb*=1.-soleLine*(.176*grit+.29*moulding+.221*(1.-smoothstep(.003,.031,restPos.y)));
        diffuseColor.rgb+=fabric*scuff*vec3(.021,.012,.006)*(.35+.89*grit);
        if(mask.w>.5){
          float seam=abs(restPos.x)-.175;
          float lock=1.-smoothstep(.001,.006+fwidth(seam),abs(seam));
          diffuseColor.rgb*=1.-.107*lock;
          if(mask.w<1.5){
            // Narrow shoulder piping on the blue polo.
            float tape=abs(restPos.y-1.395-.15*restPos.x*restPos.x);
            float line=1.-smoothstep(.002,.004+fwidth(tape),tape);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.292,.37)*tone,line*.65);
          }else if(mask.w<2.5){
            float band=abs(restPos.y-1.292);
            float stripe=1.-smoothstep(.009,.012+fwidth(band),band);
            stripe+=1.-smoothstep(.002,.004+fwidth(band),abs(band-.022));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.54,.324)*tone,stripe*.517);
          }else{
            float zip=1.-smoothstep(.0018,.005,abs(restPos.x)+.002*mottled);
            diffuseColor.rgb*=1.-.6*zip*(1.-back);
          }
          diffuseColor.rgb*=1.-nape*.082;
        }
        // Comb fibres from crown to the nape. Waviness changes slowly
        // across locks, with a strand-scale specular breakup.
        float wisp=0.;
        if(mask.y>.0){
          float angle=atan(restPos.x,restPos.z+.034);
          float hairST=angle*22.+noise(restPos.xy*vec2(37.,8.))*2.2+.88*sin(restPos.y*43.);
          wisp=.64*noise(vec2(hairST*3.72,restPos.y*18.))+.36*noise(vec2(hairST*9.74,restPos.y*29.));
          diffuseColor.rgb*=.333+.537*grit+1.24*wisp*wisp;
        }
        float neckOcclusion=smoothstep(1.41,1.549,restPos.y)*(1.-smoothstep(1.548,1.62,restPos.y));
        float sideFace=abs(restPos.x);
        float flush=exp(-pow(abs(sideFace-.042)*43.,2.)-pow(abs(restPos.y-1.615)*55.,2.));
        float furrow=noise(restPos.xy*vec2(367.,71.));
        diffuseColor.rgb*=1.-mask.x*(.28*neckOcclusion+.108-.109*grit-.084*furrow);
        diffuseColor.rgb*=1.+mask.x*vec3(.108,-.091,-.103)*flush;
        diffuseColor.rgb*=1.-mask.y*.36*furrow;
        // Tapered stubble is embedded in the cheek rather than painted
        // onto a separate shell. A soft boundary comes up to the sideburn.
        float jawLine=1.568+.024*smoothstep(.031,.067,sideFace)+.017*smoothstep(.061,.083,sideFace);
        float beard=smoothstep(-.016,.005,jawLine-restPos.y+.0035*(grit-.5));
        beard=max(beard,smoothstep(.067,.079,sideFace)*(1.-smoothstep(1.608,1.642,restPos.y)));
        beard=max(beard,(1.-smoothstep(.0,.006,abs(restPos.y-1.589)))*(1.-smoothstep(.019,.031,sideFace)));
        beard*=mask.x*facePose.w*smoothstep(1.507,1.551,restPos.y)*(1.-smoothstep(-.073,-.035,restPos.z));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.22,.26,.316),beard*(.62+.32*furrow));

      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Height is in metres. Scale the screen derivative by the local
        // footprint to keep the fabric relief stable when the camera zooms.
        vec2 footprint=max(vec2(.00032),vec2(length(dFdx(vViewPosition)),length(dFdy(vViewPosition))));
        vec2 delta=vec2(dFdx(threadHeight),dFdy(threadHeight))/footprint;
        vec3 creaseNormal=perturbNormalArb(-vViewPosition,normal,clamp(delta,vec2(-.22),vec2(.22)),faceDirection);
        normal=normalize(mix(normal,creaseNormal,fabricAA*min(.64,fabric*1.22)));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.52,.881,mask.z)+(.23-.195*wisp)*mask.y+.164*mask.x;
      `).replace('#include <opaque_fragment>',`
        // A warm transmission lobe for thin skin and grazing light on fibres.
        vec3 keyDir=normalize(mat3(viewMatrix)*vec3(-.379,.165,-.925));
        vec3 viewer=normalize(vViewPosition);
        float grazing=pow(1.-clamp(dot(viewer,normal),0.,1.),2.9);
        float through=pow(max(0.,dot(viewer,-keyDir)),2.5);
        float key=dot(normal,keyDir);
        float edge=clamp(.76+key,0.,1.)*grazing;
        float wax=mask.x*(.32+.36*through);
        float underside=clamp(-dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.)),.0,1.);
        outgoingLight*=1.-mask.y*underside*.84;
        outgoingLight*=1.-mask.y*(.42-.74*wisp);
        outgoingLight*=1.-.13*leg*(1.-smoothstep(.5,.9,stretch));
        outgoingLight+=wax*diffuseColor.rgb*vec3(1.,.396,.161)*(.251+.52*edge+.52*max(0.,-key));
        outgoingLight+=vec3(.62,.241,.071)*through*edge*(mask.y*.91+mask.x*.35+fabric*.22);
        outgoingLight+=vec3(.024,.031,.053)*grazing*(.74*fabric+.35*mask.y);
        #include <opaque_fragment>
      `);
    };
    const p=person(Number.isFinite(seed)?Math.trunc(seed):i,mat);
    facePose.z=mat.userData.eyeLine;facePose.w=mat.userData.beard;
    const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
    depth.onBeforeCompile=flutter;
    p.body.customDepthMaterial=depth;
    const frame=new THREE.Group();
    frame.name='Spectator '+i;
    frame.position.set(x,y,z);
    frame.scale.setScalar(p.height/1.79*(1+.012*Math.sin(p.phase)));
    frame.rotation.y=(z<0?PI:0)+Math.sin(p.phase+.37)*.265;
    frame.add(p.body);
    root.add(frame);
    return {...p,frame};
  });
  const motions=people.map(makeBodyAnimator);
  for(const p of people)if(p.hatFlight) p.body.frustumCulled=false;
  function update(t,jetPos,impact,wall=t){
    for(const m of motions)m.update(t,wall);
  }
  return {root,update,motions,people};
}
