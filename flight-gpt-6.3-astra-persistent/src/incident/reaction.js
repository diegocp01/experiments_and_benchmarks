// Coordinates are in metres from the inlet. The undisturbed flow is
// towards +Z, while the compressor pressure pulse briefly escapes along -Z.
// Model a burning layer on a turbulent mixed-gas boundary, with dimmer
// fuel-rich folds behind it. This is a visual model, not an engine solver.
export const reaction=/* glsl */`
vec3 emission(float heat){
  vec3 carbon=vec3(.306,.007,.0014);
  vec3 ember=vec3(2.28,.126,.005);
  vec3 gold=vec3(8.9,1.023,.036);
  vec3 yellow=vec3(19.34,5.61,.373);
  vec3 white=vec3(30.77,14.16,3.09);
  vec3 a=mix(carbon,ember,smoothstep(.0,.39,heat));
  vec3 b=mix(gold,yellow,smoothstep(.58,.911,heat));
  return mix(mix(a,b,smoothstep(.33,.72,heat)),white,smoothstep(.839,1.061,heat));
}

// An inlet surge is hottest on one sector of the annulus. The broad plug
// of gas rolls over when it meets the slipstream. Let each fold lose its
// own momentum. This avoids a straight cutoff across the advancing front.
vec2 inlet(vec3 p,inout vec2 bend,inout float residual){
  float outflow=max(-p.z,0.);
  float azimuth=-2.77+t*4.58-outflow*.27;
  vec2 sector=vec2(cos(azimuth),sin(azimuth));
  vec2 a=p.xy-vec2(-.039,-.131)*outflow;
  float swell=smoothstep(.18,1.86,outflow);
  a+=vec2(.211,.283)*swell*sector;
  float r=length(a);
  if(r>1.54)return vec2(0.);
  float duct=1.-smoothstep(.837,1.017,length(p.xy))*(1.-smoothstep(.0,.163,outflow));
  vec3 q=vec3(a+vec2(-a.y,a.x)*(.073*azimuth),.69*p.z+t*9.42);
  vec2 fold=eddy(q*.224+vec3(.157,.372,.451));
  vec2 curl=eddy(q*.447+vec3(.093*fold,.151*t));
  vec2 streak=eddy(q*vec3(1.23,1.37,.709)+vec3(curl*.208,.084*fold.x));
  vec2 tear=eddy(q*vec3(2.68,2.29,1.73)+vec3(streak*.093,.451));
  vec2 swirl=fold*.69+curl*.49+streak*.32+tear*.179;
  float first=1.-smoothstep(.131,.25,t);
  float travel=max(.013,t-.009)*29.;
  float second=max(.0,t-.18)*20.;
  float front=mix(min(second,1.265),min(travel,2.21),first);
  front*=.804+.388*dot(a,sector)+.734*fold.x+.506*swirl.y;
  float wave=1.-smoothstep(.47,1.0,outflow/max(.043,front));
  float edge=.491+.095*swell+.211*fold.y;
  float radius=abs(r-edge);
  float radial=.281+.106*swell+.242*swirl.x;
  // The staggered middle layer rolls back around the rim, receding
  // faster at the outer lip than the hot gas crossing the fan.
  float rich=.433-radius*1.438-.174*outflow+1.308*swirl.x+.418*curl.y;
  rich+=.287*dot(a,sector)-.285*smoothstep(.926,1.39,r);
  float chamber=duct*(1.-smoothstep(.361,.894,p.z));
  float plume=wave*chamber*(1.-smoothstep(radial+.022,radial+.34,radius));
  float pressure=clamp(pulse.y+.031*pulse.x,0.,1.);
  float boundary=smoothstep(-.016,.149,rich)*(1.-smoothstep(.279,.621,rich));
  float hot=clamp(.241+.607*boundary+.816*swirl.y+.21*tear.x-.142*outflow-.102*r,.0,1.16);
  float reactive=smoothstep(-.021,.151,rich)*plume;
  float temp=hot*(.445+.55*pressure)*(.51+.49*wave);
  float fuel=pressure*(.054+.649*boundary+.31*max(0.,rich))*reactive;
  // Gas and fine carbon follow the slipstream back after the reversal.
  float ash=smoothstep(.092,.191,t)*(1.-smoothstep(.248,.476,t));
  float halo=(1.-smoothstep(.52,1.48,r))*(1.-smoothstep(.487,1.921,outflow));
  residual+=ash*chamber*halo*max(.0,.314+1.16*swirl.y);
  bend+=(streak+.63*tear+.45*curl)*(pressure+.305*ash)*halo;
  return vec2(temp,fuel);
}

// Two unequal vents in the torn fan cowl. Hot gas initially travels
// outwards; residual oil leaves in a lower, narrower band which folds aft.
vec2 leak(vec3 p,inout vec2 bend,inout float aerosol){
  float d=max(0.,p.z-1.027);
  float open=smoothstep(.809,1.206,p.z)*smoothstep(.994,1.133,length(p.xy));
  if(open<.001)return vec2(0.);
  float turn=1.-exp(-d*2.643);
  float clock=t-.047*d;
  float lift=sin(clock*33.4)*.121+.061*sin(clock*54.25+.72);
  vec2 axis=vec2(1.069+.569*turn,.387+lift-.155*turn-.035*d);
  vec2 a=p.xy-axis;
  float shape=length(a*vec2(.8,.998));
  if(shape>1.157)return vec2(0.);
  vec3 q=vec3(p.xy*1.29,d*.677-t*15.83);
  vec2 roll=eddy(q*vec3(.431,.382,.193)+vec3(.017,.69,.217));
  vec2 f=eddy(q*vec3(.914,.84,.373)+vec3(roll*.197,.109*t));
  vec2 g=eddy(q*vec3(2.27,2.11,.879)+vec3(f*.153,roll.y*.11));
  vec2 h=eddy(q*vec3(4.12,3.98,1.41)+vec3(g*.081,f.x));
  vec2 torn=roll*.47+f*.417+g*.289+h*.207;
  vec2 offset=a+torn*.297;
  float valve=pulse.z;
  float width=.082+.061*turn+.079*valve;
  float hot=length(offset*vec2(.962,1.23))/width;
  // A higher strip under the torn laminate and a hot lower spray
  // detach from the main jet with different exposure to the airflow.
  vec2 upper=offset+vec2(.196,-.338+.151*turn-.065*d);
  float top=length(upper*vec2(.899,1.12))/(.094+.053*turn);
  vec2 lower=offset+vec2(.062,.234+.106*turn+.084*d+.112*sin(25.*clock));
  float drop=length(lower*vec2(1.24,.793))/(.061+.052*turn);
  float distance=min(hot,min(top+.454+.297*turn,drop+.294+.206*turn));
  float mixture=.914-.89*distance+.858*torn.y+.617*f.x+.393*h.x;
  float layer=smoothstep(-.112,.187,mixture)*(1.-smoothstep(.458,1.09,mixture));
  float extent=.533+1.81*valve+1.27*roll.x+.669*torn.y;
  float launch=smoothstep(.028,.057,clock);
  float presence=(1.-smoothstep(.236,1.,d/max(.21,extent)))*open*launch;
  float local=clamp(.208+.689*layer+.565*torn.x+.096*mixture-.168*d,.0,1.14);
  float temperature=local*(.49+.568*valve)*(.482+.518*presence);
  float fuel=presence*valve*smoothstep(-.18,.067,mixture)*(.226+1.91*layer+.419*local);
  float wisps=pulse.w*open*launch*(1.-smoothstep(.437,4.32,d))*max(.0,.831-.749*drop+1.367*torn.x);
  aerosol+=wisps*.629;
  fuel+=wisps*.53;
  temperature=max(temperature,.239*wisps+.237*pulse.w);
  bend+=(g+.476*f+.768*h)*(.92*valve+.367*pulse.w)*(1.-smoothstep(.536,1.1,shape));
  return vec2(temperature,fuel);
}

// A short-lived companion flash clears the smaller core nozzle.
vec2 tailFlash(vec3 p,inout vec2 bend){
  float d=p.z-3.98;
  float r=length(p.xy);
  if(d<0.||r>1.14)return vec2(0.);
  vec3 q=vec3(p.xy,d*.391-t*17.);
  vec2 a=eddy(q*.559),b=eddy(q*1.46+vec3(a*.103,.129));
  float core=smoothstep(.22,.43,r+.067*d)*(1.-smoothstep(.48,.812,r));
  float k=max(0.,core-.311+a.x+b.y*.461);
  float fuel=k*pulse.y*(1.-smoothstep(.31,2.23,d));
  bend+=b*fuel;
  return vec2(clamp(k*.831,.0,1.1)*pulse.y,1.27*fuel);
}
`;
