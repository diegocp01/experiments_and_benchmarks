// Sample rank motion in the same timeline as the renderer, at 120 Hz.
// stdout has one headerless interleaved row per vehicle per frame.
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
const {outputFiles} = await build({
  entryPoints:[fileURLToPath(new URL('../src/timing.js',import.meta.url))],
  write:false, bundle:true, platform:'node', format:'esm'
})
const {state} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const table=[]
for (let frame=0;frame<=72*120;frame++) {
  const t=frame/120
  const now=state(t), lo=state(Math.max(0,t-.16)), hi=state(t+.16)
  for (const car of now.pack) {
    const j=car.idx
    // Smooth motion from close-spaced editorial keyframes before pitch control.
    const v=(hi.pack[j].s-lo.pack[j].s)/(hi.t-lo.t)
    table.push([car.x, car.gap, car.show?1:0, v].map(x=>x.toFixed(4)).join(' '))
  }
}
process.stdout.write(table.join('\n')+'\n')
