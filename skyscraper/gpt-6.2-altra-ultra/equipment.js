import * as THREE from './vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = THREE.MathUtils.lerp;
const fract = v => v - Math.floor(v);
const V = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c);
const unitCube = new THREE.BoxGeometry(1, 1, 1);
const unitTube = new THREE.CylinderGeometry(1, 1, 1, 8);
const unitWheel = new THREE.CylinderGeometry(1, 1, 1, 16);
const sphere = new THREE.SphereGeometry(1, 8, 6);
const tempMat = new THREE.Matrix4(), tempRot = new THREE.Quaternion(), tempNormal = new THREE.Matrix3();
const up = V(0, 1, 0), v0 = V(), normal = V(), ink = new THREE.Color();
const paint = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.56, metalness:.23});
const lens = new THREE.MeshStandardMaterial({color:0xffffff, emissive:0xffcd86, emissiveIntensity:.3, roughness:.28});
const C = {gold:0xffbc35, sun:0xfad055, ochre:0xcc8427, red:0xd94b2a, white:0xe3ded3, rubber:0x262d32, trim:0x3b444c, steel:0x83919a, cable:0x494b47, window:0x245365, sky:0x77a7b3, lamp:0xffedbb, earth:0x61432e};
function group(parent, x=0,y=0,z=0) {
  const g = new THREE.Group(); parent.add(g); g.position.set(x,y,z); return g;
}

// Rigid pieces share a single draw call; articulated joints keep their own local transforms.
class Fabrication {
  constructor() { this.position=[]; this.normals=[]; this.colors=[]; this.indices=[]; }
  part(geo, pos, scale, q, color) {
    tempMat.compose(pos,q,scale); tempNormal.getNormalMatrix(tempMat); ink.setHex(color);
    const offset=this.position.length/3, p=geo.attributes.position, n=geo.attributes.normal;
    for (let i=0;i<p.count;i++) {
      v0.fromBufferAttribute(p,i).applyMatrix4(tempMat); normal.fromBufferAttribute(n,i).applyNormalMatrix(tempNormal);
      this.position.push(v0.x,v0.y,v0.z); this.normals.push(normal.x,normal.y,normal.z); this.colors.push(ink.r,ink.g,ink.b);
    }
    for (const i of geo.index.array) this.indices.push(i+offset);
  }
  box(x,y,z,w,h,d,col,rx=0,ry=0,rz=0) {
    tempRot.setFromEuler(new THREE.Euler(rx,ry,rz)); this.part(unitCube,V(x,y,z),V(w,h,d),tempRot,col);
  }
  ellipsoid(x,y,z,w,h,d,col) {this.part(sphere,V(x,y,z),V(w,h,d),tempRot.identity(),col);}
  rod(a,b,r,col,geo=unitTube) {
    const p=V(...a), d=V(...b).sub(p), len=d.length(); if(len<.0001)return;
    const q=tempRot.setFromUnitVectors(up,d.normalize()); this.part(geo,p.addScaledVector(d,len*.5),V(r,len,r),q,col);
  }
  beam(a,b,w,h,col) {
    const p=V(...a), d=V(...b).sub(p), len=d.length(); if(len<.0001)return;
    this.part(unitCube,p.addScaledVector(d,.5),V(w,len,h),tempRot.setFromUnitVectors(up,d.normalize()),col);
  }
  geometry() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices); g.computeBoundingSphere(); return g;
  }
  mount(parent) {
    const mesh=new THREE.Mesh(this.geometry(),paint); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  }
}
function fixed(parent, fn) { const f=new Fabrication(); fn(f); return f.mount(parent); }
function workLamp(parent,x,y,z,size=.08) {
  const light=new THREE.Mesh(unitCube,lens); light.position.set(x,y,z);light.scale.set(size,size*.7,size);parent.add(light);
}
function buildCrane(scene,secondary) {
  const x=secondary?-7.8:7.78, z=secondary?2.55:-2.65;
  const root=group(scene,x,0,z), head=group(root), slew=group(head);
  const color=secondary?0xf28a30:C.gold, accent=secondary?0xeeb46a:C.sun;
  const pitch=1.22, half=.31, reach=secondary?10.1:13.15, tail=secondary?2.8:3.7, king=secondary?2.1:2.62;
  const base=fixed(root,f=>{
    f.box(0,.13,0,1.5,.26,1.5,0x999995);
    for(const a of [-1,1])for(const b of [-1,1])f.box(a*.32,.32,b*.32,.21,.35,.21,C.trim);
  });
  const tower=new Fabrication();
  let indicesPerSection=0;
  for(let i=0;i<37;i++){
    const y=i*pitch+.28, y2=y+pitch;
    for(const k of [-1,1])for(const s of [-1,1]){
      tower.box(k*half,(y+y2)*.5,s*half,.07,pitch,.07,color);
    }
    for(const s of [-1,1]){
      tower.beam([-half,y,s*half],[half,y2,s*half],.045,.045,accent);
      tower.beam([half,y,s*half],[-half,y2,s*half],.034,.034,color);
      tower.beam([s*half,y,-half],[s*half,y2,half],.045,.045,accent);
      tower.box(0,y2,s*half,half*2,.05,.06,color);
      tower.box(s*half,y2,0,.06,.05,half*2,color);
    }
    if(!i)indicesPerSection=tower.indices.length;
  }
  const mast=tower.mount(root);
  const ties=[];
  for(let i=0;i<5;i++){
    const level=(i+1)*5*1.37+.12, side=Math.sign(x), facade=(i+1)*5<15?6.05:(i+1)*5<21?5.45:4.75;
    const end=side*facade-x;
    const t=fixed(root,f=>{
      f.box(0,level,0,.8,.16,.8,C.trim);
      for(const s of [-1,1]){
        f.beam([0,level,s*.26],[end,level,s*.89],.085,.085,color);
        f.beam([0,level-.54,s*.26],[end,level,s*.89],.055,.055,accent);
      }
    }); ties.push({level,mesh:t});
  }
  const sleeve=fixed(head,f=>{
    for (const s of [-1,1])for(const k of [-1,1]){
      f.box(s*.39,-.66,k*.39,.083,1.64,.083,color);
    }
    for(const h of [-1.42,-.64,.1]) {
      f.box(0,h,0,.94,.075,.94,color);
      for(const s of [-1,1]) f.box(s*.47,h+.14,0,.032,.27,.90,accent);
    }
    f.rod([0,.05,0],[0,.23,0],.56,C.trim,unitWheel);
  });
  const superstructure=group(slew,0,.26,0);
  // Bolted jib sections arrive from the heel outward during erection.
  const bays=secondary?16:20;
  const workingJib=fixed(superstructure,f=>{
    for(let j=0;j<bays;j++){
      const a=reach*j/bays,b=reach*(j+1)/bays;
      const d0=lerp(.39,.14,j/bays),d1=lerp(.39,.14,(j+1)/bays);
      const h0=d0*1.72,h1=d1*1.72;
      for(const s of [-1,1]){
        f.beam([a,.08,s*d0],[b,.08,s*d1],.068,.068,color);
        f.beam([a,.08,s*d0],[a,h0+.08,0],.042,.042,accent);
        f.beam([a,h0+.08,0],[b,.08,s*d1],.047,.047,color);
      }
      f.beam([a,h0+.08,0],[b,h1+.08,0],.073,.073,accent);
      f.beam([a,.08,d0],[b,.08,-d1],.035,.035,color);
    }
  });
  const pendants=[.43,.72].map(span=>fixed(superstructure,f=>{
    for(const s of [-1,1])f.rod([-.66,king,s*.22],[reach*span,span>.5?.51:.63,s*.16],.027,C.cable);
  }));
  fixed(superstructure,f=>{
    f.box(0,.1,0,1.08,.21,1.02,color);
    for(const s of [-1,1]){
      f.beam([-.83,.18,s*.30],[-.66,king,s*.22],.1,.1,color);
      f.beam([.64,.18,s*.30],[-.66,king,s*.22],.09,.09,accent);
      f.rod([-.66,king,s*.22],[-tail,.12,s*.35],.03,C.cable);
      f.box(-tail*.52,.13,s*.46,tail,.14,.10,color);
      f.box(-tail*.51,.53,s*.46,tail,.038,.036,accent);
      for(let i=0;i<=5;i++) f.box(-tail*i/5,.34,s*.46,.033,.44,.034,color);
    }
    f.box(-.66,king,0,.27,.11,.52,accent);
    f.box(-tail*.52,.13,0,tail,.10,.93,0x777771);
    for(let i=0;i<4;i++)f.box(-tail+.14+i*.206,.41,0,.188,.72,.97,0xb9b7ab);
    f.box(-tail*.50,.42,0,.53,.48,.61,C.trim);
    f.rod([-1.04,.35,-.23],[-1.04,.35,.23],.23,C.steel,unitWheel);
    f.box(.13,.35,.58,.79,.68,.52,C.white);
    f.box(.13,.47,.85,.65,.36,.024,C.window);
    f.box(.54,.47,.58,.021,.35,.39,C.sky);
    f.box(.12,.68,.58,.85,.07,.59,C.gold);
    f.box(.13,.48,.87,.032,.35,.02,C.white);
  });
  workLamp(superstructure,.57,.15,.70,.15);
  const trolley=group(superstructure), line=group(trolley), hook=group(trolley), load=group(hook);
  fixed(trolley,f=>{f.box(0,-.025,0,.48,.12,.50,C.trim);});
  fixed(line,f=>{
    for(const s of [-1,1])f.box(s*.045,-.50,0,.016,1,.016,C.cable);
  });
  fixed(hook,f=>{
    f.rod([0,-.03,-.055],[0,-.03,.055],.12,C.ochre,unitWheel);
    f.beam([0,-.05,0],[.02,-.22,0],.055,.055,C.trim);
  });
  fixed(load,f=>{
    for(const s of [-1,1])f.rod([0,-.18,0],[s*.68,-.79,0],.015,C.cable);
    f.box(0,-.83,0,1.98,.055,.23,C.steel);
    f.box(0,-.94,0,1.98,.16,.055,C.trim);
    f.box(0,-1.05,0,1.98,.055,.23,C.steel);
  });
  const yardX=secondary?-4.4:4.75, yardZ=secondary?6.33:-7.06;
  const yard=fixed(root,f=>{
    for(const xoff of [-.63,.63]) f.box(yardX-x+xoff,.07,yardZ-z,.15,.14,.71,0x96724c);
    for(let j=0;j<2;j++)for(let k=0;k<3;k++){
      const yy=.18+j*.19,zz=yardZ-z+(k-1)*.22;
      f.box(yardX-x,yy,zz,2.15,.043,.18,C.steel);
      f.box(yardX-x,yy+.074,zz,2.15,.114,.042,C.trim);
      f.box(yardX-x,yy+.14,zz,2.15,.038,.18,C.steel);
    }
  });
  const start=secondary?.295:.175, remove=secondary?.815:.878, end=secondary?.849:.92;
  return (t)=>{
    root.visible=t>=start&&t<end;
    if(!root.visible)return;
    const climb=smooth(start,start+.016,t), teardown=smooth(remove+.015,end,t);
    const roofTop=clamp((t-.268)/.0195,0,26)*1.37;
    const target=clamp(roofTop+(secondary?2.8:6.4),secondary?6.4:5.65,secondary?38.6:41.35);
    const continuous=Math.min(target*climb,target*(1-teardown));
    const step=continuous/pitch, steps=Math.floor(step);
    const h=(steps+smooth(.29,.71,fract(step)))*pitch+.28;
    base.visible=t>start; head.position.y=h;
    mast.geometry.setDrawRange(0,Math.min(steps,37)*indicesPerSection);
    sleeve.scale.y=1+fract(step)*.16;
    for(const tie of ties)tie.mesh.visible=(h>tie.level+1.6 && roofTop>tie.level+1);
    const assembled=smooth(start+.004,start+.010,t)*(1-smooth(remove+.012,remove+.019,t));
    const sections=Math.round(bays*smooth(start+.009,start+.023,t)*(1-smooth(remove+.003,remove+.013,t)));
    workingJib.geometry.setDrawRange(0,sections*workingJib.geometry.index.count/bays);
    pendants[0].visible=sections>=Math.ceil(bays*.43);pendants[1].visible=sections>=Math.ceil(bays*.72);
    superstructure.scale.set(Math.max(.01,assembled),Math.max(.01,assembled),Math.max(.01,assembled));
    const op=t*21+(secondary?.34:.07), cycle=fract(op);
    const work=t>.284&&t<.806&&t<remove;
    const slewToFloor=smooth(.30,.53,cycle)*(1-smooth(.77,.995,cycle));
    const floor=clamp(Math.floor((t-.282)/.0195),0,26);
    const depth=floor<15?4.95:floor<21?4.35:3.8;
    const dropX=secondary?-2.5:1.45, dropZ=(secondary?1:-1)*(depth-.75);
    const liftX=lerp(yardX,dropX,slewToFloor)-x,liftZ=lerp(yardZ,dropZ,slewToFloor)-z;
    // The two jibs service opposite faces and stay clear of the leading concrete core.
    const workingAngle=Math.atan2(-liftZ,liftX);
    slew.rotation.y=lerp(workingAngle,secondary?-Math.PI/2:Math.PI/2,smooth(remove-.007,remove+.004,t));
    trolley.visible=sections>1;
    trolley.position.x=Math.min(reach*sections/bays,Math.hypot(liftX,liftZ));
    const fromStock=1.58,toDeck=.142+floor*1.37+1.08;
    const nearGround=(1-smooth(.135,.30,cycle))*smooth(.012,.105,cycle);
    const nearDeck=smooth(.53,.64,cycle)*(1-smooth(.685,.77,cycle));
    const hookY=lerp(lerp(h-.88,fromStock,nearGround),toDeck,nearDeck);
    const rope=work?Math.max(.51,h+.26-hookY):1.05;
    line.scale.y=rope;hook.position.y=-rope;
    load.visible=work&&cycle>.112&&cycle<.665;
    // A tag line keeps the beam parallel to the receiving girders as the jib slews.
    load.rotation.y=-slew.rotation.y;
    yard.visible=t>.263&&t<.82;
    return h+.26+king*assembled;
  };
}

// The road continues off the edge of the cutaway. Clip vehicles there during entry and exit.
const roadPaint=paint.clone();
roadPaint.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 freightPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nfreightPosition=(modelMatrix*vec4(transformed,1.)).xz;');
  shader.fragmentShader='varying vec2 freightPosition;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\nif(abs(freightPosition.x)>11.49 || abs(freightPosition.y)>9.49) discard;');
};
function onRoad(root){root.traverse(o=>{if(o.isMesh && o.material===paint)o.material=roadPaint;});}
const gateLane=endZ=>new THREE.CatmullRomCurve3([V(-9.80,0,8.52),V(-8.92,0,8.43),
  V(-8.23,0,7.91),V(-8.12,0,6.81),V(-8.12,0,endZ)],false,'centripetal');
function backingLane(root,lane,u){
  const p=clamp(u,.000001,.999999), d=lane.getTangentAt(p);
  root.position.copy(lane.getPointAt(p));root.rotation.y=Math.atan2(-d.z,d.x)+Math.PI;
}
const haulPhase=t=>fract((t-.012)*3/(.148-.012));

function buildExcavator(scene,large){
  const root=group(scene), house=group(root,0,.42,0), arm=group(house,.35,.58,.20);
  root.scale.setScalar(large?1:.83);root.rotation.order="YXZ";
  fixed(root,f=>{
    f.box(0,.27,0,1.45,.28,.80,C.trim);
    for(const s of [-1,1]){
      f.box(-.02,.23,s*.41,1.49,.30,.29,C.rubber);
      for(const x of [-.69,-.43,-.15,.13,.40,.68]){
        f.rod([x,.22,s*.41],[x,.22,s*.566],.18,C.trim,unitWheel);
        f.rod([x,.22,s*.563],[x,.22,s*.575],.085,C.steel);
      }
      for(let i=0;i<13;i++){
        const x=-.76+i*.125; f.box(x,.055,s*.414,.096,.072,.305,C.rubber);
        f.box(x,.392,s*.414,.096,.05,.305,C.rubber);
      }
    }
    f.rod([0,.35,0],[0,.48,0],.42,C.trim,unitWheel);
  });
  fixed(house,f=>{
    f.box(-.06,.12,0,1.52,.23,1.02,C.gold);
    f.box(-.51,.33,0,.64,.36,.97,C.ochre);
    f.box(-.45,.48,0,.79,.10,.95,C.gold);
    f.box(-.48,.32,.495,.53,.072,.025,C.trim);
    f.box(.13,.53,-.29,.65,.69,.44,C.gold);
    f.box(.17,.59,-.518,.52,.45,.023,C.window);
    f.box(.15,.59,-.532,.029,.47,.015,C.ochre);
    f.box(.465,.58,-.29,.025,.42,.36,C.sky);
    f.box(.13,.878,-.29,.70,.065,.50,C.gold);
    for(let i=0;i<6;i++) f.box(-.72+i*.081,.536,.08,.04,.018,.38,C.trim);
    f.rod([-.67,.50,-.27],[-.67,.80,-.27],.042,C.trim);
    f.box(.34,.37,.18,.38,.55,.4,C.gold);
  });
  workLamp(house,.48,.86,-.29,.12);
  const stick=group(arm,1.26,.49,0),bucket=group(stick,1.18,0,0);
  fixed(arm,f=>{
    for(const s of [-1,1]){
      f.beam([0,0,s*.11],[.45,.34,s*.11],.15,.09,C.ochre);
      f.beam([.42,.32,s*.11],[1.28,.49,s*.11],.15,.095,C.gold);
    }
    f.rod([.12,.04,.145],[.53,.36,.145],.056,C.trim);
    f.rod([.49,.33,.145],[.91,.43,.145],.034,C.steel);
    f.rod([1.26,.49,-.18],[1.26,.49,.18],.09,C.trim);
  });
  fixed(stick,f=>{
    f.beam([-.15,0,0],[1.18,0,0],.16,.17,C.gold);
    f.rod([.16,.11,0],[.63,.11,0],.057,C.trim);
    f.rod([.5,.11,0],[1.06,.06,0],.031,C.steel);
    f.rod([1.16,0,-.13],[1.16,0,.13],.087,C.trim);
  });
  fixed(bucket,f=>{
    f.beam([-.05,0,0],[.19,-.24,0],.10,.48,C.ochre);
    f.beam([.19,-.24,0],[.48,-.21,0],.11,.48,C.trim);
    for(const s of [-1,1])f.beam([.06,-.04,s*.23],[.44,-.20,s*.23],.11,.045,C.ochre);
    for(const z of [-.19,-.068,.068,.19]) f.beam([.40,-.22,z],[.56,-.23,z],.055,.065,C.steel);
  });
  return t=>{
    const start=large?.010:.022, end=large?.130:.149;
    root.visible=t>=start&&t<end; if(!root.visible)return;
    const haul=haulPhase(t), p=large?fract(t*54+.2):fract(haul*5.0), dig=Math.cos(p*TAU);
    if(large){
      const ingress=smooth(.012,.042,t), egress=smooth(.106,.125,t);
      const inPit=ingress*(1-egress);
      const shift=smooth(.043,.059,t)*(1-smooth(.091,.105,t));
      const z=lerp(6.7,-2.9,inPit), depth=-3*smooth(.022,.145,t);
      root.position.set(-6+shift*2.3,depth*clamp((6.14-z)/9.04),z);
      root.rotation.y= Math.PI*.5 - Math.PI*smooth(.102,.108,t);
      root.rotation.z=Math.atan(depth/9.04)*smooth(-2.90,-2.4,z)*(1-smooth(5.9,6.5,z))*Math.sin(root.rotation.y);
      house.rotation.y=1.25+.85*Math.sin(p*TAU)+Math.PI*smooth(.102,.108,t);
    }else{
      root.position.set(-7.99,0,-3.0);root.rotation.y=-Math.PI/2;
      const loadTruck=smooth(.39,.45,haul)*(1-smooth(.65,.70,haul));
      house.rotation.y=Math.PI/2 - 1.67*loadTruck*smooth(.12,.52,p)*(1-smooth(.67,.94,p));
    }
    arm.rotation.z=.25+.44*(1-dig)*.5;
    stick.rotation.z=-.93-.58*dig;bucket.rotation.z=.25+.9*Math.sin(p*TAU-.65);
  };
}

function chassis(parent,kind) {
  const drum=kind==='mixer', pump=kind==='pump';
  const length=pump?2.82:drum?2.34:2.22, cx=length*.36;
  fixed(parent,f=>{
    f.box(0,.32,0,length,.17,.74,C.trim);
    const body=kind==='dump'?C.gold:pump?C.red:C.white;
    f.box(cx,.56,0,.66,.42,.84,body);
    f.box(cx-.035,.84,0,.58,.37,.80,body);
    f.box(cx+.264,.86,0,.025,.235,.67,C.window);
    for(const s of [-1,1]){
      f.box(cx-.018,.86,s*.41,.42,.235,.02,C.sky);
      f.box(cx-.04,.68,s*.434,.11,.027,.022,C.trim);
      f.box(cx+.17,.35,s*.44,.47,.053,.12,C.steel);
      f.box(cx+.28,.91,s*.49,.07,.14,.045,C.trim);
      f.box(cx+.336,.55,s*.30,.022,.11,.13,C.lamp);
      f.box(-length*.5,.38,s*.33,.025,.065,.105,0xd85236);
    }
    f.box(cx-.02,1.04,0,.64,.065,.87,body);
    f.box(cx+.35,.44,0,.07,.10,.87,C.steel);
    for(let i=0;i<3;i++)f.box(cx+.337,.54+i*.046,0,.026,.021,.34,C.trim);
    for(const x of [cx,-length*.35,-length*.135])for(const s of [-1,1]){
      f.rod([x,.245,s*.31],[x,.245,s*.49],.226,C.rubber,unitWheel);
      f.rod([x,.245,s*.491],[x,.245,s*.511],.129,C.steel,unitWheel);
      f.rod([x,.245,s*.51],[x,.245,s*.524],.067,C.trim);
    }
    f.box(.09,.29,-.35,.36,.27,.20,C.steel);
    f.rod([cx-.38,.4,.31],[cx-.38,1.02,.31],.037,C.trim);
  });
}
function buildDump(scene) {
  const root=group(scene); chassis(root,'dump');
  const bed=group(root,-.27,.46,0);
  fixed(bed,f=>{
    f.box(0,.10,0,1.31,.13,.87,C.ochre);
    for(const s of [-1,1]){
      f.box(0,.30,s*.437,1.48,.36,.064,C.gold);
      for(let j=0;j<5;j++)f.box(-.61+j*.29,.31,s*.48,.056,.34,.033,C.ochre,0,0,-.11);
    }
    f.box(.70,.39,0,.085,.52,.89,C.gold); f.box(.76,.66,0,.23,.065,.97,C.gold);
    f.box(-.69,.28,0,.07,.34,.86,C.ochre);
  });
  const cargo=fixed(bed,f=>{
    f.ellipsoid(.03,.27,0,.65,.28,.40,C.earth);
    f.ellipsoid(.24,.40,.07,.30,.19,.27,0x755238);
    f.ellipsoid(-.21,.39,-.05,.39,.18,.24,0x80583c);
  });
  const lane=gateLane(-1.05);onRoad(root);
  return t=>{
    const phase=haulPhase(t);
    root.visible=t>.012&&t<.148&&phase<.96;if(!root.visible)return;
    if(phase<.22){
      root.position.set(lerp(13,-9.8,smooth(0,.22,phase)),0,8.52);root.rotation.y=Math.PI;
    }else if(phase<.82){
      backingLane(root,lane,smooth(.22,.41,phase)-smooth(.65,.82,phase));
    }else{
      root.position.set(lerp(-9.8,-13,smooth(.82,.96,phase)),0,8.52);root.rotation.y=Math.PI;
    }
    cargo.scale.y=Math.max(.015,smooth(.45,.63,phase));
    bed.rotation.z=.017*Math.sin(phase*TAU*14)*(1-smooth(.15,.22,phase));
  };
}
function buildConcreteRig(scene) {
  const pump=group(scene,-8.15,.01,-.80);pump.rotation.y=Math.PI*.5;
  chassis(pump,'pump');
  fixed(pump,f=>{
    f.box(-.25,.60,0,1.67,.46,.9,C.red);
    for(const s of [-1,1])for(const x of [-1,.37]){
      f.box(x,.39,s*.72,.13,.14,.65,C.steel);
      f.box(x,.23,s*.98,.085,.40,.09,C.trim);
      f.box(x,.036,s*.98,.24,.07,.25,C.rubber);
    }
  });
  const turn=group(pump,-.43,.85,0), joints=[group(turn)];
  const length=3.88;
  for(let i=1;i<4;i++)joints.push(group(joints[i-1],length,0,0));
  const tip=group(joints[3],length,0,0);
  for(const [i,g] of joints.entries()){
    const len=length,col=i%2?C.white:C.red;
    fixed(g,f=>{
      f.beam([0,0,0],[len,0,0],.115,.14,col);
      f.rod([.02,.11,0],[len,.11,0],.049,C.trim);
      f.rod([0,0,-.12],[0,0,.12],.12,C.steel);
    });
  }
  const hose=group(scene);
  fixed(hose,f=>f.rod([0,0,0],[0,-1,0],.067,C.rubber));
  const mixer=group(scene);chassis(mixer,'mixer');const drum=group(mixer,-.25,.85,0);drum.rotation.z=-.18;
  const spin=group(drum);
  fixed(spin,f=>{
    const profile=[[-.84,.095],[-.68,.26],[-.36,.44],[.24,.47],[.47,.38],[.63,.21],[.68,.12]];
    const geo=new THREE.LatheGeometry(profile.map(([x,r])=>new THREE.Vector2(r,x)),20);
    const q=new THREE.Quaternion().setFromAxisAngle(V(0,0,1),-Math.PI/2);
    f.part(geo,V(),V(1,1,1),q,C.white);
    for(const phase of [0,2.88]){
      let last;
      for(let j=0;j<=30;j++){
        const p=j/30,k=p*(profile.length-1),i=Math.min(Math.floor(k),profile.length-2);
        const x=lerp(profile[i][0],profile[i+1][0],k-i),r=lerp(profile[i][1],profile[i+1][1],k-i);
        const th=p*TAU*.92+phase,cur=[x,r*Math.cos(th),r*Math.sin(th)];
        if(last)f.rod(last,cur,.036,C.red);last=cur;
      }
    }
    geo.dispose();
  });
  fixed(mixer,f=>{f.beam([-1.0,.75,0],[-1.26,.42,0],.12,.28,C.steel);});
  const outlet=V(),hub=V();
  const mixerLane=gateLane(1.86);
  const pumpLane=new THREE.CatmullRomCurve3([V(13,0,8.70),V(-5.6,0,8.70),V(-7.82,0,8.21),V(-8.12,0,7),V(-8.12,0,-.80)],false,'centripetal');
  onRoad(pump);onRoad(mixer);
  function solvePair(dx,dy,elbow){
    const theta=Math.atan2(dy,dx), angle=Math.acos(clamp(Math.hypot(dx,dy)/(2*length),0,1));
    return [theta+elbow*angle,theta-elbow*angle];
  }
  return t=>{
    pump.visible=t>=.145&&t<.234;mixer.visible=t>=.149&&t<.228;
    hose.visible=t>.153&&t<.221;
    if(!pump.visible)return;
    const setup=smooth(.151,.158,t)*(1-smooth(.217,.225,t));
    const pos=clamp(smooth(.145,.153,t)-smooth(.224,.234,t),.00001,.99999), tangent=pumpLane.getTangentAt(pos);
    pump.position.copy(pumpLane.getPointAt(pos));pump.rotation.y=Math.atan2(-tangent.z,tangent.x);
    const mpos=smooth(.154,.162,t)-smooth(.217,.224,t);
    backingLane(mixer,mixerLane,mpos);
    if(mpos<.00001)mixer.position.x=lerp(-13,-9.80,smooth(.149,.154,t)*(1-smooth(.224,.228,t)));
    spin.rotation.x=t*460;
    // Place the hose near the active pour strip and sweep the width of each bay.
    const grade=t>=.201;
    const x=grade?lerp(-5.6,5.55,smooth(.207,.229,t)):lerp(-5.65,5.65,smooth(.156,.178,t));
    const z=3.55*Math.sin((t-.155)*TAU*77);
    const finish=grade?.13:-2.38;
    turn.getWorldPosition(hub);
    const dx=x-hub.x,dz=z-hub.z,r=Math.hypot(dx,dz);
    turn.rotation.y=lerp(0,Math.atan2(-dz,dx)-pump.rotation.y,setup);
    const endY=finish+1.15-hub.y, midX=r*.5,midY=endY*.5+Math.min(3.25,Math.sqrt(Math.max(0,7.67*7.67-midX*midX)));
    const angles=[...solvePair(midX,midY,1),...solvePair(r-midX,endY-midY,1)];
    const stowed=[.09,Math.PI-.015,.065,Math.PI-.02];
    let prev=0;
    for(let j=0;j<4;j++){
      const absolute=lerp(stowed[j],angles[j],setup);joints[j].rotation.z=absolute-prev;prev=absolute;
    }
    tip.getWorldPosition(outlet);hose.position.copy(outlet);
    hose.scale.set(1,Math.max(.30,(outlet.y-finish)*setup),1);
  };
}

function buildCrew(scene){
  const outfit=(vest,hardhat)=>{
    const f=new Fabrication();
    f.box(0,.322,0,.154,.211,.102,vest);
    f.box(0,.259,0,.161,.025,.11,0xe7e7c4);
    for(const s of [-1,1]){
      f.box(s*.047,.35,.053,.021,.122,.01,0xe4e6c4);
      f.box(s*.047,.35,-.053,.021,.122,.01,0xe4e6c4);
      f.beam([s*.085,.39,0],[s*.109,.29,.014],.047,.058,vest);
      f.beam([s*.109,.29,.014],[s*.10,.25,.063],.034,.039,0xbd9474);
    }
    f.ellipsoid(0,.452,0,.056,.073,.054,0xb18466);
    f.ellipsoid(0,.503,0,.070,.047,.065,hardhat);
    f.box(0,.487,.009,.133,.015,.148,hardhat);
    f.box(0,.21,0,.142,.061,.092,0x394555);
    return f.geometry();
  };
  const trousers=()=>{
    const f=new Fabrication();
    f.box(0,-.080,0,.053,.173,.065,0x394555);f.box(0,-.172,.014,.062,.056,.090,0x423c32);return f.geometry();
  };
  const max=80;
  const bodies=[outfit(0xff6f26,0xffdc46),outfit(0xdbdd37,0xeceade)].map(geo=>new THREE.InstancedMesh(geo,paint,max));
  const legs=new THREE.InstancedMesh(trousers(),paint,max*2);
  for(const m of [...bodies,legs]){m.castShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
  const o=new THREE.Object3D(), foot=new THREE.Object3D(), bcounts=[0,0];let legCount=0;
  function person(i,x,y,z,yaw,step,walk){
    const type=i%3===0?1:0;
    o.position.set(x,y,z);o.rotation.set(0,yaw,0);
    o.scale.setScalar(.88+.12*fract(i*.618));o.updateMatrix();
    bodies[type].setMatrixAt(bcounts[type]++,o.matrix);
    for(const s of [-1,1]){
      foot.position.set(s*.041,.196,0);foot.rotation.x=s*.51*Math.sin(step)*walk;
      foot.updateMatrix(); tempMat.multiplyMatrices(o.matrix,foot.matrix);legs.setMatrixAt(legCount++,tempMat);
    }
  }
  function circuit(p,hw,hd) {
    let d=fract(p)*(4*hw+4*hd);
    if(d<2*hw) return [-hw+d,hd,Math.PI/2]; d-=2*hw;
    if(d<2*hd) return [hw,hd-d,Math.PI]; d-=2*hd;
    if(d<2*hw) return [hw-d,-hd,-Math.PI/2]; d-=2*hw;
    return [-hw,-hd+d,0];
  }
  return t=>{
    legCount=bcounts[0]=bcounts[1]=0;
    if(t>.014 && t<.918){
      const latest=clamp(Math.floor((t-.284)/.0195),-1,26);
      const groundCount=t<.278?11:t<.86?6:3;
      for(let i=0;i<groundCount;i++){
        // Keep pedestrians inside the fence and clear of the reversing lane and crane feet.
        const p=i*.732+t*(i%2?2.02:-1.47), dir=Math.cos(p*TAU)>0?1:-1;
        const rear=i%3===0;
        const x=rear?Math.sin(p*TAU)*3.5:1.15+Math.sin(p*TAU)*5.2;
        const z=rear?-6.46:6.68,ang=dir*Math.PI/2;
        person(i,x,.045,z,ang+(i%2?0:Math.PI),t*908+i,1);
      }
      if(t>.159 && t<.207){
        const poured=clamp(Math.floor((t-.157)/.0018)+1,1,12);
        for(let i=0;i<7;i++){
          const x=lerp(-5.72,-5.66+(poured-1)*1.026,fract(i*.613+t*.8));
          const z=lerp(-3.85,3.85,fract(i*.397+t*(i%2?1.64:-1.32)));
          person(i+groundCount,x,-2.403,z,i%2?0:Math.PI,t*900+i,.63);
        }
      }
      if(latest>=0){
        const n=Math.floor(lerp(15+Math.min(4,latest)*8,4,smooth(.79,.903,t)));
        for(let i=0;i<n;i++){
          const behind=Math.floor(fract(i*.61803)*Math.min(latest+1,5)), floor=latest-behind;
          const tier=floor<15?0:floor<21?1:2;
          const hw=[6.05,5.45,4.75][tier]-.62, hd=[4.95,4.35,3.80][tier]-.58;
          const sign=i%3?1:-1, walk=i%4?1:.10;
          const [x,z,ang]=circuit(i*.754877+t*(2.83+fract(i*.231)*2.42)*walk*sign,hw-.1*fract(i*.77),hd-.13*fract(i*.43));
          person(i+groundCount,x,floor*1.37+.142,z,ang+(sign<0?Math.PI:0),t*(1040+30*fract(i*.34))+i,walk);
        }
      }
    }
    legs.count=legCount;legs.instanceMatrix.needsUpdate=true;
    for(let i=0;i<2;i++){bodies[i].count=bcounts[i];bodies[i].instanceMatrix.needsUpdate=true;}
  };
}
export function createEquipment(scene){
  const cranes=[buildCrane(scene,false),buildCrane(scene,true)];
  const fleet=[buildExcavator(scene,true),buildExcavator(scene,false),buildDump(scene),buildConcreteRig(scene),buildCrew(scene)];
  const update=(t,night=0)=>{
    lens.emissiveIntensity=.22+night*2.3;
    update.top=Math.max(...cranes.map(move=>move(t)||0));
    for(const move of fleet)move(t);
  };
  update(0);return update;
}
