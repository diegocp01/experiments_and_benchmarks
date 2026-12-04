import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
if(!root)throw new Error('Usage: node clock-stress.mjs /absolute/path/to/sea');
const {createSimulationClock}=await import(pathToFileURL(root+'/simulation-clock.js').href);
function run(hz,schedule,drain=false){const solver=[],transport=[];const c=createSimulationClock(hz,hz/60,(dt,t)=>solver.push([dt,t]),(dt,t,p)=>transport.push([dt,t,p]));for(const dt of schedule)c.update(dt);const before=c.diagnostics();let zeroTimeCatchups=0;while(drain&&c.diagnostics().backlogSeconds>=1/hz-1e-12){c.update(0);if(++zeroTimeCatchups>1000)throw Error('Not draining');}return {solver,transport,before,after:c.diagnostics(),zeroTimeCatchups};}
function irregular(total){const values=[1/144,1/52,1/90,1/23,.75,1/60,1/120];const out=[];let sum=0;for(let i=0;sum<total-1e-12;i++){const dt=Math.min(values[i%values.length],total-sum);out.push(dt);sum+=dt;}return out;}
const report=[];
for(const hz of [240,480,720,1320]){
 const base=run(hz,Array.from({length:60*12},()=>1/60),true);
 const varied=run(hz,irregular(12),true);
 assert.deepEqual(varied.solver,base.solver);assert.deepEqual(varied.transport,base.transport);
 const terminalStall=run(hz,[...Array.from({length:60*11.5},()=>1/60),.5],true);
 assert.deepEqual(terminalStall.solver,base.solver);assert.deepEqual(terminalStall.transport,base.transport);
 report.push({hz,irregularIntervalsBeforeDrain:varied.before,irregularAfterDrain:varied.after,terminalStallBeforeDrain:terminalStall.before,terminalStallAfterDrain:terminalStall.after,zeroTimeCatchups:terminalStall.zeroTimeCatchups});
}
console.log(JSON.stringify({kind:'Independent CPU clock execution; not rendering or GPU simulation',pass:true,cases:report},null,2));
