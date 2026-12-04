// Test-only metrics. No solver or rendering behavior is modified.
export function waveMetrics(state,nx,ny,L,W,h0,g=7.2){
 const area=L*W/(nx*ny),reference=Math.fround(h0);
 let volume=0,positive=0,negative=0,moment=0,moment2=0,peak=0,energy=0,nonfinite=0;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=4*(j*nx+i),h=state[k],qx=state[k+1],qy=state[k+2],eta=h-reference,x=(i+.5)/nx*L-L/2;
  if(!Number.isFinite(h)||!Number.isFinite(qx)||!Number.isFinite(qy)){nonfinite++;continue;}
  volume+=h*area;peak=Math.max(peak,eta);
  if(eta>0){positive+=eta*area;moment+=eta*x*area;moment2+=eta*x*x*area;}
  else negative-=eta*area;
  energy+=(.5*g*eta*eta+.5*(qx*qx+qy*qy)/reference)*area;
 }
 const centroid=positive>0?moment/positive:null;
 return {volume,positiveVolume:positive,negativeVolume:negative,perturbationL1Volume:positive+negative,
  peak,energy,centroid,width:positive>0?Math.sqrt(Math.max(moment2/positive-centroid*centroid,0)):null,nonfinite};
}
export function perturbationBudget(initial,final,diagnostics){
 const residual=final.volume-initial.volume-diagnostics.boundaryVolume-diagnostics.negativeDepthCorrectionVolume;
 return {massResidual:residual,relativePerturbationMassResidual:Math.abs(residual)/initial.perturbationL1Volume,
  peakRatio:final.peak/initial.peak,energyRatio:final.energy/initial.energy,widthRatio:final.width/initial.width};
}
export function compareSnapshots(actual,reference){
 let nonfinite=0,wordMismatches=0,maxDifference=0;const fields={};
 for(const name of ['state','stateRaw','reference','ledger','foam','flow','spray','sprayVelocity','sprayEvent','ripple','whitewater']){
  const a=actual[name],b=reference[name];
  if(!a||!b||a.length!==b.length)throw new Error(`Snapshot shape mismatch: ${name}`);
  const ua=new Uint32Array(a.buffer,a.byteOffset,a.byteLength/4),ub=new Uint32Array(b.buffer,b.byteOffset,b.byteLength/4);
  let mismatches=0;
  for(let k=0;k<a.length;k++){
   if(!Number.isFinite(a[k])||!Number.isFinite(b[k]))nonfinite++;
   else maxDifference=Math.max(maxDifference,Math.abs(a[k]-b[k]));
  }
  for(let k=0;k<ua.length;k++)if(ua[k]!==ub[k])mismatches++;
  fields[name]=mismatches;wordMismatches+=mismatches;
 }
 return {wordMismatches,maxDifference,nonfinite,fieldWordMismatches:fields};
}
export async function provenance(renderer,revision){
 const paths=['app.js','shore.js','ruins.js','swe.js','simulation-clock.js','water-transport.js','collision.js','water-display.js', 'water-optics.js','water.js','house.js','dispersion.js','water-detail.js','index.html','style.css',
  'tests/verify.js','tests/verify.html','tests/review-metrics.js', 'tests/contact.js', 'tests/contact.html', 'tests/optics.js', 'tests/optics.html',
  'vendor/three/three.module.js','vendor/three/three.core.js','vendor/three/addons/utils/BufferGeometryUtils.js','vendor/three/addons/controls/OrbitControls.js'];
 if(!globalThis.crypto?.subtle)throw new Error('Source hashes require localhost or another secure context.');
 const sourceHashes={};
 for(const path of paths){
  let response;
  try{response=await fetch(new URL('../'+path,import.meta.url),{cache:'no-store'});}catch(error){throw new Error(`Cannot capture ${path}: ${error.message}`);}
  if(!response.ok)throw new Error(`Cannot hash ${path}: HTTP ${response.status}`);
  const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
  sourceHashes[path]=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
 }
 const gl=renderer.getContext();
 return {schemaVersion:2,capturedAtUTC:new Date().toISOString(),threeRevision:revision,sourceHashes,
  userAgent:navigator.userAgent,webglVersion:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER),
  extensions:gl.getSupportedExtensions(),canvasPixels:[renderer.domElement.width,renderer.domElement.height],
  particleTextureSize:32,scope:'Simulation-only harness; no representative scene render. Hashes describe files fetched before this case; run from a fresh page on an immutable source tree.'};
}
