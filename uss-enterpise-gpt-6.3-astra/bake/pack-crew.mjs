import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
const folder = process.argv[2] || '.qa/fourthGPU/out/';
const sizes = JSON.parse(readFileSync(folder + 'summary.json'));
if (Object.keys(sizes).length !== 220) throw Error('Incomplete crew lighting');
const index = {},
  chunks = [];
let offset = 0;
for (const [key, [count]] of Object.entries(sizes)) {
  const raw = gunzipSync(readFileSync(folder + key + '.gz'));
  if (raw.length !== count) throw Error(key);
  chunks.push(raw);
  index[key] = [offset, count];
  offset += count;
}
const blob = gzipSync(Buffer.concat([Buffer.from(JSON.stringify(index) + '\n'), ...chunks]), { level: 9 });
writeFileSync('assets/light/crew.bin', blob);
console.log(chunks.length, 'baked garment parts', offset, 'vertices', blob.length, 'bytes');
