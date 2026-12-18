// A near-field FLIP solve for the stone that hits the moat. Metres, seconds.
// Stagger velocity components on faces to avoid checkerboard pressure.
// The floor is the measured channel bed. Air above a cell marked liquid
// has zero pressure. Detached particles continue on free trajectories.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <vector>
using namespace std;
constexpr int width=112,depth=28,rows=54,frames=101,rate=40;
constexpr int N=width+4,H=rows+4,Y=N,Z=N*H,total=N*Z;
constexpr float dx=.93f/depth,half=width*dx*.5f,floorY=-.93f,radius=.204f;
constexpr int step[]={1,Y,Z};
struct V{
 float x,y,z;
 V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
 V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
 V operator*(float a)const{return {x*a,y*a,z*a};}
 float dot(V v)const{return x*v.x+y*v.y+z*v.z;}
 float mag()const{return sqrtf(dot(*this));}
};
constexpr V origin={-half,floorY,-half},centre={width*.5f+2,depth+2,width*.5f+2};
constexpr V offset[]={{0,.5,.5},{.5,0,.5},{.5,.5,0}};
struct Marker{V p,v;};
struct Cell{int i;float correction,relax;};
struct Face{float speed,mass;};
vector<Marker> markers;
vector<Face> face[3];
vector<float> previous[3];
vector<uint8_t> filled(total),wall(total);
vector<Cell> solve[2];
vector<float> density(total);
uint32_t sequence=431579;
float randomUnit(){sequence=sequence*1664525u+1013904223u;return float(sequence>>8)*(1.f/16777216);}
float smooth(float a,float b,float u){float v=clamp((u-a)/(b-a),0.f,1.f);return v*v*(3-2*v);}
int indexAt(V p){return int(p.x)+int(p.y)*Y+int(p.z)*Z;}
struct Shape{
 int i;
 float w[8];
 Shape(V p){
  int x=int(p.x),y=int(p.y),z=int(p.z);
  i=x+y*Y+z*Z;
  float a=p.x-x,b=p.y-y,c=p.z-z;
  w[0]=(1-a)*(1-b)*(1-c);w[1]=a*(1-b)*(1-c);w[2]=(1-a)*b*(1-c);w[3]=a*b*(1-c);
  w[4]=(1-a)*(1-b)*c;w[5]=a*(1-b)*c;w[6]=(1-a)*b*c;w[7]=a*b*c;
 }
};
constexpr int cube[]={0,1,Y,Y+1,Z,Z+1,Z+Y,Z+Y+1};
void prepare(){
 for(int j=0;j<3;j++){face[j].resize(total);previous[j].resize(total);}
 for(int z=0;z<width;z++)for(int y=0;y<depth;y++)for(int x=0;x<width;x++){
  for(int q=0;q<4;q++){
   const int i=q&1,k=q/2,j=(i+k+x+y+z)&1;
   auto d=[](int r){return .25f+.5f*r+.274f*(randomUnit()-.5f);};
   V p=origin+V{x+d(i),y+d(j),z+d(k)}*dx;
   markers.push_back({p,{}});
  }
 }
}
bool inside(V p){return abs(p.x)<half&&abs(p.z)<half&&p.y<floorY+rows*dx&&p.y>floorY;}
inline void add(V p,float u,Face* f){
 Shape s(p);
 for(int a=0;a<8;a++){
  auto& q=f[s.i+cube[a]];
  q.mass+=s.w[a];q.speed+=s.w[a]*u;
 }
}
float sample(V p,int d,float speed){
 Shape s(p);float sum=0,before=0,div=0;
 const auto* grid=face[d].data();
 for(int a=0;a<8;a++){
  int i=s.i+cube[a];float w=s.w[a];
  if(grid[i].mass<=0)continue;
  sum+=w*grid[i].speed;before+=w*previous[d][i];
  div+=w;
 }
 if(div<.01f)return speed;
 // Mix in a little PIC to dissipate noise below the cell scale.
 return (speed*(div*.968f)+sum-.968f*before)/div;
}
struct Rock{V p,v;};
Rock stone(float t){
 // Integrate a quadratic drag law after initial water contact. The speed
 // comes from the last shot, just before the projectile centre crosses 0.
 const V velocity={6.2f,-21.14f,0};
 const float drag=12.9f;
 float dt=t<0?t:log1pf(drag*t)/drag;
 V p=velocity*dt;
 if(p.y<floorY+radius)return {{p.x+(dt-.03435f)*.87f,floorY+radius,0},{.21f,0,0}};
 return {p,velocity*(1.f/(1.f+drag*max(t,0.f)))};
}
void advance(float t,float dt){
 for(int d=0;d<3;d++)fill(face[d].begin(),face[d].end(),Face{});
 fill(filled.begin(),filled.end(),0);
 fill(density.begin(),density.end(),0);
 for(auto& f:markers){
  f.v.y-=dt*9.81f;
  if(!inside(f.p))continue;
  auto p=f.p*(1.f/dx)+centre;
  filled[indexAt(p)]=1;
  add(p-offset[0],f.v.x,face[0].data());
  add(p-offset[1],f.v.y,face[1].data());
  add(p-offset[2],f.v.z,face[2].data());
  Shape s(p-V{.5,.5,.5});
  for(int a=0;a<8;a++)density[s.i+cube[a]]+=s.w[a];
 }
 for(int d=0;d<3;d++)for(int i=0;i<total;i++){
  auto& f=face[d][i];if(f.mass>0)f.speed/=f.mass;
  previous[d][i]=f.speed;
 }
 Rock rock=stone(t+dt*.5f);
 for(int z=1;z<=width+2;z++)for(int y=1;y<=rows+2;y++)for(int x=1;x<=width+2;x++){
  int i=x+y*Y+z*Z;
  V q=(V{x+.5f,y+.5f,z+.5f}-centre)*dx-rock.p;
  bool side=x<2||x>=width+2||z<2||z>=width+2||y<2;
  wall[i]=side?1:q.dot(q)<radius*radius?2:0;
 }
 for(auto& a:solve)a.clear();
 for(int z=2;z<width+2;z++)for(int y=2;y<rows+2;y++)for(int x=2;x<width+2;x++){
  int i=x+y*Y+z*Z;
  if(!filled[i]||wall[i])continue;
  int neighbours=6,water=0;
  const float vel[]={rock.v.x,rock.v.y,rock.v.z};
  for(int d=0;d<3;d++)for(int sign:{-1,1}){
   int j=i+sign*step[d];
   int k=sign<0?i:i+step[d];
   if(!wall[j]){water+=filled[j];continue;}
   auto& q=face[d][k];q.speed=wall[j]==2?vel[d]:0;q.mass=-1;neighbours--;
  }
  if(!neighbours||water<2)continue;
  const float excess=max(0.f,density[i]*.25f-1.036f);
  solve[(x+y+z)&1].push_back({i,min(.71f,.081f*dx/dt*excess),1.797f/neighbours});
 }
 // In-place red/black SOR on the divergence. Solid faces move with
 // the submerged projectile, including during cavity formation.
 auto* u=face[0].data();auto* v=face[1].data();auto* w=face[2].data();
 int count=t<.15?32:18;
 for(int pass=0;pass<count;pass++)for(auto& group:solve)for(auto c:group){
  int i=c.i;
  float impulse=c.relax*(u[i].speed-u[i+1].speed+v[i].speed-v[i+Y].speed+
                         w[i].speed-w[i+Z].speed+c.correction);
  if(u[i].mass>0)u[i].speed-=impulse;
  if(u[i+1].mass>0)u[i+1].speed+=impulse;
  if(v[i].mass>0)v[i].speed-=impulse;
  if(v[i+Y].mass>0)v[i+Y].speed+=impulse;
  if(w[i].mass>0)w[i].speed-=impulse;
  if(w[i+Z].mass>0)w[i+Z].speed+=impulse;
 }
 Rock next=stone(t+dt);
 for(auto& f:markers){
  if(inside(f.p)){
   V p=f.p*(1.f/dx)+centre;
   f.v={sample(p-offset[0],0,f.v.x),sample(p-offset[1],1,f.v.y),sample(p-offset[2],2,f.v.z)};
   float boundary=max(abs(f.p.x),abs(f.p.z));
   float damp=smooth(half-.54f,half,boundary)*(1-smooth(.0f,.139f,f.p.y));
   f.v=f.v*(1.f-clamp(dt*22*damp,0.f,1.f));
  }
  // A torn sheet entrains air. Drag rises as each departing bead
  // loses neighbouring liquid. Larger parcels keep their momentum.
  if(f.p.y>.088f){
   float packing=inside(f.p)?density[indexAt(f.p*(1.f/dx)+centre)]*.25f:0;
   float breakup=smooth(.088f,.41f,f.p.y)*(1.f-smooth(.033f,.62f,packing));
   V slip=f.v-V{.29f,0,-.06f};
   f.v=f.v-slip*min(.56f,dt*breakup*slip.mag()*.154f);
  }
  f.p=f.p+f.v*dt;
  V q=f.p-next.p;
  float len2=q.dot(q);
  if(len2<radius*radius){
   const V n=q*(1.f/sqrtf(len2+1.e-10f));
   f.p=next.p+n*radius;
   f.v=f.v-n*min(0.f,n.dot(f.v-next.v));
  }
  if(f.p.y<floorY+.001f){f.p.y=floorY+.001f;f.v.y=max(f.v.y,0.f);}
  if(f.p.y<.011f){
   auto clampSide=[](float& x,float& v){
    if(abs(x)>half-.002f){x=copysignf(half-.002f,x);v*=.1f;}
   };
   clampSide(f.p.x,f.v.x);clampSide(f.p.z,f.v.z);
  }
  float speed=f.v.dot(f.v);
  if(speed>26.f*26.f)f.v=f.v*(26.f/sqrtf(speed));
 }
}
struct Track{int id;V p,v;};
void store(ofstream& file,int j,float t){
 vector<Track> data;
 int count=0;
 float height=0;
 for(int id=0;id<int(markers.size());id++){
  auto& f=markers[id];auto p=f.p;
  if(!isfinite(p.y)||!isfinite(p.x)||!isfinite(p.z)){fprintf(stderr,"invalid particle\n");exit(1);}
  if(p.y<-.103f)continue;
  if(p.y>.036f)count++;
  height=max(height,p.y);
  data.push_back({id,p,f.v});
 }
 fprintf(stderr,"%3d  %.3fs   wet %zu, airborne %6d, height %.3f m\n",j,t,data.size(),count,height);
 int n=int(data.size());
 file.write((char*)&n,sizeof(n));file.write((char*)data.data(),n*sizeof(Track));
}
int main(int argc,char** argv){
 if(argc!=2)return 1;
 ofstream file(argv[1],ios::binary);if(!file)return 2;
 prepare();
 fprintf(stderr,"%zu markers in %d x %d x %d, %.2f cm\n",markers.size(),width,rows,width,100*dx);
 // Centre at y=.025 at the score marker. The underside first makes
 // contact about 8.5 ms earlier. Allow the onset to be sampled at 24 Hz.
 float t=-.010f;
 for(int j=0;j<frames;j++){
  float end=float(j)/rate-.0012f;
  while(t<end-1.e-7f){
   float dt=min(end-t,t<.054f?.001f:t<.18f?.003125f:.00625f);
   advance(t,dt);t+=dt;
  }
  store(file,j,t);
 }
 return !file;
}
