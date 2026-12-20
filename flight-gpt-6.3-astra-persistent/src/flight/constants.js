// Everything in SI units and radians. Local +X starboard, +Y up, -Z forward.
// The airframe is fictional; geometry is shared with the exterior model.
export const G = 9.80665;
export const MASS = 60300;
export const WEIGHT = MASS * G;
export const AREA = 122.6;
export const SPAN = 35.8;
export const HALF_TRACK = 3.8;
export const GEAR_HEIGHT = 3.65;
export const MAIN_Z = 1.6;
export const NOSE_Z = -11.2;
export const ENGINE_ARM = 5.9;
export const FAN_SPEED = 317; // rad/s at rated N1
export const ROLL_INERTIA = 1.55e6;
export const PITCH_INERTIA = 3.72e6;
export const YAW_INERTIA = 5.14e6;
export const DEG = Math.PI / 180;
export const KNOTS = 3600 / 1852;
const displacement = 300*.3048;
export const RUNWAY = Object.freeze({
  id:'28R', x:0, z:0, width:61, length:3618, displacement, glide:Math.tan(3*DEG), aim:300, sea:-3.5
});
export const ALTERNATE = Object.freeze({
  id:'28L', x:-228.6, z:0, width:61, length:3469, displacement, glide:Math.tan(2.85*DEG), aim:300, sea:-3.5
});
export const selectedRunway = s => s.runway==='28L' ? ALTERNATE : RUNWAY;
// The pavement station still determines ground contact and stopping distance.
// Airborne guidance counts down to the painted threshold. Navigation displays
// give horizontal range to its midpoint, including any cross-track distance.
export const toThreshold = s => s.distance+selectedRunway(s).displacement;
export const thresholdRange = s => Math.hypot(toThreshold(s),s.crossTrack);
export const IMPACT = 18;
export const HANDOVER = 23;
export const STEP = 1/120;
export const clamp = (a, min, max) => Math.max(min, Math.min(max, a));
export const unit = a => clamp(a, 0, 1);
export const mix = (a,b,t) => a + (b-a)*t;
export const damp = (a,b,rate,dt) => mix(a,b,1-Math.exp(-rate*dt));
export function smooth(min,max,value){
  const r = unit((value-min)/(max-min));
  return r*r*(3-2*r);
}
export function slew(a,b,change){return a + clamp(b-a, -change, change)}
