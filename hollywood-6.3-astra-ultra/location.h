#pragma once
#include "common.h"
// Metres. +Y is up, +X east, +Z south. All sets use this height field.
#if __has_include("road.h")
#include "road.h"
#else
float roadGrade(float,float,float y){return y;}
float roadClear(float,float){return 0;}
void roadStatic(Mesh&){}
void roadMotion(Mesh&,float){}
Camera roadCamera(float){return {{-70,268,950},{0,251,955},37};}
#endif
#if __has_include("landmarks.h")
#include "landmarks.h"
#else
void hikeMotion(Mesh&,float){}
void hikeStatic(Mesh&){}
void griffithStatic(Mesh&){}
Camera hikeCamera(float){return {{-489,404,355},{-500,401,360},27};}
Camera griffithCamera(float){return {{2480,340,1890},{2500,315,1950},35};}
#endif
inline float sq(float x){return x*x;}
inline float falloff(float x,float z){return expf(-x*x-z*z);}
inline float value(float x,float z){
 int i=floorf(x),j=floorf(z);
 float u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
 auto h=[](unsigned a,unsigned b){return (hash32(a*7919u+b*89471u)&65535)/32767.5f-1;};
 return mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v);
}
float fractal(float x,float z,int n=6){
 float f=0,a=.6f;
 for(int k=0;k<n;k++){f+=a*value(x,z);float q=x*1.67f+z*1.24f;z=z*1.67f-x*1.24f+52;x=q+19;a*=.51f;}
 return f;
}
float terrainRidge(float x,float z){
 float warp=fractal(x*.00185f,z*.00165f,4);
 float spine=(z+280+200*warp+90*sin(x*.002f));
 float foot=1-smooth(650,3300+warp*500,abs(spine));
 float g=fractal(.0021f*x+73,.0013f*z-38,7);
 float ravine=abs(fractal(x*.0044f+warp,z*.0022f,6));
 float h=(285+g*230-120*ravine+warp*62)*foot;
 float far=smooth(6000,12700,abs(x))*(1-smooth(300,4300,z));
 h+=far*(250+400*warp);
 float a=falloff((x-2350)/1030,(z-1580)/1110);
 h+=a*(168+95*g);
 h+=185*falloff((x+160)/860,(z+115)/540);
 h+=48*falloff((x+480)/180,(z-316)/178);
 h+=36*falloff(x/430,(z-880)/500);
 float ridge=25*fractal(x*.025f,z*.027f,6)+3*fractal(x*.15f,z*.17f,5);
 h+=ridge*foot;
 // Subdued relief in the inhabited southern canyons.
 float residential=smooth(385,1020,z)*(1-smooth(2380,3150,z));
 return 55+h*(1-residential*.13f);
}
float signZ(float x){return 4.7f*sinf(x*.051f+.15f)+2.2f*sinf(x*.092f)+x*.053f;}
float signH(float x){return 468+3.1f*sinf(x*.069f-1.25f)+1.4f*cosf(x*.043f)-.044f*x;}
float approach(float x,float z){
 float g=fractal(x*.023f+1,z*.019f+21);
 float f=fractal(x*.103f+16,z*.086f,5);
 float spine=signH(x)-.54f*(z-signZ(x));
 float crest=499-abs(z+55)*.44f;
 float profile=mix(spine,crest,smooth(-25,-65,z));
 float peak=14*g+1.8f*f+clamp(abs(x)*.007f)*20*value(x*.036f,z*.032f);
 float shelf=profile+peak*mix(.11f,1.f,smooth(2,38,abs(z-signZ(x))));
 shelf+=10*falloff((x+62)/36,(z-50)/44)-19*falloff((x-21)/34,(z-83)/49);
 float u=(x+22+.27f*(z-194));
 float bluff=468-abs(z-192)*.45f-sq(u/29)*9+4*g+1.4f*f;
 bluff-=smooth(202,250,z)*(z-202)*.38f;
 shelf=std::max(shelf,bluff);
 return shelf;
}
float ground(float x,float z){
 float h=terrainRidge(x,z);
 if(abs(x)<370 && abs(z)<420){
  float w=(1-smooth(103,350,abs(x)))*(1-smooth(155,397,abs(z-20)));
  h=mix(h,approach(x,z),w);
 }
 // Eroded south face of Mount Lee and the descending spur below the trail.
 if(z>152 && x>-390 && x<1400){
  float cap=428-.235f*(z-220)+56*fractal(x*.006f,z*.004f,6);
  cap=std::max(cap,132+14*value(.015f*x,.016f*z));
  float k=smooth(253,377,z)*smooth(-390,-205,x)*(1-smooth(920,1400,x))*(1-smooth(778,894,z));
  h=mix(h,std::min(h,cap),k);
 }
 if(x< -300&&z>100){
   float g=falloff((x+530)/157,(z-345)/182);
   float b=397-(z-360)*.48f+17*fractal(x*.027f,z*.024f);
   h=mix(h,b,g);
   h=std::min(h,391+std::max(0.f,360-z)*.54f+13*value(x*.013f,z*.024f));
   float d=hypotf(x+500,z-360);
   float view=(-.91f*(x+500)+.414f*(z-360));
   float canyon=392-std::min(186.f,view*.45f)+42*fractal(x*.005f,z*.004f);
   h=mix(h,std::min(h,canyon),smooth(8,87,view)*(1-smooth(730,2600,view)));
   h=mix(400,h,smooth(8,26,d));
 }
 if(abs(x-2500)<630&&abs(z-1950)<630){
  float d=std::max(abs(x-2500)-47,abs(z-1941.5f)-41.5f);
  float b=300-d*.47f+22*fractal(x*.017f,z*.021f);
  h=mix(h,b,1-smooth(18,330,d));h=mix(300,h,smooth(0,24,d));
 }
 if(abs(x)<410&&abs(z-950)<230){
   float ramp=252-(z-950)*.48f+17*fractal(x*.026f,z*.021f);
   h=mix(h,ramp,(1-smooth(170,395,abs(x)))*(1-smooth(85,218,abs(z-950))));
   h=roadGrade(x,z,h);
 
 }
 if(z>993&&z<2800&&abs(x-200)<920){float weight=smooth(993,1055,z)*(1-smooth(340,920,abs(x-200)))*(1-smooth(1900,2800,z));h=mix(h,std::min(h,76+150*expf(-(z-993)*.006)+17*value(x*.023,z*.016)),weight);}
 return h;
}
float pathZ(float x){
 return signZ(x)+29+11*sinf(.039f*x+1)+3*sinf(.072f*x+1)+11*sin(.011*x);
}
float clearZone(float x,float z){
 float a=abs(x)<140&&abs(z)<120?std::max(1-smooth(1.6,2.45,abs(z-pathZ(x))),1-smooth(3.2,6,abs(z-signZ(x)))):0;
 if(abs(x-2500)<76&&abs(z-1950)<75)a=1-smooth(0,6,std::max(abs(x-2500)-47,abs(z-1941.5f)-41.5f));
 if(abs(x+500)<12&&abs(z-360)<12)a=1-smooth(5,7,hypotf(x+500,z-360));
 if(abs(x)<260&&abs(z-950)<135)a=roadClear(x,z);
 return a;
}
V surface(float x,float z,float d){
 return norm(V(ground(x-d,z)-ground(x+d,z),2*d,ground(x,z-d)-ground(x,z+d)));
}
// A continuous mesh with graded refinement towards each set. Transition vertices
// are added on the coarse side so ridgelines never split open at a change of LOD.
int stepFor(float x,float z){
 float d=std::min({hypotf(x,z-70),hypotf(x,z-950),hypotf(x+500,z-360),hypotf(x-2500,z-1950)});
 return d<211?1:d<375?2:d<580?4:d<1100?8:d<2600?16:d<5300?32:64;
}
void landscape(Mesh& m){
 constexpr int L=128;
 struct P{V p,n;};
 for(int i=-68;i<68;i++)for(int j=-39;j<30;j++){
  int X=i*L,Z=j*L,s=stepFor(X+64,Z+64),n=L/s;
  auto point=[&](float x,float z)->P{return {{x,ground(x,z),z},surface(x,z,s*.62f)};};
  std::vector<P> ps;
  for(int j=0;j<=n;j++)for(int i=0;i<=n;i++)ps.push_back(point(X+i*s,Z+j*s));
  auto put=[&](P a){m.vertex(a.p,a.n,0xffffff,13);};
  int edges[]={stepFor(X+64,Z-64),stepFor(X+192,Z+64),stepFor(X+64,Z+192),stepFor(X-64,Z+64)};
  for(int y=0;y<n;y++)for(int x=0;x<n;x++){
   int k=y*(n+1)+x;
   P p[]={ps[k],ps[k+1],ps[k+n+2],ps[k+n+1],ps[k]};
   bool edge[]={y==0&&edges[0]<s,x==n-1&&edges[1]<s,y==n-1&&edges[2]<s,x==0&&edges[3]<s};
   if(edge[0]||edge[1]||edge[2]||edge[3]){
    P mid=point(p[0].p.x+s*.5f,p[0].p.z+s*.5f);
    for(int a=0;a<4;a++){
     int parts=edge[a]?s/edges[a]:1;
     P l=p[a];for(int b=1;b<=parts;b++){
      V q=mix(p[a].p,p[a+1].p,b/float(parts));P r=b==parts?p[a+1]:point(q.x,q.z);
      put(l);put(r);put(mid);l=r;
     }
    }
   }else{put(p[0]);put(p[1]);put(p[2]);put(p[0]);put(p[2]);put(p[3]);}
  }
 }
 // A family of displaced mountain ranges, each a real crest and two flanks.
 for(int band=0;band<6;band++){
  float r=band<3?27700+band*8100:9000+(band-3)*7700;
  float base=band<3?630+band*625:465+(band-3)*590;
  const int N=2500;
  auto at=[&](int i,int j){
   float a=i*2*PI/N,off=j*.047f;
   float q=r*(1+off+.123f*value(8*cosf(a),8*sinf(a)+3*band));
   float x=q*sinf(a),z=q*cosf(a);
   float h=base*(1.0f+.62f*fractal(6*sinf(a)+57*band+off,6*cosf(a)+off*3,8)+.17f*fractal(47*sinf(a)+band*33,47*cosf(a)+off*19,5)-abs(off)*4.7f);
   h+=80*fractal(132*sinf(a)+band*47,132*cosf(a)+off*37,4);
   h*=band<3?1:smooth(.19f,-.22f,cosf(a));
   return V(x,h-130,z);
  };
  for(int i=0;i<N;i++)for(int j=-7;j<4;j++)m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),0x665f60,14);
 }
}
