// Offline volume cache for the first seconds after an impact. The lattice
// co-expands with the pressure front. Solve the residual incompressible
// motion here, then apply world expansion, wind and surface orientation
// when tracing the volume. No playback state is stored between frames.
constexpr int N=96,H=N,frames=48;
constexpr float lifetime=3.28f;
#include "gas.h"

void deposit(){
 vector<Vortex> spins;
 for(int j=0;j<86;j++){
  float k=hash1(j*6751+821);
  auto direction=[](int i){
   float a=6.2831853f*hash1(42*i+5317),v=2*hash1(i+7256)-1;
   float r=sqrtf(max(0.f,1-v*v));return V{r*sinf(a),v,r*cosf(a)};
  };
  V centre=direction(j)*(.166f+.511f*hash1(j*7121));
  V axis=direction(j+631);
  float radius=.061f+.154f*k*k;
  spins.push_back({centre,axis*(10.7f/radius),1/(radius*radius)});
 }
 inside([&](int x,int y,int z,int i){
  V p=V{x+.5f-N*.5f,y+.5f-N*.5f,z+.5f-N*.5f}*(2.f/N);
  float radius=p.norm();
  if(radius>1.15f)return;
  V radial=p.unit();
  float spoke=noise(radial*2.736f+V{.3f,.6f,.7f});
  float grit=noise(p*14.53f);
  float tone=noise(p*5.45f)+.48f*grit+.151f*noise(p*29.2f);
  float edge=.517f-radius+.683f*spoke+.243f*tone;
  float cover=smooth(-.071f,.052f,edge)*(1-smooth(.771f,.911f,radius));
  float core=1-smooth(.196f,.591f,radius);
  float heat=sat(.91f*core+.37f+.49f*noise(p*7.961f)+.44f*tone+.38f*spoke+.07f*grit);
  float dust=sat(.739f-.568f*core+.248f*noise(p*7.871f)-.43f*heat+.135f*grit);
  V u=radial*(max(-2.1f,(11.94f*spoke+3.72f*tone+3.34f))*smooth(0,.27f,radius));
  for(auto& s:spins){
   auto v=p-s.centre;
   float d=v.dot(v)*s.falloff;
   if(d<7.f)u=u+s.spin.cross(v)*expf(-d);
  }
  u.y+=4.59f*heat*cover-1.38f+4.86f*p.y;
  u=u*(1-smooth(.691f,.947f,radius));
  a[i]={u,sat(cover*(dust+.492f*heat)),heat*cover};
 });
}

void evolve(float dt){
 transport(dt);
 const float friction=expf(-dt*.286f),cool=expf(-dt*.308f);
 inside([&](int x,int y,int z,int i){
  V dv{speed[i+1]-speed[i-1],speed[i+Y]-speed[i-Y],speed[i+Z]-speed[i-Z]};
  V force=dv.unit().cross(curl[i])*2.82f;
  const float d=scratch[i],heat=divergence[i];
  force.y+=13.1f*heat-4.4f*d;
  float edge=sat(float(min({x,y,z,N-1-x,N-1-y,N-1-z}))*.276f);
  V u=(b[i].u+force*dt)*friction;
  u=u*min(1.f,19.f/(u.norm()+.00001f));
  a[i]={u*edge,d*edge,heat*cool*edge};
 });
 project();
}
void output(ofstream& f,int frame,float age){
 vector<uint8_t> bytes(volume*2);
 double mass=0,heat=0,up=0;int count=0;
 for(int i=0;i<volume;i++){
  int x=i%N,y=(i/Y)%N,z=i/Z;
  float k=smooth(0,6,float(min({x,y,z,N-1-x,N-1-y,N-1-z})));
  float d=sat(a[i].d*k),q=sat(a[i].t*k);
  if(!isfinite(d+q))abort();
  mass+=d;heat+=q;up+=d*y;
  bytes[2*i]=uint8_t(d*255+.5f);bytes[2*i+1]=uint8_t(q*255+.5f);
  if(d>.01f)count++;
 }
 fprintf(stderr,"%02d  %.4fs   mass %7.1f  heat %7.1f  y %.2f   active %.1f%%\n",frame,age,mass,heat,up/mass,100.f*count/volume);
 f.write((char*)bytes.data(),bytes.size());
}
int main(int argc,char** argv){
 if(argc!=2)return 2;
 deposit();project();
 ofstream f(argv[1],ios::binary);
 float age=0;
 for(int i=0;i<frames;i++){
  const float target=lifetime*powf(float(i)/(frames-1),1.6f);
  const int steps=int(ceilf((target-age)*42.f));
  const float dt=(target-age)/max(1,steps);
  for(int k=0;k<steps;k++)evolve(dt);
  output(f,i,target);age=target;
 }
 return !f;
}
