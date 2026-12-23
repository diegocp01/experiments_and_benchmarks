// @ts-nocheck
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as MS } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
/**
 * Who sees an object: every camera, only the main picture, or only the small helper pictures (mirrors, live reflections, television). Near detail goes to
 * the main picture, a plain version of the same thing to the helpers. The shadow layers (SunShadow.ts) are separate and stay as they are.
 */
export const SEE = { ALL: 1 << 0, MAIN: 1 << 9, SIDE: 1 << 10 } as const; const WHO = SEE.ALL | SEE.MAIN | SEE.SIDE;
export const see = (o: THREE.Object3D, who: number) => { o.layers.mask = (o.layers.mask & ~WHO) | who; };
/** what mirrors, reflections and television look at */
export const helperEyes = (c: THREE.Camera) => { c.layers.mask = SEE.ALL | SEE.SIDE; };

/**
 * One light geometry that stands in for detailed skinned parts where only their outline matters: in shadow maps. Points in the same place are joined, then
 * the shape is reduced to `keep` of its triangles as long as nothing moves further than `err` metres.
 */
export async function caster(parts: THREE.BufferGeometry[], keep: number, err: number): Promise<THREE.BufferGeometry> {
  await MS.ready; const P: number[] = [], J: number[] = [], W: number[] = [], I: number[] = [];
  for (const g of parts) {
    const p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight, n = p.count, x = new Float32Array(n * 3), key = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { x[i * 3] = p.getX(i); x[i * 3 + 1] = p.getY(i); x[i * 3 + 2] = p.getZ(i); /* parts of different bones that touch stay apart */ key[i * 3] = x[i * 3] + (w.getX(i) > .99 ? j.getX(i) * 16 : 0); key[i * 3 + 1] = x[i * 3 + 1]; key[i * 3 + 2] = x[i * 3 + 2]; }
    const re = MS.generatePositionRemap(key, 3), src = g.index ? g.index.array : null, m = src ? src.length : n; let tri = new Uint32Array(m), q = 0; for (let i = 0; i < m; i += 3) { const a = re[src ? src[i] : i], b = re[src ? src[i + 1] : i + 1], c = re[src ? src[i + 2] : i + 2]; if (a === b || b === c || a === c) continue; tri[q++] = a; tri[q++] = b; tri[q++] = c; } tri = tri.slice(0, q);
    if (keep < 1 && q > 300) tri = MS.simplify(tri, x, 3, Math.max(3, Math.floor((q * keep) / 3) * 3), err, ['ErrorAbsolute', 'Prune'])[0]; const to = new Map<number, number>(); for (const v of tri) { let k = to.get(v); if (k === undefined) { to.set(v, (k = P.length / 3)); P.push(x[v * 3], x[v * 3 + 1], x[v * 3 + 2]); J.push(j.getX(v), j.getY(v), j.getZ(v), j.getW(v)); W.push(w.getX(v) * 255, w.getY(v) * 255, w.getZ(v) * 255, w.getW(v) * 255); } I.push(k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(W.map(Math.round)), 4, true)); g.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.computeBoundingSphere(); g.boundingSphere!.radius += .4; return g;
}
