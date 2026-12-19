// A car is supported at four tire patches. The first unsupported corner
// can't drop by itself. The body tips once a second wheel loses support.
import {ruptureAt, sinkingDepth} from './lava.js';
import {REVEAL,STILL} from './game.js';

export function chassis(x,z,yaw,track,wheelbase,terminal) {
  const s=Math.sin(yaw),c=Math.cos(yaw);
  function support(i,j) {
    const a=i*track/2, b=j*wheelbase/2;
    return REVEAL*ruptureAt(x+a*c+b*s,z-a*s+b*c);
  }
  const lf=support(-1,-1),rf=support(1,-1),lr=support(-1,1),rr=support(1,1);
  const first=Math.min(lf,rf,lr,rr);
  const state={drop:0,pitch:0,roll:0};
  return time=>{
    const elapsed=time-STILL;
    if(elapsed<=first) {
      state.drop=state.pitch=state.roll=0;
      return state;
    }
    // Project the four moving supports onto a rigid plane. The higher
    // diagonal constrains the centre. Split any slack over the lower pair.
    const depth=onset=>sinkingDepth(elapsed-onset,terminal);
    const a=depth(lf),b=depth(rf),d=depth(lr),e=depth(rr);
    const sum=Math.min(a+e,b+d);
    const ae=Math.max(-sum,Math.min(sum,a-e)),bd=Math.max(-sum,Math.min(sum,b-d));
    state.drop=.5*sum;
    state.roll=Math.atan(.5*(ae-bd)/track);
    state.pitch=-Math.atan(.5*(ae+bd)/wheelbase);
    return state;
  };
}

// Camera-independent response of unanchored street objects. The two ends
// don't necessarily fail together. Settle the frame about its foot instead
// of rotating around a point in the middle of the intersection.
export function loseFooting(object,x,z,span,height,terminal=1.75) {
  const fall=chassis(x,z,0,.6,span,terminal);
  const onset=STILL+ruptureAt(x,z)*REVEAL;
  const lean=.16*Math.sin(3.13*z+x);
  object.position.set(x,0,z);
  for(const child of object.children){
    child.position.x-=x;child.position.z-=z;
  }
  return time=>{
    const {drop,roll,pitch}=fall(time);
    object.visible=drop<height+1;
    if(!object.visible)return;
    const u=Math.min(1,Math.max(0,time-onset));
    object.position.y=-drop;
    object.rotation.set(pitch,0,roll+lean*u*u*(3-2*u));
  };
}
