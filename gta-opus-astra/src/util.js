// Shared helpers: seeded random, canvas textures, tileable noise, mesh shortcuts, static batching.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const settings = { maxAniso: 8, live: false };
const textureSources = new WeakMap();

export function rng(seed) {
  let s = Math.imul(((seed | 0) ^ 0x5bd1e995) >>> 0, 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, rx = 1, ry = 1, srgb = true, wrap = true) {
  const limit = settings.live ? (srgb ? 1024 : 512) : Infinity;
  const scale = Math.min(1, limit / Math.max(c.width, c.height));
  let sources = textureSources.get(c);
  if (!sources) { sources = new Map(); textureSources.set(c, sources); }
  let source = sources.get(scale);
  if (!source) {
    let image = c;
    if (scale < 1) {
      image = canvas(Math.max(1, Math.round(c.width * scale)), Math.max(1, Math.round(c.height * scale)));
      const ctx = image.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, 0, 0, image.width, image.height);
    }
    source = new THREE.Source(image); sources.set(scale, source);
  }
  const t = new THREE.Texture(); t.source = source; t.needsUpdate = true;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = settings.maxAniso;
  return t;
}

// ---- tileable value noise ----
export function noiseField(size, cells, seed, sizeY = size, cellsY = cells) {
  const r = rng(seed), g = new Float32Array(cells * cellsY);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(size * sizeY);
  for (let y = 0; y < sizeY; y++) {
    const fy = y / sizeY * cellsY, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
    const y0 = (iy % cellsY) * cells, y1 = ((iy + 1) % cellsY) * cells;
    for (let x = 0; x < size; x++) {
      const fx = x / size * cells, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
      const x0 = ix % cells, x1 = (ix + 1) % cells;
      const a = g[y0 + x0], b = g[y0 + x1], c = g[y1 + x0], d = g[y1 + x1];
      const top = a + (b - a) * tx, bot = c + (d - c) * tx;
      out[y * size + x] = top + (bot - top) * ty;
    }
  }
  return out;
}
export function fbm(size, base, oct, seed, gain = 0.5, sizeY = size, baseY = base) {
  const out = new Float32Array(size * sizeY); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = noiseField(size, base << o, seed + o * 31, sizeY, baseY << o);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
// height field -> tangent-space (OpenGL convention) normal map canvas
export function normalFromHeight(hf, w, h, strength) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    const ym = ((y - 1 + h) % h) * w, yp = ((y + 1) % h) * w, yc = y * w;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w, xp = (x + 1) % w;
      const nx = (hf[yc + xm] - hf[yc + xp]) * strength, ny = (hf[yp + x] - hf[ym + x]) * strength;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1), o = (yc + x) * 4;
      d[o] = (nx * inv * 0.5 + 0.5) * 255; d[o + 1] = (ny * inv * 0.5 + 0.5) * 255; d[o + 2] = (inv * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0); return c;
}
// write a float image through fn(i, out[4]) (values 0..1)
export function paintPixels(w, h, fn) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data, o = [0, 0, 0, 1];
  for (let i = 0, n = w * h; i < n; i++) {
    o[3] = 1; fn(i, o);
    const k = i * 4;
    d[k] = clamp(o[0], 0, 1) * 255; d[k + 1] = clamp(o[1], 0, 1) * 255; d[k + 2] = clamp(o[2], 0, 1) * 255; d[k + 3] = clamp(o[3], 0, 1) * 255;
  }
  ctx.putImageData(img, 0, 0); return c;
}
// canvas pixels -> float height (luma)
export function canvasHeight(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, out = new Float32Array(c.width * c.height);
  for (let i = 0; i < out.length; i++) out[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765;
  return out;
}

// ---- mesh shortcuts ----
export function place(parent, obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); if (parent) parent.add(obj); return obj; }
export function box(w, h, d, mat, parent, x = 0, y = 0, z = 0) { return place(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z); }
export function rbox(w, h, d, r, mat, parent, x = 0, y = 0, z = 0, seg = 2) {
  r = Math.max(0.0005, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return place(parent, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), mat), x, y, z);
}
export function cyl(rt, rb, h, mat, parent, x = 0, y = 0, z = 0, seg = 16, open = false) {
  return place(parent, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat), x, y, z);
}
export function sphere(r, mat, parent, x = 0, y = 0, z = 0, ws = 16, hs = 12) { return place(parent, new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat), x, y, z); }
export function tubeGeo(points, r, seg = 32, rad = 8, closed = false) {
  const pts = points.map(p => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.5), seg, r, rad, closed);
}
export function tube(points, r, mat, parent, seg = 32, rad = 8, closed = false) {
  const m = new THREE.Mesh(tubeGeo(points, r, seg, rad, closed), mat); if (parent) parent.add(m); return m;
}
// cylinder spanning two points
const _up = new THREE.Vector3(0, 1, 0);
export function rod(a, b, r, mat, parent, seg = 8, r2 = r) {
  const A = a.isVector3 ? a : V(...a), B = b.isVector3 ? b : V(...b);
  const d = B.clone().sub(A), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(_up, d.normalize());
  if (parent) parent.add(m); return m;
}
// geometry versions (for merging)
export function rodGeo(a, b, r, seg = 6, r2 = r) {
  const A = a.isVector3 ? a : V(...a), B = b.isVector3 ? b : V(...b);
  const d = B.clone().sub(A), len = d.length();
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(_up, d.clone().normalize());
  g.applyQuaternion(q); g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2); return g;
}
export function mergeInto(geos, mat, parent) {
  const clean = geos.map(g => {
    let x = g.index ? g.toNonIndexed() : g;
    for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') x.deleteAttribute(n);
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
    x.clearGroups(); return x;
  });
  const m = new THREE.Mesh(mergeGeometries(clean, false), mat); if (parent) parent.add(m); return m;
}

// ---- static batching: merge every non-dynamic mesh that shares a material ----
export function bakeStatic(root, local = false, chunk = 0) {
  root.updateMatrixWorld(true);
  const groups = new Map(), inv = local ? root.matrixWorld.clone().invert() : null, tmp = new THREE.Matrix4(), c = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || Array.isArray(o.material) || o.userData.keep) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.dynamic || p.visible === false) return;
    if (o.matrixWorld.determinant() < 0) return;
    // Keep indexed meshes indexed. Expanding the street and wheels into triangle
    // soup needlessly triples many position, normal and texture-coordinate buffers.
    let k = [o.material.uuid, o.castShadow, o.receiveShadow, !!o.geometry.index, o.renderOrder].join('|');
    if (chunk) { // spatial buckets keep frustum/shadow culling useful after merging
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
      k += '|' + Math.floor(c.z / chunk) + ':' + Math.floor(c.x / (chunk * 0.75));
    }
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  });
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const vc = !!list[0].material.vertexColors;
    const geos = [];
    for (const m of list) {
      const g = m.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (!(n === 'position' || n === 'normal' || n === 'uv' || (vc && n === 'color'))) g.deleteAttribute(n);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (vc && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      g.morphAttributes = {}; g.clearGroups();
      g.applyMatrix4(local ? tmp.multiplyMatrices(inv, m.matrixWorld) : m.matrixWorld);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mm = new THREE.Mesh(merged, list[0].material);
    mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow;
    mm.renderOrder = list[0].renderOrder; mm.matrixAutoUpdate = false;
    root.add(mm);
    for (const m of list) m.removeFromParent();
    removed += list.length - 1;
  }
  return removed;
}
// Fixed normals and vertex colors need less upload space than positions. Keep UVs
// and positions at full precision so mural lines, tyre contact and fine decals stay registered.
export function packShadingAttributes(root) {
  const seen = new Set();
  root.traverse(mesh => {
    const geometry = mesh.geometry;
    if (!geometry || seen.has(geometry)) return;
    seen.add(geometry);
    const normal = geometry.attributes.normal;
    if (normal?.array instanceof Float32Array && normal.usage === THREE.StaticDrawUsage) {
      const data = Int16Array.from(normal.array, v => Math.round(clamp(v, -1, 1) * 32767));
      geometry.setAttribute('normal', new THREE.BufferAttribute(data, normal.itemSize, true));
    }
    const color = geometry.attributes.color;
    if (color?.array instanceof Float32Array && color.usage === THREE.StaticDrawUsage &&
        color.array.every(v => v >= 0 && v <= 1)) {
      const data = Uint8Array.from(color.array, v => Math.round(v * 255));
      geometry.setAttribute('color', new THREE.BufferAttribute(data, color.itemSize, true));
    }
  });
}
// Yield so the loading bar can paint. A hidden tab never fires rAF, so there we yield through a message tick
// instead (not throttled like timers); the timeout covers a tab that is hidden after the rAF was queued.
const yieldQ = [], yieldCh = new MessageChannel(); yieldCh.port1.onmessage = () => yieldQ.shift()?.();
export const nextFrame = () => new Promise(r => {
  if (typeof document === 'undefined' || document.hidden) { yieldQ.push(r); yieldCh.port2.postMessage(0); return; }
  let done = false; const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go); setTimeout(go, 120);
});

// ---- share identical materials so batching can merge their meshes (props create many equal materials) ----
const MAT_KEYS = ['type', 'roughness', 'metalness', 'emissiveIntensity', 'transparent', 'opacity', 'alphaTest', 'side', 'vertexColors', 'flatShading', 'depthWrite', 'depthTest',
  'bumpScale', 'envMapIntensity', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'blending', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness',
  'transmission', 'ior', 'iridescence', 'specularIntensity', 'thickness', 'reflectivity', 'toneMapped', 'fog', 'wireframe', 'colorWrite', 'alphaToCoverage', 'dithering'];
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap', 'alphaMap', 'envMap', 'clearcoatNormalMap', 'displacementMap', 'lightMap'];
function matKey(m) {
  const k = MAT_KEYS.map(n => m[n]);
  for (const n of ['color', 'emissive', 'sheenColor', 'specularColor']) k.push(m[n]?.getHexString?.());
  for (const n of TEX_KEYS) k.push(m[n]?.uuid);
  for (const n of ['normalScale', 'clearcoatNormalScale']) k.push(m[n] && m[n].x + ',' + m[n].y);
  k.push(JSON.stringify(m.defines || {}), m.name);
  return k.join('|');
}
export function dedupeMaterials(root, skip = new Set()) {
  const canon = new Map(); let n = 0;
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.isSkinnedMesh) return;
    const m = o.material;
    if (skip.has(m) || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || m.isShaderMaterial || m.userData.unique) return;
    const k = matKey(m);
    const c = canon.get(k);
    if (!c) canon.set(k, m); else if (c !== m) { o.material = c; n++; }
  });
  return n;
}
// flat/transparent decals and tiny alpha cards don't need to render into the shadow cascades
export function trimShadows(root, minR = 0.12) {
  let n = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const m = o.material, t = o.geometry.type;
    if (!(m.transparent || m.alphaTest > 0)) return; // opaque casters are handled by the depth proxies
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere.radius * o.getWorldScale(_ws).length() / 1.732;
    if ((m.transparent && !m.alphaTest) || ((t === 'PlaneGeometry' || t === 'ShapeGeometry') && !m.alphaTest && r < 4) || r < minR) { o.castShadow = false; n++; }
  });
  return n;
}
const _ws = new THREE.Vector3();

// ---- depth-only stand-ins: one merged mesh per root/chunk renders into the shadow cascades and the AO pre-pass, so the
// detailed many-material meshes only draw for shading.
// In colour passes the stand-in's vertex shader throws every vertex outside the clip volume, so it costs ~nothing there;
// the shadow pass swaps in its own depth material and the AO pre-pass uses an override material, so both see the mesh.
const proxyMat = side => new THREE.ShaderMaterial({ side, colorWrite: false, depthWrite: false,
  vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' });
const PROXY_F = proxyMat(THREE.FrontSide), PROXY_D = proxyMat(THREE.DoubleSide);
// userData.occluder: a see-through material that should still block (tinted car glass), so the AO pre-pass sees the pane
// rather than the cabin behind it and the cabin sits in shade
const proxySolid = x => x.userData.occluder || !(x.alphaTest > 0 || x.transparent || x.depthWrite === false || x.isShaderMaterial || x.colorWrite === false);
export function makeProxies(root, { local = false, chunk = 0, parent = root, skipDynamic = false, castersOnly = false } = {}) {
  root.updateMatrixWorld(true);
  const inv = local ? root.matrixWorld.clone().invert() : null, tmp = new THREE.Matrix4(), c = new THREE.Vector3(), groups = new Map();
  root.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.userData.keep || m.userData.proxy || !m.visible || (castersOnly && !m.castShadow)) return;
    for (let p = m.parent; p && p !== root; p = p.parent)
      if (p.visible === false || (skipDynamic && p.userData.dynamic)) return;
    const ms = Array.isArray(m.material) ? m.material : [m.material];
    if (!Array.isArray(m.material) && !proxySolid(m.material)) return;
    if (Array.isArray(m.material) && !m.material.some(proxySolid)) return; // multi-material: the opaque (and occluder) groups go in
    let k = (ms.some(x => x.side === THREE.DoubleSide) ? 'd' : 'f') + (m.geometry.index ? 'i' : 'n');
    if (chunk) {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      c.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld);
      k += Math.floor(c.z / chunk) + ':' + Math.floor(c.x / chunk);
    }
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  });
  const out = [];
  for (const [k, list] of groups) {
    const geos = list.map(m => {
      const s = m.geometry, g = new THREE.BufferGeometry();
      g.setAttribute('position', s.attributes.position.clone());
      if (s.attributes.normal) g.setAttribute('normal', s.attributes.normal.clone());
      const keep = Array.isArray(m.material) && s.groups.length ? s.groups.filter(gr => { const x = m.material[gr.materialIndex]; return x && proxySolid(x); }) : null;
      if (keep && keep.length < s.groups.length) { // copy just the opaque groups' triangles
        if (s.index) { const src = s.index.array, idx = []; for (const gr of keep) for (let i = gr.start; i < gr.start + gr.count; i++) idx.push(src[i]); g.setIndex(idx); }
        else { const idx = []; for (const gr of keep) for (let i = gr.start; i < gr.start + gr.count; i++) idx.push(i); g.setIndex(idx); }
      } else if (s.index) g.setIndex(s.index.clone());
      if (!s.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(local ? tmp.multiplyMatrices(inv, m.matrixWorld) : m.matrixWorld);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) { console.warn('proxy merge failed', k, list.length); continue; }
    const pm = new THREE.Mesh(merged, k[0] === 'd' ? PROXY_D : PROXY_F);
    pm.castShadow = true; pm.receiveShadow = false; pm.userData.proxy = true; pm.matrixAutoUpdate = false;
    // WebGLShadowMap uses its own depth material, and GTAO uses scene.overrideMaterial.
    // Skip the vertex workload for the color pass (including the six reflection-probe faces).
    pm.onBeforeRender = (_renderer, _scene, _camera, geometry, material) => {
      geometry.drawRange.count = material === pm.material ? 0 : Infinity;
    };
    pm.onAfterRender = (_renderer, _scene, _camera, geometry) => { geometry.drawRange.count = Infinity; };
    parent.add(pm); out.push(pm);
    for (const m of list) { m.castShadow = false; m.userData.noAO = true; }
  }
  return out;
}
