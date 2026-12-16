import {wingMist} from './condensation.js';
import {depthMetric} from './depth.js';
import {glNoise} from './math.js';
const linear=`
 ${depthMetric}
 vec3 atView(vec2 uv,float z){return vec3((uv-.5)*z*viewScale,-z);}
`;
export const occlusion=`
 uniform float stagger;
 uniform vec2 viewScale;
 uniform sampler2D depthMap;
 ${linear}
 float d(vec2 s){return metres(texture2D(depthMap,s).r);}
 void main(){
  float z=d(q);
  if(z>310.){gl_FragColor=vec4(1.,z,0.,1.);return;}
  vec2 a=vec2(pixel.x,0.)*1.7,b=vec2(0.,pixel.y)*1.7;
  vec3 pos=atView(q,z);
  vec3 l=pos-atView(q-a,d(q-a)),r=atView(q+a,d(q+a))-pos;
  vec3 t=atView(q+b,d(q+b))-pos,w=pos-atView(q-b,d(q-b));
  vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(t.z)<abs(w.z)?t:w));
  float spin=6.283185*fract(stagger+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 v=vec2(cos(spin),sin(spin));
  float radius=clamp(.066*z,.17,1.29);
  vec2 reach=min(vec2(.052),radius/(z*viewScale));
  float acc=0.;
  for(int i=0;i<11;i++){
     v=mat2(-.73737,.67549,-.67549,-.73737)*v;
     vec2 st=q+reach*v*(.126+.087*float(i));
     float zz=d(st);
     vec3 delta=atView(st,zz)-pos;
     float len=length(delta);
     float bounce=max(0.,(dot(delta,N)-.007-.00047*z)/max(.003,len)-.049);
     acc+=bounce*(1.-smoothstep(.12,1.,len/radius));
  }
  float ambient=1.-min(.74,acc*.245);
  gl_FragColor=vec4(ambient,z,0.,1.);
 }`;
const curve=`
 vec3 tone(vec3 v){
   // Slightly compress the most saturated highlights before the shoulder.
   float Y=dot(v,vec3(.2126,.7152,.0722));
   v=mix(v,vec3(Y),.205*smoothstep(1.1,5.5,Y));
   vec3 a=v*(2.09*v+.056);
   vec3 b=v*(2.13*v+.77)+.186;
   return clamp(a/b,0.,1.);
 }
 vec3 develop(vec3 c){
   c=tone(max(c-vec3(.006,.004,.0025),vec3(0.)));
   float luma=dot(c,vec3(.2126,.7152,.0722));
   c=mix(vec3(luma),c,1.012);
   c*=mix(vec3(.84,.995,1.079),vec3(1.023,.991,.956),smoothstep(.022,.68,luma));
   c=pow(clamp(c,0.,1.),vec3(.4545));
   c=vec3(.013,.016,.021)+c*.984;
   float grain=hash21(gl_FragCoord.xy+fract(clock)*101.)+hash21(gl_FragCoord.yx+fract(clock*1.3)*57.)-1.;
   c+=grain*(.014+.008*impact)*(1.-.53*luma);
   return c;
 }`;
export const expose=`
 uniform float clock,impact;
 ${glNoise}
 ${curve}
 void main(){
    gl_FragColor=vec4(develop(texture2D(source,q).rgb),1.);
 }`;
export const grade=`
 uniform sampler2D depthMap,contact,air;uniform float airOn;
 uniform sampler2D chaff;uniform float grainsOn;
 uniform vec2 viewScale;
 uniform mat4 eyeJet;
 uniform highp sampler3D heatNoise;
 uniform vec3 sun;
 uniform float clock,impact,exposure,amount,scan,flash,focus,aperture,shutter,gritAge,stain;
 uniform mat3 early,late;
 uniform mat4 backgroundMove,aircraftMove;
 ${linear}
 ${glNoise}
 uniform float subWeight,stagger;
 ${curve}
 ${wingMist}
 float shade(vec2 uv,float z){
   if(z>300.)return 1.;
   float acc=0.,sum=.0001;
   for(int i=0;i<5;i++){
     vec2 d=vec2(0.);
     if(i>0)d=vec2(i==1?-1.:i==2?1.:0.,i==3?-1.:i==4?1.:0.);
     vec2 a=texture2D(contact,uv+d*pixel*1.98).rg;
     float dz=min(1.,abs(a.y-z)/(.06+.02*z));
     float weight=(1.-dz)*(i==0?2.:1.);
     acc+=weight*(1.-a.x);
     sum+=weight;
   }
   return 1.-acc/sum;
 }
 vec2 travel(vec2 uv,float depth,float moving){
    vec4 ndc=vec4(2.*uv-1.,2.*depth-1.,1.);
    vec4 p=mix(backgroundMove*ndc,aircraftMove*ndc,moving);
    vec2 shift=(p.xy/max(.01,p.w)*.5+.5-uv)*shutter;
    return shift*min(1.,.051/(length(shift)+.00001));
 }
 vec3 integrate(vec2 uv,float z,float depth,float noiseSeed,vec2 sc){
   vec4 ref=texture2D(raw,uv);
   float moving=1.-smoothstep(.31,.69,ref.a);
   vec2 velocity=travel(uv,depth,moving);
   float focusError=abs(1.-focus/z);
   float coc=min(.009,focusError*aperture);
   float smear=length(velocity*sc);
   if(coc+smear<.61*pixel.y)return ref.rgb;
   vec2 dir=vec2(cos(6.28318*noiseSeed),sin(6.28318*noiseSeed));
   vec3 sum=ref.rgb*1.44;
   float weight=1.44;
   const int N=13;
   for(int i=0;i<N;i++){
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     float s=(float(i)+.85*noiseSeed+.075)/float(N);
     float a=fract(float(i)*.461538+.163);
     vec2 p=uv+velocity*(s-.5)+dir*sqrt(a)*coc/sc;
     vec4 scene=texture2D(raw,p);
     float local=1.-smoothstep(.31,.69,scene.a);
     float mask=1.-.96*abs(moving-local);
     float k=(1.-.14*abs(s-.5))*mask;
     sum+=min(scene.rgb,vec3(12.))*k;weight+=k;
   }
   return sum/weight;
 }
 // Closest point on each hot column along the viewing ray. Clip the
 // refractive path against the actual foreground depth. This also covers
 // a view straight through the heat from the rear, where a projected line
 // would collapse to a point or reverse behind the observer.
 vec2 heatOffset(vec3 ray,float limit,float side){
   vec3 eye=eyeJet[3].xyz;
   vec3 dir=mat3(eyeJet)*ray;
   vec2 base=vec2(2.32,side*1.08);
   vec2 crossFlow=dir.yz;
   float n=dot(crossFlow,crossFlow);
   vec2 cuts=(vec2(-6.862,-53.)-eye.x)/(dir.x+.0000001);
   float low=max(.18,min(cuts.x,cuts.y)),hi=min(limit,max(cuts.x,cuts.y));
   if(low>=hi)return vec2(0.);
   float best=dot(crossFlow,base-eye.yz)/max(.00001,n);
   float nearAxis=1.-smoothstep(.0,.046,n);
   float s=clamp(best,low,hi);
   float peak=clamp((-10.26-eye.x)/(dir.x+.0000001),low,hi);
   s=mix(s,peak,nearAxis*.73);
   vec3 point=eye+dir*s;
   float x=-6.845-point.x;
   vec2 h=point.yz-base;
   h.y+=.00032*x*x;
   float radius=.683+.133*x;
   float falloff=smoothstep(.02,1.3,x)*(1.-smoothstep(7.,46.,x));
   float weight=falloff*(1.-smoothstep(.136,1.09,length(h)/max(.05,radius)));
   if(weight<.001)return vec2(0.);
   float scale=mix(1.21,.38,smoothstep(.4,27.,x));
   vec3 w=vec3(point.x*.183,point.yz*.431*scale)+vec3(6.53,.174,-.193*side)*clock;
   vec2 a=textureLod(heatNoise,w,0.).rg-.5;
   vec2 b=textureLod(heatNoise,w*2.58+a.x*.47,0.).rg-.5;
   vec2 curl=vec2(a.y-b.x,a.x+b.y)+.45*vec2(b.y,a.x);
   float view=1.-smoothstep(100.,540.,s);
   float fade=weight*mix(.236,1.,view)*(1.+.291*nearAxis);
   return vec2(.0062,.0106)*curl*fade;
 }
 // A half-size volume is integrated up to the first solid surface.
 // Resolve it against the original depth at each sample so the cloud
 // behind someone's arm does not bleed across their silhouette.
 vec4 airAt(vec2 uv,float z){
   vec2 size=vec2(textureSize(air,0));
   vec2 at=uv*size-.5,f=fract(at);
   vec2 cell=(floor(at)+.5)/size;
   vec4 fog=vec4(0.);
   float total=0.;
   float here=min(48.,z);
   for(int i=0;i<4;i++){
     vec2 offset=vec2(i%2,i/2),p=cell+offset/size;
     vec2 w=1.-abs(f-offset);
     float tint=min(48.,metres(textureLod(depthMap,p,0.).r));
     float far=abs(tint-here)/(.42+.162*here);
     float weight=(.006+w.x*w.y)/(.01+far*far);
     fog+=weight*textureLod(air,p,0.);
     total+=weight;
   }
   return fog/max(.0000001,total);
 }
 float lensDust(vec2 p,vec2 sc,float layer){
   vec2 uv=(p*sc+layer)*vec2(11.2,8.56)*layer;
   vec2 id=floor(uv);
   float seed=hash21(id+5.2*layer);
   float bright=hash21(id.yx-1.5);
   vec2 d=fract(uv)-(.21+.54*vec2(seed,bright));
   float spread=.071+.115*hash21(id+19.);
   float h=exp(-dot(d,d)/(spread*spread));
   float fade=smoothstep(seed*.68+.16,seed*.68+.22,gritAge);
   return fade*h*smoothstep(.73,.9,bright);
 }
 void main(){
   float ratio=pixel.y/pixel.x;
   vec2 sc=vec2(ratio,1.),p=q-.5;
   float r2=dot(p,p);
   vec2 uv=p*(.989+.019*r2)+.5;
   if(scan>.0){
      // Interpolation through the three actual poses keeps the sensor
      // stable when the camera is still. A hard cut resets the readout.
      vec3 ray=vec3((uv-.5)*viewScale,-1.);
      vec3 row=q.y>.5?early*ray:late*ray;
      vec3 adjusted=mix(ray,row,abs(2.*q.y-1.));
      vec2 target=.5+adjusted.xy/(viewScale*max(.04,-adjusted.z));
      vec2 delta=target-uv;
      uv+=delta*min(1.,.013/(length(delta)+.00001));
   }
   float depth=texture2D(depthMap,uv).r;
   float z=metres(depth);
   float blue=fract(stagger+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec3 line=vec3((uv-.5)*viewScale,-1.);
   float n=length(line);
   vec2 refraction=heatOffset(line/n,z*n,1.)+heatOffset(line/n,z*n,-1.);
   uv+=refraction*amount/sc;
   depth=texture2D(depthMap,uv).r;z=metres(depth);
   vec3 c=integrate(uv,z,depth,blue,sc);
   vec2 spread=(.00021+.00119*r2+.00059*impact)*p;
   vec2 ca=vec2(texture2D(raw,uv+spread).r,texture2D(raw,uv-spread).b);
   c.rb=mix(c.rb,ca,.274);
   c*=shade(uv,z);
   c=liftMist(c,line/n,z*n,blue);
   vec3 glow=texture2D(bloom,uv).rgb;
   c+=glow*vec3(.221,.195,.169);
   vec2 rel=(uv-sun.xy)*sc;
   float d=length(rel);
   float unblocked=sun.z;
   if(sun.z>.002&&all(lessThan(abs(sun.xy-.5),vec2(.493)))){
      float pass=0.;
      for(int i=0;i<7;i++){
        float theta=float(i)*.8976;
        vec2 checkSun=sun.xy+vec2(cos(theta),sin(theta))*.0076/sc;
        pass+=smoothstep(2270.,4660.,metres(texture2D(depthMap,checkSun).r));
      }
      unblocked*=.12+.88*pass/7.;
   }
   vec2 axis=(sun.xy-.5)*sc;
   float ghost=exp(-29.*length(p*sc+axis*.68));
   float apertureRing=length((p*sc+axis*.431));
   float reflection=(1.-smoothstep(.034,.045,apertureRing))*.017+exp(-abs(apertureRing-.04)*350.)*.013;
   c+=unblocked*(vec3(1.,.508,.224)*(.035*exp(-d*1.58)+.267*exp(-d*6.4)+.126*exp(-abs(rel.y)*142.-d*3.2)) + vec3(.033,.069,.045)*ghost+vec3(.325,.73,.46)*reflection);
   if(airOn>.5){
      vec4 cloud=airAt(uv,z);
      c=c*(1.-cloud.a)+cloud.rgb;
   }
   if(grainsOn>.5){
      vec4 bits=texture2D(chaff,uv);
      c=c*(1.-bits.a)+bits.rgb;
   }
   c+=flash*vec3(.036,.021,.01);
   if(stain>.0&&gritAge>.1){
      float grime=lensDust(q,sc,1.)+.64*lensDust(q,sc,1.87);
      c=mix(c,vec3(.137,.083,.051)+glow*.89,stain*.28*grime);
   }
   c*=exposure*(1.-.635*r2+.115*r2*r2);
   if(subWeight>0.){
     gl_FragColor=vec4(c*subWeight,1.);
     return;
   }
   c=develop(c);
   gl_FragColor=vec4(c,1.);
 }`;
