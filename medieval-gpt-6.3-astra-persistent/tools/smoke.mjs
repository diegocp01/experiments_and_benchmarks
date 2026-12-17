// Use this checkout's browser to exercise an independently extracted copy.
import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
import {strict as assert} from 'node:assert';
import {browser} from './browser.mjs';

assert(process.argv[2],'Pass the path to a clean extracted copy');
const cwd=resolve(process.argv[2]);
assert(!existsSync(join(cwd,'node_modules')),'Test with no local packages');
const child=spawn('npm',['start'],{
  detached:true,cwd,stdio:['ignore','pipe','inherit'],
  env:{...process.env,PORT:'0',npm_config_offline:'true',NODE_PATH:''}
});
let b;
try {
  const base=await new Promise((accept,reject)=>{
    let stdout='';
    const timer=setTimeout(()=>reject(Error('No server address received')),12000);
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code))});
    child.stdout.on('data',chunk=>{
      stdout+=chunk;
      const url=stdout.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if(url){clearTimeout(timer);accept(url[0])}
    });
    child.once('error',reject);
  });
  const errors=[],local=new Set();
  b=await browser();
  const p=await b.newPage({viewport:{width:1280,height:800}});
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,510))});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  await p.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)){local.add(url);return r.continue()}
    errors.push('External '+url);return r.abort();
  });
  await p.goto(base+'?tour&test');
  await p.waitForFunction(()=>window.vesper);
  await p.locator('#sound').click();
  await p.waitForFunction(()=>vesper.sound.state.ready);
  const snapshot=await p.evaluate(()=>{
    const {steps,people,elapsed,render}=vesper.info();
    return {people,steps,elapsed,triangles:render.triangles,tour:vesper.orbit.director,recordings:vesper.sound.state.recordings,
      playing:vesper.sound.state.context==='running'&&!vesper.sound.state.muted};
  });
  assert.equal(snapshot.people,434);
  assert.equal(snapshot.recordings,10);
  assert.equal([...local].filter(url=>url.endsWith('.mp3')).length,10);
  assert(snapshot.playing&&snapshot.tour&&snapshot.elapsed>0&&snapshot.steps>1&&snapshot.triangles>100000);
  // The original mix is available without loading any of the new assets.
  local.clear();
  await p.goto(base+'?test&procedural');
  await p.waitForFunction(()=>window.vesper);
  await p.keyboard.press('m');
  await p.waitForFunction(()=>vesper.sound.state.ready);
  const original=await p.evaluate(()=>vesper.sound.state);
  assert(original.context==='running'&&!original.muted&&original.recordings===0);
  assert(![...local].some(url=>url.endsWith('.mp3')));
  console.log('Procedural mode passed without sample requests');
  // The uninstrumented root page must work too.
  await p.goto(base);
  await p.waitForFunction(()=>!document.getElementById('veil'));
  await p.keyboard.press('1');
  await p.waitForTimeout(700);
  const png=await p.screenshot();
  assert(png.length>120000,'Expected detailed pixels');
  assert.deepEqual(errors,[]);
  console.log({local:local.size,errors,snapshot,screenshotBytes:png.length});
} finally {
  try{await b?.close()}finally{
    if(child.pid&&child.exitCode===null) process.kill(-child.pid,'SIGTERM');
  }
}
