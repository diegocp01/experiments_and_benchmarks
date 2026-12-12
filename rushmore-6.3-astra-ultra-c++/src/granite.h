#pragma once
#include "land.h"
#include <bit>
#include <dispatch/dispatch.h>

// Generate the stone at startup. Every field is periodic, including fissures
// crossing a boundary. A texel carries albedo variation, iron and two slopes.
namespace granite {
constexpr int W=2048,N=W*W;
inline int index(int x,int y){return (x&(W-1))+(y&(W-1))*W;}
inline float octave(float x,float y,int period,int salt){
    x*=period;y*=period;
    int i=floorf(x),j=floorf(y);
    float u=smooth(0,1,x-i),v=smooth(0,1,y-j);
    auto h=[&](int a,int b){return 2*unif(((a&(period-1))+(b&(period-1))*W)^salt)-1;};
    return mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v);
}
struct Grain {int8_t gray,iron,dx,dy;};
struct Scratch {float gray,iron,height;};
struct Layer{
    std::vector<Grain> mips[6];
    void process(std::vector<Scratch>& f){
        mips[0].resize(N);
        for(int j=0;j<W;j++)for(int i=0;i<W;i++){
            int a=index(i,j);
            float dx=f[index(i+1,j)].height-f[index(i-1,j)].height;
            float dy=f[index(i,j+1)].height-f[index(i,j-1)].height;
            auto byte=[](float v){return int8_t(std::clamp(v*125.f,-127.f,127.f));};
            mips[0][a]={byte(f[a].gray),byte(f[a].iron),byte(dx),byte(dy)};
        }
        for(int k=1;k<6;k++){
            int w=W>>k;
            mips[k].resize(w*w);
            for(int i=0;i<w*w;i++){
                int a=i*2+(i/w)*(2*w);
                auto* prev=mips[k-1].data()+a;
                Grain g{};
                for(int c=0;c<4;c++){
                    int sum=0;
                    for(int offset:{0,1,w*2,w*2+1})sum+=reinterpret_cast<int8_t*>(prev+offset)[c];
                    reinterpret_cast<int8_t*>(&g)[c]=(sum+(sum<0?-2:2))/4;
                }
                mips[k][i]=g;
            }
        }
    }
    Grain fetch(float x,float y,float footprint)const{
        int level=std::clamp(int((std::bit_cast<uint32_t>(footprint)>>23))-127,0,5);
        int w=W>>level;
        int u=int(floorf(x*w))&(w-1),v=int(floorf(y*w))&(w-1);
        return mips[level][v*w+u];
    }
};
inline Layer relief,tool;
// Faults are a family of interrupted, branching cracks with spalled edges.
inline void fault(std::vector<Scratch>& rock,Rng& r,float x,float y,float a,float length,float width,int level){
    float bend=a;
    for(float t=0;t<length;t+=.83f){
        if(r()<.048f)bend=mix(bend,a,.43f)+r(-.38f,.38f);
        float dir=bend+r(-.55f,.55f);
        x+=cosf(dir)*.84f;y+=sinf(dir)*.84f;
        if(level>0&&r()<.0054f)fault(rock,r,x,y,bend+(r()<.5f?-1:1)*r(.39f,1.23f),length*r(.11,.47),width*.53f,level-1);
        float w=width*r(.62f,1.41f)*(.36f+.64f*smooth(0,.25f,t/length)*smooth(1,.77f,t/length));
        int b=(int)ceilf(w*2+.72f);
        for(int dy=-b;dy<=b;dy++)for(int dx=-b;dx<=b;dx++){
            int i=int(x)+dx,j=int(y)+dy;
            float rad=sqrtf(sq(i-x)+sq(j-y));
            float q=smooth(w+.63f,w*.16f,rad);
            if(q<.006f)continue;
            auto& s=rock[index(i,j)];
            s.gray=std::min(s.gray,-.95f*q);
            s.height=std::min(s.height,-.71f*q);
        }
    }
}
inline void init(){
    std::vector<Scratch> field(N),marks(N);
    std::pair ptr(field.data(),marks.data());
    dispatch_apply_f(W,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),&ptr,[](void* p,size_t row){
        auto& [f,m]=*static_cast<decltype(ptr)*>(p);
        for(int i=0;i<W;i++){
            int id=int(row)*W+i;
            float u=float(i)/W,v=float(row)/W;
            float warp=octave(u,v,8,2)*.026f+octave(u,v,32,74)*.005f+octave(u,v,128,203)*.0016f;
            float x=u+warp*.54f,y=v+warp;
            float broad=octave(x,y,8,93);
            float streak=octave(x*8,v,16,77)*.66f+octave(x*4,v,64,75)*.34f;
            float rough=0,norm=0,albedo=0;
            for(int j=4;j<=10;j++){
                float n=octave(x+y,y,1<<j,883+17*j);
                float amp=1.f/(j-2);
                rough+=fabsf(n)*amp;
                norm+=n*amp;
                albedo+=n*(.3f-.016f*j);
            }
            float vein=octave(x-y,2*y,16,982)+.42f*norm;
            float quartz=smooth(.083f,.007f,fabsf(vein));
            float mineral=unif(id+4297u)*2-1;
            float mica=smooth(.47f,.72f,octave(u,v,1024,83)+mineral*.4f);
            float tone=albedo+.21f*broad+.19f*streak+.19f*quartz-.41f*mica+.12f*mineral;
            float iron=.58f*octave(x,y,16,323)+.46f*norm+.23f*streak;
            f[id]={tone,iron,1.47f*norm+1.22f*rough+.08f*mineral+.13f*quartz-.22f*mica};
            float veinlet=octave(u,v,512,213)+.51f*mineral;
            float black=smooth(.50f,.89f,veinlet);
            float chip=octave(u,v,256,55);
            m[id]={.42f*mineral-.58f*black+.24f*chip+.06f,.4f*chip,.102f*mineral+.084f*chip-.14f*black};
        }
    });
    Rng r{19793};
    for(int i=0;i<135;i++){
        float dir=i%3?r(1.38f,2.13f):r(-.49f,.43f);
        float length=i<14?r(350,1480):r(35,369);
        fault(field,r,r(0,W),r(0,W),dir,length,i<14?r(.8f,2.23f):r(.34f,.84f),2);
    }
    // Short groups of slightly divergent pneumatic tool cuts, in a second
    // finer coordinate system so the marks resolve when the viewer approaches.
    for(int i=0;i<1360;i++){
        float a=r(-.67f,.69f)+(r()<.33f?1.32f:0),x=r(0,W),y=r(0,W);
        float cs=cosf(a),sn=sinf(a);
        int cnt=r(3,13);
        for(int j=0;j<cnt;j++){
            float d=j*r(6.34f,6.8f);
            float l=r(14,70),amp=r(.35f,.83f);
            float x0=x+cs*d+r(-2,2),y0=y+sn*d+r(-6,6);
            for(float t=0;t<l;t+=.8f){
                float w=1.82f+1.41f*t/l;
                float c=amp*smooth(0,.16f,t/l)*smooth(1,.51f,t/l)*r(.86f,1.12f);
                for(float k=-w;k<w;k+=.8f){
                    auto& s=marks[index(int(x0-sn*t+cs*k),int(y0+cs*t+sn*k))];
                    float q=c*(1-sq(k/w));
                    s.height=std::min(s.height,-q*.8f);
                    s.gray=std::min(s.gray,s.gray*.76f-.41f*q);
                }
            }
        }
    }
    relief.process(field);
    tool.process(marks);
}
inline void apply(V p,float footprint,int mat,V& n,V& color,bool fast){
    bool sculpt=mat==Carving;
    float raw=mat==Rock||mat==Rubble?1.f:(mat==Cut?.55f:.0f);
    if(mat==Earth){
        float talus=smooth(84,51,sqrtf(p.x*p.x+sq((p.z+9)*1.06f)));
        color=mix(V(.066f,.073f,.033f),V(.27f,.245f,.21f),talus);
        raw=1;
    }
    float scale=(.32f+.68f*raw);
    // Three differently oriented planes blend at the edges of the cliffs.
    V w=n*n;w=w*w;
    w=w/(w.x+w.y+w.z+1.e-6f);
    float shade=0,iron=0;
    V bump;
    auto sample=[&](float u,float v,V a,V b,float weight){
        if(weight<.021f)return;
        float x=(u+.118f*v)/29.9f,y=(v-.041f*u)/29.9f;
        float lod=footprint*W/29.9f;
        auto r=relief.fetch(x,y,lod*(fast?.89f:.5f));
        auto q=relief.fetch(x*3.76f+y*.31f,y*3.76f-x*.31f,lod*(fast?3.72f:1.79f));
        float dx=(r.dx+.74f*q.dx),dy=(r.dy+.74f*q.dy);
        float s=r.gray+.72f*q.gray, i=r.iron+.51f*q.iron;
        float coeff=.00231f+raw*.00286f;
        shade+=s*coeff*weight;
        iron+=i*.0011f*weight;
        bump+=(a*dx+b*dy)*(weight*scale*.0093f);
        if(footprint<.056f){
            float k=smooth(.056f,.011f,footprint);
            Grain tiny=tool.fetch(u*.211f,v*.211f,footprint*296);
            shade+=weight*k*tiny.gray*.0062f;
            if(!fast&&footprint<.01f){
                auto fine=relief.fetch(u*1.53f,v*1.53f,footprint*1758);
                float f=weight*smooth(.01f,.001f,footprint);
                shade+=f*fine.gray*.0044f;
                bump+=(a*fine.dx+b*fine.dy)*(f*.0042f);
            }
            bump+=(a*tiny.dx+b*tiny.dy)*(weight*k*(sculpt?.0075f:.009f));
        }
    };
    sample(p.x,p.y,V(1,0,0),V(0,1,0),w.z);
    sample(p.z+10,p.y,V(0,0,1),V(0,1,0),w.x);
    sample(p.x+2.4f,p.z,V(1,0,0),V(0,0,1),w.y);
    float stain=value(p*V(.35f,.082f,.31f))+.53f*value(p*V(1.7f,.14f,1.7f));
    float bands=value(V(p.x*.086f,p.y*.14f-p.x*.081f,p.z*.061f));
    shade+=(stain*.22f+.26f*bands)*(.56f+raw*.62f);
    float wet=smooth(.16f,.97f,stain)*(.21f+.27f*raw);
    float reflectance=std::clamp(1+shade-wet,.134f,1.73f);
    color=color*V(1+iron,.988f-iron*.25f,.99f-iron)*reflectance;
    n=norm(n-(bump-n*dot(n,bump)));
}
}
