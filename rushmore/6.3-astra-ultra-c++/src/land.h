#pragma once
#include "core.h"
#include <array>
#include <cstdio>
#include <initializer_list>

constexpr float kPi=3.14159265359f;
inline float sq(float x){return x*x;}
inline float smooth(float a,float b,float v){
    float t=clamp01((v-a)/(b-a));return t*t*(3-2*t);
}
inline float signpow(float f,float p){return copysignf(powf(fabsf(f),p),f);}
inline uint32_t hash32(uint32_t x){
    x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;
}
inline float unif(unsigned int s){return (hash32(s)>>8)*0x1p-24f;}
struct Rng{
    uint32_t s;
    float operator()(){return unif(s+=0x9e3779b9u);}
    float operator()(float a,float b){return mix(a,b,(*this)());}
};
inline float value(V p){
    int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);
    const uint32_t X=0xd2b74407u,Y=0xca5a826bu,Z=0x9e3779b9u;
    uint32_t a=x*X+y*Y+z*Z;
    float u=smooth(0,1,p.x-x),v=smooth(0,1,p.y-y),w=smooth(0,1,p.z-z);
    auto layer=[&](uint32_t i){return mix(mix(unif(i),unif(i+X),u),mix(unif(i+Y),unif(i+X+Y),u),v);};
    return 2*mix(layer(a),layer(a+Z),w)-1;
}
inline float fbm(V p,int n,float g=.5f){
    float f=0,a=1;
    for(int i=0;i<n;i++){ f+=a*value(p);a*=g;p=V(p.z+.2f*p.x,p.x-.2f*p.z,p.y)*2.06f+V(31.74f); }
    return f;
}
struct Key {float x,y;};
inline float curve(float x,std::initializer_list<Key> keys) {
    const auto* k=keys.begin();
    if(x<=k->x)return k->y;
    for(;k+1<keys.end();++k){
        if(x<=k[1].x){
            float dx=k[1].x-k->x,t=(x-k->x)/dx;
            float d=(k[1].y-k->y);
            float m=k==keys.begin()?d:dx*(k[1].y-k[-1].y)/(k[1].x-k[-1].x);
            float n=k+2==keys.end()?d:dx*(k[2].y-k->y)/(k[2].x-k->x);
            return k->y+t*(m+t*(3*d-2*m-n+t*(m+n-2*d)));
        }
    }
    return k->y;
}
struct Frame {
    V pos;
    float yaw,pitch,roll;
    V dir(V a)const{
        float c=cosf(roll),s=sinf(roll);
        V b(c*a.x-s*a.y,s*a.x+c*a.y,a.z);
        c=cosf(pitch);s=sinf(pitch);
        V d(b.x,c*b.y+s*b.z,c*b.z-s*b.y);
        c=cosf(yaw);s=sinf(yaw);
        return {c*d.x+s*d.z,d.y,c*d.z-s*d.x};
    }
    V operator()(V a)const{return pos+dir(a);}
};
enum Surface {Rock=0, Carving=1, Earth=2, Pine=3, Wood=4, Crease=5, Cut=6, Rubble=7};
struct Skin {
    V tint;
    uint32_t mat;
    uint32_t normal[3];
};
inline uint32_t encode(V v){
    return uint32_t(v.x*511+511.5f)|(uint32_t(v.y*511+511.5f)<<10)|(uint32_t(v.z*511+511.5f)<<20);
}
inline V decode(uint32_t n){return V(n&1023,(n>>10)&1023,n>>20)-V(511);}
struct Model{
    std::vector<Tri> tris;
    std::vector<Skin> skin;
    void reserve(size_t n){tris.reserve(n);skin.reserve(n);}
    void tri(V a,V b,V c,V col,int mat,uint32_t na=0,uint32_t nb=0,uint32_t nc=0){
        if(dot(cross(b-a,c-a),cross(b-a,c-a))<1e-15f)return;
        tris.push_back({a,b,c});skin.push_back({col,(uint32_t)mat,{na,nb,nc}});
    }
    template<class Fun>
    void grid(int nx,int ny,V tint,int mat,Fun make,bool sm=true,bool loop=false,float facet=0){
        int w=nx+1;
        std::vector<V> pts(w*(ny+1));
        std::vector<uint32_t> n(pts.size());
        for(int j=0;j<=ny;j++)for(int i=0;i<=nx;i++)
            pts[j*w+i]=loop&&i==nx?pts[j*w]:make((float)i/nx,(float)j/ny);
        if(sm)for(int j=0;j<=ny;j++)for(int i=0;i<=nx;i++){
            int k=j*w+i;
            V u=pts[i==nx?k-(loop?nx-1:0):k+1]-pts[i==0?k+(loop?nx-1:0):k-1];
            V v=pts[j==ny?k:k+w]-pts[j==0?k:k-w];
            n[k]=encode(norm(cross(u,v)));
        }
        auto face=[&](int a,int b,int c){
            V color=tint;
            if(facet)color*=1+facet*(unif((uint32_t)tris.size())-.5f);
            tri(pts[a],pts[b],pts[c],color,mat,n[a],n[b],n[c]);
        };
        for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
            int k=j*w+i;
            if(len(pts[k]-pts[k+w+1])<len(pts[k+1]-pts[k+w])){
                face(k,k+1,k+w+1);face(k,k+w+1,k+w);
            }else{
                face(k,k+1,k+w);face(k+1,k+w+1,k+w);
            }
        }
    }
};
constexpr V stone(.46f,.425f,.389f), marble(.56f,.53f,.495f);
inline float ground(float x,float z){
    float r=sqrtf(sq(x*.87f)+sq((z+19)*1.14f));
    float h=fbm(V(x,77,z)*.014f,6,.53f);
    float spurs=11*expf(-sq((x+101+z*.57f)/38))+17*expf(-sq((x-101-.55f*z)/44));
    return -11*smooth(49,20,fabsf(x))*smooth(53,6,z) +41*expf(-sq((x+34)/53)-sq((z-98)/25)) -29+h*13 + spurs + std::max(0.f,99-r+6*h)*.645f
        +12*smooth(120,-120,z) + 3*fbm(V(x,32,z)*.08f,4);
}
inline float crown(float x){
    return curve(x,{{-84,22},{-69,38},{-60,50},{-49,55},{-39,60},{-28,62},{-20,61},{-15,66},{-5,63},{0,65},{11,59},{20,60},{27,57},{38,56},{49,47},{60,45},{72,30},{83,14}});
}
inline float wall(float x){
    return curve(x,{{-82,-23},{-57,-9},{-45,1},{-39,1},{-32,6},{-24,7},{-18,2},{-13,-3},{-7,-3},{1,-10},{10,-11},{16,-5},{24,-4},{32,-4},{42,-9},{52,-6},{70,-16},{83,-32}});
}
inline float ridge(float x){return 1-2*fabsf(x-floorf(x)-.5f);}
inline float blockNoise(V p){
    V q=V(p.x+.21f*p.y,p.y-.18f*p.z-.17f*p.x,p.z-.1f*p.x);
    float h=fbm(q*.23f,3);
    float a=ridge(q.x*.21f+.16f*h),b=ridge(q.y*.133f-.1f*h);
    return .65f*fbm(q*V(.17f,.084f,.14f),4) + .54f*h
        -.52f*expf(-9*a)-.35f*expf(-12*b) + .42f*std::min(1.f,a*4);
}
inline void massif(Model& m){
    // An irregular closed granite stock, wider below the jointed summit.
    m.grid(994,333,stone,Rock,[&](float u,float v){
        float t=(u-.25f)*2*kPi;
        v=v<.57f?v*(.785f/.57f):.785f+(v-.57f)*(.215f/.43f);
        float top=smooth(.73f,.93f,v);
        float r=(1.14f-.17f*v-.14f*v*v)*(1-smooth(.786f,1.f,v));
        float x=84*signpow(sinf(t),.83f)*r;
        float c=signpow(cosf(t),.68f);
        float z=-32+(c>0?32+wall(x):40)*c*r;
        float y=mix(-16.f,crown(x)+3.f,std::min(1.f,v*1.2f));
        V p(x,y,z);
        float h=blockNoise(p);
        float front=smooth(-24,0,z)*smooth(23,40,y)*smooth(44,31,fabsf(x));
        float swell=fbm(p*V(.048f,.019f,.047f),4)*3.8f+3.1f*h;
        p.x+=r*(2.6f*value(p*.034f)+swell*sinf(t));
        p.z+=cosf(t)*r*(swell*(1-.68f*front)+2*value(p*.05f));
        p.y+=top*(2.95f*fbm(p*.071f,4)+h*1.57f);
        return p;
    },true,true,.055f);
}
inline void landscape(Model& m){
    m.grid(444,444,V(.15f,.122f,.083f),Earth,[](float u,float v){
        auto axis=[](float f){return f*(149.f+355.f*powf(f,6));};
        float x=axis(2*u-1),z=axis(2*v-1);
        return V(x,ground(x,z),z);
    });
    massif(m);
    Rng r{532};
    for(int i=0;i<32645;i++){
        float x=r(-69,68),z=r(-10,65);
        if(sq(x/75)+sq((z+7)/72)>1||z>48+fbm(V(x,1,z)*.09f,3)*11)continue;
        float y=ground(x,z)-.13f;
        float h=.121f+powf(r(),4.63f)*1.06f;
        V o(x,y,z);
        V sc(h*r(.65,1.33),h*r(.42,.97),h*r(.67,1.42));
        Frame f{o,r(-3,3),r(-1,1),r(-1,1)};
        V col=stone*r(.57f,.97f);
        V a=f(sc*V(-1,0,0)),b=f(sc*V(0,.98,0)),c=f(sc*V(.88,0,0)),d=f(sc*V(0,-1,0)),e=f(sc*V(.2,.27,1)),g=f(sc*V(-.17,-.21,-1));
        for(auto t:{Tri{a,b,e},Tri{b,c,e},Tri{c,d,e},Tri{d,a,e},Tri{b,a,g},Tri{c,b,g},Tri{d,c,g},Tri{a,d,g}})m.tri(t.a,t.b,t.c,col,Rubble);
    }
}
