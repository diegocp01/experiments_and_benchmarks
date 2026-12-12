#pragma once
#include "land.h"
#include "pines.h"

inline void forest(Model& m) {
    // Seed the forest on a jittered lattice. Intersect each site with the
    // actual terrain mesh so roots meet the steep ledges and the distant,
    // coarsely tessellated ground as well as the fine terrain near the summit.
    struct Site {
        float x,z,height=-1e4f,slope=1;
        unsigned material=Earth;
    };
    constexpr int cells=236;
    constexpr float pitch=3.18f,outerPitch=5.05f;
    constexpr float split=50.f;
    auto axis=[](float f){
        float x=f-.5f*cells;
        return x*pitch+copysignf(std::max(0.f,fabsf(x)-split)*(outerPitch-pitch),x);
    };
    std::vector<Site> sites(cells*cells);
    Rng jitter{8523};
    for(int j=0;j<cells;++j)for(int i=0;i<cells;++i){
        sites[j*cells+i]={axis(i+jitter(.06f,.94f)),axis(j+jitter(.06f,.94f))};
    }
    auto col=[](float x){
        float a=fabsf(x);
        float f=a<split*pitch?a/pitch:split+(a-split*pitch)/outerPitch;
        return std::clamp(int(copysignf(f,x)+.5f*cells),0,cells-1);
    };
    for(size_t t=0;t<m.tris.size();++t){
        unsigned mat=m.skin[t].mat;
        if(mat!=Rock&&mat!=Earth)continue;
        auto [a,b,c]=m.tris[t];
        V e=b-a,f=c-a,n=cross(e,f);
        if(fabsf(n.y)<1e-6f)continue;
        int x0=col(std::min({a.x,b.x,c.x})),x1=col(std::max({a.x,b.x,c.x}));
        int z0=col(std::min({a.z,b.z,c.z})),z1=col(std::max({a.z,b.z,c.z}));
        float inv=-1.f/n.y;
        for(int j=z0;j<=z1;++j)for(int i=x0;i<=x1;++i){
            auto& s=sites[j*cells+i];
            float u=((s.x-a.x)*f.z-(s.z-a.z)*f.x)*inv;
            float v=(e.x*(s.z-a.z)-e.z*(s.x-a.x))*inv;
            if(u<0||v<0||u+v>1)continue;
            float y=a.y+u*e.y+v*f.y;
            if(y<=s.height)continue;
            s.height=y;s.slope=fabsf(n.y)/len(n);s.material=mat;
        }
    }
    auto plant=[&](V root,float height,int lod,unsigned seed,float tint=1.f){
        root.y-=std::min(.33f,.035f*height);
        pines::tree(root,height,seed,lod,[&](V a,V b,V c,V color,int mat){
            m.tri(a,b,c,color*tint,mat);
        });
    };
    // The pair of old pines on either side of the initial overlook.
    struct OldPine { float x,z,h; unsigned seed; };
    constexpr OldPine old[]={{-43,91,22,2619951079u},{-49,87,20,2619970322u},
                             {-19,99,21,2619989565u},{-15,94,18,2620008808u}};
    for(auto o:old)plant({o.x,ground(o.x,o.z)-.12f,o.z},o.h,-1,o.seed);
    for(size_t i=0;i<sites.size();++i){
        const Site& s=sites[i];
        Rng r{hash32(34735u+i)};
        float x=s.x,z=s.z,y=s.height;
        float radius=sqrtf(x*x+sq(z+26.f));
        if(y < -200.f)continue;
        float d=sqrtf(sq(x+42)+sq(z-122));
        bool conflict=false;
        if(d<52)for(auto o:old)if(sq(x-o.x)+sq(z-o.z)<sq(3.05f))conflict=true;
        if(conflict)continue;
        float wet=fbm({x*.028f,1,z*.028f},4);
        float stand=fbm({x*.092f,9,z*.092f},3);
        // Keep the loose central talus bare. Gnarled, stunted trees cling
        // to pockets in the outcrops, mostly at the sides and on the back.
        float edge=sq(x/53.f)+sq((z+4)/49.f)+.17f*stand;
        if(z>-14&&edge<.96f)continue;
        float height=0,tint=1;
        int lod=3;
        if(s.material==Rock) {
            if(fabsf(x)<38&&z>-29)continue;
            float cover=smooth(.36f,.81f,s.slope)*(.3f+.42f*wet+.21f*stand);
            if(y>33)cover*=.48f;
            if(y>52)cover*=.68f;
            if(r()>cover)continue;
            height=r(3.1f,8.5f)*(1-.56f*smooth(14,53,y));
            tint=r(.85f,1.18f);
            lod=r()<.18f?1:2;
        } else {
            float cover=.69f+.31f*smooth(-.82f,.34f,wet)+.11f*stand;
            if(wet<-.76f)cover*=.27f;
            if(d<45)cover=1;
            // Young trees fill the gaps around older, bare lower trunks.
            if((d<34 || (radius<117&&r()<.19f))&&edge>1.2f){
                float a=r(0,2*kPi);
                float u=x+1.25f*sinf(a),v=z+1.25f*cosf(a);
                float h=r(2.7f,6.7f);
                plant({u,ground(u,v)-.18f,v},h,2,hash32(i+731),r(.75f,.96f));
            }
            if(r()>cover)continue;
            height=r(7.4f,16.f)+wet*2.9f+stand*1.6f+4*smooth(165,290,radius);
            if(r()<.15f)height*=r(.43f,.83f);
            height*=1.f-.32f*smooth(3,28,y);
            if(z>-6)height*=.52f+.48f*smooth(.96f,1.58f,edge);
            tint=r(.76f,1.24f)*(1+.12f*stand);
            if(radius<r(118,163)||d<62)lod=2;
            if(d<29||(d<47&&r()<.17f))lod=1;
            if(d<42) {
                float lateral=fabsf((x+42)*.942f+(z-122)*.335f);
                float cap=15.7f+smooth(.11f,.53f,lateral/std::max(d,1.f))*2.7f+r(-.6f,.9f);
                height=std::min(height,cap-y);
                if(d<35&&height+y>15.4f&&lateral<d*.55f)lod=0;
            }
        }
        if(height<=1.f)continue;
        unsigned seed=hash32(i+1621u);
        if(s.material==Rock){
            // Wind-stunted trees on the granite take a wider, bent form.
            // Sink the trunk into its pocket and splay out low growth at the base.
            V root(x,y-.14f*height,z);
            V lean{r(-.18f,.04f),0,r(-.14f,.11f)};
            auto bend=[&](V p){
                float u=(p.y-root.y)/height;
                return root+(p-root)*V(1.33f,1,1.33f)+lean*(u*(1.8f-u)*height);
            };
            pines::tree(root,height,seed,lod,[&](V a,V b,V c,V color,int mat){
                m.tri(bend(a),bend(b),bend(c),color*tint,mat);
            });
            if(r()>.38f){
                lean=V{r(-.8f,.73f),0,r(-.64f,.59f)};
                pines::tree(root,height*r(.39f,.68f),seed^0xe7bac8u,2,[&](V a,V b,V c,V color,int mat){
                    m.tri(bend(a),bend(b),bend(c),color*.85f,mat);
                });
            }
        }else plant({x,y,z},height,lod,seed,tint);
    }
}
