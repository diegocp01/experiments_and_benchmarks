// Decoded in view space so the blend width has a consistent size in metres
// across all zoom levels. The reflection pass uses its own depth test.
export const softDepth=`
uniform sampler2D opaqueDepth;
uniform float softDepth;
uniform vec2 depthRatio;
float depthInMetres(){
 vec3 value=texelFetch(opaqueDepth,ivec2(gl_FragCoord.xy*depthRatio),0).gba;
 return dot(value,vec3(65536.,256.,1.))*(255./32768.);
}
`;
// Shared deformation for the colour, reflection and directional depth passes.
const shapes=`
uniform float time;
in vec4 pigment;
#ifdef GROVE
in vec4 forest;
in vec2 spread;
#ifdef MEADOW
 uniform vec3 eye;
#endif
#endif
#ifdef JACKDAW
in vec2 joint;
in vec4 birdPos,birdTurn,birdWing;
mat2 rotateBird(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void roost(inout vec3 p,inout vec3 n){
 float open=min(1.,birdWing.x),beat=birdWing.y,glide=max(0.,birdWing.x-1.);
 float flight=birdWing.z;
 if(joint.x==1.){
  mat2 head=rotateBird(birdTurn.w);
  p.z-=.067;p.xz=head*p.xz;p.z+=.067;n.xz=head*n.xz;
 }else if(joint.x==2.){
  mat2 fold=rotateBird(1.281*flight);
  p.y+=.035;p.yz=fold*p.yz;p.y-=.035;n.yz=fold*n.yz;
 }else if(joint.x==3.){
  float side=sign(p.x),span=abs(p.x);
  float inner=mix(.17+.864*cos(beat),.152,glide);
  float outer=mix(.829*cos(beat-.941)-.037,-.063,glide);
  vec3 wing=p;
  mat2 lift=rotateBird(side*inner);
  mat2 tip=rotateBird(side*outer);
  float elbow=max(0.,span-.271);
  wing.xy=lift*vec2(side*(span-elbow-.043),p.y-.041)
      +tip*vec2(side*elbow,0.)+vec2(side*.043,.041);
  float flex=smoothstep(.194,.401,span);
  wing.z+=.124*elbow*sin(beat-.647)*(1.-glide);
  vec3 folded=vec3(side*(.071+(p.y-.012)*.311-.044*span),.065+.345*(p.z-.076),.118-.719*span+.183*p.z);
  p=mix(folded,wing,open);
  vec2 normalXY=mix(lift*n.xy,tip*n.xy,flex);
  n=normalize(mix(vec3(side*n.y,-n.z,n.x*side),vec3(normalXY,n.z),open));
 }else if(joint.x==4.){
  mat2 fan=rotateBird(.171*(1.-flight)+.107*flight*sin(beat-.73));
  p.x*=.53+.47*open;
  p.yz=fan*p.yz;n.yz=fan*n.yz;
 }
 mat2 bank=rotateBird(birdTurn.z),pitch=rotateBird(birdTurn.y),yaw=rotateBird(-birdTurn.x);
 p.xy=bank*p.xy;n.xy=bank*n.xy;
 p.yz=pitch*p.yz;n.yz=pitch*n.yz;
 p.xz=yaw*p.xz;n.xz=yaw*n.xz;
 p=p*birdPos.w+birdPos.xyz;
}
#endif
#ifdef PEOPLE
in vec2 joint;
in vec4 personData;
uniform highp sampler2D bones;
uniform highp sampler2D dyes;
mat3x4 pose(int id,int part) {
 int i=part*3;
 return mat3x4(texelFetch(bones,ivec2(i,id),0),texelFetch(bones,ivec2(i+1,id),0),texelFetch(bones,ivec2(i+2,id),0));
}
#endif
#ifdef SILK
in vec4 silk;
#endif
#ifdef COLLAPSE
in vec4 piece;
uniform highp sampler2D fracturePose;
#endif
#ifdef CHIP
in vec4 offset,spin;
#endif
#if defined(COLLAPSE) || defined(CHIP)
vec3 rotateStone(vec3 v,vec3 axis,float theta){
 float c=cos(theta),s=sin(theta);
 return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);
}
#endif
void shape(out vec3 p, out vec3 N, out vec3 color){
 p=position;N=normal;color=pigment.rgb;
 #ifdef GROVE
  mat2 m=mat2(cos(spread.x),sin(spread.x),-sin(spread.x),cos(spread.x));
  p.xz=m*p.xz*spread.y;N.xz=m*N.xz;
  #ifdef MEADOW
    float fd=distance(eye,forest.xyz);
    p.y*=1.-smoothstep(26.,49.,fd);
    p.y-=.095*smoothstep(26.,47.,fd);
    color*=.774+.31*fract(forest.x*14.33);
  #endif
  p=forest.xyz+p*forest.w;
  p.x+=.104*position.y*sin(time*1.4137167+forest.z*.4+forest.x*.21);
 #endif
 #ifdef JACKDAW
  roost(p,N);
 #endif
 #ifndef PEOPLE
  if(abs(pigment.a*255.-29.)<.1){
   float phase=p.z*.789+p.x*.493;
   float t=time*.07853981634;
   float gust=.31+.57*sin(19.*t+phase)+.34*cos(49.*t+phase*2.);
   p.x+=.078*uv.y*uv.y*gust;p.z+=.036*sin(24.*t+phase)*uv.y;
  }
  if(pigment.a*255.>29.5&&pigment.a*255.<30.5){
   bool near=p.z>-2.;
   float k=near?16.:19.;
   float d=abs(p.x-(near?-6.326:-3.496));
   float f=1.-smoothstep(.071,.685,d);
   p.y+=.017*f*(.63+.37*cos(3.6*p.z))*sin(time*.07853981634*k+p.z*.61);
  }
 #endif
 #ifdef PEOPLE
  int id=int(personData.x+.5);
  mat3x4 b=pose(id,int(joint.x+.5));
  if(joint.x==13.&&personData.y<.5){
   float angle=time*.07853981634;
   p.z+=p.y*p.y*(.085*sin(53.*angle+float(id)*.43+4.*p.x)+.036*cos(77.*angle+float(id)*.31+p.x*10.));
   p.x+=p.y*.076*sin(21.*angle+float(id)*.43);
  }
  int fabric=int(pigment.w*255.+.5);
  if(personData.y>.5&&fabric==25){
    float a=time*.07853981634;
    if(joint.x==15.)p.xz+=p.y*p.y*vec2(.082*sin(67.*a+p.y*7.3+float(id)),.057*cos(39.*a-p.y*6.2));
    if(joint.x==1.&&joint.y==2.)p.x+=.022*sin(67.*a+p.y*23.1+float(id));
    if(joint.x==2.&&p.y>.212)p.x+=.041*smoothstep(.215,.385,p.y)*sin(18.*a+float(id)+sign(p.x));
  }
  if(fabric==27||fabric==34){
   float blink=sin(time*.07853981634*float(14+id%7)+float(id)*14.324);
   float close=max(personData.z,smoothstep(.987,.9998,blink));
   if(fabric==27){
    p.y=mix(p.y,.14,close);
    p.z-=.015*close;
   }else p.yz+=uv*.906*close;
  }
  if(joint.x==2.&&personData.y<.5){
   float jaw=personData.w*.013*smoothstep(.044,.092,p.z);
   float lower=1.-smoothstep(.073,.077,p.y);
   if(fabric==32)lower=1.-uv.y;
   if(fabric==31)lower=1.;
   p.y-=jaw*lower;
   p.z-=jaw*lower*.237;
   // Variation in cheek width and skull depth follows all facial details.
   p.x*=1.+.051*sin(float(id)*16.341);
   p.z*=1.+.038*cos(float(id)*6.477);
   // Shared by the skull, lips, lashes and hair so the features continue
   // to register as the proportions vary from one person to another.
   float beat=time*.0785398163,seed=float(id)*.70491;
   float lift=sin(beat*19.+seed)+.4*cos(beat*37.+seed);
   float brow=(1.-smoothstep(.006,.023,abs(p.y-.164)))*smoothstep(.063,.103,p.z);
   p.y+=brow*(.0026*lift+.0047*personData.w);
   p.x+=p.x*.062*lift*brow;
   float lips=(1.-smoothstep(.004,.016,abs(p.y-.073)))*(1.-smoothstep(.023,.042,abs(p.x)));
   p.z+=lips*.0038*personData.w*smoothstep(.055,.094,p.z);
   float cheek=1.-smoothstep(.039,.111,p.y);
   p.x*=1.+.076*cheek*cos(1.732*float(id));
   p.y+=.0067*cheek*sin(1.651*float(id));
   p.y+=.035*p.x*(1.-smoothstep(.14,.192,p.y))*sin(float(id)*12.057);
  }
  if(joint.x==14.&&fabric==15){
   float wind=time*.07853981634;
   p.x+=uv.x*(.112*sin(uv.x*9.-wind*64.+float(id))+.067*sin(uv.x*15.-wind*96.+2.*uv.y));
   p.y+=uv.x*.084*sin(uv.x*6.-wind*31.+float(id));
  }
  if(fabric==36){
   float t=clamp((p.z-.413)/.713,0.,1.);
   vec3 buckle=vec4(sign(p.x)*.128,-.243,.335,1.)*pose(id,2);
   vec3 home=vec4(sign(p.x)*.149,.542,1.126,1.)*b;
   p=vec4(p,1.)*b+t*(buckle-home);
  }else if(joint.x==1.&&p.y<-.065&&(fabric==8||fabric==10||fabric==33)){
   // The loose hem follows the two knees and ankles independently. Keep the
   // front folds over the forward leg even on a steep climb.
   mat3x4 pelvis=pose(id,0);
   vec3 hip=vec4(0.,0.,0.,1.)*pelvis;
   vec3 forward=vec4(0.,0.,1.,0.)*pelvis;
   float k=smoothstep(.36,.819,-p.y);
   vec3 left=mix(vec4(0.,0.,0.,1.)*pose(id,9),vec4(0.,.012,0.,1.)*pose(id,11),k);
   vec3 right=mix(vec4(0.,0.,0.,1.)*pose(id,10),vec4(0.,.012,0.,1.)*pose(id,12),k);
   float a=dot(left-hip,forward)/dot(forward,forward);
   float r=dot(right-hip,forward)/dot(forward,forward);
   float stride=smoothstep(0.,.39,-p.y);
   float limb=mix(a,r,smoothstep(-.15,.15,p.x));
   float extent=mix(min(a,r),max(a,r),smoothstep(-.111,.111,p.z));
   extent=mix(limb,extent,.43)*stride;
   float front=sign(p.z);
   vec3 cloth=p+vec3(p.x*.148,.042+abs(a-r)*.049,extent*.985+front*.049);
   cloth.z+=.012*sin(46.*p.y+23.*p.x+time*2.984513);
   cloth.y+=.011*sin(31.*p.x+time*3.691371)*k;
   p=mix(vec4(p,1.)*b,vec4(cloth,1.)*pelvis,smoothstep(.069,.274,-p.y));
  }else p=vec4(p,1.)*b;
  N=normalize(vec4(N,0.)*b);
  if(joint.y>.5)color*=texelFetch(dyes,ivec2(int(joint.y+.5),id),0).rgb;
 #endif
 #ifdef SILK
  float u=uv.x,v=uv.y;
  float t=time*.07853981634;
  float ripple=sin(u*6.5-t*53.+silk.x+v*.43);
  float wave=sin(u*12.-t*81.+silk.x*3.+v*1.72);
  float f=silk.y*u;
  float amp=sin(t*13.+silk.x)*.039+.15;
  p.y+=f*(.085*ripple+.028*wave-.1+.09*sin(t*17.+silk.x));
  p.z+=f*(ripple*amp+.08*wave+.09*cos(t*13.+silk.x));
  p.x-=f*(.045+.027*wave);
  N=normalize(vec3(-.35*ripple-u*(amp*6.5*cos(u*6.5-t*53.+silk.x+v*.43)+.96*cos(u*12.-t*81.+silk.x*3.+v*1.72)),.15*wave,1.));
 #endif
 #ifdef COLLAPSE
  if(piece.w>.1){
   int id=int(piece.w-.5);
   vec4 shift=texelFetch(fracturePose,ivec2(0,id),0);
   vec4 size=texelFetch(fracturePose,ivec2(1,id),0);
   vec3 axis=normalize(vec3(.764,size.y-.41,1.-size.y));
   p=piece.xyz+shift.xyz+size.x*rotateStone(p-piece.xyz,axis,shift.w);
   N=rotateStone(N,axis,shift.w);
  }
 #endif
 #ifdef CHIP
  vec3 axis=normalize(vec3(spin.y,spin.z,spin.w));
  vec3 scale=vec3(.921,abs(spin.z),.983+spin.w*.37);
  if(spin.z<0.){scale.y*=.192;color*=vec3(.41,.544,.763);}
  p=offset.xyz+rotateStone(p*scale,axis,spin.x)*offset.w;
  N=rotateStone(normalize(N/scale),axis,spin.x);
  color*=.857+.264*spin.y;
 #endif
 p=(modelMatrix*vec4(p,1.)).xyz;
 N=normalize(mat3(modelMatrix)*N);
}
`;
export const solidVert=shapes+`
out vec3 worldP;
out vec3 worldN;
out vec2 tex;
out vec3 baseTint;
flat out int mat;
#ifdef PEOPLE
flat out float complexion;
#endif
void main(){
 shape(worldP,worldN,baseTint);
 mat=int(pigment.a*255.+.5);tex=uv;
 #ifdef PEOPLE
 complexion=fract(sin(personData.x*71.73+.072)*213.79);
 if(mat==27){
  float angle=time*.07853981634,seed=personData.x*143.7;
  // Rapid changes in gaze interspersed with longer fixations.
  tex.x+=.263*(smoothstep(-.14,.14,sin(angle*21.+seed))-.5)+.089*sin(9.*angle+seed);
  tex.y+=.172*(smoothstep(-.1,.1,sin(angle*17.-seed*.491))-.5);
 }
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);
}
`;
export const zVert=shapes+`
void main(){
 vec3 p,n,c;
 shape(p,n,c);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
export const zFrag=`
out vec4 fragColor;void main(){fragColor=vec4(0.);}
`;
export const shared=`
precision highp sampler2DArray;
uniform highp sampler2DArray relief;
uniform float time,flash;
uniform vec3 eye;
uniform vec4 bursts[12];
vec4 cloud(vec2 uv){return texture(relief,vec3(uv,9.));}
float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float sq(float v){return v*v;}
float sat(float v){return clamp(v,0.,1.);}
vec3 skyTint=vec3(.061,.114,.191);
vec3 flashColor=vec3(.58,.77,1.);
vec3 haze(vec3 color,vec3 p){
 float d=length(eye-p);
 float h=smoothstep(-6.,2.,p.y);
 float low=exp(-max(0.,.52*(p.y+eye.y)-3.)*.051);
 float nearD=min(d,100.);
 float farD=max(0.,d-84.);
 float optical=nearD*(.00079+.00155*low)+farD*(.00196+.00314*low);
 float f=1.-exp(-optical);
 float facing=pow(sat(dot(normalize(p-eye),normalize(vec3(-.783,.396,-.519)))),8.);
 vec3 fog=mix(vec3(.043,.076,.123),vec3(.105,.142,.178),smoothstep(90.,563.,d));
 fog+=vec3(.05,.095,.145)*facing+flash*flashColor*.43;
 return mix(color,fog,f*h);
}
`;
export const solidFrag=shared+`
in vec3 worldP,worldN,baseTint;
in vec2 tex;
flat in int mat;
#ifdef PEOPLE
flat in float complexion;
#endif
uniform highp sampler2DArray art;
uniform vec4 scars[16];
uniform highp usampler3D lightIndex;
uniform highp usampler2D movingIndex;
uniform highp sampler2D movingLight;
uniform highp sampler2D lightTable;
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunVP;
uniform mat4 lampVP[9];
uniform highp sampler2DShadow lampMap;
uniform float lampTexel;
float lampVisibility(int id,vec3 p,vec3 N){
 vec4 ndc=lampVP[id]*vec4(p+N*.014,1.);
 vec3 q=ndc.xyz/max(.001,ndc.w);
 float fade=1.-smoothstep(.797,.992,max(abs(q.x),abs(q.y)));
 if(fade<=0.||ndc.w<.22)return 1.;
 vec2 tile=vec2(id%3,id/3);
 vec3 s=vec3((tile+.5+.5*q.xy)/3.,.5+.5*q.z-.00032);
 float r=lampTexel*1.127;
 float a=texture(lampMap,s);
 a+=texture(lampMap,s+vec3(.2,.96,0.)*r);
 a+=texture(lampMap,s+vec3(-.96,.2,0.)*r);
 a+=texture(lampMap,s+vec3(-.2,-.96,0.)*r);
 a+=texture(lampMap,s+vec3(.96,-.2,0.)*r);
 return mix(1.,.114+.1772*a,fade);
}
uniform vec3 sun;
uniform float clipWater;
uniform float sunTexel;
uniform float simple;
out vec4 fragColor;
float visible(vec3 p,vec3 n) {
 vec3 s=(sunVP*vec4(p+n*.043,1.)).xyz*.5+.5;
 if(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))return 1.;
 s.z-=.000095;
 float r=sunTexel*1.27;
 float v=texture(sunDepth,s);
 if(simple>.5)return v;
 v+=texture(sunDepth,s+vec3(-.76,-.41,0.)*r);
 v+=texture(sunDepth,s+vec3(.33,-.84,0.)*r);
 v+=texture(sunDepth,s+vec3(.89,.29,0.)*r);
 v+=texture(sunDepth,s+vec3(-.23,.90,0.)*r);
 return v*.2;
}
vec3 perturb(vec3 n,vec2 deriv,vec3 dx,vec3 dy,vec2 ux,vec2 uy){
 vec3 s=cross(dy,n),t=cross(n,dx);
 vec3 u=s*ux.x+t*uy.x, v=s*ux.y+t*uy.y;
 float k=inversesqrt(max(1.e-14,max(dot(u,u),dot(v,v))));
 return normalize(n+(u*deriv.x+v*deriv.y)*k);
}
vec3 fireColor(float hue){return mix(vec3(1.,.323,.066),vec3(1.,.60,.23),hue);}
vec3 spec(vec3 n,vec3 v,vec3 l,float rough,vec3 F) {
 vec3 h=normalize(v+l);
 float nh=sat(dot(n,h)),nv=sat(dot(n,v)),lh=sat(dot(l,h));
 float a=rough*rough, a2=a*a;
 float D=a2/(3.14159*sq(nh*nh*(a2-1.)+1.));
 float k=.5*a;
 vec3 fr=F+(1.-F)*pow(1.-lh,5.);
 return fr*(D/(4.*mix(nv,1.,k)*mix(sat(dot(n,l)),1.,k)+.045));
}
void main(){
 vec3 p=worldP;
 vec3 N=normalize(worldN);
 if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(eye-p);
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec2 tx=dFdx(tex),ty=dFdy(tex);
 if(clipWater>.5 && p.y<-.05)discard;
 vec3 rgb=baseTint;
 #ifdef COUNTRY
 if(length(p.xz)>174.){
  vec3 albedo=rgb*rgb;
  vec3 source=albedo*(vec3(.058,.115,.186)+vec3(.324,.46,.72)*sat(dot(N,sun))+.69*flash);
  if(mat==11)source=albedo*2.5;
  fragColor=vec4(haze(source,p),1.);
  return;
 }
 #endif
 float rough=.78,metal=0.,bump=.34,damp=0.;
 vec3 emit=vec3(0.);
 int layer=7;
 vec2 scale=vec2(.76);
 if(mat==1){layer=0;scale=vec2(.128,.221);bump=1.23;}
 if(mat==2){layer=1;scale=vec2(.222,.23);rough=.44;bump=1.;}
 if(mat==3||mat==37){layer=2;scale=vec2(.59,.28);rough=.66;bump=.70;}
 if(mat==4||mat==28){layer=3;scale=vec2(.158,.22);bump=1.6;rough=.71;}
 if(mat==5||mat==6){layer=mat-1;scale=vec2(.129);bump=1.22;rough=mat==5?.62:.89;}
 if(mat==7){layer=6;scale=vec2(.194);rough=.57;bump=1.09;}
 if(mat==38||mat==8||mat==33||mat==14||mat==15||mat==20||mat==30){layer=10;scale=vec2(mat==8||mat==33?1.97:.716);rough=.83;bump=.53;}
 if(mat==9){metal=.71;rough=.34;scale=vec2(1.93);}
 if(mat==10){metal=.66;rough=.32;scale=vec2(2.1);}
 if(mat==18){layer=8;scale=vec2(.37,.234);bump=.87;}
 if(mat==26){layer=11;scale=vec2(3.01);rough=.504;bump=1.09;metal=.65;}
 if(mat==25){layer=12;scale=vec2(4.21,2.07);rough=.44;bump=.81;}
 if(mat==19||mat==27||mat==31||mat==32){rough=mat==19?.514:.32;scale=vec2(2.65);bump=mat==27?.0:.088;}
 vec2 detailUV=tex;
 #ifdef PEOPLE
 if(mat==35||mat==19||mat==31){
  layer=14;bump=.312;scale=vec2(3.91);rough=mat==31?.357:.553;
  detailUV=vec2(tex.x,fract(tex.y))+.433*vec2(complexion,sin(complexion*51.74));
 }
 if(mat==34){bump=0.;rough=.404;}
 #endif
 #if !defined(PEOPLE) && !defined(GROVE)
 float crevice=1.;
 if((mat==1||mat==7||mat==2||mat==18)&&simple<.5&&distance(eye,p)<16.){
   // Invert the screen Jacobian to trace the viewing ray through the
   // mortar, including on the circular courses of the gatehouse.
   vec3 du=cross(dy,N),dv=cross(N,dx);
   float area=dot(du,dx);
   float fade=1.-smoothstep(8.,16.,distance(eye,p));
   float reliefDepth=mat==18?.011:mat==2?.019:.032;
   vec2 slope=(tx*dot(du,V)+ty*dot(dv,V))*sign(area)/max(.0000000001,abs(area));
   vec2 travel=reliefDepth*fade*slope/max(.322,dot(N,V));
   int channel=mat==1?0:mat==2?1:mat==7?2:3;
   float prev=1.,height=0.,z=0.;
   for(int i=0;i<9;i++){
    z=float(i)*.125;
    vec2 coord=(tex-travel*z)*scale;
    height=textureGrad(relief,vec3(coord,15.),tx*scale,ty*scale)[channel];
    float diff=1.-z-height;
    if(diff<=.0){z-=.125*diff/(diff-prev-.00001);break;}
    prev=diff;
   }
   detailUV-=travel*z;
   crevice=1.-fade*.302*(1.-smoothstep(.18,.606,height));
 }
 #endif
 vec4 field=textureGrad(relief,vec3(detailUV*scale,float(layer)),tx*scale,ty*scale);
 vec3 n=perturb(N,(field.rg-.5)*bump*2.,dx,dy,tx*scale,ty*scale);
 float mineral=(field.a-.5);
 float grain=field.b*1.594;
 #if !defined(PEOPLE) && !defined(GROVE)
 grain*=crevice;
 if(mat==37||mat==38){
   // A carbon crust broken by bright, narrow fissures. World coordinates
   // keep the fire pattern attached across tessellated pieces of canvas.
   vec2 uv=vec2(p.x+.66*p.z,p.y-.47*p.z);
   vec2 across=vec2(p.z-.74*p.x,p.y+.81*p.x);
   vec4 ash=.5*(cloud(uv*.239)+cloud(across*.241));
   vec4 split=.5*(cloud(uv*vec2(1.83,.927)+ash.bg*.21)+cloud(across*1.83-ash.bg*.19));
   float edge=abs(split.b+.207*(split.a-.5)-.51);
   float hot=smoothstep(.474,.787,ash.b+.149*ash.g+.178*(split.r-.5));
   float thin=1.-smoothstep(.008,.059,edge);
   float coal=mat==37?smoothstep(.525,.746,baseTint.r):0.;
   float crust=mix(.27,.909,ash.g)*(.82+.36*split.b);
   rgb*=crust;
   rough=.929;
   float flicker=.81+.19*sin(3.22013247*time+ash.r*11.+p.y*7.);
   float heat=(hot*(.054+thin*.912)+coal*(.167+thin*.73))*flicker;
   emit+=vec3(3.97*heat,.53*heat*heat,.037*heat*heat*heat);
 }
 #endif
 #ifdef PEOPLE
 if(mat==27){
   vec2 uv=tex;
   float beat=time*.0785398163;
   uv.x+=.102*tanh(4.8*sin(beat*17.+complexion*13.71))+.162*sin(beat*11.+complexion*41.);
   uv.y+=.069*tanh(3.4*cos(beat*21.+complexion*19.71));
   float r=length(uv),edge=clamp(length(tx)+length(ty),.035,1.);
   float cool=smoothstep(.531,.86,complexion);
   vec3 iris=mix(vec3(.204,.146,.096),vec3(.16,.302,.332),cool);
   float a=atan(uv.y,uv.x);
   float ring=.63+.24*sin(a*21.+sin(a*7.))+.21*cos(a*38.+r*1.15);
   iris+=mix(vec3(.331,.211,.107),vec3(.171,.258,.273),cool)*ring;
   iris=mix(iris,vec3(.111,.085,.063),smoothstep(.736,.937,r));
   iris=mix(vec3(.031,.023,.023),iris,smoothstep(.47-edge*.43,.47+edge*.43,r));
   rgb=mix(iris,rgb,smoothstep(.941-edge*.46,.941+edge*.46,r));
   grain=(.715+.17*smoothstep(.0,.49,-uv.y)-.29*smoothstep(.3,.899,uv.y))*(1.-.39*smoothstep(1.,2.51,r));
   emit+=vec3(.897,.737,.564)*(1.-smoothstep(.062,.234+edge*.2,length(uv-vec2(-.279,.317))))/(1.+3.*edge);
 }else if(mat==35){
   float age=floor(tex.y)*.01;
   vec2 q=vec2(abs(tex.x),fract(tex.y));
   float fine=1.-smoothstep(.0007,.0033,length(tx)+length(ty));
   float top=q.y+.0027*sin(101.*q.x+complexion)+.0024*mineral;
   float brow=(1.-smoothstep(.005,.027,abs(top-.193)))*(1.-smoothstep(.039,.085,q.x));
   float lines=pow(.5+.5*sin(601.16*top),6.)*brow;
   float hollow=length((q-vec2(.0434,.141))*vec2(.71,1.));
   float eyeBag=(1.-smoothstep(.0006,.0022,abs(hollow-.0162)))*(1.-smoothstep(.126,.139,q.y));
   float smile=(1.-smoothstep(.0004,.0024,abs(q.x-.025-.461*(.102-q.y)+mineral*.0018)))
     *(1.-smoothstep(.008,.024,abs(q.y-.078)));
   float browFurrow=(1.-smoothstep(.002,.005,abs(q.x-.005-.16*(q.y-.16))))*(1.-smoothstep(.004,.017,abs(q.y-.168)));
   float cc=1.-smoothstep(.01,.047,length(q-vec2(.062,.11)));
   float warm=.021+cc*.036+.022*(1.-smoothstep(.01,.026,length(q-vec2(.0,.106))));
   rgb+=vec3(.49,-.46,-.31)*warm+vec3(.02,.079,.094)*mineral;
   grain*=1.-fine*age*(.13*lines+.153*eyeBag+.117*smile+.132*browFurrow);
   vec4 skin=cloud(q*vec2(18.,14.)+complexion*2.);
   float dusk=smoothstep(.296,.518,age)*(1.-smoothstep(.044,.079,q.y-.256*q.x))*smoothstep(.011,.031,q.x+.06-q.y*.782);
   float pores=hash21(floor(tex*831.+complexion));
   float flecks=smoothstep(.63,.91,pores+.47*(skin.g-.5))*fine;
   grain*=.949+.19*(skin.b-.5)+.123*mineral-.103*flecks;
   grain*=1.-dusk*(.092+flecks*.442);
   rgb=mix(rgb,rgb*vec3(.771,.926,.99),dusk);
   rgb+=vec3(-.022,.028,.034)+vec3(.041,-.033,-.014)*(skin.r-.5);
   rgb*=1.-.084*smoothstep(.114,.179,q.y);
   rough+=.202*mineral-.097*(1.-smoothstep(.006,.024,q.x));
 }else if(mat==34)grain=1.;
 if(mat==9||mat==10||mat==26||mat==8||mat==18||mat==3||mat==33){
   vec4 patina=cloud(tex*vec2(.767,1.691)+vec2(complexion,1.241));
   float oxide=smoothstep(.51,.77,patina.b+.27*(patina.a-.5));
   vec4 streak=cloud(tex*vec2(2.17,13.46)+.168*patina.gr);
   if(mat==9||mat==10){
    float scratch=smoothstep(.71,.948,streak.g)*smoothstep(.44,.679,patina.g);
    float grime=.347*oxide+.145*patina.g;
    rgb=mix(rgb,rgb*vec3(.794,.546,.397),oxide*.573);
    rough=clamp(.246+grime*.589+.093*(streak.b-.5)-.16*scratch,.125,.74);
    grain*=.787+.464*(patina.b-.5)+.171*(streak.g-.5)+scratch*.307-.354*grime;
    metal=mat==9?.877:.72;
   }else{
    grain*=.862+.287*(patina.b-.5)+.178*(streak.r-.5);
    rgb=mix(rgb,rgb*.707+vec3(.086,.062,.046),.64*oxide);
   }
 }
 if(mat==33){
   // Interlocking lozenges with a small, raised floral motif.
   vec2 b=tex*vec2(9./1.34,9.3);
   vec2 f=fract(b+vec2(.5*mod(floor(b.y),2.),0.))-.5;
   vec2 rep=abs(f);
   float line=abs(rep.x+rep.y-.463);
   float x=length(vec2(rep.x,rep.y-.114)*vec2(1.79,1.));
   float y=length(vec2(rep.x-.144,rep.y)*vec2(1.,1.86));
   float thread=max(1.-smoothstep(.008,.05,line),1.-smoothstep(.036,.072,min(x,y)));
   float detail=1.-smoothstep(.04,.44,9.*(length(tx)+length(ty)));
   float stitch=mix(.24,thread,detail);
   rgb=mix(rgb,rgb*vec3(1.22,1.,.93)+vec3(.072,.081,.027),stitch);
   rough=.694-.213*stitch;
   metal=.116*stitch;
   grain*=.87+.107*stitch;
 }
 #endif
 if(mat==13||mat==14||mat==15||mat==20||mat==21||mat==24) {
   float a=mat==20?3.:mat==21?4.:mat==24?5.:float(mat-13);
   vec3 paint=textureGrad(art,vec3(tex,a),tx,ty).rgb;
   rgb*=paint;
   if(mat==13||mat==24)emit=rgb*rgb*(mat==13?2.16:1.45);
 }
 if(mat==1||mat==4||mat==7||mat==2){
   vec3 q=p*.037;
   vec2 uv=vec2(q.x+q.z*.62,q.y+.093*q.z);
   vec4 stain=textureGrad(relief,vec3(uv,9.),vec2(dx.x+dx.z*.62,dx.y+.093*dx.z)*.037,vec2(dy.x+dy.z*.62,dy.y+.093*dy.z)*.037);
   grain*=.76+stain.b*.41;
   rgb+=vec3(.091,.037,-.035)*mineral;
   rgb=mix(rgb,rgb*vec3(.60,.70,.51),smoothstep(.60,.84,stain.b)*.65);
   rough=clamp(rough+.16*mineral,.22,.96);
 }
 if(mat==28){
   // Sediment, folded veins and oxidised partings in the exposed perimeter.
   vec2 a=vec2(p.x*.127+p.z*.091,p.y*.257);
   vec2 b=vec2(dx.x*.127+dx.z*.091,dx.y*.257);
   vec2 c=vec2(dy.x*.127+dy.z*.091,dy.y*.257);
   vec4 warp=textureGrad(relief,vec3(a*.31,9.),b*.31,c*.31);
   float stripe=sin(p.y*6.38+warp.r*6.91+warp.b*4.28+field.a*1.87);
   float vein=smoothstep(.846,.994,stripe)*smoothstep(.21,.668,warp.g);
   float dark=smoothstep(.554,.916,-stripe)*smoothstep(.317,.865,warp.r);
   grain*=1.051+.163*warp.b+.083*stripe+.131*vein-.14*dark;
   rgb=mix(rgb,vec3(.691,.572,.368),vein*.373);
   rgb+=vec3(.144,.053,-.061)*mineral;
 }
 if(mat==4&&p.y<2.356){
   float wet=1.-smoothstep(.086,1.622,p.y-mineral*.628);
   rough=mix(rough,.213,wet);
   rgb*=1.-.214*wet;
 }
 if(mat==6||mat==5){
   vec4 turf=cloud(p.xz*.153);
   vec4 fines=cloud(p.xz*.673);
   float moss=smoothstep(.35,.68,turf.b+.194*(fines.r-.5)+.426*mineral);
   grain*=.894+.53*(turf.g-.5)+.347*(fines.b-.5);
   rgb*=1.+vec3(-.15,.32,.15)*mineral;
   rgb=mix(rgb,rgb*vec3(.67,.869,.546),moss*.671);
   if(mat==6)rough=.84;
 }
 if(mat==1||mat==7){
   vec2 q=vec2(p.x+p.z,.159*p.y);
   vec4 drip=cloud(q*.157);
   vec4 pock=cloud(tex*.717);
   float dirty=smoothstep(.522,.846,drip.r+.219*(pock.g-.5)+.277*mineral);
   grain*=.973-.36*dirty+.236*(pock.b-.5);
   float slick=smoothstep(.392,.787,pock.b+drip.b*.26);
   if(mat==7&&p.y>7.2&&p.y<8.61){
    damp=slick*.479;
    rough=mix(.69,.212,slick);
   }else rough=mix(rough,.342,slick*.71);
 }
 if(mat==3||mat==18){
   vec4 age=cloud(tex*.187);
   vec4 split=cloud(tex*vec2(1.133,.169)+age.gr*.23);
   grain*=.891+.391*(age.b-.5)-.27*smoothstep(.61,.827,split.g);
   rough=mix(.733,.316,smoothstep(.382,.663,split.b));
 }
 if(mat==29){
   #ifdef MEADOW
    if(!gl_FrontFacing) n=-n;
    n=normalize(n+vec3(0.,.66,0.));
    grain*=.89+.16*tex.y;
   #else
    float vein=abs(tex.x-.5)*1.87;
    float edge=smoothstep(.38,.64,tex.y);
    if(edge>.153&&vein>.054&&sin(tex.y*84.+tex.x*27.)<-.936+.199*vein)discard;
   #endif
 }
 #ifndef PEOPLE
 if((mat==5||mat==6)&&simple<.5){
  // Bend the impressions with the carts' road, including the turn at
  // the bridge. Use the gradient of the ellipse to rotate the slopes.
  vec2 g=p.xz*vec2(.78,1.);
  float theta=atan(g.x,g.y);
  float lane=length(g)-35.762+sin(7.*theta)*.364;
  lane-=4.356*(1.-smoothstep(.066,.215,abs(theta-.814)));
  float mask=1.-smoothstep(2.895,3.857,abs(lane));
  if(mask>.001){
   vec2 across=normalize(g*vec2(.78,1.)),along=vec2(across.y,-across.x);
   vec2 st=vec2(theta*4.1380285,lane*.125+.5);
   vec2 hx=vec2(dot(along,dx.xz)*.096,dot(across,dx.xz)*.125);
   vec2 hy=vec2(dot(along,dy.xz)*.096,dot(across,dy.xz)*.125);
   vec4 wear=textureGrad(relief,vec3(st,13.),hx,hy);
   vec2 drift=p.xz*.067;
   float wet=textureGrad(relief,vec3(drift,9.),dx.xz*.067,dy.xz*.067).b;
   float mud=mask*smoothstep(.071,.491,wear.a+.419*(wet-.49)-.096*mineral);
   damp=mask*smoothstep(.433,.677,wear.a+.562*(wet-.49)-.117*mineral);
   vec2 slope=mat2(along,across)*(wear.xy-.5)*1.426;
   n=normalize(mix(n,vec3(slope.x,1.,slope.y),.68*mask));
   n=normalize(mix(n,vec3(.0,1.,.0),.86*damp));
   rough=mix(rough,.395,mud);
   rough=mix(rough,.153,damp);
   vec4 grit=cloud(p.xz*1.337);
   float pool=damp*smoothstep(.61,.706,wear.a+.41*wet-.087*grit.r);
   n=normalize(n+vec3(grit.r-.5,0.,grit.g-.5)*(.192-.182*pool));
   grain*=.931+.237*(grit.g-.5);
   rgb=mix(rgb,vec3(.347,.232,.153),mask*.684);
   grain*=mix(1.,wear.b*1.629,mask)*(1.-.184*mud);
  }
 }
 #endif
 #ifndef PEOPLE
 if(p.y>11.&&scars[0].w>.01){
  float burn=0.;
  for(int i=0;i<16;i++){
   vec4 scar=scars[i];if(scar.w<.01)break;
   vec3 delta=scar.xyz-p;
   float dist2=dot(delta,delta);
   burn=max(burn,1.-dist2/(scar.w*scar.w));
  }
  if(burn>.01){
   vec2 st=vec2(p.x-p.z*.749,p.y+.472*p.z);
   float chips=cloud(.608*st).b+.26*cloud(3.21*st).a;
   float ash=smoothstep(.094,.81,burn+.36*(chips-.68)+.24*(field.a-.5));
   rgb=mix(rgb,rgb*vec3(.377,.321,.265),ash);
   rough=mix(rough,.99,ash);
  }
 }
 #endif
 vec3 base=pow(max(rgb*grain,vec3(.0)),vec3(2.12));
 float cycle=time*.07853981634;
 if(mat==11||mat==12)emit=base*(mat==11?2.85:7.3)*(1.+.057*sin(107.*cycle+p.x*2.));
 if(mat==22)base*=.12;
 float sky=smoothstep(-4.,2.,p.y);
 float hall=(1.-smoothstep(13.83,14.52,abs(p.x)))*(1.-smoothstep(4.025,5.12,abs(p.z-14.66)))*smoothstep(.77,1.4,p.y)*(1.-smoothstep(19.,19.55,p.y));
 float tower=(1.-smoothstep(7.1,8.6,abs(p.x)))*(1.-smoothstep(3.67,4.63,abs(p.z+2.732)))*smoothstep(20.,20.42,p.y)*(1.-smoothstep(28.,28.73,p.y));
 float indoor=hall+tower;
 sky*=1.-.77*indoor;
 float occ=visible(p,N);
 float viewDot=sat(dot(n,V));
 float rim=pow(1.-viewDot,4.);
 vec3 f0=mix(vec3(.035),base,metal);
 vec3 alb=base*(1.-metal*.73);
 float high=sat((p.y-4.)*.033);
 vec3 fill=mix(vec3(.016,.024,.044),vec3(.156,.219,.316),sat(.51+.49*n.y));
 fill+=vec3(.057,.079,.116)*sat(dot(n,vec3(.42,.29,.84)));
 vec3 light=alb*fill*(.70+.37*occ+.14*high);
 vec3 moon=vec3(.626,.892,1.336);
 float nl=sat(dot(n,sun));
 light+=moon*occ*nl*(alb+spec(n,V,sun,rough,f0));
 light+=vec3(.041,.082,.147)*rim*(.24+occ*.72);
 light+=f0*vec3(.21,.27,.42)*sat(n.y+.5);
 light*=mix(.33,1.,sky);
 if(damp>.003){
  vec3 r=reflect(-V,n);
  float gloss=damp*(.224+.742*pow(1.-viewDot,4.));
  light=mix(light,(.33+.63*occ)*vec3(.125,.187,.309)*(.226+1.25*max(0.,r.y)),gloss);
 }
 if(metal>.1){
  vec3 r=reflect(-V,n);
  float band=smoothstep(.11,.64,r.y)*(.68+.32*r.x);
  float stripe=pow(sat(dot(r,normalize(vec3(-.31,.51,.79)))),26.);
  vec3 night=vec3(.19,.33,.585)*band+vec3(.87,1.16,1.68)*stripe;
  vec3 fire=vec3(.758,.28,.055)*pow(sat(1.-abs(r.y+.12)),12.)*(.47+.33*r.x);
  #ifdef PEOPLE
   float reflected=cloud(r.xy*.585+r.zy*.254).b;
   float mask=smoothstep(.437,.699,reflected);
   night*=.38+1.89*mask;
   fire*=.337+1.49*mask;
   fire+=vec3(1.,.437,.186)*smoothstep(.562,.781,reflected)*pow(sat(1.-abs(r.y-.147)),8.);
  #endif
  light+=metal*(f0+rim*.28)*(night*(.26+.74*sky)+fire);
 }
 light+=flash*sky*(flashColor*(.33+sat(dot(n,normalize(vec3(.65,.83,-.24)))))*(alb+f0*.45)*1.74);
 vec3 warm=vec3(0.);
 ivec3 cell=clamp(ivec3(floor((p+vec3(77.,16.5,66.))/2.75)),ivec3(0),ivec3(55,25,47));
 cell.x*=2;
 uvec4 A=texelFetch(lightIndex,cell,0);
 uvec4 B=texelFetch(lightIndex,cell+ivec3(1,0,0),0);
 for(int i=0;i<8;i++){
   int index=int((i<4?A:B)[i%4]);
   if(index==0)break;
   vec4 l=texelFetch(lightTable,ivec2(0,index),0);
   vec4 param=texelFetch(lightTable,ivec2(1,index),0);
   vec3 dir=l.xyz-p;
   float rr=dot(dir,dir);
   float atten=sq(sat(1.-rr/sq(param.x)))/(rr+.31);
   if(atten<.0001)continue;
   vec3 L=dir*inversesqrt(rr+.0001);
   float nd=sat(dot(n,L));
   float flicker=1.+param.z*(.57*sin(93.*cycle+param.w)+.31*sin(171.*cycle+param.w+1.57079633)+.37*sin(46.*cycle+param.w));
   int slot=int(param.y*.5);
   float visibility=1.;
   if(slot>0&&simple<.5)visibility=lampVisibility(slot-1,p,N);
   float intensity=l.w*atten*flicker*visibility;
   vec3 glint=f0*pow(sat(dot(n,normalize(V+L))),mix(80.,6.,rough))*(1.16-rough)*6.;
   if(damp>.003){
    vec3 r=reflect(-V,n);
    float horizon=sat(dot(normalize(L.xz),normalize(r.xz)));
    glint+=damp*vec3(2.23,1.63,.956)*pow(horizon,80.)*pow(sat(dot(r,L)),6.);
   }
   vec3 local=alb*(nd*.78+.21)+glint*nd;
   #ifdef PEOPLE
   if(mat==35||mat==34||mat==19||mat==31){
    // The red component diffuses further around a cheek or ear than
    // green and blue. This softens the boundary between light and shade.
    float wrap=sat((dot(n,L)+.49)/1.49);
    local+=alb*(wrap-nd)*vec3(.419,.146,.066);
   }
   #endif
   warm+=intensity*fireColor(param.y-float(slot*2))*local;
 }
 ivec2 square=clamp(ivec2(floor(p.xz*.5+vec2(40.,32.))),ivec2(0),ivec2(79,63));
 uvec4 ids=texelFetch(movingIndex,square,0);
 if(ids.x>0u){
   for(int j=0;j<4;j++){
    int idx=int(ids[j]);if(idx==0)break;
    vec4 lantern=texelFetch(movingLight,ivec2(idx,0),0);
    vec3 d=lantern.xyz-p;
    float dd=dot(d,d);
    float bright=lantern.w*sq(sat(1.-dd*.069))/(dd+.193);
    vec3 l=d*inversesqrt(dd+.001);
    float nl=sat(dot(l,n));
    vec3 glint=f0*pow(sat(dot(n,normalize(l+V))),33.)*(1.23-rough)*4.27;
    if(damp>.003)glint+=damp*2.17*pow(sat(dot(l,reflect(-V,n))),22.);
    warm+=vec3(1.,.371,.084)*bright*(alb*(.192+.81*nl)+glint*nl);
   }
 }
 for(int i=0;i<12;i++){
   vec4 e=bursts[i];if(e.w==0.)break;
   vec3 d=e.xyz-p;
   float s=dot(d,d);
   warm+=vec3(1.,.272,.043)*e.w/(s+1.7)*sq(sat(1.-s*.0013))*(.21+.79*sat(dot(n,normalize(d))))*(alb+f0*.62);
 }
 vec3 color=light+warm+emit;
 if(mat==13||mat==24||mat==11)color=emit+.18*light+.14*warm;
 if(tower>.0&&p.x>-.85&&mat!=13&&mat!=24){
  // Project the actual panes of the rose and the two lancets into the nave.
  // Widen their penumbra with distance from the glass.
  float d=p.z+6.286;
  vec2 proj=p.xy-vec2(3.123,26.087)+d*vec2(-.124,.989);
  vec2 local=proj/3.282;
  float inside=1.-smoothstep(.437,.517,length(local));
  if(abs(proj.x)>1.808){
   local=vec2((abs(proj.x)-2.796)/1.556,(proj.y+1.413)/4.346);
   inside=1.-smoothstep(.418,.518,max(abs(local.x),abs(local.y)));
   inside*=smoothstep(.014,.059,abs(local.x));
  }
  if(inside>.0){
   vec3 glass=textureLod(art,vec3(.5+local,0.),clamp(1.56+.49*d,1.91,5.04)).rgb;
   float transmit=inside*tower*smoothstep(.06,.743,d)*(1.-smoothstep(5.76,7.419,d));
   float intensity=sat(dot(n,normalize(vec3(-.124,.989,-1.))));
   vec3 wash=glass*glass*vec3(.984,1.17,1.52);
   color+=mix(wash,glass*vec3(.139,.216,.45),.215)*transmit*alb*(intensity+.131)*(.892+flash*3.563);
  }
 }
 #ifdef MEADOW
 color*=.138+.313*tex.y;
 #endif
 if(mat==29)color+=alb*(sky*.012+rim*.073);
 if(mat==8||mat==14||mat==15)color+=rim*alb*.223*sky;
 if(mat==19||mat==35||mat==34)color+=alb*vec3(.062,.031,.023)*(1.-sky+.4);
 if(mat==25)color+=rim*vec3(.054,.036,.019)*(1.+.3*warm);
 #ifdef PEOPLE
 if(mat==35||mat==19||mat==31||mat==34){
  color=vec3(dot(color,vec3(.259,.529,.212)))*.093+.867*color;
  color+=vec3(.083,.058,.042)*rim*(.46+.54*sky);
 }
 #endif
 if(mat==17||mat==29)color+=alb*moon*sat(dot(-n,sun))*.169;
 if(mat==28)color+=alb*vec3(.044,.064,.092)*sat(.7+.3*n.y);
 color*=mix(mat==28?.423:.58,1.,smoothstep(-13.,-4.,p.y));
 fragColor=vec4(haze(color,p),1.);
}
`;
