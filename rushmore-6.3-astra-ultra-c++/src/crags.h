#pragma once
#include "land.h"
#include <unordered_map>

// Break an outcrop with several families of plane joints, offset the
// resulting polyhedra and weather the facets after adaptive subdivision.
namespace geology {
struct Face { V n; std::vector<V> ring; };
struct Block {
    std::vector<Face> faces;

    Block(V r) {
        for(int i=0;i<3;++i) for(int s:{-1,1}) {
            V n,u,v;
            n[i]=float(s); u[(i+1)%3]=1;
            v=cross(n,u);
            faces.push_back({n,{(n-u-v)*r,(n+u-v)*r,(n+u+v)*r,(n-u+v)*r}});
        }
    }
    void clip(V n,float k) {
        std::vector<Face> next;
        std::vector<V> seam;
        for(const Face& f:faces) {
            std::vector<V> ring;
            V a=f.ring.back();
            float d=dot(n,a)-k;
            for(V b:f.ring) {
                float e=dot(n,b)-k;
                if((d<0)!=(e<0)) {
                    V p=mix(a,b,d/(d-e));
                    ring.push_back(p);
                    bool unique=true;
                    for(V q:seam) if(dot(p-q,p-q)<.0000001f) unique=false;
                    if(unique) seam.push_back(p);
                }
                if(e<0) ring.push_back(b);
                d=e; a=b;
            }
            if(ring.size()>=3) next.push_back({f.n,std::move(ring)});
        }
        if(seam.size()>=3) {
            V center;
            for(V q:seam) center+=q;
            center*=1.f/seam.size();
            V u=norm(seam.front()-center),v=cross(n,u);
            auto angle=[&](V q){return atan2f(dot(q-center,v),dot(q-center,u));};
            std::sort(seam.begin(),seam.end(),[&](V a,V b){return angle(a)<angle(b);});
            next.push_back({norm(n),std::move(seam)});
        }
        faces.swap(next);
    }
    std::pair<float,float> span(V axis) const {
        float a=1e6f,b=-a;
        for(auto& f:faces) for(V p:f.ring){
            float d=dot(axis,p);
            a=std::min(a,d);b=std::max(b,d);
        }
        return {a,b};
    }
};

struct Formation {
    V center, tangent, upright, outward;
    V world(V p) const { return center+tangent*p.x+upright*p.y+outward*p.z; }
};
struct RockMesh {
    std::vector<V> nodes, shade;
    std::vector<std::array<int,3>> triangles;
    std::unordered_map<uint64_t,int> edge;
    float limit2;
    int vertex(V a) {
        for(int i=0;i<int(nodes.size());i++) if(dot(nodes[i]-a,nodes[i]-a)<1e-7f)return i;
        nodes.push_back(a); return int(nodes.size()-1);
    }
    void subdivide(int a,int b,int c) {
        if(a==b||b==c||c==a) return;
        auto l=[&](int i,int j){V v=nodes[i]-nodes[j];return dot(v,v);};
        float x=l(a,b),y=l(b,c),z=l(c,a);
        if(std::max({x,y,z})<=limit2) {triangles.push_back({a,b,c});return;}
        if(y>x&&y>=z) { std::swap(a,c); std::swap(a,b); }
        else if(z>x&&z>y) { std::swap(a,c); std::swap(b,c); }
        uint64_t key=(uint64_t(std::min(a,b))<<32)|unsigned(std::max(a,b));
        auto entry=edge.emplace(key,int(nodes.size()));
        int d=entry.first->second;
        if(entry.second) nodes.push_back((nodes[a]+nodes[b])*.5f);
        subdivide(a,d,c);subdivide(d,b,c);
    }
    void tessellate(const Block& b,float limit) {
        limit2=limit*limit;
        for(auto& face:b.faces) {
            V mid;
            for(V p:face.ring) mid+=p;
            int root=vertex(mid/float(face.ring.size()));
            int prev=vertex(face.ring.back());
            for(V p:face.ring) {
                int i=vertex(p);
                triangles.push_back({prev,i,root});
                prev=i;
            }
        }
        auto fan=std::move(triangles);
        for(auto t:fan) subdivide(t[0],t[1],t[2]);
    }
    void emit(Model& m,const Block& b, Formation f,V color,float bevel,float amp,float footing) {
        // Pull the edges in along bisectors, preserving broad joints and
        // flat areas. A shared field folds fractures across adjacent blocks.
        for(V& a:nodes) {
            float foot=footing>0 ? smooth(-.55f,-.97f,a.y/footing) : 0;
            V gradient;
            float sum=0;
            for(const Face& face:b.faces) {
                float t=clamp01(1+dot(a-face.ring[0],face.n)/bevel);
                gradient+=face.n*t*t;
                sum+=t*t;
            }
            a=a-gradient*(.19f*bevel*clamp01(sum-1));
            V p=f.world(a);
            V q(p.x+.19f*p.y-.17f*p.z,p.y-.22f*p.x+.37f*p.z,p.z-.23f*p.y+.12f*p.x);
            float s=fbm(q*V(.28f,.17f,.30f),3,.52f);
            float t=fbm(q*V(.11f,.14f,.22f)+V(12),2);
            float u=fbm(q*V(.40f,.26f,.25f)+V(29),2);
            float joints=smooth(.43f,.025f,ridge(q.y*.164f+.055f*t))+
                         .9f*smooth(.34f,0.f,ridge(q.x*.115f+.08f*u));
            float relief=.25f*s+.17f*u-.28f*joints+.09f*t;
            V n=norm(f.tangent*gradient.x+f.upright*gradient.y+f.outward*gradient.z);
            a=p+(V(.43f*s+.13f*t,.32f*u+.11f*s,.52f*t+.19f*u)+n*relief)*amp;
            if(foot>0) {
                float base=ground(a.x,a.z)-4;
                if(a.y>base) a.y=mix(a.y,base,foot);
            }
        }
        shade.resize(nodes.size());
        for(auto [i,j,k]:triangles) {
            V n=cross(nodes[j]-nodes[i],nodes[k]-nodes[i]);
            n=n/sqrtf(1.e-8f+dot(n,n));
            shade[i]+=n;shade[j]+=n;shade[k]+=n;
        }
        for(auto& s:shade) s=norm(s);
        for(auto [i,j,k]:triangles) {
            m.tri(nodes[i],nodes[j],nodes[k],color,Rock,encode(shade[i]),encode(shade[j]),encode(shade[k]));
        }
    }
};

inline void split(std::vector<Block>& pieces,V n,float h,float gap) {
    size_t count=pieces.size();
    for(size_t i=0;i<count;i++) {
        auto [lo,hi]=pieces[i].span(n);
        if(h-lo<.68f || hi-h<.68f)continue;
        Block other=pieces[i];
        pieces[i].clip(n,h-.5f*gap);
        other.clip(-n,-h-.5f*gap);
        pieces.push_back(std::move(other));
    }
}
inline void spur(Model& m,Rng& r,V top,V outward,float width,float depth,float height,float resolution,int level,bool grounded=true) {
    V tangent(-outward.z,0,outward.x);
    V upright=V(0,1,0)-outward*r(.06f,.26f)+tangent*r(-.22f,.19f);
    V radii(width*.5f,height*.5f,depth*.5f);
    Formation f{top-upright*radii.y,tangent,upright,outward};
    Block plate(radii);
    // Predominant vertical fractures plus polished, slanting summit planes.
    for(int sx:{-1,1})for(int sz:{-1,1}) {
        V n(sx*r(.48f,1.22f)/radii.x,r(-.08f,.23f)/radii.y,sz*r(.72f,1.18f)/radii.z);
        plate.clip(n,dot(V(fabsf(n.x),0,fabsf(n.z)),radii)*r(.57f,.93f));
    }
    plate.clip({r(-.54f,.52f),1,r(-.34f,.34f)},radii.y-r(.0f,.09f)*height);
    for(int side:{-1,1}) {
        V n(side*r(.46f,1.7f),1,r(.24f,.98f));
        plate.clip(n,radii.y+r(.02f,.69f)*radii.x);
    }
    std::vector<Block> pieces{plate};
    float gap=r(-.09f,.16f);
    if(level>0)split(pieces,V(1,r(-.33f,.27f),r(-.51f,.60f)),r(-.51f,.49f)*radii.x,gap);
    if(level>1)split(pieces,V(r(-.46f,.58f),r(-.21f,.13f),1),r(-.05f,.61f)*radii.z,gap);
    if(level>1)split(pieces,V(1,r(-.41f,.31f),r(-.51f,.60f)),r(-.64f,.72f)*radii.x,gap);
    for(int n=0;n<level;n++) {
        float h=radii.y-(n+r(.31f,.89f))*height/(level+.21f);
        V plane(r(-.47f,.68f),1,r(-.65f,.64f));
        split(pieces,plane,h,r(-.28f,.045f));
    }
    float ochre=r(.70f,.98f);
    for(Block& b:pieces) {
        if(b.faces.size()<4)continue;
        Formation piece=f;
        piece.center+=tangent*r(-.35f,.34f)+outward*r(-1.1f,.98f)+V(0,r(-.19f,.18f),0);
        V col=stone*ochre*r(.86f,1.08f)*V(1,.978f,r(.91f,1.02f));
        RockMesh mesh;
        mesh.tessellate(b,resolution);
        mesh.emit(m,b,piece,col,r(.37f,.93f),r(.58f,1.06f),grounded&&top.y-height<35?radii.y:0);
    }
}

inline void generate(Model& m) {
    Rng r{1507};
    // Trace the broken rim clockwise, from Washington's west shoulder round
    // the rear escarpment to the low east saddle beyond Lincoln.
    V rim[]={
        {-43,56,1},{-52,56,-2},{-65,48,-11},{-75,37,-17},
        {-80,35,-29},{-79,41,-40},{-75,42,-51},{-66,50,-60},
        {-55,57,-65},{-44,62,-69},{-33,63,-71},{-23,67,-72},
        {-13,66,-71},{1,65,-73},{12,64,-71},{25,65,-67},{39,61,-69},
        {53,54,-62},{66,47,-57},{75,41,-48},{81,31,-35},
        {79,31,-21},{70,41,-14},{60,49,-9},{48,55,-6},{41,51,-7}
    };
    const int count=int(sizeof(rim)/sizeof(*rim));
    for(int i=0;i<count;i++) {
        r.s=hash32(879023*i+819);
        V a=rim[std::max(i-1,0)],b=rim[std::min(i+1,count-1)];
        V out=norm(V(b.z-a.z,0,a.x-b.x));
        V top=rim[i];
        bool end=i==0||i==count-1;
        float width=end?7.f:r(13.f,19.f);
        float depth=end?9.f:r(14.f,20.f);
        float h=std::max(12.f,top.y-ground(top.x+out.x*5,top.z+out.z*5)+r(8,14));
        spur(m,r,top,out,width,depth,h,end?1.12f:2.14f,2);
    }
    for(int i=0;i<count;i++) {
        V a=rim[std::max(i-1,0)],b=rim[std::min(i+1,count-1)];
        V out=norm(V(b.z-a.z,0,a.x-b.x));
        V tangent(-out.z,0,out.x);
        for(int j=0;j<3;j++) {
            V p=rim[i]+out*r(10.f+6*j,16.f+9*j)+tangent*r(-7,7);
            float base=ground(p.x,p.z);
            float lift=std::max(4.f,(p.y-base)*(.73f-.21f*j)*r(.69f,1.14f));
            p.y=base+lift;
            if(p.z>-28&&fabsf(p.x)<48)continue;
            spur(m,r,p,out,r(7,14),r(7,15),lift+7,2.16f+j*.16f,j==2?0:1);
        }
    }
    for(int i=0;i<count;i++) {
        r.s=hash32(191983*i+5863);
        V a=rim[std::max(i-1,0)],b=rim[std::min(i+1,count-1)];
        V out=norm(V(b.z-a.z,0,a.x-b.x));
        V tangent(-out.z,0,out.x);
        for(int j=0;j<4;j++) {
            V p=rim[i]+out*r(8.f+5*j,14.f+7*j)+tangent*r(-7.5f,7.5f);
            float base=ground(p.x,p.z);
            float lift=std::max(4.f,(p.y-base)*(.90f-.18f*j)*r(.76f,1.02f));
            lift=std::min(lift,20.f-4*j);
            p.y=base+lift;
            if(p.z>-28&&fabsf(p.x)<45)continue;
            spur(m,r,p,out,r(2.6f,7.3f),r(3.f,7.f),lift+6,1.95f,j==0?1:0);
        }
    }
    for(int i=0;i<23;i++) {
        float x=-59.f+i*5.5f,z=r(-42.f,-28.f);
        float h=crown(x)+r(4,10);
        spur(m,r,V(x,h,z),norm(V(r(-1.f,1.f),0,-1.f)),r(8,16),r(9,18),r(13,19),1.85f,1,false);
    }
    for(int i=0;i<13;i++) {
        float x=-52.f+i*9.f,z=r(-56.f,-35.f);
        float h=crown(x)+r(5,10);
        spur(m,r,V(x,h,z),norm(V(r(-1.f,1.f),0,-1.f)),r(9,18),r(9,18),r(15,23),2.06f,1,false);
    }
    // Broken shoulders below the summit. The two shallow faults run in
    // different directions and carry oblique fins out over the steep flanks.
    for(int side:{-1,1})for(int j=0;j<2;j++)for(int i=0;i<5;++i) {
        r.s=hash32(38379*i+582901*j+side+3152);
        float z=-50+i*8.8f+r(-2,2);
        float x=side*(r(53,59)+j*9.6f);
        float y=crown(x)+r(3.5f,8.5f)+j*3.7f-4.f*smooth(-30,-14,z);
        if(side<0&&j==1&&i==3) y+=3.6f;
        V out=norm(V(float(side),0,r(-.36f,.46f)));
        spur(m,r,{x,y,z},out,r(8.5f,14.f),r(9,15),r(20,27),1.64f,1,false);
    }
}
} // namespace geology
inline void crags(Model& m) { geology::generate(m); }
