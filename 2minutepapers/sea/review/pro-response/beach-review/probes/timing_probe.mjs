const DT=1/330,MAX_STEPS=8;
for(const fps of [30,60,120]){
 let accum=0,simTime=0,transports=0,stepsTotal=0,dry=1;
 for(let f=0;f<fps*60;f++){
  accum=Math.min(accum+1/fps,MAX_STEPS*DT);let steps=0;
  while(accum>=DT&&steps<MAX_STEPS){simTime+=DT;accum-=DT;steps++;stepsTotal++;}
  if(steps){transports++;dry*=.86;}
 }
 console.log(JSON.stringify({fps,wallSeconds:60,simSeconds:simTime,transportPasses:transports,stepsTotal,fullyDryFoamHalfLifeWallSeconds:Math.log(.5)/Math.log(.86)/fps,accum}));
}
