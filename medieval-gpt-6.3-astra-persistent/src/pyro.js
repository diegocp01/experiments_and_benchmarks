// In the expanding frame of the charge, advect burning material through
// the pressure-projected lattice. Sample just two neighbouring times.
// The last two cells at every tile boundary are empty.
export const lookup=`
uniform highp sampler3D blast;
const vec3 grid=vec3(4.,3.,4.);
vec3 tile(float j){
 return vec3(mod(j,4.),mod(floor(j*.25),3.),floor(j/12.))/grid;
}
vec2 matter(vec3 uv,vec3 a,vec3 b,float f){
 vec3 v=clamp(uv*.5+.5,.006,.994)/grid;
 return mix(textureLod(blast,a+v,0.).rg,textureLod(blast,b+v,0.).rg,f);
}
`;
export const plume=`
 float frame=47.*pow(clamp(age/3.28,0.,1.),.625);
 vec3 now=tile(floor(frame)),next=tile(min(47.,floor(frame)+1.));
 float phase=fract(frame);
 float theta=seed*12.4631;
 mat2 turn=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
 vec3 moon=sun;
 moon.xz=turn*moon.xz;
 vec3 wind=vec3(.047,.065,-.014)*age;
 vec3 drift=vec3(seed,seed*.357,seed*.911)-wind;
 vec3 n=surface.xyz;
 float charge=surface.w;
 float ageFire=exp(-3.28*max(0.,age-.081))*(1.-smoothstep(.38,1.02,age));
 float ash=smoothstep(0.,.352,age);
 float backLight=pow(max(0.,dot(ray,sun)),4.);
 int count=int(mix(float(SAMPLES),19.,smoothstep(5.,21.,proj)));
 if(clipWater>.5)count=13;
 float stepL=(b-a)/float(count);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+max(0.,fibrePhase));
 vec3 p=eyeLocal+ray*(a+stepL*jitter);
 vec4 acc=vec4(0.);
 for(int i=0;i<count;i++){
  vec3 v=p;p+=ray*stepL;
  float outward=dot(v,n);
  float radial=dot(v,v);
  if(radial>.916||outward<-.68)continue;
  float cut=(1.-smoothstep(.61,.916,radial))*smoothstep(-.666,-.296,outward);
  v-=n*(.148*outward);
  v.xz=turn*v.xz;
  v.y*=1.-.122*expand;
  // Resolved eddies carry much smaller rolling wisps and individual folds
  // along the boundary. Distort in material space to keep the grain moving
  // with the cloud as it expands and disperses.
  vec3 q=v*.153+drift;
  vec3 curl=vec3(grain(q),grain(q.zxy+.345),grain(q.yxz-.136));
  float fine=grain(2.915*q+.032*curl-.36*wind);
  vec3 u=v+(.081+.037*expand)*curl+.038*fine;
  vec2 sampleGas=matter(u,now,next,phase);
  if(sampleGas.r<.004)continue;
  float grit=grain(7.33*q+.037*curl-.982*wind);
  float d=sampleGas.r;
  float fuel=sampleGas.g;
  float crack=.756*fine+.391*grit+.36*curl.y;
  float mass=d*cut*clamp(.95+2.284*crack,.172,2.1);
  // Optical depth to the moon. The outer shells are caught in the cold
  // rim light while the ash behind them stays in near silhouette.
  float occult=.0;
  if(clipWater<.5){
   occult=matter(u+.091*moon,now,next,phase).r;
   occult+=matter(u+.263*moon,now,next,phase).r*1.46;
   #ifdef HIGH
   occult+=matter(u+.524*moon,now,next,phase).r*.872;
   #endif
  }
  float shadow=exp(-1.86*occult);
  float soot=smoothstep(.052,.643,fuel-.24*crack+.19*curl.x);
  vec3 dust=mix(vec3(.149,.126,.102),vec3(.039,.035,.035),soot);
  float skylight=clamp(.313+.315*v.y+.544*crack,.082,.651);
  vec3 scatter=dust*vec3(.666,.844,1.14)*(skylight+.634*shadow);
  scatter+=vec3(.143,.198,.264)*shadow*(flash+.34*backLight);
  // Emission falls faster than absorption as the gas cools. The unlit
  // shell modulates the firelight underneath by front-to-back extinction.
  float oxygen=smoothstep(.03,.43,fuel-.469*d+.74*crack);
  float temperature=clamp((.116+.836*fuel+.62*crack+.289*oxygen)*ageFire,0.,1.);
  float incandescent=temperature*temperature*temperature;
  vec3 gas=vec3(9.67,1.073,.052)*incandescent;
  gas+=vec3(6.32,4.73,1.46)*incandescent*incandescent*temperature;
  gas+=vec3(1.271,.153,.018)*ageFire*ageFire*exp(-5.37*radial);
  vec3 lit=scatter+gas*charge;
  float extinction=(3.72+3.31*ash+2.39*soot)*(1.-.636*incandescent);
  float weight=(1.-acc.a)*(1.-exp(-stepL*mass*opacity*extinction));
  acc+=vec4(lit,1.)*weight;
  if(acc.a>.993)break;
 }
`;
