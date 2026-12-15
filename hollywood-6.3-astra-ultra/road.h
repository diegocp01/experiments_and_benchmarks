// Mulholland ridge.  Coordinates in metres, x increasing in the direction of travel.
#pragma once
#include <cmath>
namespace mulholland {
using C = unsigned;
static inline float centre(float x){return 950+11*sinf((x+16)/23)+3*sinf((x-15)/14);}
static inline float slope(float x){return (11.f/23)*cosf((x+16)/23)+(3.f/14)*cosf((x-15)/14);}
static inline float scale(float x){float s=slope(x);return sqrtf(1+s*s);}
static inline float crown(float x){return 250-.039f*x+.55f*cosf((x+18)/24);}
static inline V track(float x,float d,float lift=0){
    return V(x,crown(x)-.015f*fabsf(d)+lift,centre(x)+scale(x)*d);
}
static inline float offset(float x,float z){return (z-centre(x))/scale(x);}
static inline float blend(float x,float d){
    return (1-smooth(172,216,fabsf(x)))*(1-smooth(40,69,fabsf(d)));
}
static inline V right(float x){return norm(V(-slope(x),0,1));}
static inline V ahead(float x){return norm(V(1,0,slope(x)));}
// Sample arc length once. Wheel roll and longitudinal travel share this clock.
struct Route{
    float distance[1021]={};
    Route(){for(int i=1;i<=1020;i++){
        float x=-51+.1f*i;
        distance[i]=distance[i-1]+len(track(x,1.89f)-track(x-.1f,1.89f));
    }}
};
static inline const Route& route(){static const Route path;return path;}
static inline float travel(float t){
    float u=clamp((t-25)/9);
    return route().distance[1020]*(u-.023f*sinf(PI*u)-.009f*sinf(2*PI*u)-.006f*sinf(3*PI*u));
}
static inline float carX(float t){
    const float* a=route().distance;float d=travel(t);
    int i=std::min(1019,int(std::upper_bound(a,a+1021,d)-a)-1);
    return -51+.1f*(i+(d-a[i])/(a[i+1]-a[i]));
}
static const V up(0,1,0);
}
inline float roadGrade(float x,float z,float raw){
    using namespace mulholland;
    if(fabsf(x)>216 || fabsf(z-950)>100) return raw;
    float d=offset(x,z), k=blend(x,d);
    if(k<=0)return raw;
    float cut=d<0?-.015f*fabsf(d)+.42f*fmaxf(-d-6,0):-.015f*d-.585f*fmaxf(d-5,0);
    float variation=.8f*sinf(x*.5f+d*.59f)+.81f*cosf(x*.19f-d*.49f)+.54f*sinf(x*1.25f);
    float h=crown(x)-.19f+cut+variation*smooth(6.2f,14,fabsf(d));
    return mix(raw,h,k);
}
inline float roadClear(float x,float z){
    using namespace mulholland;
    if(fabsf(x)>216 || fabsf(z-950)>100)return 0;
    float d=offset(x,z);
    float k=1-smooth(5.85f,7.9f,fabsf(d));
    if(d>4 && d<39 && x>-106 && x<113) k=1;
    if(x>-106 && x<64 && d<0) k=1-smooth(8,11,-d);
    return k*(1-smooth(178,193,fabsf(x)));
}
namespace mulholland {
// Rigid frame used throughout each house. Its local +z faces the valley.
struct Site {
    Mesh& m; V o,u,w;
    Site(Mesh& m,float x):m(m),o(track(x,0)),u(ahead(x)),w(right(x)){}
    V p(float a,float h,float b)const{return o+u*a+up*h+w*b;}
    V world(V v)const{return p(v.x,v.y,v.z);}
    void box(float a,float h,float b,float l,float dh,float d,C col,int mat=0){
        m.box(p(a,h,b),V(l,dh,d),col,mat,atan2f(u.z,u.x));
    }
    void pole(V a,V b,float r,C col,int mat=0,int sides=7){m.beam(world(a),world(b),r,col,mat,sides);}
};
static void palm(Mesh&m,RNG&r,V base,float size,int detail=1){
    // Tapered curved trunk with weathered, deeply socketed leaf bases.
    V lean(r.f(-.09,.09)*size,0,r.f(-.08,.08)*size);
    float width=r.f(.18,.26);
    auto trunk=[&](float t){return base+lean*(2*t-t*t)+up*(size*t);};
    int n=detail?48:22;
    for(int j=0;j<n;j++){
        float t=float(j)/n;
        float R=width*(1-.43f*t+.6f*expf(-t*17))*(1+r.f(-.07,.08));
        m.beam(trunk(t),trunk(t+1.f/n)+up*.016f,R,j%3?0x67503c:0x856d50,0,7);
    }
    V cap=trunk(1);
    m.ell(cap-up*.28f,V(.36,.66,.36),0x46371c,0,8,5);
    int leaves=detail?24:18;
    for(int l=0;l<leaves;l++){
        float theta=l*2.39996f+r.f(-.1,.1),t=float(l)/leaves;
        V out(cosf(theta),0,sinf(theta)), side(-sinf(theta),0,cosf(theta));
        float reach=r.f(2.4f,3.35f)*(.24f+.82f*sinf(PI*(.035f+.85f*t)));
        float lift=r.f(1.85f,2.51f)-t*4.28f;
        auto tip=[&](float v){return cap+out*(reach*v)+up*(v*lift+(3.4f-1.8f*t)*v*(1-v));};
        C leaf=t>.90f?0x735431:t<.32f?0x67712a:(l%3?0x424f21:0x56612b);
        int strips=detail?17:8;
        for(int j=0;j<strips;j++){
            float s=float(j)/strips,e=float(j+1)/strips;
            V a=tip(s),b=tip(e);
            float wing=(.085f+.42f*powf(sinf(PI*e),.56f))*r.f(.8f,1.1f);
            if(j%4==0)m.beam(a,tip(fminf(1,s+4.f/strips)),.023f*(1.1f-s),0x80692d,1,4);
            for(int k:{-1,1}){
                V tilt=side*(wing*k)+out*(wing*.75f)-up*(wing*r.f(.36,1.18));
                int parts=detail?2:1;
                for(int q=0;q<parts;q++){
                    V start=mix(a,b,float(q)/parts),end=mix(a,b,(q+.96f)/parts);
                    V blade=tilt*r.f(.8,1.15);
                    C hue=tint(leaf,r.f(.72f,1.13f));
                    m.quad(start,end,mix(start,end,.71f)+blade,mix(start,end,.31f)+blade*1.04f,hue,1);
                }
            }
        }
    }
}
static void planting(Site&s,RNG&r,float x,float y,float z,float size){
    V foot=s.p(x,y,z);
    for(int j=0;j<25;j++){
        float theta=j*2.39996f;
        V d(cosf(theta),0,sinf(theta)),n(-d.z,0,d.x);
        float t=r.f(.22,1);
        V mid=foot+(d*(.27f*t)+up*(.43f-.16f*t))*size;
        V end=foot+(d*(.75f*t)+up*(.88f-.63f*t))*size;
        V w=n*(size*.071f);
        C c=j%3?0x536243:0x7b8958;
        s.m.tri(foot,mid+w,mid-w,c,1);s.m.tri(mid+w,end,mid-w,c,1);
    }
}
static void cypress(Mesh&m,RNG&r,V p,float size){
    m.beam(p,p+up*(size*.83f),.055f,0x584433,0,6);
    for(int k=0;k<19;k++){
        float t=float(k)/19,s=.14f*size*powf(1-t,.37f);
        V a=p+up*(size*(t*.76f+.14f));
        float f=k*2.39996f;
        V c=a+V(cosf(f)*s*.44f,0,sinf(f)*s*.44f);
        m.ell(c,{s*.68f,s*1.77f,s*.68f},tint(0x2e4221,r.f(.75,1.3)),1,6,4);
        for(int j=0;j<12;j++){
            float d=r.f(0,2*PI);
            V b=c+V(cosf(d)*s*.66f,r.f(-s,s),sinf(d)*s*.66f);
            m.tri(b+V(0,0,.055f),b+V(.047f,.012f,-.04f),b+V(r.f(-.14f,.14f),.29f,r.f(-.14f,.14f)),0x364a27,1);
        }
    }
}
static void house(Mesh&m,RNG&r,float x,int style){
    Site s(m,x);
    C stucco=style%2?0xddd0b5:0xe7e1d6,stone=style%2?0x878175:0xb3a598;
    C timber=style%2?0x7d4727:0x905837, trim=0x262527, glass=0x39515b;
    if(style==2){stone=0x807064;stucco=0xaaa799;timber=0x634024;glass=0x384446;}
    float deck=-.93f;
    auto box=[&](float a,float h,float b,float l,float dh,float d,C col,int mat=0){
        s.box(a,h+deck,b,l,dh,d,col,mat);
    };
    auto windows=[&](float a,float h,float b,float l,int count,bool longitudinal){
        for(int i=0;i<count;i++){
            float gap=l/count, off=(i+.5f)*gap-l*.5f;
            float px=a+(longitudinal?off:0),pz=b+(longitudinal?0:off);
            box(px,h+1.44f,pz,longitudinal?gap-.058f:.058f,2.88f,longitudinal?.058f:gap-.058f,
                i%3?glass:0x445758,2);
            box(px+(longitudinal?gap*.5f:0),h+1.44f,pz+(longitudinal?0:gap*.5f),
                longitudinal?.064f:.12f,2.95f,longitudinal?.12f:.064f,trim,5);
            if(i%4==3){
                for(int j=0;j<8;j++)box(px,h+2.7f-j*.089f,pz,longitudinal?gap-.06f:.099f,.037f,longitudinal?.099f:gap-.06f,0xbdb3a1);
            }
        }
        box(a,h+.07f,b,longitudinal?l:.15f,.14f,longitudinal?.15f:l,trim,5);
        box(a,h+2.9f,b,longitudinal?l:.15f,.12f,longitudinal?.15f:l,trim,5);
    };
    // Concrete core and stepped, cantilevered levels below the road.
    box(-4,-9.31f,17,16,12,11,stone,12);
    for(int i=0;i<5;i++){
        box(-12.5f+i*6,-9.55f,24,.6f,18,.69f,stone,12);
        box(-12.5f+i*6,-9.55f,14,.6f,18,.69f,stone,12);
    }
    for(int floor=1;floor<=2;floor++){
        float y=-3.42f*floor;
        box(0,y-.23f,18,27,.44f,16,stucco,12);
        windows(0,y,24,25,13,true);
        windows(12.5f,y,17,14,7,false);
        windows(-12.5f,y,17,14,7,false);
        box(0,y+.94f,25.78f,27,.055f,.075f,trim,5);
        for(int j=0;j<=16;j++)box(-13+j*1.62f,y+.46f,25.78f,.036f,.96f,.036f,trim,5);
    }
    box(0,-.35f,17.7f,28,.69f,19.8f,stone,12);
    box(0,-.09f,17.7f,28.1f,.18f,19.9f,stucco,12);
    for(int j=0;j<21;j++)box(0,.008f,7.92f+j*.975f,28,.008f,.012f,0x8b8276);
    for(int j=0;j<28;j++)box(-13.5f+j,.009f,17.7f,.015f,.009f,19.8f,0x91887a);
    // Main pavilion, clerestory and set-back upper bedroom.
    float L=style==1?17:15.2f;
    box(-5,1.45f,15,L,2.90f,9.50f,stone,12);
    windows(-5,0,19.86f,L,10,true);
    windows(-5,0,10.17f,L,10,true);
    windows(-5+L*.5f+.09f,0,15,9.62f,6,false);
    windows(-5-L*.5f-.09f,0,15,9.62f,6,false);
    box(-5,3.14f,15,L+2.1f,.37f,12.6f,stucco,12);
    box(-5,2.92f,15,L+1.98f,.092f,12.50f,timber);
    box(-5,3.35f,15,L+1.6f,.095f,12.10f,0x6b665f);
    for(int j:{-1,1}){
        box(-5+j*(L*.5f+.98f),3.47f,15,.19f,.39f,12.6f,stucco,12);
        box(-5,3.47f,15+j*6.20f,L+2,.39f,.19f,stucco,12);
    }
    for(int j=0;j<4;j++){
        box(-12+j*.18f,1.45f,9.96f,.080f,2.91f,.37f,timber);
        box(-1.1f+j*.18f,1.45f,9.96f,.080f,2.91f,.37f,timber);
        box(-10.5f+j*4.33f,1.45f,21,.19f,2.95f,.19f,trim,5);
    }
    if(style%2){
        box(-7,4.88f,15.8f,11,2.96f,7.74f,stone,12);
        windows(-7,3.42f,11.88f,11,6,true);
        windows(-7,3.42f,19.72f,11,6,true);
        windows(-1.42f,3.42f,15.8f,7.74f,5,false);
        box(-7,6.48f,15.8f,12.9f,.32f,9.5f,stucco,12);
        box(-7,6.66f,15.8f,12.38f,.072f,9.04f,0x8a8580);
        for(int j=0;j<15;j++)box(-9.7f+j*.23f,4.88f,11.60f,.11f,3,.29f,timber);
    }
    float h=style%2?6.7f:3.41f;
    for(int j=0;j<3;j++){
        box(-10.4f+j*2,h+.19f,17,1.68f,.39f,1.04f,0xbbb7ae,5);
        for(int k=0;k<8;k++)box(-10.4f+j*2,h+.396f,16.62f+k*.10f,1.55f,.013f,.044f,0x4a4946);
    }
    box(-11.4f,1.45f,9.29f,6.4f,2.92f,1.31f,stone,12);
    for(int j=0;j<22;j++)box(-11.4f,j*.118f+.063f,8.58f,6.06f,.104f,.11f,timber);
    if(style==2){
        // Timber screen, split limestone pier and sheltered garden at the entry.
        for(int i=0;i<28;i++)box(-7.98f+i*.147f,1.48f,9.86f,.064f,2.95f,.50f,timber);
        for(int k=0;k<11;k++)for(int j=0;j<2;j++){
            box(-8.5f+.395f*j,k*.312f+.16f,9.03f,.379f,.294f,1.24f,tint(0xb9b4a8,r.f(.78f,1.19f)),12);
        }
        box(-1.59f,1.36f,9.91f,1.55f,2.72f,.35f,0x574130);
        box(-1.98f,1.4f,9.68f,.048f,1.73f,.096f,0xc8bfb2,5);
        box(-2.82f,2.1f,9.72f,.12f,.63f,.14f,0xffe7c0,4);
        for(int i=0;i<4;i++){
            box(-2.21f+i*.14f,1.89f,9.68f,.11f,.025f,.08f,0x927151,5);
        }
        for(int i=0;i<5;i++){
            box(-6.8f+i*1.05f,.21f,8.88f,.99f,.44f,1.11f,0x6e675e,12);
            planting(s,r,-6.8f+i*1.05f,deck+.38f,8.88f,r.f(.86f,1.48f));
        }
        for(int i=0;i<2;i++)cypress(m,r,s.p(2.04f+i*1.06f,deck,9.67f),r.f(2.7,4.23));
    }
    // Patio and zero-edge pool. Laminar sheet spills over the south lip.
    float px=8.24f,pz=20.65f;
    box(px,.047f,pz,8.78f,.08f,14.4f,0x40807c,12);
    box(px,.086f,pz,8.53f,.03f,14.24f,0x299790,3);
    box(px,-.52f,27.78f,8.53f,1.23f,.05f,0x3a7678,3);
    for(int k:{-1,1})box(px+4.45f*k,.13f,pz,.36f,.23f,14.33f,0xd8d5c5,12);
    box(px,.13f,13.43f,9.2f,.23f,.35f,0xd8d5c5,12);
    for(int k=0;k<3;k++)box(px,.108f,14.05f+k*.4f,8.30f,.008f,.062f,0xb6d2c3,3);
    for(int k=0;k<4;k++){
        float u=-10.6f+k*2.33f;
        box(u,.29f,24.99f,1.06f,.16f,2.52f,0x876143);
        box(u,.405f,25.32f,.97f,.16f,1.78f,0xe6dfca);
        for(int j:{-1,1})box(u+.38f*j,.155f,25,.06f,.31f,2.28f,trim);
        for(int j=0;j<10;j++)box(u,.50f+j*.052f,24.53f-j*.084f,.97f,.151f,.093f,0xe6dfca);
        box(u,.97f,23.86f,.91f,.21f,.24f,0xb7a083);
    }
    for(int j=0;j<16;j++)box(-12.7f+j*.85f,2.74f,22.35f,.14f,.19f,3.3f,timber);
    box(-6.4f,2.59f,23.88f,13.1f,.20f,.18f,timber);
    for(int j:{-1,1})box(-6.4f+j*6.4f,1.3f,23.88f,.17f,2.59f,.17f,timber);
    // Planting beds, low perimeter walls and entrance.
    box(7.4f,.39f,8.53f,12.84f,.80f,.59f,stone,12);
    box(7.4f,.86f,8.53f,13,.135f,.68f,stucco,12);
    box(9.1f,.32f,10.2f,8.52f,.68f,2.36f,0x715d45,12);
    for(int j=0;j<17;j++)planting(s,r,5.1f+j*.48f,deck+.65f,10+r.f(-.4,.5),r.f(.54,1.06));
    for(int j=0;j<2;j++)palm(m,r,s.p(6.53f+j*5,deck+.61f,10.26f),r.f(5.8f,9.6f),1);
    palm(m,r,s.p(-12.61f,deck,23.2f),r.f(7.2,11.8),1);
    for(int k=0;k<10;k++){
        V a=s.p(-14+k*2.8f,deck+.02f,8),b=s.p(-14+(k+1)*2.8f,deck+.02f,8);
        m.quad(track(a.x,4.33f,.095f),track(b.x,4.33f,.095f),b,a,0xb9ad9b,12);
    }
    for(int k=0;k<4;k++){
        V a=s.p(15.2f,0,9+k*3);
        a.y=ground(a.x,a.z)-.11f;
        cypress(m,r,a,r.f(4.3f,7.1f));
    }
    for(int k=0;k<8;k++){
        V a=s.p(-14+k*4.2f,-12,31);
        a.y=ground(a.x,a.z);
        if(k%3==0)palm(m,r,a,r.f(6.5f,10.f),0);
        for(int j=0;j<8;j++){
            V b=a+V(r.f(-2,2),0,r.f(-3,4)); b.y=ground(b.x,b.z);
            m.ell(b,V(r.f(.67,1.36),r.f(.63,1.58),r.f(.7,1.59)),j%2?0x49512d:0x6c693b,1,7,4);
        }
    }
}
static void paving(Mesh&m,RNG&r){
    for(int i=-374;i<374;i++){
        float a=i*.5f,b=a+.5f;
        auto strip=[&](float d,float e,float h,float hh,C c,int mat=0){
            m.quad(track(a,d,h),track(a,e,hh),track(b,e,hh),track(b,d,h),c,mat);
        };
        for(int s:{-1,1}){
            strip(0,s*4.15f,0,0,0x484747,6);
            strip(s*.052f,s*.142f,.009f,.009f,0xd7a83e);
            strip(s*3.58f,s*3.694f,.009f,.009f,0xddd6bf);
            strip(s*4.14f,s*4.42f,.01f,.01f,0x978f85,12);
            strip(s*4.42f,s*4.42f,.01f,.151f,0xb8afa2,12);
            strip(s*4.42f,s*4.65f,.151f,.151f,0xb3a999,12);
            strip(s*4.65f,s*4.65f,.151f,-.43f,0x897c6a,12);
            strip(s*4.65f,s*5.67f,-.10f,-.22f,0xa99273,12);
            if(i%9==0)strip(s*4.42f,s*4.65f,.154f,.154f,0xa79b8c,12);
        }
        if(i%17==0){
            m.box(track(a,0,.018f),V(.11f,.03f,.088f),0xd2a43e,5,atanf(slope(a)));
        }
        if(i%26==0){
            float yaw=atanf(slope(a));
            for(int k=0;k<7;k++)
                m.box(track(a+k*.065f,-4.28f,.012f),V(.041f,.024f,.245f),0x393632,5,yaw);
        }
        if(i%5==0){
            float d=r.f(-3.46,3.46);
            for(int k=0;k<7;k++){
                float e=d+r.f(-.20f,.20f), x=a+.22f*k;
                m.quad(track(x,d,.003f),track(x,d+.015f,.003f),track(x+.22f,e+.018f,.003f),track(x+.22f,e,.003f),0x36302d,6);
                d=e;
            }
        }
    }
    // Retaining wall on the uphill side, with expansion joints and drain pipes.
    for(int j=-92;j<92;j++){
        float a=j*2,b=a+1.97f;
        auto wallH=[](float x){return .85f+.42f*cosf(x*.13f)+.19f*sinf(x*.26f);};
        float h=wallH(a),k=wallH(b);
        C c=tint(0xaa9d8a,r.f(.88f,1.04f));
        m.quad(track(a,-5.14f,-.45f),track(a,-5.14f,h),track(b,-5.14f,k),track(b,-5.14f,-.45f),c,12);
        m.quad(track(a,-5.14f,h),track(a,-5.52f,h),track(b,-5.52f,k),track(b,-5.14f,k),0xbcb09f,12);
        m.quad(track(a,-5.52f,-.48f),track(a,-5.52f,h),track(b,-5.52f,k),track(b,-5.52f,-.48f),c,12);
        if(j%3==0)m.beam(track(a+.36f,-5.16f,.17f),track(a+.36f,-5.03f,.17f),.052f,0x352f28,5,9);
    }
    // Irregular groups of sunburnt roadside grasses, chaparral and fallen litter.
    for(int j=0;j<390;j++){
        float a=r.f(-98,132),d=-r.f(5.7f,8.64f);
        V p=track(a,d);p.y=ground(p.x,p.z)-.09f;
        float h=r.f(.21f,.79f);
        C c=j%4?tint(0x525632,r.f(.64,1.3)):0x91793e;
        for(int k=0;k<3;k++){
            V o=p+V(r.f(-.42f,.42f),r.f(-.02f,.29f),r.f(-.32f,.32f));
            m.ell(o,V(h,h*r.f(.5f,1.2f),h*.83f),tint(c,r.f(.63f,1.16f)),1,6,4);
        }
        V b=track(a,-r.f(4.75f,5.14f),-.14f);
        for(int k=0;k<14;k++){
            V o=b+V(r.f(-.18f,.18f),0,r.f(-.046f,.046f));
            m.tri(o,o+V(.022f,0,.013f),o+V(r.f(-.17f,.17f),r.f(.15f,.51f),r.f(-.1f,.1f)),j%2?0x8c774b:0xb69a5b,1);
        }
        float side=j%2?-1:1;
        for(int k=0;k<4;k++){
            float x=r.f(-66,94),q=side*r.f(3.75f,4.12f);V p=track(x,q,.009f);
            m.tri(p,p+V(.06f,.008f,r.f(-.02f,.03f)),p+V(.04f,.008f,.038f),k%2?0x5c4832:0x977655);
        }
    }
    // Shrubby intervals and small run of steel barrier along the cliffs.
    for(int j=0;j<6;j++){
        float a= -7+2.4f*j,b=a+2.4f;
        m.beam(track(a,4.94f,-.29f),track(a,4.94f,.78f),.07f,0x777265,5,6);
        for(float d:{.49f,.66f}){
            m.quad(track(a,4.86f,d),track(a,4.94f,d+.13f),track(b,4.94f,d+.13f),track(b,4.86f,d),0xa8a296,5);
            m.quad(track(a,4.86f,d),track(a,4.94f,d-.045f),track(b,4.94f,d-.045f),track(b,4.86f,d),0x706b5d,5);
        }
        if(j%2==0)m.box(track(a,4.81f,.646f),V(.13f,.088f,.043f),0xe89932,5,atanf(slope(a)));
    }
    for(float x:{-65.f,-56.f,-50.f,-8.f,5.f,11.f,60.f,68.f,115.f}){
        float d=r.f(7,10);
        V v=track(x,d);v.y=ground(v.x,v.z);
        palm(m,r,v,r.f(7,12.5f),x>-10&&x<12);
        for(int i=0;i<18;i++){
            V w=track(x+r.f(-4,4),r.f(5.14f,8.f));
            w.y=ground(w.x,w.z);
            m.ell(w,V(r.f(.39f,.82f),r.f(.33f,.99f),r.f(.64f,.99f)),i%2?0x415033:0x725c37,1,6,4);
        }
    }
}
}
inline void roadStatic(Mesh&m){
    using namespace mulholland;
    RNG r(722701);
    paving(m,r);
    house(m,r,-84,3);house(m,r,-29,0);house(m,r,30,2);house(m,r,87,1);
}
inline Camera roadCamera(float t){
    using namespace mulholland;
    float x=carX(t),u=clamp((t-25)/9);
    V p=track(x,1.89f),f=ahead(x),w=right(x);
    float high=powf(1-smooth(-.14f,.59f,u),1.44f);
    float lift=smooth(.631f,1.096f,u);
    float back=8.9f+high*13.2f-u*5.15f;
    float side=6.69f+high*11.2f+lift*8.2f;
    V eye=p-f*back-w*side+up*(2.39f+high*22.8f+lift*8.37f);
    V aim=p+f*(.63f+high*5.95f+lift*1.32f)+w*(high*7.5f+lift*6.73f)+up*(.91f+high*.03f+lift*1.14f);
    return {eye,aim,29.f+high*7.0f+lift*9.9f,-1.25f*sinf(PI*u*2)};
}
namespace mulholland {
namespace coach {
constexpr C enamel=0x851824,black=0x19181a,chrome=0xb9b9b1,leather=0x804828;
inline float width(float x){
    return .942f+.053f*expf(-powf((x+1.39f)/.56f,2))+.029f*expf(-powf((x-1.34f)/.53f,2))
        -.127f*smooth(1.72f,2.24f,fabsf(x))-.054f*smooth(1.66f,2.24f,x);
}
inline float height(float x){
    return .854f+.071f*expf(-powf((x+1.23f)/.57f,2))+.048f*expf(-powf((x-1.28f)/.51f,2))
        -.107f*smooth(1.52f,2.24f,fabsf(x))-.098f*smooth(1.61f,2.24f,x);
}
inline float inset(float x,float v){
    return x-.16f*copysignf(smooth(1.72f,2.24f,fabsf(x))*v*v*v*v,x);
}
inline V skin(float x,float v){
    float w=width(x),y=height(x);
    if(v<=.76f){
        float t=v/.76f;
        return V(inset(x,v/w),y-.03f*(1-t*t)-.033f*(1-smooth(.30f,.92f,t))*smooth(.71,1.4,x),v);
    }
    // Rounded shoulders roll over into the doors and the rear haunch.
    if(v<=1){
        float a=(v-.76f)/.24f*PI*.5f;
        float z=.76f+(w-.76f)*sinf(a);
        return V(inset(x,z/w),y-.116f*(1-cosf(a)),z);
    }
    float t=v-1,d=fabsf(fabsf(x)-1.385f);
    float floor=.157f+.037f*smooth(1.85f,2.15f,fabsf(x));
    if(d<.392f)floor=.347f+sqrtf(.392f*.392f-d*d);
    float cutout=1-smooth(.33,.52,d);
    float z=w-(.056f*t+.016f*sinf(t*PI))*(1-cutout);
    return V(inset(x,1),mix(y-.116f,floor,t),z);
}
inline void shell(Mesh&m){
    float v[]={0,.27f,.61f,.76f,.82f,.88f,.925f,.966f,1.f,1.105f,1.25f,1.62f,1.84f,1.93f,2.f};
    int n=sizeof(v)/sizeof(v[0]);
    for(float side:{-1.f,1.f}){
        auto point=[&](float x,float t){
            auto pos=skin(x,t);
            auto normal=norm(cross(skin(x,t+.001f)-skin(x,t-.001f),skin(x+.001f,t)-skin(x-.001f,t)));
            pos.z*=side;normal.z*=side;
            m.vertex(pos,normal,enamel,7);
        };
        for(int j=0;j<112;j++){
            float a=-2.24f+.04f*j,b=a+.04f;
            for(int k=1;k<n;k++){
                if(a>-.862f&&b<.745f&&k<=3)continue;
                point(a,v[k-1]);point(b,v[k-1]);point(b,v[k]);point(a,v[k-1]);point(b,v[k]);point(a,v[k]);
            }
        }
        for(float x:{-2.24f,2.24f}){
            for(int j=0;j<8;j++){
                V a=skin(x,v[j]),b=skin(x,v[j+1]);a.z*=side;b.z*=side;
                V c=b,d=a;c.y=d.y=.195f;
                m.quad(a,b,c,d,enamel,7);
            }
        }
        // Edge of cockpit, opening seams, mirror, handles and sills.
        m.beam({-.93f,.854f,side*.733f},{.77f,.833f,side*.733f},.034f,black,0,9);
        m.beam({-.93f,.174f,side*.90f},{.952f,.174f,side*.90f},.040f,black,0,7);
        m.beam({-.92f,.221f,side*.919f},{.92f,.221f,side*.919f},.018f,chrome,5,7);
        for(float x:{-.813f,.769f}){
            for(int j=0;j<8;j++){
                V a=skin(x,.812f+j*.129f),b=skin(x,.812f+(j+1)*.129f);
                a.z*=side;b.z*=side;
                m.beam(a,b,.005f,0x301318,0,4);
            }
        }
        m.beam({-.617f,.698f,side*.937f},{-.44f,.692f,side*.934f},.019f,chrome,5,8);
        m.beam({.551f,.821f,side*.822f},{.497f,.91f,side*1.01f},.026f,black,0,7);
        m.ell({.488f,.936f,side*1.036f},{.10f,.068f,.128f},enamel,7,12,8);
        m.ell({.430f,.934f,side*1.036f},{.046f,.049f,.107f},0x697779,2,10,5);
        for(float x:{-1.385f,1.385f}){
            // Raised fender lips closely follow the swept wheel openings.
            for(int j=0;j<24;j++){
                auto rim=[&](int i){
                    float a=PI*i/24,xx=x+cosf(a)*.387f;
                    return V(xx,.347f+sinf(a)*.387f,side*width(xx));
                };
                m.beam(rim(j),rim(j+1),.014f,enamel,7,5);
            }
        }
        auto rear=[&](float z,float h,float d=.011f){
            return V(inset(-2.24f,z/width(-2.24f))-d,h,side*z);
        };
        auto front=[&](float z,float h,float d=.011f){
            return V(inset(2.24f,z/width(2.24f))+d,h,side*z);
        };
        for(int j=0;j<14;j++){
            float a=j*.055f,b=a+.055f;
            m.quad(rear(a,.51f),rear(b,.51f),rear(b,.665f),rear(a,.665f),0x251b19,5);
            m.quad(rear(a,.19f),rear(b,.19f),rear(b,.265f),rear(a,.265f),0x212325);
            float h=.571f+.06f*a*a;
            m.quad(rear(a,h,.021f),rear(b,h,.021f),rear(b,h+.024f,.021f),rear(a,h+.024f,.021f),0x9e1d16,a>.40f?8:7);
            if(j>6){
                m.quad(rear(a,h-.022f,.021f),rear(b,h-.022f,.021f),rear(b,h-.009f,.021f),rear(a,h-.009f,.021f),0xaf2817,7);
                m.quad(front(a,.45f),front(b,.45f),front(b,.582f),front(a,.582f),black,2);
                m.quad(front(a,.553f,.022f),front(b,.553f,.022f),front(b,.583f,.022f),front(a,.583f,.022f),0xeff5ef,9);
            }
            if(j<9)m.quad(front(a,.21f),front(b,.21f),front(b,.442f),front(a,.442f),black);
        }
        for(int j=0;j<7;j++)m.beam(front(0,.224f+.029f*j,.025f),front(.46f,.224f+.029f*j,.025f),.006f,chrome,5,5);
        for(float z:{.495f,.635f}){
            m.beam({-2.112f,.249f,z*side},{-2.251f,.249f,z*side},.060f,chrome,5,12);
            m.beam({-2.239f,.249f,z*side},{-2.256f,.249f,z*side},.050f,0x121114,0,12);
        }
    }
    m.box({0,.22f,0},{4.12f,.085f,1.46f},black);
    m.box({-2.25f,.396f,0},{.021f,.173f,.358f},0x1d1c1c);
    m.box({-2.263f,.396f,0},{.011f,.154f,.321f},0xdadad2);
    m.box({-2.271f,.452f,0},{.007f,.012f,.22f},0xa24940);
    // Recessed rear plate. Small embossed strokes are geometry like the rest of the car.
    const int stencil[7]={79,119,124,57,102,109,125};
    for(int j=0;j<7;j++)for(int k=0;k<7;k++)if(stencil[j]&(1<<k)){
        float z=j*.036f-.108f;
        if(k==0||k==3||k==6)
            m.box({-2.271f,.387f+(k==0?.027f:k==3?-.027f:0),z},{.008f,.005f,.023f},0x344861);
        else m.box({-2.271f,.387f+(k==1||k==5?.014f:-.014f),z+(k<3?.011f:-.011f)},{.008f,.024f,.005f},0x344861);
    }
    // Deck-lid seams, trunk badge and the upper rim of the rear diffuser.
    for(float s:{-1.f,1.f}){
        for(int j=0;j<19;j++){
            auto line=[&](int i){
                float t=i/19.f;
                V p=skin(-.95f-t*1.27f,.68f-.10f*t*t);
                p.z*=s;p.y+=.001f;return p;
            };
            m.beam(line(j),line(j+1),.0032f,0x3c1111,7,4);
        }
        for(int j=0;j<9;j++){
            auto bar=[&](float z){return V(inset(-2.24f,z/width(-2.24f))-.015f,.277f-.024f*z,s*z);};
            m.beam(bar(j*.088f),bar((j+1)*.088f),.008f,black,5,5);
        }
    }
    m.beam({-2.242f,.586f,0},{-2.271f,.586f,0},.042f,chrome,5,18);
    m.beam({-2.271f,.586f,0},{-2.274f,.586f,0},.033f,black,5,18);
}
static void cabin(Mesh&m,float t){
    // Windshield bowed along the cowl. The cockpit is a true opening in the shell.
    auto glass=[](float s,float y){return V(.77f-.443f*y-.084f*s*s,.835f+.426f*y,s*(.778f-.105f*y));};
    for(int j=0;j<18;j++){
        float a=j/9.f-1,b=(j+1)/9.f-1;
        m.quad(glass(a,0),glass(b,0),glass(b,1),glass(a,1),0x37494f,20);
        m.beam(glass(a,1),glass(b,1),.026f,black,5,7);
        m.beam(glass(a,0),glass(b,0),.041f,black,5,7);
    }
    m.box({-.05f,.315f,0},{1.81f,.258f,1.64f},black);
    m.box({-.782f,.58f,0},{.179f,.51f,1.51f},black);
    m.box({.61f,.648f,0},{.272f,.335f,1.47f},black);
    m.box({-.09f,.59f,0},{1.23f,.249f,.192f},0x252427);
    // Mirror, console and rear shell.
    m.beam({.326f,1.237f,0},{.261f,1.159f,0},.008f,black,5,8);
    m.box({.255f,1.152f,0},{.026f,.059f,.208f},black);
    m.box({.241f,1.152f,0},{.006f,.049f,.201f},0x617175,2);
    m.box({.228f,.733f,0},{.208f,.012f,.122f},0x9b8a75,5);
    m.beam({.22f,.725f,0},{.201f,.792f,0},.015f,chrome,5,9);
    m.ell({.201f,.789f,0},{.027f,.021f,.021f},black,0,9,6);

    // Tapered volumes of revolution. Smooth normals follow the radius profile.
    auto loft=[&](V start,V end,std::initializer_list<float> size,C color,int mat,int steps=14){
        V d=norm(end-start),x=norm(cross(d,{0,0,1})),z=cross(x,d);
        int n=int(size.size());auto r=size.begin();
        auto put=[&](int i,int j){
            float angle=i*(2*PI/steps);
            V a=x*cosf(angle)+z*sinf(angle);
            int k=std::max(0,j-1),l=std::min(n-1,j+1);
            float slope=(r[l]-r[k])*(n-1)/((l-k)*len(end-start));
            m.vertex(mix(start,end,float(j)/(n-1))+a*r[j],norm(a-d*slope),color,mat);
        };
        for(int i=0;i<steps;i++)for(int j=1;j<n;j++){
            put(i,j-1);put(i+1,j-1);put(i,j);put(i,j);put(i+1,j-1);put(i+1,j);
        }
    };
    auto line=[&](V a,V b,float r,C c,int mat=0){m.beam(a,b,r,c,mat,6);};
    // Hand-stitched leather, sprung seat squabs and brushed chrome roll hoops.
    auto signedPower=[](float v){return copysignf(powf(fabsf(v),.57f),v);};
    for(float s:{-1.f,1.f}){
        float row=.411f*s;
        m.beam(glass(s,0),glass(s,1),.046f,enamel,7,10);
        m.box({-.066f,.625f,.773f*s},{1.64f,.405f,.109f},black);
        m.ell({-.14f,.486f,row},{.329f,.10f,.261f},leather,10,18,10);
        m.ell({-.461f,.738f,row},{.119f,.315f,.257f},leather,10,22,13);
        for(int i=-3;i<=3;i++){
            float d=.048f*i;
            m.ell({-.367f-.026f*abs(i)*.33f,.741f,row+d},{.026f,.197f,.026f},0x73432c,10,10,7);
        }
        auto headrest=[&](float a,float b){
            float A=signedPower(cosf(b)*cosf(a)),B=signedPower(sinf(b)),C=signedPower(cosf(b)*sinf(a));
            return V(-.504f+.072f*A-.013f*B,1.071f+.115f*B,row+.133f*C*(1-.106f*B));
        };
        auto rv=[&](int i,int j){
            float a=2*PI*i/28,b=PI*(j/16.f-.5f);
            V p=headrest(a,b);
            V n=norm(cross(headrest(a,b+.017f)-headrest(a,b-.017f),headrest(a+.017f,b)-headrest(a-.017f,b)));
            if(j==0||j==16)n=V(0,j==0?-1:1,0);
            m.vertex(p,n,i>=8&&i<=19?0x734027:leather,10);
        };
        for(int i=0;i<28;i++)for(int j=0;j<16;j++){
            rv(i,j);rv(i,j+1);rv(i+1,j);rv(i+1,j);rv(i,j+1);rv(i+1,j+1);
        }
        for(float k:{-1.f,1.f}){
            m.ell({-.405f,.707f,row+k*.205f},{.11f,.229f,.065f},0x633721,10,16,9);
            m.beam({-.503f,.895f,row+k*.067f},{-.50f,1.039f,row+k*.067f},.011f,chrome,5,8);
            m.beam({-.647f,.823f,row+k*.15f},{-.647f,.978f,row+k*.15f},.024f,chrome,5,10);
            for(int i=0;i<7;i++){
                auto hoop=[&](int j){float a=j*PI/14;return V(-.647f,.978f+.047f*sinf(a),row+k*(.103f+.047f*cosf(a)));};
                line(hoop(i),hoop(i+1),.024f,chrome,5);
            }
            for(int i=0;i<24;i++){
                auto stitch=[&](float j){
                    float a=(j/24-.5f)*PI;
                    return headrest(k*1.88f,a)+V(-.0015f,.0009f*sinf(a),.001f*k);
                };
                line(stitch(i),stitch(i+1),.0022f,0x3e2117,10);
                line(stitch(i)+V(.006f,0,0),stitch(i+.64f)+V(.006f,0,0),.001f,0xc79c71,10);
            }
        }
        line({-.647f,1.025f,row-.103f},{-.647f,1.025f,row+.103f},.024f,chrome,5);
    }

    constexpr C skinTone=0xb67a54,shirt=0xcdbfa6;
    V head(-.207f,1.161f+.004f*sinf(t*2),-.405f+.009f*sinf(t*2.1f));
    V root(-.23f,.91f,-.406f);
    m.ell({-.232f,.787f,-.409f},{.151f,.262f,.236f},shirt,10,22,15);
    m.ell({-.237f,.945f,-.41f},{.131f,.095f,.241f},shirt,10,24,12);
    loft(root,head+V(-.022f,-.058f,0),{.083f,.084f,.068f,.065f,.069f,.064f},skinTone,0);
    loft({-.234f,.993f,-.405f},{-.228f,1.050f,-.405f},{.087f,.10f,.094f,.103f,.100f,.09f},0xb9aa92,10);
    for(int i=0;i<3;i++){
        V a(-.255f+.04f*i,1.007f,-.495f);
        m.tri(a,a+V(.059f,.017f,.004f),a+V(.064f,-.042f,-.062f),0xd8cbb1,10);
    }
    // An oval skull, tapered lower jaw, cheeks and bridge of the nose.
    float yaw=.033f*sinf(t*1.61f);
    auto face=[&](float x,float y,float z){return head+V(x*cosf(yaw)-z*sinf(yaw),y,z*cosf(yaw)+x*sinf(yaw));};
    m.ell(face(-.011f,.017f,0),{.11f,.121f,.088f},skinTone,0,26,19);
    m.ell(face(.042f,-.042f,0),{.066f,.078f,.074f},0xb77b58,0,22,13);
    m.ell(face(.067f,-.089f,0),{.038f,.031f,.051f},0xa66a49,0,15,9);
    m.ell(face(.100f,-.006f,0),{.023f,.039f,.017f},0xb47c59,0,13,8);
    m.ell(face(.11f,-.027f,0),{.019f,.012f,.018f},0xbe825b,0,12,7);
    m.ell(face(.1f,-.055f,0),{.013f,.006f,.038f},0x8e5240,0,12,6);
    for(float k:{-1.f,1.f}){
        m.ell(face(.046f,-.015f,k*.052f),{.043f,.038f,.024f},0xb77955,0,15,9);
        m.ell(face(.087f,.020f,k*.044f),{.022f,.029f,.046f},0x151512,2,16,10);
        m.ell(face(-.009f,-.006f,k*.088f),{.021f,.032f,.012f},0xc48762,0,14,10);
        m.ell(face(-.008f,-.005f,k*.098f),{.011f,.019f,.004f},0x935037,0,11,7);
        line(face(-.004f,.004f,k*.102f),face(-.012f,-.015f,k*.1f),.0044f,0xb07554);
        line(face(-.022f,.019f,k*.094f),face(.084f,.028f,k*.085f),.0046f,0x1f1712,5);
        line(face(.050f,.025f,k*.089f),face(.068f,.027f,k*.089f),.0033f,0xd5b681,5);
        line(face(.021f,.012f,k*.086f),face(.023f,-.022f,k*.083f),.0082f,0x33211b);
    }
    // Wind-combed hair follows an uneven hairline around the temple and nape.
    auto scalp=[&](float a,float v,float extra){
        float hairline=.09f+.68f*cosf(a)+.044f*sinf(5*a)+.028f*cosf(9*a);
        float b=mix(hairline,PI*.5f,v);
        float wave=.0023f*sinf(a*15+4*v)+.0017f*sinf(a*7-6*v);
        float w=cosf(b)*(1+wave*10);
        return face(-.019f+(.118f+extra)*cosf(a)*w-.009f*v,.016f+(.131f+extra)*sinf(b)+wave,
                    (.094f+extra)*sinf(a)*w);
    };
    for(int i=0;i<46;i++)for(int j=0;j<11;j++){
        float a=2*PI*i/46,b=2*PI*(i+1)/46,u=j/11.f,v=(j+1)/11.f;
        m.quad(scalp(a,u,0),scalp(b,u,0),scalp(b,v,0),scalp(a,v,0),j<3?0x281b15:0x30211b);
    }
    RNG hair(39452);
    for(int i=0;i<126;i++){
        float a=hair.f(0,2*PI),u=hair.f(.06f,.82f),q=hair.f(.42f,.87f);
        C c=tint(0x3b281e,hair.f(.52f,1.33f));
        float size=hair.f(.0021f,.005f);
        auto lock=[&](float f){
            float h=mix(u,-.033f,f),angle=a+q*f*sinf(a);
            return scalp(angle,h,size*(.24f+1.04f*sinf(f*PI)))+V(-.011f*f*f,0,.0029f*f*f*sinf(7*t+i));
        };
        for(int j=0;j<5;j++)line(lock(j*.2f),lock((j+1)*.2f),size*(1-j*.149f),c);
    }
    auto wheel=[](float a){return V(.24f-.053f*cosf(a),.864f+.144f*cosf(a),-.402f+.164f*sinf(a));};
    float turn=.11f*sinf((t-28.45f)*.939f);
    for(int i=0;i<40;i++)line(wheel(i*PI/20),wheel((i+1)*PI/20),.016f,black);
    line({.236f,.864f,-.402f},{.50f,.73f,-.402f},.047f,black,5);
    m.ell({.228f,.866f,-.402f},{.036f,.056f,.071f},black,0,16,9);
    for(int i=0;i<3;i++)line({.236f,.864f,-.402f},wheel(turn+PI*.5f+i*PI*.5f),.017f,chrome,5);
    for(float k:{-1.f,1.f}){
        float a=k*1.086f+turn;
        V shoulder(-.233f,.943f,-.408f+k*.175f),elbow(-.029f,.764f,-.409f+k*.212f);
        V base=wheel(a),axis=norm(wheel(a+.02f)-wheel(a-.02f))*k;
        V radial=norm(base-V(.24f,.864f,-.402f));
        V normal=norm(cross(axis,radial))*k;
        if(normal.x<0)normal=-normal;
        auto hand=[&](float x,float y,float z){return base+normal*x+axis*y+radial*z;};
        V wrist=hand(-.068f,.023f,.022f);
        m.ell(shoulder,{.101f,.085f,.088f},shirt,10,19,12);
        V hem=mix(shoulder,elbow,.79f);
        loft(shoulder-V(.034f,-.017f,0),hem,{.073f,.086f,.091f,.088f,.079f,.084f,.074f,.077f,.072f,.072f},shirt,10,16);
        V arm=norm(elbow-shoulder);
        loft(hem-arm*.028f,hem+arm*.007f,{.072f,.077f,.075f,.08f,.077f,.062f,.053f},0xb7ab93,10);
        loft(mix(shoulder,elbow,.57f),elbow,{.061f,.059f,.056f,.049f,.044f},skinTone,0);
        m.ell(elbow,{.049f,.046f,.049f},skinTone,0,14,9);
        loft(elbow,wrist,{.042f,.046f,.048f,.046f,.041f,.038f,.033f,.03f,.028f},skinTone,0);
        V fore=norm(wrist-elbow);
        if(k<0){
            loft(wrist-fore*.05f,wrist-fore*.027f,{.033f,.037f,.036f,.035f,.032f},0x2b241d,5);
            m.ell(wrist-fore*.038f+V(-.012f,.018f,-.023f),{.021f,.017f,.014f},0xb2a899,5,13,8);
        }
        m.ell(wrist,{.032f,.028f,.031f},skinTone,0,14,9);
        m.ell(hand(-.037f,.008f,.021f),{.042f,.039f,.032f},skinTone,0,16,11);
        for(int j=0;j<4;j++){
            float off=-.028f+j*.019f;
            float rad=.0097f-j*.00045f;
            V p=hand(-.024f,off,.035f),q=hand(.005f,off,.029f),b=hand(.026f,off+.002f,.014f),e=hand(.022f,off+.003f,-.006f);
            m.ell(p,{rad*1.21f,rad*1.24f,rad*1.29f},0xbe7f58,0,9,6);
            line(p,q,rad,skinTone);line(q,b,rad*.93f,0xb37550);line(b,e,rad*.89f,skinTone);
            for(V v:{q,b,e})m.ell(v,{rad,rad,rad},0xb77955,0,9,5);
        }
        V thumb=hand(-.033f,-.029f,-.008f),tip=hand(.001f,-.047f,-.021f);
        line(hand(-.044f,-.012f,.006f),thumb,.0155f,skinTone);line(thumb,tip,.012f,skinTone);
        m.ell(thumb,{.016f,.014f,.014f},0xb77855,0,11,7);
        m.ell(tip,{.012f,.012f,.012f},0xb77955,0,11,7);
    }
}
static void wheel(Mesh&m,float x,float s,float spin){
    V o(x,.347f,s*.796f);
    auto around=[&](float a,float r,float d){return o+V(sinf(a)*r,cosf(a)*r,d*s);};
    m.beam(o-V(0,0,.099f*s),o+V(0,0,.112f*s),.337f,black,0,32);
    m.beam(o+V(0,0,.07f*s),o+V(0,0,.121f*s),.27f,0x282729,5,32);
    m.beam(o+V(0,0,.090f*s),o+V(0,0,.122f*s),.211f,0x737272,5,24);
    m.beam(o+V(0,0,.121f*s),o+V(0,0,.147f*s),.058f,chrome,5,12);
    m.beam(o+V(0,0,.145f*s),o+V(0,0,.154f*s),.037f,black,5,10);
    m.ell(o+V(-.157f,0,.129f*s),{.045f,.096f,.02f},0xa12419,7,8,4);
    constexpr int seg=36;
    for(int i=0;i<seg;i++){
        float a=i*2*PI/seg,b=(i+1)*2*PI/seg;
        for(int k=0;k<4;k++){
            float R[]={.270f,.311f,.34f,.346f,.345f};
            float Z[]={.129f,.137f,.112f,.095f,-.076f};
            m.quad(around(a,R[k],Z[k]),around(a,R[k+1],Z[k+1]),around(b,R[k+1],Z[k+1]),around(b,R[k],Z[k]),0x19191b);
        }
        m.quad(around(a,.248f,.133f),around(a,.271f,.133f),around(b,.271f,.133f),around(b,.248f,.133f),chrome,5);
    }
    for(int i=0;i<5;i++){
        float a=i*2*PI/5+spin;
        for(int k:{-1,1}){
            float b=a+.179f*k;
            m.quad(around(a-.28f,.043f,.144f),around(a+.28f,.043f,.144f),around(b+.045f,.264f,.136f),around(b-.045f,.264f,.136f),chrome,5);
        }
        m.beam(around(a,.043f,.142f),around(a,.043f,.153f),.007f,black,5,5);
    }
}
} // coach
} // mulholland
inline void roadMotion(Mesh&m,float t){
    using namespace mulholland;
    size_t first=m.v.size();
    float x=carX(t),d=1.89f;
    V p=track(x,d),u=norm(track(x+.35f,d)-track(x-.35f,d));
    V w=norm(cross(u,V(.039f,1,.015f))),n=norm(cross(w,u));
    auto world=[&](V v){return u*v.x+n*v.y+w*v.z;};
    coach::shell(m);coach::cabin(m,t);
    for(float s:{-1.f,1.f})for(float j:{-1.f,1.f}){
        size_t start=m.v.size();coach::wheel(m,j*1.385f,s,travel(t)/.346f);
        if(j>0){
            float steer=atanf(slope(x+1.385f))-atanf(slope(x-1.385f));
            float co=cosf(steer),si=sinf(steer);
            V hub(1.385f,.347f,.796f*s);
            for(size_t i=start;i<m.v.size();i++){
                V off=m.v[i].p-hub;
                m.v[i].p=hub+V(off.x*co-off.z*si,off.y,off.z*co+off.x*si);
            }
        }
    }
    for(size_t i=first;i<m.v.size();i++){
        Vertex &v=m.v[i];
        v.p=p+world(v.p);
        auto val=[](unsigned k){return float(int((k&1023)^512)-512)/511.f;};
        V q=world(V(val(v.n),val(v.n>>10),val(v.n>>20)));
        v.n=(int(q.x*511)&1023)|((int(q.y*511)&1023)<<10)|((int(q.z*511)&1023)<<20);
    }
}
