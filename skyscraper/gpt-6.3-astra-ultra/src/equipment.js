// All equipment is modeled in metres. Machines face local +X, with Z across the cab.
import * as T from 'three';
import {lampSpriteMap} from './common.js';

const PI = Math.PI;
const { sin, cos, atan2, hypot } = Math;
const clamp = x => Math.max(0, Math.min(1, x));
const mix = (a,b,u) => a + (b-a)*u;
const ramp = (a,b,x) => clamp((x-a)/(b-a));
function smooth(a,b,x) { const k = ramp(a,b,x); return k*k*(3-2*k); }
const v = (x,y,z) => new T.Vector3(x,y,z);
const cube = new T.BoxGeometry(1,1,1);
const cylinders = [6,10,16].map(n => new T.CylinderGeometry(1,1,1,n));
const rock = new T.DodecahedronGeometry(1,0);
const paint = new T.MeshStandardMaterial({vertexColors:true, roughness:.62,metalness:.21});
const rubber = 0x222324, black = 0x1f292c, iron = 0x414447, steel = 0x899397;
const white = 0xe7e9e5, orange = 0xf89514, yellow = 0xffb008, red = 0xd63520;
const glass = 0x294355, earth = 0x895334, rust = 0x674939;
const headlamp=0xffffee, tailLamp=0xfa170a, beacon=0xff8507;
const lightLevel={value:0}, flash={value:0};
// Headlights and amber rotators are part of the same draw as the bodywork.
paint.onBeforeCompile=shader=>{
  shader.uniforms.night=lightLevel;
  shader.uniforms.flash=flash;
  shader.vertexShader='attribute float bulbs; varying float lamp;\n'+shader.vertexShader
    .replace('#include <color_vertex>','#include <color_vertex>\n lamp=bulbs;');
  shader.fragmentShader='uniform float night, flash; varying float lamp;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * (lamp < 0.0 ? flash : lamp*night);
    `);
};

// Bake rigid components to one indexed, vertex-colored mesh per joint.
function parts(){
  const points=[], normals=[], colors=[], indices=[], bulbs=[];
  const m = new T.Matrix4(), n = new T.Matrix3(), p = new T.Vector3(), c = new T.Color();
  function add(shape,color,xyz,size,orientation) {
    const start=points.length/3;
    const q=orientation?.isQuaternion ? orientation :
      new T.Quaternion().setFromEuler(new T.Euler(...(orientation || [0,0,0])));
    m.compose(v(...xyz),q,v(...size));
    n.getNormalMatrix(m);
    c.set(color);
    const {position,normal}=shape.attributes;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(m);
      points.push(p.x,p.y,p.z);
      p.fromBufferAttribute(normal,i).applyNormalMatrix(n);
      normals.push(p.x,p.y,p.z);
      colors.push(c.r,c.g,c.b);
      bulbs.push(color===headlamp?6:color===tailLamp?3:color===beacon?-1:0);
    }
    if(shape.index) for(const ix of shape.index.array) indices.push(start+ix);
    else for(let i=0;i<position.count;i++) indices.push(start+i);
  }
  function box(color,x,y,z,dx,dy,dz,rz=0) {
    add(cube,color,[x,y,z],[dx,dy,dz],[0,0,rz]);
  }
  function bar(color,a,b,width,depth=width,round=false) {
    const delta=v(...b).sub(v(...a)), mid=v(...a).lerp(v(...b),.5);
    const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),delta.clone().normalize());
    add(round ? cylinders[1] : cube,color,mid.toArray(),[width,delta.length(),depth],q);
  }
  const rod=(color,a,b,r) => bar(color,a,b,r,r,true);
  const pin=(color,x,y,z,r,w) => add(cylinders[2],color,[x,y,z],[r,w,r],[PI/2,0,0]);
  const disc=(color,x,y,z,r,w) => add(cylinders[2],color,[x,y,z],[r,w,r]);
  function mesh(parent) {
    const g=new T.BufferGeometry();
    for (const [key,data] of Object.entries({position:points,normal:normals,color:colors}))
      g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    g.setIndex(indices);
    g.setAttribute('bulbs',new T.Float32BufferAttribute(bulbs,1));
    const obj=new T.Mesh(g,paint);
    obj.receiveShadow=obj.castShadow=true;
    parent.add(obj);
    return obj;
  }
  return {box,bar,rod,pin,disc,add,mesh};
}

function group(parent) { const g = new T.Group(); parent.add(g); return g; }

function surfaceMap(n,sample) {
  const data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const [grey,opacity]=sample((i%n+.5)*2/n-1,(Math.floor(i/n)+.5)*2/n-1,i);
    data[4*i]=data[4*i+1]=data[4*i+2]=255*clamp(grey);
    data[4*i+3]=255*clamp(opacity);
  }
  const map=new T.DataTexture(data,n,n);
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}
const groundQuad=new T.PlaneGeometry().rotateX(-PI/2);
const shade=new T.MeshBasicMaterial({
  map:surfaceMap(64,(x,z)=>[.006,1-smooth(.12,1,Math.pow(x,4)+Math.pow(z,4))]),
  transparent:true, opacity:.61,depthWrite:false
});
const workBeam=new T.MeshBasicMaterial({
  map:surfaceMap(64,(x,z)=>[1,Math.pow(Math.max(0,1-x*x-z*z),2)]),
  color:0xffdfa3,transparent:true,blending:T.AdditiveBlending,depthWrite:false
});
function contact(vehicle,w,d){
  const base=new T.Mesh(groundQuad,shade);
  base.scale.set(w,1,d);
  base.position.y=.033;
  vehicle.add(base);
}

function excavator(parent, color) {
  const root=group(parent);
  contact(root,5.74,4.15);
  const a=parts();
  // Continuous tracks with pressed shoes, idlers and drive sprockets.
  a.box(iron,0,.65,0,2.85,.55,2.4);
  a.disc(black,0,1.09,0,1.03,.31);
  for(const side of [-1,1]) {
    const z=side*1.26;
    a.box(rubber,0,.52,z,3.95,.92,.69);
    for(const x of [-1.97,1.97]) {
      a.pin(rubber,x,.52,z,.49,.7);
      a.pin(iron,x,.52,z,.38,.76);
      a.pin(steel,x,.52,z,.21,.77);
      for(let i=0;i<7;i++){
        const angle=(i-3)*PI/7;
        a.box(iron,x+Math.sign(x)*.5*cos(angle),.52+.5*sin(angle),z,
          .11,.206,.77,Math.sign(x)*angle);
      }
    }
    for(let i=-3;i<=3;i++) a.pin(iron,i*.47,.34,z,.2,.73);
    a.box(0x3e3831,0,.58,z,3.6,.26,.77);
    for(let i=-8;i<=8;i++) for(const y of [.056,1.0])
      a.box(i%2?iron:0x534d45,i*.23,y,z,.215,.105,.8);
  }
  a.mesh(root);
  const b=parts();
  b.disc(iron,0,.09,0,1.1,.2);
  b.box(black,-.6,.31,0,4.61,.39,3.06);
  b.box(color,-1.62,.95,0,2.65,1.34,3.06);
  b.box(black,-2.97,1.21,0,.065,.54,2.6);
  b.box(white,-3.01,1.24,0,.03,.095,1.48);
  b.box(color,-1.44,1.67,.22,1.64,.19,1.6);
  b.box(color,.64,.79,1,2.08,.77,1.05);
  b.disc(iron,-1.48,2.02,.8,.082,.8);
  b.disc(black,-1.48,2.42,.8,.104,.1);
  b.box(black,-1.83,1.22,1.535,1.41,.52,.052);
  for(let k=0;k<8;k++) b.box(iron,-2.45+.17*k,1.21,1.568,.06,.46,.04);
  // Curved cab, tinted windows and roof rails.
  b.box(black,.63,.81,-1,1.96,.87,1.17);
  b.box(glass,.58,1.6,-1,1.74,1.49,1.14);
  b.box(0x376079,1.456,1.64,-1,.12,1.43,1.09,.145);
  b.box(black,.56,2.4,-1,1.93,.14,1.25);
  b.box(color,.52,2.49,-1,1.77,.052,1.15);
  b.box(color,.48,.72,-1.59,1.75,.33,.039);
  for(const z of [-1.56,-.44]){
    b.box(black,-.23,1.67,z,.17,1.42,.08);
    b.box(black,.28,1.72,z,.069,1.45,.061);
    b.box(black,.59,1.35,z,1.64,.062,.062);
    b.bar(black,[1.55,.91,z],[1.37,2.37,z],.092,.082);
    b.box(headlamp,1.521,2.395,z,.131,.16,.21);
  }
  b.disc(beacon,-.69,1.95,-.97,.117,.23);
  for(const z of [-.34,.34]) b.box(color,.52,.8,z,1.2,.91,.14,.32);
  const turret=b.mesh(root);
  turret.position.y=1.245;
  const pool=new T.Mesh(groundQuad,workBeam);
  pool.position.set(5.94,-1.201,-.65);
  pool.scale.set(10.16,1,5.92);
  turret.add(pool);
  const boomParts=parts(), stickParts=parts(), scoop=parts();
  const L=6.45, S=3.33;
  boomParts.bar(color,[0,0,0],[3.24,1.16,0],.76,.55);
  boomParts.bar(color,[3,1.15,0],[L,0,0],.62,.52);
  boomParts.box(color,3.13,1.11,0,.69,.72,.55);
  boomParts.bar(black,[1.7,1.10,0],[3.21,1.57,0],.055,.28);
  boomParts.bar(black,[3.21,1.57,0],[6.21,.55,0],.056,.28);
  boomParts.pin(iron,0,0,0,.29,.79);
  boomParts.pin(color,L,0,0,.32,.69);
  boomParts.pin(iron,L,0,0,.146,.71);
  for (const z of [-.304,.304]){
    boomParts.bar(black,[3.68,.965,z],[4.97,.526,z],.37,.039);
    boomParts.bar(white,[3.99,.871,z],[4.68,.64,z],.159,.042);
  }
  stickParts.bar(color,[-.91,.16,0],[2.15,0,0],.56,.39);
  stickParts.box(color,2.58,0,0,1.57,.388,.39);
  stickParts.pin(iron,-.84,.14,0,.19,.51);
  stickParts.pin(iron,S,0,0,.218,.48);
  stickParts.pin(iron,2.23,0,0,.19,.48);
  // The lip turns back towards the tracks as it scoops.
  scoop.box(0x494642,.42,-.61,0,.29,1.29,1.68,.25);
  scoop.box(0x595147,-.21,-1.218,0,1.5,.22,1.68,.03);
  scoop.bar(iron,[-.27,.11,0],[.34,-.23,0],.31,1.48);
  for(const z of [-.785,.785]){
    scoop.box(iron,.03,-.66,z,.93,1.09,.109);
    scoop.box(iron,-.45,-.92,z,.76,.53,.103,.48);
  }
  for(let k=-3;k<=3;k++) scoop.box(steel,-1.063,-1.29,k*.245,.44,.14,.134,.18);
  scoop.pin(iron,-.39,.18,0,.186,.57);
  const boom=boomParts.mesh(turret), stick=stickParts.mesh(boom), bucket=scoop.mesh(stick);
  boom.position.set(.76,.89,0);
  stick.position.x=L;
  bucket.position.x=S;
  const dirt=parts();
  dirt.add(rock,earth,[-.32,-.73,0],[.86,.61,.82]);
  const load=dirt.mesh(bucket);
  // Telescoping piston pairs follow the pin at both ends of each linkage.
  const lines=parts(), pistons=parts();
  for(const z of [-.455,.455]) {
    lines.rod(color,[0,0,z],[1,0,z],.136);
    pistons.rod(steel,[0,0,z],[1,0,z],.082);
  }
  const ram=lines.mesh(turret), shaft=pistons.mesh(turret);
  const tube=parts(), chrome=parts();
  tube.rod(black,[0,0,0],[1,0,0],.145);
  chrome.rod(steel,[0,0,0],[1,0,0],.091);
  const ram2=tube.mesh(boom), shaft2=chrome.mesh(boom);
  function piston(body,rod,x,y,ex,ey){
    const angle=atan2(ey-y,ex-x);
    rod.rotation.z=body.rotation.z=angle;
    rod.scale.x=hypot(ey-y,ex-x);
    body.scale.x=rod.scale.x*.61;
    rod.position.set(x,y,0); body.position.copy(rod.position);
  }
  const crumbs=new T.InstancedMesh(rock,new T.MeshStandardMaterial({color:earth}),16);
  crumbs.frustumCulled=false;
  turret.add(crumbs);
  const dummy=new T.Object3D();
  function animate(worldYaw, distance, height, curl, fill, spill) {
    turret.rotation.y=worldYaw-root.rotation.y;
    pool.visible=lightLevel.value>.04&&distance>5.3;
    // Two-bone inverse kinematics, with an independent hydraulic bucket.
    const dx=distance-boom.position.x, dy=height-boom.position.y-turret.position.y;
    const elbow=-Math.acos(Math.max(-1,Math.min(1,(dx*dx+dy*dy-L*L-S*S)/(2*L*S))));
    const shoulder=atan2(dy,dx)-atan2(S*sin(elbow),L+S*cos(elbow));
    boom.rotation.z=shoulder;
    stick.rotation.z=elbow;
    bucket.rotation.z=curl-shoulder-elbow;
    piston(ram,shaft,.98,.45,.76+3.15*cos(shoulder)-.84*sin(shoulder),.89+3.15*sin(shoulder)+.84*cos(shoulder));
    piston(ram2,shaft2,3.17,1.54,L-.84*cos(elbow)-.14*sin(elbow),-.84*sin(elbow)+.14*cos(elbow));
    load.visible=fill>.01;
    load.scale.setScalar(Math.max(.01,fill));
    crumbs.visible=spill>0&&spill<1;
    if (crumbs.visible) {
      for(let i=0;i<crumbs.count;i++){
        const u=(spill*1.6-i*.04);
        dummy.position.set(distance-.28+sin(i*137)*.44-.52*u, height-1.75-.7-u*u*3.2,cos(i*13)*.58);
        dummy.scale.setScalar((u>0&&u<1)?.084+.085*(i%4)/3:0);
        dummy.updateMatrix(); crumbs.setMatrixAt(i,dummy.matrix);
      }
      crumbs.instanceMatrix.needsUpdate=true;
    }
  }
  return {root,animate};
}

// Six and eight wheel chassis with a forward control cab.
function lorry(p, nose, back, axles, color) {
  const mid=(nose+back)/2, length=nose-back;
  p.box(black,mid,.85,0,length,.36,1.78);
  p.box(iron,mid,1.1,0,length-.16,.23,2.21);
  p.box(color,nose-1.02,1.71,0,2.05,1.11,2.42);
  p.box(black,nose-.97,2.79,0,1.91,1.17,2.42);
  p.box(glass,nose-.944,2.794,0,1.71,.97,2.445);
  p.box(0x345466,nose+.005,2.781,0,.105,.98,2.21,.079);
  p.box(color,nose-1.05,3.42,0,2.14,.19,2.54);
  p.box(white,nose-1.32,3.55,0,1.36,.125,2.06);
  p.box(black,nose+.019,1.69,0,.045,1.08,1.71);
  for(let j=0;j<6;j++) p.box(steel,nose+.056,1.27+.164*j,0,.044,.051,1.47);
  p.box(iron,nose+.01,.90,0,.31,.52,2.56);
  p.box(iron,back,.908,0,.25,.31,2.56);
  p.disc(iron,nose-2.33,2.27,-.88,.091,2.37);
  p.disc(beacon,nose-1.75,3.73,.76,.127,.22);
  for(const side of [-1,1]){
    p.box(color,nose-1.48,2.73,side*1.228,.07,1.08,.051);
    p.box(black,nose-1.67,1.985,side*1.222,.26,.08,.073);
    p.box(headlamp,nose+.174,.988,side*.92,.03,.236,.45);
    p.box(orange,nose+.174,.826,side*.928,.037,.078,.445);
    p.box(black,nose-.12,2.89,side*1.354,.087,.071,.32);
    p.box(black,nose-.12,2.76,side*1.511,.157,.513,.19);
    p.box(tailLamp,back-.142,.905,side*1.019,.056,.18,.364);
    p.box(steel,nose-3.145,.78,side*1.03,1.32,.696,.44);
    for(const axle of axles) {
      const z=side*1.016;
      p.pin(rubber,axle,.574,z,.576,.489);
      p.pin(steel,axle,.574,z+side*.248,.321,.059);
      p.pin(iron,axle,.574,z+side*.271,.245,.038);
      p.pin(steel,axle,.574,z+side*.312,.135,.104);
      p.box(black,axle,1.21,z,1.26,.121,.58);
      p.box(black,axle-.615,.936,z,.082,.61,.502);
    }
  }
}

function dumper(parent,color) {
  const root=group(parent), p=parts();
  contact(root,9.21,3.32);
  lorry(p,4,-4,[-2.97,-1.62,2.84],color);
  p.box(rust,-1.17,1.41,0,5.81,.37,2.55);
  p.box(yellow,-3.965,2.22,0,.18,1.63,2.586,-.116);
  p.box(yellow,1.545,2.3,0,.154,1.91,2.59);
  p.box(yellow,1.972,3.245,0,1.021,.123,2.6);
  for(const side of [-1,1]){
    const z=side*1.235;
    p.box(0xe48210,-1.18,2.18,z,5.694,1.52,.115);
    p.box(yellow,-1.18,2.985,z,5.899,.158,.187);
    p.box(yellow,-1.18,1.445,z,5.88,.173,.187);
    for(let k=0;k<7;k++) p.box(yellow,-3.76+.823*k,2.181,z+side*.079,.149,1.573,.129,-.19);
  }
  p.mesh(root);
  const pile=parts();
  for(let j=0;j<10;j++){
    const x=-3.25+.459*j;
    pile.add(rock,j%3?earth:rust,[x,.526,.25*sin(j*21)],[.812,1.28+.37*sin(j*11),1.15]);
  }
  pile.box(earth,-1.21,.589,0,5.289,1.118,2.324);
  const load=pile.mesh(root);
  load.position.y=1.6;
  return {root,load};
}

function mixer(parent) {
  const root=group(parent), p=parts();
  contact(root,9.7,3.3);
  lorry(p,4.43,-4.2,[-3.13,-1.78,1.68,3.11],white);
  p.box(red,-.93,1.33,0,6.51,.27,2.31);
  p.box(iron,1.57,1.84,0,.62,1,1.7);
  p.box(white,-3.675,2.05,0,.469,1.46,1.89);
  p.box(iron,-4.072,3.23,0,.79,.67,1.19);
  p.box(red,-4.109,3.67,0,1.12,.32,1.511);
  p.bar(iron,[-4.08,3.19,0],[-5.43,1.76,0],.305,.61);
  for(const side of [-1,1]) {
    for(const x of [-4.04,-3.522]) p.rod(steel,[x,.657,1.061*side],[x,3.77,1.061*side],.042);
    for(let k=0;k<8;k++) p.box(steel,-3.78,1.1+.337*k,1.061*side,.57,.058,.058);
  }
  p.mesh(root);
  const axle = group(root);
  axle.position.set(-.88,2.709,0);
  axle.rotation.z=-.201;
  const drum=parts();
  // Helical stripes on a profile of revolution make even a small drum's spin legible.
  const profile=[[-3,.374],[-2.89,.487],[-2.64,.507],[-2.56,.602],[-1.12,1.168],[-.934,1.215],
    [-.820,1.231],[.875,1.231],[1.37,1.17],[1.94,1.03],[2.328,.67],[2.452,.21]];
  const segments=24;
  const shell=new T.BufferGeometry(), pos=[], idx=[];
  for (let i=1;i<profile.length;i++){
    const [x0,r0]=profile[i-1], [x1,r1]=profile[i];
    const n=Math.ceil((x1-x0)/.53);
    for(let j=0;j<n;j++) {
      for(let k=0;k<segments;k++){
        const stripe=((k+2)%8)<3;
        const base=pos.length/3;
        for(const [h,l] of [[j,k],[j,k+1],[j+1,k+1],[j+1,k]]) {
          const x=mix(x0,x1,h/n), r=mix(r0,r1,h/n), ang=l/segments*2*PI+x*.752;
          pos.push(x,r*cos(ang),r*sin(ang));
        }
        idx.push(base,base+1,base+2,base,base+2,base+3);
        shell.userData[base]=stripe;
      }
    }
  }
  shell.setAttribute('position',new T.Float32BufferAttribute(pos,3)); shell.setIndex(idx); shell.computeVertexNormals();
  drum.add(shell,white,[0,0,0],[1,1,1]);
  const obj=drum.mesh(axle), colors=obj.geometry.attributes.color;
  const c=new T.Color(red);
  for(let i=0;i<colors.count;i++) if(shell.userData[i-i%4]) colors.setXYZ(i,c.r,c.g,c.b);
  root.rotation.y=PI;
  return {root,obj};
}

function pump(parent) {
  const root=group(parent), p=parts();
  contact(root,12.15,3.36);
  lorry(p,5.53,-5.55,[-4.177,-2.841,2.857,4.171],white);
  p.box(red,-1.08,1.541,0,8.913,.67,2.468);
  p.box(white,-1.82,1.97,0,6.2,.307,2.49);
  p.box(iron,-5.87,1.313,0,1.51,.84,1.894);
  p.box(black,-5.891,1.75,0,1.32,.057,1.557);
  p.disc(iron,2.73,2.162,0,.948,.82);
  p.disc(red,2.73,2.617,0,1.03,.382);
  p.box(red,2.73,2.982,0,1.458,.6,1.27);
  p.mesh(root);
  const feet=[];
  for(const side of [-1,1]){
    const plate=parts();
    for(const x of [-4.871,2.121]) {
      plate.box(iron,x,1.467,-side*.53,.42,.39,1.098);
      plate.disc(steel,x,.819,0,.119,1.54);
      plate.disc(black,x,.09,0,.292,.18);
      plate.disc(red,x,1.425,0,.225,.716);
    }
    feet.push(plate.mesh(root));
  }
  const swing=group(root);
  swing.position.set(2.73,3.286,0);
  const lengths=[9.6,8.9,8.2,7.8];
  const arms=lengths.map((l,i)=>{
    const part=parts(), w=.442-i*.068;
    part.box(red,l*.5,0,0,l,w,w);
    part.box(white,l*.58,0,0,l*.32,w+.012,w+.012);
    part.pin(iron,0,0,0,w*.733,w+.128);
    part.pin(steel,0,0,0,w*.42,w+.141);
    part.rod(0x6c4a3d,[0,-w*.69,.14],[l,-w*.69,.14],.091);
    part.rod(iron,[.2,.182,0],[l*.261,w*.986,0],w*.22);
    for(let k=1;k<7;k++) part.box(iron,l*k/7,-w*.435,.128,.07,w*.92,.236);
    return part.mesh(swing);
  });
  const hose=parts();
  hose.disc(black,0,-1.5,0,.097,3);
  hose.disc(iron,0,-.16,0,.161,.35);
  hose.disc(0xa6a297,0,-3.393,0,.096,.836);
  const tip=hose.mesh(swing);
  // Collapse each pair to a virtual link, solve the end position, then restore
  // the bends. This keeps the hose just over the rising wet slab as it pours.
  function pair(a,b,angle){
    const x=(a+b)*cos(angle), y=(a-b)*sin(angle);
    return [hypot(x,y),atan2(y,x)];
  }
  const [l1,d1]=pair(9.6,8.9,.48), [l2,d2]=pair(8.2,7.8,.40);
  function update(t,y) {
    const u=smooth(8.26,8.68,t)*(1-smooth(11.76,12.24,t));
    root.visible=t>8&&t<12.62;
    if(!root.visible) return;
    root.position.set(mix(-21,3.31,smooth(8,8.41,t))+13*smooth(12.16,12.62,t),0,19.8);
    root.scale.setScalar(smooth(8,8.12,t)*(1-smooth(12.42,12.62,t)));
    feet.forEach((m,i)=>{ m.position.set(0,.43*(1-u),(i*2-1)*(1.13+.3*u)); });
    const phase=(t-8.56)*1.88;
    const dx=-5.8-11*sin(phase*2.45), dz=-16.7-6.5*sin(phase);
    const r=hypot(dx,dz), h=y+3.765-swing.position.y;
    const bend=-Math.acos(Math.min(1,(r*r+h*h-l1*l1-l2*l2)/(2*l1*l2)));
    const a=atan2(h,r)-atan2(l2*sin(bend),l1+l2*cos(bend)), b=a+bend;
    const angles=[a+.48-d1,a-.48-d1,b+.40-d2,b-.40-d2];
    swing.rotation.y=mix(PI,atan2(-dz,dx),u);
    let x=0,yy=0;
    arms.forEach((arm,i)=>{
      arm.position.set(x,yy,i*.344*(1-u));
      const angle=mix([.034,PI-.028,.036,-PI-.018][i],angles[i],u);
      arm.rotation.z=angle; x+=lengths[i]*cos(angle); yy+=lengths[i]*sin(angle);
    });
    tip.position.set(x,yy,0);
    tip.visible=u>.853;
    tip.scale.y=smooth(.853,1,u);
  }
  return update;
}

function haulRoad(parent) {
  // The ramp meets the level yard at its south end and sinks with the pit
  // at the other. Two worn tracks are baked directly into its surface.
  const w=8.36, length=26;
  const n=48, m=77;
  const g=new T.PlaneGeometry(w,length,n,m);
  g.rotateX(-PI/2);
  const positions=g.attributes.position, colors=[], tint=new T.Color();
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), z=positions.getZ(i);
    const a=Math.abs(x);
    const grade=smooth(4.16,2.23+.23*sin(z*3.98),a);
    positions.setY(i,(z+13)/26*grade*(1+.026*sin(i*49.09)*(1-grade)));
    const wheelTrack=Math.abs(Math.abs(x)-1.09)<.31;
    tint.set(wheelTrack?0x947354:a>2.26?0x977056:0xc1a277).multiplyScalar(.9+.11*sin(i*354.32)+.083*cos(i*37.65));
    colors.push(tint.r,tint.g,tint.b);
  }
  g.computeVertexNormals();
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const trackMap=surfaceMap(256,(x,z,i)=>{
    const grain=sin(i*17.331)*4501.7;
    const tire=Math.abs(Math.abs(x)-.26)<.076;
    const tread=tire&&sin(316*z+Math.abs(35*x))>.22?.28:0;
    return [.58+.49*(grain-Math.floor(grain))-tread,1];
  });
  const road=new T.Mesh(g,new T.MeshStandardMaterial({
    map:trackMap,bumpMap:trackMap,bumpScale:.16,roughness:1,vertexColors:true
  }));
  road.position.set(-15.5,0,5);
  road.castShadow=road.receiveShadow=true;
  parent.add(road);
  return (t,pitY)=>{
    const rise=Math.max(0,-pitY)*(1-smooth(7.85,8.31,t));
    road.visible=rise>.001;
    road.position.y=pitY+.012;
    road.scale.y=Math.max(.001,rise);
  };
}

const laneZ=25.5, radius=7.5, arc=radius*PI/2;
function drive(x,z,yaw,vehicle,ground,isDigger=false) {
  // The wheels (or ends of the tracks) on either side of the chassis
  // sample the approach grade independently for the break at each end.
  const span=isDigger?2.15:2.77;
  const grade=zz=>mix(ground,0,clamp((zz+8)/26));
  let front=0,rear=0;
  if(x<-11.85&&x>-19.25&&z<19.5){
    front=grade(z-span*sin(yaw)); rear=grade(z+span*sin(yaw));
  } else if(z<18) front=rear=ground;
  vehicle.position.set(x,(front+rear)/2+.027,z);
  vehicle.rotation.set(0,yaw,atan2(front-rear,span*2),'YXZ');
}
function truckRoute(vehicle,u,ground){
  vehicle.root.visible=u>-1.326&&u<1.342;
  if(!vehicle.root.visible) return;
  const distance=arc+25.77;
  let s;
  if(u<-.818) s=24.6*(1-smooth(-1.326,-.818,u));
  else if(u<0) s=-distance*smooth(-.818,-.193,u);
  else if(u<.782) s=-distance*(1-smooth(.188,.782,u));
  else s=40.785*smooth(.782,1.342,u);
  let x,z,yaw;
  if(s>0) {
    x=u>0?-8+s:-8-s; z=laneZ; yaw=0;
  } else if(s>-arc) {
    const a=-s/radius;
    x=-8-radius*sin(a); z=18+radius*cos(a); yaw=-a;
  } else {
    x=-15.5; z=18+arc+s; yaw=-PI/2;
  }
  drive(x,z,yaw,vehicle.root,ground);
  vehicle.root.scale.setScalar(smooth(-1.326,-1.19,u)*(1-smooth(1.231,1.342,u)));
  vehicle.load.scale.y=Math.max(.002,smooth(-.027,.15,u));
  vehicle.load.visible=u>-.027;
}

const aPath=[
  [.45,-23.9,25.5,0],[.671,-16,20,1.44],[1.17,-15.5,-6.9,1.52],
  [1.38,-8.45,-8.61,.25],[6.78,-8.45,-8.61,.25],[6.992,-15.5,-7.87,-1.57],
  [7.467,-15.5,18,-1.57],[7.68,-12,24.4,-.58],[7.914,3,25.5,0]
];
const bPath=[
  [.239,-23.1,20,0],[.48,-15.52,16.1,.64],[1.315,8.85,3.38,.3],
  [3.44,9.38,2.86,.3],[6.23,7.25,3.92,.3],[6.937,-7.95,-5.31,1.11],
  [7.261,-15.5,-7.89,1.57],[7.77,-15.5,18.02,1.57],[7.976,-12,24.3,2.59],
  [8.263,3,25.5,PI]
];
function diggerPath(obj,path,t,pitY) {
  let i=1;
  while(i<path.length-1&&t>path[i][0]) i++;
  const start=path[i-1], end=path[i], k=ramp(start[0],end[0],t);
  const x=mix(start[1],end[1],k), z=mix(start[2],end[2],k);
  drive(x,z,mix(start[3],end[3],smooth(0,1,k)),obj,pitY,true);
  const stop=path.at(-1)[0];
  obj.visible=t>path[0][0]&&t<stop;
  obj.scale.setScalar(Math.max(.001,smooth(path[0][0],path[0][0]+.109,t)*(1-smooth(stop-.118,stop,t))));
}

function diggerWork(digger,t,pitY,first) {
  const obj=digger.root;
  diggerPath(obj,first?aPath:bPath,t,pitY);
  if(!obj.visible) return;
  const cycle=first?2:1.019;
  // Phase 0 is just after tipping. The three truck stops are locked to
  // this movement so the bucket is only ever tipped over a stationary bed.
  const u=((t-(first?2.42:2.11))/cycle+5.517)%1;
  const active=first?smooth(1.24,1.58,t)*(1-smooth(6.594,6.996,t)):
    smooth(1.179,1.53,t)*(1-smooth(6.01,6.38,t));
  const curl=smooth(.013,.169,u);
  const raise=smooth(.135,.352,u), lower=smooth(.818,1,u);
  const swing=smooth(.236,.467,u)*(1-smooth(.612,.908,u));
  const unload=smooth(.478,.578,u);
  const theta=first?mix(.22+.283*cos(3.1*t),3.099,swing):mix(-.911+.29*cos(4*t),.904,swing);
  const dist=9.09-2.87*curl+1.43*swing+2.87*lower;
  const h=1.185+.17*cos(2*PI*u)+3.78*(raise-lower);
  const carry=first?(t>6.56?-PI/2:1.31):(t>6?-1.57:.468);
  const travelYaw=t>7.42?mix(-PI/2,0,smooth(first?7.445:7.816,first?7.85:8.25,t)):carry;
  const work=first&&t>6.56?3.099-2*PI:theta;
  digger.animate(mix(travelYaw,work,active),mix(4.1,dist,active),mix(2.62,h,active),
    mix(-.83,.1-.993*curl+1.687*unload-.694*lower,active),
    active*curl*(1-unload),active>.62?ramp(.499,.633,u):0);
}

// A short-lived dust wake drifts downwind after each scoop. The emission
// location is sampled at the dig, so slewing doesn't pull the cloud along.
function dustClouds(parent){
  const texture=lampSpriteMap()
  const patches=Array.from({length:2},()=>{
    const material=new T.SpriteMaterial({map:texture,opacity:0,transparent:true,depthWrite:false})
    const tufts=Array.from({length:11},()=>{
      const sprite=new T.Sprite(material)
      parent.add(sprite)
      return sprite
    })
    return {material,tufts}
  })
  return (t,y,night)=>{
    for(const [index,{material,tufts}] of patches.entries()){
      const first=index===0,period=first?2:1.019
      const phase=((t-(first?2.42:2.11))/period+5.517)%1
      const age=phase*period, start=t-age
      const angle=first?.22+.283*cos(3.1*start):-.911+.29*cos(4*start)
      const x=(first?-8.45:8.6)+7.4*cos(angle)
      const z=(first?-8.61:3.3)-7.4*sin(angle)
      material.color.setRGB(.67-.5*night,.47-.34*night,.28-.17*night)
      material.opacity=.196*smooth(.018,.20,age)*(1-smooth(.21,.81,age))*smooth(1.23,1.49,t)*(1-smooth(6.22,6.76,t))
      for(const [i,dust] of tufts.entries()){
        dust.visible=material.opacity>.001
        if(!dust.visible)continue
        const size=(1.63+.59*sin(i*8))*(1+age*2.97)
        dust.position.set(x+age*(2.8+cos(i*2.4))+sin(i*27),y+.25+age*(1.7+sin(i*21)),z+cos(i*17)*(1+age))
        dust.scale.set(size*1.51,size,1)
      }
    }
  }
}

export function createEquipment(scene) {
  const site=group(scene);
  site.name='Earthworks and concrete placement';
  const dust=dustClouds(site);
  const a=excavator(site,yellow),b=excavator(site,0xffa10d);
  const trucks=[dumper(site,white),dumper(site,orange)];
  const road=haulRoad(site), pour=pump(site);
  const cement=mixer(site);
  const spoils=parts();
  for(let j=0;j<41;j++) {
    const x=sin(j*33.344)*2.48, z=cos(j*35.09)*1.79, k=1-hypot(x,z)*.21;
    spoils.add(rock,[0x82502e,0xac7045,0x744b32][j%3],[x,0,z],[1.59*k,(1.3+.86*sin(j*37))*k,1.4*k]);
  }
  const pile=spoils.mesh(site);
  return function update(t,pitY,night){
    site.visible=t>.239&&t<12.62;
    if(!site.visible) return;
    lightLevel.value=night;
    workBeam.opacity=.28*night;
    flash.value=(.65+night*4)*Math.pow(.5+.5*sin(16*t),3);
    road(t,pitY);
    dust(t,pitY,night);
    diggerWork(a,t,pitY,true); diggerWork(b,t,pitY,false);
    truckRoute(trucks[0],t-(t>4.42?6.42:2.42),pitY);
    truckRoute(trucks[1],t-4.42,pitY);
    pile.visible=t>2&&t<7.531;
    pile.position.set(13.34,pitY,-2.677);
    pile.scale.y=.018+(.74+.36*sin(t*6.13))*smooth(2,2.38,t)*(1-smooth(6.5,7.531,t));
    pour(t,pitY);
    const u=t-(t<10.11?8.265:10.11);
    cement.root.visible=u>0&&u<1.841;
    const position=mix(-21.5,-8.034,smooth(0,.323,u))-13.466*smooth(1.51,1.841,u);
    cement.root.position.set(position,0,19.8);
    cement.root.scale.setScalar(Math.max(.001,smooth(0,.12,u)*(1-smooth(1.74,1.841,u))));
    cement.obj.rotation.x=t*7.94;
  };
}
