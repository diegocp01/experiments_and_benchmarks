// Render a single still through the same C++ ray tracer as the viewer.
#include "controls.h"
#include <cstdlib>

int main(int argc,char** argv){
    if(argc!=2&&argc!=12){
        fprintf(stderr,"usage: %s frame.ppm [width height samples eyeX eyeY eyeZ targetX targetY targetZ vfov]\n",argv[0]);
        return 1;
    }
    int w=2200,h=1375,samples=10;
    V eye=Orbit::start,target=Orbit::center;
    float fov=Orbit::lens(len(eye-target));
    if(argc==12){
        auto arg=[&](int n){return float(std::atof(argv[n]));};
        w=std::atoi(argv[2]);h=std::atoi(argv[3]);samples=std::atoi(argv[4]);
        eye={arg(5),arg(6),arg(7)};target={arg(8),arg(9),arg(10)};fov=arg(11);
    }
    if(w<1||h<1||w>8192||h>8192||samples<1||samples>1024||fov<1||fov>165||len(eye-target)<.01f){
        fprintf(stderr,"Invalid output size, sample count or camera.\n");return 1;
    }
    Scene scene;
    scene.init();
    Camera cam(eye,target,fov);
    std::vector<uint32_t> image(w*h);
    std::vector<V> history(w*h);
    double start=seconds();
    for(int i=0;i<samples;i++)scene.render(cam,w,h,image.data(),2,i,nullptr,0,history.data());
    fprintf(stderr,"%dx%d, %d samples in %.2f s\n",w,h,samples,seconds()-start);
    FILE* fp=fopen(argv[1],"wb");
    if(!fp){perror(argv[1]);return 1;}
    fprintf(fp,"P6\n%d %d\n255\n",w,h);
    for(auto c:image){putc(c>>16,fp);putc(c>>8,fp);putc(c,fp);}
    if(fclose(fp)!=0){perror(argv[1]);return 1;}
}
