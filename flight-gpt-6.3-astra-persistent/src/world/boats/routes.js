// Positions and velocities in the same tangent plane as the runway and bay.
// Traffic is fictional. The two groups on either side of CA-92 sail away
// from the bridge. Smaller launches and sailboats stay nearer the marinas.
const fleet=[
  // type, initial x, initial z, velocity x, velocity z, size multiplier
  ['yacht',  564, 9823,  1.4, 10.41,1.47],
  ['sail',   970, 9880,  2.7,  1.52,1.32],
  ['ferry',  710, 9350,  3.1,-12.20,1],
  ['patrol', 600, 8500, -1.03,-10.2,1],
  ['sail',  -287, 7815,  2.1, -1.73, .83],
  ['tug',   2831, 9083,  1.5, -4.87, .92],
  ['yacht', 1577, 6410,  6.3,  7.2,1.27],
  ['sail',  -544, 5540,  1.82,  .93,1.21],
  ['sail',  -623, 5296,  1.46,  .76, .93],
  ['yacht',  760, 3657,  2.1,  6.82, .92],
  ['tug',   3245, 1445, -1.24, 4.6,1.15],
  ['sail',  -840, 2670,  1.96,-1.25,1.05],
  ['yacht', -922, 1623,   .61, 5.43, .88],
  ['patrol',1050, 2040,  7.52,-5.86, .91],
  ['sail',  1711,-1430,  3.23, 1.13,1.11],
  ['ferry', 2434,-2235,  7.71,10.87, .91],
  ['tug',   2262, -135,  -.84,-3.82, .81]
];
const dimensions={
  ferry:[41,11.5,13.98],sail:[13.18,4.22,17.08],yacht:[13.88,4.48,6.77],
  patrol:[13.88,4.48,6.52],tug:[26.8,10.32,14.81]
};
const styles={yacht:0,ferry:1,sail:2,tug:3,patrol:4};
export function routes(){
  return fleet.map(([kind,x,z,vx,vz,scale],i)=>{
    const [l,b,h]=dimensions[kind],length=l*scale,beam=b*scale,height=h*scale,speed=Math.hypot(vx,vz);
    const angle=Math.atan2(-vx,-vz);
    const reach=length*.61+speed*(kind==='sail'?16:kind==='tug'?21:21.6);
    const froude=speed/Math.sqrt(9.81*length);
    const slope=Math.min(Math.sqrt(.125),.165/Math.max(.01,froude));
    const tack=kind==='sail'&&2.3*Math.cos(angle)-3.5*Math.sin(angle)>0?-1:1;
    return {kind,x,z,vx,vz,scale,length,beam,height,speed,angle,reach,slope,tack,
      style:styles[kind],roll:0,pitch:0,heave:0,
      phase:(i*.3791%1)*2*Math.PI,cutoff:Infinity};
  });
}

// Guard the complete route when the elevation data arrives. Should terrain
// change, decelerate before the shoreline and allow existing foam to dissipate.
export function validatePath(a,heightAt){
  const step=13/a.speed;
  for(let t=0;t<600;t+=step){
    const x=a.x+a.vx*t,z=a.z+a.vz*t;
    for(const sign of [-1,0,1]){
      const clearance=sign*a.beam*.86/a.speed;
      if(heightAt(x-a.vz*clearance,z+a.vx*clearance)>-3.33){
        a.cutoff=Math.max(0,t-(a.length+18)/a.speed);
        return;
      }
    }
  }
}

export function timeAfloat(t,cutoff){
  const slow=Math.min(8,cutoff*.5);
  if(t<=cutoff-slow)return t;
  if(t>=cutoff+slow)return cutoff;
  return t-(t-cutoff+slow)**2/(4*slow);
}

// Derivative of timeAfloat. Planing trim and bow spray die away with the
// actual forward speed when a route reaches its last navigable point.
export function speedFactor(t,cutoff){
  const slow=Math.min(8,cutoff*.5);
  if(t>=cutoff+slow)return 0;
  if(t<=cutoff-slow)return 1;
  return (cutoff+slow-t)/(2*slow);
}
