import assert from 'node:assert/strict';
import {newGame, reset, advance, jump, GOAL, CUT, FORK, STAIRS, STILL, REVEAL} from '../src/game.js';
export function run(shortcut=false, pause=0, trace=false, early=false) {
  const g=newGame(),frames=[],visited=[0];
  let wait=pause+(early?0:(STILL+REVEAL)*60), dir;
  while(g.time<60 && !['won','dead'].includes(g.mode)&&frames.length<6000){
    let j=false;
    if(wait>0){ wait--; dir=[0,0]; }
    else if(g.standing!=null){
      const a=g.platforms[g.standing], b=g.platforms[a.id===FORK&&shortcut?CUT:a.next];
      const destX = a.id===FORK&&shortcut ? 1.26 : a.id===FORK ? -1.18 : a.id===CUT ? b.x+1.22 : b.x;
      const delta=Math.min(a.x+a.w*.5-.36,Math.max(a.x-a.w*.5+.36,destX))-g.x;
      const distance=g.z-b.z;
      const lead = g.z - (a.z-a.d/2);
      const vertical=b.y-a.y;
      const range=vertical>1?4.62:vertical>.45?5.05:vertical<-.5?5.87:5.44;
      const diagonal=Math.abs(b.x-g.x)>2.22;
      const required=range*(diagonal?.707:1)+b.d/2-.51;
      j=distance<=required||lead<.48;
      const align=Math.abs(delta)>.23?Math.sign(delta):0;
      let sx=j ? diagonal?Math.sign(b.x-g.x):0 : align;
      let sz=-1;
      if(a.id>=STAIRS&&a.id<GOAL-1){
        j=true;
        sx=Math.sign(b.x-g.x);
      }
      if(a.id===FORK||a.id===CUT){
        if(a.id===FORK&&!shortcut) {
          j=lead<.65;sx=j?-1:align;
        } else{
          j=lead<.37;
          if(j)sx=0;
        }
      }
      dir=[sx,sz];
      if(j){
        if(trace)console.log('jump',a.id,g.time.toFixed(2),g.x.toFixed(2),g.z.toFixed(2),dir);
        jump(g)
      }
    }
    frames.push([...dir,j]);
    for(let i=0;i<2;i++)advance(g,1/120,...dir);
    if(g.land>.90&&g.standing!=null&&visited.at(-1)!==g.standing){
      if(trace)console.log('land',g.standing, g.x.toFixed(2),g.z.toFixed(2));
      wait=pause;visited.push(g.standing);
    }
    if(g.standing===GOAL)break;
  }
  if(trace)console.log(g.mode,g.last,g.time,g.x,g.z,g.y);
  return {frames,visited,g};
}
if(process.argv[1]?.endsWith('routes.js')){
  for(const shortcut of [false,true]){
    for(const early of [false,true])for(const wait of [0,21,42]){
      const {g,visited}=run(shortcut,wait,!!process.argv[2],early);
      assert.equal(g.mode,'won');
      assert.equal(g.shortcut,shortcut);
      assert.equal(visited.length,shortcut?25:27);
      console.log(shortcut?'sign':'main',early?'input during city':'after lava',wait,'rest frames',g.time.toFixed(2),'s',g.jumps,'jumps');
    }
  }
  const events=[],g=newGame(e=>events.push(e));
  const step=(ticks,x=0,z=0)=>{for(let i=0;i<ticks;i++)advance(g,1/120,x,z)};
  const intro=(STILL+REVEAL)*120;
  assert.equal(g.mode,'ready');assert.equal(g.heat,0);
  step(STILL*120-1);
  assert.equal(g.heat,0);assert.deepEqual(events,['reset']);
  step(1);assert.deepEqual(events,['reset','rumble']);
  step(REVEAL*60);
  assert(Math.abs(g.heat-.5)<1e-8);
  step(REVEAL*60);
  assert.equal(g.mode,'playing');assert.equal(g.heat,1);assert.equal(g.intro,STILL+REVEAL);
  step(120*90);
  assert.equal(g.time,0);assert.equal(g.platforms[0].age,-1);assert.equal(g.standing,0);
  step(180,0,-1);
  assert.equal(g.mode,'dead');assert.equal(g.reason,'Into the lava');
  assert.equal(events.filter(e=>e==='run').length,1);
  reset(g);
  assert.equal(g.mode,'ready');assert.equal(g.y,1.85);assert.equal(g.heat,0);assert.equal(g.intro,0);
  events.length=0;
  assert.equal(STILL,18);
  for(let i=0;i<intro;i++){
    jump(g);step(1,i%2?1:-1,-1);
    assert.equal(g.x,0);assert.equal(g.z,.66);assert.equal(g.y,1.85);
    assert.equal(g.jumps,0);assert.equal(g.time,0);assert.equal(g.buffer,0);
    if(i<STILL*120)assert.equal(g.heat,0);
  }
  assert.deepEqual(events,['rumble']);assert.equal(g.mode,'playing');
  step(60);assert.equal(g.time,0);assert.equal(g.standing,0);
  for(const hold of [0,6,12,18,24,30,36]){
    reset(g);step(intro);step(hold*2,0,-1);
    jump(g);step(135,0,-1);assert.equal(g.standing,1);
  }
  reset(g);step(intro);jump(g);step(140);assert.equal(g.standing,1);
  step(640);assert.equal(g.mode,'dead');assert.equal(g.reason,'Into the lava');
  const nearDeadline=run(false,70).g;
  assert.equal(nearDeadline.mode,'won');assert(nearDeadline.time>59);
  const tooLate=run(false,72).g;
  assert.equal(tooLate.mode,'dead');assert.equal(tooLate.reason,'Time ran out');
  console.log('Eruption timing, idle safety, 18s intro lock, held input, miss, retry, jump timing, collapse, 59s finish and timer expiry passed')
}
