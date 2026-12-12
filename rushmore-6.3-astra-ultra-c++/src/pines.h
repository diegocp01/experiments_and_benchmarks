#pragma once
#include "core.h"

// Dimensions are fractions of total height. Each whorl gets different exposure,
// and branches share the trunk's bend, even in the distant silhouettes.
namespace pines {
struct Seed {
    uint32_t s;
    unsigned bits() {
        s ^= s<<13;
        s ^= s>>17;
        s ^= s<<5;
        return s;
    }
    float unit() { return float(bits()>>8)*(1.f/16777216.f); }
    float range(float lo,float hi) { return lo + unit()*(hi-lo); }
};
inline V radial(float a){return {cosf(a),0,sinf(a)};}

template<class Emit>
void tree(V base,float height,unsigned seed,int lod,Emit&& emit) {
    bool hero=lod<0;
    if(hero)lod=0;
    constexpr float tau=6.28318530718f;
    constexpr V up(0,1,0);
    Seed rng{seed*0x1f123bb5u+0x793d4305u};
    if (!rng.s) rng.s=1;
    rng.bits();
    auto wood=[&](V a,V b,V c,V color) {
        emit(base+a*height,base+b*height,base+c*height,color,4);
    };
    auto leaves=[&](V a,V b,V c,V color) {
        emit(base+a*height,base+b*height,base+c*height,color,3);
    };
    float a0=tau*rng.unit();
    V lean=radial(a0)*rng.range(.003f,.055f);
    V bow=radial(tau*rng.unit())*rng.range(.002f,.014f);
    auto stem=[&](float t) {
        return lean*(t*(.65f+.35f*t))+up*t+bow*sinf(t*5.1f);
    };
    float crown=rng.range(.25f,.48f);
    float width=rng.range(.145f,.21f);
    float radius=rng.range(.010f,.018f);
    V needles=mix(V(.022f,.055f,.037f),V(.060f,.102f,.045f),rng.unit())*rng.range(.83f,1.14f);
    V bark=mix(V(.045f,.027f,.016f),V(.155f,.070f,.027f),rng.unit());
    auto girth=[&](float t){return radius*(1-.84f*t-.13f*t*t);};

    if(lod>=3) {
        // Tiny silhouettes, with a central mass and staggered radial boughs.
        V p=stem(-.03f),q=stem(crown+.24f);
        for(int i=0;i<3;++i) wood(p+radial(a0+i*tau/3)*radius,p+radial(a0+(i+1)*tau/3)*radius,q,bark);
        for(int i=0;i<4;++i) {
            float a=a0+i*tau/4;
            V ctr=stem(crown+.11f);
            V r=ctr+radial(a)*width*.77f;
            V s=ctr+radial(a+tau/4)*width*.77f;
            leaves(r,s,stem(.99f),needles*rng.range(.42f,.76f));
            leaves(r,stem(crown-.01f),s,needles*.5f);
        }
        for(int i=0;i<13;++i) {
            float t=i/13.f,u=crown+(.96f-crown)*t;
            V dir=radial(a0+i*2.4f),side=cross(up,dir);
            float span=width*(1.f-.61f*t*t)*rng.range(.78f,1.19f);
            V tip=stem(u+(1-t)*rng.range(-.02f,.061f))+dir*span;
            leaves(stem(u-.053f)-side*span*.39f,tip,
                   stem(u+.17f-.07f*t)+side*span*.72f,needles*rng.range(.73f,1.24f));
        }
        return;
    }

    Seed trunk{rng.bits()};
    int sides=lod==0?12:lod==1?5:3;
    int sections=lod==0?15:lod==1?6:3;
    V ring[12];
    float plate[12];
    for(int i=0;i<sides;++i) plate[i]=trunk.range(.70f,1.20f);
    for(int j=0;j<=sections;++j) {
        float t=j==0?-.034f:float(j)/sections;
        V prev[12];
        for(int i=0;i<sides;++i) {
            if(j) prev[i]=ring[i];
            float r=girth(t)*trunk.range(.91f,1.12f)*(j?1.f:1.5f);
            ring[i]=stem(t)+radial(a0+i*tau/sides+.061f*j)*r;
        }
        if(j) for(int i=0;i<sides;++i) {
            int k=(i+1)%sides;
            V color=bark*(plate[i]*trunk.range(.71f,1.17f)*(1-.5f*t));
            wood(prev[i],ring[i],prev[k],color);
            wood(ring[i],ring[k],prev[k],color*trunk.range(.81f,1.19f));
            // Long dark fissures in orange-brown bark.
            if(lod==0 && j<=9) {
                float f=trunk.range(.02f,.6f);
                V off=radial(a0+(i+.5f)*tau/sides+.061f*j)*.0003f;
                wood(mix(prev[i],prev[k],f)+off,mix(prev[i],prev[k],f+.19f)+off,
                     mix(ring[i],ring[k],f+.14f)+off,color*.31f);
            }
        }
    }
    if(lod==0) {
        for(int j=0;j<19;++j) {
            float t=trunk.range(.07f,crown+.07f);
            V r=radial(a0+j*2.4f),side=cross(up,r);
            V a=stem(t),b=a+(r+up*trunk.range(-.45f,.48f))*trunk.range(.019f,.072f);
            V c=b+(r+side*trunk.range(-.8f,.8f)+up*trunk.range(-.55f,.45f))*trunk.range(.004f,.04f);
            float thick=trunk.range(.0013f,.0045f);
            V col=bark*trunk.range(.43f,.83f);
            for(int i=0;i<2;++i) {
                V axis=(i?side:up)*thick;
                wood(a-axis,a+axis,b+axis*.34f,col);
                wood(a-axis,b+axis*.34f,b-axis*.34f,col);
                wood(b-axis*.34f,b+axis*.34f,c,col);
            }
            V fork=mix(a,b,trunk.range(.55f,.89f));
            V twig=fork+up*trunk.range(-.007f,.021f)+side*trunk.range(-.023f,.023f)+r*.011f;
            wood(fork-r*.001f,fork+r*.001f,twig,col);
            wood(fork-up*.001f,fork+up*.001f,twig,col);
        }
    }

    int levels=11+int(rng.bits()%3);
    float angle=a0;
    for(int j=0;j<levels;++j) {
        float t=(j+rng.range(-.22f,.22f))/levels;
        float y=crown+t*(.986f-crown);
        angle+=rng.range(1.6f,3.6f);
        int count=3+int(rng.bits()%3);
        float spread=width*std::sqrt(1.f-t*t)*(.9f+.18f*t-.46f*t*t)*rng.range(.85f,1.18f);
        for(int k=0;k<count;++k) {
            Seed b{rng.bits()};
            if(b.unit()<.16f-.14f*t) continue;
            float a=angle+(k+b.range(-.23f,.23f))*tau/count;
            V az=radial(a),lat=cross(up,az);
            float reach=spread*b.range(.56f,1.16f);
            float bend=b.range(-.31f,.31f);
            float rise=b.range(-.24f,.18f)+.45f*t;
            float hook=b.range(.10f,.26f);
            float h=y+b.range(-.011f,.011f);
            int segment=std::clamp(int(h*sections),0,sections-1);
            float lo=segment?float(segment)/sections:-.034f,hi=float(segment+1)/sections;
            V root=mix(stem(lo),stem(hi),(h-lo)/(hi-lo));
            auto axis=[&](float f) {
                return root+(az+up*(rise+hook*(f-.33f))+lat*(bend*f))*reach*f;
            };
            float thick=.0038f*(1-.68f*t)*b.range(.75f,1.35f);
            V color=needles*b.range(.67f,1.32f)*(.82f+.32f*t);
            V point=axis(1);
            if(lod==2) {
                V outer=point+up*b.range(.012f,.04f);
                V left=axis(.71f)+lat*(reach*.39f+.009f)+up*b.range(-.012f,.038f);
                V right=axis(.61f)-lat*(reach*.35f+.023f)+up*b.range(-.014f,.034f);
                leaves(root,left,outer,color);
                leaves(root,outer,right,color*.78f);
                leaves(root,axis(.64f)+up*.056f,point-up*.013f,color*.85f);
                if(b.unit()<.68f) leaves(left,right,point-up*.019f,color*.66f);
                continue;
            }
            int segments=lod==0?4:2;
            V woodColor=bark*b.range(.42f,.81f);
            for(int s=0;s<segments;++s) {
                float u=float(s)/segments,v=float(s+1)/segments;
                V p=axis(u),q=axis(v);
                float r=thick*(1-.9f*u),rr=thick*(1-.9f*v);
                if(lod==0) {
                    for(int i=0;i<3;++i) {
                        float aa=i*tau/3,bb=(i+1)*tau/3;
                        V m=up*cosf(aa)+lat*sinf(aa),n=up*cosf(bb)+lat*sinf(bb);
                        wood(p+m*r,p+n*r,q+n*rr,woodColor);
                        wood(p+m*r,q+n*rr,q+m*rr,woodColor);
                    }
                } else wood(p+up*r,p-up*r,q,woodColor);
            }
            int forks=6+int(b.bits()%4);
            float live=b.range(.16f,.42f);
            for(int l=0;l<=forks;++l) {
                float f=live+(1-live)*((l+b.range(-.21f,.21f))/forks);
                float sign=l%2?-1.f:1.f;
                V twig=axis(f);
                V dir=norm(az*b.range(.44f,1.08f)+lat*sign+up*b.range(-.27f,.45f));
                V target=twig+dir*((1.14f-f)*reach*b.range(.43f,.79f)+.008f);
                if(l==forks) {
                    dir=norm(az+up*(rise+hook)+lat*bend);
                    twig=axis(.82f);
                    target=point;
                }
                float size=(.025f+.064f*reach)*b.range(.74f,1.27f);
                V leafy=color*b.range(.73f,1.26f);
                V lateral=norm(cross(up,dir));
                if(lod==1) {
                    V tip=target+(dir+up*b.range(.12f,.91f))*size;
                    V m=mix(twig,tip,.63f);
                    V w=lateral*size*.60f;
                    V apex=m+up*size*b.range(.63f,1.11f);
                    leaves(twig,m+w+up*size*.17f,tip,leafy*.83f);
                    leaves(twig,tip,m-w-up*size*.11f,leafy*.69f);
                    leaves(twig,apex,tip-up*size*.32f,leafy);
                    leaves(m+w*.24f,m-w*.29f,tip+up*size*.63f,leafy*1.10f);
                    if(l%2) leaves(m-w*.28f,m+w*.31f,apex+lateral*size*.78f,leafy*1.22f);
                    continue;
                }
                wood(twig+up*.0015f,twig-up*.0015f,target,woodColor);
                wood(twig+lateral*.0015f,twig-lateral*.0015f,target,woodColor);
                // Cluster of ascending terminal shoots on each lateral fork.
                // Each brush has dark interior foliage and splayed sunlit tips.
                V heel=mix(twig,target,.71f);
                for(int shoot=0;shoot<3;++shoot) {
                    float side=shoot==0?0.f:shoot==1?-1.f:1.f;
                    V d=norm(dir*b.range(.45f,.95f)+lateral*side+up*b.range(.28f,1.17f));
                    V start=shoot?heel:target;
                    V tip=start+d*size*(shoot?.72f:1.f);
                    V across=norm(cross(up,d)),along=cross(across,d);
                    V mid=mix(start,tip,.55f);
                    float spanScale=hero?.47f:1.f;
                    V w=across*(size*.16f*spanScale);
                    leaves(start-w,tip,start+w,leafy*.59f);
                    leaves(heel,mid+along*size*(.17f*spanScale),tip-along*size*(.11f*spanScale),leafy*.79f);
                    if(hero){
                        Seed twigSeed{b.s};
                        // The closest four trees have individual sprays attached
                        // along the shoots, tapered from older to newer growth.
                        for(int bundle=0;bundle<34;++bundle){
                            float theta=bundle*2.398f+twigSeed.range(-.34f,.34f);
                            float t=twigSeed.range(.018f,.965f);
                            V from=mix(start,tip,t);
                            V out=across*cosf(theta)+along*sinf(theta);
                            V side=along*cosf(theta)-across*sinf(theta);
                            float radius=size*twigSeed.range(.27f,.53f)*(1-.38f*t);
                            V stem=out*(radius*twigSeed.range(.45f,.89f))+d*(radius*twigSeed.range(.44f,1.13f));
                            V col=leafy*twigSeed.range(.77f,1.31f)*(.71f+.39f*t);
                            for(int tooth=-1;tooth<=1;tooth++){
                                V span=(side+out*twigSeed.range(-.79f,.79f))*(size*twigSeed.range(.005f,.016f));
                                V to=from+stem*twigSeed.range(.84f,1.21f)+side*(radius*tooth*twigSeed.range(.13f,.46f));
                                leaves(from-span,from+span,to,col*twigSeed.range(.81f,1.4f));
                            }
                        }
                    }
                    for(int needle=0;needle<9;++needle) {
                        float theta=needle*2.4f+b.range(-.44f,.44f);
                        V out=across*cosf(theta)+along*sinf(theta);
                        V normal=along*cosf(theta)-across*sinf(theta);
                        V from=mix(start,tip,b.range(.01f,.8f));
                        V to=from+(out*b.range(.26f,.67f)+d*b.range(.17f,.62f))*size;
                        V span=normal*(size*b.range(.042f,.126f)*spanScale);
                        leaves(from-span,from+span,to,leafy*b.range(.63f,1.44f));
                    }
                }
            }
        }
    }
    // A narrow leader, often noticeably above its final whorl.
    for(int i=0;i<(lod==2?5:lod==1?16:55);++i) {
        float f=rng.unit();
        V ray=radial(a0+i*2.4f),side=cross(up,ray);
        V p=stem(.92f+.071f*f);
        float r=lod==2?.017f:lod==1?.008f:.0034f;
        leaves(p-side*r,p+side*r,p+ray*(.026f-.02f*f)+up*.022f,needles*rng.range(.81f,1.44f));
    }
}
}
