// Shared numerical kernel for the blast and continuous flame solvers.
// Set N (width and depth) and H (height) in the translation unit.
// Y and Z are strides. Velocities are in lattice cells per second.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <vector>
#ifdef __APPLE__
#include <dispatch/dispatch.h>
#endif
using namespace std;

constexpr int Y=N,Z=N*H,volume=Z*N;
float sat(float k){return clamp(k,0.f,1.f);}
float smooth(float lo,float hi,float x){x=sat((x-lo)/(hi-lo));return x*x*(3-2*x);}
float mix(float a,float b,float t){return a+(b-a)*t;}
struct V{
 float x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float k)const{return {k*x,k*y,k*z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 float norm()const{return sqrtf(dot(*this));}
 V unit()const{return (*this)*(1.f/(norm()+1.e-9f));}
};
struct Gas{
 V u;float d,t;
 Gas operator+(Gas b)const{return {u+b.u,d+b.d,t+b.t};}
 Gas operator-(Gas b)const{return {u-b.u,d-b.d,t-b.t};}
 Gas operator*(float k)const{return {u*k,d*k,t*k};}
};
struct Vortex{ V centre,spin;float falloff;};
vector<Gas> a(volume),b(volume);
vector<V> curl(volume);
vector<float> pressure(volume),scratch(volume),divergence(volume),speed(volume);

template<class F> void slices(F fn){
#ifdef __APPLE__
 // Eight jobs work on disjoint ranges. The barrier between phases is
 // required for both the pressure stencil and the reverse trace.
 dispatch_apply_f(8,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),&fn,
  [](void* ctx,size_t slice){
   int start=1+int(slice)*(N-2)/8,end=1+int(slice+1)*(N-2)/8;
   for(int z=start;z<end;z++)(*static_cast<F*>(ctx))(z);
  });
#else
 for(int z=1;z<N-1;z++)fn(z);
#endif
}
template<class F> void inside(F fn){
 slices([&](int z){for(int y=1;y<H-1;y++)for(int x=1;x<N-1;x++)fn(x,y,z,x+y*Y+z*Z);});
}
uint32_t hash32(uint32_t h){
 h=(h^(h>>16))*2246822507u;h=(h^(h>>13))*3266489909u;
 return h^(h>>16);
}
float hash1(int h){return (hash32(h)&0xffff)/65535.f;}
float noise(V p){
 int x=int(floorf(p.x)),y=int(floorf(p.y)),z=int(floorf(p.z));
 float u=smooth(0,1,p.x-x),v=smooth(0,1,p.y-y),w=smooth(0,1,p.z-z);
 auto row=[&](int j,int k){
  int h=x+(y+j)*3149+(z+k)*723151;
  return mix(hash1(h),hash1(h+1),u);
 };
 return mix(mix(row(0,0),row(1,0),v),mix(row(0,1),row(1,1),v),w)-.5f;
}
inline Gas at(const vector<Gas>& f,V p){
 p.x=clamp(p.x,.001f,N-1.001f);p.y=clamp(p.y,.001f,H-1.001f);p.z=clamp(p.z,.001f,N-1.001f);
 int x=int(p.x),y=int(p.y),z=int(p.z),i=x+y*Y+z*Z;
 float u=p.x-x,v=p.y-y,w=p.z-z;
 auto row=[&](int k){return f[k]*(1-u)+f[k+1]*u;};
 return (row(i)*(1-v)+row(i+Y)*v)*(1-w)+(row(i+Z)*(1-v)+row(i+Z+Y)*v)*w;
}
void project(){
 inside([&](int,int,int,int i){
  divergence[i]=.5f*(a[i+1].u.x-a[i-1].u.x+a[i+Y].u.y-a[i-Y].u.y+a[i+Z].u.z-a[i-Z].u.z);
 });
 for(int pass=0;pass<16;pass++){
  slices([&](int z){
   const float* p=pressure.data();
   for(int y=1;y<H-1;y++)for(int i=z*Z+y*Y+1;i<z*Z+(y+1)*Y-1;i++){
    scratch[i]=((p[i-1]+p[i+1])+(p[i-Y]+p[i+Y])+(p[i-Z]+p[i+Z])-divergence[i])*(1.f/6);
   }
  });
  swap(pressure,scratch);
 }
 inside([&](int,int,int,int i){
  auto& p=pressure;
  a[i].u=a[i].u-V{p[i+1]-p[i-1],p[i+Y]-p[i-Y],p[i+Z]-p[i-Z]}*.5f;
 });
}
void transport(float dt){
 // Semi-Lagrangian transport with a midpoint backtrace.
 inside([&](int x,int y,int z,int i){
  V p{float(x),float(y),float(z)};
  const V half=at(a,p-a[i].u*(.5f*dt)).u;
  b[i]=at(a,p-half*dt);
 });
 // A reverse trace removes the leading diffusion from density and heat.
 // Limit the correction to the donor neighbourhood to avoid new extrema.
 inside([&](int x,int y,int z,int i){
  V p{float(x),float(y),float(z)};
  Gas back=at(b,p+b[i].u*dt);
  Gas local=a[i];
  auto& q=b[i];
  float d0=local.d,d1=d0,t0=local.t,t1=t0;
  for(int s:{1,-1,Y,-Y,Z,-Z}){
   auto r=a[i+s];
   d0=min(d0,r.d);d1=max(d1,r.d);t0=min(t0,r.t);t1=max(t1,r.t);
  }
  // Keep predictor b immutable across all reverse traces.
  scratch[i]=clamp(q.d+.486f*(local.d-back.d),d0,d1);
  divergence[i]=clamp(q.t+.479f*(local.t-back.t),t0,t1);
 });
 inside([&](int,int,int,int i){
  V x=b[i+1].u-b[i-1].u,y=b[i+Y].u-b[i-Y].u,z=b[i+Z].u-b[i-Z].u;
  curl[i]=V{y.z-z.y,z.x-x.z,x.y-y.x}*.5f;
  speed[i]=curl[i].norm();
 });
}
