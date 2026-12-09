// Cars and the UTV: lofted bodies (cross-sections swept along the car with real wheel wells), separate greenhouse with
// pillars/glass, clearcoat flake paint with panel-gap detail, chrome trim, lathe-turned wheels. Car frame: +x forward, +y up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, tex, rng, lerp, clamp, sstep, rbox, box, cyl, rod, tube, normalFromHeight, canvasHeight, settings } from './util.js';
import * as TX from './textures.js';

export const vehicleMats = new Set(); // materials that should reflect the street probe
const reg = m => (vehicleMats.add(m), m);

// ------------------------------------------------------------------ shared materials
const M = {};
function mats() {
  if (M.chrome) return M;
  M.chrome = reg(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.055 }));
  M.chromeSoft = reg(new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 1, roughness: 0.18 }));
  M.chromeRim = reg(new THREE.MeshStandardMaterial({ color: 0xc1c7cf, metalness: 1, roughness: 0.16, envMapIntensity: 0.78 }));
  M.wheelFace = reg(new THREE.MeshStandardMaterial({color:0x78838c,metalness:0.98,roughness:0.215,envMapIntensity:0.73}));
  M.alloy = reg(new THREE.MeshStandardMaterial({ color: 0xc3c7cb, metalness: 1, roughness: 0.28 }));
  M.bumper = reg(new THREE.MeshStandardMaterial({ color: 0x5f6368, metalness: 0.85, roughness: 0.5 }));   // old dull satin bumper, weathered dark
  M.bumperSatin = reg(new THREE.MeshStandardMaterial({ color: 0x69727a, metalness: 0.8, roughness: 0.34 }));
  M.black = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.75 });
  M.under = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.95 });
  M.trimBlack = reg(new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.35, clearcoat: 0.5 }));
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.82 });
  const tr = tex(TX.tread(), 1, 1, false); tr.repeat.set(3, 1);
  M.tire = new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.82, bumpMap: tr, bumpScale: 0.0024 });
  M.glass = reg(new THREE.MeshPhysicalMaterial({ color: 0x151b20, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.9, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 0.8 }));   // tinted: reads dark, sky glints only
  M.glass.userData.occluder = true;   // in the depth/shadow stand-ins: shades the cabin, and AO is taken on the pane, not the seats behind it
  M.lens = reg(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0.4, clearcoat: 1 }));
  M.amber = reg(new THREE.MeshPhysicalMaterial({ color: 0xffa21a, roughness: 0.15, transmission: 0, clearcoat: 1, emissive: 0x803c00, emissiveIntensity: 0.3 }));
  // classic tail lamps: a smooth glossy outer lens (clearcoat, carries the sky) over faceted optics (normal-mapped base layer
  // with a glow map, so the facets sparkle red in the sun and the lit half glows through its pattern)
  const tr2 = tex(TX.tailPillows(), 1, 1, true, false), pil = tex(normalFromHeight(TX.tailPillowHeight(), 512, 128, 1.6), 1, 1, false, false);
  const lamp = (color, emissive, ei) => reg(new THREE.MeshPhysicalMaterial({ map: tr2, color, roughness: 0.2, metalness: 0.25, normalMap: pil, normalScale: new THREE.Vector2(0.9, 0.9),
    clearcoat: 1, clearcoatRoughness: 0.015, specularIntensity: 1, emissive, emissiveMap: tr2, emissiveIntensity: ei, envMapIntensity: 1.4 }));
  M.tailRib = lamp(0xb8b8b8, 0xff3a2a, 0.35);
  M.tailLit = lamp(0xffffff, 0xff3318, 3.4);   // brake lamps on (the donk is held in traffic): bright enough to bloom in daylight
  M.tail = lamp(0xd0d0d0, 0xff3a2a, 0.3);       // lamps off in daylight: deep red lens
  // A reflector pocket spreads the bulb over a rectangular ribbed lens. The lit cell
  // stays red all the way to its gasket, with a warmer filament core behind the prisms.
  const filament = canvas(256, 128), fc = filament.getContext('2d');
  const optic = fc.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const u = (x + 0.5) / 128 - 1, v = (y + 0.5) / 64 - 1;
    const radius = (Math.abs(u * 1.12) ** 3.7 + Math.abs(v * 1.05) ** 3.7) ** (1 / 3.7);
    const hot = Math.exp(-2.1 * radius * radius), rib = 0.945 + 0.055 * Math.cos(y * 0.56);
    const i = (y * 256 + x) * 4;
    optic.data[i] = (118 + 135 * hot) * rib;
    optic.data[i + 1] = (96 + 154 * hot) * rib;
    optic.data[i + 2] = (86 + 149 * hot) * rib;
    optic.data[i + 3] = 255;
  }
  fc.putImageData(optic, 0, 0);
  M.classicBulb = lamp(0x9a7473, 0xff4537, 1.12);
  M.classicBulb.emissiveMap = tex(filament, 1, 1, true, false);
  M.classicOuter = lamp(0xd2b7b7, 0xe22d20, 0.52);
  M.classicBulb.envMapIntensity = M.classicOuter.envMapIntensity = 0.44;
  M.lampBezel = reg(new THREE.MeshStandardMaterial({ color: 0x81878b, roughness: 0.28, metalness: 0.81 }));
  M.interior = new THREE.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.8 });
  M.seat = new THREE.MeshStandardMaterial({ color: 0x3a2d26, roughness: 0.6 });
  // inside face of the roof and pillars: the greenhouse is a single outward-facing skin, so from a low camera the
  // view through the rear glass would hit its culled back faces and the car would read as a convertible
  M.headliner = new THREE.MeshStandardMaterial({ color: 0x2e2a27, roughness: 0.92, side: THREE.BackSide });
  M.none = new THREE.MeshBasicMaterial({ visible: false });
  M.brake = new THREE.MeshStandardMaterial({ color: 0x55585b, metalness: 0.8, roughness: 0.45 });
  M.caliper = new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: 0.4 });
  const gr = tex(TX.grille(), 1, 1, true, false);
  M.grille = reg(new THREE.MeshStandardMaterial({ map: gr, metalness: 0.85, roughness: 0.3 }));
  M.shadow = new THREE.MeshBasicMaterial({ map: tex(TX.radialShadow(), 1, 1, false, false), transparent: true, depthWrite: false, opacity: 0.85, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2 });
  M.shadow.map.colorSpace = THREE.NoColorSpace;
  return M;
}

// panel gaps, handles shadows and road dirt, drawn in body (u = x/L + .5, v = around-section) space
function bodyDetail(spec, L) {
  const W = 2048, H = 512, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(spec.seed || 3);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  const U = x => (x / L + 0.5) * W, Vy = v => (1 - v) * H;
  // dirt toward the rocker and behind the wheels
  const dirt = spec.dirt ?? 0.4;
  let g = ctx.createLinearGradient(0, Vy(0.5), 0, Vy(0.15)); g.addColorStop(0, 'rgba(120,100,80,0)'); g.addColorStop(1, `rgba(110,92,72,${0.55 * dirt})`);
  ctx.fillStyle = g; ctx.fillRect(0, Vy(0.5), W, Vy(0.15) - Vy(0.5));
  for (let i = 0; i < 300 * dirt; i++) { ctx.fillStyle = `rgba(105,88,70,${r() * 0.25})`; ctx.fillRect(r() * W, Vy(0.18 + r() * 0.32), 1 + r() * 4, 1 + r() * 10); }
  // gaps
  ctx.strokeStyle = 'rgba(34,34,36,0.8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';   // ~6 mm seams: dark, not drawn-on black
  const line = (x0, v0, x1, v1) => { ctx.beginPath(); ctx.moveTo(U(x0), Vy(v0)); ctx.lineTo(U(x1), Vy(v1)); ctx.stroke(); };
  for (const x of spec.doors) line(x, 0.25, x, 0.8);
  line(spec.hoodX, 0.76, spec.hoodX, 1.0); line(spec.hoodX, 0.77, L / 2 - 0.02, 0.77);
  line(spec.trunkX, 0.76, spec.trunkX, 1.0); line(spec.trunkX, 0.77, -L / 2 + 0.02, 0.77);
  // fuel door
  const fx = spec.fuelX ?? -1.75; ctx.save(); ctx.strokeStyle = 'rgba(34,34,36,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(U(fx), Vy(0.66), U(fx + 0.17) - U(fx), Vy(0.56) - Vy(0.66), 7); ctx.stroke(); ctx.restore();
  // key-lock dimples under handles
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (const x of spec.handles) ctx.fillRect(U(x - 0.1), Vy(0.705), U(x + 0.1) - U(x - 0.1), 4);
  const map = tex(c, 1, 1, true, false);
  const h = canvasHeight(c); const nrm = tex(normalFromHeight(h, W, H, 3), 1, 1, false, false);
  return { map, nrm };
}

// ------------------------------------------------------------------ lofting
// stations: [{x, pts:[[z,y],...]}] half profile with pts[0] and pts[n-1] on the centre line (z=0) when closed.
// segMat[i]: material slot of half-segment i (pts[i] -> pts[i+1]); vs[i]: texture v of pts[i]. Hard edges where material changes.
function loft(stations, segMat, vs, L, { closed = true, caps = true, capMat = 0, cabinOpening = null, smoothStations = false, pressedTail = false } = {}) {
  const n = stations[0].pts.length;
  // loop of (pointIndex, side)
  const loop = []; for (let i = 0; i < n; i++) loop.push([i, 1]);
  if (closed) for (let i = n - 2; i >= 1; i--) loop.push([i, -1]); else for (let i = n - 1; i >= 0; i--) if (!(i === n - 1 && stations[0].pts[i][0] === 0)) loop.push([i, -1]);
  const M_ = loop.length, nSeg = closed ? M_ : M_ - 1;
  const segMatOf = j => segMat[Math.min(loop[j][0], loop[(j + 1) % M_][0])];
  const P = [], N = [], UV = [], I = [], groups = [];
  const sample = (s, j) => {
    const [index, sign] = loop[(j + M_) % M_], station = stations[s], [z, y] = station.pts[index];
    return new THREE.Vector3(station.x, y, sign * z);
  };
  // runs of equal material
  let j = 0;
  const runs = [];
  while (j < nSeg) { const m = segMatOf(j); let k = j; while (k + 1 < nSeg && segMatOf(k + 1) === m) k++; runs.push({ a: j, b: k + 1, m }); j = k + 1; }
  for (const run of runs) {
    const start = I.length, base = P.length / 3, cols = run.b - run.a + 1;
    for (let s = 0; s < stations.length; s++) {
      const st = stations[s];
      for (let c = 0; c < cols; c++) {
        const [pi, side] = loop[(run.a + c) % M_], p = st.pts[pi];
        P.push(st.x, p[1], p[0] * side); UV.push(st.x / L + 0.5, (st.vs || vs)[pi]);
        if (smoothStations) {
          // Unequal triangle areas at dense arch stations bias averaged vertex normals,
          // leaving a sawtooth reflection on otherwise continuous hood and deck panels.
          const j = run.a + c, here = sample(s,j);
          const along = new THREE.Vector3(), around = new THREE.Vector3();
          if (s > 0) along.add(here.clone().sub(sample(s-1,j)).normalize());
          if (s+1 < stations.length) along.add(sample(s+1,j).sub(here).normalize());
          if (c > 0) around.add(here.clone().sub(sample(s,j-1)).normalize());
          if (c+1 < cols) around.add(sample(s,j+1).sub(here).normalize());
          N.push(...along.cross(around).normalize().toArray());
        }
      }
    }
    for (let s = 0; s < stations.length - 1; s++) for (let c = 0; c < cols - 1; c++) {
      if (cabinOpening) {
        const x = (stations[s].x + stations[s+1].x) / 2;
        const j = run.a+c, innerEdge = Math.min(loop[j][0], loop[(j+1) % M_][0]);
        if (x > cabinOpening[0] && x < cabinOpening[1] && innerEdge >= cabinOpening[2]) continue;
      }
      const a = base + s * cols + c, b = a + 1, d = a + cols, e = d + 1;
      I.push(a, d, e, a, e, b);
    }
    groups.push({ start, count: I.length - start, m: run.m });
  }
  if (caps && closed) for (const [si, dir] of [[0, -1], [stations.length - 1, 1]]) {
    const st = stations[si], start = I.length, base = P.length / 3;
    let cz = 0, cy = 0; for (const [pi, side] of loop) { cy += st.pts[pi][1] / M_; }
    if (pressedTail && si === 0) {
      // Form the pressed steel around the lamp and plate openings. Rings meet
      // the original loft exactly at the perimeter, with a shallow recessed belt
      // that catches a different part of the street in each vertical slice.
      const vertices = [st.x + 0.014, cy, 0], indices = [], rings = 14;
      for (let k = 1; k <= rings; k++) {
        const t = k / rings;
        for (const [pi, side] of loop) {
          const [edgeZ, edgeY] = st.pts[pi], z = side * edgeZ * t, y = lerp(cy, edgeY, t);
          const belt = 0.016 * Math.exp(-((y - cy - 0.028) ** 2) / 0.008);
          const dish = 0.008 * Math.exp(-(z ** 2) / 0.065);
          const depth = (0.002 + belt + dish) * (1 - sstep(0.69, 1, t));
          vertices.push(st.x + depth, y, z);
        }
        for (let i = 0; i < M_; i++) {
          const a = 1 + (k-1)*M_ + i, b = 1 + (k-1)*M_ + (i+1)%M_;
          if (k === 1) indices.push(0, a, b);
          else indices.push(a - M_, a, b, a - M_, b, b - M_);
        }
      }
      const cap = new THREE.BufferGeometry();
      cap.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); cap.setIndex(indices); cap.computeVertexNormals();
      P.push(...vertices); N.push(...cap.attributes.normal.array);
      for (let i=0; i<vertices.length; i+=3) UV.push(0.5 + vertices[i+2]/L, 0.5 + (vertices[i+1]-cy)/L);
      for (const index of indices) I.push(base + index);
      groups.push({ start, count: indices.length, m: capMat });
      cap.dispose(); continue;
    }
    P.push(st.x, cy, cz); UV.push(smoothStations ? 0.5 : Number(si > 0), 0.5); N.push(dir,0,0);
    for (const [pi, side] of loop) {
      const p = st.pts[pi]; P.push(st.x, p[1], p[0] * side);
      if (smoothStations) UV.push(0.5 + p[0] * side / L, 0.5 + (p[1] - cy) / L);
      else UV.push(Number(si > 0), vs[pi]);
      N.push(dir,0,0);
    }
    for (let k = 0; k < M_; k++) { const a = base + 1 + k, b = base + 1 + ((k + 1) % M_); if (dir > 0) I.push(base, b, a); else I.push(base, a, b); }
    groups.push({ start, count: I.length - start, m: capMat });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I); groups.forEach(gr => g.addGroup(gr.start, gr.count, gr.m));
  if (smoothStations) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  else g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ car specs
const TYPES = {
  sedan70: { L: 5.3, W: 1.98, fx: 1.6, rx: -1.42, belt: 0.95, roof: 1.39, floor: 0.23, cab: [-1.15, -0.45, 0.6, 1.22], cornerF: 0.12, cornerR: 0.1, crown: 0.025, tumble: 0.13, hoodDrop: 0.03, deckDrop: 0.045,
    doors: [0.98, 0.02, -0.04, -0.93], handles: [0.12, -0.84], hoodX: 1.28, trunkX: -1.2, fuelX: -2.28, windows: [[-0.78, -0.08], [0.02, 2]], fourDoor: true, boxy: 1 },
  coupe: { L: 4.75, W: 1.92, fx: 1.42, rx: -1.3, belt: 0.86, roof: 1.27, floor: 0.2, cab: [-1.45, -0.55, 0.3, 1.02], cornerF: 0.28, cornerR: 0.22, crown: 0.04, tumble: 0.16, hoodDrop: 0.09, deckDrop: 0.0,
    doors: [0.95, -0.5], handles: [-0.4], hoodX: 1.08, trunkX: -1.55, fuelX: -1.6, windows: [[-1.05, 2]], fourDoor: false, boxy: 0.4, fastback: true },
  modern: { L: 4.75, W: 1.84, fx: 1.4, rx: -1.35, belt: 0.98, roof: 1.46, floor: 0.2, cab: [-1.25, -0.5, 0.45, 1.25], cornerF: 0.2, cornerR: 0.2, crown: 0.045, tumble: 0.17, hoodDrop: 0.07, deckDrop: 0.0,
    doors: [0.95, 0.0, -0.06, -0.9], handles: [0.1, -0.8], hoodX: 1.28, trunkX: -1.3, fuelX: -1.55, windows: [[-0.85, -0.08], [0.02, 2]], fourDoor: true, boxy: 0.2 },
};

// ------------------------------------------------------------------ wheel motion blur
// A camera shutter (1/60 s here) smears spokes along the arc they sweep while it is open. A blurred wheel keeps a fan of
// faint copies of its spokes spread over that arc (trailing behind the motion); spinBlur() swaps them in for the sharp
// spokes once the sweep is wider than a thin spoke and re-spreads them every frame from the wheel's spin rate.
const SHUTTER = 1 / 60;
export function addSpinBlur(spin, spokes) {
  const ghosts = [], samples = settings.live ? 3 : 7;
  for (const o of spokes) {
    const m = reg(o.material.clone()); m.transparent = true; m.depthWrite = false; m.opacity = Math.min(1, 1.6 / samples); m.userData.unique = true;
    o.userData.keep = true;
    for (let i = 0; i < samples; i++) {
      const g = new THREE.Mesh(o.geometry, m); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); g.userData.keep = true;
      const pv = new THREE.Group(); pv.add(g); pv.visible = false; pv.userData.keep = true; spin.add(pv); ghosts.push({ pv, i });
    }
  }
  spin.userData.blur = { spokes, ghosts, samples };
}
// rate: the wheel's spin rate (rad/s, the sign it turns with)
export function spinBlur(spin, rate) {
  const b = spin.userData.blur; if (!b) return;
  const sweep = -rate * SHUTTER, on = Math.abs(sweep) > 0.012;
  for (const o of b.spokes) o.visible = !on;
  for (const g of b.ghosts) { g.pv.visible = on; g.pv.rotation.z = sweep * g.i / (b.samples - 1); }
}

// ------------------------------------------------------------------ wheels
function tireGeo(R, rimR, w, broad) {
  const p = broad ? [[rimR-0.003,-w*0.47],[rimR+0.017,-w*0.50],[rimR+0.049,-w*0.54],[R-0.04,-w*0.545],
    [R-0.021,-w*0.513],[R-0.01,-w*0.46],[R-0.003,-w*0.38],[R,-w*0.26],[R,w*0.26],[R-0.003,w*0.38],
    [R-0.01,w*0.46],[R-0.021,w*0.513],[R-0.04,w*0.545],[rimR+0.049,w*0.54],[rimR+0.017,w*0.5],[rimR-0.003,w*0.47]] :
    [[rimR, -w / 2], [R - 0.035, -w / 2], [R - 0.012, -w / 2 + 0.014], [R - 0.002, -w / 2 + 0.035], [R, -w / 4], [R, w / 4], [R - 0.002, w / 2 - 0.035], [R - 0.012, w / 2 - 0.014], [R - 0.035, w / 2], [rimR, w / 2]];
  const g = new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 56);
  g.rotateX(Math.PI / 2); return g; // axis -> z
}
function wheel(o) {
  const m = mats(), R = o.R, rimR = o.rimR, w = o.w;
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); g.userData.spin = spin;
  const tire = new THREE.Mesh(tireGeo(R, rimR, w, o.rim === 'donk'), m.tire); tire.castShadow = true; spin.add(tire);
  if (o.rim === 'donk') {
    // The moulded kerb rib and narrow witness ring remain visible on the shaded sidewall.
    for (const [radius, bead] of [[rimR + 0.028, 0.0027], [R - 0.047, 0.0018]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, bead, 5, 64), m.rubber);
      ring.position.z = w*(radius > R-0.055 ? 0.545 : 0.521); spin.add(ring);
    }
    const drum = cyl(rimR*0.8,rimR*0.87,0.079,m.under,g,0,0,-w/2+0.025,40);
    drum.rotation.x = Math.PI/2;
  }
  // rim barrel + lip (lathe), outer face at +z
  const rimMat = o.rim === 'steel' ? m.chromeSoft : o.rim === 'alloy' ? m.alloy : m.chromeRim;
  const prof = [[rimR - 0.02, -w / 2 + 0.01], [rimR - 0.005, -w / 2 + 0.01], [rimR, -w / 2 + 0.02], [rimR - 0.012, -w / 2 + 0.05], [rimR - 0.012, w / 2 - 0.06], [rimR + 0.004, w / 2 - 0.03], [rimR + 0.016, w / 2 - 0.012], [rimR + 0.012, w / 2], [rimR - 0.008, w / 2 + 0.004], [rimR - 0.03, w / 2 - 0.01]];
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 56), rimMat);
  barrel.geometry.rotateX(Math.PI / 2); spin.add(barrel);
  // brake disc + caliper (visible between spokes)
  const disc = cyl(rimR * 0.78, rimR * 0.78, 0.028, m.brake, g, 0, 0, w / 2 - 0.11, 40); disc.rotation.x = Math.PI / 2;
  const cal = rbox(0.1, rimR * 0.55, 0.05, 0.015, o.caliper ? m.caliper : m.brake, g, -rimR * 0.5, rimR * 0.25, w / 2 - 0.08); cal.rotation.z = 0.5;
  // spokes
  const face = w / 2 - (o.rim === 'donk' ? 0.043 : 0.02), n = o.spokes || (o.rim === 'donk' ? 6 : o.rim === 'alloy' ? 5 : 0);
  const sp = [];
  if (o.rim === 'steel') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rimR * 0.95, 40, 8, 0, Math.PI * 2, 0, 0.42), m.chromeSoft); cap.rotation.x = Math.PI / 2; cap.scale.set(1, 0.35, 1); cap.position.z = face - 0.06; spin.add(cap);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = box(0.012, rimR * 0.5, 0.01, m.black, spin, Math.cos(a) * rimR * 0.62, Math.sin(a) * rimR * 0.62, face - 0.02); b.rotation.z = a - Math.PI / 2; }
  } else {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const shape = new THREE.Shape();
      const r0 = rimR * 0.24, r1 = rimR - 0.012, w0 = o.rim === 'donk' ? 0.045 : 0.07, w1 = o.rim === 'donk' ? 0.06 : 0.1, tw = o.rim === 'donk' ? 0.35 : 0;
      shape.moveTo(r0, -w0 / 2); shape.lineTo(r1, -w1 / 2 + tw * 0.15); shape.lineTo(r1, w1 / 2 + tw * 0.15); shape.lineTo(r0, w0 / 2); shape.closePath();
      const eg = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
      eg.rotateZ(a); eg.translate(0, 0, face - 0.06);
      // dish: push spoke roots outward (concave face)
      const pa = eg.attributes.position;
      for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), y = pa.getY(k), rr = Math.hypot(x, y); pa.setZ(k, pa.getZ(k) - (1 - rr / rimR) * (o.rim === 'donk' ? 0.071 : 0.02)); }
      eg.computeVertexNormals(); sp.push(eg);
      if (o.rim === 'donk') { // second, thinner twisted blade between spokes
        const s2 = new THREE.Shape(); s2.moveTo(r0 * 1.2, -0.012); s2.lineTo(r1, -0.01); s2.lineTo(r1, 0.016); s2.lineTo(r0 * 1.2, 0.012); s2.closePath();
        const e2 = new THREE.ExtrudeGeometry(s2, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 });
        e2.rotateZ(a + Math.PI / n); e2.translate(0, 0, face - 0.05); sp.push(e2);
      }
    }
    if (sp.length) {
      const mesh = new THREE.Mesh(mergeGeometries(sp.map(x => { x.deleteAttribute('uv'); return x; })), o.rim === 'donk' ? m.wheelFace : rimMat); mesh.castShadow = true; spin.add(mesh);
      if (o.blur) addSpinBlur(spin, [mesh]);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.27, rimR * 0.3, 0.06, 32), rimMat); hub.rotation.x = Math.PI / 2; hub.position.z = face - 0.02; spin.add(hub);
    const capc = new THREE.Mesh(new THREE.SphereGeometry(rimR * 0.16, 24, 8, 0, Math.PI * 2, 0, 0.9), rimMat); capc.rotation.x = Math.PI / 2; capc.position.z = face + 0.005; spin.add(capc);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, nut = cyl(0.011, 0.013, 0.03, m.chrome, spin, Math.cos(a) * rimR * 0.2, Math.sin(a) * rimR * 0.2, face + 0.015, 6); nut.rotation.x = Math.PI / 2; }
  }
  return g;
}

// A pillarless hardtop has separate pieces of curved glass. The rear pane wraps around
// the roof corners and the side windows rake with the posts at both ends.
function passengerCabin(root, T, belt, roof, hw, paint, m, modern) {
  const [rearFoot, rearRoof, frontRoof, frontFoot] = T.cab;
  const enamel = reg(paint.clone());
  enamel.map = enamel.clearcoatNormalMap = null;
  const glass = reg(new THREE.MeshPhysicalMaterial({
    color: 0x111a18, roughness: 0.045, metalness: 0.02, ior: 1.52,
    clearcoat: modern ? 0.22 : 0, clearcoatRoughness: 0.04, envMapIntensity: modern ? 0.62 : 0.27,
    transparent: true, opacity: modern ? 0.62 : 0.81, depthWrite: false, side: THREE.DoubleSide,
  }));
  const heating = canvas(768,384), hc = heating.getContext('2d');
  hc.fillStyle='#fff'; hc.fillRect(0,0,768,384); hc.fillStyle='#89694b';
  for (let i=0;i<11;i++) hc.fillRect(17,40+i*28,734,0.86);
  hc.fillStyle='#9b7953'; hc.fillRect(17,36,2,291); hc.fillRect(749,36,2,291);
  glass.map = tex(heating,1,1,true,false);
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `diffuseColor.a += (1.0 - diffuseColor.a) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
       #ifdef USE_MAP
         float filament = 1.0-texture2D(map,vMapUv).g;
         diffuseColor.a += (1.0-diffuseColor.a)*filament*0.54;
         outgoingLight = mix(outgoingLight,vec3(0.105,0.068,0.043),filament*0.43);
       #endif
       #include <opaque_fragment>`);
  };
  glass.userData.occluder = true;
  const sideGlass = reg(glass.clone()); sideGlass.map = null; sideGlass.opacity = modern ? 0.42 : 0.43; sideGlass.envMapIntensity = 0.55;
  sideGlass.onBeforeCompile = glass.onBeforeCompile; sideGlass.userData.occluder = false;
  const windshield = reg(glass.clone()); windshield.map = null; windshield.opacity = modern ? 0.48 : 0.72; windshield.envMapIntensity = 0.48;
  windshield.onBeforeCompile = glass.onBeforeCompile; windshield.userData.occluder = !modern;
  const footprint = t => ({
    back: lerp(rearFoot, rearRoof, t) - 0.035 * Math.sin(t * Math.PI),
    front: lerp(frontFoot, frontRoof, t) + 0.022 * Math.sin(t * Math.PI),
    w: hw - (modern ? 0.095 : 0.049) - T.tumble * t - 0.035 * t * t - 0.021*sstep(0.89,1,t),
  });
  const xyz = (x, z, t) => {
    const { back, front, w } = footprint(t);
    const mid = (front + back) / 2, xn = (x - mid) / ((front - back) / 2);
    const y = lerp(belt + 0.018, roof - (modern ? 0.072 : 0.027), t) + (1 - (z / w) ** 2) * (0.018 + t * 0.032) + t * (modern ? 0.087 : 0.036) * (1 - xn * xn);
    return new THREE.Vector3(x, y, z);
  };
  const edgeX = (end, t) => end < 0 ? footprint(t).back : footprint(t).front;
  const radiusX = modern ? 0.235 : 0.135, radiusZ = modern ? 0.135 : 0.094, bow = modern ? 0.092 : 0.078;
  const screen = (end, u, t) => {
    const w = footprint(t).w, s = 2 * u - 1;
    return xyz(edgeX(end, t) - end * bow * s * s, s * (w - radiusZ), t);
  };
  const corner = (end, side, u, t) => {
    const a = u * Math.PI / 2;
    const x = edgeX(end, t) - end * (bow + radiusX * (1 - Math.cos(a)));
    return xyz(x, side * (footprint(t).w - radiusZ * (1 - Math.sin(a))), t);
  };
  const flank = (side, u, t) => {
    const { back, front, w } = footprint(t);
    const bulge = 0.013*Math.sin(Math.PI*u)*Math.sin(Math.PI*t);
    return xyz(lerp(back + bow + radiusX, front - bow - radiusX, u), side * (w+bulge), t);
  };
  // Each material boundary follows the sheet surface, including the inset rubber glazing bead.
  function panel(point, nu, nv, material, outward, u0 = 0, u1 = 1, t0 = 0, t1 = 1) {
    const positions = [], uv = [], idx = [];
    const normal = point(u1, t0).sub(point(u0, t0)).cross(point(u0, t1).sub(point(u0, t0)));
    const flip = normal.dot(outward) < 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = lerp(u0, u1, (1-Math.cos(Math.PI*i/nu))/2), t = lerp(t0, t1, j / nv);
      positions.push(...point(u, t).toArray()); uv.push(u, t);
      if (j < nv && i < nu) {
        const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    root.add(new THREE.Mesh(g, material));
  }
  function rail(point, t, radius, material) {
    const points = Array.from({ length: 49 }, (_, i) => point((1-Math.cos(Math.PI*i/48))/2, t));
    tube(points, radius, material, root, 52, 6);
  }
  for (const end of [-1, 1]) {
    const outward = new THREE.Vector3(end, 0, 0), face = (u,t) => screen(end,u,t);
    const cornerFalloff = u => Math.exp(-Math.min(u,1-u)/0.027);
    const lower = u => 0.031 + 0.039*cornerFalloff(u);
    const upper = u => 0.956 - (modern ? 0.155 : 0.12)*cornerFalloff(u);
    const band = (lo,hi) => (u,t) => face(u,lerp(lo(u),hi(u),t));
    const pane = band(lower,upper);
    panel(band(()=>0,lower), 36, 2, enamel, outward);
    panel(pane, 36, 8, end < 0 ? glass : windshield, outward);
    panel(band(upper,()=>1), 36, 3, enamel, outward);
    rail(pane, 0, 0.006, m.trimBlack); rail(pane, 1, 0.006, m.trimBlack);
    for (const side of [-1, 1]) {
      const curved = (u,t) => corner(end,side,u,t);
      panel(curved, 10, 7, enamel, new THREE.Vector3(end, 0, side));
      tube(Array.from({ length: 9 }, (_, i) => curved(0, lerp(lower(0), upper(0), i / 8))), 0.0055, m.trimBlack, root, 10, 6);
    }
  }
  for (const side of [-1, 1]) {
    const face = (u,t) => flank(side,u,t), out = new THREE.Vector3(0, 0, side);
    panel(face, 12, 1, enamel, out, 0, 1, 0, 0.055);
    panel(face, 12, 1, enamel, out, 0, 1, 0.934, 1);
    // Fixed triangular quarter light beside the frameless door glass.
    const cut = (t) => lerp(modern ? 0.19 : 0.088, 0.032, t);
    const split = t => lerp(0.53,0.38,t), next = t => split(t)+(modern ? 0.062 : 0.018);
    const region = (left, right) => (u,t) => face(lerp(left(t), right(t), u), t);
    panel(region(()=>0, cut), 4, 6, enamel, out, 0, 1, 0.055, 0.934);
    panel(region(cut,split), 10, 9, sideGlass, out, 0, 1, 0.055, 0.934);
    panel(region(split,next), 2, 8, m.trimBlack, out, 0, 1, 0.055, 0.934);
    panel(region(next,()=>1), 12, 9, sideGlass, out, 0, 1, 0.055, 0.934);
    rail(face, 0.055, 0.006, modern ? m.trimBlack : m.chromeSoft); rail(face, 0.934, 0.005, m.trimBlack);
  }
  // Close the roof with concentric contours following the stamped crown and rounded corners.
  const outline = [];
  function append(fn, reverse = false, n = 12) {
    for (let i = 0; i < n; i++) outline.push(fn(reverse ? 1 - i / n : i / n));
  }
  append(u => screen(-1,u,1)); append(u => corner(-1,1,u,1));
  append(u => flank(1,u,1)); append(u => corner(1,1,u,1), true);
  append(u => screen(1,u,1), true); append(u => corner(1,-1,u,1));
  append(u => flank(-1,u,1), true); append(u => corner(-1,-1,u,1), true);
  const center = (rearRoof + frontRoof) / 2, positions = [], uv = [], idx = [], n = outline.length;
  for (let j = 0; j < 5; j++) {
    const f = (j + 1) / 5;
    for (const p of outline) {
      const x = lerp(center, p.x, f), z = p.z * f;
      positions.push(...xyz(x,z,1).toArray()); uv.push((x - rearRoof) / (frontRoof - rearRoof), (z / hw + 1) / 2);
    }
    if (j) for (let i = 0; i < n; i++) {
      const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n;
      idx.push(a, a+n, b, b, a+n, b+n);
    }
  }
  positions.push(...xyz(center,0,1).toArray()); uv.push(0.5, 0.5);
  for (let i = 0; i < n; i++) idx.push(5*n, i, (i+1) % n);
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  root.add(new THREE.Mesh(g,enamel), new THREE.Mesh(g,m.headliner));
}

function stampedBumper(root, x, y, hw, m) {
  const route = [
    [0.35,-hw], [0.11,-hw-0.013], [-0.075,-hw-0.014], [-0.116,-hw+0.015],
    [-0.14,-hw+0.075], [-0.147,-hw+0.22], [-0.167,0],
    [-0.147,hw-0.22], [-0.14,hw-0.075], [-0.116,hw-0.015],
    [-0.075,hw+0.014], [0.11,hw+0.013], [0.35,hw],
  ].map(([a,b]) => new THREE.Vector3(x+a, y, b));
  const curve = new THREE.CatmullRomCurve3(route, false, 'centripetal');
  // Offset, elevation pairs trace the rolled top lip, convex impact face and lower return.
  const section = [[-0.075,0.092], [-0.032,0.099], [-0.002,0.093], [0.017,0.079],
    [0.024,0.064], [0.0245,0.061], [0.024,-0.051], [0.023,-0.055], [0.019,-0.065],
    [0.004,-0.079], [-0.029,-0.101], [-0.042,-0.102], [-0.074,-0.086]];
  const positions = [], uv = [], indices = [], segments = 76;
  for (let i = 0; i <= segments; i++) {
    const u = i/segments, p = curve.getPointAt(u), dir = curve.getTangentAt(u);
    for (let j = 0; j < section.length; j++) {
      const [offset, h] = section[j];
      positions.push(p.x - dir.z * offset, p.y + h, p.z + dir.x * offset);
      uv.push(u, j / (section.length-1));
      if (i && j) {
        const d = i * section.length + j, a = d - section.length - 1;
        indices.push(a, d, a+section.length, a, a+1, d);
      }
    }
  }
  for (const end of [0, segments]) for (let j = 1; j < section.length-1; j++) {
    const k = end * section.length;
    if (end) indices.push(k,k+j,k+j+1); else indices.push(k,k+j+1,k+j);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(indices);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  // Fine abrasion is horizontal on the old plated steel. The top of the bar
  // still catches the sky; the impact face has dull handling marks and tiny pits.
  const wear = canvas(1024,128), ctx = wear.getContext('2d'), random = rng(2419);
  ctx.fillStyle = '#e0e3e5'; ctx.fillRect(0,0,1024,128);
  for (let i=0;i<1100;i++) {
    const x = random()*1024, y = random()*128;
    ctx.fillStyle = random()<0.63 ? 'rgba(68,64,57,.09)' : 'rgba(255,255,250,.36)';
    ctx.fillRect(x,y,0.6+random()**3*23,0.35+random()*0.55);
  }
  for (let i=0;i<80;i++) {
    ctx.fillStyle = 'rgba(67,57,44,.23)';
    ctx.fillRect(random()*1024,random()*128,0.7+random()*2.8,0.6+random()*1.2);
  }
  const finish = reg(m.bumperSatin.clone()); finish.map = tex(wear,1,1,true,false);
  root.add(new THREE.Mesh(g,finish));
  for (const side of [-1,1]) {
    const endSeal = rbox(0.018,0.167,0.055,0.007,m.rubber,root,x+0.31,y,side*(hw-0.008));
    endSeal.rotation.z = -0.06;
    for (const ratio of [0.28,0.72]) {
      const z = side*hw*ratio, bx = x-0.191+0.014*(ratio**1.5);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.0095,12,6),m.bumper);
      head.position.set(bx,y-0.012,z); head.scale.set(0.31,1,1); root.add(head);
    }
  }
}

// The front cover bridges three recessed cooling openings. The radiator sits
// behind the painted edge so its shadow and parallax hold from either quarter.
function sportFascia(root, x, y, width, paint, m) {
  const hw = width/2-0.045, cover = new THREE.Shape(), low = -0.17, high = 0.14;
  cover.moveTo(-hw+0.075,low); cover.lineTo(hw-0.075,low);
  cover.quadraticCurveTo(hw,low,hw,low+0.08); cover.lineTo(hw,high-0.06);
  cover.quadraticCurveTo(hw,high,hw-0.07,high); cover.lineTo(-hw+0.07,high);
  cover.quadraticCurveTo(-hw,high,-hw,high-0.06); cover.lineTo(-hw,low+0.08);
  cover.quadraticCurveTo(-hw,low,-hw+0.075,low);
  function duct(cx, bottomHalf, topHalf, height) {
    const p = new THREE.Path(), cy = -0.03, h = height/2, r = 0.014;
    p.moveTo(cx-bottomHalf+r,cy-h); p.quadraticCurveTo(cx-bottomHalf,cy-h,cx-bottomHalf,cy-h+r);
    p.lineTo(cx-topHalf,cy+h-r); p.quadraticCurveTo(cx-topHalf,cy+h,cx-topHalf+r,cy+h);
    p.lineTo(cx+topHalf-r,cy+h); p.quadraticCurveTo(cx+topHalf,cy+h,cx+topHalf,cy+h-r);
    p.lineTo(cx+bottomHalf,cy-h+r); p.quadraticCurveTo(cx+bottomHalf,cy-h,cx+bottomHalf-r,cy-h); p.closePath();
    cover.holes.push(p);
    rbox(0.014,height+0.014,2*Math.max(bottomHalf,topHalf)+0.035,0.006,m.black,root,x+0.008,y+cy,-cx);
    for (let i = -1; i <= 1; i++) box(0.018,0.009,2*Math.min(bottomHalf,topHalf),m.trimBlack,root,x+0.023,y+cy+i*height/4,-cx);
  }
  duct(0,hw*0.54,hw*0.47,0.178);
  for (const side of [-1,1]) duct(side*hw*0.74,hw*0.10,hw*0.116,0.126);
  const geometry = new THREE.ExtrudeGeometry(cover, { depth: 0.066, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.007, bevelSegments: 2, curveSegments: 5 });
  geometry.rotateY(Math.PI/2);
  const points = geometry.attributes.position, normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    const z = points.getZ(i), edge = clamp((Math.abs(z)/hw-0.60)/0.40,0,1);
    const fall = 0.095*edge**3, slope = 3*0.095*edge**2*Math.sign(z)/(0.40*hw);
    points.setX(i,points.getX(i)-fall);
    normal.fromBufferAttribute(normals,i); normal.z += slope*normal.x; normal.normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  const nose = new THREE.Mesh(geometry,paint); nose.position.set(x+0.014,y,0); root.add(nose);
}

function sportTail(root,x,low,high,hw,paint,m,stations) {
  // Molded bumper cover and lamp carrier share the quarter panel's rounded ends.
  // Trace the existing deck at the rolled edge instead of capping the molded
  // fascia on a straight horizontal line beneath the crowned trunk.
  function deckEdge(u) {
    const z = Math.abs(u)*(hw-0.122);
    const station = stations.find(s=>s.x>=x+0.015 && s.pts.at(-4)[0]>=z) || stations[0];
    const rim = station.pts.slice(-4);
    let top = rim[0][1];
    for (let j=1;j<rim.length;j++) {
      const [z0,y0]=rim[j-1], [z1,y1]=rim[j];
      if (z<=z0 && z>=z1) { top=lerp(y0,y1,(z0-z)/(z0-z1)); break; }
    }
    return new THREE.Vector3(station.x,top-0.0028,Math.sign(u)*z);
  }
  function surface(u,h,offset=0) {
    if (h>0.89) {
      const t=(h-0.89)/0.11, start=surface(u,0.89,offset), end=deckEdge(u);
      return new THREE.Vector3(lerp(start.x,end.x,t*(0.2+0.8*t)),lerp(start.y,end.y,t*(1.5-0.5*t)),lerp(start.z,end.z,t));
    }
    const w = hw-0.067*(1-sstep(0,0.29,h))-0.077*sstep(0.78,1,h), z = w*u;
    const corner = clamp((Math.abs(z)-w+0.22)/0.22,0,1);
    const turn = 0.215*(1-Math.sqrt(1-corner*corner));
    const crown = 0.018+0.082*Math.sin(Math.PI*h)**0.87-0.038*sstep(0.91,1,h);
    const pocket = 0.027*(1-sstep(0.145,0.29,Math.abs(z)))*Math.sin(Math.PI*sstep(0.19,0.65,h));
    return new THREE.Vector3(x+turn-crown+pocket-offset,lerp(low,high,h),z);
  }
  function strip(left,right,bottom,top,depth,material) {
    const cols=64, rows=material===paint?22:7, p=[], uv=[], ix=[];
    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      const u=lerp(left,right,i/cols), h=lerp(bottom(u),top(u),j/rows);
      p.push(...surface(u,h,depth).toArray()); uv.push(i/cols,j/rows);
      if (j<rows && i<cols) { const a=j*(cols+1)+i; ix.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals(); root.add(new THREE.Mesh(g,material));
  }
  const sill = u => 0.13+0.034*u*u;
  strip(-1,1,()=>0,sill,0,m.under);
  strip(-1,1,sill,()=>1,0,paint);
  const underLens = u => 0.72-0.038*u*u, lid = u => 0.873+0.048*u*u;
  strip(-0.985,0.985,underLens,lid,0.012,m.trimBlack);
  const optic = reg(m.classicOuter.clone()); optic.normalScale.setScalar(0.24);
  optic.roughness=0.26; optic.clearcoat=0.72; optic.envMapIntensity=0.40;
  for (const side of [-1,1]) {
    const left = side<0 ? -0.975 : 0.45, right = side<0 ? -0.45 : 0.975;
    strip(left,right,u=>underLens(u)+0.013,u=>lid(u)-0.012,0.019,optic);
    strip(left,right,u=>lid(u)-0.025,u=>lid(u)-0.015,0.023,m.tailRib);
  }
  strip(-0.45,0.45,u=>lid(u)-0.034,u=>lid(u)-0.018,0.019,m.tailRib);
  for (const side of [-1,1]) {
    const p = surface(side*0.87,0.225,0.004);
    const reflector = rbox(0.022,0.029,0.122,0.008,m.classicOuter,root,p.x,p.y,p.z);
    reflector.rotation.y=side*0.24;
  }
  return surface(0,0.394,0.008);
}

// ------------------------------------------------------------------ car
export function makeCar(spec) {
  const m = mats(), T = Object.assign({}, TYPES[spec.type || 'sedan70'], spec.shape || {}), r = rng(spec.seed || 7);
  const hardtop = T.boxy > 0.5 && spec.rim === 'donk';
  const L = T.L, W = T.W, lift = spec.lift || 0, hw = W / 2;
  const R = spec.tireR || 0.34, rimR = spec.rimR || 0.2, tw = spec.tireW || 0.23;
  const floor = T.floor + lift, belt = T.belt + lift, roof = T.roof + lift;
  const archR = Math.max(R + 0.05, 0.4), axleY = R;
  const root = new THREE.Group(); root.userData.dynamic = !!spec.dynamic;

  // paint: clearcoat over a metallic flake base, plus panel-gap/dirt detail
  const det = bodyDetail(T, L);
  const flk = tex(TX.flakes(), 30, 30, false);
  const paint = reg(new THREE.MeshPhysicalMaterial({ color: spec.color, metalness: spec.metallic ?? 0.55, roughness: hardtop ? 0.255 : spec.tailBar ? 0.31 : 0.42, map: det.map, normalMap: flk, normalScale: new THREE.Vector2(spec.flake ?? 0.18, spec.flake ?? 0.18),
    clearcoat: 1, clearcoatRoughness: spec.gloss ?? 0.035, clearcoatNormalMap: det.nrm, clearcoatNormalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 1.1 }));
  const bodyMats = [paint, m.under];
  if (hardtop || spec.tailBar || spec.sportIntake) {
    // The smooth lacquer reflects whole pieces of street. At this scale the
    // metal flake changes the base lobe, while the exterior clear coat stays level.
    paint.clearcoatNormalMap = null; paint.normalMap = null;
    const fascia = reg(paint.clone()); fascia.map = null; bodyMats.push(fascia);
  }

  // ---- lower body stations
  const xs = new Set();
  const xr = -L / 2, xf = L / 2;
  const sculpted = hardtop || spec.tailBar;
  const sideRows = 22;
  const cabinOpening = sculpted ? [T.cab[0]+0.24, T.cab[3]-0.24, sideRows+5] : null;
  if (cabinOpening) { xs.add(cabinOpening[0]); xs.add(cabinOpening[1]); }
  for (let x = xr; x <= xf + 1e-6; x += 0.1) xs.add(+x.toFixed(4));
  for (const ax of [T.fx, T.rx]) for (let k = -12; k <= 12; k++) xs.add(+(ax + Math.sin(k / 12 * Math.PI / 2) * archR).toFixed(4));
  for (let k = 1; k <= 6; k++) { xs.add(+(xr + T.cornerR * (1 - Math.cos(k / 6 * Math.PI / 2))).toFixed(4)); xs.add(+(xf - T.cornerF * (1 - Math.cos(k / 6 * Math.PI / 2))).toFixed(4)); }
  const XS = [...xs].sort((a, b) => a - b);
  const archY = x => { let y = -1; for (const ax of [T.fx, T.rx]) { const d = x - ax; if (Math.abs(d) <= archR) y = Math.max(y, axleY + Math.sqrt(archR * archR - d * d) * 0.98); } return y; };
  const deck = x => {
    // top surface height along the car: hood slopes toward the nose, deck toward the tail
    if (x > T.cab[3]) return belt - T.hoodDrop * sstep(T.cab[3], xf, x) - 0.02 * sstep(xf - 0.25, xf, x) * T.boxy;
    if (x < T.cab[0]) return belt - T.deckDrop * sstep(T.cab[0], xr, x) - 0.03 * sstep(xr + 0.2, xr, x);
    return belt;
  };
  const halfW = x => { // plan view rounding of the corners
    let w = hw;
    if (x > xf - T.cornerF) { const d = x - (xf - T.cornerF); w -= T.cornerF - Math.sqrt(Math.max(0, T.cornerF ** 2 - d * d)); }
    if (x < xr + T.cornerR) { const d = (xr + T.cornerR) - x; w -= T.cornerR - Math.sqrt(Math.max(0, T.cornerR ** 2 - d * d)); }
    return w;
  };
  // Sample the cross section continuously so the reflected road, awnings and sky
  // bend over the crown and reverse in the pressed recess below the belt.
  const bell = u => Math.exp(-u*u);
  function sideWidth(x,h,w) {
    const rear = bell((x-T.rx)/0.74), front = bell((x-T.fx)/0.66);
    const arches = Math.max(rear,front), doors = bell(((x-0.05)/1.42)**2);
    const beltLine = 0.71 + 0.065*rear - 0.035*front;
    const rocker = -0.136*(1-sstep(0,0.37,h));
    const pressed = -0.023*bell((h-beltLine)/0.067);
    const shoulder = -0.083*sstep(beltLine+0.07,1,h);
    const flank = -0.032*doors*bell((h-0.49)/0.19);
    const flare = (hardtop ? 0.053 : 0.069)*arches*(0.38+0.62*Math.sin(Math.PI*h));
    return w + rocker + shoulder + flank + pressed + flare;
  }
  const stations = XS.map(x => {
    const w = halfW(x), aY = archY(x);
    const radius = 0.075, d = Math.max(0, x - xr);
    const rolledEdge = sculpted && d < radius ? radius - Math.sqrt(Math.max(0, radius ** 2 - (radius-d) ** 2)) : 0;
    const top = deck(x) - rolledEdge;
    const fl = floor + 0.08 * sstep(xf - 0.45, xf, x) + 0.1 * sstep(xr + 0.6, xr, x); // bumper zone rises
    const ceil = aY > 0 ? Math.max(fl, aY) : fl;
    const zin = Math.max(0.05, w - (tw + 0.16));
    if (sculpted) {
      const span = top-fl, lip = sideWidth(x,(ceil-fl)/span,w), pts = [[0,fl],[zin,fl],[zin,ceil],[lip-0.019,ceil]];
      const uv = [0,0.06,0.12,0.20];
      for (let j=0;j<=sideRows;j++) {
        const y = lerp(ceil+0.004,top-0.014,j/sideRows), h = clamp((y-fl)/span,0,1);
        pts.push([sideWidth(x,h,w),y]); uv.push(lerp(0.22,0.78,h));
      }
      const halfDeck = w - 0.145;
      const lid = sstep(xr, xr + 0.34, x) * (1 - sstep(T.cab[0] - 0.14, T.cab[0] + 0.09, x));
      for (let j = 0; j <= 12; j++) {
        const u = j / 12, z = halfDeck * (1 - u);
        const crown = 0.003 + (T.crown - 0.003) * (1 - (1 - u) ** 2);
        // A shallow stamped rib and fore-aft crown roll the reflections across the
        // trunk lid and level out where the lid meets the gutter and back glass.
        const swage = hardtop ? lid * (0.009 * bell((z - halfDeck * 0.72) / 0.095) + 0.006 * u) : 0;
        pts.push([z, top + crown + swage]); uv.push(lerp(0.8, 1, u));
      }
      return {x,pts,vs:uv};
    }
    const span = top - fl, sh = T.shoulder ?? 0.42, tk = T.tuck ?? 0.006, rd = T.round ?? 1;
    let pts = [
      [0, fl], [zin, fl], [zin, ceil], [w - 0.035 - tk * 0.6, ceil], [w - tk, ceil + 0.035],
      [w, fl + span * sh], [w - 0.012 * rd, top - 0.075 * rd], [w - 0.035 * rd, top - 0.012 * rd], [w * 0.55, top + T.crown * 0.75], [0, top + T.crown],
    ];
    for (let i = 4; i < 8; i++) pts[i][1] = Math.max(pts[i][1], pts[i - 1][1] + 0.002); // keep the section ordered above the arch
    return { x, pts };
  });
  const vs = [0, 0.06, 0.12, 0.2, 0.25, 0.47, 0.7, 0.78, 0.9, 1];
  const surfaces = [1, 1, 1, 0, 0, 0, 0, 0, 0];
  if (sculpted) while (surfaces.length < stations[0].pts.length-1) surfaces.push(0);
  const smoothBody = sculpted || spec.sportIntake;
  const body = new THREE.Mesh(loft(stations, surfaces, vs, L, { capMat: smoothBody ? 2 : 0, cabinOpening, smoothStations: smoothBody, pressedTail: hardtop }), bodyMats);
  body.castShadow = body.receiveShadow = true; root.add(body);

  // ---- greenhouse (split in x at pillar boundaries so glass/paint edges stay crisp)
  const [cb, rr_, rf, wb] = T.cab;
  const topY = x => {
    const rw = x < rr_ ? lerp(belt - 0.02, roof, Math.pow((x - cb) / (rr_ - cb), T.fastback ? 0.75 : 1.15)) : x > rf ? lerp(roof, belt + 0.015, Math.pow((x - rf) / (wb - rf), 1.15)) : roof + 0.018 * (1 - Math.pow((x - (rf + rr_) / 2) / ((rf - rr_) / 2), 2));
    return rw;
  };
  const gw = hw - (T.glassIn ?? 0.05), gt = gw - T.tumble;   // glassIn: how far the greenhouse foot sits inboard of the body sides (broad hips)
  // inset: width of the painted frame beside the rear glass / windshield (the profile gets one more point on its top)
  if (sculpted) passengerCabin(root, T, belt, roof, hw, paint, m, !!spec.tailBar);
  else {
    const gStation = (x, inset = 0) => {
      const t = topY(x), b = belt;
      const pts = [[gw + 0.012, b - 0.03], [gw - 0.004, b + 0.005], [gt + 0.03, t - 0.055], [gt + 0.008, t - 0.02], [gt - 0.05, t], [0, t + 0.012]];   // the foot tucks into the body's shoulder (no lip or dark gap at the base)
      for (let i = 1; i < pts.length; i++) pts[i][1] = Math.max(pts[i][1], pts[i - 1][1] + 0.001);
      if (inset > 0) { const f = inset / (gt - 0.05); pts.splice(5, 0, [gt - 0.05 - inset, pts[4][1] + (pts[5][1] - pts[4][1]) * f]); }
      return { x, pts };
    };
    // painted bands around the glass: the roof edge above the rear window, a thin strip above the windshield
    const fR = T.rearFrame ?? 0.025, fT = 0.03, insR = T.rearInset ?? 0.03, insF = 0.035;
    const cuts = [cb, rr_, rf, wb, rr_ - fR, rf + fT];
    for (const [a, b] of T.windows) { if (a > cb && a < wb) cuts.push(a); if (b > cb && b < wb) cuts.push(b); }
    cuts.sort((a, b) => a - b);
    const glassMats = [paint, m.glass, m.chrome];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1]; if (b - a < 1e-3) continue;
      const mid = (a + b) / 2, st = [];
      const n = Math.max(2, Math.ceil((b - a) / 0.06));
      const sideGlass = T.windows.some(([w0, w1]) => mid > w0 && mid < w1);
      const rearGlass = mid < rr_ - fR, frontGlass = mid > rf + fT, inset = rearGlass ? insR : frontGlass ? insF : 0;
      for (let k = 0; k <= n; k++) st.push(gStation(lerp(a, b, k / n), inset));
      const g = inset ? loft(st, [2, sideGlass ? 1 : 0, 0, 0, 0, 1], [0.78, 0.8, 0.9, 0.93, 0.96, 0.98, 1.0], L, { closed: false, caps: false })
        : loft(st, [2, sideGlass ? 1 : 0, 0, 0, 0], [0.78, 0.8, 0.9, 0.93, 0.96, 1.0], L, { closed: false, caps: false });
      const gm = new THREE.Mesh(g, glassMats); gm.castShadow = true; gm.receiveShadow = true; root.add(gm);
      const hl = new THREE.Mesh(g, [m.headliner, m.none, m.headliner]); hl.userData.keep = true; hl.userData.noAO = true; root.add(hl);
    }

    if (T.boxy > 0.5) { // bright reveal moulding along the foot of the rear glass (covers the seam with the deck)
      const rm = rbox(0.045, 0.028, 2 * (gt - 0.03), 0.01, m.chromeSoft, root, cb + 0.035, belt + 0.012, 0); rm.castShadow = false;
    }
  }
  // ---- interior (seen through the glass)
  const seatY = floor + 0.32;
  const upholstery = sculpted ? new THREE.MeshStandardMaterial({ color: 0x211f20, roughness: 0.9 }) : m.seat;
  if (sculpted) {
    rbox(0.51,0.043,W-0.26,0.015,m.interior,root,cb+0.39,belt+0.019,0);
    for (const side of [-1,1]) {
      rbox(wb-cb-0.4,0.5,0.036,0.017,m.interior,root,(cb+wb)/2,belt-0.2,side*(hw-0.1));
      const hz = side*0.39, hy = seatY + (side < 0 ? 0.515 : 0.541);
      rbox(0.11,0.097,0.216,0.024,upholstery,root,-0.18,hy,hz).rotation.z = 0.17;
      for (const lateral of [-0.061,0.061]) rod([-0.168,hy-0.096,hz+lateral],[-0.18,hy-0.028,hz+lateral],0.005,m.bumper,root,8);
      const visor = rbox(0.18,0.027,0.36,0.012,m.interior,root,rf-0.064,roof-0.046,side*0.37);
      visor.rotation.z = -0.14;
      rbox(0.24,0.016,0.34,0.007,m.black,root,cb+0.4,belt+0.048,side*0.54);
      for (let i=0;i<7;i++) box(0.003,0.002,0.28,m.interior,root,cb+0.316+i*0.028,belt+0.056,side*0.54);
    }
    rod([rf,roof-0.025,0],[rf-0.045,roof-0.11,0],0.009,m.black,root);
    rbox(0.035,0.069,0.218,0.015,m.trimBlack,root,rf-0.053,roof-0.119,0);
  }
  for (const sx of T.fourDoor ? [0.15, cb + 0.5] : [-0.15]) {
    rbox(0.5, 0.14, W - 0.4, 0.05, upholstery, root, sx, seatY, 0);
    // the seat back stays under the glass line (the reclined top sits ~0.1 m behind its base)
    const bx = sx - 0.28, top = Math.min(seatY + (hardtop ? 0.465 : 0.575), topY(Math.max(cb + 0.02, bx - 0.12)) - 0.05), h = Math.max(0.25, top - seatY - 0.025);
    const back = rbox(0.13, h, W - 0.42, 0.05, upholstery, root, bx, seatY + 0.025 + h / 2, 0); back.rotation.z = 0.18;
  }
  // occupants: seen only as silhouettes through tinted glass, so torso, neck and head are enough
  const occupants = spec.occupants || (spec.tailBar ? [[0.02,-0.37,0x744a33,0x29282a,0x1f2023]] : []);
  for (const [ox, oz, skinC = 0x5a3a28, shirtC = 0x1c1c1e, hat] of occupants) {
    const skin = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.6 }), cloth = new THREE.MeshStandardMaterial({ color: shirtC, roughness: 0.85 });
    if (hardtop && oz>0) cloth.color.lerp(new THREE.Color(0x5d5245),0.84);
    const torsoShape = [[0.13,0.07],[0.178,0.13],[0.182,0.32],[0.21,0.43],[0.223,0.485],[0.19,0.528],[0.096,0.555],[0.058,0.575]];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoShape.map(([r,y])=>new THREE.Vector2(r,y)),20),cloth);
    torso.scale.x=0.68; torso.rotation.z=0.09; torso.position.set(ox,seatY,oz); root.add(torso);
    const drives = Math.abs(oz + 0.37) < 0.12;
    for (const sd of [-1,1]) {
      const sh = [ox-0.02,seatY+0.48,oz+sd*0.185], el = [ox+(drives?0.22:0.12),seatY+0.25,oz+sd*0.245];
      const hand = drives ? [wb-0.62,belt+0.1,oz+sd*0.15] : [ox+0.3,seatY+0.16,oz+sd*0.12];
      rod(sh,el,0.062,cloth,root,12,0.05); rod(el,hand,0.045,skin,root,12,0.031);
    }
    cyl(0.048, 0.055, 0.12, skin, root, ox - 0.03, seatY + 0.62, oz, 10);
    const face = new THREE.Group(); face.position.set(ox-0.045,seatY+0.73,oz);
    face.rotation.y = drives ? -0.14 : 0.52; face.rotation.z = drives ? 0.02 : -0.065; root.add(face);
    const profile = [[0.023,-0.124],[0.054,-0.111],[0.072,-0.087],[0.081,-0.052],[0.089,-0.009],[0.092,0.031],[0.088,0.071],[0.069,0.099],[0.044,0.114],[0.003,0.12]];
    const hg = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),22);
    const hp = hg.attributes.position;
    for (let i=0;i<hp.count;i++) {
      const jaw=1-sstep(-0.122,-0.023,hp.getY(i));
      hp.setX(i,hp.getX(i)*1.18+0.032*jaw); hp.setZ(i,hp.getZ(i)*0.95);
    }
    hg.computeVertexNormals(); face.add(new THREE.Mesh(hg,skin));
    for (const sd of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024,10,8),skin);
      ear.scale.set(0.63,1,0.43); ear.position.set(-0.019,-0.017,sd*0.083); face.add(ear);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02,12,8),skin);
    nose.scale.set(1.06,1.25,0.62); nose.position.set(0.105,-0.029,0); face.add(nose);
    if (hardtop) {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.102,20,14,0,Math.PI*2,0,2.1),m.black);
      hair.scale.set(1.02,1.08,0.94); hair.rotation.z = 0.48;
      hair.position.set(-0.014,0.012,0); face.add(hair);
    }
    if (hat) {
      const cm = new THREE.MeshStandardMaterial({color:hat,roughness:0.82});
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.103,18,10,0,Math.PI*2,0,Math.PI*0.5),cm);
      cap.position.set(-0.004,0.029,0); cap.scale.set(1.08,0.86,0.94); face.add(cap);
      const peak = new THREE.Mesh(new THREE.SphereGeometry(0.077,16,8),cm);
      peak.scale.set(1,0.095,0.9); peak.position.set(0.081,0.032,0); face.add(peak);
    }
  }
  rbox(0.35, 0.22, W - 0.3, 0.06, m.interior, root, wb - 0.32, belt - 0.03, 0); // dash
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 32), m.black); sw.position.set(wb - 0.62, belt + 0.06, -0.37); sw.rotation.set(0, Math.PI / 2, 0.5, 'YXZ'); root.add(sw);
  rod([wb - 0.62, belt + 0.06, -0.37], [wb - 0.4, belt - 0.03, -0.37], 0.02, m.black, root);
  box(L * 0.6, 0.02, W - 0.3, m.interior, root, -0.2, floor + 0.12, 0); // carpet

  // ---- wheels
  root.userData.wheels = [];
  for (const ax of [T.fx, T.rx]) for (const side of [1, -1]) {
    const wl = wheel({ R, rimR, w: tw, rim: spec.rim || 'alloy', caliper: spec.caliper, blur: !!spec.dynamic });
    wl.position.set(ax, axleY, side * (hw - tw / 2 - 0.035 + (spec.poke || 0)));
    if (side < 0) wl.rotation.y = Math.PI;
    root.add(wl); root.userData.wheels.push(wl.userData.spin);
  }
  if (hardtop) {
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.17,24,14),m.under);
    housing.scale.set(1.05,0.86,1.1); housing.position.set(T.rx,axleY-0.015,0); root.add(housing);
    rod([T.rx,axleY,-hw+tw/2],[T.rx,axleY,hw-tw/2],0.052,m.under,root,14);
    rod([T.rx+0.11,axleY,0],[0.58,floor+0.065,0],0.035,m.under,root,12);
    const cover = new THREE.Mesh(new THREE.SphereGeometry(0.11,20,10),m.black);
    cover.scale.set(0.36,1.02,1.15); cover.position.set(T.rx-0.137,axleY-0.014,0); root.add(cover);
    const tankX = (T.rx+xr)/2;
    rbox(0.82,0.19,1.06,0.075,m.under,root,tankX,floor-0.025,0);
    for (const side of [-1,1]) {
      tube([[tankX+0.4,floor+0.031,side*0.32],[tankX+0.37,floor-0.094,side*0.32],[tankX+0.22,floor-0.119,side*0.32],[tankX-0.32,floor-0.119,side*0.32],[tankX-0.394,floor-0.062,side*0.32]],0.01,m.black,root,16,6);
      rod([T.rx,axleY-0.023,0.65*side],[T.rx+0.72,floor+0.025,0.52*side],0.031,m.under,root,10);
      rod([T.rx-0.06,axleY-0.036,0.68*side],[T.rx-0.32,floor+0.12,0.61*side],0.025,m.black,root,12);
      rbox(1.05,0.11,0.084,0.015,m.under,root,T.rx-0.42,floor,0.49*side);
      tube([[T.rx+0.36,floor+0.017,0.47*side],[T.rx,axleY+0.13,0.49*side],[T.rx-0.48,floor-0.01,0.52*side],[xr+0.04,floor+0.035,0.5*side]],0.029,m.bumper,root,20,8);
    }
  }
  // arch trim (chrome eyebrows) for the classics
  if (spec.archTrim) for (const ax of [T.fx, T.rx]) for (const side of [1, -1]) {
    if (hardtop) {
      const lip = Array.from({length: 49}, (_,i) => {
        const a = lerp(0.105,Math.PI-0.105,i/48), x = ax+archR*Math.cos(a);
        const fl = floor + 0.08*sstep(xf-0.45,xf,x) + 0.1*sstep(xr+0.6,xr,x);
        const y = Math.max(fl,axleY+archR*0.98*Math.sin(a))+0.005;
        return [x,y,side*(sideWidth(x,(y-fl)/(deck(x)-fl),halfW(x))-0.003)];
      });
      tube(lip,0.0038,m.chromeSoft,root,56,6);
    } else {
      const tg = new THREE.TorusGeometry(archR-0.005,0.012,6,32,Math.PI*0.96); tg.rotateZ(Math.PI*0.02);
      const t = new THREE.Mesh(tg,m.chrome); t.position.set(ax,axleY,side*(hw-0.002)); root.add(t);
    }
  }

  // ---- front end
  const fz = xf, fy0 = floor + 0.08, fy1 = deck(xf - 0.01);
  if (T.boxy > 0.5) {
    const gw2 = hw - 0.42;
    { // chrome egg-crate grille over a dark recess, with a centre emblem
      const gy = fy0 + (fy1 - fy0) * 0.58, gh = (fy1 - fy0) * 0.5, bars = [];
      box(0.02, gh, gw2 * 2, m.black, root, fz - 0.004, gy, 0);
      const bar = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); b.deleteAttribute('uv'); bars.push(b); };
      for (let i = 0; i <= 4; i++) bar(0.035, i % 4 ? 0.01 : 0.016, gw2 * 2, fz + 0.012, gy - gh / 2 + gh * i / 4, 0);
      for (let k = 0; k <= 14; k++) bar(0.03, gh, k % 7 ? 0.008 : 0.014, fz + 0.01, gy, -gw2 + gw2 * 2 * k / 14);
      const gm = new THREE.Mesh(mergeGeometries(bars), m.chrome); root.add(gm);
      const em = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24), m.chrome); em.rotation.z = Math.PI / 2; em.position.set(fz + 0.03, gy + gh * 0.08, 0); root.add(em);
      const emc = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), new THREE.MeshPhysicalMaterial({ color: 0x8c1a1a, roughness: 0.2, clearcoat: 1 })); emc.rotation.y = Math.PI / 2; emc.position.set(fz + 0.041, gy + gh * 0.08, 0); root.add(emc);
    }
    rbox(0.03, (fy1 - fy0) * 0.56, gw2 * 2 + 0.06, 0.01, m.chrome, root, fz - 0.005, fy0 + (fy1 - fy0) * 0.58, 0); // grille surround (behind grille plane)
    for (const side of [1, -1]) for (const k of [0, 1]) { // quad headlamps
      const z = side * (gw2 + 0.09 + k * 0.17);
      rbox(0.04, 0.17, 0.17, 0.02, m.chrome, root, fz + 0.005, fy0 + (fy1 - fy0) * 0.58, z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 12, 0, Math.PI * 2, 0, 1.1), m.lens); lamp.rotation.z = -Math.PI / 2; lamp.position.set(fz + 0.01, fy0 + (fy1 - fy0) * 0.58, z); root.add(lamp);
    }
    for (const side of [1, -1]) rbox(0.04, 0.05, 0.22, 0.01, m.amber, root, fz + 0.02, fy0 + 0.02, side * (hw - 0.25));
  } else if (spec.sportIntake) {
    const intakes = new THREE.Group(); root.add(intakes);
    const headlampGlass = reg(new THREE.MeshPhysicalMaterial({color:0x36444c,roughness:0.1,clearcoat:1,clearcoatRoughness:0.055,transparent:true,opacity:0.48}));
    for (const side of [-1,1]) {
      const housing = new THREE.Group(); housing.position.set(fz-0.022,fy1-0.073,side*(hw-0.253));
      housing.rotation.y = -side*0.48; intakes.add(housing);
      rbox(0.075,0.105,0.43,0.031,m.trimBlack,housing);
      for (const z of [-0.069,0.087]) {
        const projector = new THREE.Mesh(new THREE.SphereGeometry(0.035,16,9),m.chromeSoft);
        projector.scale.set(0.3,0.84,1.1); projector.position.set(0.04,0,z); housing.add(projector);
      }
      rbox(0.012,0.009,0.34,0.004,m.lens,housing,0.039,0.031,0);
      rbox(0.012,0.084,0.389,0.006,headlampGlass,housing,0.052,0,0);
    }
    rbox(0.018,0.049,0.82,0.008,m.trimBlack,intakes,fz+0.002,fy1-0.113,0);
  } else {
    for (const side of [1, -1]) { // flush swept headlights following the corner
      const hl = rbox(0.12, 0.075, 0.4, 0.03, m.lens, root, fz - 0.045, fy1 - 0.075, side * (hw - 0.26)); hl.rotation.y = side * 0.32;
      rbox(0.1, 0.05, 0.36, 0.02, m.trimBlack, root, fz - 0.055, fy1 - 0.075, side * (hw - 0.26)).rotation.y = side * 0.32;
    }
    rbox(0.05, 0.09, hw * 0.9, 0.03, m.trimBlack, root, fz - 0.005, fy1 - 0.1, 0);
    rbox(0.05, 0.1, hw * 1.1, 0.04, m.trimBlack, root, fz + 0.01, fy0 + 0.1, 0);
  }
  // bumpers
  const tailY = deck(xr + 0.01) - 0.25, rearBumperY = tailY - 0.075 - 0.05 - 0.1;
  if (T.boxy > 0.5) {
    rbox(0.16, 0.17, W + (hardtop ? -0.19 : 0.04), 0.06, hardtop ? m.bumperSatin : m.chrome, root, fz + 0.046, fy0 + 0.02, 0);
    // heavy rear bumper: a tall flat satin bar under the tail panel, wrapping round the quarters
    const bm = spec.bumper === 'satin' ? m.bumperSatin : m.bumper;
    const bH = spec.bumper === 'satin' ? 0.19 : 0.2;
    if (hardtop) stampedBumper(root, xr, rearBumperY, hw, m);
    else {
      rbox(0.2, bH, W + 0.05, 0.04, bm, root, xr - 0.085, rearBumperY, 0);
      rbox(0.03, 0.022, W - 0.1, 0.008, m.rubber, root, xr - 0.186, rearBumperY + 0.045, 0);
      for (const side of [1, -1]) rbox(0.42, bH, 0.05, 0.02, bm, root, xr + 0.12, rearBumperY, side * (hw + 0.003));
    }
  } else { // integrated fascia: body colour, mostly tucked into the body
    if (spec.sportIntake) sportFascia(root,fz,fy0+0.08,W,bodyMats[2],m);
    else rbox(0.24, 0.26, W - 0.08, 0.1, paint, root, fz - 0.06, fy0 + 0.06, 0);
    if (!spec.tailBar) {
      rbox(0.24, 0.24, W - 0.1, 0.1, paint, root, xr + 0.05, fy0 + 0.08, 0);
      rbox(0.04, 0.05, W - 0.3, 0.02, m.trimBlack, root, xr - 0.068, fy0, 0);
    }
  }
  if (T.boxy > 0.5 && !hardtop) for (const side of [1, -1]) rbox(0.06, 0.2, 0.1, 0.02, m.rubber, root, fz + 0.13, fy0 + 0.02, side * 0.42);
  const ty = deck(xr + 0.01) - 0.13;   // tail-lamp line (non-boxy cars)
  // plate
  const plateTex = tex(TX.plate(spec.plate || 'LVR 305'), 1, 1, true, false);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.155), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45, metalness: 0.2 }));
  if (T.boxy > 0.5) pl.position.set(xr - 0.008, tailY, 0); else if (spec.tailBar) pl.position.set(xr - 0.006, ty - 0.12, 0); else pl.position.set(xr - 0.145, fy0 + 0.2, 0);   // classic: on the tail panel between the lamps
  pl.rotation.y = -Math.PI / 2; root.add(pl);
  if (hardtop) {
    rbox(0.015,0.183,0.337,0.007,m.lampBezel,root,xr-0.005,tailY,0);
    pl.position.x = xr-0.014;
    const lock = cyl(0.013,0.013,0.012,m.chromeSoft,root,xr-0.003,tailY+0.121,0,20); lock.rotation.z = Math.PI/2;
    rbox(0.003,0.002,0.014,0.0007,m.black,root,xr-0.01,tailY+0.121,0);
    for (const z of [-0.123,0.123]) {
      const bolt = cyl(0.005,0.005,0.005,m.chromeSoft,root,pl.position.x-0.002,tailY+0.052,z,8);
      bolt.rotation.z = Math.PI/2;
    }
  }
  // taillights
  if (T.boxy > 0.5) {
    // a long lamp at each end of the tail panel, split in two by a chrome bar, bezel round it; body colour between
    const lw = 0.6, lh = 0.15, zo = hw - 0.09;
    const brakeLamp = hardtop ? (root.userData.brakeLamp = m.classicBulb.clone()) : m.tailLit;
    for (const side of [1, -1]) {
      const bezel = hardtop ? m.lampBezel : m.chrome, outer = hardtop ? 0.63 : 0.5;
      rbox(0.026, lh + (hardtop ? 0.019 : 0.032), lw + 0.03, 0.01, bezel, root, xr - 0.003, tailY, side * (zo - lw / 2));
      rbox(0.03, lh, lw * outer, 0.008, hardtop ? m.classicOuter : m.tailRib, root, xr - 0.01, tailY, side * (zo - lw * outer / 2));
      rbox(0.03, lh, lw * (0.96 - outer), 0.008, brakeLamp, root, xr - 0.01, tailY, side * (zo - lw * (0.52 + outer / 2)));
      rbox(0.034, lh + 0.005, 0.018, 0.004, bezel, root, xr - 0.011, tailY, side * (zo - lw * (outer + 0.02)));
      if (hardtop) {
        rbox(0.032,lh-0.008,0.012,0.002,m.trimBlack,root,xr-0.012,tailY,side*(zo-lw*0.52));
        rbox(0.035,lh-0.012,0.012,0.002,m.chromeSoft,root,xr-0.013,tailY,side*(zo-lw*0.54));
      }
    }
  }
  else {
    if (!spec.tailBar) for (const side of [1, -1]) { const t = rbox(0.14, 0.08, 0.44, 0.03, m.tail, root, xr + 0.05, ty + 0.06, side * (hw - 0.3)); t.rotation.y = -side * 0.2; }
    if (spec.tailBar) {
      const recess = sportTail(root,xr,floor-0.016,deck(xr)-0.075,hw,bodyMats[2],m,stations);
      rbox(0.014,0.176,0.337,0.006,m.trimBlack,root,recess.x,recess.y,0);
      pl.position.set(recess.x-0.009,recess.y,0);
    }
  }
  // exhaust
  for (const side of spec.dualExhaust || spec.tailBar ? [1, -1] : [-1]) {   // closed tips with a sooty bore (open tubes read as slivers from behind)
    const e = cyl(0.034, 0.034, 0.2, m.chromeSoft, root, xr + 0.06, floor + 0.03, side * 0.5, 16); e.rotation.z = Math.PI / 2;
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), m.black); bore.position.set(xr - 0.041, floor + 0.03, side * 0.5); bore.rotation.y = -Math.PI / 2; root.add(bore);
  }
  // mirrors, handles, side trim, antenna, wipers
  for (const side of [1, -1]) {
    const mx = wb - 0.12, my = belt + 0.08, mz = side * (gw + 0.09);
    rod([mx, belt + 0.01, side * (gw - 0.02)], [mx, my, mz], 0.012, T.boxy > 0.5 ? m.chrome : paint, root);
    const mh = rbox(0.06, 0.1, 0.14, 0.03, T.boxy > 0.5 ? m.chrome : paint, root, mx, my, mz + side * 0.03);
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), m.chrome); mg.position.set(mx - 0.032, my, mz + side * 0.03); mg.rotation.y = -Math.PI / 2; root.add(mg);
    for (const hx of T.handles) {
      const hy = belt-0.076, h = (hy-floor)/(deck(hx)-floor);
      const hz = sculpted ? sideWidth(hx,h,halfW(hx)) : hw;
      if (sculpted) rbox(0.151,0.037,0.01,0.004,m.trimBlack,root,hx,hy-0.006,side*hz);
      rbox(0.163,0.024,0.022,0.009,T.boxy > 0.5 ? m.chromeSoft : paint,root,hx,hy+0.004,side*(hz+0.007));
    }
    if (spec.sideTrim ?? (T.boxy > 0.5 && !hardtop)) { // body-side moulding at the widest line, broken by the wheel arches
      const ty = floor + (belt - floor) * 0.42, dy = ty - axleY, gap = (Math.abs(dy) < archR ? Math.sqrt(archR * archR - dy * dy) : 0) + 0.06;
      for (const [a, b] of [[xr + 0.12, T.rx - gap], [T.rx + gap, T.fx - gap], [T.fx + gap, xf - 0.14]]) if (b - a > 0.08)
        rbox(b - a, 0.024, 0.014, 0.006, m.chrome, root, (a + b) / 2, ty, side * (Math.min(halfW(a), halfW(b)) + 0.004));
    }
  }
  if (T.boxy > 0.5) rod([T.fx + 0.35, belt, -(hw - 0.15)], [T.fx + 0.3, belt + 0.85, -(hw - 0.15)], 0.0035, m.chrome, root);
  for (const k of [-0.3, 0.25]) { const wp = rod([wb + 0.03, belt + 0.03, k - 0.3], [wb + 0.0, belt + 0.06, k + 0.2], 0.006, m.black, root); }

  // contact shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.7, W + 0.6), m.shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; sh.renderOrder = -1; root.add(sh);
  body.userData.paint = paint;
  if (settings.live) {
    // A closed silhouette casts the moving shadow. Cabin fittings, wheel spokes and
    // brake hardware add detail to the color pass without duplicating them in the sun pass.
    const outline = new THREE.Shape();
    outline.moveTo(-L * 0.49, floor);
    for (const [x,y] of [[L*0.49,floor],[L*0.49,belt-0.13],[T.cab[3],belt],
      [T.cab[2],roof],[T.cab[1],roof],[T.cab[0],belt],[-L*0.49,belt-0.06]]) outline.lineTo(x,y);
    outline.closePath();
    const shell = new THREE.ExtrudeGeometry(outline, { depth: W * 0.91, bevelEnabled: false });
    shell.translate(0, 0, -W * 0.455);
    const shadow = new THREE.Group();
    shadow.add(new THREE.Mesh(shell, m.under));
    for (const spin of root.userData.wheels) {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, tw, 16), m.under);
      tyre.rotation.x = Math.PI / 2; tyre.position.copy(spin.parent.position); shadow.add(tyre);
    }
    root.userData.shadowShape = shadow;
  }
  root.userData.paint = paint; root.userData.L = L; root.userData.W = W; root.userData.R = R;
  root.traverse(o => { if (o.isMesh && o !== sh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// ------------------------------------------------------------------ white sport side-by-side (UTV)
// Frame: +x forward, y up, +z to the right. Driver sits on the left (-z).
function utvWheel(R, rimR, w, rubber, rimMat, ringMat, style = 'beadlock') {
  const chrome = style === 'chrome';   // big polished split-spoke street rims on low-profile tyres
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); g.userData.spin = spin;
  const lathe = (pts, n) => { const l = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n); l.rotateX(Math.PI / 2); l.deleteAttribute('uv'); return l; };
  const profile = chrome
    ? [[rimR-.008,-w*.43],[rimR+.012,-w*.5],[R-.048,-w*.52],[R-.024,-w*.47],[R-.009,-w*.35],[R-.006,-w*.15],[R-.006,w*.15],[R-.009,w*.35],[R-.024,w*.47],[R-.048,w*.52],[rimR+.012,w*.5],[rimR-.008,w*.43]]
    : [[rimR+.012,-w/2+.03],[R-.11,-w/2-.006],[R-.066,-w/2+.004],[R-.044,-w/2+.035],[R-.034,-w/4],[R-.034,w/4],[R-.044,w/2-.035],[R-.066,w/2-.004],[R-.11,w/2+.006],[rimR+.012,w/2-.03]];
  const parts = [lathe(profile, 64)];
  const n = chrome ? 50 : 20;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    for (const [z, bw, off] of [[-w * 0.2, w * 0.4, 0], [w * 0.2, w * 0.4, 0.5]]) { // staggered paddle blocks over the crown
      const k = new THREE.BoxGeometry(chrome ? 0.025 : 0.075, chrome ? 0.007 : 0.04, bw); k.translate(0, R - (chrome ? 0.0035 : 0.02), z); k.rotateZ(a + off * Math.PI * 2 / n); k.deleteAttribute('uv'); parts.push(k);
    }
    if (!chrome) for (const sg of [-1, 1]) { // shoulder lugs wrapping onto the sidewall
      const k = new THREE.BoxGeometry(0.062, 0.075, 0.03); k.translate(0, R - 0.075, sg * (w / 2 - 0.006)); k.rotateZ(a + (sg > 0 ? 0.5 : 0) * Math.PI * 2 / n); k.deleteAttribute('uv'); parts.push(k);
    }
  }
  const tire = new THREE.Mesh(mergeGeometries(parts), rubber); tire.castShadow = true; spin.add(tire);
  // rim: barrel, 8 flat spokes, beadlock ring with bolts on the outer face (+z)
  spin.add(new THREE.Mesh(lathe([[rimR - 0.015, -w / 2 + 0.035], [rimR + 0.01, -w / 2 + 0.03], [rimR - 0.004, -w / 2 + 0.05], [rimR - 0.004, w / 2 - 0.05], [rimR + 0.01, w / 2 - 0.03], [rimR - 0.015, w / 2 - 0.035]], 48), chrome ? mats().bumper : rimMat));
  const sp = [], face = w / 2 - 0.045;
  if (chrome) {
    const blades = [];
    const form = new THREE.Shape();
    form.moveTo(0.046,-0.021); form.lineTo(0.11,-0.031); form.lineTo(rimR-.019,-0.022);
    form.quadraticCurveTo(rimR,-0.014,rimR,.002); form.lineTo(rimR-.007,.032);
    form.lineTo(.22,.023); form.lineTo(.135,.032); form.lineTo(.072,.038); form.closePath();
    for (let i=0;i<8;i++) {
      const blade = new THREE.ExtrudeGeometry(form,{depth:.013,bevelEnabled:true,bevelThickness:.004,bevelSize:.0035,bevelSegments:2,curveSegments:4});
      const pos = blade.attributes.position;
      for(let k=0;k<pos.count;k++) {
        const f = clamp((pos.getX(k)-.06)/(rimR-.06),0,1);
        pos.setZ(k,pos.getZ(k)+face+.001+.039*f*f-.005*Math.sin(f*Math.PI));
      }
      blade.computeVertexNormals(); blade.rotateZ(i*Math.PI/4); blades.push(blade);
    }
    spin.add(new THREE.Mesh(mergeGeometries(blades),rimMat));
    const cap=cyl(.068,.084,.043,rimMat,spin,0,0,face+.009,32); cap.rotation.x=Math.PI/2;
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5, nut=cyl(.0095,.01,.012,ringMat,spin,.053*Math.cos(a),.053*Math.sin(a),face+.037,6);
      nut.rotation.x=Math.PI/2;
    }
    const lip=new THREE.Mesh(lathe([[rimR-.017,face+.037],[rimR-.012,face+.041],[rimR+.004,face+.044],[rimR+.007,face+.035],[rimR+.007,face+.009]],64),ringMat);
    spin.add(lip);
    const disc=cyl(.159,.159,.011,mats().brake,spin,0,0,-.007,40); disc.rotation.x=Math.PI/2;
    return g;
  }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = new THREE.BoxGeometry(rimR - 0.07, 0.042, 0.03); b.translate((rimR - 0.07) / 2 + 0.06, 0, face); b.rotateZ(a); b.deleteAttribute('uv'); sp.push(b); }
  const hubG = new THREE.CylinderGeometry(0.075, 0.08, 0.06, 24); hubG.rotateX(Math.PI / 2); hubG.translate(0, 0, face); hubG.deleteAttribute('uv'); sp.push(hubG);
  spin.add(new THREE.Mesh(mergeGeometries(sp), rimMat));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.006, 0.017, 8, 56), ringMat); ring.position.z = w / 2 - 0.022; ring.scale.z = 0.8; spin.add(ring);
  const bolts = [];
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, b = new THREE.CylinderGeometry(0.007, 0.007, 0.012, 6); b.rotateX(Math.PI / 2); b.translate(Math.cos(a) * (rimR + 0.006), Math.sin(a) * (rimR + 0.006), w / 2 - 0.004); b.deleteAttribute('uv'); bolts.push(b); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, b = new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6); b.rotateX(Math.PI / 2); b.translate(Math.cos(a) * 0.045, Math.sin(a) * 0.045, face + 0.03); b.deleteAttribute('uv'); bolts.push(b); }
  spin.add(new THREE.Mesh(mergeGeometries(bolts), ringMat));
  const disc = cyl(0.13, 0.13, 0.012, mats().brake, g, 0, 0, -w / 2 + 0.06, 32); disc.rotation.x = Math.PI / 2;
  return g;
}
function coil(a, b, r, turns, wire, mat, parent) { // helical spring between a and b (THREE.Vector3)
  const ax = b.clone().sub(a), len = ax.length(); ax.normalize();
  const u = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(ax).normalize() : new THREE.Vector3(1, 0, 0).cross(ax).normalize(), v = ax.clone().cross(u);
  const pts = []; for (let i = 0; i <= turns * 14; i++) { const t = i / (turns * 14), ang = t * turns * Math.PI * 2; pts.push(a.clone().addScaledVector(ax, t * len).addScaledVector(u, Math.cos(ang) * r).addScaledVector(v, Math.sin(ang) * r)); }
  return tube(pts.map(p => p.toArray()), wire, mat, parent, turns * 14, 5);
}
function flagCanvas() {
  const c = canvas(256, 160), ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; ctx.fillRect(j * 52, i * 40, 52, 40); }
  return c;
}
function doorDecal(accent, flip = false, panel = '#121214', camo = false) {
  const c = canvas(512, 256), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  ctx.save(); if (flip) { ctx.translate(512, 0); ctx.scale(-1, 1); }
  if (camo) { // twin pinstripes sweeping up the door, a black rocker band
    for (const [o, wd] of [[0, 7], [14, 4]]) { ctx.fillStyle = o ? '#121214' : accent; ctx.beginPath(); ctx.moveTo(0, 214 - o); ctx.lineTo(512, 136 - o); ctx.lineTo(512, 136 - o + wd); ctx.lineTo(0, 214 - o + wd); ctx.fill(); }
    ctx.fillStyle = '#121214'; ctx.beginPath(); ctx.moveTo(0, 236); ctx.lineTo(512, 170); ctx.lineTo(512, 256); ctx.lineTo(0, 256); ctx.fill();
  } else {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(0, 200); ctx.lineTo(512, 120); ctx.lineTo(512, 150); ctx.lineTo(0, 236); ctx.fill();
    ctx.fillStyle = panel; ctx.beginPath(); ctx.moveTo(0, 236); ctx.lineTo(512, 150); ctx.lineTo(512, 256); ctx.lineTo(0, 256); ctx.fill();
  }
  ctx.restore();
  if (camo) { ctx.fillStyle = '#121214'; ctx.font = 'italic 900 30px "Arial Black", Arial'; ctx.fillText('TRAX', flip ? 360 : 300, 150); ctx.fillStyle = accent; ctx.font = 'italic 800 18px Arial'; ctx.fillText('X3 TURBO', flip ? 362 : 302, 172); return c; }
  ctx.fillStyle = '#121214'; ctx.font = 'italic 900 64px "Arial Black", Arial'; ctx.fillText('TRAX', 40, 120);
  ctx.fillStyle = accent; ctx.font = 'italic 800 40px Arial'; ctx.fillText('1000 R', 230, 118);
  return c;
}
// splinter camo for the sport UTV's body panels: white with mint and teal shards and a few dark slivers
function camoCanvas(cols, seed = 5) {
  const S = 512, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = cols[0]; ctx.fillRect(0, 0, S, S);
  const shard = (col, n, length, breadth) => {
    ctx.fillStyle=col;
    for(let i=0;i<n;i++){
      const x=r()*S, y=r()*S, w=length*(.48+r()), h=breadth*(.5+r()), rise=.36+r()*.5;
      const outline=[[-.55,-.04],[-.06,-.54],[.63,-.45],[.28,.08],[.08,.13],[-.24,.51]];
      const points=outline.map(([u,v])=>[x+u*w, y-u*w*rise+v*h]);
      for(const ox of [-S,0,S]) for(const oy of [-S,0,S]){
        ctx.beginPath(); points.forEach(([px,py],j)=>ctx[j?'lineTo':'moveTo'](px+ox,py+oy)); ctx.closePath(); ctx.fill();
      }
    }
  };
  shard(cols[1],24,143,97); shard(cols[2],14,107,61); shard(cols[3],14,122,32); shard(cols[0],9,96,45);
  return c;
}
// Folded composite fender joining the cowl and door to the outer edge of the wheel arch.
function sportFender(parent, axle, side, front, panel, liner) {
  const sections=front
    ? [[-.59,.69,.50,.66],[-.43,.88,.57,.70],[-.27,1.006,.773,.79],[-.06,1.025,.865,.846],[.22,.955,.867,.854],[.39,.879,.739,.831],[.54,.735,.59,.742]]
    : [[-.45,.814,.664,.788],[-.34,.972,.743,.835],[-.14,1.035,.852,.853],[.13,1.081,.858,.854],[.3,1.069,.782,.82],[.46,1.062,.637,.755],[.55,.896,.54,.69]];
  const pos=[],uv=[],panels=[],liners=[];
  sections.forEach(([dx,top,arch,edge],i)=>{
    const shoulder = front ? .45 : .48;
    const ring=[[shoulder,top+.012],[edge-.12,top],[edge-.025,top-.026],[edge,arch+.026],[edge-.006,arch],[edge-.06,arch-.009],[shoulder,arch+.045]];
    ring.forEach(([z,y])=>{pos.push(axle+dx,y,z*side);uv.push((axle+dx)*.91+.46,(y+(z-shoulder)*.78)*1.19);});
    if(i) for(let j=0;j<ring.length;j++){
      const k=(j+1)%ring.length,a=(i-1)*ring.length+j,b=(i-1)*ring.length+k;
      (j<4 ? panels : liners).push(a,b,a+ring.length,b,b+ring.length,a+ring.length);
    }
    if(!i || i===sections.length-1) {
      const base=i*ring.length;
      for(let j=1;j<ring.length-1;j++)panels.push(base,base+j,base+j+1);
    }
  });
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex([...panels,...liners]);g.computeVertexNormals();
  g.addGroup(0,panels.length,0);g.addGroup(panels.length,liners.length,1);
  parent.add(new THREE.Mesh(g,[panel,liner]));
}
export function makeUTV(spec = {}) {
  const m = mats(), root = new THREE.Group();
  const color = spec.color ?? 0xf2f2ef, accentHex = spec.accent ?? '#d3202a';
  const camo = spec.camo ? tex(camoCanvas(spec.camo, 11), 1.08, 1.08, true, true) : null;
  const plastic = reg(new THREE.MeshPhysicalMaterial({ color: camo ? 0xffffff : color, map: camo, roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.07 }));
  const plasticDS = reg(plastic.clone()); plasticDS.side = THREE.DoubleSide;
  const black = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.66 });          // textured trim plastic
  const blackDS = black.clone(); blackDS.side = THREE.DoubleSide;
  const cage = reg(new THREE.MeshPhysicalMaterial({ color: spec.cage ?? 0x0c0d0f, roughness: 0.3, metalness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.08 }));
  const alu = m.alloy, spring = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.3 });
  const seatMat = new THREE.MeshPhysicalMaterial({ color: 0x19191b, roughness: 0.72, sheen: 0.35, sheenRoughness: 0.6 }), seatSide = new THREE.MeshStandardMaterial({ color: 0x404247, roughness: 0.55 });
  const R = 0.41, fx = 1.14, rx = -1.15, tz = 0.7, yA = R;

  // ---- wheels (beadlocks on 32" paddle-block tyres)
  root.userData.wheels = [];
  const chromeRims = spec.rims === 'chrome';
  const rimMat = reg(chromeRims ? new THREE.MeshStandardMaterial({ color: 0xe2e0da, metalness: 0.55, roughness: 0.215, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x1b1c1e, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
  const tyre = new THREE.MeshStandardMaterial({ color: 0x1d1d1c, roughness: 0.9 });
  for (const x of [fx, rx]) for (const sd of [1, -1]) {
    const wl = utvWheel(R, chromeRims ? 0.30 : 0.2, 0.27, tyre, rimMat, chromeRims ? m.chromeSoft : alu, chromeRims ? 'chrome' : 'beadlock');
    wl.position.set(x, yA, sd * tz); if (sd < 0) wl.rotation.y = Math.PI;
    root.add(wl); root.userData.wheels.push(wl.userData.spin);
  }
  // ---- chassis, tub floor, skid plates, nerf bars
  rbox(2.3, 0.1, 1.08, 0.03, m.under, root, -0.05, 0.36, 0);
  box(1.45, 0.08, 1.24, black, root, -0.12, 0.38, 0);
  rbox(0.7, 0.03, 0.9, 0.01, new THREE.MeshStandardMaterial({ color: 0x34373a, metalness: 0.6, roughness: 0.5 }), root, 1.2, 0.33, 0);
  for (const sd of [1, -1]) { tube([[0.58, 0.5, sd * 0.62], [0.5, 0.36, sd * 0.72], [-0.7, 0.36, sd * 0.72], [-0.8, 0.5, sd * 0.64]], 0.026, cage, root, 24, 8); }

  // ---- hood/nose: lofted, white over a black lower fascia
  const st = [];
  for (let i = 0; i <= 22; i++) {
    const x = lerp(0.56, 1.66, i / 22), t = (x - 0.56) / 1.1;
    const w = lerp(camo ? .61 : .55, camo ? .52 : .42, Math.pow(t, 1.6)), yt = lerp(1.0, 0.86, t) - 0.07 * Math.pow(t, 4), yb = 0.5 + 0.06 * Math.pow(t, 2);
    st.push({ x, pts: [[0, yb], [w - 0.06, yb], [w, yb + 0.05], [w, yb + 0.12], [w - 0.004, yt - 0.1], [w - 0.05, yt - 0.015], [w * 0.5, yt + 0.012], [0, yt + 0.02]] });
  }
  const hood = new THREE.Mesh(loft(st, [1, 1, 1, 0, 0, 0, 0], [0, 0.1, 0.2, 0.3, 0.6, 0.8, 0.9, 1], 3, { capMat: 1 }), [plastic, black]); root.add(hood);
  if(camo) {
    const grille=[];
    for(const [x,w] of [[.69,.114],[.79,.171],[1.07,.135],[1.32,.073],[1.375,.025]]) {
      const t=(x-.56)/1.1,y=1.024-.14*t-.07*t**4;
      grille.push({x,pts:[[0,y-.008],[w,y-.008],[w,y],[w*.94,y+.005],[0,y+.008]]});
    }
    root.add(new THREE.Mesh(loft(grille,[0,0,0,0],[0,.35,.5,.75,1],1),black));
    for(const [x,w] of [[.786,.30],[.847,.288],[.908,.276],[.969,.257],[1.03,.240],[1.091,.220],[1.152,.193],[1.213,.165]]) {
      const t=(x-.56)/1.1,y=1.034-.14*t-.07*t**4;
      const louver=rbox(.022,.011,w,.004,m.bumperSatin,root,x,y,0);louver.rotation.z=-.30;
    }
  } else rbox(0.46, 0.012, 0.44, 0.006, black, root, 1.0, 0.966, 0).rotation.z = -0.12;                   // hood vent
  // LED "eyes" and lower lamps
  const led = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 2.2, roughness: 0.1 });
  if (camo) {
    for (const side of [-1,1]) {
      const brow=rbox(.052,.11,.245,.031,black,root,1.659,.722,side*.359);
      brow.rotation.x=-side*.255;
      const projector=cyl(.041,.044,.018,m.chromeSoft,root,1.691,.718,side*.344,20); projector.rotation.z=-Math.PI/2;
      const lens=cyl(.029,.03,.009,m.lens,root,1.702,.718,side*.344,20); lens.rotation.z=-Math.PI/2;
      const marker=rbox(.012,.014,.075,.005,m.lens,root,1.689,.744,side*.438);marker.rotation.x=-side*.25;
      const blade=rbox(.09,.22,.037,.015,plastic,root,1.678,.647,side*.213); blade.rotation.x=side*.22;
      tube([[1.58,.786,side*.43],[1.45,.824,side*.50],[1.27,.895,side*.51],[.92,.972,side*.50]],.009,black,root,14,5);
    }
    const grille=rbox(.035,.155,.36,.03,black,root,1.671,.675,0);
    for(const z of [-.116,-.058,0,.058,.116]) {
      const slat=rbox(.036,.133,.014,.004,m.bumperSatin,root,1.686,grille.position.y,z); slat.rotation.z=-.10;
    }
    for(const y of [.636,.682,.726]) rbox(.014,.006,.313,.002,m.bumperSatin,root,1.689,y,0);
  } else for (const sd of [1, -1]) {
    const e = rbox(0.02, 0.02, 0.2, 0.008, led, root, 1.665, 0.75, sd * 0.27); e.rotation.x = -sd * 0.2; e.rotation.y = -sd * 0.25;
    const l = rbox(0.03, 0.06, 0.12, 0.02, m.lens, root, 1.67, 0.635, sd * 0.31); l.rotation.y = -sd * 0.2;
  }
  if (!camo) rbox(0.03, 0.1, 0.34, 0.02, black, root, 1.672, 0.65, 0);                                              // grille
  tube([[1.6, 0.48, -0.5], [1.74, 0.52, -0.36], [1.78, 0.56, 0], [1.74, 0.52, 0.36], [1.6, 0.48, 0.5]], 0.028, cage, root, 24, 8); // bumper
  rod([1.78, 0.56, 0], [1.7, 0.72, 0], 0.02, cage, root);

  // ---- fenders (front + rear), with black flares
  for (const [x, a0, len] of [[fx, Math.PI / 2 + 0.5, 1.85], [rx, Math.PI - 0.55, 1.6]]) for (const sd of [1, -1]) {
    if (camo) { sportFender(root,x,sd,x===fx,plasticDS,blackDS); continue; }
    const f = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.3, 28, 1, true, a0, len), plasticDS); f.rotation.x = Math.PI / 2; f.position.set(x, yA, sd * (tz - 0.02)); root.add(f);
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.115, R + 0.115, 0.06, 28, 1, true, a0, len), blackDS); fl.rotation.x = Math.PI / 2; fl.position.set(x, yA, sd * (tz + 0.14)); root.add(fl);
  }
  for (const sd of [1, -1]) rbox(0.26, 0.44, 0.04, 0.015, plastic, root, 0.59, 0.74, sd * 0.62);         // kick panels behind the front wheels
  // ---- cab sides: rocker, half doors with decal, handles
  const decals = [tex(doorDecal(accentHex, false, spec.panel, !!camo), 1, 1, true, false), tex(doorDecal(accentHex, true, spec.panel, !!camo), 1, 1, true, false)];
  for (const sd of [1, -1]) {
    rbox(1.3, 0.16, 0.06, 0.03, black, root, -0.08, 0.48, sd * 0.66);
    const sh = new THREE.Shape(); sh.moveTo(-0.62, 0.55); sh.lineTo(0.42, 0.55); sh.quadraticCurveTo(0.52, 0.58, 0.5, 0.72);
    if (camo) { sh.lineTo(.49,.936); sh.lineTo(.27,1.001); sh.lineTo(.06,.954); sh.lineTo(-.2,.993); sh.lineTo(-.55,1.153); sh.lineTo(-.64,1.095); } else { sh.lineTo(0.36, 0.98); sh.lineTo(-0.58, 1.0); }   // (sport: the top line kicks up toward the rear)
    sh.quadraticCurveTo(-0.64, 0.99, -0.64, 0.92); sh.closePath();
    const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 }); dg.translate(0, 0, -0.025);
    const door = new THREE.Mesh(dg, plastic); door.position.z = sd * 0.67; root.add(door);
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.42), new THREE.MeshPhysicalMaterial({ map: decals[sd > 0 ? 0 : 1], transparent: true, roughness: 0.3, clearcoat: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    dm.position.set(-0.1, 0.77, sd * 0.708); if (sd < 0) dm.rotation.y = Math.PI; dm.userData.decal = true; root.add(dm);
    if (camo) {
      tube([[-.61,1.111,sd*.682],[-.52,1.128,sd*.684],[-.18,.98,sd*.682],[.05,.947,sd*.682],[.27,.984,sd*.682],[.48,.925,sd*.682]],.013,black,root,18,6);
      const inset=new THREE.Shape(); inset.moveTo(-.37,.93);inset.lineTo(-.18,.849);inset.lineTo(-.334,.73);inset.lineTo(-.483,.756);inset.closePath();
      const trim=new THREE.Mesh(new THREE.ExtrudeGeometry(inset,{depth:.01,bevelEnabled:true,bevelThickness:.004,bevelSize:.006,bevelSegments:1}),black); trim.position.z=sd*.714;root.add(trim);
    }
    rbox(0.12, 0.025, 0.025, 0.01, black, root, camo ? -.38 : .2, camo ? 1.014 : .92, sd * 0.71);
  }
  // ---- cockpit: dash, screen, column + wheel, seats, console
  rbox(0.28, 0.24, 1.2, 0.05, black, root, 0.62, 1.0, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshStandardMaterial({ color: 0x0a1018, emissive: 0x2a6cff, emissiveIntensity: 0.35, roughness: 0.2 })); scr.position.set(0.475, 1.1, -0.05); scr.rotation.y = -Math.PI / 2; scr.rotateX(-0.3); root.add(scr);
  rod([0.66, 0.98, -0.36], [0.42, 1.1, -0.36], 0.022, black, root);
  const swh = new THREE.Group(); swh.position.set(0.39, 1.12, -0.36); swh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0.62, 0).normalize()); root.add(swh);
  swh.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 10, 36), seatMat));
  for (const a of [0, Math.PI, -Math.PI / 2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.012), black); sp.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0); sp.rotation.z = a; swh.add(sp); }
  swh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 16).rotateX(Math.PI / 2), black));
  for (const sd of [1, -1]) {
    const z = sd * 0.36;
    rbox(0.5, 0.12, 0.44, 0.05, seatMat, root, -0.2, 0.74, z);
    for (const b of [1, -1]) rbox(0.46, 0.08, 0.06, 0.03, seatSide, root, -0.2, 0.8, z + b * 0.21);
    const back = new THREE.Group(); back.position.set(-0.47, 0.8, z); back.rotation.z = 0.17; root.add(back);
    rbox(0.12, 0.66, 0.46, 0.05, seatMat, back, 0, 0.33, 0);
    for (const b of [1, -1]) rbox(0.12, 0.5, 0.06, 0.03, seatSide, back, 0.04, 0.28, b * 0.22);
    rbox(0.1, 0.2, 0.3, 0.05, seatMat, back, -0.01, 0.72, 0);
  }
  rbox(0.7, 0.2, 0.14, 0.04, black, root, -0.02, 0.6, 0);                                                // console
  rod([-0.05, 0.7, 0], [0.15, 0.95, 0], 0.016, black, root);                                             // shifter

  // ---- roll cage
  const C = [];
  for (const sd of [1, -1]) {
    const yr = camo ? 1.78 : 1.85, xa = camo ? 0.14 : 0.22;   // (sport: a long, low roof and A-pillars raked back from the hood)
    if(camo) {
      C.push([[.86,.96,sd*.6],[.50,1.399,sd*.597],[.206,1.711,sd*.58],[.12,1.765,sd*.575],[-.13,1.798,sd*.579],[-.50,1.799,sd*.588],[-.733,1.782,sd*.597],[-.791,1.74,sd*.60],[-.817,1.58,sd*.609],[-.83,1.285,sd*.632],[-.85,.82,sd*.64]]);
    } else {
      C.push([[.6,.98,sd*.6],[.42,1.42,sd*.6],[.22,1.83,sd*.57]]);
      C.push([[xa,yr-.02,sd*.57],[-.3,yr+.01,sd*.585],[-.8,yr,sd*.6]]);
      C.push([[-.8,yr,sd*.6],[-.83,1.3,sd*.63],[-.85,.82,sd*.64]]);
    }
    C.push([[-0.83, 1.45, sd * 0.61], [-1.2, 1.2, sd * 0.53], [-1.4, 1.15, sd * 0.5]]); // rear brace to the bed
  }
  for (const pts of C) tube(pts, camo ? .036 : .025, cage, root, Math.max(16, pts.length*4), 10);
  { const yr = camo ? 1.78 : 1.85, xa = camo ? 0.14 : 0.22; for (const [x, y] of [[xa, yr - 0.02], [-0.3, yr + 0.01], [-0.8, yr], [-0.83, 1.12]]) rod([x, y, -0.6], [x, y, 0.6], 0.024, cage, root, 10); }
  rod([-0.83, 1.5, -0.6], [-0.83, 1.12, 0.6], 0.02, cage, root, 8); rod([-0.83, 1.5, 0.6], [-0.83, 1.12, -0.6], 0.02, cage, root, 8);
  const dy = camo ? -0.07 : 0, dx = camo ? -0.08 : 0;
  if (camo) {
    const roof=[];
    for(const [x,w,y] of [[-.87,.557,1.796],[-.835,.62,1.817],[-.67,.644,1.831],[-.33,.649,1.843],[-.052,.642,1.832],[.144,.612,1.8],[.201,.56,1.779]]){
      roof.push({x,pts:[[0,y-.022],[w-.024,y-.043],[w,y-.039],[w,y-.026],[w-.034,y-.012],[w*.72,y-.005],[0,y]]});
    }
    root.add(new THREE.Mesh(loft(roof,[1,1,0,0,0,0],[0,.12,.23,.34,.58,.82,1],1,{smoothStations:true}),[cage,black]));
    for(const side of [-1,1]) tube([[-.84,1.01,side*.614],[-.78,1.25,side*.611],[-.50,1.57,side*.596],[-.33,1.775,side*.586]],.026,cage,root,12,9);
  } else {
    rbox(1.0,.03,1.12,.015,black,root,-.29,1.89+dy,0);
    rbox(.08,.085,1.0,.02,cage,root,.26+dx,1.93+dy,0);
    const lb=new THREE.Mesh(new THREE.PlaneGeometry(.96,.05),led);lb.position.set(.302+dx,1.93+dy,0);lb.rotation.y=Math.PI/2;root.add(lb);
  }
  for (const sd of [1, -1]) { // mirrors
    const mx = camo ? 0.1 : 0; rod([0.42 + mx, 1.4, sd * 0.62], [0.45 + mx, 1.43, sd * 0.78], 0.01, black, root);
    rbox(0.04, 0.09, 0.16, 0.02, black, root, 0.46 + mx, 1.43, sd * 0.84);
  }
  // ---- suspension: front double A-arms + coilovers, rear trailing arms + radius rods + coilovers, CV shafts
  for (const sd of [1, -1]) {
    const kz = sd * (tz - 0.16);
    for (const [y0, y1] of [[0.34, 0.32], [0.6, 0.56]]) { rod([fx - 0.2, y0, sd * 0.22], [fx, y1, kz], 0.018, cage, root); rod([fx + 0.18, y0, sd * 0.22], [fx, y1, kz], 0.018, cage, root); }
    rbox(0.08, 0.3, 0.06, 0.02, alu, root, fx, 0.44, kz);
    const fa = new THREE.Vector3(fx - 0.03, 0.36, sd * (tz - 0.24)), fb = new THREE.Vector3(fx - 0.12, 0.86, sd * 0.3);
    rod(fa.toArray(), fa.clone().lerp(fb, 0.55).toArray(), 0.022, alu, root, 12); rod(fa.clone().lerp(fb, 0.5).toArray(), fb.toArray(), 0.015, alu, root, 10);
    coil(fa.clone().lerp(fb, 0.1), fa.clone().lerp(fb, 0.82), 0.047, 8, 0.008, spring, root);
    rod([fx, yA, sd * 0.12], [fx, yA, kz], 0.02, black, root, 10);
    const ra = [-0.42, 0.44, sd * 0.5], rk = [rx, yA - 0.02, sd * (tz - 0.17)];
    rod(ra, rk, 0.032, alu, root, 12);
    rod([rx + 0.05, 0.36, sd * 0.2], [rx, 0.36, sd * (tz - 0.17)], 0.016, cage, root); rod([rx + 0.08, 0.56, sd * 0.22], [rx, 0.54, sd * (tz - 0.17)], 0.016, cage, root);
    const ba = new THREE.Vector3(rx + 0.06, 0.4, sd * (tz - 0.25)), bb = new THREE.Vector3(rx + 0.36, 0.8, sd * 0.42);
    rod(ba.toArray(), ba.clone().lerp(bb, 0.55).toArray(), 0.024, alu, root, 12); rod(ba.clone().lerp(bb, 0.5).toArray(), bb.toArray(), 0.016, alu, root, 10);
    coil(ba.clone().lerp(bb, 0.1), ba.clone().lerp(bb, 0.82), 0.05, 8, 0.009, spring, root);
    const res = cyl(0.03, 0.03, 0.18, alu, root, bb.x - 0.04, bb.y - 0.12, sd * 0.3, 12); res.rotation.z = 0.5;
    rod([rx, yA, sd * 0.12], [rx, yA, sd * (tz - 0.17)], 0.02, black, root, 10);
  }
  // ---- bed, rear fascia, taillights, exhaust, whip flag
  box(0.66, 0.04, 1.0, black, root, -1.15, 0.9, 0);
  for (const sd of [1, -1]) rbox(0.68, 0.24, 0.05, 0.015, black, root, -1.15, 1.02, sd * 0.5);
  rbox(0.05, 0.24, 1.05, 0.015, black, root, -1.49, 1.02, 0);
  rbox(0.05, 0.36, 1.1, 0.015, plastic, root, -1.5, 0.72, 0);
  for (const sd of [1, -1]) rbox(0.02, 0.05, 0.22, 0.01, m.tail, root, -1.52, 1.06, sd * 0.36);
  tube([[-1.48, 0.45, -0.5], [-1.6, 0.48, -0.32], [-1.63, 0.5, 0], [-1.6, 0.48, 0.32], [-1.48, 0.45, 0.5]], 0.026, cage, root, 24, 8);
  const ex = cyl(0.05, 0.05, 0.18, m.chromeSoft, root, -1.5, 0.5, 0.3, 16, true); ex.rotation.z = Math.PI / 2;
  rod([-1.42, 1.14, 0.5], [-1.42, 3.0, 0.5], 0.006, black, root, 6, 0.003);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.19, 8, 1), new THREE.MeshStandardMaterial({ map: tex(flagCanvas(), 1, 1, true, false), side: THREE.DoubleSide, roughness: 0.8 }));
  { const pa = flag.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 14) * 0.025); flag.geometry.computeVertexNormals(); }
  flag.position.set(-1.57, 2.89, 0.5); root.add(flag);

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.2), m.shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; root.add(sh);
  root.traverse(o => { if (o.isMesh && o !== sh && o !== flag) { o.castShadow = !o.userData.decal; o.receiveShadow = true; } });
  root.userData.seats = [new THREE.Vector3(-0.2, 0.8, -0.36), new THREE.Vector3(-0.2, 0.8, 0.36)];
  root.userData.grips = [new THREE.Vector3(0.37, 1.14, -0.52), new THREE.Vector3(0.37, 1.14, -0.2)];
  return root;
}
