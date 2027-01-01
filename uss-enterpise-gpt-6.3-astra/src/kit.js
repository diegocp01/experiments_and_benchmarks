import * as T from 'three';
export const V = T.Vector3,
  rad = Math.PI / 180,
  clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)),
  mix = (a, b, f) => a + (b - a) * f;
export function rand(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
export function map(ctx, aniso = 8) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
export function mesh(g, m, x = 0, y = 0, z = 0) {
  const a = new T.Mesh(g, m);
  a.position.set(x, y, z);
  return a;
}
const boxGeo = new T.BoxGeometry(),
  pipeGeo = new T.CylinderGeometry(1, 1, 1, 8),
  tubeGeo = new T.CylinderGeometry(1, 1, 1, 24),
  ballGeo = new T.SphereGeometry(1, 14, 10);
const up = new V(0, 1, 0);
// Preserve metre-space vertex positions as floats. Linear colour and normals
// can use normalized 16-bit values even for the dark areas of a metal surface.
export function compact3(values, signed = false) {
  const a = signed ? new Int16Array(values.length) : new Uint16Array(values.length);
  const k = signed ? 32767 : 65535;
  for (let i = 0; i < a.length; i++) a[i] = Math.round(k * clamp(values[i], signed ? -1 : 0, 1));
  return new T.BufferAttribute(a, 3, true);
}
export class Batch {
  constructor() {
    this.chunks = [];
    this.newChunk();
  }
  newChunk() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  add(geo, col, matrix) {
    const xyz = geo.attributes.position,
      n = geo.attributes.normal,
      colors = geo.attributes.color;
    const color = new T.Color(col),
      off = this.p.length / 3,
      normal = new T.Matrix3().getNormalMatrix(matrix),
      v = new V();
    for (let j = 0; j < xyz.count; j++) {
      v.fromBufferAttribute(xyz, j).applyMatrix4(matrix);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, j).applyMatrix3(normal).normalize();
      this.n.push(v.x, v.y, v.z);
      if (colors) this.c.push(colors.getX(j) * color.r, colors.getY(j) * color.g, colors.getZ(j) * color.b);
      else this.c.push(color.r, color.g, color.b);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(off + geo.index.getX(k));
    else for (let j = 0; j < xyz.count; j++) this.i.push(off + j);
    if (this.p.length > 500000) this.flush();
  }
  flush() {
    if (!this.p.length) return;
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', compact3(this.n, true));
    g.setAttribute('color', compact3(this.c));
    g.setIndex(this.i);
    this.chunks.push(g);
    this.newChunk();
  }
  finish(parent, options = {}) {
    this.flush();
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.14,
      side: T.DoubleSide,
      ...options,
    });
    for (const g of this.chunks) {
      const a = mesh(g, mat);
      a.castShadow = a.receiveShadow = true;
      parent.add(a);
    }
    return mat;
  }
  part(g, col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    this.add(
      g,
      col,
      new T.Matrix4().compose(
        new V(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
        new V(w, h, d),
      ),
    );
  }
  box(...a) {
    this.part(boxGeo, ...a);
  }
  ball(...a) {
    this.part(ballGeo, ...a);
  }
  cyl(col, x, y, z, r, h, rx = 0, rz = 0) {
    this.part(tubeGeo, col, x, y, z, r, h, r, rx, 0, rz);
  }
  rod(col, r, start, end, fine = false) {
    const a = new V(...start),
      b = new V(...end),
      v = b.clone().sub(a);
    this.add(
      fine ? tubeGeo : pipeGeo,
      col,
      new T.Matrix4().compose(
        a.lerp(b, 0.5),
        new T.Quaternion().setFromUnitVectors(up, v.clone().normalize()),
        new V(r, v.length(), r),
      ),
    );
  }
}
export function poly(points, indices) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function plank(coords, y, depth) {
  const shape = new T.Shape(coords.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y - depth, 0);
  return g;
}
export function instanced(parent, g, m, matrices, shadow = true) {
  if (!matrices.length) return;
  const group = new T.InstancedMesh(g, m, matrices.length);
  matrices.forEach((matrix, j) => group.setMatrixAt(j, matrix));
  group.castShadow = shadow;
  group.receiveShadow = true;
  parent.add(group);
  return group;
}
