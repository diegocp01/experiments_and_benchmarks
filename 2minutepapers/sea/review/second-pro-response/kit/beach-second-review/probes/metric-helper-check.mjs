import assert from 'node:assert/strict';
import {compareSnapshots,waveMetrics,perturbationBudget} from '../patched-source/tests/review-metrics.js';
const fields=['state','ledger','foam','flow','spray','sprayVelocity'];
const shot=()=>Object.fromEntries(fields.map(k=>[k,new Float32Array(4)]));
const a=shot(),b=shot();assert.equal(compareSnapshots(a,b).wordMismatches,0);
a.flow[0]=-0;assert.equal(compareSnapshots(a,b).wordMismatches,1);
a.flow[0]=0;a.sprayVelocity[1]=1;assert.equal(compareSnapshots(a,b).wordMismatches,1);
a.sprayVelocity[1]=0;a.state[0]=NaN;b.state[0]=NaN;
const bad=compareSnapshots(a,b);assert.ok(bad.nonfinite>0);
const nx=512,ny=256,L=24,W=12.13,h0=2,c=Math.sqrt(7.2*h0),amplitude=.005;
function field(center,scale){const f=new Float32Array(nx*ny*4);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=4*(j*nx+i),x=(i+.5)/nx*L-L/2,e=amplitude*scale*Math.exp(-((x-center)**2)/(2*.8*.8));f[k]=h0+e;f[k+1]=c*e;}return f;}
const initial=waveMetrics(field(-7,1),nx,ny,L,W,h0),final=waveMetrics(field(-7+2*c,.01),nx,ny,L,W,h0);
const budget=perturbationBudget(initial,final,{boundaryVolume:0,negativeDepthCorrectionVolume:0});
assert.ok(budget.relativePerturbationMassResidual>.98);assert.ok(budget.peakRatio<.011);
console.log(JSON.stringify({pass:true,signedZeroDifferenceDetected:true,omittedSprayVelocityDifferenceDetected:true,equalNaNPatternsRejected:bad.nonfinite>0,erasedPulseBudget:budget},null,2));
