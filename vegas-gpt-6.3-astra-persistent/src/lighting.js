// A small analytic light field for the exposed rooms. Sample the closest
// fixtures and evaluate falloff, colour spill, and polished highlights in
// world space, so the light stays on the furnishing as the camera turns.
export const roomsGLSL = `
vec3 roomLamp(vec3 p){
  if(p.x< -23.82){
    return vec3(clamp(floor((p.x+33.974)/3.682+.5),0.,2.)*3.682-33.974,3.17,p.z< -6.325?-7.53:-5.12);
  }
  if(p.x< -10.68){
    float x=clamp(floor((p.x+21.3)/2.08+.5),0.,5.)*2.08-21.3;
    return vec3(x,3.73,p.z< -8.9?-9.99:-7.81);
  }
  if(p.x< -4.694)return vec3(-7.617,4.3,-7.11);
  if(p.x<6.22){
    return vec3(.663+sign(p.x-.663)*3.18,2.99,-8.25);
  }
  return vec3(clamp(floor((p.x-13.689)/3.69+.5),-1.,1.)*3.69+13.689,3.23,-8.39);
}
vec3 roomField(vec3 p,vec3 n,vec3 v,float metal){
  vec3 delta=roomLamp(p)-p;
  bool cool=p.x< -23.82;
  vec3 source=cool?vec3(.88,.95,1.12):vec3(1.,.682,.366);
  if(cool)delta.x=sign(delta.x)*max(0.,abs(delta.x)-.89);
  float d2=dot(delta,delta);
  vec3 L=normalize(delta);
  float lambert=max(0.,dot(n,L));
  float diffuse=(.15+.85*lambert)*3.23/(1.+d2*.74);
  float spec=pow(max(dot(reflect(-L,n),v),0.),mix(25.,12.,metal));
  float shaft=exp(-dot(delta.xz,delta.xz)*.657);
  vec3 c=source*(diffuse*(.54+shaft*.38)+spec*(.36+metal*1.37));
  if(p.x> -4.694&&p.x<6.22){
    float r=length(p.xz-vec2(.61,-8.95));
    c+=vec3(.98,.76,.47)*(.08+.46*exp(-.63*r*r))*(.65+.35*n.y);
  }
  if(p.x< -10.68&&!cool){
    float nearReels=exp(-abs(p.z+10.72)*1.72)+exp(-abs(p.x+16.913)*2.11);
    c+=mix(vec3(.09,.32,1.),vec3(1.,.04,.29),.5+.5*cos(p.x*3.7+p.z))*nearReels*.49;
  }
  return c;
}
`
