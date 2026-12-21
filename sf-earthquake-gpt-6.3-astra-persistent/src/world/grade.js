import {height,smooth} from '../math.js';

// The terrain bake keeps a known approach datum. Transfer its engineered
// cuts to the live roadway profile without changing the slopes under the
// Fort Point arch or at the north tower.
export function grade(x,z){
  if(Math.abs(x)>37||z< -2220||z>774||(z<528&&z> -1722))return 0;
  const bank=smooth(1722,1794,-z)+smooth(528,646,z);
  const extend=1-smooth(2105,2220,-z)-smooth(650,774,z);
  const t=Math.max(0,Math.abs(Math.min(1900,Math.max(-620,-z))-640)-983);
  const old=Math.max(51,75-.000019*983*983-.037354*t+.000061*t*t);
  return (height(-z)-old)*(1-smooth(14,37,Math.abs(x)))*bank*extend;
}

