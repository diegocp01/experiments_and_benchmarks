// Prefilter the castle's linear HDR captures for microfacet reflections.
// Input face order +X -X +Y -Y +Z -Z, rows run from bottom to top. Each
// output layer uses an octahedral projection with a one-texel apron.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <thread>
#include <vector>
using namespace std;
constexpr float pi=3.14159265358979323846f;
struct V {
 float x,y,z;
 V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
 V operator*(float s)const{return {x*s,y*s,z*s};}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V normal()const{return *this*(1.f/sqrtf(x*x+y*y+z*z));}
};
static V oct(float x,float y){
 float h=1.f-fabsf(x)-fabsf(y);
 if(h<0.f)return V{copysignf(1.f-fabsf(y),x),copysignf(1.f-fabsf(x),y),h}.normal();
 return V{x,y,h}.normal();
}
struct Layer {
 int n;
 vector<V> p;
 Layer(int N):n(N),p(6*N*N){}
 V read(V r)const{
  float ax=fabsf(r.x),ay=fabsf(r.y),az=fabsf(r.z),u,v;
  int face;
  if(ax>=ay&&ax>=az){
   face=r.x>0?0:1;u=r.z/r.x;v=r.y/ax;
  }else if(ay>=az){
   face=r.y>0?2:3;u=-r.x/ay;v=-r.z/r.y;
  }else{
   face=r.z>0?4:5;u=-r.x/r.z;v=r.y/az;
  }
  float x=clamp(.5f*(u+1.f)*n-.5f,0.f,n-1.001f),y=clamp(.5f*(v+1.f)*n-.5f,0.f,n-1.001f);
  int ix=x,iy=y;
  const V* a=p.data()+face*n*n+iy*n+ix;
  float fx=x-ix,fy=y-iy;
  return (a[0]*(1.f-fx)+a[1]*fx)*(1.f-fy)+(a[n]*(1.f-fx)+a[n+1]*fx)*fy;
 }
};
struct Ray {V dir;int level;};
vector<Ray> lobe(float rough,int count,int size,int levels){
 vector<Ray> rays;
 const float a2=rough*rough*rough*rough;
 // Importance sample GGX about the reflection direction. Match the
 // angular footprint of each ray with the nearest input mip level.
 for(int i=0;i<count;i++){
  const float f=(i+.5f)/count,phi=i*2.39996323f;
  const float h=(1.f-f)/(1.f+(a2-1.f)*f),z=2.f*h-1.f;
  if(z<.0001f)continue;
  float w=sqrtf(max(0.f,1.f-z*z));
  const float q=h*(a2-1.f)+1.f;
  float area=6.f*size*size*q*q/(count*a2);
  int level=clamp(int(.5f*log2f(area)+.53f),0,levels-1);
  rays.push_back({{cosf(phi)*w,sinf(phi)*w,z},level});
 }
 return rays;
}
uint8_t pack(float v){
 return uint8_t(clamp(25.5f*log2f(1.f+96.f*v)+.5f,0.f,255.f));
}
int main(int argc,char** argv){
 if(argc!=8)return 2;
 ifstream input(argv[1],ios::binary);
 ofstream output(argv[2],ios::binary);
 const int N=atoi(argv[3]),W=atoi(argv[4]),count=atoi(argv[5]),steps=atoi(argv[6]),samples=atoi(argv[7]);
 if(!input||!output||N<16||W<8||steps<2||samples<8)return 2;
 vector<Layer> mip;
 for(int i=N;i>=4;i/=2)mip.emplace_back(i);
 vector<vector<Ray>> lobes;
 for(int i=0;i<steps;i++)lobes.push_back(lobe(.105f+.15f*i,samples,N,int(mip.size())));
 struct Pixel{V rgb;float a;};
 vector<Pixel> raw(6*N*N);
 vector<uint8_t> result(4*W*W*steps);
 for(int station=0;station<count;station++){
  input.read(reinterpret_cast<char*>(raw.data()),raw.size()*sizeof(Pixel));
  if(!input)return 3;
  for(size_t i=0;i<raw.size();i++){
   V v=raw[i].rgb;
   const float peak=max({v.x,v.y,v.z});
   mip[0].p[i]=v*min(1.f,12.f/(peak+.0001f));
  }
  for(size_t i=1;i<mip.size();i++){
   Layer &dst=mip[i],&src=mip[i-1];
   for(int k=0;k<6;k++)for(int y=0;y<dst.n;y++)for(int x=0;x<dst.n;x++){
    const V* a=src.p.data()+(k*src.n+2*y)*src.n+2*x;
    dst.p[(k*dst.n+y)*dst.n+x]=(a[0]+a[1]+a[src.n]+a[src.n+1])*.25f;
   }
  }
  atomic<int> cursor(0);
  auto filter=[&](){
   for(int row;(row=cursor.fetch_add(1))<W*steps;){
    const int y=row%W;
    const auto& rays=lobes[row/W];
    for(int x=0;x<W;x++){
     const V n=oct(2.f*(x-.5f)/(W-2)-1.f,2.f*(y-.5f)/(W-2)-1.f);
     V t=n.cross(fabsf(n.z)>.998f?V{0,1,0}:V{0,0,1}).normal(),b=n.cross(t);
     V sum{};float weight=0;
     for(auto& ray:rays){
      V l=ray.dir;
      sum=sum+mip[ray.level].read(t*l.x+b*l.y+n*l.z)*l.z;weight+=l.z;
     }
     V value=sum*(1.f/weight);
     auto a=result.data()+4*(row*W+x);
     a[0]=pack(value.x);a[1]=pack(value.y);a[2]=pack(value.z);a[3]=255;
    }
   }
  };
  vector<thread> team;
  const int cores=clamp(int(thread::hardware_concurrency())-1,1,10);
  for(int i=0;i<cores;i++)team.emplace_back(filter);
  for(auto& t:team)t.join();
  output.write(reinterpret_cast<const char*>(result.data()),result.size());
 }
 return !output;
}
