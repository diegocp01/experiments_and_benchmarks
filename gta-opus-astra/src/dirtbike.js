// Motocross bikes and a street bike. Frame: rear axle at x=0, +x forward, y up; rider's left is -z.
// The visible bike hangs off a pivot at the rear axle so wheelies rotate about the contact patch correctly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, tex, rng, rodGeo, tubeGeo, rbox, cyl, rod, tube, box, V } from './util.js';
import { vehicleMats, addSpinBlur } from './vehicles.js';
import { plate } from './textures.js';
const reg = m => (vehicleMats.add(m), m);

const S = {};
function shared() {
  if (S.tire) return S;
  S.tire = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.88 });
  S.rim = reg(new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.9, roughness: 0.3 }));
  S.rimGold = reg(new THREE.MeshStandardMaterial({ color: 0xc9a34a, metalness: 1, roughness: 0.28 }));
  S.spoke = reg(new THREE.MeshStandardMaterial({ color: 0xb0b3b2, metalness: 0.88, roughness: 0.27 }));
  S.alu = reg(new THREE.MeshStandardMaterial({ color: 0xb9bdc1, metalness: 1, roughness: 0.32 }));
  S.chrome = reg(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08 }));
  S.stanchion = reg(new THREE.MeshStandardMaterial({ color: 0xd4a640, metalness: 1, roughness: 0.15 }));
  S.black = new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.55 });
  S.engine = reg(new THREE.MeshStandardMaterial({ color: 0x3a3c3f, metalness: 0.7, roughness: 0.45 }));
  S.case = reg(new THREE.MeshStandardMaterial({ color: 0x646565, metalness: 0.75, roughness: 0.42 }));
  S.pipe = reg(new THREE.MeshStandardMaterial({ color: 0x8a6a4c, metalness: 0.9, roughness: 0.35 })); // heat-blued header
  S.silencer = reg(new THREE.MeshStandardMaterial({ color: 0x8d8b81, metalness: 0.87, roughness: 0.3 }));
  S.chain = new THREE.MeshStandardMaterial({ color: 0x544635, metalness: 0.65, roughness: 0.48 });
  S.disc = reg(new THREE.MeshStandardMaterial({ color: 0xa5a9ad, metalness: 1, roughness: 0.35 }));
  S.seat = new THREE.MeshPhysicalMaterial({ color: 0x151515, roughness: 0.65, sheen: 0.3 });
  S.grip = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  S.radiator = new THREE.MeshStandardMaterial({ color: 0x2a2b2c, metalness: 0.6, roughness: 0.6 });
  return S;
}

function openRotor(radius, web, material, parent, z, toothed=false) {
  const shape=new THREE.Shape(), teeth=toothed?36:9, samples=teeth*4;
  for(let i=0;i<samples;i++){
    const a=i/samples*Math.PI*2, r=radius*(toothed ? (i%4<2 ? 1 : .96) : .991+.009*Math.cos(a*teeth));
    shape[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
  }
  shape.closePath();
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, opening=new THREE.Path();
    opening.absarc(0,0,radius*web,a+.12,a+.88,false);
    opening.lineTo(radius*.41*Math.cos(a+.78),radius*.41*Math.sin(a+.78));
    opening.absarc(0,0,radius*.41,a+.78,a+.25,true);opening.closePath();shape.holes.push(opening);
  }
  if(!toothed)for(let i=0;i<18;i++){
    const a=i*Math.PI/9, vent=new THREE.Path();
    vent.absarc(radius*.90*Math.cos(a),radius*.90*Math.sin(a),radius*.035,0,Math.PI*2,true);shape.holes.push(vent);
  }
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.0045,bevelEnabled:false,curveSegments:6});
  geo.translate(0,0,z-.00225);parent.add(new THREE.Mesh(geo,material));
}

// R is the finished outside radius including tread. The shell is recessed below
// the shoulders of each block, so the tire can roll on the same radius as the solver.
function tyreShell(R, rimR, width, knobby) {
  const crown = R - (knobby ? .016 : 0);
  const section = [[rimR,-.38],[R-.053,-.5],[R-.032,-.465],[crown-.005,-.31],
    [crown,-.16],[crown,.16],[crown-.005,.31],[R-.032,.465],[R-.053,.5],[rimR,.38]];
  const street=[[rimR,-.38],[R-.05,-.5],[R-.015,-.42],[R,-.2],[R,.2],[R-.015,.42],[R-.05,.5],[rimR,.38]];
  const shell=new THREE.LatheGeometry((knobby ? section : street).map(([r,z])=>new THREE.Vector2(r,z*width)),64);
  shell.rotateX(Math.PI/2); shell.deleteAttribute('uv');
  if (!knobby) return shell;

  const vertices=[], corners=[[-1,-.68],[-.69,-1],[.69,-1],[1,-.68],[1,.68],[.69,1],[-.69,1],[-1,.68]];
  const triangle=(a,b,c)=>vertices.push(...a,...b,...c);
  for(let i=0;i<40;i++) {
    for(const row of [-1,0,1]) {
      const center=(i+(row ? .5 : 0))*Math.PI/20, z=row*width*.345;
      const ring=(isBase,extent)=>corners.map(([u,v])=>{
        const angle=center+(.043*u+row*.019*v)*extent, lateral=z+v*width*(row ? .123 : .185)*extent;
        const fraction=Math.abs(lateral)/width;
        let radius=R-(row ? .0065 : 0);
        if(isBase) {
          const j=fraction<=.16 ? 4 : fraction<=.31 ? 3 : fraction<=.465 ? 2 : 1;
          const [r0,z0]=section[j],[r1,z1]=section[j+1];
          radius=THREE.MathUtils.lerp(r0,r1,(fraction+z0)/(z0-z1))-.003;
        }
        return [radius*Math.sin(angle),radius*Math.cos(angle),lateral];
      });
      const base=ring(true,1.08),face=ring(false,1);
      for(let j=1;j<face.length-1;j++) triangle(face[0],face[j+1],face[j]);
      for(let j=0;j<face.length;j++) {
        const k=(j+1)%face.length;
        triangle(base[j],face[j],face[k]);triangle(base[j],face[k],base[k]);
      }
    }
  }
  const blocks=new THREE.BufferGeometry();
  blocks.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));blocks.computeVertexNormals();
  return mergeGeometries([shell.toNonIndexed(),blocks]);
}

// The support envelope uses the very same vertices as the rendered tyre. Lateral
// offsets matter while banked; the outer row of tread contacts before the center.
function tyreEnvelope(geometry) {
  const p=geometry.attributes.position, slices=new Map();
  for(let i=0;i<p.count;i++) {
    const z=p.getZ(i), radius=Math.hypot(p.getX(i),p.getY(i)), key=Math.round(z*1e7);
    const current=slices.get(key);
    if(!current || current[0]<radius) slices.set(key,[radius,z]);
  }
  const profile=[...slices.values()].sort((a,b)=>a[1]-b[1]);
  return {profile, radius:Math.max(...profile.map(p=>p[0])), halfWidth:Math.max(...profile.map(p=>Math.abs(p[1])))};
}

// Wheel axis is +Z. Forward motion along +X uses negative rotation.z.
function bikeWheel(R, rimR, w, o = {}) {
  const s=shared(), g=new THREE.Group(), spin=new THREE.Group();
  g.add(spin); g.userData.spin=spin;
  const tyre=tyreShell(R,rimR,w,o.knobby!==false), tire=new THREE.Mesh(tyre,s.tire);
  g.userData.tyre=tyreEnvelope(tyre); tire.castShadow=true; spin.add(tire);
  // rim channel
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.008, 0.016, 6, 48), o.rimMat || (o.gold ? s.rimGold : s.rim)); rim.scale.z = 1.4; spin.add(rim);
  if (o.cast) { // street bike: cast 3-spoke-pairs wheel
    const sp = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; sp.push(rodGeo([Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [Math.cos(a + 0.25) * (rimR - 0.02), Math.sin(a + 0.25) * (rimR - 0.02), 0], 0.012, 6)); }
    const mesh = new THREE.Mesh(mergeGeometries(sp), s.black); spin.add(mesh);
    addSpinBlur(spin, [mesh]);
  } else {
    const sp = [], nipples = [], n = 32;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, side = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.35 : -0.35);
      const from=V(Math.cos(a)*.045,Math.sin(a)*.045,side*.042);
      const to=V(Math.cos(b)*(rimR-.013),Math.sin(b)*(rimR-.013),side*.008);
      sp.push(rodGeo(from,to,.00225,5)); nipples.push(rodGeo(to.clone().lerp(from,.055),to,.0039,6));
    }
    const mesh = new THREE.Mesh(mergeGeometries(sp), s.spoke); spin.add(mesh,new THREE.Mesh(mergeGeometries(nipples),s.alu));
    addSpinBlur(spin, [mesh]);
  }
  const hub = cyl(0.05, 0.05, 0.13, s.alu, spin, 0, 0, 0, 20); hub.rotation.x = Math.PI / 2;
  openRotor(o.disc || .13,.765,s.disc,spin,o.discSide ?? -.07);
  return g;
}

// extruded side-profile panel (shape in the x/y plane), thickness along z
function panel(pts, depth, mat, parent, z, bevel = 0.01) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]); }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, z - depth / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// closed cross-section rings swept through stations. frame(i) -> {p, side, up}; ring(i) -> [[side, up], ...] (same count
// for every station, counter-clockwise seen from behind the travel direction, which is up x side). Optional end caps.
function sweepMesh(n, frame, ring, mat, parent, caps = true) {
  const P = [], I = []; let m = 0;
  for (let i = 0; i < n; i++) {
    const { p, side, up } = frame(i), pts = ring(i); m = pts.length;
    for (const [u, v] of pts) P.push(p.x + side.x * u + up.x * v, p.y + side.y * u + up.y * v, p.z + side.z * u + up.z * v);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, a + m, b, b, a + m, b + m); }
  if (caps === 'arch') for (const i of [0, n - 1]) { // thin shell: close the ends with a strip between the outer and inner arcs
    for (let j = 0; j < m / 2 - 1; j++) {
      const o0 = i * m + j, o1 = o0 + 1, i1 = i * m + (m - 2 - j), i0 = i * m + (m - 1 - j);
      if (i === 0) I.push(o0, o1, i1, o0, i1, i0); else I.push(o0, i1, o1, o0, i0, i1);
    }
  } else if (caps) for (const i of [0, n - 1]) {
    let cx = 0, cy = 0, cz = 0; for (let j = 0; j < m; j++) { cx += P[(i * m + j) * 3]; cy += P[(i * m + j) * 3 + 1]; cz += P[(i * m + j) * 3 + 2]; }
    const c = P.length / 3; P.push(cx / m, cy / m, cz / m);
    for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; if (i === 0) I.push(c, a, b); else I.push(c, b, a); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat); parent.add(mesh); return mesh;
}
// rounded-box section: half width w, bottom yb, top yt; rounder on top (nt) than underneath (nb)
function loafRing(w, yb, yt, nt = 2.4, nb = 6, seg = 28) {
  const yc = (yb + yt) / 2, h = (yt - yb) / 2, out = [];
  for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = s >= 0 ? nt : nb; out.push([w * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), yc + h * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]); }
  return out;
}
// thin arched shell section (fenders): flat crown that curls down by `drop` at the edges, thickness k
function archRing(w, drop, k = 0.006, seg = 14) {
  const out = [];
  for (let j = 0; j <= seg; j++) { const f = 1 - 2 * j / seg; out.push([w*f, -drop*Math.pow(Math.abs(f),3)+.007*(1-Math.min(1,Math.abs(Math.abs(f)-.56)*4))]); }
  for (let j = 0; j <= seg; j++) { const f = -1 + 2 * j / seg; out.push([(w - k) * f, -drop * Math.pow(Math.abs(f), 3) - k]); }
  return out;
}
// keys: [[t, ...values]] sorted by t. Monotone cubic Hermite through the keys (Fritsch-Butland tangents): smooth through
// each key without the flat spot a per-segment smoothstep leaves there, and without overshooting between keys.
const lerpKeys = (keys, t) => {
  const n = keys.length; t = Math.min(keys[n - 1][0], Math.max(keys[0][0], t));
  let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], f = h > 0 ? (t - a[0]) / h : 0;
  const f2 = f * f, f3 = f2 * f, h00 = 2 * f3 - 3 * f2 + 1, h10 = f3 - 2 * f2 + f, h01 = 3 * f2 - 2 * f3, h11 = f3 - f2;
  const slope = (j, k) => (keys[j + 1][k] - keys[j][k]) / (keys[j + 1][0] - keys[j][0]);
  const tan = (j, k) => {
    if (j === 0) return slope(0, k); if (j === n - 1) return slope(n - 2, k);
    const d0 = slope(j - 1, k), d1 = slope(j, k); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  };
  return a.slice(1).map((v, k) => h00 * v + h10 * h * tan(i, k + 1) + h01 * b[k + 1] + h11 * h * tan(i + 1, k + 1));
};
function numberPlate(num, bg, fg, w = 256, h = 192) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg; ctx.font = `italic 900 ${h * 0.72}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(num), w / 2, h * 0.55);
  // Boot rub is concentrated at the lower leading edge of the vinyl.
  const wear = rng(140 + num);
  ctx.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const x = w * (1 - wear() ** 2), y = h * (1 - .52 * wear() ** 2);
    ctx.strokeStyle = i % 4 ? 'rgba(92,78,62,.16)' : 'rgba(224,220,198,.24)';
    ctx.lineWidth = .35 + wear() * 1.5;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x - w*wear()*.10, y + h*wear()*.045); ctx.stroke();
  }
  return c;
}
// map a canvas onto an extruded panel's front face (ExtrudeGeometry uses shape x/y as uv)
function fitTex(c, x0, y0, x1, y1, mirror = false) { // mirror: for a panel read from its back cap (left side of the bike)
  const t = tex(c, 1, 1, true, false);
  t.repeat.set((mirror ? -1 : 1) / (x1 - x0), 1 / (y1 - y0)); t.offset.set((mirror ? x1 : -x0) / (x1 - x0), -y0 / (y1 - y0));
  return t;
}

// Injection-molded radiator shroud. Through-slots reveal the cooler behind the folded leading edge.
function radiatorShroud(side,paint,trim,group) {
  const outline=new THREE.Shape();outline.moveTo(.754,.742);outline.lineTo(.719,.899);
  outline.quadraticCurveTo(.758,.957,.826,.979);outline.lineTo(1.053,.975);outline.lineTo(1.111,.849);outline.lineTo(1.048,.76);
  outline.lineTo(.979,.625);outline.lineTo(.929,.704);outline.closePath();
  for(let i=0;i<2;i++) {
    const cut=new THREE.Path(),x=.969+i*.040;
    cut.moveTo(x,.84);cut.lineTo(x+.048,.891);cut.lineTo(x+.032,.893);cut.lineTo(x-.018,.851);cut.closePath();outline.holes.push(cut);
  }
  const surface=(x,y)=>side*(.143+.021*(1-Math.min(1,Math.abs(y-(.83+.08*(x-.8)))/.14))+.012*Math.sin((x-.72)/.4*Math.PI));
  const part=new THREE.ExtrudeGeometry(outline,{depth:.011,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:5});
  const p=part.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)-.0055+surface(p.getX(i),p.getY(i)));
  part.computeVertexNormals();group.add(new THREE.Mesh(part,paint));
  const points=[[.764,.909],[.85,.914],[.979,.942],[.893,.907],[.803,.886],[.776,.864]],vertices=[];
  for(const j of [0,1,5,1,4,5,1,2,3,1,3,4]){const [x,y]=points[j];vertices.push(x,y,surface(x,y)+side*.010);}
  if(side>0)for(let i=0;i<vertices.length;i+=9)for(let k=0;k<3;k++)[vertices[i+3+k],vertices[i+6+k]]=[vertices[i+6+k],vertices[i+3+k]];
  const decal=new THREE.BufferGeometry();decal.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));decal.computeVertexNormals();
  const face=new THREE.Mesh(decal,trim);group.add(face);
}

export function makeDirtBike(o = {}) {
  const s = shared(), r = rng(o.seed || 1);
  const color = o.color ?? 0x2fb34a, accent = o.accent ?? 0xffffff;
  const plastic = reg(new THREE.MeshPhysicalMaterial({ color, roughness: 0.39, clearcoat: 0.24, clearcoatRoughness: 0.34 }));
  const plastic2 = reg(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(accent),.18), roughness: 0.35, clearcoat: 0.4 })); // real white plastic is nowhere near albedo 1
  const darkTrim = new THREE.Color(color).getHSL({}).l < .18;
  const frameMat = reg(new THREE.MeshStandardMaterial({color:o.frame ?? (darkTrim ? 0x393a38 : 0x777b7c),metalness:.8,roughness:.37}));
  const root = new THREE.Group(); root.userData.dynamic = true;
  const Rr = 0.34, Rf = 0.35, WB = 1.48;
  const pivot = new THREE.Group(); pivot.position.set(0, Rr, 0); root.add(pivot); // rear axle
  const b = new THREE.Group(); b.position.set(0, -Rr, 0); pivot.add(b);            // bike body, ground-referenced
  root.userData.pivot = pivot; root.userData.body = b;

  // Rigid subassemblies remain separate when the surrounding chassis is batched.
  const movingGroups=[];
  function movingGroup(name, parent=b) {
    const group=new THREE.Group();group.name=name;group.userData.dynamic=true;
    parent.add(group);movingGroups.push(group);return group;
  }
  const forkSlider=movingGroup('fork slider'), swingarm=movingGroup('swingarm');
  const swingPivot=V(.62,.43,0);swingarm.position.copy(swingPivot);
  const neutralRear=V(0,Rr,0), neutralFront=V(WB,Rf,0);
  const rearOffset=neutralRear.clone().sub(swingPivot), armLength=rearOffset.length();
  const rimMat = o.rimColor != null ? reg(new THREE.MeshStandardMaterial({ color: o.rimColor, metalness: 0.7, roughness: 0.3 })) : null;
  const rear=bikeWheel(Rr,.235,.12,{gold:o.goldRims,rimMat,disc:.11,discSide:.07}); rear.position.copy(rearOffset);swingarm.add(rear);
  const front=bikeWheel(Rf,.268,.095,{gold:o.goldRims,rimMat,disc:.135,discSide:-.065}); front.position.copy(neutralFront);forkSlider.add(front);
  const axles={rear:neutralRear.clone(), front:neutralFront.clone()};
  root.userData.wheels=[rear.userData.spin, front.userData.spin];
  root.userData.axles=axles;root.userData.tyres={rear:rear.userData.tyre,front:front.userData.tyre};
  root.userData.suspensionGroups=movingGroups;

  // The lower fork sliders, wheel, brake lines, axle and caliper travel together.
  const rake=.47, dir=V(-Math.sin(rake),Math.cos(rake),0);
  const at=t=>neutralFront.clone().addScaledVector(dir,t);
  for (const z of [-.085,.085]) {
    rod(at(.005).setZ(z),at(.435).setZ(z),.030,s.black,forkSlider,12);
    rod(at(.435).setZ(z),at(.446).setZ(z),.0315,s.engine,forkSlider,12);
    rod(at(.29).setZ(z),at(.80).setZ(z),.0235,s.stanchion,b,14);
    rbox(.05,.07,.04,.012,s.black,forkSlider,...at(.04).setZ(z*1.2).toArray());
  }
  rod(V(WB,Rf,-.11),V(WB,Rf,.11),.01,s.alu,forkSlider);
  for (const [t, h] of [[0.66, 0.06], [0.79, 0.05]]) { const cl = rbox(0.09, h, 0.27, 0.02, s.alu, b, ...at(t).toArray()); cl.rotation.z = rake; } // triple clamps
  const steer = at(0.82);
  // handlebar (tapered tube with bend + crossbar pad), grips, levers
  const hb = steer.clone().add(V(-0.04, 0.09, 0));
  const bar = [V(hb.x + 0.02, hb.y - 0.02, -0.42), V(hb.x - 0.01, hb.y + 0.04, -0.3), V(hb.x + 0.01, hb.y + 0.02, -0.12), V(hb.x + 0.01, hb.y + 0.02, 0.12), V(hb.x - 0.01, hb.y + 0.04, 0.3), V(hb.x + 0.02, hb.y - 0.02, 0.42)];
  tube(bar, 0.011, s.alu, b, 40, 8);
  rbox(0.05, 0.05, 0.2, 0.02, plastic2, b, hb.x, hb.y + 0.06, 0);
  for (const zs of [-1, 1]) {
    const g0 = bar[zs < 0 ? 0 : 5], g1 = bar[zs < 0 ? 1 : 4];
    const gp = g0.clone().lerp(g1, 0.35);
    const grip = cyl(0.017, 0.017, 0.13, s.grip, b, gp.x, gp.y, gp.z, 10); grip.quaternion.setFromUnitVectors(V(0, 1, 0), g0.clone().sub(g1).normalize());
    const lv = rod(g1.clone().add(V(0.02, 0, 0)), g1.clone().add(V(0.1, -0.03, zs * 0.12)), 0.006, s.alu, b);
    rbox(0.05, 0.04, 0.04, 0.01, s.black, b, g1.x + 0.01, g1.y - 0.01, g1.z - zs * 0.03);
    root.userData['grip' + (zs < 0 ? 'L' : 'R')] = gp;
  }
  // The front hose follows the left slider to the caliper with a service loop at the steering head.
  const caliper=rbox(.045,.07,.027,.013,s.engine,forkSlider,WB-.113,Rf+.044,-.073);caliper.rotation.z=.21;
  const brakeHose=tube([V(hb.x+.02,hb.y+.012,.26),V(hb.x+.111,hb.y+.06,.1),V(hb.x+.146,hb.y+.012,-.083),at(.62).setZ(-.111),at(.35).setZ(-.111),V(WB-.12,Rf+.07,-.084)],.0048,s.black,b,25,5);
  // Retain the flexible geometry through batching. Only its lower end follows the caliper.
  brakeHose.userData.keep=true;
  const hosePos=brakeHose.geometry.attributes.position, hoseRest=hosePos.array.slice();
  const hoseClipY=at(.62).y;
  const hoseWeight=Float32Array.from({length:hosePos.count},(_,i)=>{
    const t=THREE.MathUtils.clamp((hoseClipY-hosePos.getY(i))/(.27*dir.y),0,1);
    return t*t*(3-2*t);
  });
  // front number plate
  const np = numberPlate(o.number ?? 21, darkTrim ? '#242824' : '#' + new THREE.Color(color).getHexString(), darkTrim ? '#a3a867' : '#eee9db');
  const fpl = panel([[-0.12, -0.1], [0.12, -0.1], [0.1, 0.1, 0.0, 0.14], [-0.1, 0.1, -0.12, -0.1]], 0.012, new THREE.MeshPhysicalMaterial({ map: fitTex(np, -0.12, -0.1, 0.12, 0.14), roughness: 0.4 }), b, 0, 0.006);
  fpl.rotation.y = Math.PI / 2; fpl.rotation.order = 'YXZ'; fpl.rotation.x = -0.35; fpl.position.copy(at(0.7)).add(V(0.09, 0.0, 0));
  // front fender (high MX style, mounted under the lower clamp): thin arched shell swept along a long flat curve
  {
    const path = new THREE.CatmullRomCurve3([V(1.9, 0.8, 0), V(1.75, 0.85, 0), V(1.58, 0.875, 0), V(1.42, 0.88, 0), V(1.28, 0.865, 0), V(1.16, 0.835, 0), V(1.06, 0.795, 0)]);
    const n = 22, wk = [[0, 0.03, 0.012], [0.15, 0.06, 0.022], [0.4, 0.07, 0.03], [0.62, 0.052, 0.026], [1, 0.042, 0.02]];
    sweepMesh(n, i => { const t = i / (n - 1), p = path.getPointAt(t), tg = path.getTangentAt(t); return { p, up: V(tg.y, -tg.x, 0), side: V(0, 0, -1) }; },
      i => { const [w, d] = lerpKeys(wk, i / (n - 1)); return archRing(w, d, 0.005); }, plastic2, b, 'arch');
  }

  // frame: twin aluminium spars + cradle
  const head = at(0.7);
  for (const z of [-1, 1]) {
    tube([head.clone().add(V(-0.03, 0.02, z * 0.03)), V(0.86, 0.86, z * 0.11), V(0.62, 0.8, z * 0.12), V(0.6, 0.55, z * 0.11), V(0.62, 0.42, z * 0.1)], 0.026, frameMat, b, 30, 8);
    tube([head.clone().add(V(0.0, -0.06, z * 0.02)), V(1.0, 0.55, z * 0.05), V(0.92, 0.3, z * 0.06), V(0.7, 0.26, z * 0.07), V(0.62, 0.4, z * 0.09)], 0.016, frameMat, b, 30, 8);
    tube([V(0.6, 0.8, z * 0.11), V(0.3, 0.82, z * 0.1), V(0.02, 0.86, z * 0.08)], 0.012, s.alu, b, 16, 6); // subframe
    tube([V(0.6, 0.62, z * 0.1), V(0.25, 0.8, z * 0.09)], 0.01, s.alu, b, 8, 6);
  }
  // Both beams terminate at the wheel axle. Lower shock eye and rear caliper
  // rotate with the beams; the upper shock eye and cross pin belong to the frame.
  for(const z of [-.075,.075]) {
    const beam=rbox(armLength+.044,.062,.030,.012,frameMat,swingarm,rearOffset.x*.5,rearOffset.y*.5,z);
    beam.rotation.z=Math.atan2(-rearOffset.y,-rearOffset.x);
    const adjuster=rbox(.077,.044,.034,.008,s.case,swingarm,rearOffset.x+.014,rearOffset.y,z);adjuster.rotation.z=beam.rotation.z;
  }
  const rearCaliper=rbox(.055,.041,.034,.009,s.engine,swingarm,rearOffset.x+.082,rearOffset.y+.050,.077);
  rearCaliper.rotation.z=-.40;
  rod(V(.62,.43,-.11),V(.62,.43,.11),.018,s.alu,b);
  const sTop=V(.56,.80,0), sBot=V(.42,.44,0), lowerEye=sBot.clone().sub(swingPivot);
  // A central gusset attaches the lower shock eye to both swingarm beams.
  for(const z of [-.075,.075])rod(V(-.22,rearOffset.y*.35,z),lowerEye,.014,frameMat,swingarm);
  const shock=movingGroup('rear damper');shock.position.copy(sTop);
  const shockLength=sTop.distanceTo(sBot);
  rod(V(0,.012,0),V(0,shockLength*.58,0),.025,s.case,shock,14);
  rod(V(0,shockLength*.52,0),V(0,shockLength,0),.014,s.chrome,shock,14);
  const coil=[];
  for(let i=0;i<=100;i++) {
    const t=i/100, a=t*Math.PI*18;
    coil.push(V(.041*Math.cos(a),shockLength*(.11+t*.64),.041*Math.sin(a)));
  }
  tube(coil,.0065,reg(new THREE.MeshStandardMaterial({color:o.spring??0xd8b400,metalness:.6,roughness:.35})),shock,112,6);
  for(const y of [.10,.76])cyl(.046,.046,.012,s.case,shock,0,shockLength*y,0,18);
  const res = cyl(0.025, 0.025, 0.14, s.alu, b, 0.5, 0.82, -0.06, 12); res.rotation.z = 1.2;

  // engine: crankcase, finned cylinder, head, clutch/ignition covers
  rbox(0.34, 0.24, 0.22, 0.05, s.case, b, 0.78, 0.43, 0);
  const cover = cyl(0.11, 0.11, 0.04, s.case, b, 0.76, 0.42, 0.12, 24); cover.rotation.x = Math.PI / 2;
  const cover2 = cyl(0.08, 0.08, 0.04, s.engine, b, 0.8, 0.42, -0.12, 24); cover2.rotation.x = Math.PI / 2;
  for(const side of [-1,1]) {
    const cx=side>0?.76:.8, radius=side>0?.093:.066;
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3+.2,bolt=cyl(.006,.006,.006,s.alu,b,cx+radius*Math.cos(a),.42+radius*Math.sin(a),side*.141,6);
      bolt.rotation.x=Math.PI/2;
    }
    const emboss=rbox(.064,.008,.004,.0017,s.engine,b,cx,.42,side*.142);emboss.rotation.z=.05;
  }
  const cylG = new THREE.Group(); cylG.position.set(0.86, 0.6, 0); cylG.rotation.z = -0.35; b.add(cylG);
  for (let i = 0; i < 7; i++) rbox(0.16 - i * 0.002, 0.012, 0.15, 0.005, s.engine, cylG, 0, -0.04 + i * 0.025, 0);
  rbox(0.11, 0.2, 0.11, 0.02, s.engine, cylG, 0, 0.03, 0);
  rbox(0.15, 0.06, 0.15, 0.02, s.case, cylG, 0, 0.16, 0);
  // radiators + hoses
  for (const side of [-1,1]) {
    const radiator = new THREE.Group();radiator.position.set(.98,.70,side*.114);radiator.rotation.z=-.30;b.add(radiator);
    rbox(.065,.252,.082,.01,s.radiator,radiator);
    for(let i=0;i<11;i++)rbox(.006,.004,.073,.0018,s.case,radiator,.034,-.093+i*.0185,0);
    for(const y of [-.115,.115])rbox(.077,.023,.091,.007,s.engine,radiator,0,y,0);
  }
  tube([V(0.95, 0.56, 0.1), V(0.9, 0.52, 0.06), V(0.86, 0.5, 0.02)], 0.012, s.black, b, 10, 6);
  // exhaust (right side, +z): header curls forward/down then back to the silencer
  const ex = [V(0.93, 0.7, 0.03), V(1.04, 0.62, 0.06), V(1.02, 0.47, 0.13), V(0.86, 0.5, 0.16), V(0.62, 0.62, 0.17), V(0.45, 0.72, 0.16)];
  const chamberRadius = ({17:.066, 31:.047, 22:.083})[o.number];
  if (chamberRadius) {
    // Two-stroke expansion cones swell beside the cylinder and taper to a stinger.
    const pipe = new THREE.CatmullRomCurve3(ex);
    const geometry = new THREE.TubeGeometry(pipe,60,.022,16,false);
    const positions = geometry.attributes.position, normals = geometry.attributes.normal;
    const profile = [[0,.022],[.17,.025],[.34,chamberRadius*.72],[.46,chamberRadius],
      [.61,chamberRadius*.96],[.78,chamberRadius*.55],[.94,.019],[1,.019]];
    const vertex = V(), normal = V();
    for (let ring = 0; ring <= 60; ring++) {
      const [radius] = lerpKeys(profile,ring/60);
      for (let j = 0; j <= 16; j++) {
        const index = ring*17+j;
        vertex.fromBufferAttribute(positions,index).addScaledVector(normal.fromBufferAttribute(normals,index),radius-.022);
        positions.setXYZ(index,vertex.x,vertex.y,vertex.z);
      }
    }
    geometry.computeVertexNormals(); b.add(new THREE.Mesh(geometry,s.pipe));
  } else tube(ex, .023, s.pipe, b, 60, 10);
  const sil = cyl(0.05, 0.045, 0.42, s.silencer, b, 0.24, 0.8, 0.16, 20); sil.rotation.z = Math.PI / 2 - 0.25;
  const tip = cyl(0.03, 0.03, 0.04, s.black, b, 0.03, 0.86, 0.16, 12); tip.rotation.z = Math.PI / 2 - 0.25;
  for(const x of [.12,.33]){const band=cyl(.051,.051,.016,s.engine,b,x,.8+(.24-x)*.255,.16,20);band.rotation.z=sil.rotation.z;}
  const shield=rbox(.265,.058,.017,.017,s.engine,b,.23,.794,.205);shield.rotation.z=-.25;
  // chain + sprockets (left side, -z)
  openRotor(.112,.77,s.case,rear.userData.spin,-.097,true);
  const fs=V(.68,.40,-.097), rearR=.115, frontR=.053, shaft=cyl(frontR-.006,frontR-.006,.014,s.case,b,fs.x,fs.y,fs.z,16);
  shaft.rotation.x=Math.PI/2;
  const rs=V(0,Rr,fs.z), delta=fs.clone().sub(rs), axis=Math.atan2(delta.y,delta.x), tangent=Math.acos((rearR-frontR)/delta.length());
  const upper=axis+tangent, lower=axis-tangent, chainPath=new THREE.CurvePath();
  const point=(center,r,a)=>V(center.x+r*Math.cos(a),center.y+r*Math.sin(a),center.z);
  const arc=(center,r,from,to,count)=>{
    for(let i=0;i<count;i++)chainPath.add(new THREE.LineCurve3(point(center,r,from+(to-from)*i/count),point(center,r,from+(to-from)*(i+1)/count)));
  };
  chainPath.add(new THREE.LineCurve3(point(rs,rearR,upper),point(fs,frontR,upper)));
  arc(fs,frontR,upper,lower,18);
  chainPath.add(new THREE.LineCurve3(point(fs,frontR,lower),point(rs,rearR,lower)));
  arc(rs,rearR,lower,upper-2*Math.PI,24);
  const links=[],rollers=[],len=chainPath.getLength(),count=Math.round(len/.018);
  for(let i=0;i<count;i++) {
    const a=chainPath.getPoint(i/count), end=chainPath.getPoint((i+1)/count);
    const mid=a.clone().lerp(end,.5), angle=Math.atan2(end.y-a.y,end.x-a.x);
    for(const side of [-1,1]){
      const link=new THREE.BoxGeometry(a.distanceTo(end)+.001,.009,.0025);
      link.rotateZ(angle);link.translate(mid.x,mid.y,mid.z+side*(i%2?.0062:.0041));links.push(link);
    }
    const pin=new THREE.CylinderGeometry(.00375,.00375,.014,5);pin.rotateX(Math.PI/2);pin.translate(a.x,a.y,a.z);rollers.push(pin);
  }
  const chain=movingGroup('drive chain');
  for(const [parts,material] of [[links,s.chain],[rollers,s.case]]){
    const geometry=mergeGeometries(parts);
    geometry.translate(-rs.x,-rs.y,-rs.z);geometry.rotateZ(-axis);
    chain.add(new THREE.Mesh(geometry,material));
  }
  const chainLength=delta.length(), zAxis=V(0,0,1), yAxis=V(0,1,0), damperAxis=V();
  const suspensionRange={front:[-.045,.13],rear:[-.04,.14]};
  root.userData.suspensionRange=suspensionRange;
  let previousFront=NaN, previousRear=NaN;
  // Arguments are absolute vertical wheel travel in metres, positive upward in
  // the chassis frame. Published axle centers include rake and swingarm sweep.
  root.userData.setSuspension=(frontTravel=0,rearTravel=0)=>{
    const f=THREE.MathUtils.clamp(frontTravel,...suspensionRange.front);
    const r=THREE.MathUtils.clamp(rearTravel,...suspensionRange.rear);
    if(f!==previousFront){
      forkSlider.position.copy(dir).multiplyScalar(f/dir.y);
      axles.front.copy(neutralFront).add(forkSlider.position);
      for(let i=0;i<hosePos.count;i++){
        hosePos.setXY(i,hoseRest[i*3]+hoseWeight[i]*forkSlider.position.x,hoseRest[i*3+1]+hoseWeight[i]*f);
      }
      hosePos.needsUpdate=true;
      previousFront=f;
    }
    if(r!==previousRear){
      const y=rearOffset.y+r,x=-Math.sqrt(armLength*armLength-y*y);
      // atan2 of cross and dot avoids a discontinuity when the arm crosses horizontal.
      const angle=Math.atan2(rearOffset.x*y-rearOffset.y*x,rearOffset.x*x+rearOffset.y*y);
      swingarm.rotation.z=angle;
      rear.rotation.z=-angle; // Beams rotate about their pin; wheel spin remains independent.
      axles.rear.set(swingPivot.x+x,swingPivot.y+y,0);
      damperAxis.copy(lowerEye).applyAxisAngle(zAxis,angle).add(swingPivot).sub(sTop);
      const distance=damperAxis.length();shock.quaternion.setFromUnitVectors(yAxis,damperAxis.divideScalar(distance));
      shock.scale.y=distance/shockLength;
      // Keep the chain centered on both sprockets as their spacing changes slightly through the stroke.
      const dx=fs.x-axles.rear.x,dy=fs.y-axles.rear.y;
      chain.position.set(axles.rear.x,axles.rear.y,fs.z);chain.rotation.z=Math.atan2(dy,dx);
      chain.scale.x=Math.hypot(dx,dy)/chainLength;
      previousRear=r;
    }
    return axles;
  };
  root.userData.setSuspension();
  // pegs + brake pedal/shifter
  for (const z of [-1, 1]) { const pg = rbox(0.06, 0.02, 0.09, 0.006, s.alu, b, 0.62, 0.36, z * 0.17); root.userData['peg' + (z < 0 ? 'L' : 'R')] = V(0.62, 0.38, z * 0.17); }
  rod(V(0.66, 0.4, 0.14), V(0.83, 0.37, 0.15), 0.008, s.alu, b); rod(V(0.68, 0.45, -0.13), V(0.8, 0.43, -0.15), 0.007, s.alu, b);

  // plastics: tank, shrouds, side plates, seat, rear fender
  { // tank: tapered rounded section, mostly hidden by the shrouds and the seat nose
    const tk = [[0, 0.1, 0.83, 0.955], [0.5, 0.13, 0.8, 0.99], [1, 0.11, 0.82, 0.975]], n = 10;
    sweepMesh(n, i => ({ p: V(0.67 + 0.4 * i / (n - 1), 0, 0), side: V(0, 0, 1), up: V(0, 1, 0) }), i => { const [w, yb, yt] = lerpKeys(tk, i / (n - 1)); return loafRing(w, yb, yt, 3, 5); }, plastic, b);
  }
  for (const z of [-1, 1]) {
    radiatorShroud(z,plastic,plastic2,b);
    const spTex = fitTex(numberPlate(o.number ?? 21, '#' + plastic2.color.getHexString(), darkTrim ? '#c4c3aa' : '#2e2131'), 0.08, 0.68, 0.48, 0.92, z < 0);
    panel([[0.1, 0.84], [0.48, 0.92], [0.5, 0.78], [0.42, 0.68], [0.15, 0.72]], 0.01, new THREE.MeshPhysicalMaterial({ map: spTex, roughness: 0.35, clearcoat: 0.4 }), b, z * 0.135, 0.008);
  }
  { // seat: long flat MX seat, narrow where it climbs over the tank, rounded crown and slightly flared base
    const sk = [[0, 0.05, 0.875, 0.915], [0.06, 0.095, 0.862, 0.94], [0.15, 0.118, 0.858, 0.952], [0.35, 0.125, 0.86, 0.962], [0.55, 0.12, 0.866, 0.97],
      [0.68, 0.105, 0.875, 0.98], [0.8, 0.085, 0.895, 0.995], [0.92, 0.065, 0.925, 1.012], [1.0, 0.045, 0.945, 1.01], [1.04, 0.02, 0.96, 0.995]], n = 30;
    sweepMesh(n, i => ({ p: V(1.04 * i / (n - 1), 0, 0), side: V(0, 0, 1), up: V(0, 1, 0) }), i => { const [w, yb, yt] = lerpKeys(sk, 1.04 * i / (n - 1)); return loafRing(w, yb, yt); }, s.seat, b);
    for(let j=0;j<6;j++){
      const x=.10+j*.086,[halfW,yb,yt]=lerpKeys(sk,x),points=[];
      for(let i=0;i<13;i++){
        const f=(i/12*2-1)*.90, h=(yt-yb)*.5;
        points.push(V(x+.012*f*f,(yt+yb)*.5+h*Math.pow(1-Math.abs(f)**2.4,1/2.4)+.001,halfW*f));
      }
      tube(points,.003,s.grip,b,14,5);
    }

  }
  { // rear fender: arched shell that narrows and kicks up toward the tip, tucked under the seat
    const fk = [[-0.4, 0.06, 0.982, 0.028], [-0.36, 0.075, 0.97, 0.032], [-0.26, 0.095, 0.945, 0.038], [-0.12, 0.115, 0.915, 0.044], [0, 0.125, 0.89, 0.046], [0.16, 0.12, 0.872, 0.046]], n = 18;
    sweepMesh(n, i => { const x = -0.4 + 0.56 * i / (n - 1); return { p: V(x, lerpKeys(fk, x)[1], 0), side: V(0, 0, 1), up: V(0, 1, 0) }; },
      i => { const x = -0.4 + 0.56 * i / (n - 1), [w, , d] = lerpKeys(fk, x); return archRing(w, d, 0.006); }, plastic2, b, 'arch');
  }
  // airbox side, kickstand-free; lights
  const fb = rbox(0.05, 0.04, 0.05, 0.01, s.black, b, -0.3, 0.95, 0);
  root.userData.seat = V(0.62, 0.99, 0);
  root.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  root.userData.wheelie = th => { pivot.rotation.z = th; };
  return root;
}

// street/sport bike for the traffic lane: faired, cast wheels, lower clip-ons
export function makeStreetBike(o = {}) {
  const s = shared();
  const color = o.color ?? 0x1d3fbf;
  const paint = reg(new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const root = new THREE.Group(); root.userData.dynamic = true;
  const Rr = 0.32, Rf = 0.31, WB = 1.4;
  const b = new THREE.Group(); root.add(b);
  const rear = bikeWheel(Rr, 0.215, 0.19, { knobby: false, cast: true, disc: 0.11, discSide: 0.08 }); rear.position.set(0, Rr, 0); b.add(rear);
  const front = bikeWheel(Rf, 0.215, 0.13, { knobby: false, cast: true, disc: 0.15, discSide: -0.07 }); front.position.set(WB, Rf, 0); b.add(front);
  root.userData.wheels = [rear.userData.spin, front.userData.spin];
  const rake = 0.42, dir = V(-Math.sin(rake), Math.cos(rake), 0), fa = V(WB, Rf, 0), at = t => fa.clone().addScaledVector(dir, t);
  for (const z of [-0.09, 0.09]) { rod(at(0.0).setZ(z), at(0.36).setZ(z), 0.03, s.black, b, 12); rod(at(0.34).setZ(z), at(0.7).setZ(z), 0.026, s.stanchion, b, 12); }
  // fairing: nose, side panels, belly pan, tank, tail
  panel([[1.05, 0.62], [1.42, 0.82], [1.38, 0.98], [1.12, 1.12], [0.95, 1.02]], 0.36, paint, b, 0, 0.06);
  for (const z of [-1, 1]) panel([[0.62, 0.42], [1.05, 0.38], [1.25, 0.62], [1.05, 0.86], [0.72, 0.72]], 0.02, paint, b, z * 0.15, 0.01);
  rbox(0.45, 0.2, 0.3, 0.08, paint, b, 0.82, 0.92, 0);
  panel([[-0.21, 0.89], [0.14, 0.87], [0.55, 0.81], [0.55, 0.71], [0.12, 0.75], [-0.22, 0.83]], 0.25, paint, b, 0, 0.03);
  panel([[0.19, 0.84], [0.54, 0.83], [0.64, 0.84], [0.61, 0.78], [0.22, 0.79]], 0.26, s.seat, b, 0, 0.02);
  // Undertail, running lights, folding plate bracket and the rubber turn-signal stalks.
  const red = reg(new THREE.MeshPhysicalMaterial({color:0x8b2020, emissive:0xae2415, emissiveIntensity:0.28, roughness:0.22, clearcoat:1}));
  const amber = reg(new THREE.MeshPhysicalMaterial({color:0xbb6629, metalness:0.2, roughness:0.26, clearcoat:1}));
  rbox(0.027, 0.043, 0.208, 0.011, red, b, -0.246, 0.85, 0);
  const mounting = rbox(0.024, 0.17, 0.07, 0.008, s.black, b, -0.207, 0.746, 0); mounting.rotation.z = -0.29;
  const holder = new THREE.Group(); holder.position.set(-0.239, 0.722, 0); holder.rotation.z = -0.23; b.add(holder);
  rbox(0.021,0.117,0.207,0.008,s.black,holder);
  const number = new THREE.Mesh(new THREE.PlaneGeometry(0.195,0.105),
    new THREE.MeshStandardMaterial({map:tex(plate(o.color === 0x26272b ? 'M 627' : 'F 394'),1,1,true,false), roughness:0.58}));
  number.rotation.y = -Math.PI/2; number.position.x = -0.012; holder.add(number);
  for (const side of [-1,1]) {
    rod([-0.16,0.813,0.115*side], [-0.19,0.806,0.198*side],0.011,s.black,b);
    rbox(0.047,0.026,0.05,0.012,amber,b,-0.195,0.806,0.207*side);
    rod([0.36,0.48,0.12*side],[-0.13,0.81,0.10*side],0.018,s.engine,b);
  }
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), reg(new THREE.MeshPhysicalMaterial({ color: 0x222831, roughness: 0.05, transparent: true, opacity: 0.6 })));
  scr.position.set(1.22, 1.16, 0); scr.rotation.set(0, Math.PI / 2, 0); scr.rotateX(-0.9); b.add(scr);
  const hl = rbox(0.06, 0.06, 0.18, 0.02, reg(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0.4 })), b, 1.43, 0.86, 0); hl.rotation.z = -0.5;
  rbox(0.3, 0.22, 0.2, 0.04, s.engine, b, 0.75, 0.42, 0);
  tube([V(0.95, 0.55, 0.08), V(0.9, 0.3, 0.1), V(0.5, 0.28, 0.12), V(0.2, 0.42, 0.14)], 0.025, s.pipe, b, 40, 8);
  const sil = cyl(0.055, 0.05, 0.36, s.silencer, b, 0.1, 0.5, 0.15, 20); sil.rotation.z = Math.PI / 2 + 0.35;
  for (const z of [-1, 1]) { rbox(0.62, 0.07, 0.04, 0.015, s.alu, b, 0.3, 0.38, z * 0.1); }
  const steer = at(0.72), hb = steer.clone().add(V(-0.06, 0.0, 0));
  for (const z of [-1, 1]) { rod(hb.clone().setZ(z * 0.05), hb.clone().add(V(-0.05, -0.04, z * 0.33)), 0.012, s.alu, b); root.userData['grip' + (z < 0 ? 'L' : 'R')] = hb.clone().add(V(-0.04, -0.03, z * 0.3)); }
  for (const z of [-1, 1]) root.userData['peg' + (z < 0 ? 'L' : 'R')] = V(0.45, 0.38, z * 0.16);
  root.userData.seat = V(0.48, 0.837, 0);
  root.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  root.userData.body = b;
  return root;
}
