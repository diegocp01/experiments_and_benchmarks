// Keep distant metal and glazing separated on mobile 24-bit depth buffers.
// Shift the near plane only after the foreground has cleared the frame.
import {smooth} from './math.js';
export const depthMetric=`
 uniform float clipNear;
 float metres(float z){
    return (clipNear*6600.)/max(clipNear,6600.-z*(6600.-clipNear));
 }`;
export function focusDepth(mode,t,distance){
 const tele=mode===0?smooth(99,327,distance):mode===1?smooth(12.47,13.8,t):0;
 return .13+tele*Math.min(49,distance*.064);
}
