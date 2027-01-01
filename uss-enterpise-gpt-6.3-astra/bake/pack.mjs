// Combine the per-surface fields into a single gzip stream for the browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
const source = '.qa/trace/out/';
const extra = '.qa/extra/out/';
const report = JSON.parse(readFileSync(source + 'summary.json', 'utf8'));
const secondary = JSON.parse(readFileSync(extra + 'summary.json', 'utf8'));
// Keep the original ship transfer fields, replace all airframe keys
// together so an obsolete atlas cannot silently count toward coverage.
const aircraft = '.qa/refinedGPU/out/';
const aviation = JSON.parse(readFileSync(aircraft + 'summary.json', 'utf8'));
for (const key of Object.keys(report)) if (/^\d+_/.test(key)) delete report[key];
Object.assign(report, secondary, aviation);
const index = {},
  chunks = [];
let offset = 0;
for (const key of Object.keys(report).sort()) {
  const [count, levels, mean] = report[key];
  const data = gunzipSync(
    readFileSync((aviation[key] ? aircraft : secondary[key] ? extra : source) + key + '.gz'),
  );
  if (data.length !== Math.ceil(count / (levels === 15 ? 2 : 1)) || !Number.isFinite(mean))
    throw Error('Bad lighting field ' + key);
  index[key] = [offset, data.length];
  chunks.push(data);
  offset += data.length;
}
if (Object.keys(index).length !== 204) throw Error('Incomplete bake');
const header = Buffer.from(JSON.stringify(index) + '\n');
const packed = gzipSync(Buffer.concat([header, ...chunks]), { level: 8 });
writeFileSync('assets/light/skylight.bin', packed);
console.log('Skylight', Object.keys(index).length, 'fields', offset, 'bytes ->', packed.length);
