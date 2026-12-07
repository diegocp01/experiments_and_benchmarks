import * as THREE from './vendor/three.module.js';

const colors = new Map();
const geometry = new Map();
const textures = new Map();
const Y = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry(1, 1, 1);
const quad = new THREE.PlaneGeometry(1, 1);
const orb = new THREE.SphereGeometry(1, 12, 8);

function paint(color, metalness = 0, roughness = .64, emission = 0) {
  const key = [color, metalness, roughness, emission].join('/');
  if (!colors.has(key)) colors.set(key, new THREE.MeshStandardMaterial({
    color, metalness, roughness, emissive: color, emissiveIntensity: emission
  }));
  return colors.get(key);
}

function ink(color, strength = 1) {
  const key = 'ink' + color + strength;
  if (!colors.has(key)) colors.set(key, new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(strength)
  }));
  return colors.get(key);
}

const white = paint(0xd9dfd8, .04, .42, .09);
const pale = paint(0xb1c4bf, .08, .54, .09);
const porcelain = paint(0xe2e6d9, .06, .3, .09);
const teal = paint(0x387c7e, .05, .49, .09);
const steel = paint(0x829d9d, .53, .3, .09);
const inox = paint(0xb5c6c1, .6, .25, .10);
const dark = paint(0x263941, .20, .48, .04);
const rubber = paint(0x283536);
const oak = paint(0xa37850, .02, .58, .08);
const navy = paint(0x345968, .05, .45, .10);
const glass = paint(0x7aafb6, .47, .12, .11);
const warm = ink(0xffcd8b, 1.5);
const light = ink(0xe4fff8, 1.55);
const black = paint(0x131f26, .23, .37, .05);

// All fine finishes are UV textures grown from deterministic noise. Their
// shallow normals break the solid highlights on satin plastics and painted metal.
const finishes = new Map();
function finish(material, pattern) {
  let map=finishes.get(pattern);
  if(!map) {
    const c=document.createElement('canvas'); c.width=c.height=128;
    const ctx=c.getContext('2d'), img=ctx.createImageData(128,128);
    let state=4289;
    const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)-.5;
    for(let y=0;y<128;y++) {
      const streak=noise();
      for(let x=0;x<128;x++){
        const i=(y*128+x)*4, grain=noise();
        let v=0;
        if(pattern==='brush')v=224+streak*37+grain*11+3*Math.sin(x*.074+y*.033);
        else if(pattern==='wood')v=222+9*Math.sin(y*.38+1.5*Math.sin(x*.041)+1.8*Math.sin(y*.081))+
            6*Math.sin(y*.83+x*.027)+grain*9;
        else if(pattern==='weave')v=223+9*(x%3===0)+9*(y%3===0)+grain*19;
        else v=233+grain*21+3*Math.sin(x*.06+y*.02)*Math.sin(y*.07);
        img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
      }
    }
    ctx.putImageData(img,0,0);map=new THREE.CanvasTexture(c);
    map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
    finishes.set(pattern,map);
  }
  material.map=map;material.bumpMap=map;
  material.bumpScale=pattern==='brush'?.0018:pattern==='wood'?.0015:pattern==='weave'?.0013:.0008;
  return material;
}

function node(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const o = new THREE.Group();
  o.position.set(x, y, z); o.rotation.y = yaw; parent.add(o);
  return o;
}

function mesh(parent, geom, mat, x, y, z) {
  const o = new THREE.Mesh(geom, mat);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  parent.add(o);
  return o;
}

function box(p, x, y, z, w, h, d, m) {
  const o = mesh(p, cube, m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}

function roundBox(p, x, y, z, w, h, d, radius, m) {
  const key = ['rb', w, h, d, radius].join('/');
  if (!geometry.has(key)) {
    const r = Math.min(radius, w / 2.01, h / 2.01, d / 2.01);
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5);
    const a = g.attributes.position, n = g.attributes.normal;
    const dimensions = [w / 2 - r, h / 2 - r, d / 2 - r];
    const dir = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) {
      const v = [a.getX(i), a.getY(i), a.getZ(i)];
      dir.fromArray(v).normalize();
      const out = v.map((value, k) => Math.sign(value) * dimensions[k] + r * dir.getComponent(k));
      a.setXYZ(i, ...out);
      n.setXYZ(i, dir.x, dir.y, dir.z);
    }
    geometry.set(key, g);
  }
  return mesh(p, geometry.get(key), m, x, y, z);
}

function cyl(p, x, y, z, r1, r2, h, m, segments = 16) {
  const key = ['cy', r1, r2, h, segments].join('/');
  if (!geometry.has(key)) geometry.set(key, new THREE.CylinderGeometry(r1, r2, h, segments));
  return mesh(p, geometry.get(key), m, x, y, z);
}

function ellipsoid(p, x, y, z, w, h, d, m) {
  const o = mesh(p, orb, m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}

function rod(p, a, b, r, m, segments = 7) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va);
  const o = cyl(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, dir.length(), m, segments);
  o.quaternion.setFromUnitVectors(Y, dir.normalize());
  return o;
}

function canvasMaterial(key, width, height, draw, glow, roughness = .57) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const ctx = c.getContext('2d'); draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: glow, roughness
  });
  textures.set(key, m); return m;
}

function panel(p, x, y, z, w, h, mat) {
  const o = mesh(p, quad, mat, x, y, z);
  o.scale.set(w, h, 1); o.castShadow = false;
  return o;
}

function sign(p, x, y, z, w, h, title, bg, fg = '#eaf2ea', sub = '') {
  const key = 'sign-' + [title, bg, fg, sub].join('|');
  const pixels = 640, height = Math.round(pixels * h / w);
  const m = canvasMaterial(key, pixels, height, (ctx, W, H) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const inset = Math.min(H * .28, W * .07);
    const fit = (text, size, weight) => {
      ctx.font = weight + ' ' + Math.floor(size) + 'px Arial, sans-serif';
      if (ctx.measureText(text).width > W - 2 * inset) ctx.font = weight + ' ' + Math.floor(size * (W - 2 * inset) / ctx.measureText(text).width) + 'px Arial, sans-serif';
    };
    ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    fit(title, H * (sub ? .49 : .59), '600');
    ctx.fillText(title, inset, H * (sub ? .38 : .52));
    if (sub) { fit(sub, H * .20, '500'); ctx.fillText(sub, inset + 1, H * .76); }
  }, .40);
  return panel(p, x, y, z, w, h, m);
}

function floor(p, x, z, w, d, hex, seed, tileSize = 1.18, intensity = .09) {
  const key = 'tile-' + hex;
  const m = canvasMaterial(key, 128, 128, (ctx, W, H) => {
    const gray = new THREE.Color(hex), col = '#' + gray.getHexString();
    ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
    let n = seed;
    for (let i = 0; i < 3300; i++) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,254,.075)' : 'rgba(22,30,37,.085)';
      ctx.fillRect(n & 127, (n >> 13) & 127, 1 + ((n >> 9) & 1), 1 + ((n >> 17) & 1));
    }
    ctx.fillStyle = 'rgba(26,37,44,.16)'; ctx.fillRect(0, 0, 1, H); ctx.fillRect(0, H - 1, W, 1);
  }, intensity, .42);
  m.map.wrapS = THREE.RepeatWrapping; m.map.wrapT = THREE.RepeatWrapping;
  const geom = new THREE.PlaneGeometry(w, d);
  const uv = geom.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tileSize, uv.getY(i) * d / tileSize);
  const o = mesh(p, geom, m, x, .013, z); o.rotation.x = -Math.PI / 2; o.castShadow = false;
}

// Small soft contact shadows remain visible even when the ceilings mask the moon.
function shade(p, x, z, w, d, amount = .34) {
  const key = 'contact' + amount;
  let m = textures.get(key);
  if (!m) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 3, 32, 32, 32);
    grad.addColorStop(0, 'rgba(8,17,20,' + amount + ')'); grad.addColorStop(.56, 'rgba(8,17,20,' + amount * .75 + ')');
    grad.addColorStop(1, 'rgba(8,17,20,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    m = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false});
    textures.set(key, m);
  }
  const o = mesh(p, quad, m, x, .022, z);
  o.rotation.x = -Math.PI / 2; o.scale.set(w, d, 1); o.castShadow = false; o.renderOrder = 1;
}

function caster(p, x, z) {
  box(p, x, .174, z, .085, .10, .09, steel);
  const w = cyl(p, x + .018, .092, z + .018, .087, .087, .08, rubber, 12);
  w.rotation.z = Math.PI / 2;
  const hub = cyl(p, x + .065, .092, z + .018, .039, .039, .013, steel, 10);
  hub.rotation.z = Math.PI / 2;
}

function handle(p, x, y, z, w) {
  box(p, x, y, z + .021, w, .023, .032, steel);
  for (const side of [-1, 1]) box(p, x + side * (w / 2 - .012), y, z, .022, .025, .04, steel);
}

function drawerUnit(p, x, z, w, d, h, panels = 3, finish = pale) {
  const a = node(p, x, 0, z);
  box(a, 0, .08, 0, w * .90, .12, d * .92, dark);
  box(a, 0, (h + .10) / 2, 0, w, h - .10, d, finish);
  box(a, 0, h + .021, 0, w + .045, .047, d + .044, porcelain);
  const dh = (h - .135) / panels;
  for (let i = 0; i < panels; i++) {
    const cy = .11 + (i + .5) * dh;
    box(a, 0, cy, d / 2 + .011, w - .035, dh - .018, .023, finish);
    handle(a, 0, cy + dh * .22, d / 2 + .039, Math.min(.26, w / 2));
  }
  return a;
}

function vitalsMaterial() {
  return canvasMaterial('vital-screen', 256, 180, (ctx, w, h) => {
    ctx.fillStyle = '#061519'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#173132'; ctx.lineWidth = .6;
    for (let x = 4; x < w; x += 12) {ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x, h - 6); ctx.stroke();}
    for (let y = 16; y < h; y += 12) {ctx.beginPath(); ctx.moveTo(4,y); ctx.lineTo(w - 4,y); ctx.stroke();}
    ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#94a8a8'; ctx.fillText('ECG   II       25mm/s', 7, 13);
    const strips = [['#76f7a1','76',37],['#59ccff','98',86],['#e7bd65','16',137]];
    strips.forEach(([col, value, base], row) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
      for(let i = 0; i < 165; i++){
        const s = (i + row * 6) % 47;
        const dy = row === 0 ? (s === 16 ? -22 : s === 18 ? 12 : s > 23 && s < 32 ? -4 * Math.sin((s-23) * .349) : (s>7 && s<12 ? -2.5 : 0)) :
          row === 1 ? 7 * Math.sin(s / 47 * 6.28) + 3 * Math.sin(s / 47 * 12.56 - .5) : 6 * Math.sin(s / 47 * 6.28);
        if (i === 0) ctx.moveTo(5, base + dy); else ctx.lineTo(i + 5, base + dy);
      }
      ctx.stroke(); ctx.fillStyle = col; ctx.font = 'bold 30px monospace'; ctx.fillText(value, 184, base+10);
    });
    ctx.fillStyle = '#cfdfd0'; ctx.font='11px monospace'; ctx.fillText('NIBP  118/76 (89)', 7, 172);
  }, .98, .28);
}

function vital(p, x, y, z, width = .76, yaw = 0, standby = false) {
  const u = node(p, x, y, z, yaw), h = width * .77;
  roundBox(u, 0, 0, 0, width, h, .12, .045, dark);
  const status = standby ? canvasMaterial('monitor-standby',192,128,(ctx,w,h)=>{
    ctx.fillStyle='#091b22';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#738d8b';ctx.fillRect(16,43,w-32,1);
    ctx.font='14px monospace';ctx.fillText('STANDBY',18,74);
    ctx.fillStyle='#52877d';ctx.fillRect(16,94,23,3);
  },.46) : vitalsMaterial();
  panel(u, -.008, .014, .0615, width * .89, h * .83, status);
  for (let k = 0; k < 3; k++) box(u, width * .17 + k * .039, -h * .444, .062, .021, .009, .008, k === 2 ? ink(0x7bffaf) : steel);
  return u;
}

function iv(p, x, z) {
  const g = node(p, x, 0, z);
  for(let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5, X = Math.cos(a) * .22, Z = Math.sin(a) * .22;
    rod(g, [0,.22,0], [X,.08,Z], .018, steel);
    ellipsoid(g, X,.049,Z, .04,.04,.04, rubber);
  }
  cyl(g, 0, .98, 0, .018, .024, 1.52, inox, 8);
  cyl(g, 0, 1.64, 0, .011, .011, .60, inox, 8);
  rod(g, [-.14,1.98,0], [0,1.93,0], .012, inox);
  rod(g, [0,1.93,0], [.14,1.98,0], .012, inox);
  roundBox(g, .105, 1.78, .004, .12,.26,.075, .03, paint(0xc7ddcf,.08,.31,.14));
  box(g, .107, 1.78,.044,.082,.08,.006,white);
  rod(g, [.10,1.65,.004],[.11,1.10,.03], .006, paint(0xe0dbbc));
  roundBox(g, .03, 1.06, .05, .16,.17,.10,.018, white);
  box(g,.03,1.09,.102,.10,.06,.014,ink(0x80b8c4));
}

// The fabric follows the mattress edge, shoulders, knees and feet. Its side seams
// drop below the rails, breaking up the otherwise straight outline of the bed.
function drapedCover(parent, width, start, length, base, mat, occupied = true) {
  const xs = 26, zs = 26, vertices=[], indices=[], uv=[], tint=[];
  for (let iz=0; iz<=zs; iz++) {
    const t=iz/zs, z=start+length*t;
    for (let ix=0; ix<=xs; ix++) {
      const u=ix/xs*2-1, x=u*width/2, side=Math.abs(u);
      const nearEdge=Math.max(0,(side-.79)/.21);
      const shoulder=.27*Math.exp(-Math.pow((t-.16)/.234,2)-Math.pow(u/.57,4));
      const hips=.175*Math.exp(-Math.pow((t-.49)/.28,2)-Math.pow(u/.48,4));
      const legs=.146*Math.exp(-Math.pow((t-.67)/.31,2)-Math.pow((side-.23)/.21,2));
      const feet=.123*Math.exp(-Math.pow((t-.92)/.103,2)-Math.pow((side-.17)/.205,2));
      const folds=.014*Math.sin(t*46+u*9+Math.sin(t*6)) + .015*Math.sin(u*20+t*6)*(1-.42*t);
      const edgeDrop=.138*nearEdge*nearEdge;
      const y=base+(occupied?shoulder+hips+legs+feet:.019)+folds-edgeDrop;
      vertices.push(x+.009*Math.sin(t*37)*side*side,y,z+.015*Math.sin(u*10+t*14));
      uv.push((u+1)/2,t);
      const hem=t<.066 ? 1.11 : (0.97+.024*Math.sin(t*11+u*4));
      tint.push(hem,hem,hem);
      if(ix<xs && iz<zs) {
        const a=iz*(xs+1)+ix, b=a+1,c=a+xs+1,d=c+1;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  g.setIndex(indices);g.computeVertexNormals();
  const textile=finish(mat.clone(),'weave');textile.vertexColors=true;textile.side=THREE.DoubleSide;
  mesh(parent,g,textile,0,0,0).userData.keep=true;
}

function bed(p, x, variant) {
  const z = -.38, g = node(p, x, 0, z);
  shade(p, x, z, 2.15, 3.6);
  for (const s of [-1,1]) {
    for (const f of [-1,1]) caster(g,.435*s,f*.835);
    box(g, .4*s, .245,0,.085,.096,1.75,steel);
    rod(g,[.35*s,.28,-.65],[.35*s,.59,.36],.046,steel);
    rod(g,[.35*s,.28,.65],[.35*s,.59,-.36],.046,steel);
  }
  roundBox(g,0,.634,0,1.15,.14,2.48,.08,pale);
  roundBox(g,0,.755,0,1.10,.175,2.39,.085,paint(0xe3e0cf,.0,.85,.10));
  const bedding = variant % 2 ? paint(0x719eb0,0,.92,.12) : paint(0x7ea9a6,0,.9,.13);
  drapedCover(g,1.14,-.56,1.72,.861,bedding,variant!==1);
  const pillow = roundBox(g,0,.897,-.87,.72,.184,.45,.079,paint(0xe6e6d7,0,.9,.09));
  pillow.rotation.x = -.09;
  for (const f of [-1,1]) {
    box(g, 0,.799,f*1.21,1.12,.235,.075,white);
    roundBox(g,0,.945,f*1.21,1.14,.086,.091,.04,teal);
    box(g,0,.82,f*1.253,.38,.081,.011,variant%2 ? navy : teal);
  }
  for (const s of [-1,1]) {
    for (const az of [-.62,.52]) {
      const side = s*.579;
      for (const dz of [-.22,.22]) rod(g,[side,.67,az+dz],[side,.940,az+dz],.025,inox);
      roundBox(g,side,.956,az,.087,.121,.63,.043,white);
      box(g,side+s*.044,.961,az,.012,.045,.39,pale);
    }
  }
}

function wardLevel(p) {
  floor(p,-6.19,-.98,8.94,7.49,0x93a7a2,21);
  floor(p,6.19,-.98,8.94,7.49,0x93a7a2,21);
  const laminate = finish(paint(0x9c9984,.04,.47,.085),'wood');
  const endwall = finish(paint(0xa4aba1,.035,.66,.10),'paint');
  const wallTeal = finish(paint(0x819794,.035,.68,.085),'paint');
  [-8,-3.55,3.55,8].forEach((x,i) => {
    const z = -2.76;
    box(p,x,1.5,z,4.28,3,.11,i%2 ? endwall : wallTeal);
    box(p,x,.09,z+.072,4.26,.16,.055,teal);
    box(p,x,.99,z+.066,4.19,.06,.066,pale);
    box(p,x,1.52,z+.111,3.22,.47,.11,laminate);
    box(p,x,1.75,z+.13,3.23,.045,.15,steel);
    box(p,x,1.66,z+.161,2.56,.058,.025,light);
    for(let j = 0; j < 5; j++) {
      box(p, x-.65+j*.28,1.485,z+.175,.18,.115,.015,white);
      box(p, x-.65+j*.28,1.49,z+.185,.07,.046,.006,j < 2 ? dark : j === 3 ? ink(0xc19b48) : teal);
    }
    vital(p,x+1.05,1.97,z+.31,.79,-.09,i===1);
    rod(p,[x+1.08,1.65,z+.22],[x+1.04,1.78,z+.33],.022,steel);
    sign(p,x-1.45,2.18,z+.063,.54,.28,''+(301+i),'#345a62');
    bed(p,x,i);
    drawerUnit(p,x+1.0,-1.81,.64,.55,.72,2,i%2 ? oak : pale);
    box(p,x+1.0,.77,-1.80,.28,.045,.20,i%2 ? teal : oak);
    iv(p,x-.92,-1.32);
    if (i===0 || i===3) {
      const visitorChair=node(p,x-1.24,0,.61,-Math.PI*.34);
      chair(visitorChair,0,0,0);
      roundBox(visitorChair,0,.48,.015,.43,.05,.36,.023,navy);
    }
    if(i===0 || i===2) {
      cup(p,x+.81,.765,-1.73);
      cyl(p,x+1.17,.915,-1.86,.085,.10,.29,glass,12);
      cyl(p,x+1.17,1.08,-1.86,.069,.076,.044,white,12);
    }
    // Thin pleated curtains stow against their ceiling tracks at the head of each bed.
    const X = x-1.55;
    box(p,X,3.047,-.44,.055,.045,3.91,steel);
    const run=i===3 ? 1.32 : .81;
    const curtainZ=i===3 ? -.60 : -1.67;
    const g = new THREE.PlaneGeometry(run,1.97,32,1);
    const a = g.attributes.position;
    for(let j = 0; j < a.count; j++) {
      const u = a.getX(j);
      a.setZ(j,.084*Math.sin((u+run/2)/run*7.5*Math.PI*2));
    }
    g.computeVertexNormals();
    const mat = i%2 ? paint(0x88a8a5,.01,.88,.12) : paint(0x759c9e,.01,.88,.12);
    mat.side=THREE.DoubleSide;
    const pleat = mesh(p,g,mat,X,1.74,curtainZ); pleat.rotation.y=Math.PI/2;
    for(let k=0;k<5;k++) box(p,X,2.854,curtainZ+run*.40-k*run*.2,.009,.248,.012,steel);
  });
  const stand=node(p,-2.52,0,1.23,-.19);
  for(const a of [0,Math.PI*.67,Math.PI*1.33]){
    const xx=Math.cos(a)*.23, zz=Math.sin(a)*.23;
    rod(stand,[0,.20,0],[xx,.10,zz],.031,steel);ellipsoid(stand,xx,.072,zz,.051,.056,.04,rubber);
  }
  cyl(stand,0,.64,0,.025,.037,1.02,inox,10);
  box(stand,0,1.17,0,.18,.11,.11,dark);
  vital(stand,0,1.28,.07,.61,-.21,true);
  roundBox(stand,0,.846,.092,.34,.055,.22,.015,pale);
  for(const x of [-5.77,5.77]) {
    box(p,x,1.49,-3.00,.095,2.98,3.12,endwall);
    box(p,x,.50,-2.96,.122,.042,3.15,pale);
    box(p,x,.13,-2.96,.13,.17,3.16,teal);
  }
}

function surgicalLamp(p, pivot, elbow, center, angle) {
  const g=node(p, ...pivot);
  cyl(g,0,-.055,0,.17,.145,.11,pale);
  cyl(g,0,-.20,0,.05,.05,.26,steel);
  const start = [pivot[0],pivot[1]-.32,pivot[2]];
  rod(p,start,elbow,.085,porcelain,10);
  ellipsoid(p,...elbow,.14,.12,.14,white);
  const joint = [center[0]-.27,center[1]+.27,center[2]-.08];
  rod(p,elbow,joint,.065,porcelain,10);
  rod(p,joint,center,.047,steel);
  const head=node(p,...center);
  head.rotation.x=angle; head.rotation.z=center[0]<-6.3?.36:-.29;
  // A spun aluminum rear shell and a dark recessed optical face keep the
  // small, intense emitters legible in the lit operating theatre.
  const profile=[[.001,.19],[.13,.19],[.26,.155],[.42,.106],[.54,.052],[.578,.012],[.58,-.034],[.561,-.056],[.528,-.052]];
  const shell=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),42);
  const pearl=paint(0x9baca9,.54,.27,.018), bezel=paint(0x25313a,.86,.25,.014);
  mesh(head,shell,pearl,0,0,0);
  cyl(head,0,-.038,0,.552,.549,.028,bezel,40);
  function ring(x,y,z,r,t,material) {
    const key='ring'+[r,t].join('/');
    if(!geometry.has(key))geometry.set(key,new THREE.TorusGeometry(r,t,6,36));
    const m=mesh(head,geometry.get(key),material,x,y,z);
    m.rotation.x=Math.PI/2; return m;
  }
  ring(0,-.057,0,.555,.016,inox);
  ring(0,-.051,0,.465,.011,bezel);
  for(let j=0;j<6;j++) {
    const a=j*Math.PI/3+.18, X=.344*Math.cos(a), Z=.344*Math.sin(a);
    cyl(head,X,-.059,Z,.140,.143,.031,bezel,18);
    ring(X,-.078,Z,.130,.009,inox);
    for(let k=0;k<3;k++) {
      const b=k*Math.PI*2/3+a,dx=X+.065*Math.cos(b),dz=Z+.065*Math.sin(b);
      const reflector=paint(0xa2b8b9,.83,.18,.03);
      cyl(head,dx,-.078,dz,.059,.058,.013,reflector,12);
      cyl(head,dx,-.087,dz,.045,.035,.014,ink(k===1?0xfff2db:0xd5f5fc,1.54),12);
      cyl(head,dx,-.097,dz,.020,.021,.006,ink(0xffffff,2.8),12);
    }
    const sx=.487*Math.cos(a+.28),sz=.487*Math.sin(a+.28);
    cyl(head,sx,-.061,sz,.015,.016,.014,steel,7);
  }
  const grip=paint(0x277472,.03,.68,.04);
  cyl(head,0,-.067,0,.119,.109,.065,bezel,20);
  cyl(head,0,-.111,0,.08,.064,.077,grip,16);
  cyl(head,0,-.188,0,.05,.054,.136,grip,12);
  for(const yy of [-.153,-.177,-.201,-.225])cyl(head,0,yy,0,.055,.055,.009,navy,12);
  for(const side of [-1,1]) {
    const path=new THREE.CatmullRomCurve3([
      new THREE.Vector3(side*.44,.06,-.25),new THREE.Vector3(side*.59,.10,-.23),
      new THREE.Vector3(side*.634,.098,0),new THREE.Vector3(side*.59,.088,.23),
      new THREE.Vector3(side*.44,.04,.25)]);
    mesh(head,new THREE.TubeGeometry(path,15,.024,7,false),pearl,0,0,0);
  }
}

function trolley(p,x,z,kind=0) {
  const a=node(p,x,0,z,kind?-.14:.16);
  const frame=finish(paint(0x718182,.86,.24,.014),'brush'), rim=paint(0x4b5e63,.83,.27,.012);
  for(const s of [-1,1]) for(const f of [-1,1]) {
    caster(a,.37*s,.245*f);
    rod(a,[.37*s,.17,.245*f],[.37*s,.98,.245*f],.018,frame);
  }
  for(const h of [.27,.87]) {
    roundBox(a,0,h,0,.85,.035,.59,.009,frame);
    for (const f of [-1,1]) box(a,0,h+.032,.285*f,.83,.044,.017,rim);
    for (const f of [-1,1]) box(a,.405*f,h+.031,0,.016,.045,.56,rim);
  }
  rod(a,[-.37,.975,-.245],[.37,.975,-.245],.019,frame);
  for(const zEnd of [-.245,.245])rod(a,[.37,.975,zEnd],[.48,.994,zEnd*.89],.015,frame);
  rod(a,[.48,.994,-.219],[.48,.994,.219],.021,navy);
  if(kind) {
    // Hemostats and scissors with open finger rings rest on a sterile field.
    const wrap=paint(0x467d7d,.015,.91,.04);
    box(a,-.05,.90,-.014,.60,.019,.45,wrap).rotation.y=-.045;
    const loopGeo=geometry.get('forceps')||new THREE.TorusGeometry(.030,.0055,5,12);
    geometry.set('forceps',loopGeo);
    for(let j=0;j<3;j++) {
      const f=node(a,-.23+j*.135,.916,.12,.08+.06*j);
      for(const side of [-1,1]) {
        const m=mesh(f,loopGeo,inox,.030*side,0,0);m.rotation.x=Math.PI/2;m.scale.y=1.20;
        rod(f,[side*.024,.003,-.027],[side*-.004,.004,-.145],.007,inox);
        rod(f,[side*-.004,.004,-.145],[side*-.026,.006,-.253],.005,inox);
      }
      cyl(f,0,.010,-.138,.010,.010,.009,frame,7);
    }
    box(a,.248,.928,-.07,.080,.038,.232,pale).rotation.y=-.14;
    for(let i=0;i<3;i++)box(a,-.13,.320+i*.042,.01,.36,.037,.27,white);
  }else{
    // A kidney-shaped basin has a cut-in waist and rolled lip.
    const ring=[],points=[],indices=[];
    for(let i=0;i<=34;i++){
      const u=i/34*Math.PI*2, cx=Math.cos(u),sz=Math.sin(u);
      ring.push([.235*cx,.15*sz-.065*Math.exp(-cx*cx*10)*Math.max(0,sz)]);
    }
    for(const [scale,h] of [[.46,-.040],[.74,-.038],[.9,.0],[1,.066],[1.04,.071],[1,.079],[.962,.069],[.69,-.014],[.04,-.020]])
      for(const [rx,rz] of ring)points.push(rx*scale,h,rz*scale);
    for(let i=0;i<8;i++)for(let j=0;j<34;j++){
      const k=i*35+j;indices.push(k,k+35,k+1,k+1,k+35,k+36);
    }
    const basin=new THREE.BufferGeometry();basin.setIndex(indices);basin.setAttribute('position',new THREE.Float32BufferAttribute(points,3));basin.computeVertexNormals();
    const bowlMat=paint(0x829497,.9,.19,0);bowlMat.side=THREE.DoubleSide;
    mesh(a,basin,bowlMat,-.09,.93,.07);
    for(let j=0;j<2;j++) {
      cyl(a,.23,.995+j*.013,-.08+j*.13,.042,.044,.214,j?glass:paint(0x906f50,.12,.25,.05),12);
      cyl(a,.23,1.115+j*.013,-.08+j*.13,.031,.031,.033,j?teal:dark,12);
    }
    for(let j=0;j<2;j++) {
      roundBox(a,-.08,.336+j*.066,0,.43,.060,.31,.013,j?teal:navy);
      box(a,-.08,.342+j*.066,.158,.19,.028,.006,pale);
    }
  }
  return a;
}

function xray(p,x,y,z) {
  const m=canvasMaterial('radiograph',180,126,(ctx,w,h)=>{
    ctx.fillStyle='#172b34'; ctx.fillRect(0,0,w,h);
    for(const x of [47,134]) {
      const glow=ctx.createRadialGradient(x,60,3,x,60,59);
      glow.addColorStop(0,'#89a4ab'); glow.addColorStop(.56,'#617d87'); glow.addColorStop(1,'#18343e');
      ctx.fillStyle=glow; ctx.fillRect(x-41,4,82,117);
      for(const s of [-1,1]) {
        ctx.beginPath(); ctx.ellipse(x+s*14,65,13,38,s*.12,0,Math.PI*2); ctx.fillStyle='#354f5b'; ctx.fill();
        ctx.strokeStyle='rgba(184,215,214,.65)'; ctx.lineWidth=1.2;
        for(let i=0;i<9;i++){
          ctx.beginPath(); ctx.moveTo(x+2*s,30+6.5*i);
          ctx.bezierCurveTo(x+s*8,28+6*i,x+s*31,28+7.6*i,x+s*26,41+6.5*i);
          ctx.stroke();
        }
      }
      ctx.strokeStyle='#a6bec1'; ctx.lineWidth=3; ctx.beginPath();ctx.moveTo(x,23);ctx.lineTo(x+1,108);ctx.stroke();
      ctx.fillStyle='#b8d8d7'; ctx.fillRect(x-35,10,5,3);
    }
  },.60);
  box(p,x,y,z,1.88,1.06,.08,white);
  panel(p,x,y,z+.042,1.79,.96,m);
}
function operatingRoom(p) {
  const wall=finish(paint(0x6a9091,.045,.50,.085),'paint');
  floor(p,-6.19,-.98,8.94,7.49,0x7faba9,32,.93,.14);
  box(p,-6.19,1.51,-4.64,8.89,3.02,.12,wall);
  // Flush anti-microbial panels have lightly visible joints and stainless crash rails.
  for(let i=0;i<7;i++) {
    box(p,-10.51+i*1.38,1.50,-4.566,.013,2.94,.012,teal);
  }
  for(const h of [.12,.95,2.34]) box(p,-6.19,h,-4.562,8.85,h<.2?.17:.022,.019,teal);
  for(let j=0;j<3;j++) {
    const x=-9.63+j*1.08;
    drawerUnit(p,x,-4.10,1.07,.71,.90,3,paint(0x96acaa,.28,.45,.13));
    box(p,x,2.18,-4.29,1.04,.72,.46,white);
    box(p,x,2.18,-4.049,.96,.62,.022,pale);
    box(p,x,2.18,-4.032,.86,.50,.015,glass);
    handle(p,x+.34,2.03,-4.005,.104);
  }
  xray(p,-5.62,1.72,-4.49);
  sign(p,-3.30,2.38,-4.57,1.68,.40,'THEATRE 01','#356d74');
  // Anesthetic cart, gas cylinders, vaporizer bottles and breathing circuit.
  const workingBay=node(p,0,0,1.05);
  const cart=node(workingBay,-4.38,0,-2.04,-.12);
  for(const s of [-1,1]) for(const f of [-1,1]) caster(cart,s*.39,f*.27);
  roundBox(cart,0,.61,0,.92,.81,.63,.05,white);
  box(cart,0,.92,.34,.82,.10,.21,steel);
  for(let i=0;i<3;i++) {box(cart,-.02,.40+i*.154,.33,.62,.13,.023,pale);handle(cart,-.02,.419+i*.154,.36,.24);}
  box(cart,0,1.16,-.07,.81,.38,.34,pale);
  for(let i=0;i<3;i++){
    cyl(cart,-.25+i*.23,1.42,-.03,.078,.078,.22,i===0 ? teal : inox);
    cyl(cart,-.25+i*.23,1.55,-.03,.05,.05,.045,i===0 ? ink(0x75c0d4) : ink(0xecbc60));
  }
  box(cart,.12,1.43,-.22,.07,.57,.06,dark);
  vital(cart,.12,1.83,-.18,.85);
  for(const s of [-1,1]){
    cyl(cart,s*.48,.55,-.12,.099,.108,.70,s===1 ? teal : steel);
    ellipsoid(cart,s*.48,.91,-.12,.096,.09,.096,white);
  }
  for (let j=0;j<2;j++) {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.36+j*.10,1.14,.24),
      new THREE.Vector3(-.64+j*.08,.75,.56),
      new THREE.Vector3(-.68+j*.10,.56,.42),
      new THREE.Vector3(-.57+j*.11,.98,.13)]);
    mesh(cart,new THREE.TubeGeometry(c,15,.024,6,false),j?steel:pale,0,0,0);
  }
  // Recessed control panel, flow indicators, paired hose collars and manual bag.
  const control=canvasMaterial('anesthesia-controls',256,112,(ctx,w,h)=>{
    ctx.fillStyle='#263a40';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#adc7c5';ctx.font='bold 10px Arial';ctx.fillText('GAS DELIVERY',9,17);
    for(let i=0;i<3;i++){
      const x=13+i*46;
      ctx.fillStyle=['#86b8d5','#cba55c','#85b395'][i];ctx.fillRect(x,26,21,6);
      ctx.fillStyle='#10272b';ctx.fillRect(x,37,29,53);
      ctx.fillStyle='#88c0ae';ctx.fillRect(x+7,72-i*6,9,14+i*6);
      ctx.fillStyle='#b1ccbf';ctx.fillRect(x+21,44,3,1);ctx.fillRect(x+21,63,3,1);
    }
    ctx.fillStyle='#91b4ae';ctx.font='18px monospace';ctx.fillText('5.2',162,53);
    ctx.font='10px Arial';ctx.fillText('L/MIN',164,80);
  },.46);
  panel(cart,0,1.16,.105,.67,.269,control);
  for(let j=0;j<3;j++){
    const h=cyl(cart,-.245+j*.205,1.02,.123,.029,.029,.034,dark,10);h.rotation.x=Math.PI/2;
    box(cart,-.245+j*.205,1.029,.142,.007,.019,.007,white);
  }
  for(const s of [-1,1]){
    const o=cyl(cart,s*.216,.95,.472,.044,.044,.039,navy,12);o.rotation.x=Math.PI/2;
  }
  box(cart,0,.33,.349,.46,.043,.022,navy); box(cart,-.20,.82,.344,.27,.065,.022,teal);
  cyl(cart,.496,.76,.20,.099,.089,.31,glass,12);
  cyl(cart,.496,.929,.20,.110,.110,.035,navy,12);
  ellipsoid(cart,-.533,.698,.22,.09,.20,.071,paint(0x4b8074,.02,.49,.03));
  const table=node(workingBay,-6.3,0,-.58);
  shade(workingBay,-6.3,-.58,2.15,3.5);
  roundBox(table,0,.146,0,.80,.23,1.43,.095,steel);
  roundBox(table,0,.42,0,.43,.39,.54,.052,white);
  box(table,0,.67,0,.36,.24,.46,inox);
  for(let i=0;i<6;i++)box(table,0,.352+i*.05,0,.45,.017,.555,paint(0x3c5055,.46,.33,.022));
  box(table,.20,.795,.57,.175,.091,.30,steel);
  const pedal=roundBox(table,.41,.116,.45,.146,.051,.25,.014,rubber);pedal.rotation.x=-.16;
  for(const s of [-1,1]) {
    const joint=cyl(table,s*.206,.742,-.08,.088,.088,.050,steel,16);joint.rotation.z=Math.PI/2;
  }
  roundBox(table,0,.81,0,.86,.14,2.31,.049,inox);
  roundBox(table,0,.899,0,.81,.11,2.24,.048,navy);
  roundBox(table,0,.967,-.90,.52,.092,.37,.04,navy);
  drapedCover(table,1.01,-.55,1.72,.955,paint(0x297f7b,.02,.85,.16));
  for(const s of [-1,1]){
    rod(table,[s*.44,.834,-.68],[s*.67,.834,-.42],.027,inox);
    roundBox(table,s*.65,.878,-.40,.22,.062,.48,.025,navy);
  }
  surgicalLamp(workingBay,[-7.83,3.115,-1.95],[-7.05,2.69,-1.89],[-7.16,2.16,.52],-.61);
  surgicalLamp(workingBay,[-5.16,3.115,-2.20],[-5.22,2.88,-.90],[-5.31,2.19,1.0],-.79);
  trolley(workingBay,-8.57,.28); trolley(workingBay,-4.03,1.28,1);
  box(p,-9.87,1.55,-1.30,.06,2.89,5.01,wall);
  box(p,-9.825,1.02,-1.31,.035,.085,4.92,steel);
  // A stainless scrub station mounts against the side wall and leaves the
  // instrument trolley a free path between the cabinet and the operating table.
  const sink=node(p,-9.813,0,-1.32,Math.PI/2);
  box(sink,0,.91,.24,1.28,.20,.48,steel);
  box(sink,0,1.0,.25,1.09,.023,.35,paint(0x536c71,.88,.19,.01));
  for(const side of [-1,1]) {
    box(sink,side*.614,1.03,.23,.04,.079,.49,inox);
    rod(sink,[side*.46,.80,.31],[side*.46,.57,.06],.024,steel);
  }
  box(sink,0,1.14,.032,1.23,.29,.035,inox);
  for(const x of [-.31,.31]){
    const path=new THREE.CatmullRomCurve3([
      new THREE.Vector3(x,1.13,.071),new THREE.Vector3(x,1.28,.08),
      new THREE.Vector3(x,1.31,.17),new THREE.Vector3(x,1.24,.22)]);
    mesh(sink,new THREE.TubeGeometry(path,9,.017,6,false),inox,0,0,0);
  }
  roundBox(sink,-.44,1.63,.114,.183,.34,.18,.025,pale);
  box(sink,-.44,1.63,.210,.09,.11,.012,glass);
  box(sink,-.44,1.446,.139,.076,.049,.075,dark);
  box(sink,.41,1.69,.085,.31,.28,.13,steel);
  box(sink,.41,1.521,.137,.166,.10,.017,white);
  // The terminal filter and linear return slot are shallow, flush ceiling fittings.
  const vent=paint(0x56676a,.65,.35,.035);
  for(const [xx,zz,w,d] of [[-7.65,-.56,1.19,.69],[-3.93,.83,1.16,.50],[-8.88,1.14,.63,.42]]) {
    box(p,xx,3.104,zz,w+.07,.054,d+.07,steel);
    box(p,xx,3.071,zz,w,.012,d,vent);
    for(let i=0;i<8;i++)box(p,xx,3.059,zz-d*.44+i*d*.126,w*.92,.016,.018,steel);
  }
  for(const xx of [-9.10,-2.92]){
    cyl(p,xx,3.093,.01,.104,.092,.064,white,16);
    cyl(p,xx,3.045,.01,.039,.058,.037,steel,12);
  }
  // Glazed scrub doors and sterile supply to the rear right.
  box(p,-2.54,1.16,-4.52,1.47,2.32,.12,steel);
  for(const i of [-1,1]) {
    box(p,-2.54+i*.359,1.11,-4.443,.691,2.17,.036,pale);
    roundBox(p,-2.54+i*.29,1.68,-4.406,.39,.48,.042,.04,dark);
    roundBox(p,-2.54+i*.29,1.68,-4.378,.32,.405,.01,.023,glass);
    box(p,-2.54+i*.359,.35,-4.417,.65,.44,.014,inox);
  }
}

function chair(p,x,z,yaw=0,waiting=false) {
  const a=node(p,x,0,z,yaw);
  const fabric=waiting?navy:oak;
  if(!waiting) {
    for(const s of [-1,1]) for(const f of [-1,1])
      rod(a,[s*.205,.035,f*.204],[s*.156,.431,f*.152],.023,dark);
  }
  const shell=roundBox(a,0,.426,.006,waiting?.73:.47,.09,waiting?.54:.42,.044,fabric);
  shell.rotation.x=.025;
  const back=roundBox(a,0,waiting?.729:.715,waiting?-.23:-.172,waiting?.715:.46,waiting?.52:.39,.085,.041,fabric);
  back.rotation.x=-.125;
  if(waiting) {
    roundBox(a,0,.474,.029,.64,.063,.43,.035,paint(0x476a76,.03,.72,.10));
    for(const s of [-1,1]) {
      rod(a,[s*.348,.44,.13],[s*.348,.68,.13],.014,inox);
      rod(a,[s*.348,.68,.13],[s*.348,.68,-.17],.024,steel);
    }
  }
}

function cup(p,x,y,z,m=porcelain) {
  cyl(p,x,y+.058,z,.055,.045,.116,m,12);
  cyl(p,x,y+.117,z,.044,.044,.004,paint(0x4c3528),12);
  const geom = geometry.get('cupHandle') || new THREE.TorusGeometry(.030,.008,5,9);
  geometry.set('cupHandle',geom); mesh(p,geom,m,x+.055,y+.067,z);
}

function planter(p,x,z,scale=1) {
  const a=node(p,x,0,z); a.scale.setScalar(scale);
  cyl(a,0,.259,0,.27,.207,.48,paint(0x8c9691,.05,.64,.09),16);
  cyl(a,0,.503,0,.252,.252,.013,paint(0x3b3730),16);
  const greens=[paint(0x506c53,0,.85,.15),paint(0x748962,0,.83,.15),paint(0x3e6050,0,.79,.15)];
  for(let i=0;i<13;i++){
    const k=i*2.39996, len=.39+(i%4)*.080, end=[Math.cos(k)*len*.54,.72+len*.72+(.05*(i%3)),Math.sin(k)*len*.54];
    rod(a,[0,.51,0],end,.008,greens[i%3]);
    const o=ellipsoid(a,end[0]*.84,end[1]-.12,end[2]*.84,.053,.212,.023,greens[i%3]);
    o.rotation.set(.47*Math.sin(k),k,-.47*Math.cos(k));
  }
}

function cafe(p) {
  const tan=paint(0xaf956f,.02,.65,.19);
  floor(p,6.19,-.98,8.96,7.49,0xb2a78e,51,.82,.14);
  box(p,6.19,1.53,-4.64,8.95,3.06,.12,tan);
  box(p,6.12,2.14,-4.565,8.71,.60,.037,paint(0x354b48,.04,.52,.15));
  sign(p,3.85,2.12,-4.539,3.47,.44,'CAFETERIA','#374d49','#f3ddaf');
  for(let i=0;i<3;i++) sign(p,6.58+i*1.35,2.14,-4.536,1.23,.42,['COFFEE','KITCHEN','BAKERY'][i],'#2d413f','#f3dec1',['ESPRESSO    3.50','SOUP    5.00','SOURDOUGH'][i]);
  const backsplash=canvasMaterial('glazed-tile',256,128,(ctx,w,h)=>{
    ctx.fillStyle='#a5a48e';ctx.fillRect(0,0,w,h);
    for(let row=0;row<3;row++)for(let col=-1;col<5;col++) {
      const xx=col*64+(row%2)*32, yy=row*42;
      ctx.fillStyle=(row+col)%3===0?'#bcbba5':'#c5c3ad';
      ctx.fillRect(xx+1,yy+1,62,40);
      ctx.fillStyle='#d5d3bf';ctx.fillRect(xx+2,yy+2,60,1);
    }
  },.055,.23);
  panel(p,5.51,1.35,-4.571,6.53,.82,backsplash);
  box(p,3.11,1.43,-4.36,1.72,.039,.34,steel);
  for(let k=0;k<4;k++) {
    const x=2.55+k*.34;
    cyl(p,x,1.56,-4.35,.091,.091,.20,k%2?glass:porcelain,13);
    cyl(p,x,1.67,-4.35,.093,.093,.023,steel,13);
  }
  // Coffee service and a glazed hot food line along the kitchen wall.
  box(p,5.44,.53,-3.52,6.81,1.01,1.04,oak);
  box(p,5.44,.083,-3.52,6.80,.14,1.05,dark);
  box(p,5.44,1.06,-3.52,6.96,.10,1.10,porcelain);
  for(let i=0;i<23;i++) box(p,2.137+i*.301,.55,-2.991,.015,.81,.012,tan);
  box(p,5.41,.946,-2.976,6.67,.031,.025,warm);
  for(const x of [3.52,5.93]){
    rod(p,[x,1.12,-3.09],[x,1.69,-3.27],.03,steel);
    rod(p,[x,1.69,-3.27],[x,1.69,-3.75],.021,steel);
  }
  box(p,4.72,1.69,-3.51,2.56,.055,.56,inox);
  box(p,4.72,1.65,-3.29,2.45,.018,.06,warm);
  for(let i=0;i<3;i++) {
    roundBox(p,3.83+i*.85,1.13,-3.43,.63,.055,.41,.025,steel);
    roundBox(p,3.83+i*.85,1.16,-3.43,.52,.045,.31,.022,paint([0x9f6e45,0xac925e,0x7d9061][i],0,.74,.12));
  }
  const machine=node(p,7.21,1.11,-3.58);
  roundBox(machine,0,.22,0,.87,.44,.48,.045,dark);
  box(machine,0,.29,.24,.79,.18,.062,inox);
  for(const s of [-1,1]) {
    cyl(machine,s*.19,.166,.275,.044,.057,.14,steel);
    rod(machine,[s*.19,.16,.277],[s*.19+.115,.18,.369],.018,black);
    cup(machine,s*.19,.01,.25);
  }
  for(let i=0;i<3;i++) {
    cyl(p,8.02+i*.14,1.21,-3.44,.056,.042,.20,porcelain,9);
    cyl(p,8.02+i*.14,1.32,-3.44,.061,.061,.025,porcelain,9);
  }
  // Chilled drinks case: lit interior shelf labels and two rows of bottles.
  const fridge=node(p,9.65,0,-3.72);
  roundBox(fridge,0,1.02,0,1.09,1.98,.77,.052,dark);
  box(fridge,0,1.11,.398,.92,1.52,.022,black);
  for(const cx of [-.423,.423])box(fridge,cx,1.14,.413,.016,1.40,.015,light);
  for(let r=0;r<3;r++) {
    const y=.50+r*.43;
    box(fridge,0,y,.438,.82,.029,.18,steel);
    for(let j=0;j<5;j++) {
      const x=-.30+j*.151;
      const m=[teal,pale,paint(0xb68b55,.07,.34,.14),paint(0x9a725c,.07,.39,.13)][(r+j)%4];
      cyl(fridge,x,y+.113,.46,.052,.051,.190,m,8);
      cyl(fridge,x,y+.227,.46,.027,.047,.038,m,8);
      cyl(fridge,x,y+.259,.46,.028,.028,.029,white,8);
      cyl(fridge,x,y+.106,.46,.053,.053,.058,pale,8);
    }
  }
  sign(fridge,0,1.83,.391,.84,.143,'COLD DRINKS','#385556');
  // Walnut tables have cast-iron pedestal bases, trays and everyday clutter.
  for(const [j,x] of [4.55,7.95].entries()) {
    const z=-.18, a=node(p,x,0,z);
    shade(p,x,z,2.14,2.25,.28);
    cyl(a,0,.078,0,.33,.38,.075,dark);
    cyl(a,0,.405,0,.050,.066,.64,dark);
    cyl(a,0,.759,0,.71,.70,.071,oak,32);
    cyl(a,0,.796,0,.698,.698,.009,tan,32);
    roundBox(a,-.25,.821,.06,.43,.032,.29,.02,teal).rotation.y=.12;
    cyl(a,-.24,.849,.025,.115,.105,.028,porcelain);
    cup(a,-.04,.803,.37); cup(a,.30,.803,-.17);
    box(a,.07,.90,-.02,.14,.21,.075,steel);
    box(a,.07,.95,.023,.108,.085,.014,porcelain);
    chair(p,x,.7,Math.PI); chair(p,x,-1.05,0);
    chair(p,x+(j? .90:-.9),z,j ? -Math.PI/2:Math.PI/2);
    const v=node(p,x,3.11,z-.20);
    cyl(v,0,-.24,0,.009,.009,.48,dark,7);
    cyl(v,0,-.54,0,.072,.30,.21,paint(0x8e7050,.37,.36,.10),24);
    cyl(v,0,-.652,0,.273,.274,.015,warm,24);
  }
  const cart=node(p,2.37,0,1.57,.25);
  for(const sx of [-1,1])for(const sz of [-1,1])caster(cart,sx*.26,sz*.17);
  roundBox(cart,0,.44,0,.69,.49,.46,.027,oak);
  box(cart,0,.704,0,.73,.055,.49,steel);
  box(cart,0,.475,.239,.59,.36,.022,paint(0x554b43,.04,.55,.04));
  for(let j=0;j<4;j++){cyl(cart,.14,.741+j*.018,.01,.107,.103,.023,white,14);}
  cyl(cart,-.15,.93,0,.074,.101,.38,inox,14); cyl(cart,-.15,1.138,0,.073,.060,.045,black);
  rod(cart,[-.244,1.087,0],[-.266,.914,0],.013,dark);
  planter(p,10.08,-1.83,.93);
}

function officeScreen(p,x,z,yaw=0) {
  const a=node(p,x,1.00,z,yaw);
  box(a,0,.033,0,.25,.025,.16,dark); box(a,0,.136,0,.052,.22,.048,steel);
  roundBox(a,0,.321,0,.59,.337,.043,.021,black);
  // The screen faces the receptionist. Vents, a cable and a hinge face the waiting area.
  box(a,0,.334,-.025,.54,.282,.008,glass);
  for(let j=0;j<5;j++) box(a,.153,.298+j*.015,.027,.11,.004,.005,dark);
  rod(a,[.03,.233,.023],[.079,.059,.058],.006,rubber);
}

function framedNotice(p,x,y,z) {
  const m=canvasMaterial('public-notices',340,200,(ctx,w,h)=>{
    ctx.fillStyle='#8c816d';ctx.fillRect(0,0,w,h);
    const papers=[[14,15,71,125,'#dddcc9'],[100,32,61,104,'#a8c7c5'],[172,17,82,116,'#e4d9ba'],[259,51,61,99,'#dcdccf'],[96,145,107,36,'#bdc4b9']];
    for(const [x,y,w,h,s] of papers){
      ctx.fillStyle=s;ctx.fillRect(x,y,w,h);ctx.fillStyle='#4e6264';ctx.fillRect(x+w*.08,y+h*.10,w*.58,h*.06);
      for(let i=0;i<5;i++)ctx.fillRect(x+w*.1,y+h*(.31+i*.107),w*(i%2?.65:.77),1.5);
      ctx.fillStyle='#9b483c';ctx.fillRect(x+w*.48,y+2,3,3);
    }
  },.15);
  box(p,x,y,z,1.46,.91,.056,oak); panel(p,x,y,z+.029,1.38,.83,m);
}

function welcome(p) {
  floor(p,-6.17,-.98,8.98,7.5,0x9fafa9,67);
  floor(p,6.17,-.98,8.98,7.5,0xaebbb5,77);
  const back=paint(0xa3b4af,.025,.7,.13);
  const green=paint(0x628082,.02,.67,.15);
  box(p,-6.20,1.50,-4.65,8.94,3.0,.11,back);
  box(p,6.20,1.50,-4.65,8.94,3,.11,back);
  box(p,-6.20,1.39,-4.576,8.89,.27,.027,green);
  box(p,6.20,1.39,-4.576,8.89,.27,.027,green);
  for(const cx of [-10.03,-3.04]) {
    box(p,cx,1.19,-4.52,1.23,2.38,.12,steel);
    box(p,cx,1.15,-4.445,1.115,2.28,.052,pale);
    roundBox(p,cx,1.71,-4.403,.38,.53,.023,.02,dark);
    box(p,cx,1.71,-4.387,.32,.47,.009,glass);
    box(p,cx,.30,-4.403,1.04,.42,.018,inox);
    handle(p,cx+.37,1.01,-4.397,.14);
  }
  // A lowered desk at the left and a durable transaction ledge at the main counter.
  const X=-6.44,Z=-.425;
  roundBox(p,X,.50,Z,5.92,.99,.79,.071,pale);
  roundBox(p,X,.966,Z,6.01,.108,.83,.048,porcelain);
  box(p,X,.156,Z+.40,5.77,.16,.029,dark);
  box(p,X,.60,Z+.407,5.68,.63,.031,green);
  box(p,X,.795,Z+.431,5.52,.027,.027,light);
  sign(p,X,.566,Z+.428,2.95,.31,'RECEPTION','#577376','#f4eee0');
  for(const x of [-5.65,-7.9]) officeScreen(p,x,Z-.05,x< -7?.10:-.13);
  box(p,-9.67,.75,Z,.65,.11,.80,white);box(p,-9.90,.34,Z,.09,.65,.74,pale);
  // Clinical work surface, wall cupboards, chart slots and desk supplies.
  for(let j=0;j<4;j++) {
    const xx=-8.90+j*1.33;
    drawerUnit(p,xx,-4.03,1.29,.71,.88,2);
    box(p,xx,.99,-4.14,.31,.22,.22,j%2?white:teal);
  }
  sign(p,-6.87,2.15,-4.583,3.74,.52,'EMERGENCY DEPT.','#437073','#e4ece0');
  framedNotice(p,-4.38,1.86,-4.57);
  const timepiece=canvasMaterial('clock',128,128,(ctx,w,h)=>{
    const cx=w*.5,cy=h*.5;
    ctx.fillStyle='#465657';ctx.fillRect(0,0,w,h);
    ctx.beginPath();ctx.arc(cx,cy,62,0,Math.PI*2);ctx.fillStyle='#d9dbce';ctx.fill();
    ctx.strokeStyle='#3b4e53';
    for(let j=0;j<12;j++) {
      const theta=j*Math.PI/6;
      ctx.lineWidth=j%3?2:4;
      ctx.beginPath();ctx.moveTo(cx+Math.sin(theta)*48,cy-Math.cos(theta)*48);ctx.lineTo(cx+Math.sin(theta)*55,cy-Math.cos(theta)*55);ctx.stroke();
    }
    for(const [v,l,thick] of [[(.155+2)/12*2*Math.PI,27,5.3],[9/60*2*Math.PI,45,2.7]]){
      ctx.lineWidth=thick;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(v)*l,cy-Math.cos(v)*l);ctx.stroke();
    }
  },.17);
  const clockBody=cyl(p,-9.1,2.37,-4.545,.246,.246,.065,steel,30);
  clockBody.rotation.x=Math.PI/2;
  mesh(p,new THREE.CircleGeometry(.233,30),timepiece,-9.1,2.37,-4.509);

  box(p,-3.52,.81,-2.35,.44,.72,.36,paint(0xac6b55,.02,.62,.12));
  box(p,-3.52,1.193,-2.35,.46,.067,.38,white);
  for(const z of [-2.36,.03,1.9]) {
    box(p,6.38,.34,z,6.55,.09,.09,steel);
    for(const x of [3.95,6.38,8.86]) {
      box(p,x,.19,z,.097,.30,.095,steel);
      box(p,x,.058,z,.18,.065,.67,steel);
    }
    for(let i=0;i<7;i++) chair(p,3.5+i*.96,z,0,true);
    shade(p,6.38,z,7.65,1.16,.27);
  }
  // Queue and arrival screens have a fine, readable UI when the camera zooms in.
  const queue=canvasMaterial('queue-display',512,256,(ctx,w,h)=>{
    ctx.fillStyle='#11333f';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#497c83';ctx.fillRect(0,0,w,46);
    ctx.fillStyle='#f0f4e5';ctx.font='600 26px Arial';ctx.fillText('Emergency waiting area',19,32);
    ctx.fillStyle='#a7c8c1';ctx.font='15px Arial';ctx.fillText('TICKET',21,76);ctx.fillText('LOCATION',236,76);
    for(let i=0;i<3;i++){
      const y=114+i*51;
      ctx.fillStyle='#deead8';ctx.font='bold 25px monospace';ctx.fillText(['A 027','A 026','B 013'][i],21,y);
      ctx.font='21px Arial';ctx.fillText(['Triage  1','Consult  2','Triage  2'][i],236,y);
      ctx.fillStyle='#2d5260';ctx.fillRect(18,y+11,475,1);
    }
  },.62);
  box(p,6.47,2.11,-4.485,2.34,1.21,.115,dark);
  panel(p,6.47,2.11,-4.423,2.25,1.13,queue);
  framedNotice(p,9.13,1.89,-4.52);
  sign(p,3.64,2.15,-4.586,2.21,.36,'WAITING AREA','#4c7378');
  planter(p,10.06,-2.74,.91);
  // A freestanding water dispenser, paper cups and literature rack.
  roundBox(p,2.36,.50,-2.52,.42,.96,.45,.05,pale);
  box(p,2.36,.74,-2.279,.26,.28,.023,dark);
  cyl(p,2.36,1.22,-2.52,.151,.17,.47,glass);
  cyl(p,2.36,1.465,-2.52,.14,.155,.045,glass);
  box(p,9.98,.365,.64,.48,.62,.33,steel);
  for(let j=0;j<3;j++) {
    const yy=.27+j*.175;
    box(p,9.98,yy,.843,.43,.086,.083,steel);
    for(const sx of [-.12,.12]) box(p,9.98+sx,yy+.05,.823,.18,.19,.024,sx<0?teal:white).rotation.x=-.18;
  }
  for(const x of [-7.62,5.85,8.68]){
    box(p,x,3.065,-3.31,1.52,.057,.49,steel);
    box(p,x,3.029,-3.31,1.39,.019,.37,light);
  }
}

export function buildInteriors(scene) {
  for(const m of [steel,inox])finish(m,'brush');
  finish(oak,'wood');finish(white,'paint');finish(teal,'paint');
  const root=node(scene);
  root.name='Clinical interiors';
  welcome(node(root,0,3.45,0));
  const middle=node(root,0,6.90,0);
  operatingRoom(middle);
  cafe(middle);
  wardLevel(node(root,0,10.35,0));
}
