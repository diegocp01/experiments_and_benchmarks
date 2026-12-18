// Bake the castle's indirect light and omnidirectional local shadows.
// C++17, little endian. Run via lighting.mjs, which supplies a seeded mesh.
// All queries are against the same opaque scenery. Characters, moving lights
// and fixtures are handled at render time. Units are metres.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <thread>
#include <vector>
using namespace std;

struct V {
 float x,y,z;
 float operator[](int i)const{return i==0?x:i==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator*(float k)const{return {x*k,y*k,z*k};}
 V abs()const{return {fabsf(x),fabsf(y),fabsf(z)};}
 V inverse()const{return {1.f/(x+1.e-21f),1.f/(y+1.e-21f),1.f/(z+1.e-21f)};}
};
inline V small(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
inline V large(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V unit(V a){return a*(1.f/sqrtf(dot(a,a)+1.e-32f));}
inline float sat(float x){return max(0.f,min(1.f,x));}
inline float sq(float x){return x*x;}
struct Box {
 V lo={1.e20f,1.e20f,1.e20f},hi={-1.e20f,-1.e20f,-1.e20f};
 void add(V p){lo=small(p,lo);hi=large(p,hi);}
 void add(Box b){lo=small(b.lo,lo);hi=large(b.hi,hi);}
 float area()const{V w=hi-lo;return w.x<0?0:w.x*w.y+w.x*w.z+w.y*w.z;}
 bool intersects(V p,V inv,float first,float last) const {
  V a=(lo-p)*inv,b=(hi-p)*inv,l=small(a,b),h=large(a,b);
  return max(max(l.x,l.y),max(l.z,first))<=min(min(h.x,h.y),min(h.z,last));
 }
};
struct Node {Box box; int start,n;};
struct Face { V a,b,c;uint32_t colour; };
struct Build { V p; uint32_t id; Box box; };
struct Light { V p;float power,range,hue,basket; };
static_assert(sizeof(Face)==40 && sizeof(Light)==28);
vector<Light> lamps;
vector<Node> nodes;
vector<Build> work;
vector<Face> tris;

void split(int id,int a,int b) {
 Box bound,centres;
 for(int i=a;i<b;i++){bound.add(work[i].box);centres.add(work[i].p);}
 nodes[id]={bound,a,b-a};
 if(b-a<=5)return;
 constexpr int N=12;
 float cost=bound.area()*(b-a-.7f);int axis=-1,part=-1;
 V lo=centres.lo,scale=(centres.hi-lo+V{1.e-9f,1.e-9f,1.e-9f}).inverse()*(N-.0001f);
 auto bucket=[&](const Build& item,int k){return min(N-1,max(0,int((item.p[k]-lo[k])*scale[k])));};
 for(int k=0;k<3;k++){
  if(centres.hi[k]-lo[k]<.000001f)continue;
  Box bins[N],u,v;int binCount[N]={};float fromLeft[N];
  for(int i=a;i<b;i++){
   int s=bucket(work[i],k);bins[s].add(work[i].box);binCount[s]++;
  }
  int nl=0,nr=0;
  for(int s=0;s<N;s++){u.add(bins[s]);nl+=binCount[s];fromLeft[s]=u.area()*nl;}
  for(int s=N-1;s>0;s--){
   v.add(bins[s]);nr+=binCount[s];
   float score=fromLeft[s-1]+v.area()*nr;
   if(score<cost){cost=score;axis=k;part=s;}
  }
 }
 if(axis<0)return;
 auto mid=partition(work.begin()+a,work.begin()+b,[&](const Build& r){return bucket(r,axis)<part;});
 int k=int(mid-work.begin());if(k==a||k==b)return;
 int child=int(nodes.size());
 nodes[id].start=child;nodes[id].n= -axis;
 nodes.resize(child+2);
 split(child,a,k);split(child+1,k,b);
}

int hit(V p,V ray,float first,float &last) {
 int stack[96],s=0,id=-1;
 V inv=ray.inverse();stack[s++]=0;
 while(s){
  const Node& n=nodes[stack[--s]];
  if(!n.box.intersects(p,inv,first,last))continue;
  if(n.n<=0){
   int dir=ray[-n.n]<0;stack[s++]=n.start+1-dir;stack[s++]=n.start+dir;
  }else{
   for(int j=n.start;j<n.start+n.n;j++){
    const Face& f=tris[j];
    V h=cross(ray,f.c),q=p-f.a;
    float det=dot(f.b,h);if(fabsf(det)<1.e-11f)continue;
    float invDet=1.f/det,u=dot(q,h)*invDet;
    if(u<0||u>1)continue;
    V o=cross(q,f.b);
    float v=dot(ray,o)*invDet;
    if(v<0||v+u>1)continue;
    float d=dot(f.c,o)*invDet;
    if(d>=first&&d<last){last=d;id=j;}
   }
  }
 }
 return id;
}
template<typename F> void workers(int n,F job){
 atomic<int> next{0};vector<thread> pool;
 const unsigned total=max(1u,min(8u,thread::hardware_concurrency()));
 for(unsigned i=0;i<total;i++)pool.emplace_back([&](){
  for(int k;(k=next++)<n;)job(k);
 });
 for(auto& it:pool)it.join();
}

// One folded spherical map per lamp. An R16 integer stores radial distance.
// Store a byte per plane on disk to improve compression of smooth gradients.
constexpr int sizeL=192;
vector<uint16_t> shadows;
float signp(float v){return v<0?-1:1;}
V direction(float x,float y){
 float z=1-fabsf(x)-fabsf(y);
 if(z<0)return unit(V{(1-fabsf(y))*signp(x),(1-fabsf(x))*signp(y),z});
 return unit(V{x,y,z});
}
void traceLight(int i){
 const Light &l=lamps[i];
 // Skip the source itself (candle wick, logs, brazier, luminous coals).
 float bias=l.range>7.f?.27f:l.range>3.f?.128f:.034f;
 for(int y=0;y<sizeL;y++)for(int x=0;x<sizeL;x++){
  V d=direction((x+.5f)*(2.f/sizeL)-1.f,(y+.5f)*(2.f/sizeL)-1.f);
  float r=l.range;
  // A fire emits across the basket opening. Skip only the hardware
  // inside that emitter on downward rays, still respecting the wall,
  // stool or lintel behind it. The bottom plate blocks the steepest rays.
  float first=bias;
  if(l.basket>0 && d.y<0.f){
   const float side=.24f/sqrtf(d.x*d.x+d.z*d.z+1.e-9f);
   const float down=.465f/-d.y;
   first=max(first,l.basket*min(side,down));
  }
  hit(l.p,d,first,r);
  shadows[(i*sizeL+y)*sizeL+x]=uint16_t(sat(r/l.range)*65535.f+.5f);
 }
}
float illuminated(V p,V normal,int id){
 const Light& l=lamps[id];V d=p-l.p;float r2=dot(d,d),ratio=r2/sq(l.range);
 if(ratio>=1)return 0;
 float r=sqrtf(r2+.000001f),a=-dot(d,normal)/r;
 if(a<=0)return 0;
 V q=d*(1.f/(fabsf(d.x)+fabsf(d.y)+fabsf(d.z)+1.e-15f));
 if(q.z<0)q=V{(1-fabsf(q.y))*signp(q.x),(1-fabsf(q.x))*signp(q.y),q.z};
 int x=min(sizeL-1,int((q.x+1)*(.5f*sizeL)));
 int y=min(sizeL-1,int((q.y+1)*(.5f*sizeL)));
 float depth=shadows[(id*sizeL+y)*sizeL+x]*(1.f/65535.f)*l.range;
 if(r>depth+.076f+.029f*r)return 0;
 return a*l.power*sq(1-ratio)/(.28f+r2);
}
constexpr int X=144,Y=160,Z=120;
constexpr int lx=36,ly=16,lz=30;
array<vector<int>,lx*ly*lz> clusters;
int cell(V p){
 auto fy=[](float p,int n){return clamp(int(p*.25f),0,n-1);};
 return fy(p.x+72,lx)+lx*(fy(p.y+8,ly)+ly*fy(p.z+60,lz));
}
float radiance(int id,V p,V d){
 const auto& f=tris[id];
 V n=unit(cross(f.b,f.c));if(dot(n,d)>0)n=n*(-1);
 const uint32_t c=f.colour;int mat=c>>24;
 float l=((c&255)*.48f+((c>>8)&255)*.38f+((c>>16)&255)*.14f)/255.f;
 if(mat==11||mat==24||mat==13||mat==60||mat==12)return 1.58f*l*l;
 if(mat==22)return 0;
 float sum=0;
 for(int j:clusters[cell(p)])sum+=illuminated(p,n,j);
 return min(2.21f,sum*sq(l)*.77f);
}
vector<uint8_t> indirect(X*Y*Z*4);
struct Sample {V d;float w;};
vector<Sample> sphere;
void indirectLine(int j){
 int y=j%Y,z=j/Y;
 bool inner=y<112;
 float step=inner?.5f:1.f;
 float Y0=inner?(y+.5f)*step-8:y+.5f-112-2;
 const float t=.18f*step;
 for(int x=0;x<X;x++){
  V p{(x+.5f-X*.5f)*step,Y0,(z+.5f-Z*.5f)*step};
  float sky=0,open=0,heat=0,rain=0;
  // Fine grid covers the buildings, outer grid the forest and lake. Skip
  // outer samples buried under the centre of the fine volume.
  if(!inner&&fabsf(p.x)<31.f&&fabsf(p.z)<25.f)continue;
  float count=0;
  for(const auto& sample:sphere){
   V d=sample.d;
   float dist=66.f;
   int id=hit(p,d,.007f,dist);
   if(id<0)sky+=sample.w;
   else if(dist>.04f&&dist<15.f){
    heat+=radiance(id,p+d*dist,d)*sat(dist/t)*sq(1-dist/15.f);
   }
   open+=dist/(dist+1.95f);
   count+=1;
  }
  for(V d: {V{.23f,-1.f,.058f},V{.186f,-1.f,.083f},V{.25f,-1.f,.099f},V{.27f,-1.f,.046f}}){
   float dist=60.f;
   if(hit(p,d*(-1),.008f,dist)<0)rain+=.25f;
  }
  auto channel=[](float x)->uint8_t{return (uint8_t)(sat(x)*255.f+.5f);};
  int pos=(j*X+x)*4;
  indirect[pos]=channel(sky/count);
  indirect[pos+1]=channel(open/count);
  indirect[pos+2]=channel(sqrtf(heat/count*1.32f));
  indirect[pos+3]=channel(rain);
 }
}
int main(int argc,char** argv){
 int samples=argc>1?atoi(argv[1]):96;
 if(samples<4||samples>4096)return 1;
 ifstream in("scene.bin",ios::binary);uint32_t n,k;
 in.read((char*)&n,4);in.read((char*)&k,4);if(!in||k>4096||n>10000000)return 1;
 lamps.resize(k);in.read((char*)lamps.data(),sizeof(Light)*k);
 vector<Face> raw(n);
 in.read((char*)raw.data(),sizeof(Face)*n);if(!in)return 1;
 for(uint32_t i=0;i<n;i++){
  Face f=raw[i];
  // Thin spray and seed cutouts cast alpha-tested sunlight at runtime.
  // Treating their full rectangles as opaque would block the probe sky.
  if((f.colour>>24)==53||(f.colour>>24)==54)continue;
  V v=cross(f.b-f.a,f.c-f.a);
  if(dot(v,v)<1.e-17f)continue;
  Box box;box.add(f.a);box.add(f.b);box.add(f.c);
  work.push_back({(box.hi+box.lo)*.5f,i,box});
 }
 nodes.emplace_back();nodes.reserve(n);
 split(0,0,int(work.size()));
 tris.reserve(work.size());
 for(const auto& it:work){
  auto f=raw[it.id];f.b=f.b-f.a;f.c=f.c-f.a;
  tris.push_back(f);
 }
 raw.clear();raw.shrink_to_fit();work.clear();work.shrink_to_fit();
 fprintf(stderr,"Built %zu nodes, tracing %u omnidirectional shadows\n",nodes.size(),k);
 shadows.resize(k*sizeL*sizeL);
 workers(k,traceLight);
 {
  ofstream out("lamps.bin",ios::binary);
  for(int a:{8,0})for(uint16_t i:shadows)out.put(char(i>>a));
 }
 for(int z=0;z<lz;z++)for(int y=0;y<ly;y++)for(int x=0;x<lx;x++){
  V p{4.f*x-70,4.f*y-6,4.f*z-58};
  for(unsigned i=0;i<k;i++){
   auto d=lamps[i].p-p;
   if(dot(d,d)<sq(lamps[i].range+3.5f))clusters[cell(p)].push_back(i);
  }
 }
 for(int i=0;i<samples;i++){
  float h=(i+.5f)*2/samples-1,r=sqrtf(1-h*h),a=i*2.39996323f;
  sphere.push_back({{r*cosf(a),h,r*sinf(a)},2*max(0.f,h+.5f)});
 }
 // Normalize the sky response so a clear upper hemisphere produces 1.
 float total=0;
 for(auto s:sphere)if(s.d.y>=0)total+=s.w;
 for(auto& s:sphere)s.w*=samples/total;
 fprintf(stderr,"Baking %dx%dx%d probes with %d directions each\n",X,Y,Z,samples);
 workers(Z*Y,indirectLine);
 ofstream out("ambient.bin",ios::binary);
 out.write((char*)indirect.data(),indirect.size());
 return out?0:2;
}
