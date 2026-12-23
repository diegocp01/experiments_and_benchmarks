import { lerp, clamp } from './path.js';

// Interpolate through each timing plane, rather than quantising the result to
// the 8.33 ms physics period. Clock values are seconds since the first frame.
export function crossing(c, station, now, dt) {
  return now - dt * clamp((c.s - station) / Math.max(.000001,c.s-c.oldS), 0, 1);
}

// 4,096 one-metre timing loops per driver cover a full lap, with room for
// rolling starts. Frequency-independent gaps survive abrupt braking and hairpins.
const SLOTS=4096, MASK=SLOTS-1;
export function createTiming(count) {
  const stamps=new Float32Array(count*SLOTS);
  function clear() { stamps.fill(-1); }
  function record(c,now,dt) {
    for(let m=Math.floor(c.oldS)+1;m<=c.s;m++)
      stamps[c.id*SLOTS+(m&MASK)]=crossing(c,m,now,dt);
  }
  function at(c,s,now) {
    if(s>c.s||c.s-s>=SLOTS-2)return null;
    const m=Math.floor(s), index=c.id*SLOTS;
    const t=stamps[index+(m&MASK)];
    if(t<0)return null;
    if(c.s<m+1) return lerp(t,now,(s-m)/Math.max(.000001,c.s-m));
    const next=stamps[index+((m+1)&MASK)];
    return next<0?null:lerp(t,next,s-m);
  }
  function gap(a,b,now) {
    if(a.finish!==null&&b.finish!==null)return Math.max(0,b.finish-a.finish);
    const t=at(a,b.s,now);
    // A developer placement or the opening fraction of a rolling start
    // has no earlier crossing for the newly visible station.
    return t===null?Math.max(0,a.s-b.s)/Math.max(5,(a.v+b.v)*.5):Math.max(0,now-t);
  }
  return {stamps,clear,record,at,gap};
}
