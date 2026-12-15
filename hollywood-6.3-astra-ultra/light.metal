#include <metal_stdlib>
using namespace metal;
struct Frame{
 float4 eye,fwd,right,up,solar,focus,sx,sy,lastEye,lastFwd,lastRight,lastUp,optics,car;
};
struct Vertex{packed_float3 p;uint n,c;};
struct Instance{packed_float3 p;uint c;packed_float3 s;float yaw;};
struct Lamp{packed_float3 p;uint c;float r;packed_float3 vel;float period,phase;};
struct Pass{float4 xy [[position]];float3 world;half3 normal;half3 rgb;uint mat [[flat]];};
float hash(float2 p){float3 q=fract(p.xyx*float3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(float2 p){
 float2 i=floor(p),f=fract(p);f=f*f*(3-2*f);
 return mix(mix(hash(i),hash(i+float2(1,0)),f.x),mix(hash(i+float2(0,1)),hash(i+1),f.x),f.y);
}
float fractal(float2 p){
 float a=0,b=.52;
 for(int i=0;i<5;i++){a+=b*noise(p);p=float2(1.74*p.x-1.16*p.y,1.16*p.x+1.74*p.y)+13.82;b*=.5;}
 return a;
}
float3 unpack(uint c){return float3((c>>16)&255,(c>>8)&255,c&255)/255.;}
float3 spin(float3 p,float2 r){return float3(p.x*r.x-p.z*r.y,p.y,p.z*r.x+p.x*r.y);}
float3 sun(constant Frame& f){return f.solar.xyz;}
float3 dir(float2 uv,constant Frame& f){return normalize(f.fwd.xyz+f.fwd.w*((uv.x*2-1)*f.right.xyz*f.right.w+(1-uv.y*2)*f.up.xyz));}
float4 projection(float3 p,constant Frame& f){
 p-=f.eye.xyz;float w=dot(p,f.fwd.xyz);
 return float4(dot(p,f.right.xyz)/(f.fwd.w*f.right.w)+f.eye.w*w,dot(p,f.up.xyz)/f.fwd.w+f.up.w*w,.12,w);
}
float3 shadowspace(float3 p,constant Frame& f){
 p-=f.focus.xyz;return float3(dot(p,f.sx.xyz),dot(p,f.sy.xyz),-dot(p,sun(f))*.31)/f.focus.w;
}
vertex Pass geometry(uint id [[vertex_id]],uint ix [[instance_id]],constant Frame& f[[buffer(0)]],device const Vertex* verts[[buffer(1)]],device const Instance* instances[[buffer(2)]],constant uint& mode[[buffer(3)]]){
 Vertex v=verts[id];float3 p=v.p;
 float3 n=float3(int(v.n<<22)>>22,int(v.n<<12)>>22,int(v.n<<2)>>22)/511.;
 float3 rgb=unpack(v.c);uint mat=v.c>>24;
 if(mode&1){
  Instance inst=instances[ix];
  float2 r=float2(cos(inst.yaw),sin(inst.yaw));
  p=spin(p*float3(inst.s),r)+float3(inst.p);n=normalize(spin(n/float3(inst.s),r));
  rgb*=unpack(inst.c);
 }
 if(mat==1){
  float t=f.solar.w,move=.04*sin(p.z*.71+p.x*.83+t*2.21)+.024*sin(p.z*3.16-p.x*1.31+t*3.82)+.014*sin(t*6.1+p.x*2.51);
  p+=float3(move,.37*move,.3*move)*(mode&1 ? smoothstep(0.0,0.8,float(v.p.y))*.39 : .55);
 }
 Pass o;o.xy=projection(p,f);
 if(mode&2){float3 s=shadowspace(p,f);o.xy=float4(s.xy,s.z*.5+.5,1);}
 o.world=p;o.normal=half3(n);o.rgb=half3(rgb);o.mat=mat+(mode&4?64:0);
 return o;
}
float night(constant Frame& f){return smoothstep(43.0,52.6,f.solar.w);}
float dusk(constant Frame& f){return smoothstep(35.,45.7,f.solar.w);}
float lightsOn(constant Frame& f){return smoothstep(40.,50.2,f.solar.w);}
float3 horizon(float3 d,constant Frame& f){
 float toward=pow(saturate(dot(d,sun(f))),4.);
 float3 day=mix(float3(.874,.625,.406),float3(1.64,.84,.37),toward);
 float3 blue=mix(float3(.338,.324,.422),float3(1.05,.403,.154),toward);
 return mix(mix(day,blue,dusk(f)),float3(.052,.048,.079)+float3(.026,.012,.004)*toward,night(f));
}
float3 sky(float3 d,constant Frame& f,bool clouds){
 float h=max(0.,d.y);
 float3 top=mix(mix(float3(.071,.169,.328),float3(.026,.068,.187),dusk(f)),float3(.002,.005,.016),night(f));
 float3 c=mix(horizon(d,f),top,1-exp(-h*7.9));
 float3 s=sun(f);float angle=length(d-s);
 float intensity=(1-smoothstep(41.3,44.,f.solar.w));
 float3 color=mix(float3(1,.67,.34),float3(1,.363,.103),smoothstep(27.,42.,f.solar.w));
 c+=color*intensity*(.12/(.18+angle*6)+.012/(.004+angle*angle*16));
 if(clouds){
  float2 uv=(d.xz/(.075+h))*float2(1.5,3.4)+float2(f.solar.w*.0017,1.3);
  float q=fractal(uv+2*noise(uv*.42));
  float w=smoothstep(.41,.72,q)*smoothstep(.008,.114,h)*(1-smoothstep(.52,.8,h));
  float3 cl=mix(mix(float3(.84,.523,.338),float3(.625,.241,.142),dusk(f)),float3(.031,.023,.037),night(f));
  c=mix(c,cl,w*.34);
  c+=color*intensity*(1-smoothstep(.0079,.0088,angle))*34;
  float2 star=d.xz/(h+.5)*1160.;
  c+=night(f)*smoothstep(.025,.21,h)*step(.9988,hash(floor(star)))*exp(-dot(fract(star)-.5,fract(star)-.5)*29)*.44;
 }
 return c;
}
vertex float4 skyVS(uint id[[vertex_id]]){return float4(id==2?3.:-1.,id==1?3.:-1.,0.,1.);}
fragment half4 skyFS(float4 p[[position]],constant Frame& f[[buffer(0)]]){
 return half4(half3(sky(dir(p.xy*f.optics.xy,f),f,true)),1);
}
float shade(float3 p,float3 N,constant Frame& f,depth2d<float> shadow){
 constexpr sampler S(coord::normalized,filter::linear,address::clamp_to_edge,compare_func::less_equal);
 float3 a=shadowspace(p+N*f.focus.w*.00049,f);
 float2 uv=a.xy*float2(.5,-.5)+.5;
 float z=a.z*.5+.5-.000049;
 float edge=smoothstep(.91,1.,max(abs(a.x),abs(a.y)));
 if(edge==1.)return 1.;
 float k=.92/shadow.get_width();
 float v=shadow.sample_compare(S,uv+float2(-.6,.91)*k,z)+shadow.sample_compare(S,uv+float2(.91,.6)*k,z)
 +shadow.sample_compare(S,uv+float2(.6,-.91)*k,z)+shadow.sample_compare(S,uv+float2(-.91,-.6)*k,z);
 return mix(v*.25,1.,edge);
}
float3 aerial(float3 c,float3 p,float3 d,float range,constant Frame& f){
 // Integrate exponential height fog along the view ray. Keep a thin, dense
 // inversion over the basin and a warmer phase lobe looking into the west.
 float y=(p.y-f.eye.y)*.0028;
 float column=exp((250.-f.eye.y)*.0028)*(abs(y)<.01?1-y*.5:(1-exp(-y))/y);
 float optical=range*(.000035+.000058*column)*(1-.39*night(f));
 float3 extinction=exp(-optical*float3(.87,.99,1.08));
 float3 haze=mix(float3(.396,.365,.387),horizon(d,f),smoothstep(.01,3.25,optical)*.81);
 float dotSun=saturate(dot(d,sun(f)));
 haze=mix(haze,float3(.99,.49,.214),pow(dotSun,6.0)*.83);
 haze=mix(haze,mix(float3(.209,.217,.299),float3(.856,.331,.159),pow(dotSun,5.)),dusk(f)*.92);
 haze=mix(haze,float3(.049,.04,.056),night(f));
 if(f.sy.w<0)return c;
 float valley=smoothstep(310.,1900.,range)*exp(-max(0.,p.y-133.)*.004);
 float3 mist=mix(float3(.46,.35,.255),float3(.04,.032,.048),night(f));
 return c*extinction+haze*(1-extinction)+mist*valley*.067;
}
float3 soil(float3 p,thread float3& n,float distance){
 float2 q=p.xz+float2(.513,.227)*p.y;
 float broad=fractal(p.xz*.028);
 float rock=fractal(q*.36+6*broad);
 float fine=fractal(q*3.41+7*rock);
 float scrub=smoothstep(.31,.61,broad*.68+rock*.38+(n.y-.88)*.8);
 float3 a=mix(float3(.433,.324,.225),float3(.654,.513,.369),rock);
 a=mix(a,mix(float3(.173,.179,.086),float3(.431,.397,.248),fine),scrub);
 float z=4.7*sin(p.x*.051+.15)+2.2*sin(p.x*.092)+p.x*.053+29+11*sin(.039*p.x+1)+3*sin(.072*p.x+1)+11*sin(.011*p.x);
 float trail=(1-smoothstep(1.08,1.78,abs(p.z-z)+.44*fine))*(1-smoothstep(106.,143.,abs(p.x)));
 a=mix(a,float3(.746,.596,.432),trail);
 float grd=fractal(q*23.15);
 float strat=fractal(float2(q.x*.23,p.y*.89+rock*2.53));
 float grain=noise(q*123.0);
 float breaks=smoothstep(.31,.53,fractal(q*.914+noise(q*.16)*2.1));
 a*=.53+.31*fine+.38*grd-.16*(1-rock)+.18*grain+.176*strat;
 a*=.84+.16*breaks;
 a*=1.-.31*(1-smoothstep(.17,.48,rock))*(1-trail);
 float2 bump=float2(fine-.5,grd-.5)+float2(rock-.5,rock-fine)*.55+float2(strat-.5,grain-.5)*.47;
 n=normalize(n+float3(bump.x,.0,bump.y)*(.63-trail*.41));
 return a;
}
fragment half4 surfaceFS(Pass o[[stage_in]],constant Frame& f[[buffer(0)]],depth2d<float> shadow[[texture(0)]],depth2d<float> region[[texture(1)]],texturecube<half> environment[[texture(2)]]) {
 float3 p=o.world,D=p-f.eye.xyz;float range=length(D);D/=range;
 float3 N=normalize(float3(o.normal));if(dot(N,D)>0)N=-N;
 float3 albedo=float3(o.rgb),emission=0;uint m=o.mat%64;float hour=f.solar.w;
 float3 S=sun(f);float lit=lightsOn(f);float dark=night(f);
 float rough=.71,reflectivity=.033;
 float2 uv=float2(p.x*.837+p.z*.542,p.y);
 if(m==13){albedo=soil(p,N,range);rough=.94;}
 else if(m==15){
  float seam=fract(uv.x*6.81);
  float dirt=fractal(uv*float2(2.,.38));
  float micro=noise(uv*54);
  float runoff=fractal(uv*float2(8.31,.49));
  float rust=pow(saturate(1.-runoff),2.2);
  albedo*=.715+.201*dirt+.098*micro+.129*runoff-.075*(1-smoothstep(.0,.081,seam))-.052*smoothstep(.973,1.,fract(p.y*.362));
  albedo-=rust*float3(.03,.056,.079);
  N=normalize(N+float3(sin(6.283*seam)*.126,.031*(dirt-.5),0.));rough=.45;
 }else if(m==3){
  float2 w=p.xz*4.33+hour*float2(.35,.14);
  float waves=noise(w)+.5*noise(w*2.74);
  N=normalize(N+float3(waves-.75,0,noise(w.yx*3)-.5)*.18);
  albedo=mix(albedo,float3(.072,.52,.54),.71);rough=.125;reflectivity=.29;
  emission=float3(.01,.28,.38)*(.72+.46*waves)*(.41+lit);
 }else if(m==6||m==12||m==16||m==0){
  float2 q=p.xz+p.y*float2(.362,.963);
  float b=noise(q*26.2);
  albedo*=.83+.12*noise(q*1.42)+.17*b;
  if(m==6){rough=.81;albedo*=.92+.21*noise(q*123);}
  if(m==16){albedo*=.7+.48*fractal(q*8.24);N=normalize(N+float3(b-.5,0.,noise(q*9.2)-.5)*.44);}
 }else if(m==1){rough=.88;}
 else if(m==10){
  float2 tex=float2(p.x*.82+p.z*.48,p.y);
  float wrinkled=noise(tex*float2(21.,89.));
  float micro=noise(tex*321.);
  N=normalize(N+float3(wrinkled-.5,0,micro-.5)*.089);
  albedo*=.89+.145*wrinkled+.074*micro;
  rough=.9;
 }
 else if(m==7){rough=.104;reflectivity=.199;}
 else if(m==2||m==5){rough=m==5?.39:.116;reflectivity=m==5?.138:.38;}
 else if(m==4||m==11||m==9||m==8){
  emission=albedo*albedo*(m==4?.39+2.86*lit:m==11?.045+1.35*lit:m==9?1.95:1.15);
 }else if(m==17||m==19){
  bool tower=m==19;float proj=(abs(N.x)>.74?p.z:p.x);
  float2 win=float2(proj*(tower?.311:.213),p.y*(tower?.267:.308));
  float intensity=hash(floor(win)+floor(p.xz*.01));
  float2 b=fract(win);
  float mask=step(.1,b.x)*step(.23,b.y)*step(b.y,.89)*step(abs(N.y),.5);
  if(!tower)mask*=step(.23,b.x)*step(b.x,.77)*step(.37,b.y)*step(b.y,.81);
  float floorLight=hash(float2(floor(win.y),floor(dot(float3(o.rgb),float3(170.,131.,105.)))));
  float nightMask=step(.83-lit*.161+.36*(.5-floorLight),intensity);
  if(tower)mask*=step(b.x,.912)*step(.255,b.y)*step(.137,b.x);
  emission=mix(float3(1,.484,.137),float3(.62,.824,1.),hash(floor(win*.37)))*lit*mask*nightMask*intensity*(tower?.61:.43)* (tower?float3(1.):float3(1.,.73,.52));
  albedo*=1-mask*.355;
  rough=tower?.193:.42;reflectivity=tower?.37:.066;
 }else if(m==18){
  float2 grid=abs(fract((p.xz-float2(0,2380))/float2(158,167)+.5)-.5);
  albedo*=.29+.49*noise(p.xz*.032)+.27*step(.043,min(grid.x,grid.y));
  emission+=float3(.52,.221,.053)*lit*pow(max(0.,1.-min(grid.x,grid.y)*23.),2.)*.28;
 }
 albedo=albedo*albedo;
 float lambert=saturate(dot(N,S));float3 H=normalize(S-D);
 float vis=hour<44?shade(p,N,f,shadow):1;
 if(hour<44 && range<8000.){
  float3 r=p-float3(300,245,850)+N*1.2;
  float2 st=float2(dot(r,f.sx.xyz),-dot(r,f.sy.xyz))/6440.+.5;
  float z=.5-dot(r,sun(f))*.31/6440.-.000054;
  constexpr sampler pcf(coord::normalized,filter::linear,address::clamp_to_edge,compare_func::less_equal);
  float visible=region.sample_compare(pcf,st,z);
  float weight=smoothstep(.73,1.,max(abs(shadowspace(p,f).x),abs(shadowspace(p,f).y)));
  vis=mix(vis,visible,weight*(1.-smoothstep(.454,.499,max(abs(st.x-.5),abs(st.y-.5))))*.88);
 }
 float3 sunlight=mix(float3(2.58,1.376,.663),float3(2.27,.834,.291),smoothstep(19.,39.,hour))*(1-smoothstep(37.,43.4,hour));
 float hemi=N.y*.5+.5;
 float3 ambient=mix(float3(.18,.139,.118),float3(.248,.311,.435),hemi);
 ambient=mix(ambient,mix(float3(.173,.163,.196),float3(.162,.312,.631),hemi),dusk(f));
 ambient=mix(ambient,float3(.032,.043,.079)*(.42+hemi*.76),dark);
 if(m==1)lambert+=.27*saturate(dot(-N,S))+.26*pow(saturate(dot(D,S)),5.);
 float3 dirtBounce=float3(.22,.156,.102)*sunlight;
 float3 bounce=dirtBounce*(.52-.46*N.y)*(.6-.26*vis);
 float3 c=albedo*(ambient*(.54+.46*hemi)+sunlight*lambert*vis+bounce);
 if(m==14) c=mix(c,albedo*(float3(.22,.209,.265)*(1.-.9*dark)+sunlight*.064),.989);
 if(m==1){
  float3 nl=normalize(float3(.2,1.,.16)+N*.497);
  float scatter=dot(sun(f),nl)*.5+.5;
  c+=albedo*sunlight*scatter*vis*.078;
 }
 if(m==13){
  float2 fold=p.xz*.012+p.y*float2(.002,.012);
  float occlusion=smoothstep(.019,.58,fractal(fold));
  c*=.7+.31*occlusion; 
 }
 // The engine bay and tyres shade the patch of road under the moving car.
 if(m==6 && hour>=25. && hour<34.){
  float slope=f.car.w;
  float2 q=p.xz-f.car.xz;
  float2 axis=normalize(float2(1.,slope));
  float2 a=abs(float2(dot(q,axis),dot(q,float2(-axis.y,axis.x))));
  c*=.23+.77*smoothstep(-.36,.43,max(a.x-2.13,a.y-.9));
 }
 if(m==19 || m==17){
  float sparkle=hash(floor(p.xz/17.));
  float glint=smoothstep(.91,.995,sparkle);
  c+=sunlight*glint*glint*mix(.13,1.1,abs(N.y))*smoothstep(.28,.57,noise(p.xz*.511));
 }
 // Oren-like rough response plus a GGX lobe and sky reflection.
 if(m!=1&&m!=13&&m!=14){
  float nv=max(.03,-dot(D,N)),nh=saturate(dot(N,H)),a=rough*rough,a2=a*a;
  float denom=nh*nh*(a2-1)+1;
  float gloss=a2/(3.14159*denom*denom+.00002);
  float F=reflectivity+(1-reflectivity)*pow(1-saturate(dot(S,H)),5.);
  c+=sunlight*vis*lambert*min(6.,F*gloss/(.25+4*nv*lambert));
  if(reflectivity>.05){
   float3 R=reflect(D,N);
   float3 radiance=sky(R,f,false);
   radiance=mix(float3(.132,.108,.078)*(1-.92*dark),radiance,smoothstep(-.084,.093,R.y));
   if(f.sy.w<1.5&&o.mat>=64&&hour>=25.&&hour<34.){
    constexpr sampler envSampler(coord::normalized,filter::linear);
    radiance=float3(environment.sample(envSampler,R).rgb);
    if(m==7)radiance*=.93;
   }else if((m==7||m==2||m==5)&&range<98.){
    float horizonLine=.086+fractal(R.xz*12.)*.13;
    float3 env=mix(float3(.045,.043,.034),float3(.234,.184,.132),noise(R.xz*33));
    radiance=mix(env*(1.-dark*.84),radiance,smoothstep(horizonLine-.056,horizonLine+.056,R.y));
   }
   float g=reflectivity+(.95-reflectivity)*pow(1-nv,4.);
   if(m==7){
    c=c*.93+radiance*(.057+.66*pow(1-nv,3.));
   }else c=mix(c,radiance,g*(1-rough*.36));
  }
 }
 if(m==17||m==19)c*=1-.38*dark;
 if(m==13||m==16)c*=.88;
 if(distance(p.xz,float2(2500,1950))<70&&p.y>299){
  // The observatory's warm floodlights wash the facade at blue hour.
  float a=abs(fract(p.x/7.1)-.5);
  c+=albedo*float3(1.,.544,.217)*lit*(.27+.54*exp(-a*a*13))*exp(-max(p.y-302.,0.)*.089);
 }
 // Cool night skylight on the exposed rails above the city.
 if(hour>=51. && abs(p.x)<76. && abs(p.z)<15. && (m==5||m==15)){
  float3 reflected=reflect(D,N);
  float grazing=pow(saturate(1.+dot(D,N)),3.);
  c+=float3(.061,.102,.196)*(.042+.43*max(N.y,0.)+.53*grazing+.126*abs(N.x));
 }
 c+=emission;
 c=aerial(c,p,D,range,f);
 return half4(half3(c),o.mat>=64?0.h:1.h);
}
// A separate depth-tested glass pass reflects the same moving environment
// probe as the paint and transmits the road and cockpit beneath it.
fragment half4 glassFS(Pass o[[stage_in]],constant Frame& f[[buffer(0)]],texturecube<half> environment[[texture(2)]]){
 constexpr sampler envSampler(coord::normalized,filter::linear);
 float3 D=normalize(o.world-f.eye.xyz),N=normalize(float3(o.normal));
 if(dot(N,D)>0.)N=-N;
 float incidence=abs(dot(D,N));
 float3 reflection=float3(environment.sample(envSampler,reflect(D,N)).rgb);
 float alpha=.18+.39*pow(1.-incidence,4.);
 float3 tint=float3(.51,.7,.79);
 return half4(half3(mix(tint*.054,reflection*tint,.76)),half(alpha));
}
struct Flash{float4 pos[[position]];half3 radiance;float size[[point_size]];};
vertex Flash lightVS(uint id[[vertex_id]],constant Frame& f[[buffer(0)]],device const Lamp* ll[[buffer(1)]]){
 Lamp l=ll[id];float3 p=l.p;
 float k=lightsOn(f);
 if(l.period>0){p+=float3(l.vel)*fract(l.phase+f.solar.w/l.period);}
 if(l.period<0){p+=float3(l.vel)*(f.solar.w-52);k*=.24+5.7*step(.89,fract(l.phase+f.solar.w*.864));}
 float4 clip=projection(p,f);float d=length(p-f.eye.xyz);
 float r=min(.028,l.r/d)/f.fwd.w/f.optics.y; if(l.period>=0 && d>600)r*=.95;
 float sz=clamp(r*2.3,2.8,128.);
 float3 c=unpack(l.c);float s=min(1.,r*r*.85);
 k*=s*(l.period>0?4.6:2.93)*exp(-d*.000068);
 if(l.period==0)k*=.55+hash(floor(float2(l.p.x,l.p.z)))*.74;
 if(k<.003||clip.w<=0)clip=float4(-4,-4,0,1);
 return {clip,half3(c*c*k),sz};
}
fragment half4 lightFS(Flash v[[stage_in]],float2 uv[[point_coord]]){
 float k=dot(uv-.5,uv-.5);
 return half4(v.radiance*half(exp(-k*24)),1);
}
constexpr sampler lin(coord::normalized,filter::linear,address::clamp_to_edge);
kernel void down(texture2d<half,access::sample> src[[texture(0)]],texture2d<half,access::write> dest[[texture(1)]],uint2 pix[[thread_position_in_grid]]){
 float2 d=1./float2(src.get_width(),src.get_height());float2 uv=(float2(pix)+.5)*d*4;
 half4 sum=0;
 for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2)sum+=src.sample(lin,uv+float2(x,y)*d);
 dest.write(sum*.25h,pix);
}
float3 glow(texture2d<half> t,float2 uv){
 float2 d=1.36/float2(t.get_width(),t.get_height());half3 c=t.sample(lin,uv).rgb*4.h;
 for(int a=0;a<8;a++){float2 w=float2(cos(a*.7854),sin(a*.7854))*d;c+=t.sample(lin,uv+w).rgb;}
 return float3(c)/12.;
}
float3 tonemap(float3 x){
 // Soft shoulder in linear light, slight highlight desaturation, toe, film grain.
 x=max(x,0.0);float y=dot(x,float3(.2126,.7152,.0722));x=mix(float3(y),x,.94-.32*smoothstep(.91,4.2,y));
 return saturate(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));
}
kernel void finish(texture2d<half> hdr[[texture(0)]],depth2d<float> dep[[texture(1)]],texture2d<half> small[[texture(2)]],texture2d<half> wide[[texture(3)]],device uchar4* print[[buffer(1)]],constant Frame& f[[buffer(0)]],uint2 pix[[thread_position_in_grid]]){
 float2 px=f.optics.xy,uv=(float2(pix)+.5)*px,rad=uv-.5;
 float rr=dot(rad,rad);
 float2 q=uv+rad*(rr-.24)*.011;
 constexpr sampler nearest(coord::normalized,filter::nearest,address::clamp_to_edge);
 float z=.12/max(1.e-8,dep.sample(nearest,q));
 float3 v=dir(q,f);float3 point=f.eye.xyz+v*(z/dot(v,f.fwd.xyz));
 float3 rel=point-f.lastEye.xyz;
 float2 prev=float2(dot(rel,f.lastRight.xyz)/f.right.w,-dot(rel,f.lastUp.xyz))/(2*f.lastFwd.w*max(.1,dot(rel,f.lastFwd.xyz)))+.5;
 float2 vel=(q-prev)*f.optics.z*float(hdr.sample(lin,q).a);
 vel*=min(1.,.018/max(.00001,length(vel)));
 float3 c=float3(hdr.sample(lin,q).rgb);
 float jitter=hash(float2(pix))-.5;
 // Shutter integration in screen space supplemented by actual subframes.
 float samples=1;
 if(length(vel)>px.x*.6){
  for(int i=-4;i<=4;i++)if(i!=0){
   float2 r=q+vel*((float(i)+jitter)/9.);
   float dz=.12/max(1.e-8,dep.sample(nearest,r));
   float w=smoothstep(.71,.97,dz/z);
   c+=float3(hdr.sample(lin,r).rgb)*w;samples+=w;
  }
 }
 c/=samples;
 if(z<1600){
  float ao=0;
  for(int i=0;i<12;i++){
   float a=i*2.4+jitter*1.8;
   float s=1.9+float(i*i)*.29;
   float2 d=float2(cos(a),sin(a))*s*px;
   float a0=.12/max(1.e-8,dep.sample(nearest,q+d)),a1=.12/max(1.e-8,dep.sample(nearest,q-d));
   float w=z*s*px.y*f.fwd.w*2;
   float k=(z-a0)/w,b=(z-a1)/w;
   float aa=k*rsqrt(1+k*k),bb=b*rsqrt(1+b*b);
   ao+=max(0.,aa+bb-.09)*(1-smoothstep(.7,6.,min(abs(z-a0),abs(z-a1))));
  }
  c*=max(.39,1-ao*.058);
 }
 float3 b=glow(small,q),g=glow(wide,q);
 c+=.106*max(float3(0.),b-.26)+.079*max(float3(0.),g-.18);
 c+=night(f)*(.135*b+.17*g)*smoothstep(340.,1100.,z);
 // A small lateral spectral offset at the edges of the lens.
 float2 ca=rad*rr*px*2.5;
 c.r+=.19*(float(hdr.sample(lin,q+ca).r)-float(hdr.sample(lin,q).r));
 c.b+=.19*(float(hdr.sample(lin,q-ca).b)-float(hdr.sample(lin,q).b));
 c=mix(c,b,.025)+g*.031;
 float alignment=length(sun(f)-v);
 float3 flare=float3(1.,.424,.15)*exp(-alignment*9)*.134;
 c+=flare*(1-smoothstep(40.,42.6,f.solar.w));
 c*=f.sx.w*(1-.57*rr);
 c=tonemap(c);
 float3 rgb=pow(c,float3(.454545));
 rgb=rgb*float3(.992,.995,.981)+float3(.009,.012,.021)*(1-rgb);
 rgb+=.009*(hash(float2(pix)+fract(f.solar.w)*179.)-.5);
 uint index=pix.x+pix.y*hdr.get_width();
 if(f.optics.w>0.)rgb=mix(rgb,float3(print[index].rgb)/255.,f.optics.w/(1.+f.optics.w));
 print[index]=uchar4(uchar3(saturate(rgb)*255.+.5),255);
}
