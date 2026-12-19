// Body extents in metres, relative to the same origin as the rendered vehicle.
// A playable taxi is offset so its roof, rather than its hood, sits at z=0.
export const TAXI_OFFSET=-.55;
export function carBounds(suv,offset){
  const front=offset-(suv?2.437:2.376),rear=offset+(suv?2.515:2.633);
  return {front,rear,length:rear-front,width:suv?1.99:1.89};
}
export function truckBounds(w,d){
  const rear=d/2+.14;
  return {front:-rear,rear,length:2*rear,width:w+.224};
}
