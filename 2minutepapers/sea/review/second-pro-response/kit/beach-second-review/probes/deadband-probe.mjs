// Source-derived FP32 face probe, not WebGL execution. The freeze conclusion
// follows exactly from swe.js's equalization + equal-depth/zero-velocity branch.
import {writeFileSync} from 'node:fs';
const f=Math.fround;
const sizes=[128,360,512,1024];
function run(n,amplitude,level=3.35,bed=0) {
 const states=Array.from({length:n},(_,i)=>f(level-bed+amplitude*Math.cos(2*Math.PI*(i+.5)/n)));
 let equalized=0,nonzeroReconstructedJump=0,maxEtaJump=0,maxOriginalDepthJump=0,min=Infinity,max=-Infinity;
 for(let i=0;i<n;i++) {
  min=Math.min(min,states[i]);max=Math.max(max,states[i]);
  // Reflection end faces also have equal depths and zero velocities.
  const j=Math.min(i+1,n-1);
  let e0=f(states[i]+f(bed)),e1=f(states[j]+f(bed));
  const jump=Math.abs(f(e0-e1));maxEtaJump=Math.max(maxEtaJump,jump);
  maxOriginalDepthJump=Math.max(maxOriginalDepthJump,Math.abs(states[i]-states[j]));
  if(states[i]>0&&states[j]>0&&jump<=f(f(2e-7)*Math.max(1,Math.abs(e0),Math.abs(e1)))){
   e0=f(f(.5)*f(e0+e1));e1=e0;equalized++;
  }
  const hl=Math.max(0,f(e0-f(bed))),hr=Math.max(0,f(e1-f(bed)));
  if(hl!==hr)nonzeroReconstructedJump++;
 }
 return {n,amplitude,level,bed,storedRange:max-min,maxOriginalDepthJump,maxEtaJump,equalizedFaces:equalized,
  nonzeroReconstructedJumpFaces:nonzeroReconstructedJump,exactlyFrozenBySourceBranches:nonzeroReconstructedJump===0};
}
const report={kind:'FP32 reconstruction/zero-flux branch proof; CPU only',
 cases:[...sizes.map(n=>run(n,2e-5)),run(512,4e-5),run(1024,4e-5),run(512,.001),run(512,.001,103.35,100)],
 derivation:'For flat bed, zero velocity and all neighboring eta differences in the deadband, reconstruction yields hl=hr on every face. flux immediately returns vec3(0); h and q remain exactly unchanged for every future tick. A continuous nonconstant surface at rest has dq/dt=-g h grad(eta) and should start evolving.',
 bound:'A*sin(k*dx) face differences <=2*A*sin(pi/N). Ignoring FP32 rounding, A <= (2e-7*abs(eta))/(2*sin(pi/N)) freezes a wavelength spanning N cells. The threshold increases with N and absolute elevation datum.'};
const json=JSON.stringify(report,null,2);console.log(json);
writeFileSync(new URL('deadband-results.json',import.meta.url),json+'\n');
