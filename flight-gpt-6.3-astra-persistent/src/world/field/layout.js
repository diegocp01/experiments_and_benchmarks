import {RUNWAY,ALTERNATE} from '../../flight/constants.js';

// Stations run from the beginning of usable pavement, in the direction of
// travel on 28R, 28L, 1R and 1L. The runway datum stays shared with Flight.
export const thresholds=Object.freeze([RUNWAY.displacement,ALTERNATE.displacement,560*.3048,640*.3048]);

// These heads guide the eye in the simulated cockpit. Their longitudinal
// position accounts for the offset of the eye from the gear and the game's
// target path. Published threshold crossing heights differ.
export const papiStation=Object.freeze([388,388]);
export const papiX=i=>-49.38-i*9.14;
export const tdOffset=i=>10.9728+i*1.524;
export const centerOffset=.762;
export const shoulder=37.85;

// Return the part of each taxi centreline that runs on the runway surface.
// The underlying concrete sits lower than the asphalt. A joined strip follows
// the original curve and the runway's paint takes precedence over its lead.
export function runwayLeads({frame:f,len},points){
  const path=points.map(([x,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,(z-f.z)*f.c+(x-f.x)*f.s]);
  const leads=[];
  for(const side of [-1,1]){
    let active;
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
      let lo=0,hi=1;
      function clip(a,d,left,right){
        if(Math.abs(d)<1e-8)return a>=left&&a<=right;
        const start=(left-a)/d,end=(right-a)/d;
        lo=Math.max(lo,Math.min(start,end));
        hi=Math.min(hi,Math.max(start,end));
        return lo+1e-7<hi;
      }
      if(!clip(x*side,dx*side,2.1,shoulder)||!clip(z,dz,3-len,-3)){
        active=null;
        continue;
      }
      if(!active||lo>0){
        active=[[x+lo*dx,z+lo*dz]];
        leads.push(active);
      }
      active.push([x+hi*dx,z+hi*dz]);
      if(hi<1)active=null;
    }
  }
  return leads;
}
