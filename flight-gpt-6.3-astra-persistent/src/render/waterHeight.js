// Close surface displacement. Frequencies are sqrt(g k) for gravity waves.
// At a distance the normals carry the same energy below pixel resolution.
export const waterHeight=`
float bigWave(vec2 p,float t){
  return .091*sin(dot(p,vec2(.106,.209))-1.516*t)
        +.046*sin(dot(p,vec2(.519,.302))-2.427*t)
        +.022*sin(dot(p,vec2(.796,1.051))-3.598*t);
}
float surfaceRise(vec3 p,float t) {
  return bigWave(p.xz,t)*(1.-smoothstep(74.,218.,length(cameraPosition-p)));
}`;
