#include <metal_stdlib>
using namespace metal;
struct Params {
    float4x4 vp, light, inv;
    float4 eye, sun, info;
};
struct Vertex { float3 p,n,data; };
struct Vary {
    float4 pos [[position]];
    float3 p,n,data;
};

// Static horizon scan on the actual relief. The result is view independent.
kernel void horizon(device Vertex *v [[buffer(0)]],constant uint2 &dim [[buffer(1)]],uint3 tid [[thread_position_in_grid]]) {
    if(any(tid.xy>=dim))return;
    int2 pixel = int2(tid.xy);
    int base = int(dim.x*dim.y*tid.z);
    int k = base+pixel.x+pixel.y*dim.x;
    float3 p = v[k].p, n = v[k].n;
    float occlusion = 0;
    constexpr int2 directions[12]={int2(2,0),int2(2,1),int2(1,2),int2(0,2),int2(-1,2),int2(-2,1),
                                   int2(-2,0),int2(-2,-1),int2(-1,-2),int2(0,-2),int2(1,-2),int2(2,-1)};
    for(int i=0;i<12;i++){
        float h = 0;
        for(int j=1;j<=128;j*=2){
            int2 q=clamp(pixel + directions[i]*j,int2(0),int2(dim)-1);
            float3 r = v[base + q.x+q.y*dim.x].p-p;
            float l = max(.001,dot(r,r));
            float b = dot(n,r)*rsqrt(l);
            h = max(h, (b-.035)/(1.+l*.0037));
        }
        occlusion += h;
    }
    v[k].data.y*=max(.09,pow(1.-occlusion/12.,2.4));
}
