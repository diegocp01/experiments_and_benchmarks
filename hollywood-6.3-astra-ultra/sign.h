#pragma once
#include "common.h"
namespace mountlee {
using Shape=std::vector<std::vector<V>>;
Shape outline(char letter){
 if(letter=='H')return {{{0,0},{.219,0},{.219,.413},{.78,.413},{.78,0},{1,0},{1,1},{.78,1},{.78,.59},{.219,.59},{.219,1},{0,1}}};
 if(letter=='L')return {{{0,0},{1,0},{1,.18},{.25,.18},{.25,1},{0,1}}};
 if(letter=='Y')return {{{.393,0},{.607,0},{.607,.417},{1,1},{.763,1},{.5,.601},{.238,1},{0,1},{.393,.417}}};
 if(letter=='W')return {{{.175,0},{.377,0},{.505,.565},{.626,0},{.822,0},{1,1},{.817,1},{.71,.34},{.596,1},{.414,1},{.294,.34},{.188,1},{0,1}}};
 if(letter=='D')return {{{0,0},{.718,0},{.9,.092},{1,.28},{1,.715},{.916,.887},{.748,1},{0,1}},
 {{.226,.18},{.635,.18},{.73,.23},{.782,.33},{.782,.671},{.721,.773},{.633,.82},{.226,.82}}};
 return {{{.21,0},{.79,0},{.93,.093},{1,.218},{1,.793},{.917,.917},{.784,1},{.205,1},{.078,.914},{0,.79},{0,.21},{.075,.083}},
 {{.296,.17},{.704,.17},{.786,.25},{.786,.758},{.697,.83},{.295,.83},{.214,.753},{.214,.254}}};
}
void build(Mesh&m){
 RNG r(8719);
 float widths[]={12.9,13.2,10.5,10.4,13.4,16.5,13.35,13.25,13.0};
 float c=-68.2f;
 for(int l=0;l<9;l++){
  auto shape=outline("HOLLYWOOD"[l]);
  float w=widths[l],x=c+w*.5f,z=signZ(x);
  float h=13.72f,y=signH(x)+1.44f,ang=atanf((signZ(x+6)-signZ(x-6))/16)*.45f;
  float tilt=r.f(-.024,.023);
  V X(cosf(ang),tilt,sinf(ang)),Z(-sinf(ang),0,cosf(ang)),Y(-tilt,1,-.023f);
  auto p=[&](float u,float v,float d=0.f){return V(x,y,z)+X*((u-.5f)*w)+Y*(v*h)+Z*d;};
  auto cuts=[&](float u){
   std::vector<float> a;
   for(auto& loop:shape)for(int i=0;i<loop.size();i++){
    V v=loop[i],b=loop[(i+1)%loop.size()];
    if((u<v.x)!=(u<b.x))a.push_back(mix(v.y,b.y,(u-v.x)/(b.x-v.x)));
   }
   std::sort(a.begin(),a.end());return a;
  };
  auto panel=[&](float a,float b,int color){
   auto f=cuts(a+.000006f),g=cuts(b-.000006f);
   for(int i=1;i<f.size()&&i<g.size();i+=2){
    float u=f[i-1],v=f[i],j=g[i-1],k=g[i];
    m.quad(p(a,u),p(b,j),p(b,k),p(a,v),color,15);
    m.quad(p(a,u,-.075),p(b,j,-.075),p(b,k,-.075),p(a,v,-.075),0x6c6f70,5);
   }
  };
  int count=int(w/.86f+.5f);
  std::vector<float> breaks;for(int i=0;i<=count;i++)breaks.push_back(float(i)/count);
  for(auto& loop:shape)for(V v:loop)breaks.push_back(v.x);
  std::sort(breaks.begin(),breaks.end());
  for(int i=1;i<breaks.size();i++)if(breaks[i]-breaks[i-1]>.00002f)panel(breaks[i-1],breaks[i],tint(0xf3f2eb,r.f(.9,1.02)));
  for(auto& loop:shape)for(int i=0;i<loop.size();i++){
   V a=loop[i],b=loop[(i+1)%loop.size()];
   m.quad(p(a.x,a.y,.006),p(b.x,b.y,.006),p(b.x,b.y,-.085),p(a.x,a.y,-.085),0xb8b7ad,5);
  }
  for(int i=1;i<count;i++){
   float u=float(i)/count;auto e=cuts(u);
   for(int j=1;j<e.size();j+=2){
    m.beam(p(u,e[j-1]),p(u,e[j]),.024,0xbabbb7,5,5);
    for(float v=e[j-1]+.04;v<e[j];v+=.129f)m.box(p(u,v,.017),{.037,.036,.018},0xa09b8b,5);
   }
  }
  for(int i=0;i<5;i++){
   float u=.064f+i*.218f;auto e=cuts(u);
   if(!e.size())continue;
   V top=p(u,e.back()-.024,-.19),b=p(u,0,-.19),back=b-Z*r.f(2.9,4.4);
   b.y=ground(b.x,b.z)-.43f;back.y=ground(back.x,back.z)-.42f;
   for(V q:{b,back})m.box(q,{.74f,1.29f,.73f},0x908978,12);
   m.beam(b,top,.108f,0x505457,5);
   m.beam(back,mix(b,top,.911),.086,0x626363,5);
   for(float k:{.16f,.44f,.68f})m.beam(mix(b,top,k+.14f),mix(back,top,k),.039,0x636562,5);
   if(i<4){
    V q=p(u+.218f,0,-.19);auto e2=cuts(u+.218f);
    for(float v:{.08f,.465f,.897f})if(v<e.back()&&e2.size()&&v<e2.back())m.beam(p(u,v,-.2),p(u+.218f,v,-.2),.064,0x777772,5);
    if(e2.size())m.beam(p(u,.065,-.24),p(u+.218f,e2.back()-.07,-.24),.031,0x595550,5);
   }
  }
  c+=w+2.46f;
 }
 // Mount Lee antenna field on the ridge and a chain-link perimeter
 for(int i=0;i<8;i++){
  float x=67+i*7.6f,z=-72-r.f(0,19),y=ground(x,z),h=i==0?61:r.f(13,39),w=.012*h;
  auto corner=[&](int k,float v){return V(x+w*cosf(k*PI*2/3)*(1-.62f*v),y+v*h,z+w*sinf(k*PI*2/3)*(1-.62f*v));};
  for(int k=0;k<3;k++){
   m.beam(corner(k,-.05),corner(k,1),.083,0x837c70,5,5);
   for(int j=0;j<22;j++){
    float v=j/22.f;m.beam(corner(k,v),corner(k+1,v+1/22.f),.029,0x786056,5,4);
    m.beam(corner(k,v),corner(k+1,v),.033,0x99877c,5,4);
   }
  }
  m.beam({x,y+h,z},{x,y+h+6,z},.093,0xaa4e3d,5,6);m.light({x,y+h+6,z},0xff2111,.14);
  for(int j=0;j<6;j++)m.box(corner(j,r.f(.54,.98)),{.41f,r.f(.7,2.7),.39f},0xddd9d1);
 }
 for(int i=0;i<5;i++){float x=67+9*i,z=-60; m.box({x,ground(x,z),z},{8,7,7},0x999892,12);}
 for(int i=-48;i<=48;i++){
  auto post=[](int i){float x=i*2.12f,z=signZ(x)+11+1.55f*sinf(.07f*x);return V(x,ground(x,z)-.22f,z);};
  V a=post(i),b=post(i+1);m.beam(a,a+V(0,2.52,0),.04f,0x67696a,5,5);
  for(float y:{.48f,2.32f,2.51f})m.beam(a+V(0,y,0),b+V(0,y,0),.013f,0x696765,5,3);
 }
}
}
