export const disturbances=10;
// Keep the largest visible displacements when many cars and fragments
// reach the strait in a single step. Insertion into the bounded set avoids
// sorting every frame and is deterministic through a pause or replay.
export function rankSplashes(events,time,eye,ripples,flow,scores){
  let count=0;
  for(let j=events.length-1;j>=0;j--){
    const ev=events[j];
    if(ev.type!=='splash')continue;
    const age=time-ev.time;
    if(age<0||age>=8)continue;
    const power=ev.power??1;
    const dx=ev.x-(eye?.x??0),dz=ev.z-(eye?.z??0);
    const decay=1-age*.125;
    const energy=power*power*decay/(1+(dx*dx+dz*dz)/100000);
    if(count===disturbances&&energy<=scores[count-1])continue;
    let i=Math.min(count,disturbances-1);
    while(i>0&&scores[i-1]<energy){
      scores[i]=scores[i-1];
      ripples[i].copy(ripples[i-1]);
      flow[i].copy(flow[i-1]);
      i--;
    }
    scores[i]=energy;
    ripples[i].set(ev.x,ev.z,age,power);
    const vx=ev.normal?.[0]||0,vz=ev.normal?.[1]||0;
    const r=Math.max(18,Math.hypot(vx,vz));
    flow[i].set(vx/r,vz/r);
    count=Math.min(count+1,disturbances);
  }
  return count;
}
