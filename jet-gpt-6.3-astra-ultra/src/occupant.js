// Secondary character motion. The pilot leans against the changing inertial
// load. Head and shoulders have different settling times. The eye follows
// the horizon through the bank and briefly moves before the head catches up.
import {Hz,getState} from './flight.js';
import {resonator,bake} from './response.js';
import {bell,clamp,smooth} from './math.js';
export function occupant(){
 const pitch=resonator(3.22,.6),yaw=resonator(3.9,.8),roll=resonator(3.07,.62);
 const spring=resonator(4.92,.536),spine=resonator(5.7,.449),shoulder=resonator(2.64,.75);
 const chatter=resonator(10.75,.39);
 const a={},b={};
 return bake(['lean','sink','lateral','nod','twist','tilt','shoulder','road'],t=>{
   getState(t,a);getState(t-1/Hz,b);
   const c=Math.cos(a.pitch),s=Math.sin(a.pitch);
   const forward=(c*a.ax+s*(9.80665+a.ay))/9.80665;
   const heave=(c*(9.80665+a.ay)-s*a.ax)/9.80665-1;
   const side=(a.az*Math.cos(a.bank)-(a.ay+9.80665)*Math.sin(a.bank))/9.80665;
   const nodRate=(a.rotationRate-b.rotationRate)*Hz;
   const pitchMotion=clamp(nodRate,-1,1)*.49;
   const gap=Math.abs(((a.x+405)%8)-4);
   const seam=bell(gap,.178);
   const jolt=chatter((.33*Math.sin(.668*a.x)+.17*Math.sin(1.216*a.x)+seam)*a.ground);
   const cue=-.17*bell(t-1.81,.582)+.139*bell(t-4.17,.514)
        +.236*smooth(8.27,11.22,t)*smooth(15.24,13.26,t);
   const lean=spine(-.023*forward-.007*a.rotationRate);
   const crush=spring(-.032*heave-.009*pitchMotion+.0097*jolt);
   const shrug=shoulder(-.017*heave-.004*pitchMotion);
   return [lean,crush,-.021*side,
      pitch(-.054+.038*forward-.154*a.pitch-.069*heave-.116*a.rotationRate+.041*jolt),
      yaw(cue+.053*Math.sin(1.813*t)-.184*a.rollRate),
      roll(-.348*a.bank-.12*side-.175*a.rollRate-.073*jolt),shrug,jolt];
 });
}
