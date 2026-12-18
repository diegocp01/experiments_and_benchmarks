// A bed of hot coals under a continuous plume. The gas kernel transports
// unburnt vapour (d) and temperature (t). Mixing with cold air consumes
// vapour, lights the outside of a jet and leaves a cooling wake behind it.
// The output is sampled from arbitrary camera positions in src/combustion.js.
constexpr int N=64,H=100,frames=72;
#include "gas.h"
constexpr int overlap=19,settle=48,substeps=4;
constexpr float period=2.5f,tau=6.28318530718f,dt=period/(frames*substeps);
struct Jet{float x,z,k,w,phase;int rate;};
vector<Jet> jets;
vector<float> heatSource(volume),seedX(volume),seedZ(volume);
void embers(){
 for(int i=0;i<21;i++){
  const float a=i*2.39996f,r=12.53f*sqrtf(float(i)/20.f);
  jets.push_back({cosf(a)*r,sinf(a)*r,.81f+.37f*hash1(i+157),
      .043f+.096f*hash1(i+151),tau*hash1(i+545),2+int(7*hash1(i+333))});
 }
 inside([&](int x,int y,int z,int i){
  if(y>19)return;
  V p{float(x)-N*.5f,float(y),float(z)-N*.5f};
  float bed=expf(-.0047f*(p.x*p.x+p.z*p.z));
  heatSource[i]=bed*(.69f+noise(p*.148f)+.49f*noise(p*.477f));
  seedX[i]=noise(p*.265f+V{32.f,1.f,0});
  seedZ[i]=noise(p*.28f+V{0,15.f,1.f});
 });
}
struct Burner{float x,z,w,amount,lift,u,v;};
void evolve(float age){
 transport(dt);
 // Several distinct jets leave the coal bed. Unequal pulsation and
 // lateral motion keep the flame front from settling into a single cone.
 const float clock=age*tau/period;
 const float wind=sin(clock*2+1.673f)+.713f*sin(clock*5+.77f);
 vector<Burner> sources;
 for(auto &p:jets){
  const float beat=p.phase+p.rate*clock;
  const float s=sin(beat+.726f*cos(p.phase*2+clock));
  const float c=cos(beat);
  const float fire=smooth(-.93f,.96f,s);
  const float fade=.09f+.91f*fire;
  sources.push_back({p.x+1.61f*c,p.z-1.12f*s,p.w,p.k*fade,31.f+47.f*fire,
   15.f*cos(beat*2+1.49f)+11.f*s,22.f*sin(beat-p.phase*2.17f)});
 }
 const float friction=expf(-dt*.491f);
 inside([&](int x,int y,int z,int i){
  V dv{speed[i+1]-speed[i-1],speed[i+Y]-speed[i-Y],speed[i+Z]-speed[i-Z]};
  float d=scratch[i],t=divergence[i];
  const float u=x+.5f-N*.5f,v=z+.5f-N*.5f;
  const float r2=u*u+v*v;
  const float oxygen=1-smooth(.054f,.721f,d);
  // Heat release on the mixing surface and convective cooling. All
  // source terms are expressed per second so small time steps converge.
  float burn=min(d,dt*(.465f+oxygen*1.19f)*smooth(.013f,.161f,t)*smooth(.001f,.167f,d));
  d=max(0.f,d-burn-d*.236f*dt);
  t=sat(t+burn*1.357f-dt*(.274f+1.835f*t));
  V force=dv.unit().cross(curl[i])*8.83f;
  force.y+=386.f*t+59.f*d;
  force.x+=34.f*wind*t;
  V velocity=(b[i].u+force*dt)*friction;
  if(y<15&&r2<469.f){
   const float height=smooth(1.f,4.f,y)*(1-smooth(5.1f,13.8f,y));
   const float edge=1-smooth(181.f,371.f,r2);
   float flux=0,boost=0,driftX=0,driftZ=0;
   for(auto &j:sources){
    const float dx=u-j.x,dz=v-j.z,dist=(dx*dx+dz*dz)*j.w;
    if(dist>5.9f)continue;
    const float k=expf(-dist)*j.amount;
    flux+=k;boost+=k*j.lift;driftX+=k*j.u;driftZ+=k*j.v;
   }
   const float source=height*edge;
   const float fresh=sat(.032f+.382f*heatSource[i]+flux*.987f+.319f*seedX[i]);
   float mass=source*fresh;
   d=mix(d,max(d,mass),.621f);
   t=mix(t,max(t,source*(.061f+.858f*fresh+.212f*seedZ[i])),.816f);
   const float factor=1.f/(.32f+flux);
   V draw{driftX*factor+23.f*seedX[i]-.447f*u,12.f+boost*factor+17.f*seedZ[i],
    driftZ*factor+23.f*seedZ[i]-.447f*v};
   velocity=velocity+(draw-velocity)*(source*.387f);
  }
  const float sides=sat(min({x+0.f,z+0.f,N-1.f-x,N-1.f-z})*.25f);
  const float edge=sides*sat(y*.5f)*sat((H-1.f-y)*.211f);
  velocity=velocity*min(1.f,193.f/(velocity.norm()+.00001f));
  a[i]={velocity*edge,d*edge,t*edge};
 });
 project();
}
void store(vector<uint8_t>& output,int frame){
 const int page=(frame%frames)*2*volume;
 double fuel=0,heat=0,height=0;
 inside([&](int x,int y,int z,int i){
  const float edge=smooth(1,6,min({x,z,N-1-x,N-1-z}))*smooth(1,4,y)*smooth(H-2,H-14,y);
  const float d=sat((a[i].d-.041f)*1.043f*edge),t=sat((a[i].t-.212f)*1.269f*edge);
  if(!isfinite(d+t))abort();
  // The seam travels upwards with the flow. Only a thin moving band
  // blends between the first and second traversal of the burner cycle.
  const float k=frame<frames?1.f:1.f-smooth(.002f,.558f,
    float(frame-frames)/float(overlap-1)-.432f*float(y)/H);
  const int o=page+2*i;
  output[o]=uint8_t(mix(output[o],255*d,k)+.5f);
  output[o+1]=uint8_t(mix(output[o+1],255*t,k)+.5f);
 });
 for(int i=0;i<volume;i++){
  fuel+=a[i].d;heat+=a[i].t;
  height+=a[i].t*((i/Y)%H);
 }
 fprintf(stderr,"frame %d fuel %.3f heat %.3f centre %.1f\n",frame,fuel,heat,height/max(.0001,heat));
}
int main(int argc,char** argv){
 if(argc!=2)return 2;
 embers();
 vector<uint8_t> output(frames*2*volume);
 for(int frame=-settle;frame<frames+overlap;frame++){
  for(int k=0;k<substeps;k++)evolve((frame*substeps+k)*dt);
  if(frame>=0)store(output,frame);
 }
 ofstream f(argv[1],ios::binary);
 f.write(reinterpret_cast<char*>(output.data()),output.size());
 return !f;
}
