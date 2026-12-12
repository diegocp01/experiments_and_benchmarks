#pragma once
#include "render.h"

// Distances and the saved orbit are independent of the window's pixel scale.
struct Orbit {
    static constexpr V center{0,42,4};
    static constexpr V start{-42,19,122};
    static constexpr float nearLimit=2.65f, farLimit=310.f;
    float az=atan2f(start.x,start.z-center.z),el=asinf((start.y-center.y)/len(start-center));
    float dist=len(start-center), goal=dist,anchor=dist;
    V focus=center,anchorPoint=center;
    float home=len(start-center);
    V axis()const{return V(sinf(az)*cosf(el),sinf(el),cosf(az)*cosf(el));}
    V target()const{
        if(dist>anchor)return mix(anchorPoint,center,smooth(anchor,std::max(home,anchor+.1f),dist));
        return mix(focus,anchorPoint,powf(clamp01((dist-nearLimit)/(anchor-nearLimit+.0001f)),1.35f));
    }
    static float lens(float distance){return 25.5f+7.5f*smooth(8,115,distance);}
    Camera camera(const Scene& scene)const{
        V a=axis(),pivot=target();
        auto solid=[&](int id){
            unsigned mat=scene.m.skin[id].mat;
            return mat!=Earth&&mat!=Pine&&mat!=Wood;
        };
        // The rear of the granite body is much deeper than the relief. Ease
        // around it with a wider orbit. The near limit is solved on the mesh.
        float rear=smooth(.91f,-.84f,a.z);
        float radius=dist+rear*91.f*smooth(0,138,dist);
        V offset=a*radius;
        offset.y+=68*smooth(home,farLimit,dist)+rear*23.f*smooth(0,146,dist);
        a=norm(offset);
        float r=scene.bvh.clearance(pivot,a,len(offset),solid);
        V eye=pivot+a*r;
        for(int pass=0;pass<12;pass++){
            float y=std::max(ground(eye.x,eye.z)+3.8f,scene.canopy.altitude(eye.x,eye.z));
            y=std::max(y,9.f+6.f*rear+17.f*smooth(126,245,dist));
            if(eye.y>=y)break;
            eye.y=y+.03f;
            V dir=norm(eye-pivot);
            float d=len(eye-pivot);
            float limit=scene.bvh.clearance(pivot,dir,d,solid);
            if(limit<=d)break;
            eye=pivot+dir*limit;
        }
        return Camera(eye,pivot,lens(dist));
    }
    void grab(const Scene& scene,float u,float v){
        auto c=camera(scene);
        V dir=c.ray(u,v);
        auto h=scene.bvh.trace(c.eye,dir);
        if(h.id<0)return;
        V p=c.eye+dir*h.t;
        unsigned material=scene.m.skin[h.id].mat;
        if(material==Pine||material==Wood||material==Earth||fabsf(p.x)>99||p.y<4||fabsf(p.z+29)>100)return;
        anchorPoint=target();
        focus=p;anchor=dist;
    }
    void scroll(const Scene& scene,float delta,float u,float v){
        if(delta>0&&dist>nearLimit+.1f&&fabsf(goal-dist)<.004f*dist)grab(scene,u,v);
        goal=std::clamp(goal*expf(-delta),nearLimit,farLimit);
    }
    bool advance(float dt){
        if(goal==dist)return false;
        dist=expf(mix(logf(dist),logf(goal),1-expf(-dt*19)));
        if(fabsf(dist-goal)<.00045f*dist)dist=goal;
        return true;
    }
    void drag(float dx,float dy,float h){
        float factor=(.55f+1.74f*smooth(3,87,dist))/h;
        az-=dx*factor;
        el=std::clamp(el+dy*factor,-.42f,1.24f);
    }
};
