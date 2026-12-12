#pragma once
#include "core.h"
#include <thread>
#include <atomic>

// A hemisphere of high cloud and, beyond the modeled forest, distant
// ranges. Only the atmosphere is at infinity. Each range is projected
// onto a separate cylinder in world space so that orbits have parallax.
namespace air {

inline V light;
constexpr float tau = 6.28318530718f;
inline unsigned hash(unsigned v) {
    v ^= v >> 16; v *= 0x7feb352dU;
    v ^= v >> 15; v *= 0x846ca68bU;
    return v ^ (v >> 16);
}
inline float unit(unsigned i) {return float(hash(i)>>8)*5.96046447754e-8f;}
inline float curve(float x) { return x*x*(3.f-2.f*x); }
inline float smooth(float lo, float hi, float x) { return curve(clamp01((x-lo)/(hi-lo))); }
inline float noise(float x, float y) {
    float fx=floorf(x), fy=floorf(y);
    float u=curve(x-fx),v=curve(y-fy);
    constexpr unsigned sx=0x9397539bU,sy=0xe19b01aaU;
    unsigned w=unsigned(int(fx))*sx+unsigned(int(fy))*sy;
    return mix(mix(unit(w),unit(w+sx),u),mix(unit(w+sy),unit(w+sx+sy),u),v);
}
inline float fBm(float x,float y,int n) {
    float sum=0, a=.5f;
    while(n--) {
        sum+=a*noise(x,y);
        float p=1.84f*x-.97f*y;
        y=.97f*x+1.84f*y;
        x=p; a*=.5f;
    }
    return sum;
}

constexpr int skyW=4096, skyH=1024;
inline std::vector<V> dome;

inline V daylight(V d) {
    float h=d.y;
    float cosSun=dot(light,d);
    float phase=clamp01(.5f+.5f*cosSun);
    float forward=phase*phase*phase*phase*phase;
    V clear=V(.078f,.203f,.417f) * (.89f+.29f*cosSun*cosSun);
    clear=mix(clear,V(.329f,.502f,.709f),expf(-h*3.94f));
    clear=mix(clear,V(.853f,.777f,.656f),expf(-h*12.2f));
    clear+=V(1.f,.682f,.337f)*(.28f*forward+.024f/(1.018f-cosSun));

    // Two wind-sheared decks, sampled on a gently curving upper surface.
    float x=(d.x*.83f+d.z*.5578f)/(h+.059f), y=(d.z*.83f-d.x*.5578f)/(h+.059f);
    float wx=fBm(x*1.76f,y*1.46f,4), wy=fBm(x*.85f+13,y*1.71f+6,4);
    float f=fBm(x*1.9f+wx, y*7.8f+wy*3.8f,6);
    float streaks=fBm(x*5.3f+wy,y*39.6f+wy*7.f+5.f*wx,5);
    float cirrus=smooth(.47f,.804f,.61f*f+.39f*streaks)*smooth(.28f,.70f,wx*.35f+wy*.65f);
    float u=x*.99f+.30f*y+3.54f, v=y*1.56f-x*.54f+.52f;
    float cover=fBm(u*.71f,v*.69f,4);
    float clumps=fBm(u*7.9f+wx,v*8.75f+wy,7);
    float detail=fBm(u*28.f+7*wy,v*31.f+8*wx,4);
    float optical=cover*.67f+clumps*.24f+.09f*detail;
    float opacity=smooth(.562f,.687f,optical);
    float edge=smooth(.54f,.64f,optical)-smooth(.62f,.74f,optical);
    V thin=V(1.22f,1.14f,1.02f)*(1+.78f*forward);
    // Attenuate the underside with the amount of cloud between it and the light.
    float occlusion=0;
    if(opacity>0.f) {
        float sx=light.x*.83f+light.z*.5578f,sy=light.z*.83f-light.x*.5578f;
        float a=u+.158f*(sx*.99f+.30f*sy),b=v+.158f*(sy*1.56f-sx*.54f);
        float column=fBm(a*.71f,b*.69f,4)*.67f+fBm(a*7.9f+wx,b*8.75f+wy,4)*.33f;
        occlusion=smooth(.523f,.686f,optical*.35f+column*.65f);
    }
    V cumulus=mix(V(1.55f,1.25f,.93f),V(.387f,.419f,.503f),occlusion);
    cumulus+=V(1,.792f,.533f)*(.16f*edge + .73f*forward);
    float reach=smooth(.018f,.174f,h);
    V sky=mix(clear,thin,.41f*cirrus*reach);
    return mix(sky,cumulus,opacity*reach*(1-.81f*smooth(.06f,.64f,h)));
}
inline void fillSky(int lo,int hi) {
    for(int j=lo;j<hi;++j) {
        float el=tau*.25f*j/(skyH-1),dx=cosf(el),y=sinf(el);
        for(int i=0;i<skyW;++i) {
            float a=i*(tau/skyW);
            dome[j*skyW+i]=daylight({sinf(a)*dx,y,cosf(a)*dx});
        }
    }
}
inline V upper(V d) {
    float u=atan2f(d.x,d.z)*(skyW/tau)+skyW;
    float v=asinf(clamp01(d.y))*((skyH-1)/(.25f*tau));
    int i=int(u), j=std::min(int(v),skyH-2);
    float a=u-i, b=v-j;
    i%=skyW;
    int k=i+1==skyW?0:i+1;
    const V *p=dome.data()+j*skyW;
    V color=mix(mix(p[i],p[k],a),mix(p[i+skyW],p[k+skyW],a),b);
    float delta=std::max(0.f,1-dot(light,d));
    if(delta<.025f) {
        float glare=4.5e-4f/(delta+.000047f);
        float solar=1.f-smooth(.000009f,.000013f,delta);
        color+=V(1,.857f,.621f)*(67.f*solar+glare);
    }
    return color;
}

// Directional aerial perspective with a longer clear-air interval near the viewer.
inline V haze(V dir,float distance,V radiance) {
    float f=clamp01(.5f+.5f*dot(light,dir));
    float p=f*f*f; p*=p;
    V scatter=V(.334f,.480f,.671f)+V(.647f,.313f,.086f)*p;
    float k=.000127f + .000191f*distance/(distance+780.f);
    return mix(scatter,radiance,expf(-distance*k*(1+.46f*p)));
}

struct Ridge {
    int W,H,N;
    float scale;
    float r, top, ceiling;
    std::vector<uint32_t> tex;

    // Coordinates are azimuth and height above the local sea level.
    static uint32_t pack(V c) {
        auto channel=[](float x){return unsigned(255.f*clamp01(x*2.f)+.5f);};
        return (255u<<24) | (channel(c.x)<<16) | (channel(c.y)<<8) | channel(c.z);
    }
    static V unpack(uint32_t p) {
        return V(float((p>>16)&255),float((p>>8)&255),float(p&255))*(.5f/255.f);
    }
    void paint(int x,int y,uint32_t c) {
        if (unsigned(y)<unsigned(H)) tex[y*W+(x+W)%W]=c;
    }

    void build(int layer) {
        constexpr float radii[]={745,1160,1900,3420,6400};
        constexpr int widths[]={12288,8192,6144,5120,4096};
        W=widths[layer]; H=W/14; N=W/30; scale=W/tau;
        constexpr float crest[]={-.005f,.022f,.048f,.071f,.094f};
        r=radii[layer];
        top=r*(.181f+.011f*layer);
        tex.assign(W*H,0);
        std::vector<float> heights(W*N);
        std::vector<V> radial(W);
        for(int i=0;i<W;++i){
            float a=(tau/W)*i;
            radial[i]={sinf(a),0,cosf(a)};
        }
        // Orthographically project a radial height field into the cylinder.
        // Preserve every valley in the skyline and the cast shadows below it.
        const float step=.49f/N;
        for(int j=0;j<N;++j) {
            float s=j*step-.083f;
            for(int i=0;i<W;++i) {
                V p=radial[i]*(1-.52f*s);
                float x=p.x+layer*7.81f, z=p.z+layer*3.76f;
                float ridges=.21f*(noise(1.73f*x,1.73f*z)-.5f)
                            +.101f*(noise(4.61f*x,4.61f*z)-.5f)
                            +.047f*(noise(11.6f*x,11.6f*z)-.5f)
                            +.021f*(noise(26.9f*x,26.9f*z)-.5f)
                            +.009f*(noise(56.3f*x,56.3f*z)-.5f)
                            +.0032f*(noise(128.f*x,128.f*z)-.5f);
                heights[j*W+i]=crest[layer]+ridges*(.91f-.104f*layer)
                               -.98f*(sqrtf(s*s+.00182f)-.0427f);
            }
        }
        auto at=[&](int i,int j){return heights[j*W+(i+W)%W];};
        auto pixel=[&](float h){return int((top/r-h)*scale);};
        for(int j=1;j<N-1;++j) for(int i=0;i<W;++i) {
            unsigned h=hash((j*W+i)^((layer+1)*0x9ce18da5u));
            float y=at(i,j);
            int row=pixel(y);
            if(row>=H+34) continue;
            float du=(at(i+1,j)-at(i-1,j))*(.5f*scale);
            float ds=(at(i,j+1)-at(i,j-1))*(.5f/step);
            V p=radial[i],right(p.z,0,-p.x);
            V normal=norm(V(0,1,0)+p*ds-right*du);
            float l=clamp01(dot(normal,light));
            float lx=dot(light,right),lz=dot(light,p);
            if(l>0) for(int d:{4,11,24,48}) {
                int k=j-int(lz*d);
                if(k<=0||k>=N) break;
                float other=at(i+int(lx*d*step*scale),k);
                if(other>y+light.y*d*step+.0016f) { l*=.13f; break; }
            }
            V tree=V(.007f,.014f,.018f)+V(.086f,.097f,.045f)*l;
            V stone=V(.062f,.081f,.105f)+V(.40f,.277f,.165f)*l;
            float granite=smooth(.69f,.45f,normal.y)*smooth(-.019f,.037f,y-crest[layer]);
            V soil=mix(tree*1.54f,stone,granite)*(.72f+.59f*unit(h+9));
            int next=pixel(at(i,j+1));
            uint32_t earth=pack(soil);
            for(int k=std::max(0,row);k<=std::min(H-1,std::max(row,next));++k) paint(i,k,earth);
            if(unit(h) > std::min(.51f, step*r*r/scale*.040f)*(1.f-granite)) continue;
            int tall=std::max(1,int(scale*(5.1f+10.9f*unit(h+11))/r+unit(h+14)));
            float lean=unit(h+18)*.094f-.047f;
            float width=.121f+.112f*unit(h+22);
            V needles=tree*(.44f+.73f*unit(h+3));
            for(int k=0;k<tall;++k) {
                float s=1-float(k)/tall;
                float fleck=unit(h+13*k);
                int halfWidth=int(std::min(s,.69f)*tall*width*(.52f+fleck*.92f));
                float amplitude=.55f+.56f*fleck+.23f*(1-s);
                for(int n=-halfWidth;n<=halfWidth;++n) {
                    float side=float(n)/(halfWidth+1);
                    float bright=amplitude*(.93f+.54f*side*lx+.2f*unit(h+k*81+n));
                    paint(i+n+int(k*lean),row-k,pack(needles*bright));
                }
            }
        }
        // Fill the overscan skirt. Fine branches on the skyline cover only
        // part of their pixel, especially for trees several kilometres away.
        std::vector<uint32_t> last(W);
        ceiling=-r;
        for(int j=0;j<H;++j) for(int i=0;i<W;++i) {
            uint32_t& c=tex[j*W+i];
            if(!c) c=last[i];
            else if(!last[i]) {
                ceiling=std::max(ceiling,top-(j-1)*r/scale);
                last[i]=c;
                float coverage=.21f+.72f*unit(i+149*layer);
                c=(pack(unpack(c)*coverage)&0xffffffu)|(unsigned(coverage*255.f)<<24);
            }
            else last[i]=c;
        }
    }

    float sample(V d,V eye,float cross2,float along,float planar2,V& color) const {
        float t=(sqrtf(std::max(0.f,r*r*planar2-cross2))-along)/planar2;
        float y=eye.y+t*d.y;
        if(y>ceiling) return 0.f;
        float v=std::max(0.f,(top-y)*(scale/r));
        v=std::min(v,H-1.001f);
        float u=atan2f(eye.x+t*d.x,eye.z+t*d.z)*scale+W;
        int i=int(u), j=int(v);
        float a=u-i,b=v-j;
        i%=W;
        int k=(i+1)%W;
        const uint32_t *p=tex.data()+j*W;
        uint32_t s00=p[i],s10=p[k],s01=p[i+W],s11=p[k+W];
        if(!(s00|s10|s01|s11)) return 0.f;
        float alpha=mix(mix(float(s00>>24),float(s10>>24),a),
                        mix(float(s01>>24),float(s11>>24),a),b)/255.f;
        V c=mix(mix(unpack(s00),unpack(s10),a),mix(unpack(s01),unpack(s11),a),b);
        color=haze(d,t,c/std::max(.0001f,alpha));
        return alpha;
    }
};

inline Ridge hills[5];

inline void init(V sun) {
    light=norm(sun);
    dome.resize(skyW*skyH);
    std::vector<std::thread> jobs;
    std::atomic<int> row{0};
    for(int i=0;i<9;++i) jobs.emplace_back([i,&row](){
        if(i<5) hills[i].build(i);
        for(;;) {
            int y=row.fetch_add(8,std::memory_order_relaxed);
            if(y>=skyH) break;
            fillSky(y,std::min(y+8,skyH));
        }
    });
    for(auto& t:jobs) t.join();
}
inline V sky(V d,V eye) {
    if(d.y>.44f) return upper(d);
    float a=eye.x*d.x+eye.z*d.z,b=eye.x*d.z-eye.z*d.x;
    float plan=std::max(.00001f,d.x*d.x+d.z*d.z);
    V color;
    float weight=1;
    for(const auto& h:hills) {
        V c;
        float opacity=h.sample(d,eye,b*b,a,plan,c);
        color+=c*(weight*opacity);
        weight*=1-opacity;
        if(weight<.0001f) return color;
    }
    return color+upper(d)*weight;
}
inline V sky(V d) { return sky(d,V(0,22,0)); }
} // namespace air
