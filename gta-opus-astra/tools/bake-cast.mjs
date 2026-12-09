// Run with node tools/bake-cast.mjs after editing the character sculpts or outfits.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier } from './vendor/meshopt_simplifier.mjs';
import { CAST } from '../src/cast.js';
import { buildPerson, buildDog } from '../src/body.js';

await MeshoptSimplifier.ready;
function simplifyRegion(region) {
  if (region.idx.length < 300) return region;
  // Keep material seams closed and bound geometric error in the region's own scale.
  // Small features such as eyelids have a much smaller absolute tolerance than a jacket.
  const goal = 3 * Math.max(60, Math.floor(region.idx.length / 3 * 0.36));
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(region.idx, region.pos, 3,
    region.nor, 3, [0.035, 0.035, 0.035], null, goal, 0.006, ['LockBorder']);
  const [remap, count] = MeshoptSimplifier.compactMesh(indices);
  const packed = { idx: indices };
  for (const [key, stride] of Object.entries({ pos: 3, nor: 3, uv: 2, si: 4, sw: 4 })) {
    const input = region[key];
    if (!input) continue;
    const output = new input.constructor(count * stride);
    for (let i = 0; i < remap.length; i++) {
      if (remap[i] < count) output.set(input.subarray(i * stride, (i + 1) * stride), remap[i] * stride);
    }
    packed[key] = output;
  }
  return packed;
}

const directory = new URL('../assets/cast/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const [name, spec] of Object.entries({ ...CAST, dog: {} })) {
  const res = Math.max(1.35, (spec.res || 1) * 1.35);
  const mesh = name === 'dog' ? buildDog() : buildPerson({ ...spec, res });
  const header = { spec, joints: mesh.joints, regions: {} };
  const chunks = [];
  let offset = 0;
  for (const [region, attributes] of Object.entries(mesh.regions)) {
    const entries = header.regions[region] = {};
    for (const [attribute, array] of Object.entries(simplifyRegion(attributes))) {
      if (!array) continue;
      entries[attribute] = [offset, array.length];
      const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
      const padding = Buffer.alloc((4 - bytes.length % 4) % 4);
      chunks.push(bytes, padding); offset += bytes.length + padding.length;
    }
  }
  const metadata = Buffer.from(JSON.stringify(header));
  const prefix = Buffer.alloc(4 + Math.ceil(metadata.length / 4) * 4, 32);
  prefix.writeUInt32LE(prefix.length - 4); metadata.copy(prefix, 4);
  writeFileSync(new URL(name + '.bin.gz', directory), gzipSync(Buffer.concat([prefix, ...chunks])));
  console.log(name);
}
