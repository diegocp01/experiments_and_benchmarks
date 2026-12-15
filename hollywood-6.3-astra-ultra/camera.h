#pragma once
#include "world.h"
int shot(float t){return t<8?0:t<17?1:t<25?2:t<34?3:t<43?4:t<51?5:6;}
Camera take(float t){
 switch(shot(t)){
 case 0:{
  float u=t/8;
  float z=242-10.1f*t-.38f*t*t,x=-35+3.71f*t;
  float y=457.83f+6.84f*t-.89f*t*t+.042f*t*t*t+15.65f*smooth(2.48f,7.94f,t);
  V eye(x,y,z);
  float pitch=mix(.18f,-.123f,smooth(.236,1,u))+.187f*(1-smooth(0,.329,u));
  return {eye,eye+V(.19f-.152f*u,pitch,-1),mix(42,36,u),-1.27f+u*1.82f};
 }
 case 1:{
  float u=(t-8)/9;
  V eye(-87+147*u,481.5f+3.6f*sin(PI*u)+4.5f*u,35-10.25f*sin(PI*u)+3.5f*u);
  V target(-50+110*u+4.8f*sinf(2*PI*u),475.5f+.44f*sin(PI*u),2);
  return {eye,target,32.6f+4.7f*u,.64f-1.29f*u};
 }
 case 2:{
  float u=(t-17)/8;
  V eye(-49+69*u,483.23f+57*u+48*u*u,-17.6f+59*u);
  V aim=eye+V(1.24-.663*smooth(-.15f,1.08f,u),-.235+.076*smooth(.14f,.65f,u)-.021*u,1);
  return {eye,aim,36-15.5f*smooth(.04,1.17,u),.31f-.67f*u};
 }
 case 3:return roadCamera(t);
 case 4:return hikeCamera(t);
 case 5:return griffithCamera(t);
 default:{
  float u=(t-51)/9;
  // Rise with a long, eased settle on the last panorama.
  float v=.071f*u+3.51f*u*u*u-2.581f*u*u*u*u;
  V eye(-9-46*u,479.3f+139*v,-22-43*v);
  return {eye,eye+V(.15+.401*(u+u*u-u*u*u),-.112-.028*v,1),36.f-15.9f*smooth(.11,1,v),-.46f+.61f*v};
 }
 }
}
struct F4{float x,y,z,w; F4(V v={},float r=0):x(v.x),y(v.y),z(v.z),w(r){} V xyz()const{return {x,y,z};}};
struct Frame{F4 eye,fwd,right,up,solar,focus,sx,sy,lastEye,lastFwd,lastRight,lastUp,optics,car;};
Frame frameAt(float t,int w,int h){
 Frame f;
 auto set=[&](Camera c,F4&e,F4&d,F4&r,F4&u){
  V F=norm(c.aim-c.eye),R=norm(cross(F,{0,1,0})),U=cross(R,F);
  float roll=c.roll*PI/180;
  e=F4(c.eye);d=F4(F,tanf(c.vfov*PI/360));r=F4(R*cosf(roll)+U*sinf(roll),w/float(h));u=F4(U*cosf(roll)-R*sinf(roll));
 };
 Camera c=take(t);int k=shot(t);set(c,f.eye,f.fwd,f.right,f.up);
 set(take(shot(t-1.f/24)==k?t-1.f/24:t),f.lastEye,f.lastFwd,f.lastRight,f.lastUp);
 float altitude=.328f-.00654f*t-.039f*smooth(34,42,t)-.201f*smooth(41,51,t);
 V S=norm(V(-.91f,altitude,.414f));
 f.solar=F4(S,t);
 V center(0,468,4);float radius=169;
 if(k==0){center={-7,460,102};radius=188;}
 if(k==3){center={0,250,950};radius=109;}
 if(k==4){center={-500,400,360};radius=46;}
 if(k==5){center={2500,300,1950};radius=112;}
 f.focus=F4(center,radius);
 V X=norm(cross({0,1,0},S)),Y=cross(S,X);
 float exposure=.905f-.14f*smooth(31,36,t)+.16f*smooth(41,48,t)+.43f*smooth(48,54,t);
 f.sx=F4(X,exposure);f.sy=F4(Y,getenv("CONTROL")?-1:1);
 f.optics=F4({1.f/w,1.f/h,k==3?.4f:.42f},0);
 if(k==3){
  float x=mulholland::carX(t);
  f.car=F4(mulholland::track(x,1.89f),mulholland::slope(x));
 }
 return f;
}
