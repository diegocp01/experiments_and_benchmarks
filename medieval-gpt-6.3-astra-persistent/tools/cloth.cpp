// Aerodynamic pressure on each triangle of a pinned, inextensible textile.
// Integrate with Verlet and project length, shear and bending constraints.
// Outputs three seamless motion clips in flag-width units.
#include <cmath>
#include <algorithm>
#include <array>
#include <vector>
#include <thread>
#include <iostream>
#include <fstream>
#include <cstdint>
using namespace std;
struct V {
 float x=0,y=0,z=0;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float s)const{return {x*s,y*s,z*s};}
 void operator+=(V b){x+=b.x;y+=b.y;z+=b.z;}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 float len()const{return sqrtf(dot(*this));}
};
constexpr int X=26,Y=16,S=X+1,P=S*(Y+1),fps=36,frames=20*fps,steps=14,extra=fps;
constexpr float dt=1.f/(fps*steps);
using Sheet=array<V,P>;
using Movie=array<Sheet,frames+extra>;
Movie movies[3];
struct Spring{int i,j;float rest,rigid;};
void solve(int kind){
 const float width=kind==0?1.88f:kind==1?3.73f:5.64f;
 const float dx=width/X,dy=width*.65f/Y;
 Sheet p,last,v,a;
 vector<Spring> springs;
 for(int j=0;j<=Y;j++)for(int i=0;i<=X;i++){
  int id=j*S+i;
  last[id]=p[id]={dx*i,dy*(j-Y),0};
  auto link=[&](int k,float strength){springs.push_back({id,k,(p[id]-p[k]).len(),strength});};
  if(i)link(id-1,.985f);
  if(j)link(id-S,.979f);
  if(i&&j)link(id-1-S,.694f);
  if(i<X&&j)link(id+1-S,.636f);
  if(i>1)link(id-2,.231f);
  if(j>1)link(id-2*S,.217f);
  if(i>2)link(id-3,.034f);
 }
 // Start well before the edit. One second of overlap follows the loop.
 for(int st=-5*fps*steps;st<(frames+extra)*steps;st++){
  float t=st*dt*6.28318530718f/20;
  float gust=1.f+.167f*sinf(4*t)+.118f*sinf(9*t+1.54f)+.053f*sinf(23*t);
  float crosswind=-2.1f+2.27f*sinf(3*t-.161f)+.96f*cosf(13*t);
  V wind{(11.2f+kind*1.36f)*gust,1.64f*sinf(t*7+.192f)+.74f*sinf(t*19),crosswind};
  const float f=.09f*width;
  for(int i=0;i<P;i++){
   v[i]=(p[i]-last[i])*(1.f/dt);
   a[i]={0,-9.81f,0};
   V relative=wind-v[i];
   a[i]+=relative*(.069f*relative.len());
  }
  auto fan=[&](int i,int j,int k){
   const V normal=(p[j]-p[i]).cross(p[k]-p[i]);
   const V n=normal*(1.f/(normal.len()+.000001f));
   const V c=(p[i]+p[j]+p[k])*(1.f/3);
   V local=wind-(v[i]+v[j]+v[k])*(1.f/3);
   // Vortices cross the sheet as the wind swings behind the battlement.
   local.z+=3.61f*sinf(t*(36-5*kind)-c.x*4.91f/(.72f+f)+.767f*c.y+kind)
            +1.42f*sinf(t*57-c.x*6.71f+c.y*2.43f)+1.77f*cosf(t*22-c.x*1.93f-c.y*1.8f);
   local.y+=1.431f*cosf(t*35-c.x*2.974f+kind);
   const float vel=n.dot(local);
   const V push=n*clamp(vel*abs(vel)*.352f,-91.f,91.f);
   a[i]+=push;a[j]+=push;a[k]+=push;
  };
  for(int y=0;y<Y;y++)for(int x=0;x<X;x++){
   int i=y*S+x;
   fan(i,i+1,i+1+S);fan(i,i+1+S,i+S);
  }
  for(int i=0;i<P;i++){
   last[i]=p[i];
   if(i%S)p[i]+=v[i]*(dt*.999056f)+a[i]*(dt*dt);
  }
  for(int pass=0;pass<14;pass++){
   for(int k=0;k<int(springs.size());k++){
    const auto &s=springs[pass%2?k:springs.size()-k-1];
    const V d=p[s.i]-p[s.j];
    const V change=d*((1.-s.rest/(d.len()+.0000001f))*s.rigid);
    const int im=s.i%S>0,jm=s.j%S>0;
    if(im)p[s.i]+=change*(jm?-.5f:-1.f);
    if(jm)p[s.j]+=change*(im?.5f:1.f);
   }
  }
  if(st>=0&&st%steps==0){
   auto &frame=movies[kind][st/steps];
   for(int i=0;i<P;i++)frame[i]=p[i]*(1.f/width);
  }
 }
}
int main(){
 thread jobs[]={thread(solve,0),thread(solve,1),thread(solve,2)};
 for(auto &job:jobs)job.join();
 ofstream out("cloth.bin",ios::binary);
 float worst=0;
 for(auto &movie:movies){
  for(int f=0;f<frames;f++){
   Sheet sheet=movie[f];
   if(f<extra){
    float t=float(f)/extra;t=t*t*(3-2*t);
    for(int i=0;i<P;i++)sheet[i]=movie[f+frames][i]*(1-t)+sheet[i]*t;
   }
   for(int i=0;i<P;i++){
    if(!isfinite(sheet[i].x)||sheet[i].len()>2.f)return 1;
    if(i%S)worst=max(worst,(sheet[i]-sheet[i-1]).len()*X);
    if(i>=S)worst=max(worst,(sheet[i]-sheet[i-S]).len()*Y/.65f);
   }
   out.write((char*)&sheet,sizeof(Sheet));
  }
 }
 cerr<<"Max stretch "<<worst<<"x"<<endl;
}
