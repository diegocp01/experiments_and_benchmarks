// Sample the long gravity waves from render/waterHeight.js at five points on
// the vessel's submerged footprint. A large hull averages over the crests,
// while a small launch follows steeper slopes. The angle at encounter varies
// with the heading and speed of the boat.
function wave(x,z,t){
  return .091*Math.sin(.106*x+.209*z-1.516*t)
        +.046*Math.sin(.519*x+.302*z-2.427*t)
        +.022*Math.sin(.796*x+1.051*z-3.598*t);
}
export function buoyancy(a,x,z,t,fade){
  const co=Math.cos(a.angle),si=Math.sin(a.angle);
  const fore=.317*a.length,cross=.366*a.beam;
  const bow=wave(x-si*fore,z-co*fore,t),stern=wave(x+si*fore,z+co*fore,t);
  const port=wave(x-co*cross,z+si*cross,t),starboard=wave(x+co*cross,z-si*cross,t);
  const center=wave(x,z,t);
  const rocking=Math.sin(t*(a.kind==='sail'?.947:1.426)+a.phase);
  const trim=a.kind==='yacht'||a.kind==='patrol'?.029:a.kind==='ferry'?.004:0;
  const lift=(.15+Math.min(.32,a.length*.007));
  a.heave=(1.-lift)*(.25*center+.1875*(bow+stern+port+starboard))+.027*rocking+trim*1.68*fade;
  a.pitch=(bow-stern)*.444/fore+.004*Math.sin(t*1.91+a.phase)+trim*fade;
  a.roll=(starboard-port)*.351/cross+.087*rocking/Math.sqrt(a.length);
  if(a.kind==='sail'){
    // Relative wind and a fixed tack set the sign of heel and canvas billow.
    // Maintain that tack for a complete pass, even when the wind falls light.
    a.roll+=a.tack*(.106+.026*Math.sin(t*.684+a.phase)+.017*rocking);
  }
}
