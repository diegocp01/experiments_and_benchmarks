// Steering rim and neutral hand pose, shared by the pose rig, sculpt and skin.
export const radius=.179,roll=-.032,grip=s=>s<0?.37:.416;
export const rimU=35,rimV=91;
export function rimPoint(a,h,extra=0){
  const t=Math.abs(Math.sin(a));
  const smooth=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return (3-2*t)*t*t;};
  const thickness=.0205+.002*smooth(.8,.3,t)+.0035*Math.exp(-Math.pow((t-.49)/.108,2))+extra;
  const r=radius+thickness*Math.cos(h);
  return [r*Math.cos(a),r*Math.sin(a)+.012*smooth(.903,.986,-Math.sin(a)),thickness*1.03*Math.sin(h)];
}
