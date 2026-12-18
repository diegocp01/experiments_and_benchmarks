import test from 'node:test';
import assert from 'node:assert/strict';
import {chapters,metadata} from './chapters.mjs';
import {takes} from '../src/direction.js';
import {loop} from '../src/math.js';

test('the MP4 chapters agree with the film camera at every frame',()=>{
 for(const fps of [12,23,24,25,30,48,60]){
  const frames=loop*fps;
  const marks=chapters(takes.map(([t,name])=>[Math.ceil(t*fps),name]),frames,fps);
  assert.equal(new Set(marks.map(e=>e.title)).size,takes.length);
  assert.equal(marks[0].start,0);
  assert.equal(marks.at(-1).end,frames);
  for(let frame=0;frame<frames;frame++){
   const k=takes.findLastIndex(([t])=>t<=frame/fps);
   assert.ok(frame>=marks[k].start&&frame<marks[k].end);
  }
  for(const title of ['Gate knight','War council','Mortar battery','The breach'])
   assert.ok(marks.some(m=>m.title===title));
  assert.equal(metadata(marks,fps).split('[CHAPTER]').length,takes.length+1);
 }
});
test('metadata preserves literal punctuation and rejects empty or overlapping cuts',()=>{
 const mark=chapters([[0,'Day #1 = ashes; embers']],24,24);
 assert.ok(metadata(mark,24).includes('title=Day \\#1 \\= ashes\\; embers\n'));
 for(const cuts of [[],[[1,'x']],[[0,'x'],[0,'y']],[[0,'x'],[24,'y']],[[0,'x'],[2,'']]])
  assert.throws(()=>chapters(cuts,24,24));
});
