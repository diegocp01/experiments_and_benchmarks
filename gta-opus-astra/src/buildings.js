// Building fabric along the street: storefront blocks built from real wall pieces around recessed openings,
// interior-mapped glass (a fake room behind every window), awnings, blade signs, bars, AC units, meters, conduit and
// roof clutter; simpler rows further down the street, the downtown towers and the billboard.
import * as THREE from 'three';
import { canvas, tex, rng, lerp, clamp, rbox, cyl, rod, V } from './util.js';
import * as TX from './textures.js';
import { grime, BACKGROUNDS, swirlMural, registerMuralWall } from './murals.js';
import { L, CAM, PAINT_TARGET, PAINT_FOV, cityMats, stucco, decalPlane } from './city.js';
import { vehicleMats } from './vehicles.js';

// ------------------------------------------------------------------ world-UV box: texture stays continuous across wall pieces
export function tbox(x0, x1, y0, y1, z0, z1, mat, parent, shadow = true) {
  if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
  const g = new THREE.BoxGeometry(Math.max(x1 - x0, 1e-3), Math.max(y1 - y0, 1e-3), Math.max(z1 - z0, 1e-3));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if (Math.abs(nx) > 0.5) uv.setXY(i, -p.getZ(i) * Math.sign(nx), p.getY(i));
    else if (Math.abs(ny) > 0.5) uv.setXY(i, p.getX(i), -p.getZ(i) * Math.sign(ny));
    else uv.setXY(i, p.getX(i) * Math.sign(nz), p.getY(i));
  }
  const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}

// facade frame: a runs along the wall to the right of a viewer standing in front, y up, d outward (wall face at d = 0)
export class Facade {
  constructor(parent, ox, oz, ax, az) { this.g = parent; this.ox = ox; this.oz = oz; this.ax = ax; this.az = az; this.nx = -az; this.nz = ax; this.ry = Math.atan2(this.nx, this.nz); }
  p(a, y, d) { return V(this.ox + this.ax * a + this.nx * d, y, this.oz + this.az * a + this.nz * d); }
  box(a0, a1, y0, y1, d0, d1, mat, shadow = true) { const p = this.p(a0, y0, d0), q = this.p(a1, y1, d1); return tbox(p.x, q.x, y0, y1, p.z, q.z, mat, this.g, shadow); }
  rbox(w, h, dd, r, mat, a, y, d) { const m = rbox(w, h, dd, r, mat, this.g); m.position.copy(this.p(a, y, d)); m.rotation.y = this.ry; m.castShadow = m.receiveShadow = true; return m; }
  cyl(rt, rb, h, mat, a, y, d, seg = 12) { const m = cyl(rt, rb, h, mat, this.g, 0, 0, 0, seg); m.position.copy(this.p(a, y, d)); m.castShadow = m.receiveShadow = true; return m; }
  plane(w, h, mat, a, y, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(this.p(a, y, d)); m.rotation.y = this.ry; m.receiveShadow = true; this.g.add(m); return m; }
  decal(cv, w, h, a, y, d, o) { const p = this.p(a, y, d); return decalPlane(cv, w, h, this.g, p.x, p.y, p.z, this.ry, o); }
  rod(a0, y0, d0, a1, y1, d1, r, mat, seg = 6) { const m = rod(this.p(a0, y0, d0), this.p(a1, y1, d1), r, mat, this.g, seg); m.castShadow = true; return m; }
  // glass pane with interior-mapping UVs: u = (id mod 24) + local, v = local. Kept small on purpose: big integer parts cost
  // float precision, and the shader derives the pane's size from these UVs' screen derivatives.
  glass(a0, a1, y0, y1, d, mat, id) {
    const w = a1 - a0, h = y1 - y0;
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (id % 24) + 0.002 + uv.getX(i) * 0.996, 0.002 + uv.getY(i) * 0.996);
    const m = new THREE.Mesh(g, mat); m.position.copy(this.p((a0 + a1) / 2, (y0 + y1) / 2, d)); m.rotation.y = this.ry; m.receiveShadow = true; this.g.add(m); return m;
  }
  // wall slab d0..d1 with rectangular openings cut out (rows/runs decomposition)
  wall(a0, a1, y0, y1, holes, mat, d0 = -0.3, d1 = 0) {
    const ys = [...new Set([y0, y1, ...holes.flatMap(h => [h.y0, h.y1])].filter(y => y >= y0 && y <= y1))].sort((a, b) => a - b);
    const as = [...new Set([a0, a1, ...holes.flatMap(h => [h.a0, h.a1])].filter(a => a >= a0 && a <= a1))].sort((a, b) => a - b);
    for (let j = 0; j < ys.length - 1; j++) {
      const ya = ys[j], yb = ys[j + 1]; let run = null;
      for (let i = 0; i < as.length - 1; i++) {
        const aa = as[i], ab = as[i + 1];
        const open = holes.some(h => h.a0 <= aa + 1e-6 && h.a1 >= ab - 1e-6 && h.y0 <= ya + 1e-6 && h.y1 >= yb - 1e-6);
        if (!open) { if (run === null) run = aa; } else if (run !== null) { this.box(run, aa, ya, yb, d0, d1, mat); run = null; }
      }
      if (run !== null) this.box(run, as[as.length - 1], ya, yb, d0, d1, mat);
    }
  }
}

// ------------------------------------------------------------------ interior mapping: a box room traced behind each pane
const ROOM_GLSL = /* glsl */`
{
  // uv = (room id + local u, local v), all small so the derivatives stay exact; the pane's size and axes come from them
  float rid = floor(vRoomUv.x);
  vec2 wv = vec2(fract(vRoomUv.x), vRoomUv.y);
  vec3 ep = -vViewPosition;
  vec3 q0 = dFdx(ep), q1 = dFdy(ep);
  vec2 s0 = dFdx(vRoomUv), s1 = dFdy(vRoomUv);
  float det = s0.x * s1.y - s0.y * s1.x; det = abs(det) < 1e-14 ? 1e-14 : det;
  vec3 dPdu = (q0 * s1.y - q1 * s0.y) / det, dPdv = (q1 * s0.x - q0 * s1.x) / det;
  vec2 rsz = max(vec2(length(dPdu), length(dPdv)) * 0.996, vec2(0.3));
  vec3 Nn = normalize(vNormal);
  vec3 Tt = dPdu / max(length(dPdu), 1e-6), Bt = dPdv / max(length(dPdv), 1e-6);
  vec3 vd = normalize(ep);
  vec3 dd = vec3(dot(vd, Tt) / rsz.x, dot(vd, Bt) / rsz.y, min(dot(vd, Nn), -0.02) / uRoomDepth);
  dd.x = abs(dd.x) < 1e-4 ? 1e-4 : dd.x; dd.y = abs(dd.y) < 1e-4 ? 1e-4 : dd.y;
  float tx = (step(0.0, dd.x) - wv.x) / dd.x, ty = (step(0.0, dd.y) - wv.y) / dd.y, tz = -1.0 / dd.z;
  float t = min(min(tx, ty), tz);
  vec3 hp = vec3(wv, 0.0) + dd * t;
  float h1 = fract(sin(rid * 12.9898 + 1.7) * 43758.5453), h2 = fract(sin(rid * 78.233 + 4.1) * 24634.6345), h3 = fract(sin(rid * 39.425 + 0.3) * 13758.5453);
  float depth = clamp(-hp.z, 0.0, 1.0);
  vec3 wallc = mix(vec3(0.66, 0.6, 0.5), vec3(0.52, 0.58, 0.6), h1) * (0.8 + 0.35 * h3);
  vec3 rc;
  vec2 sraw = vec2(fract(depth * 2.0), hp.y);   // side-wall coordinates (shop shelving repeats twice down the room)
  vec2 sgx = dFdx(sraw) * 0.25, sgy = dFdy(sraw) * 0.25;
  if (t == tz) {
    vec2 buv = vec2((clamp(hp.x, 0.003, 0.997) + floor(h2 * 3.999)) * 0.25, clamp(hp.y, 0.003, 0.997));
    rc = textureGrad(tRoom, buv, dFdx(wv) * 0.25, dFdy(wv) * 0.25).rgb;
  } else if (t == tx) {
    if (uStore > 0.5) {   // shops: gondola shelving along both side walls
      vec2 suv = vec2((clamp(sraw.x * 0.55, 0.003, 0.55) + floor(h1 * 3.999)) * 0.25, clamp(hp.y, 0.003, 0.997));
      rc = textureGrad(tRoom, suv, sgx, sgy).rgb * (0.95 - 0.3 * depth);
    } else rc = wallc * (0.9 - 0.25 * depth);
  } else if (dd.y < 0.0) {
    if (uStore > 0.5) {   // shop floor: pale vinyl tiles with dark joints, scuffed down the aisle
      vec2 fg = vec2(hp.x * rsz.x, depth * uRoomDepth) / 0.3;
      float chk = mod(floor(fg.x) + floor(fg.y), 2.0), jt = step(0.05, fract(fg.x)) * step(0.05, fract(fg.y));
      rc = mix(vec3(0.6, 0.59, 0.55), vec3(0.5, 0.49, 0.46), chk) * (0.82 + 0.18 * jt) * (0.85 + 0.15 * (1.0 - depth));
    } else rc = mix(vec3(0.33, 0.24, 0.16), vec3(0.45, 0.43, 0.4), h3) * (0.75 + 0.25 * (1.0 - depth));
  } else {
    rc = vec3(0.86, 0.85, 0.82) * (1.0 - 0.3 * depth);
    if (uStore > 0.5) {   // drop ceiling with fluorescent troffers
      vec2 cg = vec2(hp.x * rsz.x / 1.2, depth * uRoomDepth / 1.8);
      vec2 cf = abs(fract(cg) - 0.5);
      float grid = step(0.47, max(cf.x, cf.y)), lamp = step(cf.x, 0.18) * step(cf.y, 0.32);
      rc = mix(rc * (1.0 - 0.25 * grid), vec3(3.2, 3.2, 3.0), lamp);
    }
  }
  rc *= mix(1.0, 0.42, smoothstep(0.0, 1.0, depth));                  // daylight falls off away from the window
  rc *= 1.0 + (step(0.72, h3) + uStore) * 0.7 * (1.0 - 0.4 * depth);  // some rooms have the lights on
  float drop = step(0.42, h2) * (0.12 + 0.8 * h1) * (1.0 - uStore);     // blinds pulled part way down
  float slat = 0.72 + 0.28 * smoothstep(0.15, 0.45, abs(fract(wv.y * 24.0) - 0.5));
  rc = mix(rc, vec3(0.87, 0.85, 0.79) * slat, step(1.0 - drop, wv.y));
  float cur = (1.0 - uStore) * step(0.82, h1) * clamp(smoothstep(0.3, 0.26, wv.x) + smoothstep(0.7, 0.74, wv.x), 0.0, 1.0);
  rc = mix(rc, mix(vec3(0.55, 0.2, 0.16), vec3(0.25, 0.33, 0.5), h3) * (0.75 + 0.25 * sin(wv.x * 70.0)), cur);
  float grime = 0.9 + 0.1 * sin(wv.x * 9.0 + wv.y * 13.0 + rid);
  float cosv = clamp(-dot(vd, Nn), 0.0, 1.0);
  rc *= 1.0 - pow(1.0 - cosv, 5.0);   // light leaving the room loses what the glass reflects (Fresnel)
  totalEmissiveRadiance += rc * uRoomLum * grime;
}`;
function roomAtlas(store) {
  const W = 1024, H = 256, c = canvas(W, H), ctx = c.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const r = rng((store ? 300 : 200) + k * 7);
    ctx.save(); ctx.translate(k * 256, 0); ctx.beginPath(); ctx.rect(0, 0, 256, 256); ctx.clip();
    if (store) {
      ctx.drawImage(TX.interior('store', 10 + k), 0, 0);
      ctx.fillStyle = 'rgba(250,250,255,.9)'; ctx.fillRect(0, 0, 256, 10); // ceiling fixtures
      if (k % 2) { // drinks fridge: lit cabinet, wire shelves, bottles grouped by brand, door frames
        const g = ctx.createLinearGradient(0, 30, 0, 230); g.addColorStop(0, '#eef6fa'); g.addColorStop(1, '#a9c0c8'); ctx.fillStyle = g; ctx.fillRect(150, 30, 100, 200);
        for (let y = 62; y < 230; y += 34) {
          for (let x = 153; x < 245;) {
            const hue = [0, 210, 30, 120, 48, 280, 15][(r() * 7) | 0], lig = 32 + r() * 22, run = 3 + (r() * 4 | 0);
            for (let q = 0; q < run && x < 245; q++, x += 6) {
              ctx.fillStyle = `hsl(${hue},55%,${lig}%)`; ctx.fillRect(x, y - 15, 5, 15); ctx.fillRect(x + 1, y - 19, 3, 4);
              ctx.fillStyle = 'rgba(245,245,240,.75)'; ctx.fillRect(x, y - 9, 5, 3);
              ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 1, y - 14, 1, 11);
            }
            x += 2;
          }
          ctx.fillStyle = 'rgba(60,70,75,.7)'; ctx.fillRect(150, y + 1, 100, 2);
        }
        ctx.fillStyle = 'rgba(20,22,24,.55)'; for (let x = 150; x <= 250; x += 33) ctx.fillRect(x - 1, 30, 3, 200);
      }
      ctx.fillStyle = '#5a4030'; ctx.fillRect(0, 200, 120, 56); ctx.fillStyle = '#d8d0c0'; ctx.fillRect(0, 196, 120, 6); // counter
    } else {
      const hue = [35, 195, 18, 60][k], sat = 10 + r() * 22, lig = 50 + r() * 18;
      ctx.fillStyle = `hsl(${hue},${sat}%,${lig}%)`; ctx.fillRect(0, 0, 256, 256);
      const g = ctx.createRadialGradient(128, 110, 20, 128, 110, 210); g.addColorStop(0, 'rgba(255,250,240,.15)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
      if (k % 2 === 0) { ctx.fillStyle = '#2a2018'; ctx.fillRect(176, 44, 58, 212); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.strokeRect(176, 44, 58, 212); }
      for (let i = 0; i < 2; i++) { const x = 24 + i * 70 + r() * 20, y = 50 + r() * 30, w = 40 + r() * 30, h = 30 + r() * 30; ctx.fillStyle = '#1e1a17'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.fillStyle = `hsl(${r() * 360},${30 + r() * 40}%,${35 + r() * 30}%)`; ctx.fillRect(x, y, w, h); }
      ctx.fillStyle = 'rgba(25,20,18,.92)';
      if (k === 0) { ctx.fillRect(10, 170, 150, 60); ctx.fillRect(10, 150, 150, 30); ctx.fillRect(4, 160, 18, 70); ctx.fillRect(150, 160, 18, 70); } // sofa
      if (k === 1) { ctx.fillRect(20, 150, 110, 100); ctx.fillStyle = '#0d1a26'; ctx.fillRect(30, 104, 90, 52); ctx.fillStyle = 'rgba(120,170,255,.5)'; ctx.fillRect(34, 108, 82, 44); } // TV on a dresser
      if (k === 2) { ctx.fillRect(0, 180, 170, 76); ctx.fillStyle = '#e8e2d6'; ctx.fillRect(0, 176, 170, 14); ctx.fillStyle = '#7a3030'; ctx.fillRect(0, 186, 120, 12); } // bed
      if (k === 3) { ctx.fillRect(30, 120, 14, 136); ctx.fillRect(120, 120, 14, 136); ctx.fillRect(24, 116, 116, 10); ctx.fillStyle = '#3b6e3b'; ctx.beginPath(); ctx.arc(200, 150, 34, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3a28'; ctx.fillRect(186, 180, 28, 76); } // table + plant
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(0, 246, 256, 5);
    }
    ctx.restore();
  }
  return c;
}
const winMats = {};
export function windowMat(kind = 'res') {
  if (winMats[kind]) return winMats[kind];
  const store = kind === 'store' || kind === 'grocery';
  const atlas = tex(roomAtlas(store), 1, 1, true, false);
  const m = new THREE.MeshPhysicalMaterial({ color: 0x07090a, roughness: 0.04, metalness: 0, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.0 });
  if (kind === 'grocery') { m.envMapIntensity = 0.19; m.roughness = 0.14; }
  const u = { tRoom: { value: atlas }, uRoomDepth: { value: store ? 6 : 3.6 }, uRoomLum: { value: kind === 'grocery' ? 0.012 : store ? 0.06 : 0.2 }, uStore: { value: store ? 1 : 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoomUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoomUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoomUv;\nuniform sampler2D tRoom;\nuniform float uRoomDepth, uRoomLum, uStore;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + ROOM_GLSL);
  };
  m.customProgramCacheKey = () => 'roomglass';
  vehicleMats.add(m);
  return (winMats[kind] = m);
}

// ------------------------------------------------------------------ shared building materials + small canvases
const BM = {};
function bmats() {
  if (BM.alu) return BM;
  const M = cityMats(), std = o => new THREE.MeshStandardMaterial(o);
  BM.alu = std({ color: 0xd9d7d0, metalness: 0.55, roughness: 0.42 });
  BM.bronze = std({ color: 0x3a3029, metalness: 0.6, roughness: 0.38 });
  BM.black = std({ color: 0x18181a, metalness: 0.45, roughness: 0.5 });
  BM.barW = std({ color: 0xecebe6, metalness: 0.25, roughness: 0.55 });
  BM.barB = std({ color: 0x1c1c1d, metalness: 0.4, roughness: 0.55 });
  BM.sill = M.concrete; BM.coping = std({ map: M.concrete.map, color: 0xd8d4cc, roughness: 0.85 });
  BM.roof = std({ color: 0x4a4744, roughness: 0.95 });
  BM.ac = std({ color: 0xd8d3c4, metalness: 0.3, roughness: 0.55 });
  const gc = canvas(128, 128), gx = gc.getContext('2d'); gx.fillStyle = '#9c988c'; gx.fillRect(0, 0, 128, 128); gx.fillStyle = '#2e2c28'; for (let y = 6; y < 128; y += 9) gx.fillRect(4, y, 120, 4);
  BM.acGrille = std({ map: tex(gc, 1, 1, true, false), metalness: 0.4, roughness: 0.5 });
  BM.hvac = std({ color: 0xb9bcbc, metalness: 0.5, roughness: 0.5 });
  BM.meter = std({ color: 0x9da2a3, metalness: 0.6, roughness: 0.45 });
  BM.meterGlass = new THREE.MeshPhysicalMaterial({ color: 0x8090a0, roughness: 0.05, transparent: true, opacity: 0.5 });
  BM.pvc = std({ color: 0xa9adae, roughness: 0.6 });
  BM.shutter = std({ map: tex(TX.corrugated('#8d9296', 5), 1, 1, true, true), metalness: 0.6, roughness: 0.5 });
  BM.shutterTagged = std({ map: tex(shutterCanvas(7), 1, 1, true, false), metalness: 0.5, roughness: 0.55 });
  BM.tile = std({ map: tex(tileCanvas(), 1 / 0.6, 1 / 0.6, true, true), roughness: 0.35, metalness: 0.05 });
  BM.dish = std({ color: 0xe8e8e4, roughness: 0.5, side: THREE.DoubleSide });
  BM.lamp = std({ color: 0x2a2a2a, emissive: 0xffd9a0, emissiveIntensity: 0.0, roughness: 0.4 });
  BM.neon = new THREE.MeshBasicMaterial({ color: 0xff3a5a });
  BM.neonB = new THREE.MeshBasicMaterial({ color: 0x3ad7ff });
  BM.pipe = std({ color: 0xcfcac0, roughness: 0.7 });
  return BM;
}
function tileCanvas() {
  const S = 256, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(3);
  ctx.fillStyle = '#c9c2b4'; ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { ctx.fillStyle = (x + y) % 2 ? '#7d2f2a' : '#e9e1cf'; ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); ctx.fillStyle = `rgba(0,0,0,${r() * 0.12})`; ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
  return c;
}
function shutterCanvas(seed) {
  const c = canvas(512, 512), ctx = c.getContext('2d'), r = rng(seed);
  ctx.drawImage(TX.corrugated('#8d9296', seed), 0, 0);
  for (let i = 0; i < 4; i++) { const t = TX.tag(seed * 11 + i), w = 200 + r() * 180; ctx.globalAlpha = 0.9; ctx.drawImage(t, r() * (512 - w), 60 + r() * 360, w, w * 0.37); }
  ctx.globalAlpha = 1; return c;
}
function weather(ctx, w, h, seed, amt = 1) {
  const r = rng(seed);
  for (let i = 0; i < 40 * amt; i++) { const x = r() * w, y = r() * h * 0.5, l = 20 + r() * h * 0.6; const g = ctx.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, 'rgba(40,30,20,.16)'); g.addColorStop(1, 'rgba(40,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 1 + r() * 3, l); }
  for (let i = 0; i < 900 * amt; i++) { ctx.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.1})` : `rgba(255,250,240,${r() * 0.16})`; ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  ctx.fillStyle = `rgba(255,250,240,${0.05 * amt})`; ctx.fillRect(0, 0, w, h);
}
function fitText(ctx, text, x, y, maxW) { const m = ctx.measureText(text).width; ctx.save(); ctx.translate(x, y); if (m > maxW) ctx.scale(maxW / m, 1); ctx.fillText(text, 0, 0); ctx.restore(); }
function fitStroke(ctx, text, x, y, maxW) { const m = ctx.measureText(text).width; ctx.save(); ctx.translate(x, y); if (m > maxW) ctx.scale(maxW / m, 1); ctx.strokeText(text, 0, 0); ctx.restore(); }
// sign face: lines = [[text, sizeFrac, color, yFrac, font?]]
export function signCanvas(lines, o = {}) {
  const w = o.w || 1024, h = o.h || 256, c = canvas(w, h), ctx = c.getContext('2d');
  if (o.bg) { if (Array.isArray(o.bg)) { const g = ctx.createLinearGradient(0, 0, 0, h); o.bg.forEach((col, i) => g.addColorStop(i / (o.bg.length - 1), col)); ctx.fillStyle = g; } else ctx.fillStyle = o.bg; ctx.fillRect(0, 0, w, h); }
  if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = h * 0.05; ctx.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const [text, size, color, y, font, stroke] of lines) {
    ctx.font = `${font || '900'} ${Math.round(size * h)}px ${o.family || '"Arial Black", "Helvetica Neue", Impact, sans-serif'}`;
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = size * h * 0.14; fitStroke(ctx, text, w / 2, y * h, w * 0.9); }
    ctx.fillStyle = color; fitText(ctx, text, w / 2, y * h, w * 0.9);
  }
  if (o.icon) o.icon(ctx, w, h);
  weather(ctx, w, h, o.seed || 3, o.wear ?? 1);
  return c;
}
function awningCanvas(colA, colB, text, seed, textCol = '#fff') {
  const W = 512, H = 512, c = canvas(W, H), ctx = c.getContext('2d');
  for (let x = 0; x < W; x += 64) { ctx.fillStyle = colA; ctx.fillRect(x, 0, 32, H); ctx.fillStyle = colB; ctx.fillRect(x + 32, 0, 32, H); }
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.8); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.8);
  // valance band (bottom 20% of the canvas) with lettering
  ctx.fillStyle = colA; ctx.fillRect(0, H * 0.8, W, H * 0.2);
  if (text) { ctx.fillStyle = textCol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${H * 0.11}px "Arial Black", Arial`; fitText(ctx, text, W / 2, H * 0.905, W * 0.9); }
  weather(ctx, W, H, seed, 1.4);
  return c;
}
function posterCanvas(seed) {
  const r = rng(seed), c = canvas(256, 360), ctx = c.getContext('2d');
  const hue = r() * 360; ctx.fillStyle = `hsl(${hue},70%,${45 + r() * 20}%)`; ctx.fillRect(0, 0, 256, 360);
  ctx.fillStyle = r() < 0.5 ? '#111' : '#fff'; ctx.textAlign = 'center';
  const words = [['LIVE', 'REGGAETON'], ['GRAN', 'APERTURA'], ['SABADO', 'NOCHE'], ['CONCIERTO', '305'], ['SE VENDE', 'CASA'], ['CLASES', 'DE SALSA']][(r() * 6) | 0];
  ctx.font = '900 54px "Arial Black", Arial'; fitText(ctx, words[0], 128, 70, 230); ctx.font = '900 40px "Arial Black", Arial'; fitText(ctx, words[1], 128, 130, 230);
  ctx.fillStyle = `hsl(${(hue + 180) % 360},80%,55%)`; ctx.beginPath(); ctx.arc(128, 230, 60, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.font = 'bold 22px Arial'; ctx.fillText('305-555-0' + (100 + ((r() * 899) | 0)), 128, 330);
  ctx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 30; i++) { ctx.beginPath(); ctx.arc(r() * 256, r() < 0.5 ? r() * 30 : 330 + r() * 30, 6 + r() * 20, 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; weather(ctx, 256, 360, seed, 1.2);
  return c;
}
let dripCv = null;
function drip() { if (dripCv) return dripCv; dripCv = canvas(64, 256); const ctx = dripCv.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(40,32,22,.55)'); g.addColorStop(1, 'rgba(40,32,22,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(54, 0); ctx.quadraticCurveTo(44, 120, 36, 256); ctx.lineTo(28, 256); ctx.quadraticCurveTo(20, 120, 10, 0); ctx.fill(); return dripCv; }

// ------------------------------------------------------------------ components
let winId = 1;
function windowUnit(F, a0, a1, y0, y1, o, r) {
  const m = bmats(), fm = o.frame || m.alu, rec = 0.13, f = 0.045;
  F.glass(a0, a1, y0, y1, -rec - 0.012, windowMat('res'), winId++);
  F.box(a0, a1, y1 - f, y1, -rec - 0.04, -rec + 0.02, fm, false);
  F.box(a0, a1, y0, y0 + f, -rec - 0.04, -rec + 0.02, fm, false);
  F.box(a0, a0 + f, y0, y1, -rec - 0.04, -rec + 0.02, fm, false);
  F.box(a1 - f, a1, y0, y1, -rec - 0.04, -rec + 0.02, fm, false);
  if (o.slider) F.box((a0 + a1) / 2 - 0.025, (a0 + a1) / 2 + 0.025, y0, y1, -rec - 0.045, -rec + 0.03, fm, false);
  else F.box(a0, a1, (y0 + y1) / 2 - 0.022, (y0 + y1) / 2 + 0.022, -rec - 0.045, -rec + 0.03, fm, false);
  F.box(a0 - 0.07, a1 + 0.07, y0 - 0.08, y0, -rec, 0.07, m.sill);
  if (o.lintel) F.box(a0 - 0.1, a1 + 0.1, y1, y1 + 0.14, 0, 0.04, o.lintel);
  if (o.bars) {
    const bm = o.bars === 'white' ? m.barW : m.barB, n = Math.max(4, Math.round((a1 - a0) / 0.12));
    for (let i = 0; i <= n; i++) { const a = lerp(a0 + 0.03, a1 - 0.03, i / n); F.box(a - 0.008, a + 0.008, y0 - 0.02, y1 + 0.06, 0.045, 0.061, bm, false); }
    for (const y of [y0 + 0.08, (y0 + y1) / 2, y1 - 0.02]) F.box(a0 - 0.02, a1 + 0.02, y - 0.015, y + 0.015, 0.035, 0.07, bm, false);
    if (o.bars === 'white') for (let i = 0; i < n; i += 2) { const a = lerp(a0 + 0.03, a1 - 0.03, (i + 0.5) / n); F.box(a - 0.03, a + 0.03, y1 + 0.03, y1 + 0.09, 0.045, 0.06, bm, false); }
  }
  if (o.ac) {
    const w = Math.min(0.64, (a1 - a0) * 0.62), ac = lerp(a0 + w / 2 + 0.05, a1 - w / 2 - 0.05, o.acSide ?? 0.5);
    F.box(ac - w / 2, ac + w / 2, y0 + 0.01, y0 + 0.42, -0.18, 0.4, m.ac);
    F.plane(w - 0.05, 0.36, m.acGrille, ac, y0 + 0.215, 0.402);
    F.rod(ac - w / 2 + 0.05, y0 - 0.02, 0.38, ac - w / 2 + 0.05, y0 - 0.32, 0.0, 0.012, m.barB);
    F.rod(ac + w / 2 - 0.05, y0 - 0.02, 0.38, ac + w / 2 - 0.05, y0 - 0.32, 0.0, 0.012, m.barB);
    F.decal(drip(), 0.4, 1.6, ac, y0 - 0.9, 0.004, { transparent: true });
  }
}
// sloped fabric awning with a valance (uv: across = u, down the slope then the valance = v)
function awning(F, a0, a1, yTop, depth, drop, mat) {
  const P = (a, y, d) => F.p(a, y, d), val = 0.3;
  const pts = [[a0, yTop, 0.02], [a1, yTop, 0.02], [a0, yTop - drop, depth], [a1, yTop - drop, depth], [a0, yTop - drop - val, depth], [a1, yTop - drop - val, depth]];
  const vs = pts.map(p => P(...p)), w = a1 - a0;
  const pos = [], uv = [];
  const quad = (i, j, k, l, u0, u1, v0, v1) => { for (const [p, uu, vv] of [[i, u0, v0], [k, u0, v1], [j, u1, v0], [j, u1, v0], [k, u0, v1], [l, u1, v1]]) { pos.push(vs[p].x, vs[p].y, vs[p].z); uv.push(uu, vv); } };
  quad(0, 1, 2, 3, 0, w / 2.4, 1, 0.2); quad(2, 3, 4, 5, 0, w / 2.4, 0.2, 0.0);
  for (const s of [0, 1]) { const a = s ? 1 : 0, b = s ? 3 : 2, c = s ? 5 : 4; for (const p of s ? [a, c, b] : [a, b, c]) { pos.push(vs[p].x, vs[p].y, vs[p].z); uv.push(0.02, 0.5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; F.g.add(m);
  const fr = bmats().black; // frame tubes under the fabric
  for (const a of [a0 + 0.05, (a0 + a1) / 2, a1 - 0.05]) F.rod(a, yTop - 0.05, 0.02, a, yTop - drop - 0.03, depth - 0.04, 0.015, fr);
  return m;
}

// The painted arcade around the corner from the mural. The tall, narrow openings
// are recessed in a second masonry skin, so their rims catch light on one side.
function arcade(F, width, height) {
  const plaster = stucco(0xbb8d77), blue = stucco(0x27345c), m = bmats();
  const bottom = 4.63, top = height - 0.4;
  const face = new THREE.Shape();
  face.moveTo(0, bottom); face.lineTo(width, bottom); face.lineTo(width, top); face.lineTo(0, top); face.closePath();
  const radius = 0.31, ovalH = 0.87, yc = 6.08;
  for (const a of [0.67, 1.58, 6.68, 7.46, 12.25]) {
    const cut = new THREE.Path();
    cut.absellipse(a, yc, radius, ovalH, 0, 2 * Math.PI, true, 0); face.holes.push(cut);
    F.plane(radius * 2 + 0.1, ovalH * 2 + 0.1, m.bronze, a, yc, 0.085);
    F.box(a - 0.025, a + 0.025, yc - ovalH, yc + ovalH, 0.087, 0.10, m.black, false);
  }
  const geometry = new THREE.ExtrudeGeometry(face, { depth: 0.22, bevelEnabled: false, curveSegments: 12 });
  const skin = new THREE.Mesh(geometry, plaster); skin.position.copy(F.p(0, 0, 0.12)); skin.rotation.y = F.ry;
  skin.receiveShadow = skin.castShadow = true; F.g.add(skin);
  F.box(0, width, bottom - 0.3, bottom, 0.10, 0.345, blue);
  for (const center of [4.10, 10.52]) {
    const arch = new THREE.Shape(), r = 1.62;
    arch.moveTo(-r, 0); arch.absellipse(0, 0, r, 2.05, Math.PI, 0, true, 0); arch.lineTo(-r, 0);
    const paint = new THREE.Mesh(new THREE.ShapeGeometry(arch, 24), blue);
    paint.position.copy(F.p(center, bottom - 0.01, 0.347)); paint.rotation.y = F.ry; paint.receiveShadow = true; F.g.add(paint);
  }
  const coping = stucco(0xc69b7c);
  F.box(-0.045, width + 0.045, height - 0.43, height + 0.02, -0.08, 0.41, coping);
  for (let a = 0.75; a < width; a += 0.84) F.box(a, a + 0.013, height - 0.41, height + 0.015, 0.411, 0.415, m.bronze, false);
}
function bladeSign(F, a, y, w, h, cv, emissive = 0.25) {
  const m = bmats(), t = tex(cv, 1, 1, true, false);
  const face = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive, roughness: 0.5 });
  const d0 = 0.2, cx = d0 + w / 2;
  F.box(a - 0.06, a + 0.06, y - h / 2 - 0.04, y + h / 2 + 0.04, d0 - 0.03, d0 + w + 0.03, m.black);
  for (const s of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face);
    pl.position.copy(F.p(a + s * 0.062, y, cx)); pl.rotation.y = Math.atan2(s * F.ax, s * F.az); F.g.add(pl);
  }
  F.rod(a, y + h / 2 + 0.04, 0, a, y + h / 2 + 0.04, d0 + w * 0.9, 0.018, m.black);
  F.rod(a, y + h / 2 + 0.25, 0, a, y + h / 2 + 0.04, d0 + w * 0.6, 0.012, m.black);
}
function boxSign(F, a0, a1, y0, y1, cv, emissive = 0.15) {
  const m = bmats(), t = tex(cv, 1, 1, true, false);
  F.box(a0, a1, y0, y1, 0, 0.16, m.black);
  const face = F.plane(a1 - a0 - 0.08, y1 - y0 - 0.08, new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive, roughness: 0.45 }), (a0 + a1) / 2, (y0 + y1) / 2, 0.162);
  return face;
}
function meterBank(F, a, attachY) {
  const m = bmats();
  F.box(a - 0.35, a + 0.35, 1.05, 1.75, 0, 0.16, m.meter);
  for (const k of [-0.18, 0.18]) { const c = F.cyl(0.075, 0.075, 0.07, m.meterGlass, a + k, 1.42, 0.2, 16); c.rotation.set(Math.PI / 2, F.ry, 0, 'YXZ'); }
  F.rod(a, 1.75, 0.06, a, attachY - 0.25, 0.06, 0.035, m.pvc, 8);
  F.rod(a, attachY - 0.25, 0.06, a, attachY - 0.1, 0.3, 0.035, m.pvc, 8);
  const wh = F.cyl(0.05, 0.035, 0.12, m.black, a, attachY - 0.05, 0.32, 10); wh.rotation.z = 0.0;
  F.rod(a + 0.2, 0.2, 0.05, a + 0.2, 1.05, 0.05, 0.02, m.pvc, 6);
  return F.p(a, attachY, 0.34);
}
function downspout(F, a, top) {
  const m = bmats();
  F.box(a - 0.06, a + 0.06, 0.32, top - 0.1, 0.02, 0.12, m.pipe, false);
  F.box(a - 0.06, a + 0.06, 0.18, 0.32, 0.02, 0.32, m.pipe, false);
  for (let y = 1.2; y < top - 0.5; y += 1.6) F.box(a - 0.075, a + 0.075, y, y + 0.03, 0.0, 0.13, m.pipe, false);
}
function satellite(F, a, y, d, r) {
  const m = bmats(), g = new THREE.Group(); g.position.copy(F.p(a, y, d)); g.rotation.y = F.ry + (r() - 0.5) * 1.2; F.g.add(g);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, 0, 0.55), m.dish); dish.rotation.x = -Math.PI * 0.75; dish.position.set(0, 0.05, 0.25); g.add(dish);
  rod(V(0, -0.12, 0.28), V(0, 0.3, 0.52), 0.012, m.barB, g); const lnb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), m.black); lnb.position.set(0, 0.32, 0.54); lnb.rotation.x = -0.8; g.add(lnb);
  rod(V(0, -0.5, -0.05), V(0, 0.1, 0.12), 0.025, m.barB, g);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
}

// ------------------------------------------------------------------ store dressing
const STORES = {
  bodega: { sign: [['MOONLIGHT MARKET', 0.5, '#fff6d6', 0.42, null, '#3a1206'], ['CUBAN COFFEE · PASTRIES · LOTTO', 0.15, '#ffd34e', 0.82]], bg: ['#c8231b', '#8e120d'], awning: ['#1f6f3a', '#f2efe6', 'COFFEE · SHAKES · CUBAN SANDWICHES'], posters: ['ATM', 'EBT', 'LOTTO', 'BEER'], neon: 'OPEN', blade: ['CAFE', '#2a2a2a', '#ffd34e'] },
  lavanderia: { sign: [['SUNSHINE LAUNDRY', 0.42, '#0d3a66', 0.42], ['COIN LAUNDRY · WASH & FOLD', 0.17, '#e23b2e', 0.8]], bg: '#f4efe0', awning: ['#2b74c6', '#f2efe6', ''], posters: ['OPEN 7AM', 'WI-FI'], neon: 'OPEN' },
  botanica: { sign: [['FAITH HERB SHOP', 0.46, '#ffe9a8', 0.45, null, '#2b0c3a'], ['CANDLES · HERBS · READINGS', 0.16, '#fff', 0.82]], bg: ['#6a2c8e', '#3d1456'], awning: ['#5a2a7a', '#e8c64a', ''], posters: ['CONSULTAS'] },
  envios: { sign: [['MONEY TRANSFERS', 0.42, '#14306b', 0.42], ['WIRE SERVICE · PHONE TOP-UPS', 0.22, '#c8231b', 0.82]], bg: '#ffd84a', posters: ['RECARGAS', 'ENVIOS'], shutter: 0.55 },
  farmacia: { sign: [['CENTRAL PHARMACY', 0.42, '#fff', 0.45]], bg: ['#169b4e', '#0b6b33'], awning: null, posters: ['VACUNAS', 'RX'], neon: 'OPEN', blade: ['RX', '#0b6b33', '#fff'], cross: true },
  cafeteria: { sign: [['PALM STREET CAFE', 0.4, '#1d2a4d', 0.42], ['WALK-UP WINDOW · BREAKFAST', 0.15, '#c8231b', 0.82]], bg: '#f6e9c8', awning: ['#c8231b', '#f2efe6', 'COFFEE $1.50'], posters: ['CROQUETAS', 'COLADA'], neon: 'OPEN', blade: ['CAFE', '#c8231b', '#fff'] },
  tattoo: { sign: [['INK 305', 0.55, '#eee', 0.45, null, '#000']], bg: '#141414', posters: ['WALK-INS'], neon: 'TATTOO' },
  shuttered: { sign: [['FOR LEASE', 0.4, '#c8231b', 0.42], ['305-555-0188', 0.22, '#111', 0.8]], bg: '#f2f2ee', shutter: 1.0 },
  barber: { sign: [['FRESH CUTS', 0.48, '#fff', 0.42, null, '#0b2a5a'], ['BARBER SHOP · WALK-INS', 0.17, '#ffd34e', 0.82]], bg: ['#16365f', '#0b1f3a'], awning: ['#16365f', '#e9e4d8', ''], posters: ['$25 CUT'], neon: 'OPEN', pole: true },
  tires: { sign: [['EIGHTH STREET TIRES', 0.42, '#ffd34e', 0.42, null, '#111'], ['USED TIRES $25 · 24 HRS', 0.18, '#fff', 0.82]], bg: ['#c8231b', '#8e120d'], rollup: true },
  auto: { sign: [['AUTO BODY & PAINT', 0.4, '#111', 0.45]], bg: '#f2f0e8', rollup: true },
  mufflers: { sign: [['MUFFLERS · BRAKES', 0.4, '#fff', 0.45]], bg: ['#1d4f91', '#123566'], rollup: true },
  market: { sign: [['MINI MARKET', 0.5, '#fff', 0.45, null, '#1b3d1b']], bg: ['#2f8f3a', '#1d6326'], awning: ['#2f8f3a', '#f2efe6', ''], posters: ['EBT', 'ATM'], neon: 'OPEN' },
  plain: { sign: null, bg: null },
  grocery: { posters: ['EBT', 'BEER'] },
  grill: { sign: [['CHARCOAL GRILL', 0.46, '#f3d9a4', 0.42, null, '#1a0f0a'], ['GRILLED STEAK · FRIES · SHAKES', 0.16, '#e0a04a', 0.82]], bg: ['#2a1b14', '#140c08'], awning: ['#3b2518', '#20140d', ''], posters: ['BEER'], neon: 'OPEN' },
};
const posterWords = { ATM: ['ATM', '#1d4f91'], EBT: ['WE ACCEPT EBT', '#2f8f3a'], LOTTO: ['LOTTO', '#c8231b'], BEER: ['COLD BEER', '#d88a1a'], 'OPEN 7AM': ['OPEN 7AM-10PM', '#0d3a66'], 'WI-FI': ['FREE WI-FI', '#6a2c8e'], CONSULTAS: ['READINGS', '#6a2c8e'], RECARGAS: ['PHONE TOP-UPS', '#c8231b'], ENVIOS: ['WIRE SERVICE', '#1d4f91'], VACUNAS: ['VACCINES', '#169b4e'], RX: ['RX', '#169b4e'], CROQUETAS: ['CROQUETTES', '#c8231b'], COLADA: ['COFFEE $1', '#7a4a1d'], 'WALK-INS': ['WALK-INS', '#111'], '$25 CUT': ['CUTS $25', '#16365f'] };
function smallSign(text, col) { return signCanvas([[text, 0.42, '#fff', 0.52]], { w: 512, h: 192, bg: col, seed: text.length, wear: 0.6 }); }
function neonCanvas(text, col) { const c = canvas(512, 160), ctx = c.getContext('2d'); ctx.font = 'bold 96px "Brush Script MT", "Arial Rounded MT Bold", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.strokeStyle = col; ctx.lineWidth = 9; fitStroke(ctx, text, 256, 84, 470); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; fitStroke(ctx, text, 256, 84, 470); return c; }

function storefront(F, s, top, r, det) {
  const m = bmats(), def = STORES[s.kind] || STORES.plain, a0 = s.a0, a1 = s.a1, y0 = 0, kick = L.curb + 0.42, rec = 0.22;
  const fm = s.frame || (s.kind === 'grocery' || r() < 0.5 ? m.bronze : m.alu), trs = top - 0.55;
  const dado = s.kind === 'grocery' ? stucco(0x565648) : m.tile;
  if (def.rollup) { // garage bays with roll-up doors
    F.box(a0, a1, top - 0.05, top, -0.3, 0.0, m.black, false);
    const half = def.rollup && s.open !== false ? 0.45 + r() * 0.4 : 1;
    F.plane(a1 - a0 - 0.1, (top - L.curb) * half, m.shutter, (a0 + a1) / 2, top - (top - L.curb) * half / 2, -0.12);
    F.plane(a1 - a0 - 0.1, (top - L.curb) * (1 - half), new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 1 }), (a0 + a1) / 2, L.curb + (top - L.curb) * (1 - half) / 2, -1.5);
    F.box(a0 - 0.08, a0, L.curb, top, -0.25, 0.04, m.black); F.box(a1, a1 + 0.08, L.curb, top, -0.25, 0.04, m.black);
  } else {
    F.box(a0, a1, y0, kick, -0.32, -rec + 0.02, dado);
    F.glass(a0, a1, kick, top, -rec, windowMat(s.kind === 'grocery' ? 'grocery' : 'store'), winId++);
    const n = Math.max(2, Math.round((a1 - a0) / 1.5));
    for (let k = 0; k <= n; k++) { const a = lerp(a0 + 0.03, a1 - 0.03, k / n); F.box(a - 0.035, a + 0.035, kick, top, -rec - 0.03, -rec + 0.06, fm, false); }
    F.box(a0, a1, trs - 0.035, trs + 0.035, -rec - 0.03, -rec + 0.06, fm, false);
    F.box(a0, a1, kick - 0.02, kick + 0.05, -rec - 0.03, -rec + 0.07, fm, false);
    F.box(a0, a1, top - 0.06, top, -rec - 0.03, -rec + 0.06, fm, false);
    // door in one bay: wide stiles, push bar, threshold
    const bay = (a1 - a0) / n, k = s.doorBay ?? Math.min(n - 1, 1), da = a0 + bay * k + 0.03, db = da + bay - 0.06;
    F.box(da, da + 0.1, L.curb, trs, -rec - 0.01, -rec + 0.05, fm, false); F.box(db - 0.1, db, L.curb, trs, -rec - 0.01, -rec + 0.05, fm, false);
    F.box(da, db, L.curb, L.curb + 0.22, -rec - 0.01, -rec + 0.05, fm, false);
    F.box(da + 0.1, db - 0.1, 1.02, 1.08, -rec + 0.05, -rec + 0.1, m.alu, false);
    F.box(da - 0.1, db + 0.1, L.curb, L.curb + 0.02, -rec - 0.1, 0.1, m.alu, false);
    F.box(da, db, y0, L.curb, -0.32, -rec, dado); // door sill fills the kick gap
    // posters stuck on the glass + neon
    if (det > 0) {
      (def.posters || []).forEach((p, i) => { const pw = posterWords[p] || [p, '#c8231b']; const x = a0 + 0.4 + i * 0.75 + (i >= k ? bay : 0); if (x > a1 - 0.5) return; F.decal(smallSign(pw[0], pw[1]), 0.62, 0.24, x, kick + 0.45 + (i % 2) * 0.32, -rec + 0.012, { transparent: false }); });
      if (def.neon) { const nb = def.neon === 'TATTOO' ? m.neonB : m.neon; const nc = neonCanvas(def.neon, def.neon === 'TATTOO' ? '#3ad7ff' : '#ff3a5a'); const t = tex(nc, 1, 1, true, false); const pl = F.plane(0.9, 0.28, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), a1 - 0.7, trs - 0.35, -rec - 0.03); pl.material.color.setScalar(1.3); }
      if (def.shutter) { // roll shutter pulled part way down over the glass
        const sh = def.shutter * (trs - kick + 0.5);
        F.plane(a1 - a0 - 0.04, sh, m.shutterTagged, (a0 + a1) / 2, top - sh / 2 - 0.05, -0.04);
        F.box(a0 - 0.05, a1 + 0.05, top, top + 0.32, -0.02, 0.3, m.meter);
        F.box(a0 - 0.06, a0, kick - 0.3, top, -0.02, 0.06, m.meter); F.box(a1, a1 + 0.06, kick - 0.3, top, -0.02, 0.06, m.meter);
      }
    }
  }
  // sign band above
  if (def.sign) {
    const cv = signCanvas(def.sign, { w: 1024, h: 200, bg: def.bg, seed: 7 + (a0 * 10 | 0), icon: def.cross ? (ctx, w, h) => { ctx.fillStyle = '#fff'; ctx.fillRect(40, h * 0.3, 120, h * 0.4); ctx.fillRect(40 + 40, h * 0.1, 40, h * 0.8); } : null });
    const sw = Math.min(a1 - a0 + 0.2, 9), mid = (a0 + a1) / 2;
    if (det > 0) boxSign(F, mid - sw / 2, mid + sw / 2, top + 0.18, top + 0.18 + sw * 200 / 1024, cv, s.kind === 'shuttered' ? 0.01 : 0.02);   // box signs unlit by day: only a faint glow through the face
    else F.decal(cv, sw, sw * 200 / 1024, mid, top + 0.18 + sw * 100 / 1024, 0.01, { transparent: false });
  }
  if (def.awning && det > 0) {
    const [ca, cb, txt] = def.awning, cv = awningCanvas(ca, cb, txt, 11 + (a0 | 0));
    const mat = new THREE.MeshStandardMaterial({ map: tex(cv, 1, 1, true, true), roughness: 0.85, side: THREE.DoubleSide });
    mat.map.wrapT = THREE.ClampToEdgeWrapping;
    awning(F, a0 - 0.15, a1 + 0.15, top + 0.05, 1.25, 0.55, mat);
  }
  if (def.blade && det > 1) { const [t, bg, fg] = def.blade; bladeSign(F, a1 + 0.35, top + 1.0, 0.75, 0.75, signCanvas([[t, 0.38, fg, 0.52]], { w: 256, h: 256, bg, seed: 5 }), 0.06); }
  if (def.pole && det > 1) { // barber pole
    const st = new THREE.MeshStandardMaterial({ map: tex(barberCanvas(), 1, 1, true, true), roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.15 });
    st.emissiveMap = st.map; const c = F.cyl(0.09, 0.09, 0.7, st, a0 - 0.35, 2.1, 0.2, 16); c.userData.spinTex = st.map;
    F.cyl(0.11, 0.11, 0.06, m.alu, a0 - 0.35, 2.48, 0.2); F.cyl(0.11, 0.11, 0.06, m.alu, a0 - 0.35, 1.72, 0.2); F.rod(a0 - 0.35, 2.1, 0.2, a0 - 0.35, 2.1, 0.0, 0.02, m.alu);
  }
  // wall lamp over the door
  if (!def.rollup && det > 1) { F.box(a0 + 0.6, a0 + 0.8, top + 0.02, top + 0.12, 0, 0.18, m.black); }
}
function barberCanvas() { const c = canvas(128, 128), ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128); ctx.save(); ctx.translate(64, 64); ctx.rotate(-0.6); for (let i = -6; i < 6; i++) { ctx.fillStyle = i % 2 ? '#c8231b' : '#1d4f91'; ctx.fillRect(-200, i * 32, 400, 14); } ctx.restore(); return c; }

// ------------------------------------------------------------------ a whole building
// spec: side 'L'|'R', z0 > z1, h, color, floors, depth, stores [{kind, a0, a1}] (a from the facade's left end), seed, detail 0..2
export function building(root, b) {
  const m = bmats(), r = rng(b.seed || 1), g = new THREE.Group(); root.add(g);
  const left = b.side === 'L', xf = b.front ?? (left ? L.side[0] : L.sideR[1]);   // (front: a facade set back from the sidewalk line)
  const F = left ? new Facade(g, xf, b.z0, 0, -1) : new Facade(g, xf, b.z1, 0, 1);
  const W = b.z0 - b.z1, H = b.h, D = b.depth ?? 16, det = b.detail ?? 2, floors = b.floors || 1;
  const wall = stucco(b.color), trim = stucco(b.trim ?? 0xf3efe6), base = stucco(b.base ?? new THREE.Color(b.color).multiplyScalar(0.72).getHex());
  const top = b.storeTop ?? 3.25, gf = b.gf ?? Math.max(top + 0.85, 4.0);
  const holes = [], out = { attach: [], F, W };
  const stores = (b.stores || []).map(s => ({ ...s }));
  for (const s of stores) holes.push({ a0: s.a0, a1: s.a1, y0: -1, y1: top });
  const wins = [];
  const spacing = b.spacing ?? 2.7, ww = b.winW ?? 1.15, wh = b.winH ?? 1.45;
  for (let f = 1; f < floors; f++) {
    const y0 = gf + (f - 1) * 3.1 + 0.9, n = Math.max(1, Math.floor((W - 0.8) / spacing));
    for (let i = 0; i < n; i++) { const c = (i + 0.5) * W / n; wins.push({ a0: c - ww / 2, a1: c + ww / 2, y0, y1: y0 + wh, f }); }
  }
  if (!stores.length && det > 0) { // ground-floor windows + a door for purely residential buildings
    const n = Math.max(1, Math.floor((W - 0.8) / spacing));
    for (let i = 0; i < n; i++) { const c = (i + 0.5) * W / n; if (i === (n >> 1)) { holes.push({ a0: c - 0.5, a1: c + 0.5, y0: -1, y1: 2.35 }); out.door = c; } else wins.push({ a0: c - ww / 2, a1: c + ww / 2, y0: 1.05, y1: 1.05 + wh, f: 0 }); }
  }
  for (const w of wins) holes.push(w);
  F.wall(0, W, -0.5, H, holes, wall, -0.3, 0);
  F.wall(0.0, W, -0.5, 0.72, holes, base, 0, 0.018);
  F.box(0, 0.38, 0.72, H - 0.5, 0, 0.05, trim); F.box(W - 0.38, W, 0.72, H - 0.5, 0, 0.05, trim);
  for (let f = 1; f < floors; f++) { const y = gf + (f - 1) * 3.1; F.box(0, W, y - 0.1, y + 0.12, 0, 0.06, trim); }
  F.box(-0.06, W + 0.06, H - 0.52, H - 0.3, 0, 0.14, trim);
  F.box(-0.08, W + 0.08, H, H + 0.09, -0.34, 0.07, m.coping);
  // body, roof, parapets
  F.box(0, W, -0.5, H - 0.9, -0.3, -D, wall);
  F.box(0.2, W - 0.2, H - 0.9, H - 0.86, -0.3, -D + 0.2, m.roof, false);
  F.box(0, W, H - 0.9, H, -D + 0.2, -D, wall); F.box(0, 0.2, H - 0.9, H, -0.3, -D, wall); F.box(W - 0.2, W, H - 0.9, H, -0.3, -D, wall);
  if (out.door !== undefined) { const c = out.door; F.box(c - 0.5, c + 0.5, -0.5, 2.3, -0.3, -0.12, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(r(), 0.35, 0.3), roughness: 0.5 })); F.box(c - 0.62, c + 0.62, 2.3, 2.45, 0, 0.1, trim); F.box(c - 0.6, c + 0.6, -0.5, L.curb + 0.16, 0, 0.35, m.sill); }
  // windows
  const barsAll = r() < 0.5 ? 'white' : 'black';
  for (const w of wins) windowUnit(F, w.a0, w.a1, w.y0, w.y1, { slider: b.slider ?? r() < 0.4, bars: det > 0 && (w.f === 0 || (w.f === 1 && r() < 0.4)) ? barsAll : null, ac: det > 0 && r() < 0.3, acSide: r(), lintel: det > 1 && b.lintels ? trim : null }, r);
  for (const s of stores) storefront(F, s, top, r, det);
  if (b.burgundyAwning) {
    const cover = tex(awningCanvas('#4e3031', '#583b3b', '', 17), 1, 1, true, true);
    const mat = new THREE.MeshStandardMaterial({ map: cover, color: 0x947d74, side: THREE.DoubleSide, roughness: 0.94 });
    awning(F, 0.38, 4.02, 4.25, 1.13, 0.59, mat);
    awning(F, 4.04, 9.48, 4.13, 0.62, 0.47, mat);
    awning(F, 9.50, W - 0.12, 5.42, 1.75, 0.83, mat);
  }
  if (b.clayCanopy) {
    const tile = new THREE.MeshStandardMaterial({ color: 0x955b42, roughness: 0.93, side: THREE.DoubleSide });
    awning(F, 0.22, W - 0.22, H - 0.02, 1.62, 0.73, tile);
    for (let a = 0.26; a < W - 0.2; a += 0.26)
      F.rod(a, H + 0.012, 0, a, H - 0.69, 1.64, 0.049, tile, 6);
  }
  if (b.arcade) {
    arcade(F, W, H);
    const ochre = stucco(0x755727), plum = stucco(0x372936);
    F.box(0.04, W * 0.61, top - 0.05, 4.36, 0.025, 0.135, ochre);
    F.box(W * 0.61, W - 0.04, top - 0.05, 4.36, 0.025, 0.135, plum);
    const letter = signCanvas([['Market', 0.47, '#d3b16d', 0.53, 'italic bold']], { bg: '#755727', family: 'Georgia,serif', w: 256, h: 128, seed: 19, wear: 2.1 });
    F.decal(letter, 1.9, 0.74, 5.4, 3.32, 0.139, { transparent: false });
  }
  if (det > 0) {
    // service entrance: meters + conduit to a weatherhead, downspouts, tags, posters
    const ma = b.meterA ?? (stores.length ? Math.min(W - 0.7, (stores[stores.length - 1].a1 + W) / 2) : 0.8);
    out.attach.push(meterBank(F, ma, Math.min(H - 0.4, 5.4)));
    downspout(F, 0.22, H); if (W > 12) downspout(F, W - 0.22, H);
    const solid = [], sorted = [...stores].sort((p, q) => p.a0 - q.a0); let c = 0.4;
    for (const s of sorted) { if (s.a0 - c > 0.9) solid.push([c, s.a0]); c = s.a1; } if (W - 0.4 - c > 0.9) solid.push([c, W - 0.4]);
    for (const [s0, s1] of solid) {
      if (r() < 0.8) { const t = TX.tag(b.seed * 31 + s0 * 7 | 0), w = Math.min(s1 - s0 - 0.2, 1.4 + r()); F.decal(t, w, w * 0.37, (s0 + s1) / 2 + (r() - 0.5) * 0.3, 0.7 + r() * 0.9, 0.022); }
      if (r() < 0.5 && det > 1) for (let k = 0; k < 2 + r() * 3; k++) F.decal(posterCanvas(b.seed * 13 + k), 0.45, 0.63, s0 + 0.35 + k * 0.33 + r() * 0.05, 1.5 + (r() - 0.5) * 0.2, 0.021 + k * 0.001, { transparent: true });
    }
    // roof clutter that shows over the parapet: hvac, vents, dishes, antennas
    const nH = 1 + (r() * 2 | 0);
    for (let i = 0; i < nH; i++) { const a = 1.5 + r() * (W - 3), dd = 2 + r() * (D - 5); F.box(a - 0.65, a + 0.65, H - 0.86, H + 0.28, -dd - 0.5, -dd + 0.5, m.hvac); F.box(a - 0.45, a + 0.45, H + 0.28, H + 0.31, -dd - 0.35, -dd + 0.35, m.black, false); }
    for (let i = 0; i < 2; i++) F.cyl(0.05, 0.05, 1.3, m.pvc, 1 + r() * (W - 2), H - 0.3, -1 - r() * 3, 8);
    if (r() < 0.7) satellite(F, 0.8 + r() * (W - 1.6), H + 0.25, -0.25, r);
    if (r() < 0.4) { const a = 1 + r() * (W - 2); F.rod(a, H - 0.8, -2, a, H + 3.2, -2, 0.02, m.barB); for (let k = 0; k < 4; k++) F.rod(a - 0.4, H + 1.2 + k * 0.5, -2, a + 0.4, H + 1.2 + k * 0.5, -2, 0.008, m.barB, 4); }
  }
  // side murals / side wall dressing
  if (b.sideMural) {
    const z = left ? b.z0 : b.z1, cv = b.sideMural, w = b.sideMuralW ?? D - 1.2, h = H - 0.3;
    // The lot wall has a shallow pitched parapet. Carry the masonry and metal coping across its full
    // thickness so the silhouette and the unpainted roof side both hold up from an oblique view.
    const paintRight = xf - .045, paintLeft = paintRight - w, slope = .088;
    const crown = x => H + .017 + (paintRight - x) * slope;
    if (left) {
      const masonryLeft = xf - D, bottom = H - .22;
      const shapeParapet = (mesh, lowerEdge) => {
        const geo = mesh.geometry, pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          pos.setY(i, lowerEdge === null ? crown(pos.getX(i)) + y - H :
            (y > lowerEdge + .01 ? crown(pos.getX(i)) : y));
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals(); geo.computeBoundingSphere();
      };
      shapeParapet(tbox(masonryLeft, xf, bottom, H, z-.22, z+.002, wall, g), bottom);
      shapeParapet(tbox(masonryLeft-.025, xf+.025, H, H+.045, z-.245, z+.027, m.coping, g), null);
      registerMuralWall(cv, { left: paintLeft, right: paintRight, bottom: .19, top: crown(paintRight),
        topLeft: crown(paintLeft), z: z+.012, camera: CAM, target: PAINT_TARGET, fov: PAINT_FOV });
    }
    const pm = decalPlane(cv, w, h, g, left ? xf - 0.045 - w / 2 : xf + 0.045 + w / 2, 0.19 + h / 2, z + (left ? 0.012 : -0.012), left ? 0 : Math.PI, { transparent: false, roughness: 0.9 });
    if (left) {
      const geo = new THREE.PlaneGeometry(w, h, 32, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (geo.attributes.uv.getY(i) > .5) pos.setY(i, crown(pm.position.x + pos.getX(i)) - pm.position.y);
      }
      pos.needsUpdate = true;
      geo.computeBoundingSphere();
      pm.geometry.dispose();
      pm.geometry = geo;
    }
    const nm = cityMats().concrete.normalMap.clone(); nm.repeat.set(nm.repeat.x * w, nm.repeat.y * h); nm.needsUpdate = true; // keep the concrete at its real scale
    pm.material.normalMap = nm; pm.material.normalScale = new THREE.Vector2(0.25, 0.25);
    pm.material.color.setRGB(0.84, 0.82, 0.8);   // weathered paint: the wall faces the sun, so keep it from glaring
  }
  g.traverse(o => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  return out;
}

// ------------------------------------------------------------------ the big side-wall mural (original artwork)
export function wallMural(seed = 9) {
  const W = 2048, H = 1024, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(seed);
  BACKGROUNDS.sunset(ctx, W, H, r);
  // sea + palms + flamingo-pink sun rays
  ctx.fillStyle = '#1b6f7a'; ctx.fillRect(0, H * 0.66, W, H * 0.34);
  for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(r() * W, H * (0.7 + r() * 0.25), 80 + r() * 200, 6); }
  const palm = (x, h, lean) => {
    ctx.strokeStyle = '#1a0f2e'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + lean * 0.4, H - h * 0.5, x + lean, H - h); ctx.stroke();
    ctx.fillStyle = '#1a0f2e';
    for (let k = 0; k < 9; k++) { const a = -Math.PI + k * Math.PI / 8 + (r() - 0.5) * 0.2, L2 = 170 + r() * 80; ctx.save(); ctx.translate(x + lean, H - h); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L2 * 0.5, -40, L2, 30); ctx.quadraticCurveTo(L2 * 0.5, 10, 0, 8); ctx.fill(); ctx.restore(); }
  };
  palm(260, 760, 60); palm(420, 600, -40); palm(1820, 700, -70);
  // big bubble word
  ctx.save(); ctx.translate(W * 0.55, H * 0.46); ctx.rotate(-0.05);
  ctx.font = `900 ${H * 0.36}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(20,8,40,.6)'; ctx.fillText('FLAVOR', 22, 26);
  ctx.lineWidth = 46; ctx.strokeStyle = '#1a0f2e'; ctx.strokeText('FLAVOR', 0, 0);
  const g = ctx.createLinearGradient(0, -H * 0.16, 0, H * 0.16); g.addColorStop(0, '#7ff7e1'); g.addColorStop(0.5, '#25c7b5'); g.addColorStop(1, '#0d7f8c'); ctx.fillStyle = g; ctx.fillText('FLAVOR', 0, 0);
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.strokeText('FLAVOR', -8, -10);
  ctx.restore();
  ctx.font = `italic 900 ${H * 0.09}px "Brush Script MT", "Arial Black", cursive`; ctx.fillStyle = '#ffe066'; ctx.textAlign = 'center'; ctx.fillText('from Eighth Street', W * 0.57, H * 0.75);
  grime(ctx, W, H, seed + 3, 0.06, 3);
  return c;
}

// ------------------------------------------------------------------ simple background buildings + towers + billboard
function facadeTex(seed, style) {
  const W = 512, H = 512, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(seed);
  const cols = 4, rows = 4, cw = W / cols, rh = H / rows;
  if (style === 'office') {
    ctx.fillStyle = '#3c4954'; ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const l = 22 + r() * 14; ctx.fillStyle = `hsl(205,${18 + r() * 12}%,${l}%)`; ctx.fillRect(x * cw + 3, y * rh + 3, cw - 6, rh * 0.78); if (r() < 0.25) { ctx.fillStyle = 'rgba(230,225,210,.55)'; ctx.fillRect(x * cw + 3, y * rh + 3, cw - 6, rh * 0.78 * r()); } }
    ctx.fillStyle = '#a9b3b9'; for (let y = 0; y < rows; y++) ctx.fillRect(0, y * rh + rh * 0.8, W, rh * 0.2);
  } else {
    const hue = r() * 50 + 15; ctx.fillStyle = `hsl(${hue},${20 + r() * 30}%,${70 + r() * 15}%)`; ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const wx = x * cw + cw * 0.28, wy = y * rh + rh * 0.25, w = cw * 0.44, h = rh * 0.48;
      ctx.fillStyle = '#e8e4da'; ctx.fillRect(wx - 5, wy - 5, w + 10, h + 12);
      ctx.fillStyle = `hsl(200,15%,${12 + r() * 14}%)`; ctx.fillRect(wx, wy, w, h);
      if (r() < 0.4) { ctx.fillStyle = 'rgba(235,230,215,.85)'; ctx.fillRect(wx, wy, w, h * r()); }
      if (r() < 0.3) { ctx.fillStyle = '#cfcac0'; ctx.fillRect(wx + w * 0.3, wy + h * 0.65, w * 0.4, h * 0.35); }
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(wx - 6, wy + h + 6, w + 12, 4);
    }
  }
  weather(ctx, W, H, seed, 1.5);
  return c;
}
const fTexCache = new Map();
function farMat(seed, style) {
  const k = style + (seed % 6);
  if (!fTexCache.has(k)) {
    const t = tex(facadeTex(seed % 6 + (style === 'office' ? 50 : 0), style), 1 / 12, 1 / 12.4, true, true);
    fTexCache.set(k, new THREE.MeshStandardMaterial({ map: t, roughness: style === 'office' ? 0.3 : 0.85, metalness: style === 'office' ? 0.3 : 0 }));
  }
  return fTexCache.get(k);
}
export function farBuilding(root, x0, x1, z0, z1, h, seed, style = 'res') {
  const mat = farMat(seed, style), g = root;
  tbox(x0, x1, 0, h, z0, z1, mat, g);
  tbox(x0 - 0.05, x1 + 0.05, h, h + 0.12, z0 - 0.05, z1 + 0.05, bmats().coping, g, false);
  const r = rng(seed); if (r() < 0.6) tbox((x0 + x1) / 2 - 0.6, (x0 + x1) / 2 + 0.6, h, h + 1.1, (z0 + z1) / 2 - 0.5, (z0 + z1) / 2 + 0.5, bmats().hvac, g);
}
// downtown: curtain-wall towers, reflective (sky env), with setbacks
export function towers(root) {
  const r = rng(808), g = new THREE.Group(); root.add(g);
  const mk = (seed, tint) => {
    const c = canvas(512, 512), ctx = c.getContext('2d'), rr = rng(seed);
    ctx.fillStyle = tint; ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { ctx.fillStyle = `rgba(${rr() < 0.5 ? '255,255,255' : '0,10,20'},${rr() * 0.1})`; ctx.fillRect(x * 64, y * 64, 64, 64); }
    ctx.fillStyle = 'rgba(210,220,225,.75)'; for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 3, 512); for (let y = 0; y < 512; y += 64) ctx.fillRect(0, y, 512, 6);
    const rc = canvas(128, 128), rx = rc.getContext('2d'); rx.fillStyle = '#1c1c1c'; rx.fillRect(0, 0, 128, 128); rx.fillStyle = '#909090'; for (let x = 0; x < 128; x += 16) rx.fillRect(x, 0, 2, 128); for (let y = 0; y < 128; y += 16) rx.fillRect(0, y, 128, 2);
    const m = new THREE.MeshPhysicalMaterial({ map: tex(c, 1 / 12, 1 / 14.4, true), roughnessMap: tex(rc, 1 / 12, 1 / 14.4, false), roughness: 1, metalness: 0.65, envMapIntensity: 1.3, clearcoat: 0.3 });
    vehicleMats.add(m); return m;
  };
  const mats = [mk(1, '#5f7f99'), mk(2, '#7d8f8f'), mk(3, '#41556b'), mk(4, '#8fa3ad')];
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.8 });
  // The white apartment slab seen through the gap between the piers. Thick
  // vertical fins and inset balcony floors give the elevations actual depth.
  const towerSlab = new THREE.MeshStandardMaterial({ color: 0x647b93, roughness: 0.89 });
  const towerBay = farMat(51, 'office').clone(); towerBay.color.set(0x395975); towerBay.metalness = 0.06; towerBay.roughness = 0.81;
  const x0 = -46.4, x1 = -28.2, z0 = -174.6, z1 = -160.8, height = 53.5, podium = 9;
  tbox(x0 - 2, x1 + 1.4, 0, podium, z0 - 0.6, z1 + 0.8, farMat(44, 'res'), g);
  tbox(x0, x1, podium, height, z0, z1, towerBay, g);
  for (let x = x0 + 0.38; x < x1; x += 4.43) {
    tbox(x - 0.32, x + 0.32, podium, height + 0.5, z1, z1 + 0.82, towerSlab, g);
    tbox(x + 1.15, x + 1.55, podium, height + 0.5, z1, z1 + 0.66, towerSlab, g);
  }
  for (let z = z0; z < z1; z += 2.82) tbox(x1, x1 + 0.48, podium, height, z - 0.21, z + 0.21, towerSlab, g);
  for (let y = podium; y <= height; y += 2.67) {
    tbox(x0, x1, y, y + 0.16, z1, z1 + 0.54, towerSlab, g);
    tbox(x1, x1 + 0.44, y, y + 0.16, z0, z1, towerSlab, g);
  }
  tbox(x0 - 0.4, x1 + 0.9, height - 0.34, height + 1.05, z0 - 0.5, z1 + 1.13, towerSlab, g);
  // A second office elevation seen between the billboard frame and the arcade.
  const curtainGlass = mats[0].clone();
  curtainGlass.color.set(0x7295a9); curtainGlass.envMapIntensity = 0.45;
  const mullion = new THREE.MeshStandardMaterial({ color: 0x667a80, roughness: 0.8 });
  tbox(-98.3, -74.6, 0, 49.8, -198.6, -185, curtainGlass, g);
  for (let x = -98.3; x < -74; x += 2.29) tbox(x - 0.09, x + 0.09, 0, 49.9, -185.02, -184.76, mullion, g);
  for (let y = 4; y < 50; y += 3.17) tbox(-98.3, -74.6, y, y + 0.18, -185.02, -184.76, mullion, g);
  const T = [[-60, -430, 34, 30, 190, 0, true], [25, -470, 30, 30, 150, 1], [-12, -520, 26, 24, 230, 2, true], [70, -400, 28, 26, 120, 3], [-120, -480, 30, 30, 140, 1], [110, -520, 34, 30, 175, 0], [-30, -600, 40, 34, 120, 3], [160, -450, 30, 28, 95, 2], [-180, -410, 30, 30, 110, 3], [40, -620, 30, 30, 205, 2]];
  for (const [x, z, w, d, h, mi, crown] of T) {
    const m = mats[mi];
    tbox(x - w / 2, x + w / 2, 0, h * 0.72, z - d / 2, z + d / 2, m, g);
    tbox(x - w / 2 + 3, x + w / 2 - 3, h * 0.72, h, z - d / 2 + 3, z + d / 2 - 3, m, g);
    for (let y = 12; y < h; y += 36) tbox(x - w / 2 - 0.2, x + w / 2 + 0.2, y, y + 1.2, z - d / 2 - 0.2, z + d / 2 + 0.2, stone, g, false);
    if (crown) { tbox(x - w / 2 + 6, x + w / 2 - 6, h, h + 14, z - d / 2 + 6, z + d / 2 - 6, stone, g); const sp = cyl(0.3, 0.9, 30, stone, g, x, h + 29, z, 8); }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
export function billboard(root, x, z, ry, y0 = 18.4, s = 1) {   // y0: underside of the board in the board's own (unscaled) units
  const m = bmats(), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); root.add(g);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b8f92, metalness: 0.8, roughness: 0.45 });
  cyl(0.45, 0.55, y0 + 0.1, steel, g, 0, (y0 + 0.1) / 2, 0, 20);
  const W = 12.0, Hh = 5.78;
  tbox(-W / 2 - 0.2, W / 2 + 0.2, y0 - 0.25, y0 + Hh + 0.25, -0.9, -0.3, steel, g);
  for (let x2 = -W / 2; x2 <= W / 2; x2 += 2.4) rod([x2, y0 - 0.2, -0.6], [0, y0 - 2.2, -0.2], 0.06, steel, g);
  // catwalk + light arms
  tbox(-W / 2, W / 2, y0 - 0.55, y0 - 0.5, -0.2, 0.75, new THREE.MeshStandardMaterial({ map: tex(TX.metalGrate(), 20, 1, true), metalness: 0.6, roughness: 0.5 }), g, true);
  for (let x2 = -W / 2; x2 <= W / 2; x2 += 0.8) rod([x2, y0 - 0.5, 0.75], [x2, y0 + 0.5, 0.75], 0.015, steel, g, 4);
  rod([-W / 2, y0 + 0.5, 0.75], [W / 2, y0 + 0.5, 0.75], 0.02, steel, g, 4);
  for (let x2 = -W / 2 + 1.6; x2 < W / 2; x2 += 3.6) { rod([x2, y0 - 0.5, 0.6], [x2, y0 - 0.2, 1.5], 0.03, steel, g); rbox(0.5, 0.15, 0.3, 0.04, steel, g, x2, y0 - 0.2, 1.55).rotation.x = -0.6; }
  // Weathered print follows the physical board as the camera passes its catwalk.
  const print = new THREE.TextureLoader().load(new URL('../assets/print/palmera-soda.webp', import.meta.url).href);
  print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshStandardMaterial({ map: print, color: 0xe9f3fc, roughness: 0.91 }));
  face.position.set(0, y0 + Hh / 2, -0.28); face.castShadow = face.receiveShadow = true; g.add(face);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ------------------------------------------------------------------ the whole street's buildings
export function buildBlocks(root) {
  const out = { attach: [] }, push = o => out.attach.push(...o.attach);
  const mural = swirlMural(21);   // the side wall facing the hero camera across the lot
  const LEFT = [
    { z0: 34, z1: 9.5, h: 7.4, color: 0xdac8a0, floors: 2, seed: 11, stores: [{ kind: 'barber', a0: 14, a1: 22 }], depth: 16 },
    { z0: 9.5, z1: -1.6, h: 6.2, color: 0xf2d77c, floors: 1, seed: 12, stores: [{ kind: 'bodega', a0: 1.2, a1: 10.5 }], depth: 18, storeTop: 3.3 },
    // the grill sits back behind its own paved lot (the UTV parks in front of it; hero view: dark storefront left of the crew)
    { z0: -1.6, z1: -13.05, front: -16, h: 6.24, color: 0x24291f, trim: 0x3c4137, floors: 1, seed: 19, stores: [{ kind: 'grocery', a0: 0.6, a1: 4.5 }, { kind: 'grocery', a0: 5.4, a1: 11.1 }], depth: 14, storeTop: 3.42, burgundyAwning: true },
    { z0: -20.88, z1: -33.7, front: -15.31, h: 8.07, color: 0xba9078, trim: 0xad8870, floors: 1, arcade: true, seed: 13, stores: [{ kind: 'plain', a0: 0.35, a1: 7.55 }, { kind: 'plain', a0: 7.98, a1: 12.65 }], depth: 17, storeTop: 2.67, sideMural: mural, sideMuralW: 12.4 },
    { z0: -33.7, z1: -45, h: 5.12, color: 0xb39b81, trim: 0x8d8071, floors: 1, seed: 14, stores: [{ kind: 'grocery', a0: 0.6, a1: 5.6 }, { kind: 'plain', a0: 6.3, a1: 11.4 }], depth: 15 },
    { z0: -45, z1: -63, h: 4.55, color: 0x877664, trim: 0xa69882, floors: 1, seed: 15, stores: [{ kind: 'grocery', a0: 1, a1: 11 }], depth: 18, lintels: true },
    { z0: -63, z1: -75, h: 4.72, color: 0x675548, trim: 0x51483d, clayCanopy: true, floors: 1, seed: 16, stores: [{ kind: 'plain', a0: 1, a1: 10.8 }], depth: 15 },
    { z0: -75, z1: -96, h: 5.2, color: 0x907960, floors: 1, seed: 17, stores: [{ kind: 'tattoo', a0: 1, a1: 7 }, { kind: 'shuttered', a0: 8, a1: 15 }], depth: 16 },
    { z0: -96, z1: -112, h: 6.4, color: 0xa69987, floors: 1, seed: 18, stores: [{ kind: 'market', a0: 1, a1: 9 }], depth: 16, detail: 1 },
  ];
  for (const b of LEFT) push(building(root, { side: 'L', ...b }));
  const RIGHT = [
    { z0: 36, z1: 6, h: 7.0, color: 0xe9e4d6, floors: 1, seed: 21, stores: [{ kind: 'tires', a0: 2, a1: 8 }, { kind: 'tires', a0: 9, a1: 15 }], depth: 20, detail: 1 },
    { z0: 6, z1: -22, h: 7.6, color: 0xb9d3c4, floors: 1, seed: 22, stores: [{ kind: 'auto', a0: 2, a1: 8 }, { kind: 'auto', a0: 9, a1: 15 }, { kind: 'mufflers', a0: 17, a1: 24 }], depth: 20, detail: 1 },
    { z0: -22, z1: -40, h: 6.0, color: 0xf3c9a5, floors: 1, seed: 23, stores: [{ kind: 'market', a0: 2, a1: 10 }], depth: 16, detail: 1 },
    { z0: -40, z1: -60, h: 9.0, color: 0xd6dde6, floors: 2, seed: 24, stores: [{ kind: 'plain', a0: 2, a1: 8 }], depth: 16, detail: 1 },
  ];
  for (const b of RIGHT) push(building(root, { side: 'R', ...b }));
  // further rows, both sides: simpler buildings down to the haze
  const r = rng(99), pal = [0xf2e3c6, 0xcfe6df, 0xf4c7b8, 0xe7e2f0, 0xf6e7a6, 0xd5e3f2, 0xeed8c4, 0xbfd8c8];
  for (let z = -112, i = 0; z > -500; i++) { const w = 10 + r() * 14, h = 6 + r() * (z < -200 ? 22 : 9); if (z > -170) push(building(root, { side: 'L', z0: z, z1: z - w, h, color: pal[i % pal.length], floors: Math.max(1, Math.floor((h - 1) / 3.1)), seed: 100 + i, stores: r() < 0.6 ? [{ kind: ['market', 'plain', 'shuttered', 'cafeteria'][i % 4], a0: 1, a1: Math.min(w - 1, 9) }] : [], depth: 14, detail: 0 })); else farBuilding(root, L.side[0] - 14, L.side[0], z - w, z, h, 200 + i, h > 16 && r() < 0.5 ? 'office' : 'res'); z -= w + (r() < 0.15 ? 6 : 0); }
  for (let z = -60, i = 0; z > -500; i++) { const w = 10 + r() * 16, h = 5 + r() * (z < -200 ? 24 : 8); farBuilding(root, L.sideR[1], L.sideR[1] + 14, z - w, z, h, 300 + i, h > 16 && r() < 0.5 ? 'office' : 'res'); z -= w; }
  // second row behind the street (rooflines and higher blocks above the front buildings)
  // (left side: kept below the front roofs where the hero view looks over the lot, so the sky shows above the murals)
  for (let z = 30, i = 0; z > -480; i++) { const w = 16 + r() * 20; let h = 9 + r() * (z < -150 ? 30 : 12); if (z - w < 12 && z > -95) h = Math.min(h, 7.5); const back = -46 - r() * 10, front = z - w < -160 && z > -176 ? -49 : -31; farBuilding(root, Math.min(back, front - 9), front, z - w, z, h, 400 + i, h > 18 ? 'office' : 'res'); z -= w + 4; }
  for (let z = 30, i = 0; z > -480; i++) { const w = 16 + r() * 20, h = 10 + r() * (z < -150 ? 30 : 14); farBuilding(root, 42, 52 + r() * 10, z - w, z, h, 500 + i, h > 18 ? 'office' : 'res'); z -= w + 4; }
  for (let i = 0; i < 9; i++) {
    const near = 36 + i * 24, far = near + 20 + i % 4;
    farBuilding(root, -29, L.side[0], near, far, 7 + i % 3 * 2, 300 + i);
    farBuilding(root, L.sideR[1], 44, near + 2, far + 2, 6 + i % 4 * 2.5, 202 + i);
  }
  towers(root);
  out.billboard = billboard(root, -22.1, -43.7, 0.64, 15.29, 1);   // on a tall mast above the botanica's roof, top-centre in the hero view
  return out;
}
