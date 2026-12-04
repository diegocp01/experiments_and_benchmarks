import fs from 'node:fs';
const file=process.argv[2]??'project/water.js';
const s=fs.readFileSync(file,'utf8');
const constants=s.match(/const G=7\.2,DT=1\/330,MAX_STEPS=24,TRANSPORT_STEPS=6;/)?.[0];
const initial=s.match(/let simTime=0,accum=0,simSteps=0,prevFrac=\[0,0\];/)?.[0];
const step=s.match(/function stepSim\(withParticles=true\)\{[\s\S]*?\n \}/)?.[0];
const start=s.lastIndexOf(' return {');
const object=s.slice(start,s.lastIndexOf('\n}')+1);
if(!constants||!initial||!step||start<0)throw Error('Candidate source did not match expected clock structure');
const make=new Function(`${constants}\n${initial}\nconst simMat={uniforms:{uState:{},uEta:{},uTime:{}}};const state=[{texture:0},{texture:1}];const run=()=>{};const swellHeight=()=>0;const publish=()=>{};let transportCalls=0,particleCalls=0,lastTransportTime=0;function stepTransport(dt,time,p){if(Math.abs(dt-6/330)>1e-15)throw Error('Bad transport dt');transportCalls++;particleCalls+=Number(p);lastTransportTime=time;}\n${step}\n${object.replace('getDiagnostics(){return {simTime,simSteps,backlogSeconds:accum,transportHz:1/(DT*TRANSPORT_STEPS)};}', 'getDiagnostics(){return {simTime,simSteps,backlogSeconds:accum,transportHz:1/(DT*TRANSPORT_STEPS),transportCalls,particleCalls,lastTransportTime};}')}`);
const results=[];
for(const fps of [30,60,120]){
 const w=make();let warmChunks=0;while(!w.prewarm(7.5,480)){if(++warmChunks>20)throw Error('Warmup failed');}
 const prewarm=w.getDiagnostics();
 for(let f=0;f<fps*60;f++)w.update(1/fps);
 const end=w.getDiagnostics();
 results.push({fps,wallSeconds:60,prewarm,end,advancedSimSeconds:end.simTime-prewarm.simTime});
 if(end.simSteps-prewarm.simSteps!==19800)throw Error(`Wrong step count at ${fps}`);
 if(end.transportCalls-prewarm.transportCalls!==3300)throw Error(`Wrong transport count at ${fps}`);
}
const forcing=[];
for(const hz of [165,330,660]){const alpha=1-Math.pow(1-.09,330/hz);forcing.push({hz,oneSecondRemaining:Math.pow(1-alpha,hz)});}
const stalled=make();stalled.update(.5);const backlogAfterStall=stalled.getDiagnostics();for(let i=0;i<10;i++)stalled.update(1/60);const backlogAfterCatchup=stalled.getDiagnostics();
const result={method:'Extracted candidate clock JavaScript with no-op solver/transport draws; no WebGL or fluid state executed',results,forcingRateCheck:forcing,backlogAfterStall,backlogAfterCatchup};
console.log(JSON.stringify(result,null,2));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
