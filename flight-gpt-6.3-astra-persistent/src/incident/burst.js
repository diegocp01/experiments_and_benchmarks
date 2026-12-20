import {smooth} from '../util.js';

// A single pressure loss followed by a weaker pocket of burning mixture.
// Keep the timing in simulation seconds. The two moving point lights,
// measured volume, sparks and transient in the cabin share this clock.
export function burst(t,out){
  if(t<0||t>=1.72)return out.set(0,0,0,0);
  const impact=Math.exp(-Math.max(0,t-.012)*35);
  const pulse=(a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
  const intake=pulse(.001,.039,.106,.208)+.508*pulse(.174,.218,.239,.331)
    +.097*pulse(.299,.328,.342,.384);
  const sheet=pulse(.036,.072,.135,.227)+.857*pulse(.155,.227,.293,.462)
    +.736*pulse(.337,.436,.484,.641)+.756*pulse(.512,.607,.692,.793)
    +.552*pulse(.682,.756,.839,1.064)+.344*pulse(.943,1.06,1.093,1.261)
    +.154*pulse(1.183,1.251,1.306,1.56);
  const drops=pulse(.062,.126,.387,1.046)+.31*pulse(.927,1.054,1.093,1.687);
  const flicker=.921+.067*Math.sin(62.9*t+.59)+.057*Math.sin(43.61*t-.6);
  return out.set(impact,intake*flicker,sheet*flicker,drops);
}
