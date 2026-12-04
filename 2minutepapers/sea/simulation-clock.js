// Integer ticks own physical time. Rendering may group ticks differently but
// must never change their order, discard a stall, or drive auxiliary physics.
export function createSimulationClock(hz,transportEvery,onStep,onTransport){
 let ticks=0,backlog=0,transports=0;
 const dt=1/hz,maxSteps=Math.ceil(hz/10);
 function step(count,particles=true){
  if(!Number.isSafeInteger(count)||count<0)throw new RangeError('Invalid tick count');
  for(let i=0;i<count;i++){
   onStep(dt,ticks/hz);ticks++;
   if(ticks%transportEvery===0){onTransport(transportEvery/hz,ticks/hz,particles);transports++;}
  }
 }
 return {
  step,
  update(elapsed){
   if(!Number.isFinite(elapsed)||elapsed<0)throw new RangeError('Invalid elapsed time');
   backlog+=elapsed;
   const count=Math.min(Math.floor((backlog+dt*1e-9)/dt),maxSteps);
   step(count);backlog=Math.max(0,backlog-count*dt);
  },
  reset(){ticks=0;backlog=0;transports=0;},
  diagnostics(){return {simTime:ticks/hz,simSteps:ticks,solverHz:hz,transportTicks:transports,transportHz:hz/transportEvery,backlogSeconds:backlog,overloaded:backlog>.1};},
 };
}
