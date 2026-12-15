#pragma once
#include <cmath>
#include <algorithm>
#include <vector>
#include <cstdint>
#include <cstdio>
#include <string>
#include <cstdlib>
using std::abs;
constexpr float PI=3.14159265359f;
struct V{
 float x,y,z;
 constexpr V(float X=0,float Y=0,float Z=0):x(X),y(Y),z(Z){}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator-()const{return {-x,-y,-z};}
 V operator*(float k)const{return {x*k,y*k,z*k};}
 V operator/(float k)const{return *this*(1.f/k);}
 V& operator+=(V b){return *this=*this+b;}
 V& operator-=(V b){return *this=*this-b;}
 V& operator*=(float k){return *this=*this*k;}
};
inline V operator*(float k,V b){return b*k;}
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float len(V v){return sqrtf(dot(v,v));}
inline V norm(V v){return v*(1.f/sqrtf(dot(v,v)+1e-22f));}
inline V mix(V a,V b,float x){return a+(b-a)*x;}
inline float mix(float a,float b,float x){return a+(b-a)*x;}
inline float clamp(float x,float a=0,float b=1){return std::max(a,std::min(x,b));}
inline float smooth(float a,float b,float x){float v=clamp((x-a)/(b-a));return v*v*(3-2*v);}
inline unsigned hash32(unsigned x){x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;}
struct RNG{
 unsigned s;
 RNG(unsigned a):s(a){}
 unsigned next(){return hash32(s+=0x9e3779b9);}
 float f(float a=0,float b=1){return mix(a,b,(next()>>8)*(1.f/16777216));}
};
inline unsigned tint(unsigned c,float k){
 return (unsigned(clamp((c>>16&255)*k,0,255))<<16)|(unsigned(clamp((c>>8&255)*k,0,255))<<8)|unsigned(clamp((c&255)*k,0,255));
}
struct Camera{V eye,aim;float vfov,roll=0;};
struct Vertex{V p;unsigned n,c;};
struct Lamp{V p;unsigned c;float r; V velocity;float period,phase;};
struct Mesh{
 std::vector<Vertex> v;
 std::vector<Lamp> lights;
 void light(V p,unsigned c,float radius){lights.push_back({p,c,radius,{0,0,0},0,0});}
 void vertex(V a,V n,unsigned c,int m=0){
  unsigned x=int(n.x*511)&1023,y=int(n.y*511)&1023,z=int(n.z*511)&1023;
  v.push_back({a,x|(y<<10)|(z<<20),(c&0xffffff)|(unsigned(m)<<24)});
 }
 void tri(V a,V b,V c,unsigned rgb,int mat=0){
  V n=norm(cross(b-a,c-a)); vertex(a,n,rgb,mat);vertex(b,n,rgb,mat);vertex(c,n,rgb,mat);
 }
 void quad(V a,V b,V c,V d,unsigned rgb,int mat=0){
  tri(a,b,c,rgb,mat);tri(a,c,d,rgb,mat);
 }
 void box(V p,V s,unsigned rgb,int mat=0,float yaw=0){
  V x=V(cosf(yaw),0,sinf(yaw))*(s.x*.5f),y(0,s.y*.5f,0),z=V(-sinf(yaw),0,cosf(yaw))*(s.z*.5f);
  for(float k:{-1.f,1.f}){
   V a=p+x*k,b=p+y*k,c=p+z*k;
   quad(a-y-z,a+y-z,a+y+z,a-y+z,rgb,mat);
   quad(b-x-z,b+x-z,b+x+z,b-x+z,rgb,mat);
   quad(c-x-y,c+x-y,c+x+y,c-x+y,rgb,mat);
  }
 }
 void beam(V a,V b,float r,unsigned c,int m=0,int sides=8){
  V axis=norm(b-a),x=norm(cross(axis,abs(axis.y)<.93f?V(0,1,0):V(1,0,0))),z=cross(axis,x),u=x;
  for(int i=1;i<=sides;i++){
   float t=2*PI*i/sides;V w=x*cosf(t)+z*sinf(t);
   vertex(a+u*r,u,c,m);vertex(b+u*r,u,c,m);vertex(b+w*r,w,c,m);
   vertex(a+u*r,u,c,m);vertex(b+w*r,w,c,m);vertex(a+w*r,w,c,m);
   tri(a,a+u*r,a+w*r,c,m);tri(b,b+w*r,b+u*r,c,m);u=w;
  }
 }
 void ell(V p,V e,unsigned c,int m=0,int sides=10,int rings=6){
  auto point=[&](int i,int j){float a=i*2*PI/sides,b=(float(j)/rings-.5f)*PI;V n(cosf(a)*cosf(b),sinf(b),sinf(a)*cosf(b));
   vertex(p+V(n.x*e.x,n.y*e.y,n.z*e.z),norm(V(n.x/e.x,n.y/e.y,n.z/e.z)),c,m);};
  for(int j=0;j<rings;j++)for(int i=0;i<sides;i++){
   if(j>0){point(i,j);point(i+1,j);point(i+1,j+1);}
   if(j<rings-1){point(i,j);point(i+1,j+1);point(i,j+1);}
  }
 }
};
float ground(float x,float z);
