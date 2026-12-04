import * as THREE from 'three';
import {buildShore,buildBed,HMEAN,L,W} from '../shore.js';
import {buildWater} from '../water.js';

const status=document.getElementById('status'),results=document.getElementById('results');
const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(32,32);document.body.append(renderer.domElement);
let water,grid,bed,placed,initializationMs,flatBed;
const pause=()=>new Promise(r=>setTimeout(r,0));
function prepare(n,flat=false){
 if(water&&grid===n&&flatBed===flat)return;
 if(water)throw new Error('Reload this verification page before changing grid or bed (avoids retaining GPU allocations).');
 const start=performance.now(),scene=new THREE.Scene(),shared={uFoamTex:{value:null}};
 placed=buildShore(scene,shared);bed=flat?new Float32Array(n*n/2*4):buildBed(n,n/2,placed);flatBed=flat;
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
 const start=performance.now();
 try{
  prepare(Number(document.getElementById('grid').value),kind==='wave'||kind==='reflection');
  let report;
  if(kind==='rest'){
   water.reset({forcing:false});await advance(60);
   report={...water.getDiagnostics(true),...restMetrics()};
   report.pass=report.nonfinite===0&&report.wetEtaRms<1e-4&&report.maxWetSpeed<1e-3&&Math.abs(report.relativeMassResidual)<1e-5&&report.foamMax<1e-7&&report.sprayCount===0;
  }else if(kind==='cadence'){
   const cases=[];let baseline;
   for(const fps of [30,60,120]){
    water.reset();
    for(let f=0;f<fps*2;f++){
     water.update(1/fps);
     if(f%8===0){status.textContent=`Frame grouping: ${fps} fps, ${f}/${fps*2}`;await pause();}
    }
    const shot=water.snapshot();let maxDifference=0;
    if(!baseline)baseline=shot;
    for(const name of ['state','foam','spray'])for(let k=0;k<shot[name].length;k++)maxDifference=Math.max(maxDifference,Math.abs(shot[name][k]-baseline[name][k]));
    cases.push({fps,...water.getDiagnostics(),maxDifference});
   }
   report={cases,pass:cases.every(c=>c.maxDifference===0&&c.simTime===2)};
  }else if(kind==='long'){
   water.reset();const samples=[],hz=water.getDiagnostics().solverHz;
   for(let second=1;second<=120;second++){
    for(let tick=0;tick<hz;tick+=120){water.stepTicks(Math.min(120,hz-tick));await pause();}
    const sample=water.getDiagnostics(true);samples.push({t:second,volume:sample.volume});
    status.textContent=`Long run: ${second} / 120 simulated seconds`;
   }
   const mean=(a,b)=>samples.filter(s=>s.t>a&&s.t<=b).reduce((sum,s)=>sum+s.volume,0)/(b-a);
   const means=[mean(30,60),mean(60,90),mean(90,120)];
   report={...water.getDiagnostics(true),meanVolumes:means,lateMeanChange:(means[2]-means[1])/means[1],samples};
   report.pass=report.nonfinite===0&&report.maxCfl<.5&&report.negativeDepthCorrectionVolume<1e-6&&Math.abs(report.relativeMassResidual)<1e-4&&Math.abs(report.lateMeanChange)<.03;
  }else if(kind==='wave'||kind==='reflection'){
   const reflection=kind==='reflection',h0=reflection?HMEAN:2,amplitude=.005,sigma=.8,x0=reflection?-5:-7,speed=Math.sqrt(7.2*h0);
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
   water.reset({forcing:reflection,waveScale:0,stateData:data});const start=centroid(water.snapshot().state);
   await advance(reflection?4:2);const final=water.snapshot().state;
   if(reflection){
    let peak=0;for(let k=0;k<final.length;k+=4)peak=Math.max(peak,Math.abs(final[k]-h0));
    report={...water.getDiagnostics(true),inputAmplitude:amplitude,residualPeak:peak,reflectedAmplitudeRatio:peak/amplitude};
    report.pass=report.nonfinite===0&&report.reflectedAmplitudeRatio<.1&&Math.abs(report.relativeMassResidual)<1e-4;
   }else{
    const measured=(centroid(final)-start)/2;
    report={...water.getDiagnostics(true),expectedSpeed:speed,measuredSpeed:measured,relativeSpeedError:Math.abs(measured-speed)/speed};
    report.pass=report.nonfinite===0&&report.relativeSpeedError<.02;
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
  report={suiteRevision:'ruins-2',kind,grid,initializationMs,executionWallMs:performance.now()-start,...report};
  results.textContent=JSON.stringify(report,null,2);status.textContent=report.pass?'PASS':'FAIL';
 }catch(error){status.textContent='ERROR';results.textContent=error.stack;}
 finally{buttons.forEach(b=>b.disabled=false);}
}
for(const kind of ['rest','cadence','forced','wave','collision','reflection','long'])document.getElementById(kind).onclick=()=>run(kind);
