#pragma once
#include "land.h"
#include "portraits.h"
#include "pediment.h"
#include "forest.h"
#include "bvh.h"
#include "canopy.h"
#include <chrono>
#include <dispatch/dispatch.h>
#include <bit>
#include "air.h"
#include "granite.h"
inline double seconds(){return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();}
struct Camera {
    V eye,forward,right,up;
    float lens;
    Camera(V e,V target,float fov):eye(e),forward(norm(target-e)),
        right(norm(cross(forward,V(0,1,0)))),up(cross(right,forward)),lens(tanf(fov*kPi/360)){}
    V ray(float sx,float sy)const{return norm(forward+(right*sx+up*sy)*lens);}
};
inline uint32_t channel(float v){
    float x=std::max(0.f,v*.74f);
    float y=x*(2.51f*x+.03f)/(x*(2.43f*x+.59f)+.14f);
    return (uint32_t)(255.f*sqrtf(clamp01(y))+.5f);
}
inline uint32_t displayColor(V c){
    // Daylight-balanced film response with a cooler toe.
    float luma=dot(c,V(.25f,.64f,.11f));
    c=mix(c,V(luma),.064f);
    c=c*V(1.04f,1.01f,.989f)+V(.004f,.008f,.014f)*(1-clamp01(luma*3));
    return 0xff000000u|(channel(c.x)<<16)|(channel(c.y)<<8)|channel(c.z);
}
template<typename F>
inline void parallel(size_t n,F&& f){
    dispatch_apply_f(n,dispatch_get_global_queue(QOS_CLASS_USER_INTERACTIVE,0),&f,
        +[](void* p,size_t i){(*static_cast<std::remove_reference_t<F>*>(p))(int(i));});
}
struct Scene {
    Model m;
    BVH bvh;
    Canopy canopy;
    V sun=norm(V(-.682f,.348f,.668f));
    void init(){
        double t=seconds();
        m.reserve(8300000);
        landscape(m); crags(m); pediment(m); portraits::carve(m); forest(m);canopy.build(m);
        fprintf(stderr,"%zu triangles, mesh %.2fs\n",m.tris.size(),seconds()-t);
        t=seconds();bvh.build(m.tris);
        fprintf(stderr,"BVH %.2fs\n",seconds()-t);
        t=seconds();air::init(sun);granite::init();
        fprintf(stderr,"Sky and granite %.2fs\n",seconds()-t);
    }
    V shade(V o,V d,int quality,unsigned seed,float pixel)const{
        Hit h=bvh.trace(o,d);
        if(h.id<0)return air::sky(d,o);
        auto& s=m.skin[h.id];
        auto& t=m.tris[h.id];
        V p=o+d*h.t;
        V g=norm(cross(t.b-t.a,t.c-t.a));
        if(dot(g,d)>0)g=-g;
        V n=g;
        if(s.normal[0]){
            V un=norm(decode(s.normal[0])*(1-h.u-h.v)+decode(s.normal[1])*h.u+decode(s.normal[2])*h.v);
            if(dot(un,g)<0)un=-un;
            n=norm(mix(un,g,s.mat==Rock?.41f:.04f));
        }
        V color=s.tint;
        if(s.mat!=Pine&&s.mat!=Wood)granite::apply(p,h.t*pixel,s.mat,n,color,!quality);
        Rng rng{seed};
        V solar=sun;
        if(quality){
            float angle=rng()*2*kPi, l=sqrtf(rng())*.0068f;
            V u=norm(cross(sun,V(0,1,0))),v=cross(u,sun);
            solar+=(u*cosf(angle)+v*sinf(angle))*l;
        }
        float light=dot(n,solar);
        if(s.mat==Pine)light=.15f+.58f*fabsf(light);
        V offset=p+g*.005f;
        if(light>0&&bvh.occluded(offset,solar,.003f,220.f))light=0;
        V amb=mix(V(.124f,.097f,.079f),V(.275f,.383f,.566f),.5f+.5f*n.y);
        if(quality>0){
            V sum;
            float a=2*kPi*rng(),x0=rng();
            // Cosine-weighted diffuse sky visibility plus warm reflected light
            // from nearby exposed stone. Rotate the pattern each sample.
            for(int i=0;i<quality;i++){
                float x=(i+x0)*(2.f/quality)-1,rad=sqrtf(std::max(0.f,1-x*x));
                V hemi=norm(n+V(rad*cosf(a),x,rad*sinf(a)));
                Hit q=bvh.trace(offset,hemi,.006f,19.f);
                if(q.id<0)sum+=amb;
                else{
                    auto& tri=m.tris[q.id];
                    V bn=norm(cross(tri.b-tri.a,tri.c-tri.a));
                    if(dot(bn,hemi)>0)bn=-bn;
                    V p2=offset+hemi*q.t+bn*.006f;
                    float b=dot(bn,sun);
                    if(b>0 && !bvh.occluded(p2,sun,.003f,154.f)){
                        sum+=m.skin[q.id].tint*V(.52f,.334f,.162f)*b+amb*.123f;
                    }else sum+=amb*(.082f+.45f*smooth(.2f,19.f,q.t));
                }
                a+=2.399963f;
            }
            amb=sum/float(quality);
        } else amb*=.77f;
        if(s.mat==Pine)amb+=V(.037f,.054f,.034f);
        V c=color*(amb+V(1.92f,1.16f,.546f)*std::max(0.f,light));
        return air::haze(d,h.t,c);
    }
    void render(const Camera& cam,int w,int h,uint32_t* out,int q=0,int sample=0,const std::atomic<int>* version=nullptr,int ticket=0,V* history=nullptr)const{
        const float px=2*cam.lens/h;
        // A small thin-lens pupil keeps the granite plane in focus, while
        // near branches soften. Stop down when viewing chisel detail.
        float focus=q?bvh.trace(cam.eye,cam.forward,.05f,380.f).t:0.f;
        float pupil=.0036f+.029f*smooth(10.f,110.f,focus);
        float angle=2.39996f*sample;
        float radius=pupil*sqrtf((sample%10+.5f)*.1f);
        V offset=q?(cam.right*cosf(angle)+cam.up*sinf(angle))*radius:V{};
        // Stratified subpixel integration. Two irrational strides distribute the
        // first few samples and keep the final pass deterministic on reset.
        auto fract=[](float a){return a-floorf(a);};
        parallel((h+3)/4,[&](int block){
            if(version&&version->load()!=ticket)return;
            for(int y=block*4;y<std::min(h,block*4+4);y++)for(int x=0;x<w;x++){
                int i=y*w+x;
                float jx=q?fract(unif(i+3397u)+sample*.754877666f)-.5f:0;
                float jy=q?fract(unif(i+78797u)+sample*.569840296f)-.5f:0;
                float u=(2*(x+jx)+1-w)/float(h),v=(h-2*(y+jy)-1)/float(h);
                V ray=cam.ray(u,v);
                if(q)ray=norm(ray-offset*(dot(cam.forward,ray)/focus));
                V col=shade(cam.eye+offset,ray,q,hash32(i+sample*314159u),px);
                if(history){if(sample)col=mix(history[i],col,1.f/(sample+1));history[i]=col;}
                out[i]=displayColor(col*(1-.218f*clamp01(.72f*sq(u*h/w)+sq(v)*.71f)));
            }
        });
    }
};
