#pragma once
#include <cmath>
#include <cstdint>
#include <vector>
#include <algorithm>

struct V {
    float x,y,z;
    constexpr V() : x(0),y(0),z(0) {}
    constexpr V(float x,float y,float z):x(x),y(y),z(z){}
    constexpr explicit V(float f):x(f),y(f),z(f){}
    constexpr V operator-()const{return {-x,-y,-z};}
    constexpr V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    constexpr V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    constexpr V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
    constexpr V operator*(float s)const{return {x*s,y*s,z*s};}
    constexpr V operator/(float s)const{return *this*(1.f/s);}
    constexpr V& operator+=(V b){return *this=*this+b;}
    constexpr V& operator-=(V b){return *this=*this-b;}
    constexpr V& operator*=(float s){return *this=*this*s;}
    constexpr float& operator[](int i){return i==0?x:(i==1?y:z);}
    constexpr float operator[](int i)const{return i==0?x:(i==1?y:z);}
};
constexpr V operator*(float s,V b){return b*s;}
constexpr float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
constexpr V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float len(V v){return sqrtf(dot(v,v));}
inline V norm(V v){return v/sqrtf(std::max(1e-35f,dot(v,v)));}
constexpr float clamp01(float f){return std::min(1.f,std::max(0.f,f));}
constexpr V mix(V a,V b,float t){return a+(b-a)*t;}
constexpr float mix(float a,float b,float t){return a+(b-a)*t;}
struct Tri { V a,b,c; };
struct Hit { float t,u,v; int id; };
