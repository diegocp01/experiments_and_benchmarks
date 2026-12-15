#pragma once
// Coastal sage scrub, dry oat grass, occasional oak and fractured sandstone.
// All instances share six physically connected meshes. Their scale, rotation,
// crown colour and species mix reflect local terrain and exposure.
Mesh plant(int type){
    RNG rnd(93176u+12271u*type);
    Mesh m;
    V up(0,1,0);
    auto ray=[](float a){return V(cosf(a),0,sinf(a));};
    // A tapered stem. The root is deliberately buried, including on steep faces.
    auto stem=[&](V p,V q,float w,unsigned c,int sides){
        V v=norm(q-p),x=norm(cross(v,V(.27,.03,.94))),z=cross(x,v);
        if(sides==1){
            m.tri(p-x*w,p+x*w,q,c,1);
        }else{
            for(int k=0;k<sides;k++){
                float a=k*2*PI/sides,b=(k+1)*2*PI/sides;
                V u=(x*cosf(a)+z*sinf(a))*w,v=(x*cosf(b)+z*sinf(b))*w;
                m.quad(p+u,p+v,q+v*.47f,q+u*.47f,c,1);
            }
        }
    };
    // Lance-shaped, folded leaves. The attachment point is on the twig.
    auto leaf=[&](V p,V v,float width,float roll,unsigned c){
        V d=norm(v),s=norm(cross(d,up)),normal=cross(s,d);
        s=(s*cosf(roll)+normal*sinf(roll))*width;
        V middle=p+v*.45f+normal*width*.37f;
        V n=norm(cross(s,v));
        if(n.y<0)n=-n;
        m.vertex(p,n,c,1);m.vertex(middle-s,n,c,1);m.vertex(p+v,n,c,1);
        m.vertex(p,n,c,1);m.vertex(middle+s,n,c,1);m.vertex(p+v,n,c,1);
    };
    // Small twig clusters use a lobed core with broken, interlocking edges.
    // Branch-end sprays soften its silhouette and catch the sun.
    auto foliage=[&](V center,V radius,int count,unsigned color,bool detailed){
        V edge[12],normal[12];
        float a=rnd.f(0,6.2832f);
        for(int i=0;i<count;i++){
            V d=ray(a+2*PI*i/count+rnd.f(-.18,.18));
            float y=rnd.f(-.45,.42),s=rnd.f(.76,1.22);
            edge[i]=center+V(radius.x*d.x*s,radius.y*y,radius.z*d.z*s);
            normal[i]=norm(d+up*(y+.12f));
        }
        V apex=center+up*radius.y,base=center-up*radius.y;
        for(int i=0;i<count;i++){
            int j=(i+1)%count;
            unsigned mid=tint(color,rnd.f(.69,.94));
            m.vertex(apex,up,color,1);m.vertex(edge[i],normal[i],mid,1);m.vertex(edge[j],normal[j],mid,1);
            m.vertex(base,-up,tint(color,.44),1);m.vertex(edge[i],normal[i],mid,1);m.vertex(edge[j],normal[j],mid,1);
            if(detailed){
                V n=normal[i];
                V tangent=norm(cross(n,up));
                V tip=edge[i]+(n*rnd.f(.16,.64)+up*rnd.f(-.23,.61))*radius.x;
                V q=mix(edge[i],center,.21f);
                m.tri(q-tangent*(radius.x*.27),q+tangent*(radius.x*.27),tip,mid,1);
                m.tri(q-up*(radius.y*.29),q+up*(radius.y*.4),tip+tangent*(radius.z*.51),color,1);
            }
        }
    };
    if(type==0 || type==1){
        // Chamise in two size classes, growing from a common woody base.
        bool fine=type==1;
        int limbs=fine?11:7;
        V root(0,-.22,0);
        for(int i=0;i<limbs;i++){
            float a=i*2.4f+rnd.f(-.24,.24),distance=.72f*sqrtf((i+.14f)/limbs);
            V dir=ray(a),tip=dir*distance+up*((1.02f-distance*.69f)*rnd.f(.84f,1.23f));
            V bend=tip*.54f+dir*.067;
            unsigned wood=tint(0x96806c,rnd.f(.69,1.05));
            stem(root,bend,.025,wood,fine?3:1);
            stem(bend,tip,.016,wood,1);
            int count=fine?12:4;
            for(int k=0;k<count;k++){
                float u=(k+rnd.f(.21,.89))/count;
                V p=mix(bend,tip,u);
                V d=ray(2.4*k+a);
                V v=d*rnd.f(.084,.29)+up*rnd.f(.045,.22)+dir*.062;
                unsigned c=tint(0xe5ebcf,rnd.f(.72,1.17)*(.71f+.37f*u));
                if(fine){
                    // Spray of lanceolate leaves along a bent side twig.
                    V tip=p+v*1.03,side=cross(d,up);
                    stem(p,tip,.006,wood,1);
                    leaf(p+v*.18,v*.52+side*.070f,rnd.f(.015,.034),rnd.f(-1.,1.),tint(c,.80));
                    leaf(p+v*.48,v*.53-side*.061f,rnd.f(.014,.031),rnd.f(-1.,1.),c);
                    leaf(p+v*.78,v*.49f+side*.011f,rnd.f(.013,.028),rnd.f(-1.,1.),tint(c,1.1));
                }else leaf(p,v,rnd.f(.044,.081),rnd.f(-1.15,1.15),c);
            }
            if(fine){
                V tip2=tip+up*.15+dir*.065;
                stem(tip,tip2,.008,0xecd197,1);
                leaf(tip2,dir*.027+up*.065,.013,.0,0xf7dda8);
            }
        }
    }else if(type==2){
        // Bent straw and seed heads, with irregular height and opening angle.
        for(int i=0;i<18;i++){
            float a=i*2.40f+rnd.f(-.16,.16),height=rnd.f(.35,1.02),s=rnd.f(.18,.75);
            V d=ray(a),side=ray(a+1.5708f);
            V start=d*rnd.f(.01,.161)-up*.23;
            V mid=start+d*(.13*s)+up*(height*.76);
            V end=mid+d*(.46*s)+up*(height*(.47-s*.38f));
            float width=rnd.f(.007,.019);
            unsigned c=tint(i%3==0?0xeee8b3:0xf4dfbd,rnd.f(.66,1.13));
            m.quad(start-side*width,start+side*width,mid+side*width*.57,mid-side*width*.57,tint(c,.84),1);
            m.tri(mid-side*width*.57,mid+side*width*.57,end,c,1);
            if(i%5==0)leaf(mix(mid,end,.82f),norm(end-mid)*.135f,.014,rnd.f(-1,1),0xffedb9);
        }
    }else if(type==3){
        // Three chipped strata with sloping crowns. Rock normals keep their
        // broad planes but share some curvature across the worn ridges.
        constexpr int n=9;
        V p[4][n];
        for(int i=0;i<4;i++)for(int j=0;j<n;j++){
            float a=(j+.18f*i)*2*PI/n;
            float rad=rnd.f(.8,1.13)*(i==3?.44f:i==2?.83f:1.f);
            p[i][j]=ray(a)*rad+up*(.38*i-.49+rnd.f(-.13,.14)+.17*cosf(a)) + V(.053*i,0,.051*i);
        }
        auto face=[&](V a,V b,V c){
            V n=norm(cross(b-a,c-a));
            if(dot(n,(a+b+c)/3)<0)n=-n;
            unsigned color=tint(0xe1d7c8,rnd.f(.87,1.04));
            for(V v:{a,b,c})m.vertex(v,norm(n+norm(v)*.81),color,16);
        };
        for(int j=0;j<n;j++){
            int k=(j+1)%n;
            for(int i=0;i<3;i++){
                face(p[i][j],p[i][k],p[i+1][k]);face(p[i][j],p[i+1][k],p[i+1][j]);
            }
            face(p[3][j],p[3][k],V(.19,.76,.13));
        }
    }else if(type==4){
        // A dense spreading oak with a separate trunk, forked scaffold limbs,
        // clusters of leaves, and hundreds of branch-tip leaves.
        V fork(.054,.28,-.045);
        stem(V(0,-.27,0),fork,.06,0x9b8165,6);
        for(int i=0;i<11;i++){
            float a=i*2.4f,reach=rnd.f(.24,.67);
            V dir=ray(a),p=fork+dir*reach+up*(rnd.f(.35,.75)-.39*reach);
            stem(fork,p,.032,0x97765b,4);
            for(int j=0;j<3;j++){
                V shoot=ray(a+2.26*j);
                V q=p+shoot*rnd.f(.081,.24)+up*rnd.f(.038,.231);
                stem(p,q,.013,0xa09075,1);
                unsigned c=tint(0xf2f3db,rnd.f(.82,1.09)*(.58+.47*q.y));
                float w=rnd.f(.123,.251);
                foliage(q,V(w,.76f*w,w*.96),6,c,true);
                for(int k=0;k<4;k++)
                    leaf(q,ray(k*2.41f+j)*w*1.54f+up*rnd.f(-.074,.211),.048,rnd.f(-1,1),c);
            }
        }
    }else{
        // A coarse live oak used only beyond the featured hills and on the
        // distant basin floor. Its crowns overlap and share a deep-set trunk.
        stem(V(0,-.48,0),V(.02,.54,-.04),.097,0x927455,3);
        for(int i=0;i<4;i++){
            V p=ray(i*2.4)*rnd.f(.12,.41)+up*rnd.f(.43,.82);
            foliage(p,V(.497,.384,.478),6,tint(0xe0e2cc,rnd.f(.71,1.16)),false);
        }
    }
    return m;
}
void vegetation(Stand* s){
    for(int i=0;i<6;i++)s[i].model=plant(i);
    RNG r(451);
    // Root each stem in the actual tessellated triangle. The raw height
    // function can differ by tens of centimetres near small rock outcrops.
    auto rootHeight=[](float x,float z){
        int spacing=stepFor(128*floorf(x/128)+64,128*floorf(z/128)+64);
        float x0=spacing*floorf(x/spacing),z0=spacing*floorf(z/spacing);
        float u=(x-x0)/spacing,v=(z-z0)/spacing;
        float lo=ground(x0,z0),hi=ground(x0+spacing,z0+spacing);
        float corner=u>v?ground(x0+spacing,z0):ground(x0,z0+spacing);
        return (1-std::max(u,v))*lo+std::min(u,v)*hi+abs(u-v)*corner;
    };
    auto patch=[&](float X,float Z,float w,float d,int n,int mode){
        for(int k=0;k<n;k++){
            float x=X+r.f(-w,w),z=Z+r.f(-d,d);
            if(r.f()<clearZone(x,z))continue;
            float trailD=hypotf(x+500,z-360),roadD=hypotf(x,z-950),domeD=hypotf(x-2500,z-1950);
            float signD=hypotf(x,z-62),ridgeD=hypotf(x+25,z-210);
            float near=std::min({signD,trailD,roadD,domeD,ridgeD});
            float g=fractal(x*.044f,z*.046f,4)+.67f*fractal(.018f*x,.017f*z+45,4);
            if((mode==0||mode==4)&&g<-.11f&&r.f()<.77f)continue;
            if(mode==1&&g<-.14f&&r.f()<.56)continue;
            if(mode==3&&g<-.06f&&r.f()<.48)continue;
            if(mode==0&&near<280)continue;
            if(mode==4&&(trailD<10||ridgeD<4.5f||roadD<22||abs(x)<99&&abs(z)<25))continue;
            // Keep the narrow flight path and the crest behind the letters clear.
            float along=(sqrtf(102.01f+1.52f*std::max(0.f,242-z))-10.1f)/.76f;
            float corridor=abs(x+35-3.71f*along);
            bool lowPass=z>184&&z<247;
            float rear=std::min(hypotf(x-9,z+28),hypotf(x+9,z+23));
            if(rear<3.2f || (lowPass&&corridor<1.17f&&mode!=3))continue;
            float H=rootHeight(x,z);
            if(H<83)continue;
            int type=mode==0?5:mode==4?4:mode==1?(r.f()<.128f?3:0):mode==2?(r.f()<.156?3:1):2;
            float scale=mode==0?r.f(1.75,6.60):mode==4?r.f(.92,3.45):mode==1?r.f(.40,1.45):mode==2?r.f(.31,.99):r.f(.16,.51);
            if(type==3)scale*=r.f(.36,.95);
            if(abs(x)<135&&abs(z)<12)scale*=.57f;
            if(z>899&&z<991&&abs(x)<128)scale=std::min(scale,1.0f);
            if(trailD<16)scale=std::min(scale,.58f);
            if(lowPass&&corridor<3.7f)scale=std::min(scale,(corridor+.84f)*.213f);
            if(rear<6.f)scale=std::min(scale,.39f);
            if(type==0&&near<200&&((trailD<21)||(ridgeD<34)||(abs(x)<48&&abs(z)<34))){
                type=1;
                if(r.f()<.23f)continue;
            }
            unsigned c=type==3?0xb69c80:type==2?(g>.1f?0xbba466:0xd6ac6a):
                       g>.22f?0x7f894d:g<-.10f?0xb39855:0x979653;
            if(type>=4)c=g>.17f?0x6c7946:0x858349;
            float width=scale*r.f(.69,1.28);
            s[type].trees.push_back({{x,H-.039f*scale,z},tint(c,r.f(.76,1.22)),{width,scale*r.f(.73,1.20),scale},r.f(0,2*PI)});
        }
    };
    patch(0,540,5400,2100,118000,0);
    patch(0,80,245,196,33500,1);patch(-500,360,122,115,7700,1);
    patch(0,950,211,106,8800,1);patch(2500,1950,174,178,9900,1);
    patch(-23,206,32,51,1630,2);patch(-500,360,26,25,770,2);patch(0,8,92,32,1570,2);
    patch(-27,216,17,36,10200,3);patch(-500,360,18,18,3350,3);
    patch(0,12,80,28,13500,3);
    patch(0,77,244,201,1080,4);patch(-500,360,153,153,660,4);
    patch(0,950,195,113,510,4);patch(2500,1950,141,144,410,4);
    // Vary density on the scale of a clump and at the footprint of a thicket.
    // This keeps small plants from reading as points on a uniform grid.
    for(int k=0;k<255;k++){
        float z=r.f(188,242),x=-35.f+(242-z)*.33f+r.f(-6.9,6.9);
        patch(x,z,r.f(.27,1.2),r.f(.3,1.34),r.next()%53+8,3);
    }
    for(int k=0;k<196;k++){
        float x=r.f(-79,79);
        patch(x,signZ(x)+r.f(-18,19),r.f(1.11,3.55),r.f(.42,2.14),r.next()%81+11,3);
    }
    for(int k=0;k<149;k++){
        float x=-500+r.f(-9,14),z=360+r.f(-10,9);
        patch(x,z,r.f(.2,.91),r.f(.2,.74),r.next()%46+6,3);
    }
}
