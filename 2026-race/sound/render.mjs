// Run from the repository root with node sound/render.mjs.
// Rebuilds the uncompressed soundtrack and the AAC version used by the webpage.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,renameSync,writeFileSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const cwd=fileURLToPath(new URL('.',import.meta.url))
const temp=mkdtempSync(cwd+'render-')
const run=(tool,args)=>execFileSync(tool,args,{cwd,stdio:'inherit'})
const env=process.env
try {
  const telemetry=execFileSync(process.execPath,['telemetry.mjs'],{cwd,maxBuffer:5e6})
  writeFileSync(temp+'/telemetry.txt',telemetry)
  run(env.CXX || 'c++',['-std=c++17','-Wall','-Wextra','-O3','race.cpp','-o',temp+'/race'])
  run(temp+'/race',[temp+'/race.wav',env.PERIOD||'6',env.TAIL||'4',
    env.SHOTS||'LSPACPSOAPCF',env.MUSIC||'1.6',env.ENGINES||'.39',temp+'/telemetry.txt'])
  run(env.FFMPEG || 'ffmpeg',['-v','error','-i',temp+'/race.wav','-c:a','aac','-b:a','192k',
     '-movflags','+faststart',temp+'/race.m4a'])
  for(const name of ['race.wav','race.m4a'])renameSync(temp+'/'+name,cwd+name)
} finally {
  rmSync(temp,{recursive:true,force:true})
}
