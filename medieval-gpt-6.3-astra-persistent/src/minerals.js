// The scan coordinates are in metres, including the circular courses.
// Relief is in alpha. The other array stores tangent X/Y, roughness and AO.
export const stoneUniforms=`
uniform highp sampler2DArray scanBase;
uniform highp sampler2DArray scanNormal;
uniform vec3 scanInfo[15];
`;
export const stoneSurface=`
 float eyeD=length(eye-p);
 #ifdef PEOPLE
  vec4 room=roomProbe(p+N*.064);
 #elif defined(GROVE)
  vec4 room=vec4(.858,.817,0.,.97);
 #else
  vec4 room=roomProbe(p+N*.298);
 #endif
 float openSky=room.r;
 float exposed=room.a;
 float microAO=1.;
 float wetFilm=0.;
 int sheet=-1;
 #if !defined(PEOPLE) && !defined(GROVE)
  if(mat==1){
   sheet=0;
   if(baseTint.r>.779&&baseTint.b>.662)sheet=8;
   if(p.y<6.3&&length(p.xz)>19.)sheet=10;
  }
  if(mat==2)sheet=1;
  if(mat==3||mat==37||mat==59||mat==100)sheet=2;
  if(mat==4||mat==28)sheet=3;
  if(mat==5)sheet=4;
  if(mat==6)sheet=5;
  if(mat==7)sheet=6;
  if(mat==18)sheet=7;
  if(mat==39)sheet=8;
  if(mat==40)sheet=12;
 #endif
 if(mat==103||mat==104)sheet=2;
 if(mat==8||mat==14||mat==15||mat==20||mat==30||mat==33||mat==38||mat==51||mat==52||mat==85)sheet=11;
 if(mat==55)sheet=13;
 if(mat==9||mat==56||mat==57)sheet=14;
 vec2 metric=tex;
 vec2 ds=tx,dt=ty;
 vec3 coef=vec3(1.);
 if(sheet>=0){
  coef=scanInfo[sheet];
  if(mat==103){
   metric=vec2(.111,.197)+metric*vec2(.431,.854);ds*=vec2(.431,.854);dt*=vec2(.431,.854);
  }
  if(sheet==11){
   #ifndef PEOPLE
   if(mat==85){metric*=vec2(1.54,1.612);ds*=vec2(1.54,1.612);dt*=vec2(1.54,1.612);}
   if(mat==14||mat==15){metric*=vec2(2.4,3.88);ds*=vec2(2.4,3.88);dt*=vec2(2.4,3.88);}
   #endif
  }
  if(sheet==7||(sheet==2&&mat!=59&&mat!=100&&mat!=103&&mat!=104)){
   // Ends of logs, small beams and separate planks must not all expose
   // the same knot at their centres. Use the dominant face plane.
   float plane=dot(p,N);
   float shift=fract(plane*.391);
   if(sheet==7&&abs(N.y)>.86){
    metric+=vec2(.793,.312);
   }else if(abs(N.y)>.95||abs(N.x)>.95||abs(N.z)>.95){
    metric+=vec2(.61,-.38)*shift;
   }
  }
  vec2 uv=metric*coef.x;
  ds*=coef.x;dt*=coef.x;
  #ifdef PEOPLE
  if(mat==9){
   // Cut a clean blank from inside a plate. A warehouse joint would
   // otherwise run all the way through a helmet or shoulder cup.
   uv=vec2(.418,.427)+.203*metric;
   ds*=.203/coef.x;dt*=.203/coef.x;
  }
  #endif
  float fade=(1.-smoothstep(6.,18.,eyeD))*(mat==59||mat==100?.381:mat==2?.198:1.);
  #if !defined(PEOPLE) && !defined(GROVE)
  if(fade>.001&&simple<.5&&coef.z>.01){
   // Invert the Jacobian to keep parallax tied to metres on the mesh.
   vec3 du=cross(dy,N),dv=cross(N,dx);
   float area=dot(du,dx);
   vec2 slope=(ds*dot(du,V)+dt*dot(dv,V))*sign(area)/max(1.e-11,abs(area));
   vec2 travel=coef.z*fade*slope/max(.31,dot(N,V));
   float prev=1.,off=0.;
   for(int i=0;i<=13;i++){
    off=float(i)/13.;
    float h=textureGrad(scanBase,vec3(uv-travel*off,float(sheet)),ds,dt).a;
    float now=1.-off-h;
    if(now<.0){off-=now/(13.*(now-prev-.00001));break;}
    prev=now;
   }
   uv-=travel*off;
  }
  #endif
  detailUV=uv;
 }
 vec4 field;
 vec3 n;
 float mineral,grain;
 if(sheet>=0){
  vec3 at=vec3(detailUV,float(sheet));
  vec4 dye=textureGrad(scanBase,at,ds,dt);
  vec4 data=textureGrad(scanNormal,at,ds,dt);
  vec2 slopes=(data.rg-.5)*2.;
  float nz=sqrt(max(.071,1.-dot(slopes,slopes)));
  float scaleN=coef.y*(sheet==11?.711:1.);
  n=perturb(N,slopes*scaleN/nz,dx,dy,ds,dt);
  float lum=dot(dye.rgb,vec3(.252,.65,.098));
  microAO=mix(1.,data.a,sheet==11?.35:.77);
  grain=clamp(lum*1.873,.21,1.62);
  grain*=.876+.124*microAO;
  mineral=dye.a-.55;
  rgb*=mix(vec3(1.),dye.rgb/max(.12,lum),sheet==11?.2:.797);
  rough=clamp(data.b+.06,.24,.94);
  field=vec4(data.rg,lum,dye.a);
  if(sheet==13){
   // Compressed leather grain and polish where the leather has creased.
   rough=clamp(data.b*.717+.143-.097*mineral,.33,.822);
   grain=.944*(1.+(grain-1.)*.916);
  }
  if(sheet==14){
   // Keep the patina in the pits. Exposed iron has a tighter highlight.
   float bright=mat==9?.41:.74;
   grain=mix(.953,clamp(grain,.406,1.53),bright);
   rough=clamp(.191+data.b*bright*.491+.137*(1.-microAO),.219,.613);
   metal=mat==9?.763:.644;
  }
  if(sheet==11){
   // A broad change in dye and nap stays visible after the woven fibres
   // have become too fine to resolve.
   vec4 cloth=textureGrad(relief,vec3(detailUV*.29,9.),ds*.29,dt*.29);
   grain=grain*(.818+.24*cloth.g+.16*(cloth.b-.5));
   rough=.786+.139*cloth.a;
  }
 }else{
  field=textureGrad(relief,vec3(detailUV*scale,float(layer)),tx*scale,ty*scale);
  n=perturb(N,(field.rg-.5)*bump*2.,dx,dy,tx*scale,ty*scale);
  mineral=field.a-.5;
  grain=field.b*1.594;
 }
`;
export const weathering=`
 #if !defined(PEOPLE) && !defined(GROVE)
 if((sheet>=0&&sheet!=11&&sheet<13)||mat==16){
  vec2 u=vec2(p.x-.71*p.z,p.y+.21*p.z);
  vec2 w=vec2(p.z+.39*p.x,p.y-.37*p.x);
  vec4 a=textureLod(relief,vec3(u*.061,9.),1.51);
  vec4 b=textureLod(relief,vec3(w*.093+a.rg*.11,9.),1.67);
  vec2 q=vec2(p.x+.91*p.z,p.y);
  vec4 rain=textureLod(relief,vec3(q*vec2(.224,.018)+.039*b.rg,9.),1.98);
  float grime=smoothstep(.32,.74,.56*a.g+.41*b.b+.218*(rain.r-.5)+.168*(1.-microAO));
  float drip=smoothstep(.316,.764,rain.b*.617+.42*b.g-.21*mineral);
  float onTop=smoothstep(.31,.91,N.y);
  float porous=sat(.16+.27*room.r+.68*exposed);
  if(mat==1||mat==39||mat==2||mat==7||mat==4||mat==28||mat==40){
   float moss=smoothstep(.42,.869,grime*.35+.42*drip+.427*b.b-.231*mineral);
   float rising=1.-smoothstep(.62,5.69,p.y+.87*rain.b);
   moss*=.12+.88*max(rising,porous);
   // Airborne soot catches in joints. Lichen favours sheltered stone
   // near the water table and the tops of old wall caps.
   if(moss>.006){
    vec4 growth=textureGrad(scanBase,vec3(tex*.318,9.),tx*.318,ty*.318);
    float life=sat((growth.g-growth.b)*6.+growth.r*.72);
    rgb=mix(rgb,rgb*(.56+growth.rgb*.46)*vec3(.77,1.04,.64),moss*life);
    grain*=1.-.147*life*moss;
   }
   grain*=1.055-.194*grime-.134*drip-.148*sat(1.-room.g*1.84);
   grain*=.97+.10*(a.b+b.g-1.);
   float dampStone=smoothstep(.2,.86,.53*b.r+.54*rain.g+.33*drip-.16*mineral);
   wetFilm=porous*(.28+.63*dampStone)*(.72+.37*onTop);
   wetFilm=max(wetFilm,rising*.89*exposed);
   if(p.y< -2.13){
    // Seepage darkens the joints below the moat even between showers.
    float wick=1.-smoothstep(-5.72,-3.939,p.y-.824*drip);
    wetFilm=max(wetFilm,.094+.539*wick*(.512+.488*dampStone)+.216*drip);
   }
   if(sheet==1)wetFilm=max(wetFilm,.82*porous);
  }else if(sheet==2||sheet==7){
   wetFilm=porous*sat(.36+.39*drip+.32*onTop);
   if(mat==37||mat==100)wetFilm*=.063;
   grain*=.986-.187*grime+.147*(a.b-.5);
   rgb=mix(rgb,vec3(dot(rgb,vec3(.294,.58,.126))),.19+.36*grime);
  }else if(sheet==4||sheet==5){
   wetFilm=(sheet==4?.76:.274)*porous*smoothstep(.032,.916,b.r+.28*(.51-field.a)+.17*rain.b);
   // Slip a thin sheet of standing rainwater into the low pockets.
   float basin=smoothstep(.63,.856,.73-field.a+.243*a.g+.25*rain.b)*onTop;
   basin*=sheet==4?.84:.085;
   damp=max(damp,basin*.84);
   n=normalize(mix(n,vec3(0.,1.,0.),basin*.874));
  }else if(mat==16){
   vec4 crust=textureGrad(scanBase,vec3(tex*.281,3.),tx*.281,ty*.281);
   grain*=.562+.649*crust.r-.11*drip;
  }
  float coat=sat(wetFilm);
  grain*=1.-.136*coat;
  rough=max(.139,mix(rough,.203+.129*b.a,coat));
  if(sheet==5)rough=max(.69,rough);
  if(sheet==4)rough=max(.369-.203*damp,rough);
  if(sheet==7&&openSky<.11)rough=max(.268,rough*.774);
 }
 #endif
`;
