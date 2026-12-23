import * as THREE from 'three/webgpu';
/** Albedo, roughness, metalness and the material each glTF slot is merged into. `x` is the slot specific fourth channel (clearcoat for carbon). */
export const SLOTS: Record<string, { to: string; c?: string | [number, number, number]; r: number; m: number; x?: number }> = {
  carbon_matte: { to: 'carbon', r: .46, m: 0, x: .22 }, carbon_gloss: { to: 'carbon', r: .34, m: 0, x: 1 }, rubber: { to: 'uber', c: [.021, .021, .022], r: .74, m: 0 }, foam: { to: 'foam', c: [.021, .021, .024], r: .9, m: 0 }, metal_bright: { to: 'uber', c: [.72, .71, .69], r: .27, m: 1 },
  anodised: { to: 'uber', r: .32, m: 1 }, plastic_black: { to: 'uber', c: [.021, .021, .023], r: .44, m: 0 }, label_radio: { to: 'uber', c: [.62, .60, .55], r: .5, m: 0 }, plastic: { to: 'uber', r: .40, m: 0 }, suede: { to: 'suede', c: [.030, .028, .034], r: .95, m: 0 }, belt: { to: 'belt', c: [.03, .03, .035], r: .62, m: 0 },
  halo: { to: 'halo', c: [.0165, .0165, .0185], r: .46, m: 0 }, titanium: { to: 'uber', c: [.46, .44, .41], r: .36, m: 1 }, silicone_grip: { to: 'grip', c: [.030, .030, .034], r: .52, m: 0 }, screen: { to: 'screen', r: .08, m: 0 }, screen_glass: { to: 'screen', r: .08, m: 0 }, led: { to: 'led', r: .3, m: 0 }, led_flag: { to: 'led', r: .3, m: 0 }, visor_tab: { to: 'uber', r: .3, m: 0 }, helmet_paint: { to: 'helmet_paint', r: .4, m: 0 }, visor: { to: 'visor', r: .1, m: 1 },
};
export interface Piece { geo: THREE.BufferGeometry; slot: string; matrix: THREE.Matrix4; bone: number; led?: number }
const n3 = new THREE.Matrix3(), v = new THREE.Vector3();
/** merge pieces that share a runtime material into one rigidly skinned geometry (car frame) */
export function mergePieces(ps: Piece[], skinned: boolean, wantLabels: boolean) {
  let nv = 0, ni = 0; for (const p of ps) { nv += p.geo.attributes.position.count; ni += p.geo.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), uv = new Float32Array(nv * 2), uv1 = new Float32Array(nv * 2), col = new Uint8Array(nv * 4), prm = new Uint8Array(nv * 4), led = new Float32Array(nv), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), idx = new Uint32Array(ni); let o = 0, k = 0;
  const enc = (x: number) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, x))));
  for (const p of ps) {
    const a = p.geo.attributes as any, s: any = SLOTS[p.slot] || { r: .6, m: 0, c: [.2, .2, .2] }, n = a.position.count, c = a.color, u = a.uv, l = a.uv1, ao = a._ao; n3.getNormalMatrix(p.matrix); const c0 = (s.c as number[]) || [.5, .5, .5];
    for (let i = 0; i < n; i++) {
      const j = o + i; v.fromBufferAttribute(a.position, i).applyMatrix4(p.matrix); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z; v.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize(); nor[j * 4] = Math.round(v.x * 32767); nor[j * 4 + 1] = Math.round(v.y * 32767); nor[j * 4 + 2] = Math.round(v.z * 32767);
      if (u) { uv[j * 2] = u.getX(i); uv[j * 2 + 1] = u.getY(i); } if (l) { uv1[j * 2] = l.getX(i); uv1[j * 2 + 1] = l.getY(i); } else uv1[j * 2] = -1;
      // colours are stored as square roots: 8 bits are then enough for very dark albedos
      col[j * 4] = enc(c ? c.getX(i) : c0[0]); col[j * 4 + 1] = enc(c ? c.getY(i) : c0[1]); col[j * 4 + 2] = enc(c ? c.getZ(i) : c0[2]); col[j * 4 + 3] = 255; prm[j * 4] = s.r * 255; prm[j * 4 + 1] = s.m * 255; prm[j * 4 + 2] = Math.round(255 * (ao ? ao.getX(i) : 1)); prm[j * 4 + 3] = (s.x ?? 0) * 255; led[j] = p.led ?? 0; si[j * 4] = p.bone; sw[j * 4] = 255;
    }
    const ix = p.geo.index!; for (let i = 0; i < ix.count; i++) idx[k + i] = ix.getX(i) + o; k += ix.count; o += n;
  }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('col', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('prm', new THREE.BufferAttribute(prm, 4, true));
  if (wantLabels) g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); if (ps.some((p) => p.led !== undefined)) g.setAttribute('led', new THREE.BufferAttribute(led, 1)); if (skinned) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); }
  return g;
}
/** any smooth unit tangent will do: it only carries the rest-pose frame through the skinning */
export function addTangents(g: THREE.BufferGeometry) { const n = g.attributes.normal, t = new Int8Array(n.count * 4), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { a.fromBufferAttribute(n as any, i).normalize(); b.set(0, 0, 1); if (Math.abs(a.z) > .8) b.set(1, 0, 0); b.addScaledVector(a, -b.dot(a)).normalize(); t[i * 4] = b.x * 127; t[i * 4 + 1] = b.y * 127; t[i * 4 + 2] = b.z * 127; t[i * 4 + 3] = 127; } g.setAttribute('tangent', new THREE.BufferAttribute(t, 4, true)); }
export function renameAttr(g: THREE.BufferGeometry, from: string, to: string) { const a = g.getAttribute(from); if (a) { g.setAttribute(to, a); g.deleteAttribute(from); } }
