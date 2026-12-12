#include "controls.h"
#include "resolution.h"
#include <cstdio>
#include <cstring>
#include <cstdlib>
#include <numeric>

static void expect(bool ok,const char* message) {
    if(!ok){fprintf(stderr,"Failed: %s\n",message);std::exit(1);}
}
static bool stoneSurface(int mat){
    return mat!=Pine&&mat!=Wood&&mat!=Earth;
}
static void clearance(const Scene& scene,bool full){
    int outside=0,penetrations=0,total=0;
    float lowest=1e5f;
    int samples=full?180:16,tilts=full?20:5;
    for(int focus=0;focus<9;focus++){
        Orbit o;
        if(focus)o.grab(scene,(focus-4)*.25f,.30f);
        for(float dist:{Orbit::nearLimit,10.f,25.f,45.f,65.f,90.f,127.f,195.f,Orbit::farLimit}){
            o.dist=dist;
            for(int i=0;i<samples;i++)for(int j=0;j<tilts;j++){
                o.az=i*2*kPi/samples;
                o.el=-.42f+j*1.66f/(tilts-1);
                Camera c=o.camera(scene);
                ++total;
                float altitude=c.eye.y-ground(c.eye.x,c.eye.z);
                lowest=std::min(lowest,altitude);
                float t=.005f;
                for(int k=0;k<140;k++){
                    Hit hit=scene.bvh.trace(c.eye,-c.forward,t,190.f);
                    if(hit.id<0)break;
                    if(stoneSurface(scene.m.skin[hit.id].mat)){++outside;break;}
                    t=hit.t+.008f;
                }
                for(V dir:{c.forward,c.right,-c.right,c.up,-c.up}){
                    Hit hit=scene.bvh.trace(c.eye,dir,.001f,.20f);
                    if(hit.id>=0){
                        if(penetrations<4)fprintf(stderr,"Close to material %u at %.2f %.2f %.2f\n",
                          scene.m.skin[hit.id].mat,c.eye.x,c.eye.y,c.eye.z);
                        ++penetrations;break;
                    }
                }
            }
        }
    }
    printf("%d poses: minimum altitude %.2f m, outward rock hits %d, near hits %d\n",total,lowest,outside,penetrations);
    expect(lowest>3.79f && outside==0 && penetrations==0,"camera clearance");
}
int main(int argc,char** argv){
    std::setvbuf(stdout,nullptr,_IOLBF,0);
    Scene scene;scene.init();
    Orbit o;
    Camera initial=o.camera(scene);
    expect(len(initial.eye-Orbit::start)<.001f,"opening position");
    for(const auto& p:portraits::sitters){
        V aim=p.place(p.front(.31f,-1.15f));
        V ray=norm(aim-initial.eye);
        float scale=initial.lens*dot(initial.forward,ray);
        float u=dot(ray,initial.right)/scale,v=dot(ray,initial.up)/scale;
        Orbit zoom;
        zoom.scroll(scene,5.f,u,v);
        int steps=0;while(zoom.advance(.016f)&&++steps<200){}
        Camera close=zoom.camera(scene);
        auto front=scene.bvh.trace(close.eye,close.forward);
        printf("Portrait %d: opening ray %.2f,%.2f, close focus %.2f m\n",p.id+1,u,v,front.t);
        expect(front.id>=0&&scene.m.skin[front.id].mat==Carving&&front.t<5.5f,"portrait focus");
        zoom.scroll(scene,-6.f,u,v);
        while(zoom.advance(.016f)&&++steps<400){}
        expect(zoom.dist==Orbit::farLimit&&len(zoom.target()-Orbit::center)<.001f,"return to wide shot");
        expect(!zoom.advance(.1f),"idle drift");
    }
    PreviewBudget budget;
    std::vector<float> times;
    std::vector<uint32_t> image(1024*768);
    auto draw=[&](int w,int h){
        auto cam=o.camera(scene);
        double start=seconds();
        scene.render(cam,w,h,image.data());
        return float(1000*(seconds()-start));
    };
    draw(640,400);
    auto reference=image;
    for(int tilt:{0,1}){
        o=Orbit{};o.drag(0,tilt*235,900);
        auto begin=o.camera(scene);
        for(int j=0;j<60;j++){
            o.drag(-900*2*kPi/(2.29f*60),0,900);
            int w=budget.width(2880,1800),h=int(w*.625f+.5f);
            times.push_back(draw(w,h));budget.feedback(times.back(),w,h);
        }
        expect(len(o.camera(scene).eye-begin.eye)<.01f,"full orbit closure");
    }
    std::sort(times.begin(),times.end());
    printf("120 adaptive motion renders: median %.1f ms, p95 %.1f ms\n",times[60],times[114]);
    o=Orbit{};
    draw(640,400);
    expect(std::equal(image.begin(),image.begin()+640*400,reference.begin()),"pixel-identical reset");
    clearance(scene,argc>1&&std::strcmp(argv[1],"--full")==0);
    puts("All checks passed.");
}
