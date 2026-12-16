import {apronTraffic} from './apron.js';
import {glNoise} from './math.js';
import {mist} from './atmosphere.js';
import * as THREE from 'three';

// Distant field scenery. All dimensions are metres, including the tiny apron props.
// Bake stationary parts into a few indexed meshes and keep the beacon and radar live.
export function makeAirport(land) {
  const root = new THREE.Group();
  root.name = 'Airfield · landside and apron';
  let value = 830052;
  const rand = () => ((value = Math.imul(1664525, value) + 1013904223 >>> 0) / 4294967296);
  const between = (a,b) => a + (b-a)*rand();
  const pick = array => array[Math.floor(rand()*array.length)];
  const V = THREE.Vector3, TAU = Math.PI*2;
  const charcoal = 0x353941, metal = 0x797e7d, zinc = 0xb5b8b2,
        ivory = 0xd4d0c4, navy = 0x254253, rust = 0xac4930;
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 2048;
  const c = atlas.getContext('2d');
  const rect = (x,y,w,h,color) => {c.fillStyle = color; c.fillRect(x,y,w,h);};
  const text = (label,x,y,size,color,align='left') => {
    c.font = 'bold '+size+'px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = align; c.fillStyle = color; c.fillText(label,x,y);
  };
  const fade = (x,y,w,h,start,end) => {
    const grad = c.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,start); grad.addColorStop(1,end);
    rect(x,y,w,h,grad);
  };
  // Six hangar facades, their steel siding, seals, expansion joints, sliding doors,
  // loading-bay shadows, faded paint, condensation staining, and repair patches.
  for(let n=0;n<6;n++) {
    c.save(); c.translate((n%2)*1024, Math.floor(n/2)*384);
    c.beginPath(); c.rect(0,0,1024,384); c.clip();
    const paint=['#bfc4c1','#d8d6ca','#9caaa9','#d5d1c4','#bfb8ac','#cfd0c8'][n];
    const accent=['#324a57','#844330','#436579','#47535a','#657277','#a2513d'][n];
    rect(0,0,1024,384,paint);
    for(let i=0;i<1024;i+=5) {
      rect(i,0,1.3,384,'#0002'); rect(i+1,0,1.1,384,'#fff3');
      if(i%60===0) rect(i,0,60,384,'rgba(39,33,29,'+rand()*.09+')');
    }
    rect(0,63,1024,18,accent); rect(0,83,1024,3,accent);
    rect(0,354,1024,32,'#6b706d');
    const doors = n===3?4:8;
    const w = 800 / doors;
    rect(109,95,808,292,'#31383c');
    for(let i=0;i<doors;i++) {
      if((n===2 && i>=2 && i<6) || (n===0 && i===3)) {
        fade(113+i*w,99,w,285,'#1f2327','#413f3b');
        for(let j=0;j<4;j++) rect(120+i*w+j*23,148,10,2,'#d4c099');
        continue;
      }
      const x = 113 + i*w;
      rect(x,100,w-3,279,paint); rect(x,100,w-3,279,'rgba(28,41,49,'+between(.02,.19)+')');
      for(let j=0;j<280;j+=6) rect(x,100+j,w-3,1,'#0002');
      for(let j=0;j<4;j++) {
        const y = 116+j*55;
        rect(x+1,y,w-4,2,'#0004'); rect(x+1,y+2,w-4,2,'#fff4');
      }
      for(let j=0;j<w/25;j++) {
        rect(x+3+j*25,169,21,29,'#283a42');
        rect(x+4+j*25,171,19,25,pick(['#526065','#68787f','#667273','#3c494c','#78817f']));
      }
      rect(x,343,w-3,5,accent);
      rect(x+2,100,3,280,'#0003');
    }
    for(let x of [30,943]) {
      rect(x,289,42,86,'#484c4d'); rect(x+2,291,38,83,'#798080');
      rect(x+7,299,27,25,'#394247'); rect(x+14,273,16,7,'#ededda');
      for(let k=0;k<6;k++)rect(x-11,214+k*5,59,3,'#5c6262');
    }
    for(let i=0;i<520;i++){
      const x=rand()*1024;
      fade(x,rand()<.5?0:99,rand()*9,rand()*152,'rgba(46,31,20,'+rand()*.105+')','#24252100');
    }
    for(let i=0;i<8400;i++) rect(rand()*1024,rand()*384,rand()*4,rand()*3,'#29201e0d');
    fade(0,0,1024,60,'#271d1899','#30282000');
    fade(0,95,1024,60,'#251f196e','#31291c00');
    fade(0,384,1024,-85,'#261e1f8f','#31241c00');
    text(('0'+(n+1)).slice(-2),74,64,42,'#263239','center');
    if(n===1 || n===2) text('航空整備',904,60,32,accent,'right');
    c.restore();
  }
  // Deeply recessed terminal floors with silhouettes behind the mullions.
  c.save(); c.translate(0,1152);
  for(let i=0;i<24;i++) {
    const x = i*85.33;
    const lit = rand()<.38;
    fade(x,0,86,384,lit?'#95816a':'#5c7176',lit?'#645042':'#26353b');
    rect(x,0,3,384,'#283238');
    for(let y of [0,180]) {
      rect(x,y,86,18,'#2b343a');
      if(rand()<.86)rect(x+7,y+28,between(34,70),4,lit?'#ffe5b8':'#a39b82');
      if(rand()<.5)rect(x+39,y+1,9,181,'#0003');
      if(rand()<.46)rect(x+12,y+64,27,24,lit?'#414448':'#35474d');
      for(let j=0;j<7;j++){
        let a=x+rand()*78;
        if(rand()<.5){
          rect(a,y+between(100,119),9,47,'#1a222a9c');
          rect(a-3,y+between(115,135),14,35,'#1a222ac8');
        }
      }
      fade(x,y,86,74,'#0e151b77','#13222200');
      rect(x,y+153,86,27,'#2e353b');
      rect(x,y+154,86,5,'#717473');
    }
  }
  c.restore();
  rect(0,1536,2048,512,'#233645');
  text('国内線ターミナル',512,1663,108,'#f3ebd8','center');
  text('DOMESTIC  TERMINAL',512,1758,69,'#bccacd','center');
  text('整 備 地 区',1090,1697,98,'#e2e1d4');
  text('C A R G O',25,1972,128,'#dbdeda');
  for(let i=0;i<6;i++) {
    let x=1024+i*168;
    rect(x+3,1797,162,243,'#d1ad58');
    text(String(i+1),x+85,1966,138,'#292722','center');
  }
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const batch = (material,parent=root) => ({material,parent,p:[],n:[],u:[],c:[],i:[]});
  const solid = batch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.77,metalness:.13}));
  const roofing = batch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.42}));
  const glass = batch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.18,metalness:.57,envMapIntensity:1.3}));
  const painted = batch(new THREE.MeshStandardMaterial({map:texture,vertexColors:true,roughness:.66,metalness:.12}));
  const lamps = batch(new THREE.MeshBasicMaterial({vertexColors:true}));
  const radarPivot = new THREE.Group();
  radarPivot.position.set(95,41.8,-165);
  root.add(radarPivot);
  const radarBatch = batch(solid.material,radarPivot);
  const shadows = batch(new THREE.MeshBasicMaterial({
      transparent:true,opacity:.32,color:0x292631,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1
  }));
  const tmp = new V(), orient = new THREE.Quaternion(), up = new V(0,1,0);
  const dimensions = new V(), origin = new V(), matrix = new THREE.Matrix4(), norms = new THREE.Matrix3();
  const tints = new Map();
  function tint(color) {
    if (color?.isColor) return color;
    if (!tints.has(color)) tints.set(color,new THREE.Color(color));
    return tints.get(color);
  }
  const cube = new THREE.BoxGeometry(1,1,1);
  const cylinders = new Map();
  const cylinder = (sides,ratio=1) => {
    const key = sides+'/'+ratio;
    if(!cylinders.has(key)) cylinders.set(key,new THREE.CylinderGeometry(ratio,1,1,sides));
    return cylinders.get(key);
  };
  let x0=0,z0=0,cs=1,sn=0;
  const transform = (x=0,z=0,yaw=0) => {x0=x;z0=z;cs=Math.cos(yaw);sn=Math.sin(yaw);};
  const at = (x,y,z) => new V(x0+x*cs-z*sn,y,z0+x*sn+z*cs);
  function stamp(g,x,y,z,w,h,d,color,B=solid,rotation=null) {
    const p = g.attributes.position, n = g.attributes.normal, base=B.p.length/3;
    const C=tint(color);
    if(rotation===null) orient.set(0,0,0,1);
    else if (rotation!==orient) orient.setFromEuler(rotation);
    origin.set(x,y,z);
    matrix.compose(origin,orient,dimensions.set(w,h,d));
    norms.getNormalMatrix(matrix);
    for(let i=0;i<p.count;i++) {
      tmp.fromBufferAttribute(p,i).applyMatrix4(matrix);
      B.p.push(x0+tmp.x*cs-tmp.z*sn,tmp.y,z0+tmp.x*sn+tmp.z*cs);
      let f=B.material===lamps.material?1:(tmp.y<.45?.58:tmp.y<1.5?.82:1);
      B.c.push(C.r*f,C.g*f,C.b*f);
      tmp.fromBufferAttribute(n,i).applyNormalMatrix(norms);
      B.n.push(tmp.x*cs-tmp.z*sn,tmp.y,tmp.x*sn+tmp.z*cs);
    }
    for(let i=0;i<g.index.count;i++)B.i.push(g.index.array[i]+base);
  }
  const box = (x,y,z,w,h,d,color,B,rz=0,rx=0,ry=0) => stamp(cube,x,y,z,w,h,d,color,B,rz||rx||ry?new THREE.Euler(rx,ry,rz):null);
  const post = (x,base,z,r,h,color,sides=8,top=r,B) => stamp(cylinder(sides,top/r),x,base+h/2,z,r,h,r,color,B);
  function rod(a,b,r,col,B=solid,sides=5) {
    tmp.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=tmp.length();
    orient.setFromUnitVectors(up,tmp.normalize());
    stamp(cylinder(sides),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,col,B,orient);
  }
  function face(a,b,c,d,col,B=solid,region=null) {
    const start=B.p.length/3, C=tint(col);
    const A=at(...a),D=at(...d),E=at(...b);
    const N=new V().crossVectors(E.clone().sub(A),D.clone().sub(A)).normalize();
    for(let p of [A,E,at(...c),D]){
      B.p.push(p.x,p.y,p.z); B.n.push(N.x,N.y,N.z); B.c.push(C.r,C.g,C.b);
    }
    B.i.push(start,start+1,start+2,start,start+2,start+3);
    if(region){
      const [x,y,w,h]=region, u=(x+1)/2048, v=1-(y+1)/2048, U=(x+w-1)/2048, W=1-(y+h-1)/2048;
      B.u.push(u,W,U,W,U,v,u,v);
    }
  }
  const sign = (x,y,z,w,h,region) => face([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],0xffffff,painted,region);
  const shadow = (x,z,w,d) => face([x-w*.5,.025,z+d*.5],[x+w*.5,.025,z+d*.5],[x+w*.5,.025,z-d*.5],[x-w*.5,.025,z-d*.5],0xffffff,shadows);
  const lampColor = new THREE.Color(6.8,4.1,2.13);
  const orange = new THREE.Color(3.7,1.35,.25), red = new THREE.Color(7.6,.26,.038);
  const soft = new THREE.Color(1.7,1.02,.52);
  const blaze=[],beacons=[];
  const glow = (x,y,z,blink=false) => (blink?beacons:blaze).push(...at(x,y,z).toArray());
  function beacon(x,y,z) {
    box(x,y,z,.25,.37,.25,red,lamps);
    glow(x,y,z,true);
  }
  function rooftop(x,h,z,w=3) {
    box(x,h+.14,z,w+.3,.28,2.7,charcoal);
    box(x,h+.83,z,w,1.24,2.4,pick([metal,zinc,ivory]));
    box(x,h+.82,z+1.23,w*.72,.63,.06,charcoal);
    for (let i=0;i<3;i++)box(x,h+.6+i*.2,z+1.28,w*.74,.055,.07,metal);
  }
  function hangar(x,z,w,h,d,n) {
    land.structure(x,z,w,d,h);
    const shell=pick([0xacaeac,0xa0a6a5,0x9b9d99,0xc2beb2,0xb9b6ab]);
    const trim=[navy,rust,navy,charcoal,metal,rust][n];
    transform(x,z);
    shadow(0,0,w+1.5,d+2.45);
    box(0,h/2,0,w,h,d,shell);
    sign(0,h/2,d/2+.095,w-.28,h,[(n%2)*1024,Math.floor(n/2)*384,1024,384]);
    const eave=h*(n%2?.084:.15);
    for(let s of [-1,1]) {
      const side=s*(w/2+.05);
      box(side,h*.775,0,.13,h*.048,d+.2,trim);
      for(let i=0;i<=d;i+=5) box(side,h*.49,-d/2+i,.25,h*.98,.29,0x878a86);
      box(side,h*.04,0,.13,h*.08,d+.13,metal);
      const slope=-s*Math.atan(2*eave/w);
      box(s*w/4,h+eave/2,0,w/2+1,.4,d+2.3,0x858989,roofing,slope);
      // A row of slightly translucent rooflights set into raised frames.
      for(let k=-2;k<=2;k++){
        const x=s*w*.27,y=h+eave*.46,z=k*d*.17;
        const l=w*.232;
        box(x,y+.25,z,l+.29,.176,2.304,0x41484c,solid,slope);
        box(x,y+.356,z,l,.097,2.055,n%2?0x9ba6a2:0x768989,glass,slope);
        for(let m=-1;m<=1;m++){
          const dx=l*m*.306;
          box(x+dx,y+.433+dx*Math.tan(slope),z,.098,.091,2.109,0x545d5d,solid,slope);
        }
      }
      // Side service entrance, loading canopy and vent screens.
      for(let k of [-.37,.13]){
        box(side,h*.149,k*d,.237,.298*h,5.1,0x4e5656);
        box(side+s*.054,h*.142,k*d,.284,.281*h,4.69,0x797d77);
        box(side+s*.933,h*.318,k*d,2.5,.26,6.08,trim);
        box(side+.31*s,h*.276,k*d,.51,.113,2.92,soft,lamps);
        box(side,h*.611,(k+.086)*d,.312,2.21,5.28,0x4b5358);
        for(let r=0;r<5;r++)box(side+.19*s,h*.611-.82+.402*r,(k+.086)*d,.133,.073,5.22,zinc);
      }
      box(s*w/4,h+eave/2,d*.5+.74,w/2+.78,.68,.65,trim,solid,-s*Math.atan(2*eave/w));
      const g1=[-w/2,h,d*.5+.018], g2=[w/2,h,d*.5+.018], top=[0,h+eave,d*.5+.018];
      if(s===1)face(g1,g2,top,top,shell);
      box(side,.5*h,d*.5+.2,.32,h,.31,metal);
      const sideX=s*(w*.5-4.15);
      box(sideX,h*.29,d*.5+1.6,.5,h*.58,.39,zinc);
      box(sideX,h*.585,d*.5+1.6,6,.24,3.7,trim);
      box(sideX,h*.52,d*.5+1.4,1.58,.16,.64,soft,lamps);
    }
    box(0,h+eave+.251,0,.79,.218,d+2.38,zinc);
    for(let k=-2;k<=2;k++)box(0,h+eave+.578,k*.158*d,1.35,.831,4.07,0x697478);
    face([-w/2,h,-d*.5-.018],[0,h+eave,-d*.5-.018],[w/2,h,-d*.5-.018],[w/2,h,-d*.5-.018],shell);
    for(let j=-2;j<=2;j++) {
      const a=j*w*.175;
      box(a,h*.752,d*.5+.87,.16,.16,1.64,charcoal);
      box(a,h*.75,d*.5+1.66,1.26,.31,.68,charcoal);
      box(a,h*.69,d*.5+1.89,1.19,.19,.48,lampColor,lamps);
      glow(a,h*.69,d*.5+2.25);
    }
    for(let k=0;k<Math.floor(w/11);k++){
      const a=between(-w*.41,w*.41);
      post(a,h+eave*(1-2*Math.abs(a)/w),between(-d*.45,d*.38),.62,between(.7,1.4),zinc,7,.53);
    }
    if(n%2===0) beacon(w/2,h+.56,d*.48);
  }
  for(let h of [
    [-823,-198,99,20,69,2],[-699,-222,94,17,65,4],[-604,-242,83,16,62,3],
    [-488,-185,61,12,48,5],[-416,-190,68,13,50,1],[-313,-225,81,17,58,2],
    [-223,-252,67,14,59,0],[176,-238,86,18,65,4],[268,-210,83,17,62,1],
    [360,-211,80,16,66,2],[505,-247,110,21,80,0],[613,-229,81,15,60,3],
    [723,-180,72,14,51,5],[811,-189,83,15,52,1]
  ]) hangar(...h);
  transform();

  // The concourse uses repeating structural bays with a gently scalloped,
  // cantilevered metal roof. Bridges, loading doors and tugs sit in front.
  transform(-51,-230);
  land.structure(-51,-230,234,51,15.65);
  box(0,7.54,0,234,15,51,0x7d888d);
  box(0,2.6,25.15,234,5.2,2,0x777878);
  box(0,5.23,27,235,.78,5,charcoal);
  box(0,5.31,29.64,235,.49,.32,zinc);
  shadow(0,0,237,57);
  for(let j=0;j<3;j++)sign(-78+78*j,10.3,25.59,78,9.9,[0,1152,2048,384]);
  for(let j=0;j<72;j++) {
    const a=-117+j*3.25;
    box(a,10.42,25.78,.145,9.98,.29,metal);
    if(j%3===0) box(a,7.42,26.73,.42,14.84,.43,zinc);
    if(j%4===0){
      box(a+3.25,2.2,26.2,5.5,4.36,.17,charcoal);
      box(a+3.25,2.4,26.29,5.28,3.85,.11,metal);
      box(a+3.25,2.68,26.39,4.85,.66,.1,navy,glass);
    }
    if(rand()<.78)box(a+1.62,13.87,25.68,between(1.9,2.92),.117,.06,soft,lamps);
    if(rand()<.65)box(a+1.62,9.29,25.68,between(1.72,2.86),.112,.06,soft,lamps);
    if(j%4===2) {
      box(a+1.62,4.81,28.25,2.25,.23,.28,lampColor,lamps);
      glow(a+1.62,4.64,29.7);
    }
  }
  for(let j=0;j<6;j++) {
    const a=-97.5+39*j;
    for(let k=0;k<6;k++) {
      const h=15.48 + Math.sin((k+.5)*Math.PI/6)*2.57;
      const r=Math.cos((k+.5)*Math.PI/6)*.204;
      const b=a+(k-2.5)*6.5;
      box(b,h,1,6.69,.71,64,0xb1b8b4,roofing,r);
      if(k===1||k===4){
        box(b,h+.385,1,2.68,.16,50.27,0x535f66,solid,r);
        box(b,h+.481,1,2.34,.061,49.99,0x8e9da6,glass,r);
        for(let m=-24;m<=24;m+=3.1)box(b,h+.535,1+m,2.47,.083,.099,0x677378,solid,r);
      }
      box(b,h,33.25,6.69,.87,.78,ivory,solid,r);
      box(b,h-.73,32.74,6.69,.22,.61,charcoal,solid,r);
      rod([b-3.25,14.9,26.32],[b+3.25,h-.4,32.8],.118,zinc);
    }
    for(let s of [-1,1]) {
      const b=a+s*12.3;
      rod([b,.1,29.1],[b,9.38,29.1],.291,ivory);
      for(let d of [-1,1])rod([b,9.21,29.1],[b+d*5.28,15.55,32.54],.177,zinc);
    }
    if(j!==3)rooftop(a,17.88,-11,between(5,11));
    if(j===3) {
      box(a,18.73,34.02,22.2,5.14,.9,navy);
      sign(a,18.73,34.52,22,5,[0,1536,1024,256]);
      for(let s of [-1,1])rod([a+8*s,20.82,33.71],[a+8*s,17.28,29.51],.11,metal);
    }
    box(a+5.85,7.08,32,3.98,3.8,13.42,0x989d9b);
    box(a+5.85,7.28,32,4.09,1.38,13.29,navy,glass);
    const docked = j===1 || j===3;
    const end = docked?4.12:5.98, tilt=Math.atan((6.8-end)/15.7), mid=(6.8+end)/2;
    box(a,mid,39.56,16,3.17,3.71,ivory,solid,tilt);
    box(a,mid+.46,41.48,15.8,1.11,.11,navy,glass,tilt);
    box(a,mid-1.27,41.48,15.8,.12,.11,navy,solid,tilt);
    for(let k=-7;k<=7;k+=2)box(a+k,mid+.46+k*Math.tan(tilt),41.59,.14,1.18,.14,zinc);
    box(a-7.85,end,39.56,3.42,3.85,4.42,charcoal);
    box(a-7.85,(end-1.83)*.5,39.56,1.55,end-1.83,1.48,metal);
    box(a-7.85,end,41.88,2.27,2.62,.19,navy);
    sign(a-7.85,end,42.03,2.09,2.43,[1024+j*168,1798,168,242]);
    if(docked) box(a-10.77,3.94,40.35,3.13,3,2.86,charcoal);
    box(a+5.3,2.61,39.56,.48,5.2,.52,metal);
    shadow(a,39.59,18,5);
  }
  transform();

  // Air traffic control: board-marked concrete core under two flared octagons,
  // canted glass, a maintenance catwalk and a rotating antenna.
  transform(95,-165);
  land.structure(95,-165,8,8,37.75);
  const ring = (r,y,clr=charcoal,sides=12,thickness=.061) => {
    for(let i=0;i<sides;i++) {
      const a=TAU*i/sides,b=TAU*(i+1)/sides;
      rod([r*Math.sin(a),y,r*Math.cos(a)],[r*Math.sin(b),y,r*Math.cos(b)],thickness,clr);
    }
  };
  shadow(0,0,13.3,13.1);
  post(0,0,0,6.1,3.75,metal,12,5.26);
  post(0,3.7,0,4.92,23.67,ivory,12,3.84);
  for(let j=0;j<12;j++) {
    const a=j*TAU/12;
    rod([Math.sin(a)*4.99,3.7,Math.cos(a)*4.99],[Math.sin(a)*3.9,27.25,Math.cos(a)*3.9],.107,0x9d9a8d);
  }
  for(let j=0;j<7;j++) {
    const y=5.3+j*3.08;
    const r=4.88-j*.138;
    post(0,y,0,r,.09,0x908f87,12,r);
    for(let s of [-1,1]) {
      box(s*.38,y+1.43,r-.15,.49,1.97,.25,navy,glass);
      box(s*(r-.09),y+1.46,-.07,.23,1.88,1.2,navy,glass);
    }
  }
  for(let [base,h,r,R,col] of [
    [26.56,1.93,4.06,6.67,zinc],[28.49,.52,6.71,6.71,charcoal],[29.01,1.42,6.13,6.23,navy],
    [30.43,2.05,6.82,7.45,ivory],[32.48,.42,7.51,7.51,metal],[32.9,.42,6.32,6.32,charcoal],
    [33.32,4.18,6.17,7.24,0x456270],[37.5,.24,7.5,7.69,charcoal],[37.74,.89,7.72,7.53,ivory],
    [38.63,.32,7.55,7.46,metal],[38.95,.71,5.51,5.36,zinc],[39.66,.27,3.82,3.82,charcoal],
    [39.93,.77,1.39,1.1,metal],[40.7,1.31,.4,.4,charcoal]
  ])post(0,base,0,r,h,col,12,R,(col===navy||col===0x456270)?glass:solid);
  for(let j=0;j<12;j++){
    const a=j*TAU/12, b=(j+1)*TAU/12;
    const p=(r,h,t=a)=>[Math.sin(t)*r,h,Math.cos(t)*r];
    rod(p(6.17,33.31),p(7.32,37.55),.124,charcoal);
    rod(p(6.31,28.8),p(6.35,30.57),.093,metal);
    rod(p(7.45,32.83),p(7.45,33.98),.046,charcoal);
    rod(p(7.45,38.88),p(7.45,39.88),.052,metal);
    if(rand()<.63)rod(p(6.31,33.71),p(6.31,33.71,b),.052,soft,lamps);
    if(j%3===0) {
      const r=6.82;
      const h=between(3,7.4);
      post(r*Math.sin(a),38.7,r*Math.cos(a),.081,h,metal,6,.039);
      beacon(...p(r,39.28,a));
    }
  }
  ring(7.45,33.95); ring(7.45,33.53,charcoal,12,.039); ring(7.45,39.88,metal);
  post(-3.18,39.12,1.8,.12,8.38,metal,6,.035);
  beacon(-3.18,47.53,1.8);
  transform();
  for(let s of [-1,1]) {
    box(s*1.66,0,.01,3.44,1.29,.37,ivory,radarBatch);
    box(s*1.66,.1,.25,3.45,.73,.17,rust,radarBatch);
    rod([0,-.77,0],[s*2.9,-.35,0],.094,metal,radarBatch);
  }
  box(0,.02,0,.81,1.67,1.1,metal,radarBatch);

  function annexe(x,z,w,h,d,kind=0) {
    land.structure(x,z,w,d,h);
    const tint=pick([0xabada8,0xd3cfc2,0xa3a19d,0x908f87]);
    transform(x,z);
    box(0,h*.5,0,w,h,d,tint);
    shadow(0,0,w+1,d+2);
    box(0,h,0,w+1.2,.46,d+1.2,0x929890,roofing);
    for(let s of [-1,1]){
      box(0,h+.328,s*d*.5,w+.695,.5,.225,0xa0a8a7);
      box(s*w*.5,h+.329,0,.224,.5,d,0xa8aaa5);
      for(let i=3.04;i<h-.72;i+=3.67){
        box(s*(w*.5+.06),i,0,.27,1.76,d-2.1,navy,glass);
        for(let j=1.05-d*.5;j<d*.5-.75;j+=2.76)box(s*(w*.5+.19),i,j,.29,1.933,.14,metal);
      }
      box(s*(w*.5+.074),1.16,2.15,.193,2.34,1.815,0x444b51);
    }
    for(let i=3.04;i<h-.72;i+=3.67){
      box(0,i,d*.5+.06,w-2.1,1.76,.19,navy,glass);
      box(0,i-.88,d*.5+.22,w-1.79,.21,.55,zinc);
      for(let j=-w*.5+1.65;j<w*.5-1.3;j+=3.12) {
        box(j,i,d*.5+.23,.147,1.87,.28,metal);
        if(rand()<.27)box(j+1.35,i+.35,d*.5+.18,2.17,.24,.026,soft,lamps);
      }
    }
    for(let i=0;i<w/29;i++)rooftop(between(-w*.35,w*.35),h+.27,between(-d/3,d/3),between(2.8,6.7));
    if(kind){
      box(0,h+2,d*.5-1,17,4.11,.54,navy);
      sign(0,h+2,d*.5-.65,16.9,4,kind===1?[1024,1536,716,256]:[0,1792,772,256]);
    }
    transform();
  }
  for(let a of [
    [-544,-180,38,7,18],[-360,-191,31,11,18,1],[-198,-181,52,7,20],
    [93,-187,41,10,18],[142,-173,43,6,20],[421,-178,21,8,21],[475,-167,64,10,21,2],
    [665,-210,28,9,18],[87,-284,94,17,35],[-222,-309,95,15,38],[-117,-304,88,21,41]
  ])annexe(...a);

  // Open truss masts. The narrow red/white segments alternate across the joints.
  for(let [x,z,h] of [[-755,-166,34],[-354,-156,32],[-243,-161,18],[121,-162,24],[398,-133,28],[652,-168,39]]) {
    transform(x,z);
    const p=(i,j)=>[Math.sin(TAU*i/3)*(1.46-j*.103),h*j/8,Math.cos(TAU*i/3)*(1.46-j*.103)];
    for(let j=0;j<8;j++) {
      const col=j%2?0xb3412a:0xe5dfcf;
      for(let i=0;i<3;i++) {
        rod(p(i,j),p(i,j+1),.118,col);
        rod(p(i,j),p(i+1,j+1),.068,col);
        rod(p(i,j+1),p(i+1,j+1),.082,col);
      }
    }
    box(0,h,0,2.61,.29,2.02,charcoal);
    post(0,h,0,.082,3.5,metal,6,.062);
    box(0,h+1.11,.54,1.5,1.74,.41,ivory);
    beacon(0,h+3.64,0);
    transform();
  }
  for(let [x,z] of [[-841,-133],[-640,-132],[-510,-119],[-384,-131],[-284,-150],[-159,-151],[-73,-145],[48,-145],[168,-136],[300,-133],[457,-130],[565,-161],[704,-126],[840,-137]]) {
    const h=between(17.5,23);land.column(x,z,h,.32);
    post(x,0,z,.36,h,metal,8,.152);
    post(x,0,z,.51,1.43,zinc);
    box(x,h+.25,z,4.51,.35,.47,charcoal);
    for(let i=-1;i<=1;i++) {
      const u=x+i*1.44;
      box(u,h+.77,z,1.28,.95,.57,charcoal,solid,0,.48);
      box(u,h+.65,z+.29,1.14,.68,.17,lampColor,lamps,0,.48);
      glow(u,h+.51,z+.62);
    }
    rod([x-2,h+.25,z],[x,h-1.48,z],.059,metal);
    rod([x+2,h+.25,z],[x,h-1.48,z],.059,metal);
  }

  function utility(x,z,yaw,kind) {
    land.structure(x,z,4.52,2.32,1.67);
    transform(x,z,yaw);
    const paint=kind===1?0xde9c35:kind===2?0xb2482d:ivory;
    const l=kind===3?4.45:7.9;
    const half=l*.5;
    shadow(0,0,l+.3,2.48);
    box(0,.63,0,l,.53,2.24,charcoal);
    box(half-1,1.28,0,1.99,1.05,2.36,paint);
    box(half-1,2.1,0,1.78,.89,2.23,navy,glass);
    box(half-1,2.62,0,1.94,.16,2.39,paint);
    box(half-1,2.78,0,.91,.15,.62,orange,lamps);
    box(half+.06,1.13,0,.14,.55,1.32,charcoal);
    box(-1.1,1.14,0,l-2.16,.57,2.35,paint);
    if(kind===1){
      stamp(cylinder(12),-1.1,1.91,0,1.12,5.21,1.12,0xb9bfbb,solid,new THREE.Euler(0,0,Math.PI/2));
      box(-1.1,3.04,0,5.12,.14,1.18,metal);
    } else if(kind!==3) {
      box(-1.05,2.08,0,l-2.24,2.33,2.35,paint);
      box(-1.05,1.53,0,l-2.21,.29,2.4,kind===2?ivory:navy);
      if(kind===2)box(-1.06,3.42,0,l-2.51,.35,1.47,zinc);
    }
    for(let s of [-1,1]) {
      box(half+.064,.95,s*.87,.16,.24,.36,lampColor,lamps);
      box(half-1.75,2.05,s*1.11,.18,1,.16,paint);
      for(let a of [half-1.12,-half+1.19]) {
        box(a,.59,s*1.035,1.11,.96,.41,charcoal);
        rod([a,.52,s*1.06],[a,.52,s*1.31],.486,0x242326,solid,9);
        rod([a,.52,s*1.31],[a,.52,s*1.365],.24,metal);
      }
    }
    transform();
  }
  for(let v of [
    [-786,-135,.39,3],[-507,-142,-.18,1],[-422,-133,1.81,0],[-376,-116,-.16,0],
    [-331,-152,2.73,3],[-220,-136,-.34,2],[-195,-125,-.43,2],[-141,-161,.58,0],
    [-95,-158,-2.44,1],[-81,-126,-.15,3],[-72,-170,-.9,0],[-37,-143,-2.94,3],
    [-19,-177,.31,0],[13,-151,2.94,1],[41,-170,1.3,0],[72,-123,-.32,2],[82,-139,.02,2],
    [141,-148,.14,1],[197,-124,1.2,3],[225,-138,-.4,3],[279,-139,-.77,0],
    [358,-139,.95,1],[477,-126,1.17,2],[647,-137,2.55,0],[821,-133,.27,0]
  ])utility(...v);
  for(let x of [-284,-243,-134,-88,-4,22,182,351,548]) {
    const z=between(-154,-132);
    for(let i=-1;i<=1;i++){
      const a=x+i*3.48;
      shadow(a,z,3.11,2.07);
      box(a,.49,z,3.28,.31,1.87,metal);
      box(a,1.38,z,2.89,1.49,1.76,pick([zinc,0xdad2b9,0x9e9a92,navy]));
      for(let s of [-1,1])box(a+s*.91,.25,z,.46,.46,1.87,charcoal);
    }
  }
  function commuter(x,z,yaw,color) {
    transform(x,z,yaw);
    // Regional jet at a gate, nose towards the boarding bridge.
    shadow(0,0,28,3.88);
    const sections=[
      [-16.3,4.24,.15],[-15,4.07,.49],[-11.75,3.61,1.02],[-8.22,3.22,1.53],
      [-6.17,3.18,1.59],[9.87,3.18,1.59],[12.12,3.14,1.51],[13.49,2.97,1.17],
      [14.84,2.75,.77],[15.62,2.74,.27],[15.78,2.69,.019]
    ];
    const ringPoint=(s,i)=>[s[0],s[1]+s[2]*Math.cos(TAU*i/16),s[2]*Math.sin(TAU*i/16)];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      for(let j=0;j<16;j++){
        const paint=(j>=6&&j<=9)?0x879098:(i<3?color:0xe3e3dd);
        face(ringPoint(a,j),ringPoint(a,j+1),ringPoint(b,j+1),ringPoint(b,j),paint);
      }
    }
    for(let s of [-1,1]){
      box(1.37,3.54,s*1.545,17.28,.33,.091,navy,glass);
      for(let j=0;j<30;j++)box(-6.83+.56*j,3.54,s*1.61,.22,.35,.064,ivory);
      box(12.58,3.66,s*1.29,1.46,.53,.16,navy,glass,0,.17*s,.32*s);
      box(1.45,2.83,s*1.577,18.21,.22,.085,color);
      // Swept wings and narrow fences.
      const a=[3.1,2.53,s*1.23], b=[-2.48,3.61,s*14.78], d=[-3.16,2.25,s*1.24], e=[-4.09,3.5,s*14.78];
      face(a,b,e,d,ivory);face(d,e,b,a,zinc);
      rod(a,b,.119,metal);
      rod(d,e,.102,metal);
      box(-3.34,4.13,15*s,1.43,1.52,.1,color,solid,-.24,.39*s);
      rod([-1.2,1.54,s*4.74],[2.68,1.54,s*4.74],.91,color,solid,12);
      rod([-1.28,1.54,s*4.74],[-1.67,1.54,s*4.74],.78,metal,solid,12);
      rod([-1.68,1.54,s*4.74],[-1.78,1.54,s*4.74],.62,0x22232a,solid,12);
      rod([-1.77,1.54,s*4.74],[-2.01,1.54,s*4.74],.29,0x62666a,solid,10);
      rod([2.68,1.54,s*4.74],[3.05,1.54,s*4.74],.936,zinc,solid,12);
      rod([3.05,1.54,s*4.74],[3.11,1.54,s*4.74],.76,charcoal,solid,12);
      box(.86,2.45,s*4.74,2,.76,.41,metal);
      box(-1.23,.96,s*2.36,.42,1.89,.37,zinc);
      rod([-1.23,.46,s*2.02],[-1.23,.46,s*2.71],.46,charcoal,solid,9);
      const u=[-10.65,4.19,.45*s],v=[-14.46,4.92,6.45*s],w=[-15.68,4.8,6.45*s],q=[-14.51,4.12,.32*s];
      face(u,v,w,q,ivory);face(q,w,v,u,zinc);
      rod(u,v,.089,zinc);
      face([-10.1,4.45,s*.22],[-13.96,10.56,s*.081],[-15.97,10.56,s*.081],[-14.68,4.16,s*.19],color);
      face([-14.68,4.16,s*.19],[-15.97,10.56,s*.081],[-13.96,10.56,s*.081],[-10.1,4.45,s*.22],color);
      rod([-13.06,6.24,s*.27],[-14.89,9.61,s*.153],.17,ivory);
    }
    rod([-10.1,4.45,0],[-13.96,10.56,0],.14,color);
    post(10.18,.12,0,.117,1.76,metal);
    rod([10.18,.34,-.243],[10.18,.34,.243],.34,charcoal,solid,9);
    transform();
  }
  commuter(-125.4,-179,-1.35,0x984534);
  commuter(-42.2,-179,-1.88,0x255578);
  for(const [x,yaw] of [[-162,0],[-125.4,.2208],[-84,0],[-42.2,-.3092],[-6,0],[33,0]]) {
    transform(x,-179,yaw);
    box(0,.023,27,.27,.019,76,0xd0a159);
    for(let i=0;i<4;i++)box(0,.025,-10.18+2.35*i,3,.019,.23,0xd0a159);
    for(let s of [-1,1])box(s*17,.019,2,.22,.017,35,0x9f5b44);
    transform();
  }
  for(let x=-431;x<=430;x+=12) {
    box(x,.019,-114,5.9,.017,.21,ivory);
  }

  const activity=apronTraffic(root,{box,rod,batch,solid,lamps,shadows,face});
  // Filter small seams by the projected pixel footprint. The broad patches,
  // run-off streaks and individual roof panels remain visible at a distance.
  function weather(B,detail){
    B.material.onBeforeCompile=shader=>{shader.fragmentShader=glNoise+shader.fragmentShader};
    mist(B.material,'',detail);
  }
  weather(roofing,`
     vec2 p=sceneryPos.xz;
     vec2 df=max(fwidth(p),vec2(.001));
     float pitch=abs(fract(.317*p.y)-.5);
     float lip=1.-smoothstep(.005,.012+.402*df.y,pitch);
     float shine=1.-smoothstep(.003,.013+.402*df.y,abs(fract(.317*p.y+.034)-.5));
     float ripple=sin(p.y*22.5)*(1.-smoothstep(.043,.205,df.y));
     float runoff=noise(p*vec2(.038,2.32));
     float panel=hash21(floor(p*vec2(.048,.317)));
     gl_FragColor.rgb*=.599+.217*panel+.209*runoff+.193*fbm(p*.22)+.18*ripple+
                (.419*shine-.438*lip)*(1.-smoothstep(.031,.943,df.y));
     gl_FragColor.rgb+=vec3(.06,.026,.004)*smoothstep(.55,.9,noise(p*.423)*runoff);
  `);
  weather(solid,`
     vec3 p=sceneryPos;
     float vertical=1.-abs(dot(inverseTransformDirection(normal,viewMatrix),vec3(0.,1.,0.)));
     vec2 q=vec2(p.x+p.z,p.y);
     float area=smoothstep(.72,3.2,p.y);
     float run=noise(q*vec2(1.91,.104));
     float hue=fbm(q*vec2(.28,.142));
     float grain=noise(q*vec2(7.24,3.97));
     float grime=.658+.26*run+.143*hue+.19*grain;
     float joint=abs(fract(q.x*.333)-.5);
     float filterW=fwidth(q.x)*.25;
     grime-=.237*(1.-smoothstep(.001,.013+filterW,joint))*(1.-smoothstep(.012,.3,filterW));
     gl_FragColor.rgb*=mix(1.,grime,area*vertical);
     gl_FragColor.rgb*=.76+.24*smoothstep(.03,1.57,p.y);
  `);
  for(const B of [glass,painted,lamps])mist(B.material);
  for(const B of [solid,glass,painted,roofing,shadows,lamps,radarBatch,...activity.sets]) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));
    if(B.material!==shadows.material)g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3));
    if(B.material.isMeshStandardMaterial)g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));
    if(B.u.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));
    g.setIndex(B.i);
    g.computeBoundingSphere();
    B.parent.add(new THREE.Mesh(g,B.material));
    B.p=B.c=B.n=B.i=B.u=null;
  }
  const lens = document.createElement('canvas');
  lens.width=lens.height=96;
  const g=lens.getContext('2d'), halo=g.createRadialGradient(48,48,0,48,48,48);
  for(let [r,a] of [[0,1],[.038,.86],[.115,.37],[.22,.16],[.45,.052],[.69,.018],[1,0]])
    halo.addColorStop(r,'rgba(255,255,255,'+a+')');
  g.fillStyle=halo;g.fillRect(0,0,96,96);
  const sprite=new THREE.CanvasTexture(lens);
  activity.install(sprite);
  function makeHalos(array,size,color,opacity) {
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(array,3));
    const mat=new THREE.PointsMaterial({color,size,map:sprite,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity});
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * projectionMatrix[1][1];');
    };
    const obj=new THREE.Points(geom,mat);
    obj.renderOrder=2;
    root.add(obj);
    return mat;
  }
  makeHalos(blaze,7.4,0xffbe7e,.71);
  const flash=makeHalos(beacons,7,0xff2714,.78);
  const update = (t,sim=t)=>{
    activity.update(sim);
    radarPivot.rotation.y=.93*t;
    flash.opacity=.13+.86*Math.pow(.5+.5*Math.cos(t*4.32),12);
  };
  return {root,update};
}
