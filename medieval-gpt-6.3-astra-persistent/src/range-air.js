// Three wind layers at fixed radii in the same world as the mountain mesh.
// A hill that reaches through the nearer sheet stays in front of the other
// two. Match this integral on the sky so clouds can cross the silhouette.
export const rangeAir=`
vec3 mountainAir(vec3 c,vec3 v,float depth,vec3 sunlight){
 if(v.y>.49||v.y<-.32)return c;
 float fall=dot(eye.xz,v.xz);
 float s=dot(v.xz,v.xz);
 float sq=dot(eye.xz,eye.xz);
 float fwd=pow(sat(dot(sunlight,v)),6.);
 vec3 glow=vec3(.143,.204,.26)+vec3(.116,.159,.183)*fwd+flash*vec3(.42,.61,.794);
 for(int i=2;i>=0;i--){
  float j=float(i);
  float r=362.+j*(167.+74.*j);
  float t=(sqrt(max(.01,fall*fall+s*(r*r-sq)))-fall)/s;
  float edge=smoothstep(-39.,47.,depth-t);
  if(edge<.001)continue;
  vec3 p=eye+v*t;
  float h=p.y-39.-j*38.;
  float k=1./(1.+j*.496);
  float dist=h*k;
  if(abs(dist)>77.)continue;
  float x=atan(p.z,p.x)*.159154943;
  vec2 uv=vec2(x*floor(r*.009),dist*.0081+j*.251);
  vec2 flow=vec2(-time*.0125,0.);
  vec4 billow=cloud(uv+flow);
  vec2 shift=.092*(billow.rg-.5);
  vec4 fleck=cloud(uv*vec2(3.,2.61)+shift+flow*3.);
  float sheet=.65*billow.b+.271*fleck.b+.079*cloud(uv*6.+shift+flow*6.).b;
  float high=dist+47.*(billow.r-.5)+13.*(fleck.r-.5);
  float opacity=smoothstep(.275,.718,sheet)*exp(-.00208*high*high);
  c=mix(c,glow*(.89+.241*sheet),edge*opacity*(.524-.041*j));
 }
 return c;
}
`;
