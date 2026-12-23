// Pure functions are shared by the aircraft, the broadcast camera and the
// audio mix. A replay seek is independent of elapsed render-frame count.
export const helicopterRoutes=[
  {x:326,z:-23,radius:132,altitude:64.5,amplitude:10,phase:-1.078,rate:-.046},
  {x:864,z:223,radius:281,altitude:117,amplitude:13,phase:-2.551,rate:.0673}
];
export function helicopterPosition(time,index=0,out=[0,0,0]){
  const r=helicopterRoutes[index],a=r.phase+time*r.rate;
  out[0]=r.x+r.radius*Math.sin(a);
  out[1]=r.altitude+r.amplitude*Math.sin(a)+Math.cos(2*a)+.22*Math.sin(.573*time+index);
  out[2]=r.z+r.radius*Math.cos(a);
  return out;
}
