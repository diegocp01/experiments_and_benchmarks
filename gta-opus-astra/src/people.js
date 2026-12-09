// Characters use skinned, 19-bone meshes with FK and two-bone IK. Workers build the full-detail sculpts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BONES, PARENT, dogMarks } from './body.js';
import { canvas, tex, fbm, normalFromHeight, paintPixels, rng, clamp } from './util.js';

// ------------------------------------------------------------------ worker pool
let workers = null, broken = false, nextId = 0, rr = 0;
const jobs = new Map();
async function runLocal(kind, spec) {
  const m = await import('./body.js');
  return kind === 'dog' ? m.buildDog(spec) : m.buildPerson(spec);
}
function pool() {
  if (workers || broken) return workers;
  workers = [];
  const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1));
  try {
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => { const j = jobs.get(e.data.id); if (!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data.out); };
      w.onerror = e => { // module workers unsupported / failed to load: finish on the main thread
        e.preventDefault?.(); broken = true;
        for (const [id, j] of jobs) if (j.w === w) { jobs.delete(id); runLocal(j.kind, j.spec).then(j.res, j.rej); }
      };
      workers.push(w);
    }
  } catch (err) { broken = true; workers = null; }
  return workers;
}
export function sculpt(kind, spec) {
  const ws = pool();
  if (broken || !ws) return runLocal(kind, spec);
  return new Promise((res, rej) => {
    const id = nextId++, w = ws[rr++ % ws.length];
    jobs.set(id, { res, rej, w, kind, spec });
    w.postMessage({ id, kind, spec });
  });
}
export function disposeWorkers() { if (workers) workers.forEach(w => w.terminate()); workers = null; }

const ORDER = ['skin', 'eye', 'top', 'topTrim', 'bottom', 'belt', 'sock', 'shoe', 'shoeTrim', 'lace', 'sole', 'buckle', 'glove', 'hair', 'twist', 'twistDark', 'beard', 'hat', 'helmet', 'strap', 'goggle', 'visor', 'shades', 'gold', 'fur', 'dark', 'tan', 'nose', 'dogLip', 'pupil', 'collar', 'tag'];
export function assemble(regions) {
  const names = Object.keys(regions).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const geos = names.map(n => {
    const r = regions[n], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2));
    if (r.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(r.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(r.sw, 4)); }
    g.setIndex(new THREE.BufferAttribute(r.idx, 1));
    return g;
  });
  const geo = mergeGeometries(geos, true);
  geo.computeBoundingSphere();
  return { geo, names };
}

// ------------------------------------------------------------------ shared textures
const T = {};
function clothNormal() {
  if (T.cloth) return T.cloth;
  // soft drape folds + a faint knit grain (kept low so cotton reads smooth, not furry)
  const S = 512, folds = fbm(S, 3, 3, 301, 0.5, S, 6), knit = fbm(S, 96, 1, 302), h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = folds[i] * 0.94 + knit[i] * 0.06;
  const t = tex(normalFromHeight(h, S, S, 4.5), 2, 2, false); return (T.cloth = t);
}
function denim() {
  if (T.denim) return T.denim;
  const S = 256, n = fbm(S, 32, 3, 311), r = rng(312);
  const c = paintPixels(S, S, (i, o) => {
    const x = i % S, y = (i / S) | 0, tw = ((x + y) % 6) < 3 ? 1 : 0.9, slub = 0.9 + n[i] * 0.2;
    const v = tw * slub * (0.94 + r() * 0.06); o[0] = v; o[1] = v; o[2] = v;
  });
  const t = tex(c, 14, 20, true); return (T.denim = t);
}
function hairNormal(curly = false) {
  const k = curly ? 'hairC' : 'hair';
  if (T[k]) return T[k];
  const S = 256, n = curly ? fbm(S, 40, 3, 322, 0.6) : fbm(S, 72, 3, 321, 0.55, S, 3);
  const t = tex(normalFromHeight(n, S, S, curly ? 3 : 4), curly ? 10 : 6, 10, false);
  return (T[k] = t);
}
function twistMaterial(root, tip) {
  const size = 192, pitch = Math.PI * 2;
  const grain = fbm(size, 45, 2, 327, .5, size, 5), relief = new Float32Array(size * size);
  const base = new THREE.Color(root).convertLinearToSRGB().toArray();
  const ends = new THREE.Color(tip).convertLinearToSRGB().toArray();
  const image = paintPixels(size, size, (i, out) => {
    const u = (i % size) / size, t = 1 - Math.floor(i / size) / (size - 1);
    const strand = pitch * (u - 1.65 * t + .025 * Math.sin(11 * t));
    const ridge = .5 + .5 * Math.cos(2 * strand);
    const fine = .5 + .5 * Math.sin(19 * strand + .85 * Math.sin(3 * strand));
    const dye = smooth(.12, .68, t + .10 * Math.sin(strand) + .14 * (grain[i] - .5));
    const light = .80 + .15 * ridge + .08 * fine + .085 * grain[i];
    relief[i] = .45 * ridge + .29 * fine + .26 * grain[i];
    for (let j = 0; j < 3; j++) out[j] = light * (base[j] + (ends[j] - base[j]) * dye);
  });
  const map = tex(image), normalMap = tex(normalFromHeight(relief, size, size, 1.7), 1, 1, false);
  normalMap.wrapT = map.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(.48, .48),
    roughness: .71, sheen: .23, sheenColor: new THREE.Color(0xb8a58d), sheenRoughness: .58, anisotropy: .57, anisotropyRotation: Math.PI / 2 });
}
function jersey() {
  if (T.jersey) return T.jersey;
  const size = 192, n = fbm(size, 42, 2, 346, .5, size, 67);
  const c = paintPixels(size, size, (i, o) => {
    const course = Math.floor(i / size), wale = i % size;
    const loop = Math.cos(wale * Math.PI + .42 * Math.sin(course * Math.PI / 2));
    o[0] = o[1] = o[2] = .949 + .052 * n[i] + .009 * loop;
  });
  return T.jersey = tex(c, 9, 14);
}
function coatNormal() {
  if (T.coat) return T.coat;
  const S = 192, fibres = fbm(S, 43, 3, 341, .56, S, 8);
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (x + Math.round(y + 3 * Math.sin(y * Math.PI * 2 / S))) % S;
    height[y * S + x] = fibres[y * S + k];
  }
  return T.coat = tex(normalFromHeight(height, S, S, 2.4), 8, 13, false);
}
function skinDetail() {
  if (T.skin) return T.skin;
  const S = 256, n = fbm(S, 64, 2, 331, 0.6), t = tex(normalFromHeight(n, S, S, 1.0), 18, 30, false);
  return (T.skin = t);
}

// Face paint, in the same cylindrical space the sculpt's uvs use (u = angle around the body axis, 0.5 = front;
// v = bind-pose height): skin tone zones, brows, lash lines, lips, stubble, plus a roughness map (oily T-zone, moist
// lips). Rows outside the head band clamp to plain skin. The eyes have a band of their own, so the iris gets the pixels.
const FACE_V0 = 1.5, FACE_V1 = 1.8, EYE_V0 = 1.6, EYE_V1 = 1.7;
function faceTextures(spec, seed) {
  const s = spec.H / 1.75, f = spec.sex === 'f', hi = (spec.res || 1) <= 1, r = rng(seed * 13 + 5);
  const W = hi ? 2048 : 1024, H = hi ? 512 : 256, v0 = FACE_V0 * s, v1 = FACE_V1 * s;
  const U = th => (th / (Math.PI * 2) + 0.5) * W, Y = y => (1 - (y * s - v0) / (v1 - v0)) * H;
  const zf = x => 0.093 - 10 * x * x;                         // rough depth of the face front at half-width x
  const P = (x, y, z = zf(x)) => [U(Math.atan2(x, z)), Y(y)];
  const pxX = W / (2 * Math.PI * 0.09), pxY = H / (FACE_V1 - FACE_V0);   // canvas px per metre across the face front / up it
  const skin = new THREE.Color(spec.skin), lum = skin.r * 0.3 + skin.g * 0.59 + skin.b * 0.11, dark = lum < 0.2;
  { const hsl = skin.getHSL({}); skin.setHSL(hsl.h, hsl.s * 0.86, hsl.l); }   // the warm sun and the grade push skin toward orange: start a little less saturated
  const css = c => '#' + c.getHexString(); // THREE.Color is linear: convert back to sRGB for the canvas
  const c = canvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = css(skin); ctx.fillRect(0, 0, W, H);
  // feathered ellipse at face point (x, y), radii in metres, on both sides of the face
  const blob = (x, y, rx, ry, col, a, z) => {
    for (const sg of x === 0 ? [1] : [1, -1]) {
      const [cx, cy] = P(sg * x, y, z ?? zf(x)), RX = rx * pxX * 0.09 / Math.hypot(x, z ?? zf(x)), RY = ry * pxY;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(RX, RY);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.5, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
    }
  };
  // mottling: many small, faint patches of warmer and paler skin, and darker spots on dark skin
  for (let i = 0; i < (hi ? 5200 : 1800); i++) {
    const k = r(), col = k < 0.45 ? '150,50,40' : k < 0.8 ? '255,236,222' : '60,30,20';
    ctx.fillStyle = `rgba(${col},${r() * (k < 0.8 ? 0.035 : dark ? 0.06 : 0.03)})`; ctx.beginPath(); ctx.arc(r() * W, r() * H, (1 + r() * 4.5) * W / 2048, 0, 7); ctx.fill();
  }
  // where blood shows through: cheeks, nose, chin, the ears; cooler and darker under the eyes and on the lids
  const red = dark ? '105,30,25' : lum < 0.45 ? '150,45,35' : '205,75,65', ra = dark ? 0.1 : 0.15;
  blob(0.044, 1.614, 0.022, 0.017, red, ra);
  blob(0, 1.62, 0.011, 0.012, red, ra * 0.8);
  blob(0, 1.556, 0.015, 0.01, red, ra * 0.45);
  blob(0.075, 1.632, 0.012, 0.03, red, ra * 0.9, -0.01);
  blob(0.031, 1.6385, 0.015, 0.0045, dark ? '20,10,14' : '80,45,60', 0.09);
  blob(0.031, 1.6575, 0.013, 0.0045, dark ? '25,12,12' : '120,60,60', 0.08);
  if (lum < 0.35) blob(0, 1.59, 0.03, 0.016, '35,18,14', 0.09);   // darker skin around the mouth
  // nasolabial folds: a faint line from each nostril wing down past the corner of the mouth
  ctx.lineCap = 'round';
  for (const sg of [1, -1]) {
    ctx.strokeStyle = `rgba(${dark ? '20,8,6' : '90,40,30'},0.07)`; ctx.lineWidth = 0.004 * pxY;
    ctx.beginPath(); ctx.moveTo(...P(sg * 0.0175, 1.612)); ctx.quadraticCurveTo(...P(sg * 0.0275, 1.6), ...P(sg * 0.0285, 1.588)); ctx.stroke();
  }
  // stubble / shadow of a shaved beard
  if (!f && (spec.beard ?? true)) {
    const beard = spec.beard === 'full' ? 0.5 : 0.2, n = hi ? 16000 : 5000;
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 0.15, y = 1.535 + r() * 0.075, ax = Math.abs(x);
      if (y > 1.606 - Math.max(0, ax - 0.024) * 0.6 || (y > 1.576 && y < 1.6015 && ax < 0.024) || (ax > 0.034 && y > 1.578 + (ax - 0.034) * 1.4 && y > 1.596)) continue;
      const [px, py] = P(x, y, x > 0.05 || x < -0.05 ? 0.05 : zf(x));
      ctx.fillStyle = `rgba(18,12,9,${beard * (0.2 + r() * 0.5)})`; ctx.fillRect(px, py, 1.4 * W / 2048, 1.4 * W / 2048);
    }
  }
  // lips: the vermilion outline drawn from the sculpt's lip shapes (cupid's bow on top, a fuller lower lip), the colour
  // deeper toward the mouth line, a dark line where they meet and shadowed corners
  const lip = skin.clone().multiply(new THREE.Color(dark ? 0.9 : 0.86, dark ? 0.62 : 0.6, dark ? 0.68 : 0.62));
  if (f && spec.lipstick) lip.lerp(new THREE.Color(spec.lipstick), 0.6);
  const lz = x => 0.097 - 11 * x * x, L = (x, y) => P(x, y, lz(x));
  const uy = f ? 1.6022 : 1.6012, ly = f ? 1.5772 : 1.5782, cw = f ? 0.0212 : 0.0222, my = 1.5905;
  const lipPath = () => {
    ctx.beginPath(); ctx.moveTo(...L(-cw, my));
    ctx.bezierCurveTo(...L(-0.016, my + 0.0035), ...L(-0.0095, uy), ...L(-0.0058, uy));       // up to the left peak of the bow
    ctx.quadraticCurveTo(...L(-0.002, uy), ...L(0, uy - 0.0014));                              // dip at the centre
    ctx.quadraticCurveTo(...L(0.002, uy), ...L(0.0058, uy));
    ctx.bezierCurveTo(...L(0.0095, uy), ...L(0.016, my + 0.0035), ...L(cw, my));
    ctx.bezierCurveTo(...L(0.017, my - 0.0075), ...L(0.009, ly), ...L(0, ly));                 // round under the lower lip
    ctx.bezierCurveTo(...L(-0.009, ly), ...L(-0.017, my - 0.0075), ...L(-cw, my));
    ctx.closePath();
  };
  ctx.save(); lipPath(); ctx.clip();
  ctx.fillStyle = css(lip); ctx.fillRect(0, 0, W, H);
  { const [, yc] = L(0, my), g = ctx.createLinearGradient(0, L(0, uy)[1], 0, L(0, ly)[1]), d = css(lip.clone().multiplyScalar(0.7)), l = css(lip.clone().multiplyScalar(1.12));
    g.addColorStop(0, d); g.addColorStop(0.42, l); g.addColorStop(0.5, d); g.addColorStop(0.62, l); g.addColorStop(1, css(lip.clone().multiplyScalar(0.9)));
    ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; void yc; }
  for (let i = 0; i < 70; i++) {   // fine vertical lip lines
    const x = (r() - 0.5) * 2 * cw * 0.85, up = r() < 0.5, [px, py] = L(x, up ? my + 0.002 : my - 0.002);
    ctx.strokeStyle = `rgba(40,10,12,${0.08 + r() * 0.08})`; ctx.lineWidth = W / 2048; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + (up ? -1 : 1) * 0.004 * pxY); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = `rgba(${dark ? '30,10,12' : '60,20,20'},0.35)`; ctx.lineWidth = 0.0006 * pxY; lipPath(); ctx.stroke();   // a soft vermilion border
  ctx.strokeStyle = 'rgba(30,8,8,0.7)'; ctx.lineWidth = 0.0011 * pxY;
  ctx.beginPath(); ctx.moveTo(...L(-cw, my)); ctx.quadraticCurveTo(...L(-0.008, my - 0.0004), ...L(0, my - 0.0008)); ctx.quadraticCurveTo(...L(0.008, my - 0.0004), ...L(cw, my)); ctx.stroke();
  blob(cw - 0.001, my, 0.0035, 0.0025, '30,10,8', 0.4, lz(cw));
  // nostrils
  blob(0.0105, 1.6105, 0.0042, 0.0026, '25,8,8', 0.55, 0.1);
  // brows: a soft base the shape of the brow (full at the head, tapering to the tail) under hair strokes that grow up
  // and out from the head and lie flatter and sideways toward the tail
  const browCol = new THREE.Color(spec.brow || (spec.hair?.color && spec.hair.kind !== 'bald' ? spec.hair.color : '#1a120c'));
  const bh = f ? 0.0046 : 0.0068, bpts = [[0.012, 1.6668], [0.022, 1.6712], [0.035, 1.6738], [0.047, 1.6726], [0.057, 1.6688]];
  const bAt = t => { const k = Math.min(3, Math.floor(t * 4)), u = t * 4 - k, p = bpts[k], q = bpts[k + 1]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; };
  for (const sg of [1, -1]) {
    ctx.fillStyle = css(browCol); ctx.globalAlpha = f ? 0.3 : 0.38;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const t = i / 20, [x, y] = bAt(t), h = bh * (1 - 0.65 * t) * 0.5; const [px, py] = P(sg * x, y + h); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    for (let i = 20; i >= 0; i--) { const t = i / 20, [x, y] = bAt(t), h = bh * (1 - 0.65 * t) * 0.5; ctx.lineTo(...P(sg * x, y - h)); }
    ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = css(browCol); ctx.lineCap = 'round';
    for (let k = 0; k < (hi ? 150 : 60); k++) {
      const t = Math.pow(r(), 0.9), [x, y] = bAt(t), h = bh * (1 - 0.65 * t), yy = y + (r() - 0.5) * h;
      const ang = (1 - t) * 1.25 + 0.08 + (r() - 0.5) * 0.3, l = (f ? 0.004 : 0.0055) * (0.7 + r() * 0.5);   // up at the head, sideways at the tail
      const [px, py] = P(sg * x, yy), [qx, qy] = P(sg * (x + Math.cos(ang) * l), yy + Math.sin(ang) * l * 0.55);
      ctx.lineWidth = (f ? 0.7 : 1.0) * W / 2048; ctx.globalAlpha = 0.35 + r() * 0.45;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // lash lines along the lid slit (the sculpt's almond: inner corner low, the upper arc peaking toward the nose, the
    // outer corner tilted up), heavier toward the outer corner; a faint lower lash line
    const lid = (x, y) => P(sg * x, y, 0.086 - 6 * (x - 0.032) * (x - 0.032));
    ctx.strokeStyle = `rgba(14,9,8,${f ? 0.9 : 0.75})`;
    for (const [w, a] of [[f ? 0.0018 : 0.0012, 1], [f ? 0.0011 : 0.0007, 0.8]]) {
      ctx.lineWidth = w * pxY; ctx.globalAlpha = a;
      ctx.beginPath(); ctx.moveTo(...lid(0.0182, 1.6482)); ctx.bezierCurveTo(...lid(0.024, 1.6536), ...lid(0.036, 1.6548), ...lid(0.0466, 1.6505));
      if (f) ctx.lineTo(...lid(0.0492, 1.6522));   // a little flick past the outer corner
      ctx.stroke();
    }
    ctx.globalAlpha = 0.3; ctx.lineWidth = 0.0006 * pxY;
    ctx.beginPath(); ctx.moveTo(...lid(0.02, 1.6468)); ctx.quadraticCurveTo(...lid(0.034, 1.6432), ...lid(0.046, 1.6488)); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const skinMap = tex(c, 1, 1, true, false);
  // roughness (green channel): oily forehead, nose and chin, moist lips, drier cheeks
  const rc = canvas(256, 64), rx = rc.getContext('2d'), RW = 256, RH = 64;
  const RU = th => (th / (Math.PI * 2) + 0.5) * RW, RY = y => (1 - (y * s - v0) / (v1 - v0)) * RH;
  rx.fillStyle = 'rgb(0,138,0)'; rx.fillRect(0, 0, RW, RH);
  const rblob = (x, y, ax, ay, v) => { const [cx, cy] = [RU(Math.atan2(x, zf(x))), RY(y)]; rx.save(); rx.translate(cx, cy); rx.scale(ax * RW / (2 * Math.PI * 0.09), ay * RH / (FACE_V1 - FACE_V0)); const g = rx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,${v},0,1)`); g.addColorStop(1, `rgba(0,${v},0,0)`); rx.fillStyle = g; rx.beginPath(); rx.arc(0, 0, 1, 0, 7); rx.fill(); rx.restore(); };
  rblob(0, 1.7, 0.04, 0.022, 100); rblob(0, 1.628, 0.012, 0.03, 96); rblob(0, 1.556, 0.016, 0.01, 110); rblob(0, 1.588, 0.022, 0.011, 72);
  const roughMap = tex(rc, 1, 1, false, false);
  // eyes: a sclera that is never paper-white (greyer toward the corners, shadowed by the upper lid and lashes),
  // iris with a dark limbal ring and radial fibres, pupil
  const EW = hi ? 2048 : 1024, EH = hi ? 256 : 128, ev0 = EYE_V0 * s, ev1 = EYE_V1 * s;
  const EU = th => (th / (Math.PI * 2) + 0.5) * EW, EY = y => (1 - (y * s - ev0) / (ev1 - ev0)) * EH;
  const e = canvas(EW, EH), ex = e.getContext('2d');
  ex.fillStyle = '#a89a8e'; ex.fillRect(0, 0, EW, EH);
  const iris = new THREE.Color(spec.iris || (lum > 0.5 && r() < 0.3 ? '#4a6a5a' : '#3a2212'));
  for (const sg of [1, -1]) {
    const cx = EU(Math.atan2(sg * 0.032, 0.084)), cy = EY(1.6485), R = EU(Math.atan2(0.0062, 0.084)) - EU(0), ky = (EY(1.6485 - 0.0062) - cy) / R;
    ex.save(); ex.translate(cx, cy); ex.scale(1, ky);
    const sc = ex.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 3.6); sc.addColorStop(0, 'rgb(214,204,193)'); sc.addColorStop(0.55, 'rgb(190,177,165)'); sc.addColorStop(1, 'rgb(150,133,122)');
    ex.fillStyle = sc; ex.beginPath(); ex.arc(0, 0, R * 3.6, 0, 7); ex.fill();
    for (const k of [-1, 1]) { const g2 = ex.createRadialGradient(k * R * 2.8, 0, 0, k * R * 2.8, 0, R * 1.3); g2.addColorStop(0, 'rgba(176,100,92,0.5)'); g2.addColorStop(1, 'rgba(176,100,92,0)'); ex.fillStyle = g2; ex.beginPath(); ex.arc(k * R * 2.8, 0, R * 1.3, 0, 7); ex.fill(); }
    ex.fillStyle = css(iris.clone().multiplyScalar(0.3)); ex.beginPath(); ex.arc(0, 0, R * 1.07, 0, 7); ex.fill();
    const ig = ex.createRadialGradient(0, 0, R * 0.32, 0, 0, R);
    ig.addColorStop(0, css(iris.clone().multiplyScalar(1.6))); ig.addColorStop(0.5, css(iris)); ig.addColorStop(1, css(iris.clone().multiplyScalar(0.5)));
    ex.fillStyle = ig; ex.beginPath(); ex.arc(0, 0, R, 0, 7); ex.fill();
    ex.lineWidth = Math.max(1, R * 0.05);
    for (let k = 0; k < 70; k++) { const a = r() * Math.PI * 2, l0 = R * (0.4 + r() * 0.1), l1 = R * (0.72 + r() * 0.25); ex.strokeStyle = r() < 0.5 ? css(iris.clone().multiplyScalar(2)) : css(iris.clone().multiplyScalar(0.45)); ex.globalAlpha = 0.3; ex.beginPath(); ex.moveTo(Math.cos(a) * l0, Math.sin(a) * l0); ex.lineTo(Math.cos(a) * l1, Math.sin(a) * l1); ex.stroke(); }
    ex.globalAlpha = 1; ex.fillStyle = '#040303'; ex.beginPath(); ex.arc(0, 0, R * 0.38, 0, 7); ex.fill();
    // upper lid + lash shadow over the top of the eye, a softer one from the lower lid
    const sh = ex.createLinearGradient(0, -R * 1.9, 0, R * 0.2); sh.addColorStop(0, 'rgba(18,10,8,0.85)'); sh.addColorStop(0.45, 'rgba(24,14,10,0.5)'); sh.addColorStop(0.85, 'rgba(30,18,14,0.12)'); sh.addColorStop(1, 'rgba(30,18,14,0)');
    ex.fillStyle = sh; ex.fillRect(-R * 3.8, -R * 3.8, R * 7.6, R * 4.0);
    const lo = ex.createLinearGradient(0, R * 1.9, 0, R * 0.85); lo.addColorStop(0, 'rgba(40,22,18,0.45)'); lo.addColorStop(1, 'rgba(40,22,18,0)');
    ex.fillStyle = lo; ex.fillRect(-R * 3.8, R * 0.85, R * 7.6, R * 3);
    ex.restore();
  }
  const eyeMap = tex(e, 1, 1, true, false);
  const wc = canvas(EW / 4, EH / 4), wx = wc.getContext('2d');     // clearcoat strength (red): full over the cornea, low elsewhere
  wx.fillStyle = 'rgb(70,0,0)'; wx.fillRect(0, 0, wc.width, wc.height);
  for (const sg of [1, -1]) {
    const cx = EU(Math.atan2(sg * 0.032, 0.084)) / 4, cy = EY(1.6485) / 4, R = (EU(Math.atan2(0.0075, 0.084)) - EU(0)) / 4, ky = (EY(1.6485 - 0.0075) / 4 - cy) / R;
    wx.save(); wx.translate(cx, cy); wx.scale(1, ky); const g = wx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.25); g.addColorStop(0, 'rgb(255,0,0)'); g.addColorStop(1, 'rgba(255,0,0,0)');
    wx.fillStyle = g; wx.beginPath(); wx.arc(0, 0, R * 1.25, 0, 7); wx.fill(); wx.restore();
  }
  const wetMap = tex(wc, 1, 1, false, false);
  for (const [t, a, b] of [[skinMap, v0, v1], [roughMap, v0, v1], [eyeMap, ev0, ev1], [wetMap, ev0, ev1]]) {
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(1, 1 / (b - a)); t.offset.set(0, -a / (b - a)); t.anisotropy = 8;
  }
  return { skinMap, eyeMap, roughMap, wetMap };
}

// helmet graphics in the same cylindrical space: base colour, a centre stripe over the crown, side flashes, chin band
function helmetTexture(spec, seed) {
  const s = spec.H / 1.75, W = 512, H = 256, v0 = 1.5 * s, v1 = 1.84 * s, r = rng(seed * 7 + 1);
  const c = canvas(W, H), ctx = c.getContext('2d'), base = spec.hat?.color || '#ffffff', acc = spec.hat?.accent || '#111111', acc2 = spec.hat?.accent2 || '#e8352b';
  const Y = y => (1 - (y * s - v0) / (v1 - v0)) * H;
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = acc; ctx.fillRect(W * 0.46, 0, W * 0.08, Y(1.7)); ctx.fillRect(0, 0, W * 0.04, Y(1.66)); ctx.fillRect(W * 0.96, 0, W * 0.04, Y(1.66));
  ctx.fillStyle = acc2; ctx.fillRect(W * 0.475, 0, W * 0.05, Y(1.72));
  for (const sg of [1, -1]) { // side flashes
    ctx.save(); ctx.translate(W * (0.5 + sg * 0.25), Y(1.66)); ctx.scale(sg, 1); ctx.fillStyle = acc;
    ctx.beginPath(); ctx.moveTo(-60, 30); ctx.lineTo(40, -40); ctx.lineTo(70, -40); ctx.lineTo(-20, 30); ctx.fill();
    ctx.fillStyle = acc2; ctx.beginPath(); ctx.moveTo(-5, 30); ctx.lineTo(80, -30); ctx.lineTo(96, -30); ctx.lineTo(14, 30); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = acc; ctx.fillRect(0, Y(1.585), W, Y(1.53) - Y(1.585));
  for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '90,70,50' : '255,255,255'},${r() * 0.08})`; ctx.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  const t = tex(c, 1, 1, true, false); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1 / (v1 - v0)); t.offset.set(0, -v0 / (v1 - v0)); t.anisotropy = 4;
  return t;
}

// garment art: canvas covers u 0..1 (around the body) and v (height) in [v0, v1] metres; front centre is u=0.5
const PRINTS = ['plain', 'text', '305', 'sunset', 'palm', 'stripe'];
function garmentTexture(top, s, seed) {
  const W = 1024, H = 512, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(seed);
  const v0 = 0.75 * s, v1 = 1.65 * s, Y = y => (1 - (y * s - v0) / (v1 - v0)) * H, X = u => u * W;
  ctx.fillStyle = top.color; ctx.fillRect(0, 0, W, H);
  const p = top.print || 'plain', accent = top.accent || '#f5f1e6';
  if (p === 'stripe') { ctx.fillStyle = accent; for (let y = 0.9; y < 1.6; y += 0.09) ctx.fillRect(0, Y(y + 0.03), W, Y(y) - Y(y + 0.03)); }
  if (top.kind === 'jersey') {
    ctx.fillStyle = accent; ctx.fillRect(0, Y(1.47), W, Y(1.33) - Y(1.47));                 // shoulder yoke
    ctx.fillStyle = top.accent2 || '#111'; ctx.fillRect(0, Y(1.33), W, Y(1.3) - Y(1.33));
    for (const u of [0.25, 0.75]) { ctx.fillStyle = accent; ctx.fillRect(X(u - 0.045), Y(1.25), X(0.09), Y(0.8) - Y(1.25)); } // side panels / sleeve stripes
    ctx.fillStyle = top.accent2 || '#111'; ctx.font = `900 ${Y(1.08) - Y(1.28)}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(top.number ?? 27), X(0.5), Y(1.17));
    ctx.font = `italic 900 ${(Y(1.24) - Y(1.3)) * 1.2}px "Arial Black", sans-serif`; ctx.fillStyle = '#fff'; ctx.fillText(top.brand || 'NOVA MX', X(0.5), Y(1.385));
  }
  const cx = X(0.5);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (p === 'text') {
    ctx.fillStyle = accent; ctx.font = `900 ${Y(1.26) - Y(1.33)}px "Arial Black", Impact, sans-serif`;
    ctx.fillText(top.text || 'MAGIC CITY', cx, Y(1.3));
    ctx.font = `700 ${(Y(1.22) - Y(1.255)) * 1.1}px Arial, sans-serif`; ctx.fillText(top.sub || 'EST. 1896', cx, Y(1.235));
  } else if (p === '305') {
    ctx.fillStyle = accent; ctx.font = `900 ${Y(1.12) - Y(1.36)}px Impact, "Arial Black", sans-serif`; ctx.fillText('305', cx, Y(1.24));
  } else if (p === 'sunset') {
    const R = Y(1.15) - Y(1.36), y = Y(1.27);
    const g = ctx.createLinearGradient(0, y - R / 2, 0, y + R / 2); g.addColorStop(0, '#ffd23f'); g.addColorStop(0.5, '#ff6b4a'); g.addColorStop(1, '#d6246e');
    ctx.save(); ctx.beginPath(); ctx.arc(cx, y, R / 2, 0, 7); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(cx - R, y - R, R * 2, R * 2);
    ctx.fillStyle = top.color; for (let k = 0; k < 5; k++) ctx.fillRect(cx - R, y + R * 0.05 + k * R * 0.09, R * 2, R * 0.03 + k * 0.006 * R);
    ctx.restore();
    ctx.fillStyle = '#16323d'; ctx.font = `900 ${R * 0.22}px "Arial Black", sans-serif`; ctx.fillText('SOUTH BEACH', cx, y + R * 0.62);
  } else if (p === 'hibiscus') {
    // Three inks on washed cotton. Overlapping petal lobes and a contrasting stamen still read at street scale.
    ctx.save(); ctx.translate(cx, Y(1.263)); ctx.rotate(-.10);
    const shape = (d, fill) => { ctx.fillStyle = fill; ctx.fill(new Path2D(d)); };
    shape('M -121 55 Q -117 -19 -89 -71 Q -91 -21 -57 15 Q -89 -3 -105 -19 Q -94 14 -73 48Z', '#805175');
    shape('M 67 32 Q 95 9 127 -43 Q 131 7 103 41 Q 122 27 139 21 Q 124 54 71 66Z', '#916079');
    const flower = (x, y, scale, turn) => {
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(turn);
      for(let k=0;k<5;k++) {
        ctx.save();ctx.rotate(k * Math.PI * 2 / 5);
        shape('M -2 5 C -23 -5 -59 -43 -49 -61 Q -48 -76 -26 -73 Q -16 -84 0 -76 Q 21 -79 29 -56 C 34 -31 14 -12 -2 5Z', k%2 ? accent : '#cc5189');
        shape('M -1 1 Q -27 -23 -39 -57 Q -16 -40 -2 -15 Q 1 -45 14 -57 Q 10 -23 1 1Z', '#9a336e');
        ctx.restore();
      }
      shape('M -12 5 Q -7 -12 2 -12 Q 10 -11 10 0 Q 28 -17 48 -27 L 49 -21 Q 23 -8 6 9Z', '#653357');
      for(let k=0;k<7;k++) { ctx.beginPath();ctx.ellipse(40+k*2,-23+(k%3)*3,2.4,2,0,0,7);ctx.fillStyle='#e694a8';ctx.fill(); }
      ctx.restore();
    };
    flower(-45,19,.79,-.6); flower(25,-8,1.07,.4); flower(76,49,.44,-1.55);
    // Flecks of cotton show through the worn screen print.
    for(let k=0;k<450;k++){ctx.fillStyle=`rgba(243,233,223,${.15+r()*.23})`;ctx.fillRect(r()*250-125,r()*158-77,1+r()*2,.8+r()*1.4);}
    ctx.restore();
  } else if (p === 'palm') {
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 9; ctx.lineCap = 'round';
    const bx = cx - X(0.03), by = Y(1.12), ty = Y(1.36);
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 30, (by + ty) / 2, bx + 14, ty); ctx.stroke();
    for (let k = 0; k < 7; k++) { const a = -Math.PI + k * Math.PI / 6 + 0.1; ctx.beginPath(); ctx.moveTo(bx + 14, ty); ctx.quadraticCurveTo(bx + 14 + Math.cos(a) * 60, ty + Math.sin(a) * 50 - 20, bx + 14 + Math.cos(a) * 110, ty + Math.sin(a) * 70 + 25); ctx.stroke(); }
    ctx.font = `900 ${Y(1.2) - Y(1.26)}px "Arial Black", sans-serif`; ctx.fillText('MIAMI', cx + X(0.045), Y(1.2));
  }
  if (top.fit === 'relaxed') {
    const hem = top.kind === 'tee' ? .835 : .87;
    ctx.save(); ctx.lineWidth = 1.5; ctx.setLineDash([2.2, 2]);
    ctx.strokeStyle = 'rgba(85,77,74,.48)';
    for(const d of [.012,.021]) {
      ctx.beginPath();
      for(let x=0;x<=W;x+=4) ctx.lineTo(x,Y(hem+d+.009*Math.sin((x/W-.5)*6*Math.PI+.9)));
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.strokeStyle='rgba(70,61,55,.19)';ctx.lineWidth=1.8;
    for(const sg of [-1,1]) {
      ctx.beginPath();ctx.moveTo(cx+sg*85,Y(1.464));ctx.quadraticCurveTo(cx+sg*182,Y(1.448),cx+sg*231,Y(1.36));ctx.stroke();
    }
    ctx.restore();
  }
  // wear: soft dirt toward the hem, light fading on the shoulders
  const g = ctx.createLinearGradient(0, Y(1.0), 0, H); g.addColorStop(0, 'rgba(60,50,40,0)'); g.addColorStop(1, 'rgba(60,50,40,0.18)'); ctx.fillStyle = g; ctx.fillRect(0, Y(1.0), W, H - Y(1.0));
  const g2 = ctx.createLinearGradient(0, 0, 0, Y(1.4)); g2.addColorStop(0, 'rgba(255,255,255,0.10)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, Y(1.4));
  for (let k = 0; k < 400; k++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.04})`; ctx.fillRect(r() * W, r() * H, 2 + r() * 8, 2 + r() * 8); }
  const t = tex(c, 1, 1, true, false);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1 / (v1 - v0)); t.offset.set(0, -v0 / (v1 - v0));
  return t;
}

// skin: wrap lighting with a warm terminator approximates subsurface scattering
function skinPatch(m) {
  m.onBeforeCompile = sh => {
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',
      'float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.4 ) / 1.4 );\n\tvec3 irradiance = ( dotNL + ( wrapNL - dotNL ) * vec3( 0.46, 0.2, 0.13 ) ) * directLight.color;');
    // the sky's reflection on skin is what keeps dark skin readable in shade (the scene's environment is kept dim for the
    // street, which would leave faces in shadow nearly black): skin gets more of it, and a little more sky fill
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', chunk)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n\tradiance *= 2.2;\n\tiblIrradiance *= 1.25;');
  };
  m.customProgramCacheKey = () => 'skinwrap2';
  return m;
}

export function personMaterials(spec, seed = 1) {
  const s = spec.H / 1.75, cloth = clothNormal();
  // cotton: matte with a faint lint sheen at grazing angles (the folds themselves are in the sculpt; the normal map only adds the knit)
  const fabric = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, sheen: 0.12, sheenRoughness: 0.75, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.2), normalMap: cloth, normalScale: new THREE.Vector2(0.28, 0.28), ...extra });
  const m = {}, face = faceTextures(spec, seed);
  // skin: a soft oily specular (F0 ~0.028, the default is 0.04), a faint peach fuzz at grazing angles
  m.skin = skinPatch(new THREE.MeshPhysicalMaterial({ map: face.skinMap, roughness: 1, roughnessMap: face.roughMap, sheen: 0.06, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xd9b09a), normalMap: skinDetail(), normalScale: new THREE.Vector2(0.25, 0.25), specularIntensity: 0.7 }));
  // the wet shine is strongest on the cornea; toward the lids the eye sits in their shadow
  m.eye = new THREE.MeshPhysicalMaterial({ map: face.eyeMap, roughness: 0.4, specularIntensity: 0.5, clearcoat: 1, clearcoatMap: face.wetMap, clearcoatRoughness: 0.04 });
  if (spec.top?.kind) m.top = fabric(0xffffff, { map: garmentTexture(spec.top, s, seed), sheenColor: new THREE.Color(spec.top.color).lerp(new THREE.Color(0xffffff), 0.3) });
  if (spec.top?.fit === 'relaxed') m.topTrim = fabric(new THREE.Color(spec.top.color).multiplyScalar(.77));
  if (spec.bottom?.kind) {
    const jeans = spec.bottom.kind === 'jeans' || spec.bottom.kind === 'shorts' && spec.bottom.denim;
    m.bottom = fabric(spec.bottom.color, jeans ? { map: denim(), roughness: 0.92, sheen: 0.1 } : spec.bottom.kind === 'leggings' ? { roughness: 0.55, sheen: 0.1, sheenRoughness: 0.75, normalScale: new THREE.Vector2(0.08, 0.08) } : spec.bottom.fit === 'relaxed' ? { map: jersey(), roughness: .94 } : {});   // leggings are skin-tight: no drape in the normal map, a smoother spandex face and a soft sheen
    m.belt = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.55 });
  }
  const shoe = spec.shoes || {};
  m.shoe = new THREE.MeshPhysicalMaterial({ color: shoe.color || 0xf2f2f2, roughness: shoe.kind === 'boot' ? 0.42 : 0.6, clearcoat: shoe.kind === 'boot' ? 0.5 : 0.08, sheen: 0.15 });
  if (shoe.laced) {
    m.lace = fabric(shoe.lace || '#c4c2ba', { roughness: .94 });
    m.shoeTrim = fabric(new THREE.Color(shoe.color).multiplyScalar(.84), { map: jersey() });
  }
  m.sole = new THREE.MeshStandardMaterial({ color: shoe.sole || 0xe9e6df, roughness: 0.75 });
  m.sock = fabric(spec.sock || 0xf4f4f0);
  m.buckle = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, metalness: 1, roughness: 0.3 });
  const hk = spec.hair?.kind, curly = hk === 'afro' || hk === 'curly' || hk === 'top' || hk === 'twists';
  m.hair = new THREE.MeshPhysicalMaterial({ color: spec.hair?.color || 0x15100c, roughness: curly ? 0.7 : 0.48, anisotropy: curly ? 0.2 : 0.75, anisotropyRotation: Math.PI / 2,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(spec.hair?.color || 0x15100c).lerp(new THREE.Color(0xffffff), 0.2), normalMap: hairNormal(curly), normalScale: new THREE.Vector2(0.7, 0.7) });
  if (hk === 'twists') {
    m.twist = twistMaterial(spec.hair.color, spec.hair.tip);
    m.twistDark = twistMaterial(spec.hair.color, '#957d68');
  }
  { // beard: short coarse hair, matte, the light breaking up in the curl (a shade lighter than the head hair, as beards are)
    const bc = new THREE.Color(spec.hair?.color || 0x15100c).lerp(new THREE.Color(spec.skin || 0x6b4430), 0.32);
    m.beard = new THREE.MeshPhysicalMaterial({ color: bc, roughness: 0.78, sheen: 0.4, sheenRoughness: 0.5, sheenColor: bc.clone().lerp(new THREE.Color(0xffffff), 0.12), normalMap: hairNormal(true), normalScale: new THREE.Vector2(1.0, 1.0) });
  }
  m.hat = fabric(spec.hat?.color || 0x111111);
  m.helmet = new THREE.MeshPhysicalMaterial({ map: helmetTexture(spec, seed), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 });
  m.strap = fabric(spec.hat?.accent || 0x16161a, { roughness: 0.75 });
  m.goggle = new THREE.MeshPhysicalMaterial({ color: spec.hat?.accent2 || 0xf2f2f2, roughness: 0.4, clearcoat: 0.3 });
  m.visor = new THREE.MeshPhysicalMaterial({ color: 0x1a1006, roughness: 0.05, metalness: 0.85, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [250, 700] });
  m.shades = new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.06, metalness: 0.3, clearcoat: 1 });
  m.gold = new THREE.MeshStandardMaterial({ color: 0xe8b85a, metalness: 1, roughness: 0.2 });
  m.glove = fabric(spec.gloves?.color || 0x1b1b1f, { roughness: 0.75, sheen: 0.1 });
  return m;
}

// ------------------------------------------------------------------ rig + posing
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3();
const CHILD = { hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head', head: 'headEnd',
  shoulderL: 'upperArmL', upperArmL: 'foreArmL', foreArmL: 'handL', handL: 'handLEnd', shoulderR: 'upperArmR', upperArmR: 'foreArmR', foreArmR: 'handR', handR: 'handREnd',
  thighL: 'shinL', shinL: 'footL', footL: 'footLEnd', thighR: 'shinR', shinR: 'footR', footR: 'footREnd' };

export class Person {
  constructor(geoData, joints, mats, spec) {
    this.spec = spec; this.J = joints; this.s = spec.H / 1.75;
    this.root = new THREE.Group(); this.root.userData.dynamic = true;
    this.bones = BONES.map(n => Object.assign(new THREE.Bone(), { name: n }));
    this.B = Object.fromEntries(this.bones.map(b => [b.name, b]));
    BONES.forEach((n, i) => {
      const p = PARENT[i], b = this.bones[i], j = joints[n];
      if (p < 0) { b.position.fromArray(j); this.root.add(b); }
      else { const q = joints[BONES[p]]; b.position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); this.bones[p].add(b); }
    });
    this.dir = {};
    for (const n of BONES) { const a = joints[n], b = joints[CHILD[n]]; this.dir[n] = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); }
    this.bindPos = this.bones.map(b => b.position.clone());
    this.mesh = new THREE.SkinnedMesh(geoData.geo, geoData.names.map(n => mats[n] || mats.skin));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85 * this.s, 0), 1.65 * this.s);
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    this.mesh.bind(this.skeleton, this.mesh.matrixWorld);
  }
  reset() { this.bones.forEach((b, i) => { b.quaternion.identity(); b.position.copy(this.bindPos[i]); }); return this; }
  wpos(n, v) { return this.B[n].getWorldPosition(v); }
  rot(n, x, y = 0, z = 0) { this.B[n].quaternion.setFromEuler(_e.set(x, y, z, 'XYZ')); return this; }
  // point bone n along a world direction (twist reset to the minimal rotation)
  aim(n, dirW) {
    const b = this.B[n];
    const pq = b.parent.getWorldQuaternion(_q);
    _v.copy(this.dir[n]).applyQuaternion(pq);
    _q2.setFromUnitVectors(_v, _v2.copy(dirW).normalize());
    b.quaternion.copy(_q3.copy(pq).invert()).multiply(_q2).multiply(pq);
  }
  orient(n, qW) { const b = this.B[n]; b.quaternion.copy(b.parent.getWorldQuaternion(_q).invert().multiply(qW)); }
  orientPalm(side, along, up) {
    const bind = this.dir['hand' + side], outer = new THREE.Vector3(-bind.y * (side === 'L' ? 1 : -1), Math.abs(bind.x), 0);
    const back = up.clone().addScaledVector(along, -up.dot(along)).normalize();
    const frame = (x, y) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    this.orient('hand' + side, frame(along, back).multiply(frame(bind, outer).invert()));
  }
  // two-bone IK: put the end joint at target (world), bending toward the pole point (world)
  limb(upper, lower, end, target, pole) {
    const A = this.wpos(upper, _A.clone()), Bp = this.wpos(lower, _B.clone()), Cp = this.wpos(end, _C.clone());
    const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(Cp);
    const d = clamp(A.distanceTo(target), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9995);
    const u = target.clone().sub(A).normalize();
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const pv = pole.clone().sub(A), bend = pv.sub(u.clone().multiplyScalar(pv.dot(u))).normalize();
    const E = A.clone().addScaledVector(u, l1 * ca).addScaledVector(bend, l1 * sa);
    this.aim(upper, E.clone().sub(A));
    this.aim(lower, A.clone().addScaledVector(u, d).sub(E));
  }
  // root-relative helpers
  toWorld(x, y, z) { return this.root.localToWorld(new THREE.Vector3(x, y, z)); }
  footFlat(side, pitch = 0) { this.root.getWorldQuaternion(_q3); _q2.setFromEuler(_e.set(pitch, 0, 0)); this.orient('foot' + side, _q3.clone().multiply(_q2)); }
  attach(obj, bone) { this.B[bone].add(obj); return obj; }
}

// ------------------------------------------------------------------ poses
export const pose = {
  stand(p, o = {}) {
    p.reset(); const s = p.s, w = o.weight ?? 0.5;
    p.B.hips.position.x += (w - 0.5) * 0.05 * s; p.B.hips.position.y -= 0.012 * s;
    p.rot('hips', 0, o.turn || 0, (w - 0.5) * 0.12).rot('spine', 0.02, 0, -(w - 0.5) * 0.08).rot('chest', -0.03, 0, -(w - 0.5) * 0.06);
    p.rot('neck', 0.05, o.look || 0, 0).rot('head', (o.nod || 0) - 0.04, (o.look || 0) * 0.6, 0);
    p.rot('thighL', -0.02, 0.08, 0.035 + (w - 0.5) * 0.12).rot('thighR', 0.02 + (w < 0.5 ? 0 : 0.1), -0.08, -0.035 + (w - 0.5) * 0.12);
    p.rot('shinR', w > 0.5 ? 0.18 : 0.02).rot('shinL', w < 0.5 ? 0.18 : 0.02);
    p.footFlat('L'); p.footFlat('R');
    p.rot('upperArmL', 0.05, 0, -0.3).rot('upperArmR', 0.05, 0, 0.3).rot('foreArmL', -0.22, 0, 0).rot('foreArmR', -0.18, 0, 0);
    if (o.phone) { p.rot('upperArmR', -0.35, 0.3, 0.32).rot('foreArmR', -1.75, -0.4, 0).rot('handR', 0.2, 0, -0.3); p.rot('neck', 0.25, 0, 0).rot('head', 0.35, -0.1, 0); }
    if (o.crossed) { p.rot('upperArmL', -0.32, -0.35, -0.36).rot('foreArmL', -1.9, -0.7, 0).rot('upperArmR', -0.3, 0.35, 0.36).rot('foreArmR', -1.95, 0.7, 0); }
    if (o.hip) { p.rot('upperArmL', 0.25, 0.3, -0.75).rot('foreArmL', -1.2, 0.6, 0); }
    p.root.updateMatrixWorld(true);
  },
  walk(p, phase, amt = 1) {
    p.reset(); const s = p.s, sn = Math.sin(phase), cs = Math.cos(phase), sw = 0.34 * amt;
    p.B.hips.position.y += (-0.03 * sn * sn + 0.008 * Math.abs(cs)) * s;
    p.rot('hips', 0, 0.09 * sn * amt, 0.03 * cs * amt).rot('spine', 0.03, -0.05 * sn * amt, -0.02 * cs).rot('chest', -0.02, -0.08 * sn * amt, 0);
    p.rot('neck', 0.04, 0.06 * sn, 0).rot('head', -0.02, 0.04 * sn, 0);
    const kL = 0.06 + 0.95 * Math.pow(Math.max(0, cs), 1.6) * amt, kR = 0.06 + 0.95 * Math.pow(Math.max(0, -cs), 1.6) * amt;
    p.rot('thighL', -sw * sn, 0, 0.03).rot('shinL', kL).rot('thighR', sw * sn, 0, -0.03).rot('shinR', kR);
    p.rot('footL', (sw * sn - kL) * 0.7 + 0.12 * Math.max(0, -sn)).rot('footR', (-sw * sn - kR) * 0.7 + 0.12 * Math.max(0, sn));
    p.rot('upperArmL', 0.3 * sn * amt, 0, -0.27).rot('upperArmR', -0.3 * sn * amt, 0, 0.27);
    p.rot('foreArmL', -0.25 - 0.25 * Math.max(0, -sn) * amt).rot('foreArmR', -0.25 - 0.25 * Math.max(0, sn) * amt);
  },
  // seat: root-local seat point (pelvis rests there); feet: root-local ankle targets {L,R}; hands: 'knees' | 'drink' | {L,R} world targets
  sit(p, o = {}) {
    p.reset(); const s = p.s;
    const seat = o.seat || [0, 0.17, 0];
    p.B.hips.position.set(seat[0], seat[1] + 0.115 * s, seat[2] - 0.02 * s);
    p.rot('hips', -(o.recline || 0), o.turn || 0, 0).rot('spine', 0.12 + (o.slouch || 0), 0, 0).rot('chest', 0.1 + (o.slouch || 0) * 0.5, o.twist || 0, 0);
    p.rot('neck', -0.05, o.look || 0, 0).rot('head', o.nod ?? -0.05, (o.look || 0) * 0.5, o.tilt || 0);
    const fz = o.footZ ?? 0.52 * s, fy = o.footY ?? 0.08 * s, sp = o.spread ?? 0.16 * s;
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const f = (o.feet && o.feet[k]) || [sg * sp, fy, fz];
      const hip = p.wpos('thigh' + k, new THREE.Vector3());
      p.limb('thigh' + k, 'shin' + k, 'foot' + k, p.toWorld(...f), hip.clone().add(p.toWorld(sg * 0.25, 1.2, 1.4).sub(p.toWorld(0, 0, 0))));
      p.footFlat(k, o.toe || 0);
    }
    const hands = o.hands || 'knees';
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      let t = null;
      if (hands === 'knees' || (hands === 'drink' && k === 'L')) { const kn = p.wpos('shin' + k, new THREE.Vector3()); t = kn.add(p.toWorld(sg * -0.02, 0.06, 0.07).sub(p.toWorld(0, 0, 0))); }
      else if (hands === 'drink') t = p.toWorld(-0.02, seat[1] + 0.42 * s, seat[2] + 0.3 * s);
      else if (hands[k]) t = hands[k].isVector3 ? hands[k] : p.toWorld(...hands[k]);
      if (t) p.limb('upperArm' + k, 'foreArm' + k, 'hand' + k, t, p.toWorld(sg * 0.7, seat[1] + 0.3, seat[2] - 0.5));
      if (o.brace === k) {
        const along = p.toWorld(sg * .92, -.11, -.38).sub(p.toWorld(0, 0, 0)).normalize();
        p.orientPalm(k, along, new THREE.Vector3(0, 1, 0));
      }
    }
    p.root.updateMatrixWorld(true);
  },
  // riding: anchors are world-space points (seat, pegL/R, gripL/R); lean in radians
  ride(p, a, o = {}) {
    p.reset(); const s = p.s;
    p.root.updateMatrixWorld(true);
    // a wheelie pitches the bike (and this frame) nose-up: the rider rises off the seat onto the pegs and keeps the
    // torso upright in the world instead of tipping back with the bike
    const rootQ = p.root.getWorldQuaternion(new THREE.Quaternion());
    const wup = new THREE.Vector3(0, 1, 0).applyQuaternion(rootQ.clone().invert());   // world up, rider frame (z forward)
    const th = Math.atan2(wup.z, wup.y), w = th > 0 ? smooth(0.12, 0.55, th) : 0;
    const seat = p.root.worldToLocal(a.seat.clone());
    const hip = new THREE.Vector3(seat.x, seat.y + (0.1 + (o.stand || 0)) * s, seat.z + 0.035 * s);
    if (w > 0) {
      const pm = p.root.worldToLocal(a.pegL.clone().add(a.pegR).multiplyScalar(0.5));
      const hf = new THREE.Vector3(0, 0, 1).addScaledVector(wup, -wup.z).normalize();
      hip.lerp(pm.addScaledVector(wup, 0.81 * s).addScaledVector(hf, -0.065 * s), w);
    }
    p.B.hips.position.copy(hip);
    const lean = (o.lean ?? 0.35) * (1 - 0.55 * w);
    // Counter the pitch and bank together. Countering just pitch leaves a
    // rider hanging off the side of the raised bike as soon as it turns.
    const heading = Math.atan2(a.fwd.x,a.fwd.z);
    const level = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),heading);
    const pelvis = rootQ.clone().slerp(level,w*0.94);
    pelvis.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-0.075));
    p.orient('hips',pelvis);
    p.rot('spine', lean * 0.5, 0, 0).rot('chest', lean * 0.6, 0, 0);
    p.rot('neck', -lean * 0.45, o.look || 0, 0).rot('head', -lean * 0.45 + (o.nod || 0) + 0.12 * w, (o.look || 0) * 0.5, 0);
    p.root.updateMatrixWorld(true);
    // limb poles from the bike's axes, swung toward the world's as the rider stands into the wheelie
    const W = new THREE.Vector3(0, 1, 0), up0 = a.up || W, fwd0 = a.fwd;
    const up = up0.clone().lerp(W, w).normalize(), fwd = fwd0.clone().lerp(fwd0.clone().setY(0).normalize(), w).normalize();
    // Transfer weight through the pegs when banking or crossing the curb brings a grip
    // towards the limit of the rider's reach. Both hands can then stay on the bars.
    const sides = ['L','R'], shift = new THREE.Vector3(), forearms = sides.map(k => {
      const wrist = a['grip'+k].clone().addScaledVector(fwd0,-0.075*s).addScaledVector(up0,0.023*s);
      return { wrist, reach: wrist.clone().sub(p.wpos('upperArm'+k,new THREE.Vector3())) };
    });
    for (let i = 0; i < 3; i++) for (const {reach} of forearms) {
      const remaining = reach.clone().sub(shift), length = remaining.length();
      if (length > 0.539*s) shift.addScaledVector(remaining,1-0.539*s/length);
    }
    p.B.hips.position.add(shift.applyQuaternion(rootQ.clone().invert()));
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const hp = p.wpos('thigh' + k, new THREE.Vector3());
      const peg = a['peg' + k].clone().addScaledVector(up, 0.07 * s).addScaledVector(fwd, -0.03 * s);
      const side = peg.clone().sub(a.seat); side.addScaledVector(up, -side.dot(up)); side.addScaledVector(fwd, -side.dot(fwd)); side.normalize();
      p.limb('thigh' + k, 'shin' + k, 'foot' + k, peg, hp.clone().addScaledVector(fwd, 1).addScaledVector(up, 0.4 * (1 - w)).addScaledVector(side, 0.35));
      p.footFlat(k, o.toe ?? 0.12);
    }
    for (const [i,k] of sides.entries()) {
      // The target is the wrist; the palm extends forward over the rubber grip.
      const grip = a['grip' + k];
      const g = forearms[i].wrist;
      const sh = p.wpos('upperArm' + k, new THREE.Vector3());
      const side = g.clone().sub(a.seat); side.addScaledVector(up, -side.dot(up)); side.addScaledVector(fwd, -side.dot(fwd)); side.normalize();
      p.limb('upperArm' + k, 'foreArm' + k, 'hand' + k, g, sh.clone().addScaledVector(side, 0.6).addScaledVector(up, -0.4).addScaledVector(fwd, -0.3));
      const along = grip.clone().sub(p.wpos('hand' + k, new THREE.Vector3())).normalize();
      if (p.spec.gripping) {
        // Align the back of the hand with the top of the bar. The curled fingers close beneath it,
        // while the wrist and palm still use the very same physical grip target during a turn.
        p.orientPalm(k, along, up0);
      } else p.aim('hand' + k, along);
    }
    p.root.updateMatrixWorld(true);
  },
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ props carried by people
export function phoneProp() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.155, 0.009), new THREE.MeshPhysicalMaterial({ color: 0x1b1d22, roughness: 0.3, clearcoat: 1 }));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.145), new THREE.MeshBasicMaterial({ color: 0x8fb6ff }));
  scr.position.z = 0.0048; body.add(scr); g.add(body); body.castShadow = true;
  return g;
}
export function cupProp(color = 0xd82222) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.12, 16, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide }));
  m.castShadow = true; return m;
}

// ------------------------------------------------------------------ dog
export function makeDog(data, coat = 0x8c6b4c) {
  const { geo, names } = assemble(data.regions);
  // a short, dense, glossy coat: black with a cool sheen where it catches the sky and mahogany points. The colours are
  // per vertex, feathered over a few millimetres across each marking's edge with a little irregularity, so the points
  // read as hair rather than paint; the coat regions only switch the sheen colour. A wet leather nose.
  const cBlack = new THREE.Color(coat), cTan = new THREE.Color(0x986b47);
  const P = geo.attributes.position, N = geo.attributes.normal, col = new Float32Array(P.count * 3);
  const normal = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), m = dogMarks(x, y, z) + 0.0014 * Math.sin(x * 900 + z * 410) * Math.sin(y * 700 - x * 300);
    const w = clamp((.005 - m) / .010, 0, 1), k = w * w * (3 - 2 * w);
    const lipT = clamp((z - .179) / .132, 0, 1);
    const lipY = .641 - .023 * Math.sin(lipT * Math.PI * .88);
    const line = Math.exp(-Math.pow((y - lipY)/.0037, 2)) * smooth(.178, .212, z);
    const chin = (1 - smooth(.602, .619, y)) * smooth(.212, .252, z);
    const pigment = 1 - .68 * Math.max(line, chin);
    const strand = pigment * (.94 + .055 * Math.sin(x * 171 + y * 53 + z * 115) * Math.sin(y * 233 - z * 96));
    col[i*3]   = strand * (cBlack.r + (cTan.r-cBlack.r)*k);
    col[i*3+1] = strand * (cBlack.g + (cTan.g-cBlack.g)*k);
    col[i*3+2] = strand * (cBlack.b + (cTan.b-cBlack.b)*k);
    // The head turns toward the street independently of the planted forelegs. Conserve the shape of the
    // skull above the collar and distribute the turn down the neck. Use the inverse-transpose derivative
    // for normals so the material boundaries on the nose, eyelids and ears keep their continuous lighting.
    const t = clamp((y-.46)/.18,0,1), turn = t*t*(3-2*t), slope = 6*t*(1-t)/.18;
    const angle = -.88 * turn, ca = Math.cos(angle), sa = Math.sin(angle);
    const width = 1 + .105 * turn, muzzle = Math.max(0,z-.197);
    const u = x*width, v = z-.106 - .34*turn*muzzle;
    P.setXYZ(i, ca*u+sa*v, y, .106-sa*u+ca*v);
    const nx = N.getX(i)/width, nz = N.getZ(i)/(1-(muzzle>0 ? .34*turn : 0));
    const ny = N.getY(i) - slope*(nx*(.105*x-.88*v) + nz*(-.34*muzzle+.88*u));
    normal.set(ca*nx+sa*nz,ny,-sa*nx+ca*nz).normalize(); N.setXYZ(i,normal.x,normal.y,normal.z);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const coatMat = sheenColor => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.65, specularIntensity: 0.58, sheen: 0.23, sheenRoughness: 0.56, sheenColor: new THREE.Color(sheenColor),
    normalMap: coatNormal(), normalScale: new THREE.Vector2(.4, .4) });
  const fur = coatMat(0x50555e);
  const mats = {
    fur, dark: fur, tan: coatMat(0x8a5432),
    nose: new THREE.MeshPhysicalMaterial({ color: 0x0b0909, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25, normalMap: hairNormal(true), normalScale: new THREE.Vector2(0.8, 0.8) }),
    dogLip: new THREE.MeshPhysicalMaterial({ color: 0x251819, roughness: .55 }),
    pupil: new THREE.MeshPhysicalMaterial({ color: 0x100d0c, roughness: .18, clearcoat: 1 }),
    eye: new THREE.MeshPhysicalMaterial({ color: 0x653f22, roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.02 }),
    collar: new THREE.MeshPhysicalMaterial({ color: 0x442626, roughness: 0.72, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xb04050) }),   // nylon webbing
    tag: new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 1, roughness: 0.25 }),
  };
  const g = new THREE.Group(); g.userData.dynamic = true;
  const bodyBone = new THREE.Bone(), neck = new THREE.Bone();
  neck.position.set(0, 0.475, 0.08); bodyBone.add(neck);
  const indices = new Uint16Array(P.count * 4), weights = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) {
    const weight = smooth(0.44, 0.62, P.getY(i));
    indices[i * 4 + 1] = 1;
    weights[i * 4] = 1 - weight; weights[i * 4 + 1] = weight;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geo, names.map(n => mats[n] || fur));
  mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.37, 0), 0.63);
  mesh.add(bodyBone); g.add(mesh); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([bodyBone, neck])); g.userData.neck = neck;
  const pivot = new THREE.Group(); pivot.position.set(0, 0.13, -0.255); g.add(pivot);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(0, 0.02, -0.03), new THREE.Vector3(0, 0.034, -0.065)]);   // docked
  const tg = new THREE.TubeGeometry(curve, 16, 0.027, 10);
  const pos = tg.attributes.position; // taper
  for (let i = 0; i < pos.count; i++) { const t = Math.floor(i / 11) / 16, c = curve.getPoint(t), k = 1 - t * t * 0.45; _v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(k).add(c); pos.setXYZ(i, _v.x, _v.y, _v.z); }
  tg.computeVertexNormals();
  { const n = tg.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) cBlack.toArray(c, i * 3); tg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const tail = new THREE.Mesh(tg, fur); tail.castShadow = true; pivot.add(tail);
  g.userData.tail = pivot;
  return g;
}
