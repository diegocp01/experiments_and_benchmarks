#pragma once
#include "core.h"
#include <arm_neon.h>
#include <atomic>
#include <memory>
#include <dispatch/dispatch.h>

// Each ray walks four boxes or tests four triangles in parallel. All leaves
// own a copy of their vertices, so ray traversal never follows mesh pointers.
class BVH {
    using F = float32x4_t;
    using U = uint32x4_t;
    static constexpr uint32_t leaf = 0x80000000u;
    struct alignas(128) Node {
        F lo[3], hi[3];
        uint32_t child[4];
        U active;
    };
    struct Pack {
        F vertex[3][3]; // [world axis][triangle corner][SIMD lane]
        int id[4];
    };
    std::unique_ptr<Node[]> nodes;
    std::unique_ptr<Pack[]> packs;
    uint32_t root = 0;
    struct Box {
        F lo, hi;
        static Box empty() {return {vdupq_n_f32(1e30f), vdupq_n_f32(-1e30f)};}
        void add(const Box& b){
            lo = vminq_f32(lo,b.lo);
            hi = vmaxq_f32(hi,b.hi);
        }
        float area() const {
            F d = hi-lo;
            return d[0]*d[1]+d[1]*d[2]+d[0]*d[2];
        }
    };
    // During construction a primitive reference is a box with its original
    // index stored in the two spare lanes. Centers use twice their scale.
    struct Range {
        Box* begin;
        int n;
        Box box, centers;
    };
    struct Bin {
        Box box = Box::empty(), centers = Box::empty();
        int n=0;
        void add(const Box& b){
            box.add(b);
            F c = b.lo+b.hi;
            centers.add({c,c});
            ++n;
        }
        void merge(const Bin& b){
            box.add(b.box);
            centers.add(b.centers);
            n+=b.n;
        }
    };
    static Range fromRefs(Box* p,int n){
        Bin b;
        for (int i=0;i<n;i++) b.add(p[i]);
        return {p,n,b.box,b.centers};
    }
    static void split(Range r, Range& l, Range& h, int depth){
        F ext = r.centers.hi-r.centers.lo;
        int k = ext[0]>ext[1] ? 0:1;
        if (ext[2]>ext[k]) k=2;
        auto center = [k](const Box& p){return p.lo[k]+p.hi[k];};
        // Binned surface area heuristic on the longest centroid dimension.
        // Bounded depth protects the fixed-size ray stack on pathological data.
        if (ext[k]>1e-9f && depth<19) {
            constexpr int N=12;
            Bin bins[N];
            float start=r.centers.lo[k], scale=(N-0.001f)/ext[k];
            auto bucket = [&](const Box& p){
                return std::clamp(int((center(p)-start)*scale),0,N-1);
            };
            for (int i=0;i<r.n;i++) {
                auto& p = r.begin[i];
                bins[bucket(p)].add(p);
            }
            Bin prefix[N-1], left, right;
            for(int i=0;i<N-1;i++){
                left.merge(bins[i]);
                prefix[i]=left;
            }
            float best=1e33f;
            int cut=-1;
            Bin winner;
            for(int i=N-2;i>=0;i--){
                right.merge(bins[i+1]);
                auto& a=prefix[i];
                float cost=a.n*a.box.area()+right.n*right.box.area();
                if(a.n && right.n && cost<best){
                    cut=i; best=cost; winner=right;
                }
            }
            if(cut>=0){
                auto m = std::partition(r.begin,r.begin+r.n,
                                         [&](const Box& p){return bucket(p)<=cut;});
                auto& a = prefix[cut];
                l={r.begin,a.n,a.box,a.centers};
                h={m,winner.n,winner.box,winner.centers};
                return;
            }
        }
        int half=r.n/2;
        std::nth_element(r.begin,r.begin+half,r.begin+r.n,
                         [&](const Box& a,const Box& b){return center(a)<center(b);});
        l=fromRefs(r.begin,half);
        h=fromRefs(r.begin+half,r.n-half);
    }
    struct Build {
        BVH& tree;
        const Tri* source;
        std::atomic<uint32_t> nodeCount=0, packCount=0;
    };
    struct Builder {
        Build& build;
        // Reserve indices in runs to keep adjacent subtrees close in memory.
        uint32_t nd=0, pk=0;
        static constexpr int block=256;
        uint32_t alloc(std::atomic<uint32_t>& count,uint32_t& next){
            if(next%block==0) next=count.fetch_add(block,std::memory_order_relaxed);
            return next++;
        }
        uint32_t fill(Range r,int depth) {
            if (r.n<=4) {
                uint32_t index=alloc(build.packCount,pk);
                Pack& p=build.tree.packs[index];
                for(int i=0;i<4;i++){
                    const auto& ref=r.begin[i<r.n?i:0];
                    int id=int(ref.lo[3]) | (int(ref.hi[3])<<16);
                    p.id[i]=id;
                    const Tri& t=build.source[id];
                    for(int a=0;a<3;a++){
                        p.vertex[a][0][i]=t.a[a];
                        p.vertex[a][1][i]=t.b[a];
                        p.vertex[a][2][i]=t.c[a];
                    }
                }
                return index|leaf;
            }
            auto index=alloc(build.nodeCount,nd);
            Node& node=build.tree.nodes[index];
            Range halves[2], part[4];
            split(r,halves[0],halves[1],depth);
            int n=0;
            for(auto half:halves){
                if(half.n>4){
                    split(half,part[n],part[n+1],depth);
                    n+=2;
                } else part[n++]=half;
            }
            for(int i=0;i<4;i++){
                node.active[i]=i<n?~0u:0;
                for(int k=0;k<3;k++){
                    float lo=i<n?part[i].box.lo[k]:0;
                    float hi=i<n?part[i].box.hi[k]:0;
                    node.lo[k][i]=lo-0.0001f;
                    node.hi[k][i]=hi+0.0001f;
                }
            }
            if(depth<3 && r.n>=24000){
                struct Job { Build* build; Range* parts; Node* node; int depth; };
                Job job{&build,part,&node,depth+1};
                dispatch_apply_f(n,DISPATCH_APPLY_AUTO,&job,[](void* data,size_t i){
                    auto& j=*static_cast<Job*>(data);
                    j.node->child[i]=Builder{*j.build}.fill(j.parts[i],j.depth);
                });
            } else {
                for(int i=0;i<n;i++) node.child[i]=fill(part[i],depth+1);
            }
            return index;
        }
    };

    struct Ray {
        V o,inv;
        int x,y,z;
        float sx,sy;
        Ray(V origin,V dir):o(origin){
            for(int a=0;a<3;a++)
                inv[a]=1.f/std::copysign(std::max(1e-22f,std::abs(dir[a])),dir[a]);
            z=std::abs(dir.x)>std::abs(dir.y)?0:1;
            if(std::abs(dir.z)>std::abs(dir[z])) z=2;
            x=(z+1)%3; y=(z+2)%3;
            sx=dir[x]*inv[z]; sy=dir[y]*inv[z];
        }
    };
    static inline int mask(U pass){
        // Four low bits, one per child.
        return vaddvq_u32(pass & U{1,2,4,8});
    }
    static inline int pop(int& bits){
        int i=__builtin_ctz(bits);
        bits &= bits-1;
        return i;
    }
    static inline F det2(F a,F b,F c,F d) {
        // Keep the two products rounded separately, even with -ffast-math.
        // This register barrier emits no instructions. Contracting one side
        // into an FMA breaks the sign symmetry at a shared triangle edge.
        F ab=a*b, cd=c*d;
        __asm__("" : "+w"(ab), "+w"(cd));
        return ab-cd;
    }
    template<bool any>
    static inline bool triangles(const Pack& p,const Ray& r,float tmin,Hit& hit){
        // Project along the major ray axis and shear until the ray becomes
        // perpendicular to the projection plane, then evaluate edge functions.
        F x[3],y[3],z[3];
        for(int i=0;i<3;i++){
            z[i]=p.vertex[r.z][i]-r.o[r.z];
            x[i]=vfmsq_n_f32(p.vertex[r.x][i]-r.o[r.x],z[i],r.sx);
            y[i]=vfmsq_n_f32(p.vertex[r.y][i]-r.o[r.y],z[i],r.sy);
        }
        F a=det2(x[1],y[2],x[2],y[1]);
        F b=det2(x[2],y[0],x[0],y[2]);
        F c=det2(x[0],y[1],x[1],y[0]);
        U inside=vcgezq_f32(vminq_f32(a,vminq_f32(b,c))) |
                 vclezq_f32(vmaxq_f32(a,vmaxq_f32(b,c)));
        F area=(a+b)+c;
        inside &= vabsq_f32(area)>1e-30f;
        if(!vmaxvq_u32(inside)) return false;
        // A neighboring lane may contain a degenerate or edge-on triangle.
        F denom=vbslq_f32(inside,area,vdupq_n_f32(1.f));
        F t=((a*z[0]+b*z[1])+c*z[2])*r.inv[r.z]/denom;
        U valid=inside & (t>=tmin) & (t<hit.t);
        if constexpr(any) return vmaxvq_u32(valid)!=0;
        int m=mask(valid);
        while(m){
            int i=pop(m);
            if(t[i]<hit.t){
                float inv=1.f/area[i];
                hit={t[i],b[i]*inv,c[i]*inv,p.id[i]};
            }
        }
        return false;
    }
    template<bool any>
    inline Hit walk(V origin,V dir,float tmin,float tmax) const {
        Hit hit{tmax,0,0,-1};
        if(!packs) return hit;
        const Ray ray(origin,dir);
        struct Entry {float t; uint32_t index;};
        Entry stack[128];
        int count=0;
        uint32_t index=root;
        for(;;){
            if(index&leaf) {
                if(triangles<any>(packs[index^leaf],ray,tmin,hit)){
                    hit.id=0; return hit;
                }
            } else {
                const Node& n=nodes[index];
                F enter=vdupq_n_f32(tmin), leave=vdupq_n_f32(hit.t);
                for(int a=0;a<3;a++){
                    F lo=(n.lo[a]-origin[a])*ray.inv[a];
                    F hi=(n.hi[a]-origin[a])*ray.inv[a];
                    enter=vmaxq_f32(enter,vminq_f32(lo,hi));
                    leave=vminq_f32(leave,vmaxq_f32(lo,hi));
                }
                U pass=(enter<=leave)&n.active;
                int m=mask(pass);
                if(m){
                    int k;
                    if(m&(m-1)){
                        // Find the nearest child in SIMD. The low bits of
                        // each nonnegative distance break ties by lane. The
                        // stack retains the unmodified, full-precision t.
                        U keys=(vreinterpretq_u32_f32(enter)&vdupq_n_u32(~3u)) | U{0,1,2,3};
                        k=vminvq_u32(keys | ~pass)&3;
                        m ^= 1<<k;
                        do {
                            int j=pop(m);
                            stack[count++]={enter[j],n.child[j]};
                        }while(m);
                    } else k=__builtin_ctz(m);
                    index=n.child[k];
                    continue;
                }
            }
            do {
                if(!count) return hit;
                --count;
            } while(stack[count].t>=hit.t);
            index=stack[count].index;
        }
    }
public:
    void build(const std::vector<Tri>& tris){
        nodes.reset();
        packs.reset();
        int n=int(tris.size());
        if(n==0)return;
        // Storage is committed only where a builder writes. Each parallel
        // job can leave at most one partially used block of each type.
        constexpr int slack=85*Builder::block;
        nodes.reset(new Node[n/2+slack]);
        packs.reset(new Pack[n+slack]);
        std::unique_ptr<Box[]> refs(new Box[n]);
        for(int i=0;i<n;i++){
            auto& t=tris[i];
            F a={t.a.x,t.a.y,t.a.z,0};
            F b={t.b.x,t.b.y,t.b.z,0};
            F c={t.c.x,t.c.y,t.c.z,0};
            refs[i]={vminq_f32(a,vminq_f32(b,c)),vmaxq_f32(a,vmaxq_f32(b,c))};
            refs[i].lo[3]=float(i&65535);
            refs[i].hi[3]=float(i>>16);
        }
        Build context{*this,tris.data()};
        root=Builder{context}.fill(fromRefs(refs.get(),n),0);
    }
    inline Hit trace(V origin,V dir,float tmin=.02f,float tmax=1e6f) const {
        return walk<false>(origin,dir,tmin,tmax);
    }
    inline bool occluded(V origin,V dir,float tmin,float tmax) const {
        return walk<true>(origin,dir,tmin,tmax).id!=-1;
    }
    // Smooth conservative camera limit. Every rock contributes a cone of
    // forbidden eye positions, tapering away with lateral separation. The
    // maximum of continuous limits stays continuous as the lens pans past
    // a silhouette. A steeper cone at the front lets the viewer move
    // closer to recessed faces without catching neighboring profiles.
    template<class Solid>
    float clearance(V pivot,V dir,float dist,Solid solid) const {
        if(!packs || dist>220) return dist;
        float slope=1.8f+1.4f*clamp01((dir.z-.10f)*1.7f);
        constexpr float offset=1.f;
        float factor=std::sqrt(1+slope*slope);
        // A supporting plane above the cone bounds each triangle by the
        // largest of its three vertex projections. Regularizing by the
        // triangle radius keeps the plane stable right on the sightline.
        auto bound=[&](V* tri){
            V center=(tri[0]+tri[1]+tri[2])/3.f;
            float r2=0;
            for(int j=0;j<3;j++)r2=std::max(r2,dot(tri[j]-center,tri[j]-center));
            V delta=center-pivot;
            float axial=dot(delta,dir);
            V perp=delta-dir*axial;
            V tangent=dir-perp*(slope/std::sqrt(dot(perp,perp)+r2+1e-8f));
            return offset+std::max({dot(tri[0]-pivot,tangent),dot(tri[1]-pivot,tangent),dot(tri[2]-pivot,tangent)});
        };
        struct Entry {uint32_t i;float upper;};
        Entry stack[128]={{root,1e9f}};
        int count=1;
        while(count){
            auto [index,upper]=stack[--count];
            if(upper<=dist) continue;
            if(!(index&leaf)){
                const Node& n=nodes[index];
                F c[3],r2=vdupq_n_f32(0),axial=r2,perp=r2;
                for(int a=0;a<3;a++){
                    F half=(n.hi[a]-n.lo[a])*.5f;
                    r2+=half*half;
                    c[a]=n.lo[a]+half-pivot[a];
                    axial+=c[a]*dir[a];
                }
                for(int a=0;a<3;a++){
                    F p=c[a]-axial*dir[a];
                    perp+=p*p;
                }
                // The cone function has gradient length sqrt(1+slope^2).
                // Its value at each box center plus radius times this
                // length is therefore an upper bound for the whole box.
                F high=axial+offset+vsqrtq_f32(r2)*factor-vsqrtq_f32(perp)*slope;
                int m=mask((high>dist)&n.active);
                if(m){
                    int best=pop(m);
                    while(m){
                        int i=pop(m);
                        if(high[i]>high[best]) std::swap(i,best);
                        stack[count++]={n.child[i],std::min(upper,high[i])};
                    }
                    stack[count++]={n.child[best],std::min(upper,high[best])};
                }
                continue;
            }
            const Pack& p=packs[index^leaf];
            for(int i=0;i<4;i++){
                if(i && p.id[i]==p.id[0]) break;
                if(!solid(p.id[i])) continue;
                V a[3];
                for(int j=0;j<3;j++)
                    a[j]={p.vertex[0][j][i],p.vertex[1][j][i],p.vertex[2][j][i]};
                dist=std::max(dist,std::min(upper,bound(a)));
            }
        }
        return dist;
    }
};
