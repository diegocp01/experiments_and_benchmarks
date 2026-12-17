import test from 'node:test';
import assert from 'node:assert/strict';
import {detailLoops,nearSound} from '../src/acoustics.js';
import {compose} from '../src/composition.js';
import {loop} from '../src/math.js';
import {tour} from '../src/direction.js';
import {views} from '../src/camera.js';
import {readFileSync} from 'node:fs';
import {soundCues,perspective,trims,bedLevel} from '../src/soundscape.js';
import {bells,shots} from '../src/score.js';

function measure(data){
 let sum=0,peak=0;
 for(const v of data){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
 return {rms:Math.sqrt(sum/data.length),peak};
}
test('the local recording bank covers the bell and all dry contacts',()=>{
 const cues=soundCues();
 assert.deepEqual(new Set(cues.map(c=>c.name)),new Set(Object.keys(trims)));
 for(const name in trims){
  const mp3=readFileSync(new URL('../audio/'+name+'.mp3',import.meta.url));
  assert(mp3.length>60000);
  assert(mp3[0]===255||mp3.subarray(0,3).toString()==='ID3');
 }
 const sameTime=(a,b)=>Math.abs(a-b)<1e-9;
 for(const t of bells)assert.equal(cues.filter(c=>c.kind==='bell'&&sameTime(t,c.time)).length,1);
 for(const s of shots){
  const hits=cues.filter(c=>c.kind==='stone'&&sameTime(c.time,s.land));
  assert.equal(hits.length,s.water?0:1);
  if(!s.water)assert.equal(s.to,hits[0].point);
 }
});
test('recordings follow camera position and the outer sound recedes indoors',()=>{
 const cues=soundCues(),one=k=>cues.find(c=>c.kind===k);
 const level=(kind,view)=>perspective(one(kind),views[view],0)[0];
 assert(level('hall','supper')>.3&&level('hall','home')===0);
 assert(level('stall','stable')>.2&&level('stall','tunnel')===0);
 assert(level('bell','bell')>level('bell','home'));
 assert(level('crowd','council')<level('crowd','home')*.5);
 assert(bedLevel(views.tunnel)<bedLevel(views.forge)&&bedLevel(views.forge)<bedLevel(views.bridge));
 for(let i=0;i<80*10;i++){
  const t=i/10,pose=tour(t);
  for(const c of cues){
   const [v,p,f]=perspective(c,pose,t);
   assert(v>=0&&v<1&&Math.abs(p)<=1&&f>0&&f<22050);
  }
 }
});
test('the stereo orchestration, room sends and impulse are finite and active',()=>{
 const rate=24000,tracks=compose(rate);
 for(const [name,bus] of Object.entries(tracks)){
  assert.equal(bus.length,2);
  for(const channel of bus){
   const {peak,rms}=measure(channel);
   assert.ok(peak>0&&Number.isFinite(peak)&&rms>1e-6);
   if(name!=='impulse'){
    assert.equal(channel.length,loop*rate);
    for(let i=0;i<loop;i++)assert.ok(measure(channel.subarray(i*rate,(i+1)*rate)).rms>.0001);
   }
  }
  assert.ok(bus[0].some((v,i)=>Math.abs(v-bus[1][i])>.0001));
 }
});
test('all spatial loops divide the cycle and attenuate with distance',()=>{
 const layers=detailLoops();
 assert.ok(Object.keys(layers).length>=10);
 for(const signal of Object.values(layers)){
  const {peak,rms}=measure(signal);
  assert.ok(peak>0&&peak<=1&&rms>.0001);
  assert.equal((24000*loop)%signal.length,0);
 }
 const fireplace={p:views.forge.slice(0,3),gain:.2,range:7};
 assert.equal(nearSound(fireplace,views.home,0)[0],0);
 assert.ok(nearSound(fireplace,views.forge,0)[0]>.19);
 for(let i=0;i<loop*20;i++){
  const [g,p]=nearSound({...fireplace,p:null},tour(i/20),i/20);
  assert.ok(g>=0&&g<=.2&&Math.abs(p)<=1);
 }
});
