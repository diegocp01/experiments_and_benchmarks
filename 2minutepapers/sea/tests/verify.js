import * as THREE from 'three';
import {buildShore,buildBed,HMEAN,L,W} from '../shore.js?v=sea-9';
import {buildWater} from '../water.js?v=sea-9';
import {rippleKernel,rippleSymbol} from '../water-transport.js?v=sea-9';
import {DISPERSION_B} from '../dispersion.js?v=sea-9';
import {waveMetrics,perturbationBudget,compareSnapshots,provenance} from './review-metrics.js?v=r187-splash-6';

const status=document.getElementById('status'),results=document.getElementById('results');
const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(32,32);document.body.append(renderer.domElement);
let water,grid,bed,placed,initializationMs,flatBed;
const datum=Number(new URLSearchParams(location.search).get('datum')||0);
// The solver's dispersion relation and the true linear wave theory it approximates.
const padeOmega=(k,h,g=7.2)=>{const x=(k*h)**2;return Math.sqrt(g*h*k*k*(1+DISPERSION_B*x)/(1+(DISPERSION_B+1/3)*x));};
const airyOmega=(k,h,g=7.2)=>Math.sqrt(g*k*Math.tanh(k*h));
// Centroid of a pulse with prescribed height and momentum under the solver's dispersion.
function linearPulseCentroid(h0,amplitude,sigma,x0,speed,time,omega=airyOmega){
 const M=2048,span=120,dx=span/M,re=new Float64Array(M),out=new Float64Array(M);
 for(let i=0;i<M;i++){const x=(i+.5)*dx-span/2;re[i]=amplitude*Math.exp(-((x-x0)**2)/(2*sigma*sigma));}
 const modes=256;
 for(let m=0;m<modes;m++){
  const k=2*Math.PI*m/span;let a=0,b=0;
  for(let i=0;i<M;i++){const x=(i+.5)*dx-span/2;a+=re[i]*Math.cos(k*x);b+=re[i]*Math.sin(k*x);}
  const scale=(m===0?1:2)/M,w=omega(k,h0),cw=Math.cos(w*time),sw=m?Math.sin(w*time)*k*speed/w:0;
  for(let i=0;i<M;i++){const x=(i+.5)*dx-span/2,c=Math.cos(k*x),t=Math.sin(k*x);out[i]+=scale*((a*c+b*t)*cw+(a*t-b*c)*sw);}
 }
 let total=0,moment=0;
 for(let i=0;i<M;i++)if(out[i]>=amplitude*.005){const x=(i+.5)*dx-span/2;total+=out[i];moment+=out[i]*x;}
 return moment/total;
}
const pause=()=>new Promise(r=>setTimeout(r,0));
function prepare(n,flat=false){
 if(water&&grid===n&&flatBed===flat)return;
 if(water)throw new Error('Reload this verification page before changing grid or bed (avoids retaining GPU allocations).');
 const start=performance.now(),scene=new THREE.Scene(),shared={uFoamTex:{value:null}};
 placed=buildShore(scene,shared);bed=flat?new Float32Array(n*n/2*4):buildBed(n,n/2,placed);flatBed=flat;
 if(flat)for(let k=0;k<bed.length;k+=4)bed[k]=datum;
 water=buildWater(renderer,scene,bed,shared,{Ns:n,Nw:n/2,particles:32});grid=n;initializationMs=performance.now()-start;
}
async function advance(seconds){
 const hz=water.getDiagnostics().solverHz,target=Math.round(seconds*hz);
 for(let step=0;step<target;step+=120){
  water.stepTicks(Math.min(120,target-step));
  status.textContent=`Running ${grid} × ${grid/2}: ${(water.getDiagnostics().simTime).toFixed(2)} / ${seconds} simulated seconds`;
  await pause();
 }
}
function restMetrics(){
 const a=water.snapshot().state;let sum=0,n=0,maxSpeed=0;
 const nx=grid,ny=grid/2;
 for(let j=2;j<ny-2;j++)for(let i=2;i<nx-2;i++){
  const k=4*(j*nx+i);if(a[k]<.05)continue;
  const e=a[k]+bed[k]-HMEAN;sum+=e*e;n++;
  maxSpeed=Math.max(maxSpeed,Math.hypot(a[k+1],a[k+2])/a[k]);
 }
 return {wetEtaRms:Math.sqrt(sum/n),maxWetSpeed:maxSpeed};
}
async function run(kind){
 const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 status.textContent='Preparing';results.textContent='';
 let start=performance.now();
 try{
  const capture=await provenance(renderer,THREE.REVISION);start=performance.now();
  prepare(Number(document.getElementById('grid').value),kind==='wave'||kind==='reflection'||kind==='pinning'||kind==='droplet'||kind==='dispersion');
  let report;
  if(kind==='rest'){
   water.reset({forcing:false});await advance(60);
   report={...water.getDiagnostics(true),...restMetrics()};
   report.pass=report.nonfinite===0&&report.wetEtaRms<1e-4&&report.maxWetSpeed<1e-3&&Math.abs(report.relativeMassResidual)<1e-5&&report.foamMax<1e-7&&report.sprayCount===0&&report.rippleMax===0&&report.waterStrikes===0&&report.solidStrikes===0;
  }else if(kind==='cadence'){
   const cases=[],seconds=10;let baseline;
   for(const grouping of [30,60,120,'jitter-and-stall']){
    water.reset();let elapsed=0,frame=0;
    while(elapsed<seconds-1e-12){
     const nominal=grouping==='jitter-and-stall'?[1/144,1/52,1/90,1/23,.5,1/60,1/120][frame%7]:1/grouping;
     const dt=Math.min(nominal,seconds-elapsed);water.update(dt);elapsed+=dt;frame++;
     if(frame%8===0){status.textContent=`Grouping ${grouping}, ${elapsed.toFixed(2)} / ${seconds} s`;await pause();}
    }
    const beforeDrain=water.getDiagnostics();let catchupUpdates=0;
    while(water.getDiagnostics().backlogSeconds>=1/beforeDrain.solverHz-1e-12){
     water.update(0);catchupUpdates++;if(catchupUpdates>1000)throw new Error('Clock backlog did not drain');await pause();
    }
    const shot=water.snapshot();if(!baseline)baseline=shot;
    cases.push({grouping,suppliedElapsedSeconds:elapsed,backlogBeforeDrain:beforeDrain.backlogSeconds,catchupUpdates,
     ...water.getDiagnostics(),...compareSnapshots(shot,baseline)});
   }
   report={cases,pass:cases.every(c=>c.wordMismatches===0&&c.nonfinite===0&&c.simTime===seconds),
    scope:'Equal simulated time after explicit backlog catchup, including flow-reset periods; not a realtime performance result'};
  }else if(kind==='long'){
   water.reset();const samples=[],hz=water.getDiagnostics().solverHz;
   for(let second=1;second<=120;second++){
    for(let tick=0;tick<hz;tick+=120){water.stepTicks(Math.min(120,hz-tick));await pause();}
    const sample=water.getDiagnostics(true);samples.push({t:second,volume:sample.volume,boundaryVolume:sample.boundaryVolume,negativeDepthCorrectionVolume:sample.negativeDepthCorrectionVolume,relativeMassResidual:sample.relativeMassResidual,maxCfl:sample.maxCfl,maxSpeed:sample.maxSpeed,nonfinite:sample.nonfinite});
    status.textContent=`Long run: ${second} / 120 simulated seconds`;
   }
   const mean=(a,b)=>samples.filter(s=>s.t>a&&s.t<=b).reduce((sum,s)=>sum+s.volume,0)/(b-a);
   const means=[mean(30,60),mean(60,90),mean(90,120)];
   report={...water.getDiagnostics(true),meanVolumes:means,lateMeanChange:(means[2]-means[1])/means[1],samples};
   report.pass=report.nonfinite===0&&report.maxCfl<.5&&report.negativeDepthCorrectionVolume<1e-6&&Math.abs(report.relativeMassResidual)<1e-4&&Math.abs(report.lateMeanChange)<.03;
  }else if(kind==='pinning'){
   const cases=[],h0=Math.fround(3.35),kWave=2*Math.PI/L;
   for(const amplitude of [2e-5,.001]){
    const data=new Float32Array(grid*grid/2*4);
    for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++)data[4*(j*grid+i)]=h0+amplitude*Math.cos(2*Math.PI*(i+.5)/grid);
    const coefficient=a=>{let total=0;for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++)total+=(a[4*(j*grid+i)]-h0)*Math.cos(2*Math.PI*(i+.5)/grid);return total*2/(grid*grid/2);};
    water.reset({forcing:false,stateData:data});const initial=water.snapshot(),a0=coefficient(initial.state);
    await advance(1);const final=water.snapshot(),ratio=coefficient(final.state)/a0,expected=Math.cos(padeOmega(kWave,h0));
    let maxMomentum=0;for(let k=0;k<final.state.length;k+=4)maxMomentum=Math.max(maxMomentum,Math.hypot(final.state[k+1],final.state[k+2]));
    const hash=await crypto.subtle.digest('SHA-256',final.stateRaw);
    cases.push({amplitude,datum,ratio,expected,maxMomentum,rawStateSha256:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''),pass:Math.abs(ratio-expected)<.025&&maxMomentum>1e-7});
   }
   report={cases,pass:cases.every(c=>c.pass),scope:'Standing wave on a flat reflecting tank; compare raw hashes across datum=0 and datum=100.'};
  }else if(kind==='dispersion'){
   // A standing wave of each length on a flat tank. The first zero crossing of its
   // height gives the wave speed, which is compared with linear wave theory.
   const h0=Math.fround(HMEAN),hz=water.getDiagnostics().solverHz,every=hz/60,rows=[];
   for(const wavelength of [24,12,6,3,1.5]){
    const n=Math.round(L/wavelength),k=2*Math.PI*n/L,amplitude=.002,data=new Float32Array(grid*grid/2*4);
    for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++)data[4*(j*grid+i)]=h0+amplitude*Math.cos(2*Math.PI*n*(i+.5)/grid);
    const coefficient=a=>{let total=0;for(let j=0;j<grid/2;j+=8)for(let i=0;i<grid;i++)total+=(a[4*(j*grid+i)]-h0)*Math.cos(2*Math.PI*n*(i+.5)/grid);return total*2/(grid*Math.ceil(grid/16));};
    water.reset({forcing:false,stateData:data});
    let previous=coefficient(water.snapshot().state),a0=previous,time=0,crossing=null;
    for(let frame=0;frame<400&&crossing===null;frame++){
     water.stepTicks(every);time+=every/hz;
     const value=coefficient(water.snapshot().state);
     if(value<=0)crossing=time-every/hz*value/(value-previous);
     previous=value;
     if(frame%24===0){status.textContent=`Wavelength ${wavelength}: ${time.toFixed(2)} s`;await pause();}
    }
    const omega=crossing?Math.PI/2/crossing:null,speed=omega&&omega/k,theory=airyOmega(k,h0)/k,model=padeOmega(k,h0)/k,hydrostatic=Math.sqrt(7.2*h0);
    rows.push({wavelength,kh:k*h0,measuredSpeed:speed,linearTheorySpeed:theory,modelSpeed:model,previousSolverSpeed:hydrostatic,errorFromTheory:speed?speed/theory-1:null,a0});
   }
   report={rows,...water.getDiagnostics(true),scope:'Small standing waves on a flat tank at rest depth. Resolved lengths only; the correction grid is two solver cells.'};
   report.pass=rows.filter(r=>r.wavelength>=3).every(r=>r.errorFromTheory!==null&&Math.abs(r.errorFromTheory)<.15)&&rows.every(r=>r.measuredSpeed!==null&&r.measuredSpeed<r.previousSolverSpeed*.5||r.wavelength>=6)&&report.nonfinite===0;
  }else if(kind==='droplet'){
   // One strike on still water: the ring must leave outward at the deep-water
   // speed, the bulk must feel an outward push, and no water may be created.
   const x0=0,z0=0,cellX=L/grid,cellZ=W/(grid/2),h0=HMEAN,G=7.2;
   water.reset({forcing:false});
   const before=water.getDiagnostics(true);
   water.strike(x0,z0,120);
   const profile=()=>{
    const snap=water.snapshot(),bins=new Float64Array(64),count=new Float64Array(64);let outward=0;
    for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++){
     const k=4*(j*grid+i),x=(i+.5)*cellX-L/2,z=W/2-(j+.5)*cellZ,r=Math.hypot(x-x0,z-z0),bin=Math.floor(r/.08);
     if(bin<64){bins[bin]+=snap.ripple[k]*snap.ripple[k];count[bin]++;}
     if(r>.05&&r<1.2)outward+=(snap.state[k+1]*(x-x0)-snap.state[k+2]*(z-z0))/r;
    }
    let total=0,moment=0,peak=0;
    for(let b=0;b<64;b++)if(count[b]){const energy=bins[b]/count[b],radius=(b+.5)*.08;total+=energy*radius;moment+=energy*radius*radius;peak=Math.max(peak,Math.sqrt(energy));}
    return {meanRadius:total?moment/total:0,rmsPeak:peak,outward,snap};
   };
   const samples=[];let previous=0;
   for(const t of [.1,.25,.5,1,2,4]){await advance(t-previous);previous=t;const {meanRadius,rmsPeak,outward}=profile();samples.push({t,meanRadius,rmsPeak,outwardBulkMomentum:outward});}
   await advance(16);previous=20;
   const end=water.getDiagnostics(true),kernel=rippleKernel();
   // Discrete operator against the true |k|, over the wavelengths the ring carries.
   const dispersion=[];
   for(const cells of [6,8,12,16,24]){
    const k=2*Math.PI/cells;
    dispersion.push({wavelengthCells:cells,wavelength:cells*cellX,axisRatio:rippleSymbol(kernel,k,0)/k,diagonalRatio:rippleSymbol(kernel,k*Math.SQRT1_2,k*Math.SQRT1_2)/k});
   }
   let lowestSymbol=Infinity;
   for(let a=0;a<=32;a++)for(let b=0;b<=32;b++)lowestSymbol=Math.min(lowestSymbol,rippleSymbol(kernel,a/32*Math.PI,b/32*Math.PI));
   // The centre rebounds at first, as real water does, so judge spreading after that.
   const spreads=samples.slice(3).every((s,i)=>s.meanRadius>samples[i+2].meanRadius);
   const resolved=dispersion.filter(d=>d.wavelengthCells<=16).every(d=>Math.abs(d.axisRatio-1)<.25&&Math.abs(d.diagonalRatio-1)<.25);
   // The same strike on a current: a stationary-looking ring is the failure mode,
   // and so is any growth, since nothing feeds the ripple after the strike.
   const U=1.5,moving=new Float32Array(grid*grid/2*4);
   for(let k=0;k<moving.length;k+=4){moving[k]=h0;moving[k+1]=h0*U;}
   water.reset({forcing:false,stateData:moving});water.strike(x0,z0,120);
   // The current piles up against the tank's far walls, which churns its own chop there;
   // only the water the ring is riding through counts.
   const rippleStats=()=>{
    const a=water.snapshot().ripple;let peak=0,total=0,moment=0;
    for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++){const x=(i+.5)*cellX-L/2;if(x<-3.5||x>5)continue;const v=a[4*(j*grid+i)],e=v*v;peak=Math.max(peak,Math.abs(v));total+=e;moment+=e*x;}
    return {peak,centroidX:total?moment/total:0};
   };
   await advance(.25);const earlyCurrent=rippleStats();await advance(1);const lateCurrent=rippleStats();
   const current={speed:U,early:earlyCurrent,late:lateCurrent,drift:lateCurrent.centroidX-earlyCurrent.centroidX,expectedDrift:U};
   current.pass=lateCurrent.peak<earlyCurrent.peak&&Math.abs(current.drift-current.expectedDrift)<.25*current.expectedDrift;
   report={current,before:{rippleMax:before.rippleMax,volume:before.volume},samples,dispersion,lowestSymbol,gravity:G,depth:h0,...end,
    finalRippleToPeak:end.rippleMax/Math.max(...samples.map(s=>s.rmsPeak)),
    scope:'Synthetic strike on flat still water. Spray volume is not exchanged with the bulk; the bulk receives a pressure impulse.'};
   report.pass=before.rippleMax===0&&report.nonfinite===0&&spreads&&samples[0].outwardBulkMomentum>0&&Math.abs(report.relativeMassResidual)<1e-5&&lowestSymbol>=-1e-6&&resolved&&report.finalRippleToPeak<.05&&current.pass;
  }else if(kind==='wave'||kind==='reflection'){
   const reflection=kind==='reflection',h0=reflection?HMEAN:2,amplitude=.005,sigma=reflection?2.2:.8,x0=reflection?-3:-7;
   // Launched at the pulse's own dispersive speed so that it all runs one way.
   const speed=reflection?padeOmega(1/sigma,h0)*sigma:Math.sqrt(7.2*h0);
   const data=new Float32Array(grid*grid/2*4);
   for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++){
    const x=(i+.5)/grid*L-L/2,k=(j*grid+i)*4,eta=amplitude*Math.exp(-((x-x0)**2)/(2*sigma*sigma));
    data[k]=h0+eta;data[k+1]=speed*eta*(reflection?-1:1);
   }
   const centroid=state=>{
    let total=0,moment=0;
    for(let j=0;j<grid/2;j++)for(let i=0;i<grid;i++){
     const eta=state[4*(j*grid+i)]-h0;if(eta<amplitude*.005)continue;
     total+=eta;moment+=eta*((i+.5)/grid*L-L/2);
    }
    return moment/total;
   };
   water.reset({forcing:reflection,waveScale:0,stateData:data});const initialState=water.snapshot().state,start=centroid(initialState);
   const initialWave=waveMetrics(initialState,grid,grid/2,L,W,h0);
   await advance(reflection?7:2);const final=water.snapshot().state;
   const diagnostics=water.getDiagnostics(true),finalWave=waveMetrics(final,grid,grid/2,L,W,h0);
   const budget=perturbationBudget(initialWave,finalWave,diagnostics);
   if(reflection){
    let peak=0;for(let k=0;k<final.length;k+=4)peak=Math.max(peak,Math.abs(final[k]-h0));
    report={...diagnostics,inputAmplitude:amplitude,residualPeak:peak,residualToInputAmplitudeRatio:peak/amplitude,
     initialWave,finalWave,...budget,scope:"Residual-pulse proxy only; no boundary reflection coefficient is measured"};
    report.pass=report.nonfinite===0&&report.residualToInputAmplitudeRatio<.1&&Math.abs(report.relativeMassResidual)<1e-4&&report.relativePerturbationMassResidual<.01;
   }else{
    const measured=(centroid(final)-start)/2,expected=(linearPulseCentroid(h0,amplitude,sigma,x0,speed,2)-linearPulseCentroid(h0,amplitude,sigma,x0,speed,0))/2;
    report={...diagnostics,expectedSpeed:expected,hydrostaticSpeed:speed,measuredSpeed:measured,relativeSpeedError:Math.abs(measured-expected)/expected,initialWave,finalWave,...budget};
    // The solver's own dispersion error reaches 6% at the shortest lengths in this pulse.
    report.pass=report.nonfinite===0&&report.relativeSpeedError<.05&&report.relativePerturbationMassResidual<.01;
    report.scope="Speed and perturbation-mass gates; peak, width and energy are reported but still require a resolution-convergence gate";
   }
  }else if(kind==='collision'){
   const indices=[];for(let k=0;k<bed.length;k+=4)if(bed[k+1]>.5)indices.push(k/4);
   const ray=new THREE.Raycaster(),errors=[],ruinCells=new Set(),mismatches=[];
   // Deliberately sample the new architecture, not just a few random rocks.
   for(const mesh of placed.colliders.filter(m=>m.name.startsWith('Ruined limestone'))){
    const p=mesh.geometry.attributes.position,stride=Math.max(3,Math.floor(p.count/192/3)*3);
    for(let t=0;t<p.count-2;t+=stride){
     const x=(p.getX(t)+p.getX(t+1)+p.getX(t+2))/3,z=(p.getZ(t)+p.getZ(t+1)+p.getZ(t+2))/3;
     const i=Math.floor((x+L/2)/L*grid),j=Math.floor((W/2-z)/W*(grid/2));
     if(i>=0&&i<grid&&j>=0&&j<grid/2&&bed[4*(j*grid+i)+1]>.5)ruinCells.add(j*grid+i);
    }
   }
   function errorAt(k){
    const i=k%grid,j=Math.floor(k/grid);
    ray.set(new THREE.Vector3((i+.5)/grid*L-L/2,40,W/2-(j+.5)/(grid/2)*W),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObjects(placed.colliders,false)[0];
    const error=hit?Math.abs(hit.point.y-bed[k*4]):Infinity;
    if(error>5e-5)mismatches.push({i,j,x:ray.ray.origin.x,z:ray.ray.origin.z,bed:bed[k*4],meshHeight:hit?.point.y,mesh:hit?.object.name,error});
    return error;
   }
   for(let t=0;t<64;t++){
    errors.push(errorAt(indices[Math.floor((t+.5)*indices.length/64)]));
   }
   const ruinErrors=[];
   for(const k of ruinCells){
    ruinErrors.push(errorAt(k));
    if(ruinErrors.length%24===0){status.textContent=`Collision samples: ${ruinErrors.length} / ${ruinCells.size}`;await pause();}
   }
   errors.push(...ruinErrors);
   report={samples:errors.length,ruinSamples:ruinErrors.length,ruinMaxHeightError:Math.max(...ruinErrors),maxHeightError:Math.max(...errors),rmsHeightError:Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/errors.length),mismatches};
   report.pass=report.maxHeightError<5e-5;
  }else{
   water.reset();await advance(10);report=water.getDiagnostics(true);
   report.pass=report.nonfinite===0&&report.maxCfl<=.5&&report.negativeDepthCorrectionVolume<1e-6&&Math.abs(report.relativeMassResidual)<1e-4;
  }
  report={kind,grid,initializationMs,executionWallMs:performance.now()-start,capture,...report};
  results.textContent=JSON.stringify(report,null,2);status.textContent=report.pass?'PASS':'FAIL';
 }catch(error){status.textContent='ERROR';results.textContent=error.stack;}
 finally{buttons.forEach(b=>b.disabled=false);}
}
for(const kind of ['rest','cadence','forced','wave','collision','reflection','long','pinning','droplet','dispersion'])document.getElementById(kind).onclick=()=>run(kind);
