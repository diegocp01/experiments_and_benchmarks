// First-order directional ambient transfer in metres, fixed to the cabin.
// Both the baker and fragment shader consume these constants.
export const gridSize=[56,42,96],gridOrigin=[-1.05,.32,-1.2],probeStep=.0375;
export const momentRange=1.82;
export const transferShader=`
uniform highp sampler3D cabinTransfer;
vec4 transferredLight(vec3 point,vec3 normal){
  vec3 p=(point+normal*.036-vec3(${gridOrigin.join(',')}))/vec3(${gridSize.map(n=>(n*probeStep).toFixed(5)).join(',')});
  vec4 field=texture(cabinTransfer,clamp(p,vec3(.0),vec3(1.)));
  vec3 moment=(field.rgb-.5)/${momentRange};
  return vec4(moment,field.a+2.*dot(moment,normal));
}
`;
