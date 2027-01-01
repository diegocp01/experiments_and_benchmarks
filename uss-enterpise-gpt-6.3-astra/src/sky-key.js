import { Vector3 } from 'three';
export const keyLight = { value: new Vector3(0.43, 0.911, 0.7).normalize() };
// The same airframe can be built with different stencils. A sparse
// fingerprint keeps an old bake away from newly lofted parts.
export function skyKey(g) {
  const xyz = g.attributes.position;
  let h = 8437;
  for (let i = 0; i < xyz.count; i += Math.ceil(xyz.count / 241)) {
    for (let j = 0; j < 3; j++) h = Math.imul(h ^ Math.round(xyz.array[i * 3 + j] * 10000), 16777619);
  }
  return xyz.count + '_' + (h >>> 0).toString(36);
}

export const lightingFields = new Map();
export function lightSkin(geo) {
  if (!lightingFields.size) return;
  const key = skyKey(geo),
    packed = lightingFields.get(key);
  if (!packed) return;
  const c = geo.attributes.color.array;
  // Denoise along mesh connectivity only. Never blur through a thin
  // wing, between adjacent pipes or onto an unrelated stencil island.
  const n = geo.attributes.position.count;
  const shade = new Float32Array(n),
    total = new Float32Array(n),
    weight = new Uint16Array(n);
  for (let i = 0; i < n; i++) shade[i] = ((packed[i >> 1] >> ((i & 1) * 4)) & 15) / 15;
  const triangles = geo.index.array;
  for (let j = 0; j < triangles.length; j += 3) {
    const a = triangles[j],
      b = triangles[j + 1],
      d = triangles[j + 2];
    total[a] += shade[b] + shade[d];
    weight[a] += 2;
    total[b] += shade[d] + shade[a];
    weight[b] += 2;
    total[d] += shade[a] + shade[b];
    weight[d] += 2;
  }
  for (let i = 0; i < n; i++) {
    const loss = weight[i] ? shade[i] * 0.52 + (0.48 * total[i]) / weight[i] : shade[i];
    const f = 1 - 0.81 * loss;
    c[i * 3] *= f;
    c[i * 3 + 1] *= f + 0.021 * loss;
    c[i * 3 + 2] *= f + 0.04 * loss;
  }
  geo.userData.skyKey = key;
}

// Each part uses its own bind-space vertex order. The field follows its
// owner through instancing, cloth bending, grip changes and head turns.
export function lightKit(group) {
  if (!lightingFields.size) return;
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.color || o.geometry.userData.cavities) return;
    const g = o.geometry;
    const key = 'kit:' + skyKey(g);
    const mask = lightingFields.get(key);
    if (!mask) return;
    const c = g.attributes.color.array;
    const skin = o.name.startsWith('Face');
    const amp = skin ? 0.68 : 0.86;
    for (let i = 0; i < mask.length; i++) {
      const loss = amp * Math.min(0.93, mask[i] / 31);
      c[3 * i] *= 1 - loss * (skin ? 0.89 : 1);
      c[3 * i + 1] *= 1 - loss * 0.981;
      c[3 * i + 2] *= 1 - loss * 0.924;
    }
    g.userData.cavities = key;
  });
}
