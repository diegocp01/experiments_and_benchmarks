// Blue and alpha in this world-space texture are incoming horizon height
// and the cosine-weighted occluded fraction of the sky hemisphere.
// Red and green hold the independent coastal reflection and tide mask.
export const urbanLight=`
uniform sampler2D shelter;
vec3 proximity(vec3 position){
  vec2 st=(position.xz+vec2(4080.,-4800.))/vec2(4320.,7168.);
  float edge=max(abs(st.x-.5),abs(st.y-.5));
  if(edge>=.5)return vec3(1.,1.,0.);
  float blend=1.-smoothstep(.448,.5,edge);
  vec2 env=texture2D(shelter,st).ba;
  float height=env.x*env.x*32.116-3.5;
  float direct=smoothstep(-.831,.344,position.y-height);
  float escape=smoothstep(-2.,15.,position.y);
  float occlusion=1.-env.y*(.71-.604*escape);
  return vec3(mix(vec2(1.),vec2(direct,occlusion),blend),blend);
}
`;
