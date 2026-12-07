import * as THREE from 'three';
import { material, canvasTexture, seeded, batchStatic } from './kit.js';

const GATES = [-80, -17, 46];
const up = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry(1, 1, 1);
const pipe = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const ball = new THREE.SphereGeometry(0.5, 9, 6);

function shellPoint(x, v) {
  const sector = (x + 125) / 70;
  const arch = 0.5 - 0.5 * Math.cos(2 * Math.PI * sector);
  const z = 32 + v * (37 + 9 * arch);
  const y = 11.1 + 4.9 * arch + 3.4 * Math.sin(Math.PI * v) + 1.3 * v * v;
  return new THREE.Vector3(x, y, z);
}

function roofSurface(x0, x1, v0, v1, offset = 0) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 2.25));
  const nz = Math.max(2, Math.ceil((v1 - v0) * 20));
  const vertices = [], indices = [], uvs = [];
  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const p = shellPoint(x0 + (x1 - x0) * ix / nx, v0 + (v1 - v0) * iz / nz);
      vertices.push(p.x, p.y + offset, p.z);
      uvs.push(p.x/5.5,p.z/5.5);
      if (ix < nx && iz < nz) {
        const a = iz * (nx + 1) + ix;
        indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function signMaterial(text, type = 'wayfinding') {
  const w = type === 'name' ? 2048 : 640;
  const h = type === 'name' ? 128 : 144;
  const tex = canvasTexture(w, h, (c) => {
    c.fillStyle = type === 'name' ? '#253334' : '#17292c';
    c.fillRect(0, 0, w, h);
    if (type === 'name') {
      c.fillStyle = '#d8b36e';
      for (let i = 0; i < 3; i++) {
        const dx = i * 17;
        c.beginPath(); c.moveTo(44 + dx, 94); c.lineTo(82 + dx, 28);
        c.lineTo(89 + dx, 40); c.lineTo(60 + dx, 94); c.fill();
      }
      c.font = '500 76px Helvetica Neue, Arial, sans-serif';
      c.fillStyle = '#f1e8d4';
      c.textBaseline = 'middle'; c.textAlign = 'center';
      c.fillText(text, w / 2 + 60, h * 0.54, w - 240);
    } else {
      c.fillStyle = '#e8bb64'; c.fillRect(0, 0, 9, h);
      c.font = '600 64px Helvetica Neue, Arial, sans-serif';
      c.fillStyle = '#f5e8c8'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h * 0.55, w - 52);
    }
  });
  return new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.65,
    roughness: 0.48, metalness: 0.12,
  });
}

function concourseFloor(z0,z1,upper) {
  const w=2048,h=upper?320:512,px=x=>(x+122)*w/204,pz=z=>(z-z0)*h/(z1-z0);
  const rand=seeded(upper?195:431);
  const finish=canvasTexture(w,h,c=>{
    c.fillStyle='#bdb7a9';c.fillRect(0,0,w,h);
    for(let i=0;i<65536;i++) {
      c.fillStyle=rand()<.52?'rgba(62,63,60,.10)':'rgba(253,249,230,.15)';
      c.fillRect(rand()*w,rand()*h,.4+rand()*1.35,.4+rand()*.65);
    }
    c.strokeStyle='rgba(83,84,79,.36)';c.lineWidth=.70;c.beginPath();
    for(let x=-122;x<=82;x+=2.55){c.moveTo(px(x),0);c.lineTo(px(x),h);}
    for(let z=z0;z<=z1;z+=2.55){c.moveTo(0,pz(z));c.lineTo(w,pz(z));}
    c.stroke();
  });
  // The light map records broad illumination beneath the linear fixtures and
  // polished-floor reflections cast by storefronts on the adjoining concourse.
  const illumination=canvasTexture(w,h,c=>{
    c.fillStyle='#211d18';c.fillRect(0,0,w,h);
    const pool=(x,z,rx,rz,color)=>{
      c.save();c.translate(px(x),pz(z));c.scale(rx*w/204,rz*h/(z1-z0));
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(.28,color);g.addColorStop(1,'rgba(255,163,65,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    c.globalCompositeOperation='lighter';
    for(const gx of GATES) {
      if(upper) {
        for(const dx of [-22,-5,13]) {
          pool(gx+dx,48.2,12,12,'rgba(206,142,71,.69)');
          pool(gx+dx+4,57.6,10,8,'rgba(236,164,83,.59)');
        }
        pool(gx+13,37.4,7,8,'rgba(255,197,107,.76)');
      } else {
        for(const dx of [-23,-7,12,25]) {
          pool(gx+dx,67.8,11,13.5,'rgba(224,154,80,.72)');
          pool(gx+dx,60.7,6,9.5,'rgba(255,187,93,.65)');
        }
        pool(gx-15,77.4,10,7,'rgba(218,152,77,.62)');
        pool(gx+19.1,79.7,9,7,'rgba(224,159,85,.63)');
      }
    }
  });
  return material(0xf7f4e9,.35,.14,{
    map:finish,emissive:0xffffff,emissiveMap:illumination,emissiveIntensity:.3,
  });
}

function storefront(type) {
  const rand=seeded(318+type*204);
  const tex=canvasTexture(768,144,(c,w,h)=>{
    const tone=[['#b38359','#ead5ad','#3c392f'],['#74756c','#d2c5a9','#394344'],['#96745e','#d3b092','#3c4a4a']][type];
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,tone[0]);bg.addColorStop(.44,tone[1]);bg.addColorStop(1,tone[0]);
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.fillStyle=tone[2];c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w-46,18);c.lineTo(48,18);c.fill();
    c.fillStyle='#846754';c.beginPath();c.moveTo(0,h);c.lineTo(52,112);c.lineTo(w-52,112);c.lineTo(w,h);c.fill();
    for(let j=0;j<4;j++){
      const x=67+j*168;
      c.fillStyle=tone[2];c.fillRect(x,29,134,77);
      const g=c.createLinearGradient(0,30,0,108);g.addColorStop(0,'#f0cd86');g.addColorStop(1,'#997654');
      c.fillStyle=g;c.fillRect(x+5,33,124,69);
      for(let shelf=0;shelf<3;shelf++) {
        const y=55+shelf*20;
        c.fillStyle='#4c4236';c.fillRect(x+4,y,127,2);
        c.fillStyle='#f9ca7c';c.fillRect(x+6,y+2,123,1);
        for(let m=0;m<10;m++) {
          const hh=5+rand()*9;
          c.fillStyle=['#7b503c','#4a6264','#bc926d','#d3b995','#806c62'][Math.floor(rand()*5)];
          c.fillRect(x+9+m*11+rand()*2,y-hh,3+rand()*6,hh);
        }
      }
      // Pendant shades above the shop display islands.
      c.fillStyle='#51443b';c.fillRect(x+64,0,1.5,18);
      c.beginPath();c.moveTo(x+64,14);c.lineTo(x+80,28);c.lineTo(x+49,28);c.fill();
      c.fillStyle='#ffe3a9';c.fillRect(x+49,27,31,2);
    }
    c.fillStyle='#6f6656';c.fillRect(29,100,92,22);c.fillRect(550,100,135,25);
    c.fillStyle='#dbceac';c.fillRect(26,98,97,4);c.fillRect(547,98,140,4);
    for(let x=33;x<117;x+=6){c.fillStyle='#8e7c61';c.fillRect(x,104,2,16);}
    for(let x=555;x<682;x+=7){c.fillStyle='#958064';c.fillRect(x,104,2,18);}
  });
  return material(0xf4e3c5,.34,.16,{map:tex,emissiveMap:tex,emissive:0xffdfb0,emissiveIntensity:.66});
}

export function buildTerminal({ scene }) {
  const building = new THREE.Group();
  building.name = 'Meridian International | passenger terminal';
  scene.add(building);
  const fixed = new THREE.Group();
  building.add(fixed);
  const rng = seeded(7401);
  const metal = material(0x556265, 0.36, 0.66);
  const pearl = material(0xd9d8c8, 0.37, 0.52, {side:THREE.DoubleSide});
  const brushed = canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#f9f9f7';c.fillRect(0,0,w,h);
    for(let i=0;i<1800;i++) {
      const gray=120+Math.floor(rng()*90);
      c.fillStyle='rgba('+gray+','+gray+','+gray+','+(.04+rng()*.08)+')';
      c.fillRect(rng()*w,rng()*h,.4+rng()*.7,rng()*96);
    }
    c.fillStyle='rgba(135,140,136,.18)';c.fillRect(0,0,w,1.4);
  });
  brushed.wrapS=brushed.wrapT=THREE.RepeatWrapping;pearl.map=brushed;
  const seam = material(0x989d95, 0.43, 0.62);
  const edge = material(0xd5bf9a, 0.36, 0.52);
  const bronze = material(0xa37345, 0.43, 0.35);
  const stone = material(0xaaa99f, 0.36, 0.12);
  const mainFloor=concourseFloor(36,84,false), galleryFloor=concourseFloor(36,62,true);
  const graphite = material(0x273034, 0.43, 0.4);
  const rubber = material(0x1d2628, 0.8);
  const shade = material(0x315652, 0.58, 0.05);
  const glazing = material(0x87bfcc, 0.14, 0.48, {
    transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false,
  });
  const roofGlass = material(0x4d737b, 0.19, 0.71, {
    side: THREE.DoubleSide, emissive:0x5b7779, emissiveIntensity:0.12,
  });
  const wood = material(0x9e7150, 0.6, 0.02, {emissive:0x79552e,emissiveIntensity:0.14});
  const warm = material(0xffdda1, 0.35, 0.04, {emissive:0xffb75d,emissiveIntensity:1.8});
  const cool = material(0xafdadf, 0.35, 0.16, {emissive:0x8bd8e5,emissiveIntensity:1.1});
  const retailGlass=[0,1,2].map(storefront);
  const practicalLights=[];
  const screen = material(0x275066, 0.25, 0.2, {emissive:0x49b4e0,emissiveIntensity:0.65});
  const foliage = material(0x59714a, 0.75, 0.01,{side:THREE.DoubleSide,vertexColors:true});
  const white = material(0xe2e0d1, 0.39, 0.48);
  const baseMat = material(0x746d61, 0.67, 0.25);
  const staticBatches = new Map();
  const transform = new THREE.Object3D();
  function storeMatrix(geo, mat) {
    const key = geo.uuid + mat.uuid;
    let batch = staticBatches.get(key);
    if (!batch) { batch = {geo, mat, matrices: []}; staticBatches.set(key, batch); }
    transform.updateMatrix();
    batch.matrices.push(transform.matrix.clone());
  }
  function shape(geo, mat, x, y, z, w, h, d, rx=0, ry=0, rz=0) {
    transform.position.set(x,y,z); transform.scale.set(w,h,d); transform.rotation.set(rx,ry,rz);
    storeMatrix(geo, mat);
  }
  function box(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0) { shape(cube,mat,x,y,z,w,h,d,rx,ry,rz); }
  function rod(mat,a,b,r) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
    const axis = q.clone().sub(p);
    transform.position.copy(p).lerp(q, 0.5);
    transform.quaternion.setFromUnitVectors(up, axis.clone().normalize());
    transform.scale.set(r*2, axis.length(), r*2);
    storeMatrix(pipe, mat);
  }
  function mesh(parent, geo, mat, x=0, y=0, z=0) {
    const m = new THREE.Mesh(geo,mat); m.position.set(x,y,z);
    m.castShadow = !mat.transparent; m.receiveShadow = true; parent.add(m); return m;
  }
  function block(parent, mat, x,y,z,w,h,d) {
    const m=mesh(parent,cube,mat,x,y,z); m.scale.set(w,h,d); return m;
  }
  function sign(mat,x,y,z,w,h,yaw=0) {
    const m=mesh(fixed, new THREE.PlaneGeometry(w,h),mat,x,y,z);
    m.rotation.y=yaw; m.castShadow=false;
  }

  // Ground-level check-in and security beneath the raised airside concourse.
  box(baseMat,-20,0.17,60,205,0.34,49);
  box(mainFloor,-20,0.38,60,204,0.12,48);
  box(baseMat,-20,3.27,48.8,204,0.43,26);
  box(galleryFloor,-20,3.51,49,204,0.08,26);
  box(bronze,-20,3.39,61.94,204,0.35,0.18);
  box(warm,-20,3.43,62.045,203,0.065,0.04);
  // A folded standing-seam roof with a glazed clerestory over each gate hall.
  for(const [v0,v1,mat] of [[0,.27,pearl],[.27,.48,roofGlass],[.48,1,pearl]]) {
    mesh(fixed,roofSurface(-125,85,v0,v1),mat);
  }
  for(let x=-124.65;x<=85;x+=1.55) {
    for(const [v0,v1] of [[0,.27],[.48,1]]) {
      mesh(fixed,roofSurface(x,x+.051,v0,v1,.048),seam);
    }
  }
  for(let x=-125;x<=85.01;x+=3.5) {
    const p0=shellPoint(x,.27), p1=shellPoint(x,.375), p2=shellPoint(x,.48);
    p0.y+=.095;p1.y+=.095;p2.y+=.095;
    rod(seam,p0.toArray(),p1.toArray(),.083);
    rod(seam,p1.toArray(),p2.toArray(),.083);
  }
  for (const v of [0,.27,.375,.48,1]) {
    for(let x=-125;x<85;x+=2.5) {
      const a=shellPoint(x,v), b=shellPoint(x+2.5,v);
      const r=v===0||v===1 ? .28 : .1;
      a.y+= v===0||v===1 ? -.11 : .09; b.y+=v===0||v===1 ? -.11 : .09;
      rod(v===0||v===1 ? edge : seam,a.toArray(),b.toArray(),r);
      if(v===1) { a.y-=.22;b.y-=.22;rod(warm,a.toArray(),b.toArray(),.07); }
    }
  }
  // Repeated arch ribs, branching columns and slender curtain-wall mullions.
  for(let ix=0;ix<=24;ix++) {
    const x=-122+ix*8.5;
    for(let j=0;j<8;j++) {
      const a=shellPoint(x,j/8), b=shellPoint(x,(j+1)/8);
      a.y-=.36; b.y-=.36; rod(bronze,a.toArray(),b.toArray(),.21);
    }
    for(const v of [.15,.83]) {
      const p=shellPoint(x,v), joint=[x,7.6,p.z];
      rod(white,[x,.46,p.z],joint,.24);
      for(const dir of [-1,1]) {
        const q=shellPoint(x+dir*3.8,v);
        rod(white,joint,[q.x,q.y-.44,q.z],.17);
      }
    }
  }
  for(let i=0;i<51;i++) {
    const x=-120+4*i, p=shellPoint(x,.105);
    box(glazing,x,(3.58+p.y-.5)/2,36.15,3.92,p.y-4.08,.07);
    box(metal,x-1.99,(3.5+p.y-.38)/2,36.16,.105,p.y-3.88,.14);
    box(seam,x,7.1,36.17,4,.095,.15);
  }
  for (const end of [-121.9,81.9]) {
    for(let z=39;z<=73;z+=4) {
      const roof=shellPoint(end,Math.min(1,(z-32)/37));
      box(glazing,end,(.44+roof.y-.65)/2,z,.08,roof.y-1.09,3.9);
      box(metal,end,roof.y/2,z-2,.1,roof.y-.88,.13);
    }
  }
  // Glazed return walls frame the intentionally open landside cross-section.
  for(const x of [-120,-116,-112,-108,68,72,76,80]) {
    const p=shellPoint(x,1);
    box(glazing,x,(p.y-.44)/2+.44,p.z-.58,3.92,p.y-.91,.09);
    box(metal,x-2,p.y/2,p.z-.6,.16,p.y-.4,.18);
    box(metal,x,4.55,p.z-.6,4,.13,.18);
  }

  // A continuous ribbon of curtain wall sits under the eaves. Its lower
  // panes are removed across the main halls so both occupied levels are visible.
  const spandrel = material(0x557984,.23,.57,{
    transparent:true,opacity:.57,side:THREE.DoubleSide,depthWrite:false,
    emissive:0x9d7449,emissiveIntensity:.08,
  });
  for(let i=0;i<68;i++) {
    const x0=-122+i*3, x1=x0+3;
    const a=shellPoint(x0, .978), b=shellPoint(x1,.978);
    a.y-=.34;b.y-=.34;
    const drop=2.5+.4*Math.cos((i+.5)*Math.PI/11);
    const corners=[a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-drop,b.z,a.x,a.y-drop,a.z];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
    g.setIndex([0,3,1,1,3,2]);g.computeVertexNormals();
    mesh(fixed,g,spandrel);
    rod(metal,[a.x,a.y-drop,a.z],[a.x,a.y,a.z],.053);
    rod(metal,[a.x,a.y-drop,a.z],[b.x,b.y-drop,b.z],.085);
    for(let q=1;q<=2;q++) {
      const dy=drop*q*.21;
      rod(seam,[a.x,a.y-dy,a.z+.024],[b.x,b.y-dy,b.z+.024],.022);
    }
  }
  // Landside entrance vestibules, projecting canopies and access doors.
  for(const gx of GATES) {
    const cx=gx+18,cz=81.6;
    box(pearl,cx,3.61,cz,8.65,.15,4.67);
    box(metal,cx,3.40,cz-.05,8.32,.19,4.35);
    box(warm,cx,3.28,cz+1.42,7.6,.06,.07);
    for(const side of [-1,1]) {
      box(metal,cx+side*3.75,1.88,cz-1.65,.13,2.92,.14);
      box(metal,cx+side*3.75,1.88,cz+1.65,.13,2.92,.14);
      box(glazing,cx+side*3.75,1.86,cz,.068,2.79,3.24);
      box(glazing,cx+side*2.5,1.86,cz+1.65,2.35,2.78,.07);
      box(seam,cx+side*2.5,1.45,cz+1.65,2.35,.055,.09);
      box(metal,cx+side*1.30,1.86,cz+1.65,.088,2.78,.10);
    }
  }

  const name = signMaterial('MERIDIAN INTERNATIONAL','name');
  // Small illuminated nameplate suspended at the top of the central clerestory.
  box(graphite,-20,14.25,76.79,18.9,1.16,.31);
  box(bronze,-20,14.85,76.79,19.03,.065,.36);
  sign(name,-20,14.25,76.953,18.77,1.09);
  for(const x of [-27.6,-12.4]) {
    const p=shellPoint(x,1);
    rod(metal,[x,14.85,76.76],[x,p.y-.26,p.z-.23],.054);
  }

  const infoMap=canvasTexture(384,400,(c,w,h)=>{c.fillStyle='#132526';c.fillRect(0,0,w,h);});
  const infoMat=material(0xcbded8,.30,.14,{map:infoMap,emissive:0xffffff,emissiveMap:infoMap,emissiveIntensity:.74});
  let lastBoard='';
  function syncBoard(flights) {
    const key=flights.map(f=>f.phase).join('/');
    if(key===lastBoard) return;
    lastBoard=key;
    const c=infoMap.image.getContext('2d');c.fillStyle='#132526';c.fillRect(0,0,384,400);
    c.fillStyle='#e0bc77';c.fillRect(22,24,36,4);c.font='600 30px Arial, sans-serif';c.fillStyle='#edeadd';c.fillText('Flight information',22,71);
    c.font='600 13px Arial, sans-serif';c.fillStyle='#b4c8c7';c.fillText('TERMINAL A',23,96);
    const states=['MR 418','AS 206','SL 731'];
    for(let i=0;i<3;i++) {
      const y=127+i*78;
      c.fillStyle=i%2?'#263c3f':'#213539';c.fillRect(15,y,354,66);
      c.fillStyle='#e9e4ce';c.font='600 20px Arial';c.fillText(flights[i]?.id||states[i],25,y+26);
      c.font='15px Arial';c.fillStyle='#99c6c1';c.fillText(flights[i]?.phase||'Scheduled',25,y+49);
      c.fillStyle='#b9a676';c.font='600 22px Arial';c.fillText('A'+(i+1),316,y+41);
    }
    c.fillStyle='#b9c3b7';c.font='12px Arial';c.fillText('MERIDIAN INTERNATIONAL',22,386);infoMap.needsUpdate=true;
  }

  const gantry = signMaterial('↑  SECURITY');
  const departures = signMaterial('↑  DEPARTURES');
  const carousel = signMaterial('←  ARRIVALS');
  const retailSigns = ['COFFEE','NEWSROOM','MARKET'].map(s=>signMaterial(s));
  const gateSigns = ['A1','A2','A3'].map(s=>signMaterial(s));
  function rail(x1,x2,z,y) {
    if(x2<=x1)return;
    box(glazing,(x1+x2)/2,y+.53,z,x2-x1,1.02,.07);
    rod(metal,[x1,y+1.08,z],[x2,y+1.08,z],.06);
    for(let x=x1;x<=x2;x+=2.7) rod(metal,[x,y,z],[x,y+1.08,z],.043);
  }
  // Folded palm leaflets catch the light independently, preserving fine silhouettes.
  const palms=Array.from({length:3},(_,variant)=>{
    const v=[],colors=[],random=seeded(2425+97*variant);
    function triangle(a,b,c,shade) {
      v.push(...a.toArray(),...b.toArray(),...c.toArray());
      for(let i=0;i<3;i++)colors.push(shade*.88,shade,shade*.84);
    }
    for(let f=0;f<9;f++){
      const ang=f*2.40+random()*.3,len=.58+random()*.59,base=1.16+random()*.28,arch=.47+random()*.64;
      const forward=new THREE.Vector3(Math.cos(ang),0,Math.sin(ang)),side=new THREE.Vector3(-forward.z,0,forward.x);
      const along=t=>forward.clone().multiplyScalar(t*len).setY(base+Math.sin(t*Math.PI*.73)*arch-.24*t*t);
      for(let j=0;j<11;j++){
        const t=(j+.5)/12,a=along(t),b=along(t+.08);
        triangle(a.clone().addScaledVector(side,-.014),b,a.clone().addScaledVector(side,.014),.82);
        for(const hand of [-1,1]) {
          const spread=(.13+Math.sin(t*Math.PI)*.23)*(1-t*.39);
          const end=a.clone().addScaledVector(side,spread*hand).addScaledVector(forward,.09+.11*t);
          end.y-=.087+.16*t;
          const mid=a.clone().lerp(end,.42);mid.y+=.047;
          const l=mid.clone().addScaledVector(forward,-.035),r=mid.clone().addScaledVector(forward,.035);
          triangle(a,l,end,.63+.26*random());triangle(a,end,r,.82+.31*random());
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
  });
  function planter(x,z,y) {
    shape(pipe,stone,x,y+.33,z,1.2,.66,1.2);
    shape(pipe,rubber,x,y+.664,z,1.04,.04,1.04);
    for(let i=0;i<4;i++) {
      const a=i*2.4;
      rod(wood,[x+Math.sin(a)*.08,y+.64,z+Math.cos(a)*.08],[x+Math.sin(a)*.17,y+1.51+.10*Math.sin(a),z+Math.cos(a)*.17],.037);
    }
    shape(palms[Math.floor(rng()*3)],foliage,x,y,z,1,1,1,0,rng()*6.28);
  }
  const seats=[];
  function seatRow(x,y,z,n,reverse=false) {
    const d=reverse?-1:1;
    box(metal,x+(n-1)*.44,y+.31,z,(n-.2)*.88,.12,.19);
    for(let j=0;j<n;j++) {
      const sx=x+j*.88;
      box(shade,sx,y+.49,z,.75,.15,.68);
      box(shade,sx,y+.81,z-.30*d,.75,.61,.14,-.13*d);
      if(j===0||j===n-1) box(metal,sx,y+.22,z,.12,.42,.55);
      if(j<n-1) box(metal,sx+.426,y+.66,z,.048,.12,.50);
      if((j%3)===1||rng()<.12) seats.push({x:sx,y,z,d});
    }
  }

  const escalators=[];
  function escalator(cx, direction) {
    // Inclined step chain from lobby floor to boarding level.
    const z0=73.7,z1=61.7,y0=.48,y1=3.54,w=1.65;
    const run=z0-z1, height=y1-y0, length=Math.hypot(run,height);
    const pitch=Math.atan2(height,run);
    box(graphite,cx,(y0+y1)/2-.20,(z0+z1)/2,w,.38,length,pitch);
    for(const off of [-w/2,w/2]) {
      box(glazing,cx+off,(y0+y1)/2+.44,(z0+z1)/2,.094,.91,length,pitch);
      rod(graphite,[cx+off,y0+.92,z0],[cx+off,y1+.92,z1],.079);
      rod(edge,[cx+off,y0+.29,z0],[cx+off,y1+.29,z1],.065);
    }
    escalators.push({cx,direction,z0,z1,y0,y1});
  }
  for(let gate=0; gate<3; gate++) {
    const gx=GATES[gate], ex=gx+2;
    rail(gx-36.0,gx-.1,61.87,3.55);
    rail(gx+4.1,Math.min(gx+27,81.8),61.87,3.55);
    escalator(ex-1.0,1);escalator(ex+1.0,-1);
    // Shopfronts recessed beneath the mezzanine. Alternating illuminated display cases.
    for(let f=0;f<4;f++) {
      const sx=gx-22.5+f*12.7;
      box(wood,sx,1.79,58.9,12.35,2.66,.36);
      box(retailGlass[(f+gate)%3],sx,1.67,59.1,11.4,1.83,.05);
      box(bronze,sx,2.68,59.32,11.42,.27,.34);
      for(let k=-2;k<=2;k++) {
        box(wood,sx+k*2.21,1.60,59.25,.105,1.8,.10);
        box(bronze,sx+k*2.1,1.02,59.22,.054,.59,.13);
      }
      sign(retailSigns[(f+gate)%3],sx,2.69,59.51,3.1,.51);
    }
    // Warm pendant lights give form to the travelers, columns and escalators.
    const spill=new THREE.PointLight(0xffc484,120,40,2);
    spill.position.set(gx-3,8.4,65.3);building.add(spill);practicalLights.push(spill);
    for(const z of [46.5,58.6,68.8]) {
      for(const shift of [-23,-8,9,23]) {
        const x=gx+shift,p=shellPoint(x,(z-32)/(shellPoint(x,1).z-32));
        const y=Math.min(p.y-1.2,z>62?8.0:9.25), w=z>62?4.2:5.8;
        for(const dir of [-1,1]) rod(metal,[x+dir*w*.35,y+.1,z],[x+dir*w*.35,p.y-.35,z],.024);
        box(bronze,x,y,z,w,.15,.34);
        box(warm,x,y-.086,z,w-.12,.072,.28);
        box(warm,x,y-.045,z+.171,w-.17,.068,.023);
      }
    }
    // A glazed cafe pavilion and a row of short-stay tables occupy the gallery.
    const cafeX=gx-5.8,cafeZ=42.6;
    box(wood,cafeX,5.24,cafeZ-1.17,7.85,3.35,.27);
    box(retailGlass[gate],cafeX,5.14,cafeZ-.99,7.35,2.58,.065);
    box(wood,cafeX,6.86,cafeZ,8.35,.31,3.15);
    box(warm,cafeX,6.67,cafeZ+.99,7.89,.071,.13);
    for(const dx of [-3.82,3.82]) box(wood,cafeX+dx,5.21,cafeZ,.21,3.34,2.55);
    box(wood,cafeX,4.12,cafeZ+.97,6.97,1.08,.8);
    box(stone,cafeX,4.72,cafeZ+1,7.13,.15,.92);
    sign(retailSigns[gate],cafeX,6.85,cafeZ+1.59,3.4,.62);
    // Check-in counters with recessed toe lighting, weighing belts and displays.
    for(let island=0;island<2;island++) {
      const ix=gx+10.9+island*3.8,iz=67.8;
      box(metal,ix,.57,iz,2.45,.24,1.3);
      box(wood,ix,1.07,iz,2.52,.86,1.38);
      for(let strip=0;strip<12;strip++) box(bronze,ix-1.13+strip*.203,1.07,iz+.703,.035,.74,.033);
      box(stone,ix,1.54,iz,2.68,.13,1.53);
      box(warm,ix,.67,iz+.70,2.26,.055,.035);
      box(graphite,ix+.4,1.95,iz-.03,.73,.46,.12,-.10);
      box(screen,ix+.4,1.95,iz+.04,.66,.38,.035,-.10);
      box(white,ix+1.85,.78,iz,1.02,.63,2.76);
      box(rubber,ix+1.85,1.11,iz,.83,.07,2.41);
      for(let j=0;j<5;j++)box(metal,ix+1.85,1.15,iz-.86+.21*j,.82,.035,.04);
    }
    // A self check-in island and high-backed lounge stools.
    for(let j=0;j<2;j++) {
      const ix=gx-6.4+j*1.4,iz=76.4;
      box(metal,ix,.51,iz,.80,.14,.72);
      box(white,ix,1.02,iz,.55,.89,.47);
      box(white,ix,1.58,iz,.69,.63,.36,-.16);
      box(screen,ix,1.60,iz+.198,.54,.40,.035,-.16);
    }
    for(let j=0;j<2;j++){
      const tx=gx-7.1+j*3.1,tz=54.8;
      shape(pipe,metal,tx,3.61,tz,.61,.12,.61);
      rod(metal,[tx,3.65,tz],[tx,4.60,tz],.083);
      shape(pipe,wood,tx,4.65,tz,1.44,.12,1.44);
      for(const side of [-1,1]) {
        shape(pipe,metal,tx,3.65,tz+side*.91,.42,.10,.42);
        rod(metal,[tx,3.68,tz+side*.91],[tx,4.23,tz+side*.91],.048);
        shape(pipe,shade,tx,4.29,tz+side*.91,.52,.15,.52);
      }
    }
    // Security X-ray tunnel, metal detectors, tray tables and belted queue lanes.
    const sx=gx-14.5;
    box(white,sx-2.8,1.44,70.8,2.1,1.9,3.05);
    box(graphite,sx-2.8,1.38,72.34,1.48,1.05,.08);
    box(graphite,sx-2.8,1.01,70.7,1.33,.16,6.82);
    box(metal,sx-2.8,.73,73.4,.18,.59,.62);
    for(let r=0;r<7;r++) rod(metal,[sx-3.36,1.11,73.0+r*.18],[sx-2.24,1.11,73.0+r*.18],.055);
    for(const off of [-.7,.7]) box(graphite,sx+off,1.72,70.55,.18,2.54,.58);
    box(graphite,sx,2.95,70.55,1.56,.19,.58);
    box(cool,sx,2.99,70.85,1.09,.09,.028);
    box(metal,sx-4.44,1.11,70.65,1.37,.15,1.15);
    box(screen,sx-4.44,1.57,70.35,.63,.42,.13,-.12);
    for(let row=0;row<3;row++) {
      for(let i=0;i<4;i++) {
        const px=sx-5+row*2.4, pz=74.6+i*1.88;
        shape(pipe,metal,px,.50,pz,.37,.09,.37);
        rod(metal,[px,.46,pz],[px,1.44,pz],.046);
        if(i<3) box(shade,px,1.35,pz+.94,.035,.11,1.88);
      }
    }
    box(graphite,sx,4.83,70.55,6.32,1.28,.28);
    sign(gantry,sx,4.83,70.705,6.2,1.17);
    for(let side of [-1,1]) rod(metal,[sx+side*2.65,5.45,70.55],[sx+side*2.65,10.9,70.55],.040);
    // Two-sided gate waiting benches, floor-to-soffit flight information displays.
    for(let row=0;row<3;row++) {
      for(const shift of [-19,4]) {
        seatRow(gx+shift,3.56,45.1+4.3*row,6);
        seatRow(gx+shift,3.56,43.95+4.3*row,6,true);
      }
    }
    for(const shift of [-22,12]) {
      seatRow(gx+shift,.45,78.2,5);
      planter(gx+shift-2.2,77.95,.44);
      planter(gx+shift-2,53.6,3.56);
    }
    box(wood,gx+9.6,4.16,40.8,4.15,1.20,1.45);
    box(stone,gx+9.6,4.84,40.8,4.35,.19,1.55);
    box(screen,gx+10.5,5.16,40.9,.95,.53,.13);
    box(graphite,gx+13,7.5,37.5,3.17,2.04,.27);
    sign(gateSigns[gate],gx+13,7.53,37.66,3.03,1.93);
    sign(gateSigns[gate],gx+13,7.53,37.34,3.03,1.93,Math.PI);
    // A timber-slatted gate portal frames the operable door and boarding desk.
    for(const dx of [-2.15,2.15]) {
      box(wood,gx+13+dx,5.61,36.65,.38,4.10,1.06);
      for(let j=0;j<3;j++) box(bronze,gx+13+dx-.13+j*.13,5.64,37.21,.044,3.94,.09);
    }
    box(wood,gx+13,7.51,36.65,4.72,.4,1.06);
    box(glazing,gx+11.89,4.97,36.57,.98,2.8,.09);
    box(glazing,gx+14.11,4.97,36.57,.98,2.8,.09);
    // Color temperature alternates between timber-lined bays and blue display walls.
    for(let i=0;i<7;i++) {
      const cx=gx-25+i*8.2;
      box(warm,cx,3.015,59.55,6.25,.085,.13);
      const p=shellPoint(cx,.73); box(warm,cx,p.y-.63,p.z,5.45,.075,.22);
    }
    const boardx=gx+18.2;
    box(graphite,boardx,2.03,73,2.8,3.16,.37);
    box(infoMat,boardx,2.2,73.20,2.44,2.46,.036);
    sign(gate===1?departures:carousel,gx+7.4,5.29,61.96,5.25,1.13);
  }

  // Articulated passenger bridges. Each nested glazed sleeve telescopes while the
  // docking cab maintains its alignment with the side of the fuselage.
  const bridges=[];
  for(let index=0;index<GATES.length;index++) {
    const gx=GATES[index], ox=gx+13, oz=35.6;
    shape(pipe,white,ox,4.82,oz,4.5,2.75,4.5);
    shape(pipe,graphite,ox,6.24,oz,4.64,.19,4.64);
    shape(pipe,metal,ox,2.0,oz,1.03,3.0,1.03);
    const arm=new THREE.Group();arm.position.set(ox,3.48,oz);building.add(arm);
    const sleeve=(length,width,level)=>{
      const group=new THREE.Group();
      // Scale along its length only after combining its pieces into one rigid sleeve.
      block(group,white,0,level,0.5,width,.19,1);
      block(group,white,0,2.42+level,.5,width+.16,.16,1);
      for(const s of [-1,1]) {
        block(group,glazing,s*(width/2-.035),1.31+level,.5,.065,2.07,1);
        block(group,white,s*width/2,.33+level,.5,.11,.39,1);
        block(group,metal,s*width/2,1.38+level,.5,.06,.055,1);
        for(let k=0;k<=4;k++) {
          const post=block(group,metal,s*width/2,1.34+level,k*.244+.013,.096,2.1,.013);
          post.castShadow=false;
        }
      }
      block(group,warm,0,2.31+level,.5,.13,.05,.96);
      batchStatic(group);arm.add(group);group.scale.z=length;return group;
    };
    const outer=sleeve(7.75,2.56,0), slide=sleeve(2,2.31,-.08);
    outer.position.z=.50; slide.position.z=7.85;
    const cab=new THREE.Group(); building.add(cab);
    block(cab,white,0,-.06,0,2.76,.34,3.13);
    block(cab,glazing,-.02,1.24,1.44,2.66,2.36,.10);
    block(cab,white,0,2.48,0,2.92,.19,3.22);
    block(cab,rubber,-1.20,1.17,0,.45,2.57,2.50);
    for(let j=0;j<5;j++) block(cab,graphite,-1.46+j*.105,1.18,0,.044,2.62,2.55);
    block(cab,metal,.77,-1.24,-.42,.46,2.34,.46);
    for(const off of [-.62,.62]) {
      const wheel=mesh(cab,pipe,rubber,.77+off,-2.93,-.42);
      wheel.scale.set(.81,.33,.81);wheel.rotation.z=Math.PI/2;
    }
    block(cab,metal,.77,-2.78,-.42,1.4,.20,.23);
    batchStatic(cab);
    bridges.push({arm,slide,cab,ox,oz,gx});
  }

  for (const {geo,mat,matrices} of staticBatches.values()) {
    const instances=new THREE.InstancedMesh(geo,mat,matrices.length);
    for(let i=0;i<matrices.length;i++) instances.setMatrixAt(i,matrices[i]);
    instances.castShadow=!mat.transparent && mat!==warm && mat!==cool;
    instances.receiveShadow=true;
    fixed.add(instances);
  }
  batchStatic(fixed);

  // Moving escalator plates retain horizontal treads on the inclined return loop.
  const nSteps=32;
  const steps=new THREE.InstancedMesh(cube,seam,nSteps*escalators.length);
  steps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);steps.receiveShadow=true;building.add(steps);
  steps.frustumCulled=false;

  // Passengers walk from landside security to the mezzanine, wait for their gate,
  // then follow the actual docked bridge into its aircraft.
  const passengers=[];
  const clothes=[0x353e50,0xb7684a,0x63838c,0xd5c19e,0x294647,0x809177,0xa1717c,0x6c7089,0xb29668];
  const skin=[0xae7856,0xd19d75,0xe3b995,0xa16c50,0x8c624a];
  const hair=[0x4b362e,0x332a28,0x786550,0x877768];
  for(let i=0;i<60;i++) {
    const gate=i%3, gx=GATES[gate], lane=(i%4)*.16-.24;
    const waitingX=gx-21+rng()*40, waitingZ=53.8+rng()*5.1;
    const points=[
      [gx+15+(i%5)*1.55,.45,81.1],[gx-7+.71*(i%3),.45,79.5],
      [gx-14.5+lane,.45,78.2],[gx-14.5+lane,.45,69.3],
      [gx-12,.45,67.9],[gx+.85,.45,75.1],[gx+1,.46,73.65],
      [gx+1,3.56,61.7],[waitingX,3.57,waitingZ]
    ];
    const path=points.map(p=>new THREE.Vector3(...p));
    const lengths=[], total=path.reduce((sum,p,j)=>{
      if(j===0)return 0;
      const len=p.distanceTo(path[j-1]); lengths.push(len);return sum+len;
    },0);
    passengers.push({
      gate,gx,path,lengths,total,s:total*(i+.35)/60, mode:'arrive',step:1,
      speed:1+.22*rng(),size:.91+rng()*.18,phase:rng()*6.28,
      skin:skin[i%skin.length],cloth:clothes[(i*7)%clothes.length],hair:hair[i%hair.length],
      roll:i%3===0,current:new THREE.Vector3(),yaw:Math.PI/2,
    });
  }
  // Arrivals emerge from their own aircraft, descend the opposite escalator
  // and depart the terminal on the landside. The next docking starts a new wave.
  for(let i=0;i<18;i++) {
    const gate=i%3,gx=GATES[gate],ox=gx+13;
    const path=[[gx+2.9,3.51,20.5],[ox,3.54,35.6],[ox+1.1,3.57,42],
      [gx+5.5,3.57,57],[gx+3,3.55,61.7],[gx+3,.46,73.7],
      [gx+6,.46,76.0],[gx+16,.46,79.9],[gx+18,.46,83.8]].map(p=>new THREE.Vector3(...p));
    const lengths=path.slice(1).map((pt,n)=>pt.distanceTo(path[n]));
    passengers.push({gate,gx,path,lengths,total:lengths.reduce((a,b)=>a+b,0),s:0,
      mode:'deplaneWait',cool:(i/3|0)*1.55,step:1,size:.92+rng()*.15,
      phase:rng()*6.28,speed:1.10+rng()*.19,skin:skin[i%skin.length],cloth:clothes[i%clothes.length],
      hair:hair[i%hair.length],roll:i%3!==0,current:path[0].clone(),yaw:0});
  }
  for(const gx of GATES){
    for(const [x,z,y,yaw] of [[gx+11.3,66.65,.45,.16],[gx+14.6,66.6,.45,-.16],[gx-18.9,69.4,.45,1.5],[gx+9.7,39.6,3.56,0]]) {
      passengers.push({mode:'staff',current:new THREE.Vector3(x,y,z),yaw,size:.96+rng()*.1,phase:0,skin:skin[Math.floor(rng()*skin.length)],cloth:0x486572,hair:0x473c35});
    }
  }
  // Seated travelers use articulated knees, backed benches and varied clothing.
  for(let i=0;i<seats.length;i++) {
    const seat=seats[i];
    passengers.push({
      mode:'sit',current:new THREE.Vector3(seat.x,seat.y,seat.z),
      yaw:seat.d>0?0:Math.PI,size:.92+rng()*.14,phase:rng()*6.28,
      skin:skin[i%skin.length],cloth:clothes[i%clothes.length],hair:hair[i%hair.length],
    });
  }
  const bodyMat=material(0xffffff,.78,.03,{emissive:0x392e29,emissiveIntensity:.12});
  const peopleBalls=new THREE.InstancedMesh(ball,bodyMat,passengers.length*3);
  const peopleBoxes=new THREE.InstancedMesh(cube,bodyMat,passengers.length*9);
  for(const body of [peopleBalls,peopleBoxes]) {
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.frustumCulled=false;body.castShadow=true;body.receiveShadow=true;building.add(body);
  }
  const col=new THREE.Color();
  for(let i=0;i<passengers.length;i++) {
    const p=passengers[i];
    [p.cloth,p.skin,p.hair].forEach((color,k)=>peopleBalls.setColorAt(i*3+k,col.setHex(color)));
    [0x41454b,0x41454b,0x303739,0x303739,p.cloth,p.cloth,0x4f5b62,0x4f5b62,0x9a6b48].forEach((color,k)=>peopleBoxes.setColorAt(i*9+k,col.setHex(color)));
  }
  const frame=new THREE.Object3D(), local=new THREE.Object3D(), matrix=new THREE.Matrix4();
  function locate(mesh,idx,x,y,z,w,h,d,rx=0) {
    local.position.set(x,y,z);local.rotation.set(rx,0,0);local.scale.set(w,h,d);
    local.updateMatrix();matrix.multiplyMatrices(frame.matrix,local.matrix);mesh.setMatrixAt(idx,matrix);
  }
  function pose(p,i,t) {
    const seat=p.mode==='sit', stroll=(p.mode==='arrive' && p.step!==7) ||
      (p.mode==='deplane' && p.step!==5) || p.mode==='board';
    const sway=stroll ? Math.sin(t*p.speed*5.25+p.phase) : 0;
    const h=seat ? -.41 : stroll ? Math.abs(sway)*.027 : 0;
    frame.position.copy(p.current);
    frame.rotation.set(0,p.yaw,0);frame.scale.setScalar((p.mode==='away'||p.mode==='deplaneWait'||p.mode==='deplaned') ? .0001 : p.size);
    frame.updateMatrix();
    const b=i*3, k=i*9;
    locate(peopleBalls,b,0,1.12+h,0,.44,.66,.283);
    locate(peopleBalls,b+1,0,1.585+h,.008,.255,.32,.25);
    locate(peopleBalls,b+2,0,1.677+h,-.023,.265,.17,.255,-.16);
    locate(peopleBoxes,k,-.11,seat?.516:.51,sway*.10+(seat?.19:0),.147,seat?.36:.68,.17,seat?1.5:sway*.27);
    locate(peopleBoxes,k+1,.11,seat?.516:.51,-sway*.10+(seat?.19:0),.147,seat?.36:.68,.17,seat?1.5:-sway*.27);
    locate(peopleBoxes,k+2,-.11,.107,(seat?.41:.05)+sway*.16,.16,.14,.26);
    locate(peopleBoxes,k+3,.11,.107,(seat?.41:.05)-sway*.16,.16,.14,.26);
    locate(peopleBoxes,k+4,-.238,1.10+h,-sway*.065,.107,.45,.13,-sway*.27-(seat?.35:0));
    locate(peopleBoxes,k+5,.238,1.10+h,sway*.065,.107,.45,.13,sway*.27-(seat?.35:0));
    locate(peopleBoxes,k+6,-.11,.30,seat?.34:sway*.16,.14,.37,.15,seat?0:sway*.22);
    locate(peopleBoxes,k+7,.11,.30,seat?.34:-sway*.16,.14,.37,.15,seat?0:-sway*.22);
    const hasBag=p.roll||seat&&i%4===1;
    locate(peopleBoxes,k+8,.38,.31,seat?-.02:-.36,hasBag?.31:0,hasBag?.53:0,.225,seat?0:-.15);
  }
  function sampleWalk(p) {
    let remaining=p.s;
    for(let j=0;j<p.lengths.length;j++) {
      if(remaining<=p.lengths[j] || j===p.lengths.length-1) {
        const a=p.path[j], b=p.path[j+1];
        const alpha=Math.min(1,remaining/p.lengths[j]);
        p.current.copy(a).lerp(b,alpha);
        p.yaw=Math.atan2(b.x-a.x,b.z-a.z);p.step=j+1;return;
      }
      remaining-=p.lengths[j];
    }
  }
  const next=new THREE.Vector3();
  let lastT;
  return function updateTerminal(t,world) {
    const dt=lastT===undefined?0:Math.max(0,Math.min(t-lastT,1.1));lastT=t;
    const night=world.night||0;syncBoard(world.flights||[]);
    warm.emissiveIntensity=.8+night*5.2;
    mainFloor.emissiveIntensity=.14+night*.97;galleryFloor.emissiveIntensity=.14+night*1.02;
    retailGlass.forEach(mat=>mat.emissiveIntensity=.5+night*1.52);
    practicalLights.forEach(light=>light.intensity=36+night*222);
    wood.emissiveIntensity=.14+night*.25;
    spandrel.emissiveIntensity=.08+night*.44;roofGlass.emissiveIntensity=.045+night*.30;cool.emissiveIntensity=.48+night*1.28;

    for(let i=0;i<bridges.length;i++) {
      const b=bridges[i], strength=THREE.MathUtils.clamp(world.gates?.[i]?.bridge||0,0,1);
      const x=b.ox-10.1*strength, z=b.oz-8.1-7.0*strength;
      const dx=x-b.ox,dz=z-b.oz;
      b.arm.rotation.y=Math.atan2(dx,dz);b.slide.scale.z=Math.max(.73,Math.hypot(dx,dz)-7.7);
      b.cab.position.set(x,3.4,z);
    }
    escalators.forEach((e,j)=>{
      for(let i=0;i<nSteps;i++) {
        const alpha=THREE.MathUtils.euclideanModulo(i/nSteps+t*e.direction*.047,1);
        transform.position.set(e.cx,THREE.MathUtils.lerp(e.y0,e.y1,alpha)-.03,THREE.MathUtils.lerp(e.z0,e.z1,alpha));
        transform.scale.set(1.48,.13,.385);transform.rotation.set(0,0,0);transform.updateMatrix();
        steps.setMatrixAt(j*nSteps+i,transform.matrix);
      }
    });
    steps.instanceMatrix.needsUpdate=true;
    passengers.forEach((p,i)=>{
      const dock=world.gates?.[p.gate];
      if(p.mode==='deplaneWait') {
        const phase=world.flights?.[p.gate]?.phase;
        if(dock?.bridge>.985 && phase==='Baggage and fuel') {
          p.cool-=dt;if(p.cool<=0){p.mode='deplane';p.s=0;sampleWalk(p);}
        }
      } else if(p.mode==='deplane') {
        p.s=Math.min(p.total,p.s+dt*(p.step===5?.64:p.speed));
        sampleWalk(p);if(p.s>=p.total)p.mode='deplaned';
      } else if(p.mode==='deplaned') {
        if(dock?.bridge<.04) {p.mode='deplaneWait';p.cool=(i%6)*1.44;}
      } else if(p.mode==='arrive') {
        p.s=Math.min(p.total,p.s+dt*(p.step===7?.64:p.speed));
        sampleWalk(p);if(p.s>=p.total){p.mode='wait';p.cool=1+(i%7)*.95;}
      } else if(p.mode==='wait') {
        if(dock?.boarding && dock.bridge>.95) {
          p.cool-=dt;
          if(p.cool<=0){p.mode='board';p.step=0;}
        }
      } else if(p.mode==='board') {
        if(!dock || dock.bridge<.92) { p.mode='away';p.cool=1+i%5; }
        else {
          const b=bridges[p.gate];
          if(p.step===0)next.set(p.gx+11,3.56,42.45);
          else if(p.step===1)next.set(b.ox,3.53,b.oz);
          else next.set(b.cab.position.x-1.22,b.cab.position.y+.11,b.cab.position.z);
          const dist=p.current.distanceTo(next), stride=p.speed*1.19*dt;
          if(dist<=stride+.003) { p.current.copy(next);p.step++;if(p.step===3){p.mode='away';p.cool=4+i%6;} }
          else { p.yaw=Math.atan2(next.x-p.current.x,next.z-p.current.z);p.current.lerp(next,stride/dist); }
        }
      } else if(p.mode==='away') {
        p.cool-=dt;if(p.cool<=0){p.mode='arrive';p.s=0;p.step=1;sampleWalk(p);}
      }
      pose(p,i,t);
    });
    peopleBalls.instanceMatrix.needsUpdate=true;
    peopleBoxes.instanceMatrix.needsUpdate=true;
  };
}
