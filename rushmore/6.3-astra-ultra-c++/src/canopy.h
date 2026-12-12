#pragma once
#include "land.h"

// The envelope of the canopy is a lower bound on camera altitude. Each cell
// includes intersecting tree bounds. Limit the gradient in two passes so a
// single tree cannot produce a sharp step when travelling sideways.
class Canopy {
    static constexpr int N=524;
    static constexpr float pitch=2.f;
    std::vector<float> tops;
    static int cell(float p){return std::clamp(int(floorf(p/pitch+.5f*N)),0,N-1);}
public:
    void build(const Model& model){
        tops.assign(N*N,-80.f);
        for(size_t i=0;i<model.tris.size();i++){
            unsigned mat=model.skin[i].mat;
            if(mat!=Pine&&mat!=Wood)continue;
            auto [a,b,c]=model.tris[i];
            int x0=cell(std::min({a.x,b.x,c.x})),x1=cell(std::max({a.x,b.x,c.x}));
            int z0=cell(std::min({a.z,b.z,c.z})),z1=cell(std::max({a.z,b.z,c.z}));
            float y=std::max({a.y,b.y,c.y});
            for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){
                float& p=tops[z*N+x];p=std::max(p,y);
            }
        }
        for(int step:{1,N}){
            for(int d:{1,-1}){
                int delta=step*d;
                for(int j=1;j<N;j++)for(int i=0;i<N;i++){
                    int p=i*(N/step)+(d==1?j:N-1-j)*step;
                    tops[p]=std::max(tops[p],tops[p-delta]-.72f*pitch);
                }
            }
        }
    }
    float altitude(float x,float z)const{
        float u=x/pitch+.5f*N-.5f,v=z/pitch+.5f*N-.5f;
        int i=std::clamp(int(u),0,N-2),j=std::clamp(int(v),0,N-2);
        float fx=clamp01(u-i),fz=clamp01(v-j);
        float s=0;
        for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
            int k=std::clamp(j+y,0,N-2)*N+std::clamp(i+x,0,N-2);
            s+=mix(mix(tops[k],tops[k+1],fx),mix(tops[k+N],tops[k+N+1],fx),fz);
        }
        return s*.04f+5.7f;
    }
};
