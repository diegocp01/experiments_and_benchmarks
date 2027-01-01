// Bundle only the geometry generators and the ray tracer. No audio,
// photographs, saved scenes or browser data are inputs to the GPU job.
import { build } from 'esbuild';
import fs from 'node:fs';
const path = process.argv.includes('--aviation')
  ? '.qa/refinedGPU'
  : process.argv.includes('--crew')
    ? '.qa/fourthGPU'
    : process.argv.includes('--extra')
      ? '.qa/extra'
      : '.qa/trace';
fs.mkdirSync(path, { recursive: true });
await build({
  entryPoints: ['bake/geometry.mjs'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: path + '/geometry.mjs',
  loader: { '.bin': 'empty', '.jpg': 'empty' },
  minify: true,
});
fs.copyFileSync('bake/trace.py', path + '/trace.py');
if (process.argv.includes('--crew')) fs.copyFileSync('bake/crew.py', path + '/crew.py');
