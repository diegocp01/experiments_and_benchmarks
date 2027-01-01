import { Ray, Vector3 } from 'three';
import { count, data } from './head-data.js';

// Quantised, head-local millimetres. Unsigned chart coordinates occupy
// the last two slots in each record. Eyes and fabric remain articulated.
const buffer = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
const shape = new Int16Array(buffer, 0, count * 14);
const faces = new Uint16Array(buffer, count * 28);
const { abs, sin, exp, min, max } = Math;
const sat = (x) => max(0, min(1, x));
const gauss = (x, r) => exp(-(x * x) / (r * r));

export function portrait(batch, base, seed, rand, jaw, clearLens) {
  const tile = [2, 1, 0, 3, 1, 0, 1, 2][seed % 8];
  const a = tile === 2 ? 0.67 + 0.23 * rand(2) : 0.08 + 0.07 * rand(6);
  const b = tile === 1 ? 0.74 + 0.19 * rand(7) : 0.1 + 0.095 * rand(32);
  const age = tile === 3 ? 0.34 + 0.11 * rand(17) : 0.09 + 0.087 * rand(87);

  const { p, c, idx, lid, features, uv, identity } = batch.chart();
  const start = p.length / 3;
  for (let i = 0; i < count; i++) {
    const k = i * 14;
    const axis = (j) => (shape[j] + a * shape[j + 3] + b * shape[j + 6] + age * shape[j + 9]) * 0.01;
    let x = axis(k),
      y = axis(k + 1),
      z = axis(k + 2);
    const chin = gauss(y - 25, 49),
      below = sat((23 - y) / 66);
    x *= 1 + (jaw - 1) * 0.7 * chin + 0.014 * rand(61) * gauss(y - 95, 50);
    const u = abs(x);
    z -= gauss(u, 17) * gauss(y - 78, 14) * rand(83) * 2.6 + chin * rand(51) * 1.4;
    // Tuck the neck inside the existing collar, including when the head turns.
    if (y < 41) {
      const neck = sat((38 - y) / 48) * sat((z + 57) / 30);
      const radius = Math.max(1, Math.hypot(x, z - 30));
      x += neck * ((x / radius) * (49 + 5 * below) - x);
      z += neck * (15 + ((z - 30) / radius) * (53 + 3 * below) - z);
      y -= below * below * 62;
    }
    const eyelid = sat((19 - abs(u - 30.5)) / 9) * sat((-z - 53) / 20);
    const line = 110.95 + 0.076 * (u - 30.5);
    const upper = y > line;
    const pull = eyelid * gauss(y - (upper ? 115 : 108), upper ? 7.4 : 4.4);
    const dy = (upper ? -8.83 : 2.41) * pull;
    y += (upper ? 1.09 : -0.19) * pull;
    p.push(0.001 * x, 0.001 * y, 0.001 * z);
    lid.push(0.001 * dy, -0.0013 * pull);
    const s = (shape[k + 12] & 65535) / 65535,
      t = (shape[k + 13] & 65535) / 65535;
    const chart = s > 0.628 && t > 0.146 && t < 0.823;
    const skin = chart || (y < 51 && z > -51);
    const scale = skin ? 1 - 0.41 * below : 0.061;
    c.push(base.r * scale, base.g * scale, base.b * scale);
    uv.push(
      chart ? ((s * 2048 - 1280) / 768 + (tile % 2)) * 0.5 : 0,
      chart ? ((t * 2048 - 288) / 1408 + (tile < 2 ? 1 : 0)) * 0.5 : 0,
    );
    features.push(skin ? 1 : 0, tile, identity);
  }
  for (let i = 0; i < faces.length; i++) idx.push(start + faces[i]);
  batch.webbing = fitStrap(p, start);
  if (!clearLens) return;
  for (const sign of [-1, 1]) {
    const center = sign * 30.6;
    batch.patch(
      40,
      22,
      (u, v) => {
        const theta = 2 * Math.PI * u,
          lat = (v - 0.5) * 3.14;
        const dx = 17.3 * sin(theta) * Math.cos(lat),
          dy = 14.7 * sin(lat);
        return [
          center + dx,
          111.35 + dy,
          -67 - 14.55 * Math.cos(theta) * Math.cos(lat) + sign * dx * 0.135,
          0x987d68,
          0,
          0,
          2,
          center,
        ];
      },
      true,
      true,
    );
  }
}

// Project a strip from inside the jaw onto the skin, keeping the two
// selvages in contact even when a different chin morph is selected.
function fitStrap(p, start) {
  const ray = new Ray(new Vector3(0, 67, -48));
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    hit = new Vector3();
  const tris = [];
  for (let i = 0; i < faces.length; i += 3) {
    const j = (faces[i] + start) * 3;
    if (p[j] < -0.017 || p[j + 1] > 0.086 || p[j + 2] > 0.005 || p[j + 2] < -0.091) continue;
    tris.push(j, (faces[i + 1] + start) * 3, (faces[i + 2] + start) * 3);
  }
  const cache = new Map();
  return (x, y, z) => {
    if (y > 72) return [x, y, z];
    const key = x + ',' + y + ',' + z;
    if (cache.has(key)) return cache.get(key);
    ray.direction.set(x, y, z).sub(ray.origin).normalize();
    let r = 0;
    for (let i = 0; i < tris.length; i += 3) {
      // Cull triangles on one side of the plane through this ray and Z.
      const ia = tris[i],
        ib = tris[i + 1],
        ic = tris[i + 2],
        dy = 67 - y;
      const sa = p[ia] * dy + (p[ia + 1] - 0.067) * x;
      const sb = p[ib] * dy + (p[ib + 1] - 0.067) * x;
      const sc = p[ic] * dy + (p[ic + 1] - 0.067) * x;
      if ((sa > 0 && sb > 0 && sc > 0) || (sa < 0 && sb < 0 && sc < 0)) continue;
      a.fromArray(p, tris[i]).multiplyScalar(1000);
      b.fromArray(p, tris[i + 1]).multiplyScalar(1000);
      c.fromArray(p, tris[i + 2]).multiplyScalar(1000);
      if (ray.intersectTriangle(a, b, c, false, hit)) r = max(r, hit.distanceTo(ray.origin));
    }
    const pt = r > 0 ? ray.at(r + 2.25 + 1.35 * gauss(x, 28), hit).toArray() : [x, y, z];
    const w = sat((y - 47) / 23);
    pt[0] += (x - pt[0]) * w;
    pt[1] += (y - pt[1]) * w;
    pt[2] += (z - pt[2]) * w;
    cache.set(key, pt);
    return pt;
  };
}
