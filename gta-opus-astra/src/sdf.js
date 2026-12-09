// Signed-distance modelling + naive surface nets mesher (organic shapes: people, dog).
// Layers are unioned (min); each layer is a smooth union of groups, each group a smooth union of primitives.
// No three.js dependency: this module also runs inside Web Workers.

export const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

// Euler XYZ rotation -> column-major 3x3 (columns of R); d() applies R^T to go world -> local
function rotEls(rot) {
  if (!rot) return null;
  const a = Math.cos(rot[0]), b = Math.sin(rot[0]), c = Math.cos(rot[1]), d = Math.sin(rot[1]), e = Math.cos(rot[2]), f = Math.sin(rot[2]);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  return [c * e, af + be * d, bf - ae * d, -c * f, ae - bf * d, be + af * d, d, -b * c, a * c];
}

export class Capsule {
  constructor(a, b, r1, r2 = r1, bone = null) {
    this.ax = a[0]; this.ay = a[1]; this.az = a[2];
    this.bx = b[0] - a[0]; this.by = b[1] - a[1]; this.bz = b[2] - a[2];
    const l2 = this.bx * this.bx + this.by * this.by + this.bz * this.bz;
    this.il2 = l2 > 0 ? 1 / l2 : 0; this.r1 = r1; this.r2 = r2; this.bone = bone;
    const R = Math.max(r1, r2);
    this.min = [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R];
    this.max = [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R];
  }
  d(x, y, z) {
    const px = x - this.ax, py = y - this.ay, pz = z - this.az;
    let h = (px * this.bx + py * this.by + pz * this.bz) * this.il2; h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - this.bx * h, dy = py - this.by * h, dz = pz - this.bz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (this.r1 + (this.r2 - this.r1) * h);
  }
}
export class Ellipsoid {
  constructor(c, r, rot = null, bone = null) {
    this.cx = c[0]; this.cy = c[1]; this.cz = c[2]; this.rx = r[0]; this.ry = r[1]; this.rz = r[2];
    this.m = rotEls(rot); this.bone = bone;
    const R = Math.max(r[0], r[1], r[2]);
    this.min = [c[0] - R, c[1] - R, c[2] - R]; this.max = [c[0] + R, c[1] + R, c[2] + R];
  }
  d(x, y, z) {
    let px = x - this.cx, py = y - this.cy, pz = z - this.cz;
    const m = this.m;
    if (m) { const lx = m[0] * px + m[1] * py + m[2] * pz, ly = m[3] * px + m[4] * py + m[5] * pz, lz = m[6] * px + m[7] * py + m[8] * pz; px = lx; py = ly; pz = lz; }
    const ax = px / this.rx, ay = py / this.ry, az = pz / this.rz;
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / this.rx, by = ay / this.ry, bz = az / this.rz;
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(this.rx, this.ry, this.rz);
  }
}
export class RBox {
  constructor(c, half, r, rot = null, bone = null) {
    this.cx = c[0]; this.cy = c[1]; this.cz = c[2]; this.hx = half[0]; this.hy = half[1]; this.hz = half[2]; this.r = r;
    this.m = rotEls(rot); this.bone = bone;
    const R = Math.hypot(half[0], half[1], half[2]);
    this.min = [c[0] - R, c[1] - R, c[2] - R]; this.max = [c[0] + R, c[1] + R, c[2] + R];
  }
  d(x, y, z) {
    let px = x - this.cx, py = y - this.cy, pz = z - this.cz;
    const m = this.m;
    if (m) { const lx = m[0] * px + m[1] * py + m[2] * pz, ly = m[3] * px + m[4] * py + m[5] * pz, lz = m[6] * px + m[7] * py + m[8] * pz; px = lx; py = ly; pz = lz; }
    const qx = Math.abs(px) - this.hx + this.r, qy = Math.abs(py) - this.hy + this.r, qz = Math.abs(pz) - this.hz + this.r;
    const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - this.r;
  }
}
export const sphere = (c, r, bone = null) => new Ellipsoid(c, [r, r, r], null, bone);
// torus lying in its local xz plane
export class Torus {
  constructor(c, R, r, rot = null) {
    this.cx = c[0]; this.cy = c[1]; this.cz = c[2]; this.R = R; this.r = r; this.m = rotEls(rot);
    const E = R + r; this.min = [c[0] - E, c[1] - E, c[2] - E]; this.max = [c[0] + E, c[1] + E, c[2] + E];
  }
  d(x, y, z) {
    let px = x - this.cx, py = y - this.cy, pz = z - this.cz;
    const m = this.m;
    if (m) { const lx = m[0] * px + m[1] * py + m[2] * pz, ly = m[3] * px + m[4] * py + m[5] * pz, lz = m[6] * px + m[7] * py + m[8] * pz; px = lx; py = ly; pz = lz; }
    const q = Math.sqrt(px * px + pz * pz) - this.R;
    return Math.sqrt(q * q + py * py) - this.r;
  }
}

export class Layer {
  // disp(x, y, z): optional surface displacement (+ = outward, metres; cloth folds), amp = its largest magnitude
  constructor(region, { blend = 0.01, offset = 0, clip = null, priority = 0, disp = null, amp = 0 } = {}) {
    Object.assign(this, { region, blend, offset, clip, priority, disp, amp }); this.groups = []; this.carves = [];
  }
  // join: blend radius this group is unioned into the layer with (default the layer's blend; smaller keeps a feature's edges)
  group(prims, k = 0.02, clip = null, join = null) {
    const pad = k + 0.012 + Math.max(0, this.offset) + this.amp;
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (const p of prims) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p.min[i] - pad); max[i] = Math.max(max[i], p.max[i] + pad); }
    this.groups.push({ prims, k, clip, min, max, lb: pad - k * 0.25, join: join ?? this.blend });
    if (!this.bmin) { this.bmin = [1e9, 1e9, 1e9]; this.bmax = [-1e9, -1e9, -1e9]; }
    for (let i = 0; i < 3; i++) { this.bmin[i] = Math.min(this.bmin[i], min[i]); this.bmax[i] = Math.max(this.bmax[i], max[i]); }
    return this;
  }
  carve(p, k = 0.01) { this.carves.push({ p, k }); return this; }
  // cheap lower bound of d(): distance to the padded layer box
  lb(x, y, z) {
    if (!this.bmin) return 1e9;
    const ex = Math.max(this.bmin[0] - x, 0, x - this.bmax[0]), ey = Math.max(this.bmin[1] - y, 0, y - this.bmax[1]), ez = Math.max(this.bmin[2] - z, 0, z - this.bmax[2]);
    return Math.sqrt(ex * ex + ey * ey + ez * ez);
  }
  d(x, y, z) {
    let d = 1e9;
    for (const g of this.groups) {
      const ex = Math.max(g.min[0] - x, 0, x - g.max[0]), ey = Math.max(g.min[1] - y, 0, y - g.max[1]), ez = Math.max(g.min[2] - z, 0, z - g.max[2]);
      let gd;
      if (ex > 0 || ey > 0 || ez > 0) gd = Math.sqrt(ex * ex + ey * ey + ez * ez) + g.lb; // lower bound of the true distance
      else {
        gd = 1e9; const ps = g.prims;
        for (let i = 0; i < ps.length; i++) gd = smin(gd, ps[i].d(x, y, z), g.k);
        if (g.clip) gd = Math.max(gd, g.clip(x, y, z));
      }
      d = smin(d, gd, g.join);
    }
    for (const c of this.carves) d = smax(d, -c.p.d(x, y, z), c.k);
    if (this.clip) d = Math.max(d, this.clip(x, y, z));
    d -= this.offset;
    if (this.disp && d < 0.04 && d > -0.04) d -= this.disp(x, y, z);   // only near the surface: far samples just bound it
    return d;
  }
}

export class SdfModel {
  constructor() { this.layers = []; }
  add(l) { this.layers.push(l); return l; }
  d(x, y, z) {
    let d = 1e9;
    // a layer can be skipped when the point is outside its padded box and that box is no closer than the best so far.
    // Inside the box (lb 0) it can only be skipped once the point is well inside another layer: just under a thin
    // garment the skin already reads negative, but the garment's own (more negative) value is what the gradient normals
    // and the surface projection need there, or tight cloth (leggings, socks, crop tops) shades as a field of facets
    for (const L of this.layers) { const lb = L.lb(x, y, z); if (lb >= d && (lb > 0 || d < -0.03)) continue; const v = L.d(x, y, z); if (v < d) d = v; }
    return d;
  }
  region(x, y, z) {
    let best = 1e9, reg = 0;
    for (let i = 0; i < this.layers.length; i++) {
      const L = this.layers[i], pr = L.priority * 2e-4;
      const lb = L.lb(x, y, z); if (lb > 0 && lb - pr >= best) continue;
      const v = L.d(x, y, z) - pr; if (v < best) { best = v; reg = i; }
    }
    return reg;
  }
}

// Mesh an SdfModel inside [bmin,bmax] at cell size h. skin = { prims: [{p, bone}], nBones } (optional)
export function meshModel(model, bmin, bmax, h, skin = null) {
  const ox = bmin[0], oy = bmin[1], oz = bmin[2];
  const nx = Math.ceil((bmax[0] - ox) / h), ny = Math.ceil((bmax[1] - oy) / h), nz = Math.ceil((bmax[2] - oz) / h);
  const NX = nx + 1, NY = ny + 1, NZ = nz + 1, sy = NX, sz = NX * NY;
  const f = new Float32Array(NX * NY * NZ), st = new Uint8Array(NX * NY * NZ); // st: 0 unset, 1 interpolated, 2 exact
  const ev = (i, j, k) => { const p = i + sy * j + sz * k; if (st[p] !== 2) { f[p] = model.d(ox + i * h, oy + j * h, oz + k * h); st[p] = 2; } return f[p]; };
  const fill = (i0, j0, k0, i1, j1, k1, c) => { // trilinear fill of non-exact points from 8 corner values
    for (let k = k0; k <= k1; k++) { const tz = (k - k0) / (k1 - k0);
      for (let j = j0; j <= j1; j++) { const ty = (j - j0) / (j1 - j0);
        for (let i = i0; i <= i1; i++) {
          const p = i + sy * j + sz * k; if (st[p]) continue;
          const tx = (i - i0) / (i1 - i0);
          const a = c[0] + (c[1] - c[0]) * tx, b = c[2] + (c[3] - c[2]) * tx, cc = c[4] + (c[5] - c[4]) * tx, d = c[6] + (c[7] - c[6]) * tx;
          const e = a + (b - a) * ty, g = cc + (d - cc) * ty; f[p] = e + (g - e) * tz; st[p] = 1;
        } } }
  };
  const corners = (i0, j0, k0, i1, j1, k1, c) => {
    c[0] = ev(i0, j0, k0); c[1] = ev(i1, j0, k0); c[2] = ev(i0, j1, k0); c[3] = ev(i1, j1, k0);
    c[4] = ev(i0, j0, k1); c[5] = ev(i1, j0, k1); c[6] = ev(i0, j1, k1); c[7] = ev(i1, j1, k1);
    let m = 1e9; for (let q = 0; q < 8; q++) { const a = Math.abs(c[q]); if (a < m) m = a; } return m;
  };
  // 4h blocks -> 2h sub-blocks -> exact samples, refining only where the surface can be (|d| below the block diagonal)
  const B = 4, c8 = new Float64Array(8), s8 = new Float64Array(8);
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(i0 + B, nx), j1 = Math.min(j0 + B, ny), k1 = Math.min(k0 + B, nz);
    const diag = h * Math.sqrt((i1 - i0) ** 2 + (j1 - j0) ** 2 + (k1 - k0) ** 2) * 1.08;
    if (corners(i0, j0, k0, i1, j1, k1, c8) >= diag) { fill(i0, j0, k0, i1, j1, k1, c8); continue; }
    for (let sk = k0; sk < k1; sk += 2) for (let sj = j0; sj < j1; sj += 2) for (let si = i0; si < i1; si += 2) {
      const a1 = Math.min(si + 2, i1), b1 = Math.min(sj + 2, j1), e1 = Math.min(sk + 2, k1);
      const sd = h * Math.sqrt((a1 - si) ** 2 + (b1 - sj) ** 2 + (e1 - sk) ** 2) * 1.08;
      if (corners(si, sj, sk, a1, b1, e1, s8) >= sd) { fill(si, sj, sk, a1, b1, e1, s8); continue; }
      for (let k = sk; k <= e1; k++) for (let j = sj; j <= b1; j++) for (let i = si; i <= a1; i++) ev(i, j, k);
    }
  }
  // surface nets: one vertex per sign-changing cell
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const P = [];
  const off = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz];
  const CXYZ = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float64Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const base = i + j * sy + k * sz; let neg = 0;
    for (let c = 0; c < 8; c++) { const v = f[base + off[c]]; cv[c] = v; if (v < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let ax = 0, ay = 0, az = 0, n = 0;
    for (let e = 0; e < 12; e++) {
      const a = E[e][0], b = E[e][1], va = cv[a], vb = cv[b];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb), A = CXYZ[a], Bc = CXYZ[b];
      ax += A[0] + (Bc[0] - A[0]) * t; ay += A[1] + (Bc[1] - A[1]) * t; az += A[2] + (Bc[2] - A[2]) * t; n++;
    }
    cellVert[i + nx * (j + ny * k)] = P.length / 3;
    P.push(ox + (i + ax / n) * h, oy + (j + ay / n) * h, oz + (k + az / n) * h);
  }
  const tris = [];
  const cell = (i, j, k) => cellVert[i + nx * (j + ny * k)];
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; tris.push(a, b, c, a, c, d); };
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const p = i + j * sy + k * sz, s0 = f[p] < 0;
    if (i < nx && j > 0 && j < ny && k > 0 && k < nz && s0 !== (f[p + 1] < 0)) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k));
    if (j < ny && i > 0 && i < nx && k > 0 && k < nz && s0 !== (f[p + sy] < 0)) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1));
    if (k < nz && i > 0 && i < nx && j > 0 && j < ny && s0 !== (f[p + sz] < 0)) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k));
  }
  // project to surface, gradient normals, regions, skin weights
  const nv = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(nv * 3), reg = new Uint8Array(nv);
  const e = h * 0.3;
  for (let v = 0; v < nv; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const d = model.d(x, y, z);
    const a = model.d(x + e, y - e, z - e), b = model.d(x - e, y - e, z + e), c = model.d(x - e, y + e, z - e), q = model.d(x + e, y + e, z + e);
    const gx = a - b - c + q, gy = -a - b + c + q, gz = -a + b - c + q;
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const nxv = gx / gl, nyv = gy / gl, nzv = gz / gl;
    if (Math.abs(d) < h) { x -= d * nxv; y -= d * nyv; z -= d * nzv; }
    nor[v * 3] = nxv; nor[v * 3 + 1] = nyv; nor[v * 3 + 2] = nzv;
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    reg[v] = model.region(x, y, z);
  }
  // fix winding against normals
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const cx_ = uy * wz - uz * wy, cy_ = uz * wx - ux * wz, cz_ = ux * wy - uy * wx;
    const nx_ = nor[a] + nor[b] + nor[c], ny_ = nor[a + 1] + nor[b + 1] + nor[c + 1], nz_ = nor[a + 2] + nor[b + 2] + nor[c + 2];
    if (cx_ * nx_ + cy_ * ny_ + cz_ * nz_ < 0) { const tmp = tris[t + 1]; tris[t + 1] = tris[t + 2]; tris[t + 2] = tmp; }
  }
  let skinIndex = null, skinWeight = null;
  if (skin) {
    skinIndex = new Uint16Array(nv * 4); skinWeight = new Float32Array(nv * 4);
    const bd = new Float32Array(skin.nBones);
    for (let v = 0; v < nv; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      bd.fill(1e9);
      for (const sp of skin.prims) { const d = sp.p.d(x, y, z); if (d < bd[sp.bone]) bd[sp.bone] = d; }
      const best = [];
      for (let b = 0; b < skin.nBones; b++) if (bd[b] < 1e8) best.push([b, 1 / Math.pow(Math.max(bd[b], 0) + 0.02, 3)]);
      best.sort((p, q) => q[1] - p[1]);
      let tot = 0; for (let i = 0; i < 4 && i < best.length; i++) tot += best[i][1];
      for (let i = 0; i < 4; i++) { if (i < best.length) { skinIndex[v * 4 + i] = best[i][0]; skinWeight[v * 4 + i] = best[i][1] / tot; } }
    }
  }
  return { pos, nor, reg, tris, skinIndex, skinWeight, nLayers: model.layers.length };
}

// split mesh data by layer region name, appending into acc[name] = {pos, nor, uv, si, sw, idx} (plain arrays).
// Triangles that straddle two materials are cut along the boundary where the two layers' distances are equal, so hems,
// cuffs, hairlines and shoe edges come out as clean lines instead of the zig-zag of whole surface-net triangles.
export function splitByRegion(m, layers, acc = {}) {
  const P = Array.from(m.pos), N = Array.from(m.nor), R = Array.from(m.reg);
  const SI = m.skinIndex ? Array.from(m.skinIndex) : null, SW = m.skinWeight ? Array.from(m.skinWeight) : null;
  const fd = (L, x, y, z) => layers[L].d(x, y, z) - layers[L].priority * 2e-4;
  const diff = (ra, rb, t, a, b) => {
    const x = P[a * 3] + (P[b * 3] - P[a * 3]) * t, y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t, z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t;
    return fd(ra, x, y, z) - fd(rb, x, y, z);
  };
  const newVert = (a, b, t) => {
    const v = P.length / 3;
    for (let k = 0; k < 3; k++) P.push(P[a * 3 + k] + (P[b * 3 + k] - P[a * 3 + k]) * t);
    let nx = N[a * 3] * (1 - t) + N[b * 3] * t, ny = N[a * 3 + 1] * (1 - t) + N[b * 3 + 1] * t, nz = N[a * 3 + 2] * (1 - t) + N[b * 3 + 2] * t;
    const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
    R.push(R[a]);
    if (SI) { // merge the two 4-bone sets, keep the strongest four
      const w = new Map();
      for (let i = 0; i < 4; i++) { const ba = SI[a * 4 + i], wa = SW[a * 4 + i] * (1 - t); if (wa > 0) w.set(ba, (w.get(ba) || 0) + wa); const bb = SI[b * 4 + i], wb = SW[b * 4 + i] * t; if (wb > 0) w.set(bb, (w.get(bb) || 0) + wb); }
      const best = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4); let tot = 0; for (const e of best) tot += e[1];
      for (let i = 0; i < 4; i++) { SI.push(i < best.length ? best[i][0] : 0); SW.push(i < best.length ? best[i][1] / (tot || 1) : 0); }
    }
    return v;
  };
  const cut = new Map();
  const crossing = (a, b) => { // vertex on edge a-b where the regions of a and b meet
    const key = a < b ? a * 4194304 + b : b * 4194304 + a;
    let v = cut.get(key); if (v !== undefined) return v;
    const ra = R[a], rb = R[b];
    let t0 = 0, t1 = 1, f0 = diff(ra, rb, 0, a, b), f1 = diff(ra, rb, 1, a, b), t = 0.5;
    if (f0 < 0 && f1 > 0) { // regula falsi with bisection fallback
      for (let it = 0; it < 6; it++) {
        t = t0 + (t1 - t0) * f0 / (f0 - f1); if (!(t > t0 + 1e-3 && t < t1 - 1e-3)) t = (t0 + t1) / 2;
        const f = diff(ra, rb, t, a, b); if (f < 0) { t0 = t; f0 = f; } else { t1 = t; f1 = f; }
      }
    }
    t = Math.min(0.97, Math.max(0.03, t));
    v = a < b ? newVert(a, b, t) : newVert(b, a, 1 - t);
    cut.set(key, v); return v;
  };
  const byReg = new Map();
  const put = (r, a, b, c) => { let l = byReg.get(r); if (!l) byReg.set(r, (l = [])); l.push(a, b, c); };
  for (let t = 0; t < m.tris.length; t += 3) {
    const a = m.tris[t], b = m.tris[t + 1], c = m.tris[t + 2];
    const ra = R[a], rb = R[b], rc = R[c];
    if (ra === rb && rb === rc) { put(ra, a, b, c); continue; }
    if (ra !== rb && rb !== rc && ra !== rc) { // three materials meet: fan around the centroid
      const g = P.length / 3;
      for (let k = 0; k < 3; k++) P.push((P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3);
      let nx = N[a * 3] + N[b * 3] + N[c * 3], ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
      const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); R.push(ra);
      if (SI) for (let i = 0; i < 4; i++) { SI.push(SI[a * 4 + i]); SW.push(SW[a * 4 + i]); }
      const ab = crossing(a, b), bc = crossing(b, c), ca = crossing(c, a);
      put(ra, a, ab, g); put(ra, a, g, ca); put(rb, b, bc, g); put(rb, b, g, ab); put(rc, c, ca, g); put(rc, c, g, bc);
      continue;
    }
    // two materials: rotate so the odd vertex comes first (winding preserved)
    let o, p, q;
    if (ra === rb) { o = c; p = a; q = b; } else if (rb === rc) { o = a; p = b; q = c; } else { o = b; p = c; q = a; }
    const xp = crossing(o, p), xq = crossing(q, o);
    put(R[o], o, xp, xq);
    put(R[p], xp, p, q); put(R[p], xp, q, xq);
  }
  for (const [r, idx] of byReg) {
    const name = layers[r].region;
    const o = acc[name] || (acc[name] = { pos: [], nor: [], uv: [], si: [], sw: [], idx: [] });
    // cylindrical u wraps at the back centre line: triangles that straddle it get their own copies of the low-u corners
    // shifted by +1 (all person textures repeat in u), so the whole texture is not squeezed into a thin strip there
    const remap = new Map(), base = o.pos.length / 3, uOf = v => Math.atan2(P[v * 3], P[v * 3 + 2]) / (Math.PI * 2) + 0.5;
    const vert = (v, wrap) => {
      const key = wrap ? -1 - v : v;
      let k = remap.get(key);
      if (k === undefined) {
        k = base + remap.size; remap.set(key, k);
        o.pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); o.nor.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
        o.uv.push(uOf(v) + (wrap ? 1 : 0), P[v * 3 + 1]);
        if (SI) for (let i = 0; i < 4; i++) { o.si.push(SI[v * 4 + i]); o.sw.push(SW[v * 4 + i]); }
      }
      return k;
    };
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2], ua = uOf(a), ub = uOf(b), uc = uOf(c);
      const seam = Math.max(ua, ub, uc) - Math.min(ua, ub, uc) > 0.5;
      o.idx.push(vert(a, seam && ua < 0.5), vert(b, seam && ub < 0.5), vert(c, seam && uc < 0.5));
    }
  }
  return acc;
}
// plain arrays -> typed arrays (transferable)
export function finalize(acc) {
  const out = {};
  for (const [name, o] of Object.entries(acc)) {
    if (!o.idx.length) continue;
    out[name] = {
      pos: new Float32Array(o.pos), nor: new Float32Array(o.nor), uv: new Float32Array(o.uv),
      si: o.si.length ? new Uint16Array(o.si) : null, sw: o.sw.length ? new Float32Array(o.sw) : null,
      idx: new Uint32Array(o.idx),
    };
  }
  return out;
}
