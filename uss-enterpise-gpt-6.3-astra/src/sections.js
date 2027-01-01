import * as T from 'three';
import { V, clamp, mix } from './kit.js';
import { dimensions, deckFore } from './plan.js';

// Both the rendered hull and the fluid boundary consume these same vertices.
// Every frame runs from the keel up to the underside of the flight deck.
const stations = [
  [-158, 0, 0],
  [-157, 0.31, 6.23],
  [-154, 1.23, 10.17],
  [-150, 2.55, 12.32],
  [-130, 8.7, 15.01],
  [-105, 15, 17.1],
  [-80, 18.7, 19.4],
  [-48, 20.1, 20.6],
  [-20, dimensions(2012).beam / 2, 20.85],
  [40, dimensions(2012).beam / 2, 20.85],
  [80, 19.5, 20.7],
  [115, 17.6, 19.8],
  [141, 14.1, 18.1],
  [156, 11.8, 15.4],
  [159, 11, 14.6],
];
// Preserve the parallel middle body. A Catmull–Rom through the maximum
// beam stations overshot the specified breadth by 177 mm in this hull.
const slopeAt = (i, k) => {
  const d = (j) => (stations[j + 1][k] - stations[j][k]) / (stations[j + 1][0] - stations[j][0]);
  if (!i) return d(0);
  if (i === stations.length - 1) return d(i - 1);
  const a = d(i - 1),
    b = d(i);
  return a * b > 0 ? (2 * a * b) / (a + b) : 0;
};
function hullStations() {
  const result = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const from = stations[i],
      to = stations[i + 1],
      step = to[0] - from[0];
    const n = Math.max(8, Math.ceil(step * 2.05));
    for (let j = 0; j < n; j++) {
      // Snap to one of the 40 mm depth-map columns. No contour break falls between pixels.
      const u = Math.round((j * step * 25) / n) / (step * 25),
        v = 1 - u;
      const hermite = (k) =>
        from[k] * v * v * (1 + 2 * u) +
        to[k] * u * u * (1 + 2 * v) +
        step * u * v * (v * slopeAt(i, k) - u * slopeAt(i + 1, k));
      result.push(new V(mix(from[0], to[0], u), hermite(1), hermite(2)));
    }
  }
  result.push(new V(...stations.at(-1)));
  return result;
}
// Rake of the stem in the side elevation. Use one function for the mesh
// and the fluid boundary. The GPU intersects the chords of these arcs.
export const noseOffset = (y) => (-deckFore - 158) * clamp(y / 16.19) ** 2;
const points = hullStations(),
  levels = [
    [-2, 0.994],
    [0, 1],
    [1.9, 1],
    [4, 1],
    [6.4, 1],
    [8, 1],
    [11, 1],
    [13.1, 1],
    [14.8, 1],
    [15.95, 1],
    [16.19, 1],
    [16.9, 1],
    [18.45, 1],
  ];
// The water solver only needs the exposed band. These very same float32
// points also form the upper rows of the mesh for all three years.
export const waterRow = 1;
export const frames = points.map(({ x: z, y: w, z: top }) =>
  levels.map(([y, scale]) => {
    const rake = clamp((-z - 128) / 29) ** 2,
      stem = clamp((-z - 116) / 38),
      r = clamp((z - 117) / 42) ** 1.8;
    const x = w * scale + (top - w) * clamp(y / 17) ** (1.35 + 0.37 * rake);
    const Z = z - stem * stem * (3 - 2 * stem) * noseOffset(y) + r * y * 0.176;
    return [Math.fround(x), Math.fround(y), Math.fround(Z)];
  }),
);

const ease = (a, b, z) => {
  const v = clamp((z - a) / (b - a));
  return v * v * (3 - 2 * v);
};
const turns = 48;
// The side elevation locates the knuckle aft and the slight projecting
// forefoot. Transverse sections below the waterline are a reconstruction.
export function shellFor(year, fullness = year === 1963 ? 2.4923 : 3.05515) {
  const draft = dimensions(year).draft;
  return frames.map((row) => {
    const [w, , Z] = row[0],
      z = row[waterRow][2];
    const quarter = ease(17, 118, z),
      fore = ease(-22, -139, z);
    const overhang = 2.2 + 2.27 * clamp((159 - z) / 38);
    const depth = mix(draft, overhang, ease(117, 122, z));
    const power = mix(6.8, 2, Math.max(quarter, fore));
    const vshape = 2.56 * quarter ** 2.45 + fullness * (0.64 * fore + 0.87 * quarter * (1 - quarter));
    const toe = ease(-124, -158, z);
    const lower = [];
    for (let j = 0; j < turns; j++) {
      const a = (j * Math.PI) / (2 * turns),
        t = Math.sin(a);
      const fall = Math.sqrt(Math.max(0, 1 - t ** power)) * Math.exp(-vshape * t * t);
      const foot = 2.19 * fall * fall * ease(-120, -158, z);
      // Round the transition between stem and keel over the last metre.
      const radius = 1.14,
        f = (1 - fall) * (draft - 2);
      const bend = f < radius ? radius - Math.sqrt(Math.max(0, radius ** 2 - (f - radius) ** 2)) : 0;
      const x = w * t + 1.44 * Math.sqrt(Math.max(0, 1 - Math.exp((-z - 158) * 0.35))) * toe * t * fall;
      const y = -2 - (depth - 2) * fall;
      const zz = Z - foot + bend * toe;
      lower.push([x, y, zz].map(Math.fround));
    }
    return lower.concat(row);
  });
}
export const shellWaterRow = turns + waterRow;

// Slice the triangulated shell, including the diagonal of every plate. A flat
// extension aft of the last frame lets the transom plane clip it independently.
export function sectionAtHeight(y) {
  const path = [];
  function edge(a, b) {
    if (a[1] === b[1]) return;
    const u = (y - a[1]) / (b[1] - a[1]);
    if (u >= 0 && u <= 1) path.push([a[2] + (b[2] - a[2]) * u, a[0] + (b[0] - a[0]) * u]);
  }
  for (let i = 0; i < frames.length; i++) {
    const row = frames[i];
    for (let j = 1; j < row.length; j++) {
      edge(row[j - 1], row[j]);
      if (i > 0) edge(frames[i - 1][j - 1], row[j]);
    }
  }
  return path.sort((a, b) => a[0] - b[0]);
}

// High/low bytes bilinearly filtered by WebGL. A half-millimetre unit
// preserves a 32 m range without requiring float texture filtering.
// Above the waterline the raked transom extends beyond z = 160 m.
// Cover it through the top of the spray band, with four 40 mm samples per cell.
const cols = 2008;
export const nx = cols * 4 + 1,
  ny = 81;
export function makeProfile() {
  const data = new Uint8Array(nx * ny * 4);
  for (let j = 0; j < ny; j++) {
    const line = sectionAtHeight(j * 0.1 - 2);
    let k = 0;
    for (let i = 0; i < nx; i++) {
      const z = i / 25 - 160;
      while (k + 2 < line.length && line[k + 1][0] <= z) k++;
      const a = line[k],
        b = line[k + 1],
        f = clamp((z - a[0]) / Math.max(1e-9, b[0] - a[0]));
      const q = Math.round(2000 * (a[1] + (b[1] - a[1]) * f)),
        h = (j * nx + i) * 4;
      data[h] = q >>> 8;
      data[h + 1] = q & 255;
    }
    const sample = (i) => {
      const loc = (j * nx + clamp(i, 0, nx - 1)) * 4;
      return (256 * data[loc] + data[loc + 1]) * 0.0005;
    };
    for (let i = 0; i < nx; i++) {
      const d = (sample(i + 20) - sample(i - 20)) / 1.6;
      data[(j * nx + i) * 4 + 2] = Math.round(255 * clamp(0.5 + d));
      data[(j * nx + i) * 4 + 3] = 255;
    }
  }
  const t = new T.DataTexture(data, nx, ny, T.RGBAFormat);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// A coarse lookup suffices for flow speeds, but interpolating it across a
// plate corner can cut into the shell. Index the actual triangles in (z,y)
// cells for contact and spray origins. Each cell stores a short list of
// triangles. The three texels for a triangle hold a local origin and the
// inverse matrix for its barycentric coordinates, plus half-width deltas.
const rows = 80,
  triangleStride = 1024;
export function plateIndex() {
  const bins = Array.from({ length: cols * rows }, () => []);
  const records = [];
  function insert([x, y, z], b, c) {
    if (Math.max(y, b[1], c[1]) < -2 || Math.min(y, b[1], c[1]) > 6) return;
    const p = b[2] - z,
      q = b[1] - y,
      r = c[2] - z,
      s = c[1] - y;
    const det = p * s - q * r;
    if (Math.abs(det) < 1e-10) return;
    const id = records.length / 12;
    records.push(z, y, x, 0, s / det, -r / det, b[0] - x, 0, -q / det, p / det, c[0] - x, 0);
    const x0 = Math.max(0, Math.floor((Math.min(z, b[2], c[2]) + 160) * 6.25 - 0.001));
    const x1 = Math.min(cols - 1, Math.floor((Math.max(z, b[2], c[2]) + 160) * 6.25 + 0.001));
    const y0 = Math.max(0, Math.floor((Math.min(y, b[1], c[1]) + 2) * 10 - 0.001));
    const y1 = Math.min(rows - 1, Math.floor((Math.max(y, b[1], c[1]) + 2) * 10 + 0.001));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) bins[j * cols + i].push(id);
  }
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1],
      b = frames[i];
    for (let j = 1; j < a.length; j++) {
      insert(a[j - 1], a[j], b[j]);
      insert(a[j - 1], b[j], b[j - 1]);
    }
  }
  const pad = (n) => Math.ceil(n / triangleStride) * triangleStride;
  let offset = bins.length + 1;
  const ids = new Uint32Array(pad(bins.reduce((sum, bin) => sum + bin.length, offset)));
  for (let i = 0; i < bins.length; i++) {
    ids[i] = offset;
    ids.set(bins[i], offset);
    offset += bins[i].length;
  }
  ids[bins.length] = offset;
  const planes = new Float32Array(pad(records.length / 12) * 12);
  planes.set(records);
  const cells = new T.DataTexture(
    ids,
    triangleStride,
    ids.length / triangleStride,
    T.RedIntegerFormat,
    T.UnsignedIntType,
  );
  const plates = new T.DataTexture(
    planes,
    triangleStride * 3,
    planes.length / (12 * triangleStride),
    T.RGBAFormat,
    T.FloatType,
  );
  cells.needsUpdate = plates.needsUpdate = true;
  return { cells, plates };
}

export const plateSampling = /*glsl*/ `
uniform highp usampler2D plateCells;
uniform highp sampler2D plateData;
int readIndex(int i){
  return int(texelFetch(plateCells,ivec2(i%1024,i/1024),0).r);
}
float exactBeam(float z,float height,float approxWidth){
  vec2 point=vec2(z/lengthScale,height);
  
  ivec2 pixel=ivec2((point+vec2(160.,2.))*vec2(6.25,10.));
  if(point.x < -160. || pixel.x >= ${cols} || height < -2. || pixel.y >= ${rows})return approxWidth;
  int cell=pixel.y*${cols}+pixel.x;
  int end=readIndex(cell+1);
  for(int i=readIndex(cell);i<end;i++){
    int id=readIndex(i);
    ivec2 coord=ivec2((id%1024)*3,id/1024);
    vec3 a=texelFetch(plateData,coord,0).xyz;
    vec3 u=texelFetch(plateData,coord+ivec2(1,0),0).xyz;
    vec3 v=texelFetch(plateData,coord+ivec2(2,0),0).xyz;
    vec2 d=point-a.xy;
    vec2 wt=vec2(dot(u.xy,d),dot(v.xy,d));
    if(min(wt.x,wt.y)>=-.00004 && wt.x+wt.y<=1.00004)
      return a.z+dot(wt,vec2(u.z,v.z));
  }
  return approxWidth;
}`;
