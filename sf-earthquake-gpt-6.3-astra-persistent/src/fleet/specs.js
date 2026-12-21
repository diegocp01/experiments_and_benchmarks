// Collision envelopes shared with the traffic solver. Metres. The axle
// centres are at ±base/2 on the local Z axis, tyres straddle the track.
export const VEHICLE_SPECS = {
  sedan:  { w: 1.84, l: 4.72, h: 1.46, base: 2.76, track: 1.58, r: .332 },
  suv:    { w: 2.02, l: 4.92, h: 1.82, base: 2.95, track: 1.70, r: .372 },
  pickup: { w: 2.04, l: 5.70, h: 1.94, base: 3.59, track: 1.73, r: .410 },
  van:    { w: 2.00, l: 5.65, h: 2.53, base: 3.56, track: 1.72, r: .362 },
  bus:    { w: 2.55, l: 12.2, h: 3.32, base: 6.54, track: 2.14, r: .510 },
  truck:  { w: 2.49, l: 8.48, h: 3.66, base: 5.20, track: 2.05, r: .505 },
  bike:   { w:  .82, l: 2.18, h: 1.68, base: 1.47, track:    0, r: .318 }
};

// Families share collision envelopes. The silhouette, body stamping, optics
// and wheel casting change together; the choice survives a replay and LOD.
export function coachwork(a){
  if(a.kind!=='sedan'&&a.kind!=='suv')return 0;
  if(a.id===0)return 3;
  if(a.id===1||a.id===5)return 1;
  if(a.id===2||a.id===7)return 0;
  return Math.abs(a.id||0)%3;
}
