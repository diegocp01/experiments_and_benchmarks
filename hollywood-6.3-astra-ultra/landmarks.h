#pragma once
// Mount Hollywood. Dimensions in metres. The public lawn faces north (-Z).
// The three towers use individually patinated copper gores over a lathed roof.
// Sources for the heights and copper roof:
// https://griffithobservatory.lacity.gov/about/fun-facts/
// https://www.sgh.com/project/griffith-observatory/
namespace mt {
using Color = unsigned int;
constexpr Color alabaster=0xebe2cb, stone=0xd1c7b3, cornice=0xf6efde, grout=0x9b9588,
                copper=0x4d6863, bronze=0x3c3f37, frame=0x34342e, lamp=0xffcb86;
const V vertical(0,1,0);
const V griff(2500,300,1950), trail(-500,400,360);
inline V radial(float a){return V(cosf(a),0,sinf(a));}
inline Color shade(Color c,float f){
    auto k=[&](int s){return (unsigned)clamp(((c>>s)&255)*f+.5f,0,255)<<s;};
    return k(0)|k(8)|k(16);
}
inline void plane(Mesh& m,V p,V q,V r,V s,V a,V b,V c,V d,Color color,int mt=0){
    m.vertex(p,a,color,mt);m.vertex(q,b,color,mt);m.vertex(r,c,color,mt);
    m.vertex(p,a,color,mt);m.vertex(r,c,color,mt);m.vertex(s,d,color,mt);
}
inline void ring(Mesh&m,V p,float r,float h,Color c,int mt=0,int n=80){
    V v(0,h,0);
    for(int i=0;i<n;i++){
        V a=radial(2*PI*i/n),b=radial(2*PI*(i+1)/n);
        V q=p+a*r,s=p+b*r;
        plane(m,q,q+v,s+v,s,a,a,b,b,c,mt);
        m.tri(p+v,s+v,q+v,c,mt);m.tri(p,q,s,c,mt);
    }
}
inline void terraceRail(Mesh&m,V a,V b,float h=1.07f) {
    V v=vertical*h;
    int bays=1+(int)(len(b-a)/1.45f);
    m.beam(a+v,b+v,.035,bronze,5,6);m.beam(a+v*.47,b+v*.47,.018,bronze,5,5);
    for(int i=0;i<=bays;i++){
        V p=mix(a,b,float(i)/bays);
        m.beam(p,p+v,.029,bronze,5,5);
    }
}
// Copper panels, standing seams, change of pitch, then the shutter or lantern.
inline void cupola(Mesh&m,V p,float r,float h,bool central,float shutter) {
    RNG gen(143+unsigned(r*10));
    int n=central?144:96, lat=central?22:15;
    for(int i=0;i<n;i++){
        float a=i*PI*2/n,b=(i+1)*PI*2/n;
        V ra=radial(a),rb=radial(b);
        float tarnish=gen.f(.92f,1.06f);
        for(int j=0;j<lat;j++){
            float u=PI*.49999f*j/lat,v=PI*.49999f*(j+1)/lat;
            auto P=[&](V k,float el,float s=0.f){return p+k*((r+s)*cosf(el))+vertical*((h+s)*sinf(el));};
            auto N=[&](V k,float el){return norm(k*(h*cosf(el))+vertical*(r*sinf(el)));};
            Color c=shade(central?0x57756e:0x4b625e,tarnish*gen.f(.977,1.024)*(1+.09*sinf(3*v)));
            plane(m,P(ra,u),P(ra,v),P(rb,v),P(rb,u),N(ra,u),N(ra,v),N(rb,v),N(rb,u),c,5);
            if(i%3==0){
                V dir=radial(a+PI*.5f)*(central?.029f:.019f);
                V r0=P(ra,u,.02),r1=P(ra,v,.02);
                m.quad(r0-dir,r1-dir,r1+dir,r0+dir,0x344941,5);
            }
            if(j%4==1){
                m.quad(P(ra,u,.014),P(ra,u+.002,.014),P(rb,u+.002,.014),P(rb,u,.014),0x3b5047,5);
            }
        }
    }
    ring(m,p-vertical*.18f,r+.14,.19,0x344540,5,n);
    ring(m,p-vertical*.30f,r+.18,.12,0x67837d,5,n);
    if(central){
        V top=p+vertical*(h-.15f);
        ring(m,top,1.39f,.18,bronze);ring(m,top+vertical*.18f,1.12f,.39f,copper);
        ring(m,top+vertical*.57f,1.21f,.09f,0x354941,5);
        m.ell(top+vertical*.67,V(1,.22,1),0x536d66,5,36,5);
        m.beam(top+vertical*.78,top+vertical*1.34,.042,0x513728,5);
    }else{
        auto edge=[&](float a,float d,float raise){
            float f=sqrtf(1-d*d/(r*r));
            return p+radial(shutter)*(cosf(a)*(r+raise)*f)+radial(shutter+PI*.5f)*d+vertical*(sinf(a)*(h+raise)*f);
        };
        for(int i=0;i<36;i++){
            float a=i*PI/36,b=(i+1)*PI/36;
            for(float s:{-1.f,1.f}){
                m.quad(edge(a,s*.016,.12),edge(b,s*.016,.12),edge(b,s*.81,.12),edge(a,s*.81,.12),0x41504d,5);
                m.quad(edge(a,s*.81,.12),edge(b,s*.81,.12),edge(b,s*.81,-.03),edge(a,s*.81,-.03),0x252e2d,5);
                m.beam(edge(a,s*.8,.12),edge(b,s*.8,.12),.04,0x71847f,5,5);
            }
        }
    }
}
inline void sconce(Mesh&m,V p,float r=.10f) {
    m.box(p,V(.25,.41,.17),0x4c4038,5);
    m.box(p-V(0,0,.079),V(.19,.34,.07),0xffcb7d,4);
    m.light(p-V(0,0,.17),lamp,r);
}
inline void portal(Mesh&m,V p,float w,float h,Color glow){
    m.box(p,V(w+.23,h+.23,.20),grout);
    m.box(p-V(0,0,.1),V(w+.08,h+.09,.10),frame,5);
    m.box(p-V(0,0,.154),V(w-.11,h-.12,.05),glow,11);
    for(int i=-1;i<=1;i++)m.box(p+V(i*w*.25,0,-.20),V(.036,h,.05),bronze,5);
    for(int i=-2;i<=2;i++)m.box(p+V(0,i*h*.18,-.202),V(w,.04,.05),bronze,5);
    m.box(p+V(0,-h*.5f-.07f,-.16),V(w+.31,.16,.34),cornice,12);
    m.box(p+V(0,h*.5f+.07f,-.16),V(w+.32,.17,.34),cornice,12);
}
inline void pier(Mesh&m,V p,float w,float h){
    m.box(p+vertical*h*.5,V(w,h,.72),alabaster,12);
    m.box(p+vertical*.32,V(w+.17,.64,.94),stone,12);
    m.box(p+vertical*.69,V(w+.22,.11,.99),cornice,12);
    for(int i=-2;i<=2;i++)
        m.box(p+V(w*.174f*i,h*.5f+.24f,-.371),V(.045,h-1.20,.046),stone,12);
    for(int i=0;i<3;i++)
        m.box(p+vertical*(h-.30f+i*.1f),V(w+.05f+i*.12f,.11,.80f+i*.08f),i==1?stone:cornice,12);
}
inline void smallTower(Mesh&m,V p){
    // Drum faced in pilasters, shallow observation windows, and a rotating copper roof.
    ring(m,p,5.86,8.03,stone,12);
    ring(m,p+vertical*.41,5.97,.48,grout);
    ring(m,p+vertical*7.44,6.07,.24,cornice,12);
    ring(m,p+vertical*7.68,5.98,.25,alabaster,12);
    ring(m,p+vertical*7.93,6.13,.11,cornice,12);
    ring(m,p+vertical*8.04,5.01,4.22,alabaster,12);
    ring(m,p+vertical*8.10,5.14,.29,stone,12);
    ring(m,p+vertical*11.66,5.17,.17,grout,12);
    ring(m,p+vertical*11.83,5.24,.18,cornice,12);
    for(int i=0;i<20;i++){
        float a=i*PI*.1f;
        V e=radial(a),s=radial(a+PI*.05);
        m.box(p+e*5.86+vertical*4.12,V(.23,6.44,.54),alabaster,12,a);
        m.box(p+s*5.84+vertical*3.63,V(.17,2.62,.71),0x624e37,11,a);
        for(int j=-1;j<=1;j++)
            m.box(p+s*5.954+vertical*(3.63+j*.59),V(.08,.065,.71),frame,5,a);
        m.box(p+e*5.01+vertical*10.04,V(.23,3.18,.25),cornice,12,a);
        if(i%2==0){
            m.box(p+s*4.99+vertical*10.12,V(.15,1.66,.49),0x5a4636,11,a);
            m.box(p+s*5.1+vertical*10,V(.11,.08,.53),bronze,5,a);
        }
        if(i%4==1) {
            V l=p+e*5.45+vertical*8.21f;
            m.box(l,V(.25,.33,.22),0xffce83,4,a);
            m.light(l+vertical*.24,0xffc57a,.12);
        }
    }
    cupola(m,p+vertical*12.26,4.8,4.49,false,p.x>2500?-1.67f:-.85f);
}
inline void entrance(Mesh&m,V o){
    // Deep, recessed entrance and tiered cornices. Straight bronze letters follow
    // the inscribed lintel, as individual solid strokes in the building itself.
    m.box(o+V(0,5.74,-2),V(15.75,11.48,16),stone,12);
    m.box(o+V(0,6.61,-1),V(14.08,12.48,14.87),alabaster,12);
    m.box(o+V(0,12.98,-1),V(14.45,.30,15.42),cornice,12);
    m.box(o+V(0,13.15,-1),V(13.85,.11,14.93),grout);
    m.box(o+V(0,5.0,-10.02),V(10.4,8.8,.36),0x484037);
    for(int i=-1;i<=1;i++){
        portal(m,o+V(i*3.08,4.74,-10.25),2.55,7.32,0xb99362);
        for(int side:{-1,1}){
            V panel=o+V(i*3.08+side*.60,2.07,-10.55);
            m.box(panel,V(1.2,2.8,.19),bronze,5);
            m.box(panel-V(0,0,.104),V(1.02,2.17,.06),0xd5a369,11);
            m.box(panel+V(-side*.46,-.4,-.165),V(.05,.61,.08),0x847350,5);
        }
    }
    for(int i=0;i<4;i++)pier(m,o+V((i-1.5)*3.08,.60,-10.88),.71,8.61);
    for(int s:{-1,1}){
        m.box(o+V(s*6.56,5.45,-10.56),V(2.62,10.47,1.76),alabaster,12);
        for(float i:{-.88f,.88f})pier(m,o+V(s*6.56+i,.54,-11.27),.43,9.82);
        m.box(o+V(s*6.56,6.12,-11.49),V(1.16,3.84,.19),stone,12);
        for(int i=-2;i<=2;i++)m.box(o+V(s*6.56+i*.21,6.13,-11.6),V(.095,3.19-std::abs(i)*.35,.15),cornice,12);
        sconce(m,o+V(s*6.56,3.14,-11.7),.18);
    }
    m.box(o+V(0,9.87,-10.88),V(10.6,1.4,1.4),alabaster,12);
    for(int i=0;i<3;i++)
        m.box(o+V(0,10.68+.17*i,-10.71),V(16.05+i*.24,.2,2.19+i*.18),i==1?grout:cornice,12);
    m.box(o+V(0,11.19,-10.7),V(15.84,.43,2.1),stone,12);
    // Shallow cast bronze lettering, spaced in the centre of the portico.
    const char* glyphs[]={
        "40301001051636454323", // G
        "06003041423303 233546", // R
        "0040 2026 0646", // I
        "060040 0333", "060040 0333", "0040 2026 0646", "0040 2026", "0006 4046 0343",
        "", "103041453616050110", // O
        "06003041423303 3344453606", "4030100102133344453606", "40000646 0333",
        "06003041423303 233546", "002640", "062046 1333", "0040 2026",
        "103041453616050110", "06003041423303 233546", "002340 2326"};
    for(unsigned i=0;i<20;i++){
        auto point=[&](char x,char y){return o+V(4.62f-i*.469f-(x-'0')*.079f,10.12f-(y-'0')*.087f,-11.605);};
        V previous;
        bool begin=true;
        for(auto s=glyphs[i];*s;){
            if(*s==' '){begin=true;++s;continue;}
            V next=point(s[0],s[1]);s+=2;
            if(!begin)m.beam(previous,next,.033,bronze,5,6);
            previous=next;begin=false;
        }
    }
    for(int i=0;i<5;i++){
        m.box(o+V(0,.07+i*.131,-14.9f+.53*i),V(16.8-i*.17,.145,1.75),i%2?stone:alabaster,12);
    }
    for(float s:{-1.f,1.f,-.32f,.32f}){
        V p=o+V(s*8.16,0,-15.35),q=p+V(0,.56,2.51);
        m.beam(p,p+vertical*.89,.037,bronze,5);
        m.beam(q,q+vertical*.89,.037,bronze,5);
        m.beam(p+vertical*.89,q+vertical*.89,.04,bronze,5);
    }
}
inline void wing(Mesh&m,V o,int s){
    V w=o+V(19.43f*s,0,-.5);
    m.box(w+vertical*3.56,V(24,7.11,14.0),stone,12);
    m.box(w+vertical*.52,V(24.08,1.04,14.48),grout,12);
    m.box(w+vertical*.98,V(24.17,.15,14.62),cornice,12);
    m.box(w+vertical*6.66,V(24.3,.34,14.35),alabaster,12);
    m.box(w+vertical*6.91,V(24.7,.14,14.6),cornice,12);
    m.box(w+vertical*7.07,V(24.7,.09,14.6),0xaca494,12);
    for(int k:{-1,1}){
        m.box(w+V(0,7.42,k*7.05),V(24.3,.67,.43),stone,12);
        m.box(w+V(0,7.79,k*7.05),V(24.5,.12,.55),cornice,12);
        terraceRail(m,w+V(-11.88,7.11,k*6.59),w+V(11.88,7.11,k*6.59));
    }
    for(int i=0;i<7;i++){
        V p=o+V((9.18+i*2.64)*s,0,-7.54);
        portal(m,p+vertical*3.69,1.39,3.85,i%3==1?0x836449:0xb89869);
        pier(m,p+V(1.32*s,.98,-.20),.49,5.40);
        m.box(p+V(0,3.22,14.04),V(1.32,3.76,.15),0x8e7857,11);
        if(i%2==1)sconce(m,p+V(1.32*s,2.16,-.81),.091);
    }
    // Steps rise between the front parapets to the telescope galleries.
    V foot=o+V(s*26.91,0,-20.34);
    for(int i=0;i<39;i++){
        float h=(i+1)*.1824f;
        m.box(foot+V(0,h*.5, .32*i),V(3.52,h,.325),stone,12);
        m.box(foot+V(0,h-.023,.32*i-.142),V(3.56,.060,.11),cornice,12);
    }
    for(int f:{-1,1}){
        V a=foot+V(1.76*f,0,-.17),b=a+V(0,6.94,12.39);
        m.quad(a,a+vertical*.95,b+vertical*.95,V(b.x,a.y,b.z),alabaster,12);
        m.beam(a+vertical*.93,b+vertical*.93,.129,alabaster,12);
        terraceRail(m,a-V(f*.23,0,0),b-V(f*.23,0,0));
    }
    m.box(o+V(s*30,3.55,.15),V(12,7.1,15.36),stone,12);
    smallTower(m,o+V(31.54*s,.01,.14));
    // Parapets and the push of the stone piers at the outer corners.
    for(int i=0;i<3;i++){
        V p=o+V(s*(31.1+i*2.13),0,-7.58);
        portal(m,p+vertical*3.73,1.04,3.47,0x746149);
        pier(m,p+V(1.05*s,.83,-.21),.47,5.87);
    }
    m.box(o+V(30*s,6.91,.15),V(12.42,.31,15.93),cornice,12);
    for(int i=0;i<6;i++){
        V p=o+V(36*s,0,-6.14+i*2.49);
        m.box(p+vertical*3.52,V(.15,3.77,1.26),0x836448,11);
        m.box(p+vertical*3.52,V(.18,.09,1.29),bronze,5);
        m.box(p+V(0,3.67,1.24),V(.42,6.33,.53),alabaster,12);
        m.box(p+V(0,6.6,1.24),V(.71,.41,.76),cornice,12);
    }
    terraceRail(m,o+V(36*s,7.12,-7.65),o+V(36*s,7.12,7.97));
    for(int i=0;i<7;i++){
        V p=o+V((s*(9+i*2.69)),7.32,-6.02);
        m.box(p,V(.33,.46,.31),bronze,5);
        m.light(p+vertical*.25f,lamp,.078);
    }
}
inline void planetarium(Mesh&m,V p){
    ring(m,p,12.86,11.46,stone,12,112);
    ring(m,p+vertical*7.40,13.05,.66,alabaster,12,112);
    ring(m,p+vertical*10.32,12.97,.43,cornice,12,112);
    ring(m,p+vertical*10.75,13.11,.16,grout,12,112);
    ring(m,p+vertical*10.91,13.20,.26,cornice,12,112);
    for(int i=0;i<44;i++){
        float a=i*2*PI/44;
        V r=radial(a);
        m.box(p+r*12.82+vertical*4.15,V(.58,7.69,.59),alabaster,12,a);
        m.box(p+r*12.82+vertical*7.21,V(.80,.5,.83),cornice,12,a);
        m.box(p+r*12.84+vertical*9.31,V(.27,2.44,.34),alabaster,12,a);
        if(i%2==0){
            V l=p+r*13.22+vertical*7.89;
            m.box(l,V(.38,.34,.3),0xfed08b,4,a);
            m.light(l+vertical*.22,0xffdfab,.09);
        }
    }
    cupola(m,p+vertical*11.47,12.98,11.24,true,0);
}
inline void monument(Mesh&m,V p){
    // Astronomers Monument and the armillary sphere above it.
    for(int i=0;i<4;i++)ring(m,p+vertical*(i*.17),3.20-i*.41,.17,alabaster,12,12);
    for(int i=0;i<6;i++){
        V a=radial(PI*i/3),b=radial(PI*(i+1)/3),c=radial(PI*(i+.5)/3);
        m.quad(p+a*1.34,p+b*1.34,p+b*.34+vertical*9.34,p+a*.34+vertical*9.34,stone,12);
        m.beam(p+a*1.34+vertical*.5,p+a*.34+vertical*9.25,.09,cornice,12,5);
        m.beam(p+c*1.28+vertical*1.48,p+c*1.09+vertical*4.21,.45,alabaster,12,6);
        m.ell(p+c*1.18+vertical*4.39,V(.3,.41,.31),stone,12,8,5);
        m.light(p+c*1.72+vertical*.91,0xffcd95,.074);
    }
    V center=p+vertical*10.37;
    ring(m,p+vertical*9.34,.54,.19,alabaster,12,8);
    for(int i=0;i<24;i++){
        float a=i*PI/12,b=(i+1)*PI/12;
        for(V u:{V(1,0,0),V(0,0,1),V(.707,0,.707)})
            m.beam(center+u*cosf(a)+vertical*sinf(a),center+u*cosf(b)+vertical*sinf(b),.031,0x846f47,5,5);
        m.beam(center+radial(a),center+radial(b),.053,0x6f6242,5,5);
    }
}
inline void terraceVisitor(Mesh&m,V p,RNG&r){
    float h=r.f(.86,1.09);
    V a=radial(r.f(0,6.28)),k=radial(r.f(0,2.54));
    Color shirt[]={0x475b67,0x805348,0x45423b,0xc4b49f,0x23282e,0x5b4b49,0x75685f};
    Color jacket=shirt[r.next()%7];
    for(int s:{-1,1}){
        m.beam(p+a*(s*.14)+vertical*.023,p+a*(s*.086)+vertical*(.83*h),.083,0x313039,0,5);
        m.beam(p+a*(s*.172)+vertical*(1.31*h),p+a*(s*.236)+k*.17+vertical*(.97*h),.069,jacket,0,5);
    }
    m.ell(p+vertical*(1.113*h),V(.234,.398*h,.191),jacket,0,6,4);
    m.ell(p+vertical*(1.524*h),V(.113,.146*h,.116),0x96705b,0,6,4);
    m.ell(p+vertical*(1.601*h),V(.135,.105*h,.13),0x302921,0,6,3);
}
inline void grounds(Mesh&m,V o){
    RNG r(1932);
    m.box(o+V(0,-1.03,-8.55),V(84,2.13,80.82),0xafa38f,12);
    // Expansion joints and limestone pavers in the front apron.
    for(int i=-13;i<14;i++)for(int j=0;j<5;j++){
        m.box(o+V(i*3.08,.034,-9.5-j*3.10),V(3.058,.032,3.077),shade(0xc2b7a5,r.f(.97,1.01)),12);
    }
    for(float s:{-1.f,1.f}){
        m.box(o+V(11.63*s,.068,-36.41),V(20,.061,24.43),0x627048);
        m.box(o+V(23.60*s,.062,-36.41),V(1.3,.061,24.4),stone,12);
        for(int i=0;i<8;i++){
            V p=o+V(22.83*s,.12,-24.7-i*3.3);
            m.box(p,V(.34,.24,.35),0x434542,5);
            m.light(p+vertical*.185,lamp,.102);
        }
        // Southern and perimeter walkways.
        for(int i=-1;i<=5;i++)
            m.box(o+V(36.34*s,.052,12.6+i*3.04),V(10.8,.044,3.03),shade(0xc7bda9,r.f(.97,1.03)),12);
        terraceRail(m,o+V(41.77*s,.065,-21.9),o+V(41.77*s,.065,31.77));
        m.box(o+V(41.65*s,.206,4.95),V(.45,.31,53.74),stone,12);
        m.box(o+V(31.75*s,.095,-35.8),V(12.41,.11,25.16),0x5b6442);
        for(int i=0;i<6;i++){
            V a=o+V(39.53*s,.23,-21.5+i*9.21);
            m.beam(a,a+vertical*3.13,.075,bronze,5);
            m.ell(a+vertical*3.29,V(.24,.35,.24),0xffd893,4);
            m.light(a+vertical*3.36,lamp,.247);
            m.box(a+vertical*3.61,V(.43,.08,.43),bronze,5);
        }
        for(int i=0;i<6;i++){
            V p=o+V(s*r.f(29,37),.09,-25.5-i*3.89);
            float size=r.f(.73f,1.19f);
            m.beam(p,p+vertical*(4*size),.207,0x544231);
            for(int j=0;j<21;j++){
                V dir=radial(r.f(0,6.28));
                V q=p+dir*r.f(.05,2.05)*size+vertical*(r.f(2.92,5.73)*size);
                m.beam(p+vertical*(size*(1.84f+.07f*j)),q,.072,0x483a2d,0,5);
                Color core=shade(0x4f5a36,r.f(.76,1.4));
                m.ell(q,V(.69,.58,.67)*size,core,1,7,4);
                RNG foliage(90841+i*731+j);
                for(int k=0;k<22;k++){
                    V tip=radial(k*2.39996f+foliage.f(-.24,.24));
                    V end=q+(tip*foliage.f(.51,1.17)+vertical*foliage.f(-.66,.91))*size;
                    V side=cross(tip,vertical)*size;
                    V root=mix(q,end,.4);
                    Color c=shade(core,foliage.f(.81,1.5));
                    m.tri(q-side*.12,q+side*.12,end,c,1);
                    for(int h=0;h<6;h++){
                        V a=radial(h*2.39996f+foliage.f(-.27,.27));
                        V sprig=mix(root,end,.24+h*.13);
                        V blade=sprig+(a*foliage.f(.22,.48)+vertical*foliage.f(-.12,.39))*size;
                        V rim=cross(a,vertical)*size*foliage.f(.075,.16);
                        m.tri(sprig-rim,sprig+rim,blade,shade(c,foliage.f(.75,1.31)),1);
                    }
                }
            }
        }
    }
    terraceRail(m,o+V(-41.77,.08,31.67),o+V(41.77,.08,31.67));
    ring(m,o+V(0,.098,-35.45),8.71,.03,0xb8ad96,12);
    ring(m,o+V(0,.128,-35.45),7.62,.03,0xc9bfa9,12);
    monument(m,o+V(0,.165,-35.45));
    for(int i=0;i<98;i++){
        int s=i%2==0?1:-1;
        V p;
        if(i<34)p=o+V(s*r.f(9.13,26.21),7.15,r.f(-6,5));
        else if(i<82)p=o+V(r.f(-25,25),.062,r.f(-22,-16));
        else p=o+V(s*r.f(23,39),.07,r.f(9,28));
        terraceVisitor(m,p,r);
    }
}
} // namespace mt
inline void griffithStatic(Mesh&m){
    using namespace mt;
    grounds(m,griff);
    planetarium(m,griff+V(0,.02,15.36));
    for(int s:{-1,1})wing(m,griff,s);
    entrance(m,griff);
}
inline Camera griffithCamera(float t){
    float u=clamp((t-43.f)/8.f),a=mix(-.709f,.558f,u),r=mix(94.f,76.f,u)-4.4f*sinf(PI*u);
    V eye=mt::griff+V(r*sinf(a),29.5-5.5*sinf(u*PI)+3.5*u,-r*cosf(a));
    V aim=mt::griff+V(-2.5+6.7*u,12.0+4.1*u,1.8+4.1*u);
    return {eye,aim,33.4f-.3f*u,-.58f+.85f*u};
}

namespace mt {
// Local lateral and forward axes at the overlook. The mountains are beyond +forward.
const V forward=norm(V(-.91,0,.414)), lateral=cross(forward,vertical);
inline V vista(float x,float y,float z){return trail+lateral*x+vertical*y+forward*z;}
inline void rock(Mesh&m,V p,V scale,float turn,Color c,RNG&r){
    constexpr int n=7;
    V lo[n],med[n],hi[n],peak=p+vertical*scale.y;
    auto point=[&](float a,float h,float f){
        V v=radial(a+turn);
        return p+V(v.x*scale.x*f,h*scale.y,v.z*scale.z*f);
    };
    for(int i=0;i<n;i++){
        float a=i*PI*2/n;
        lo[i]=point(a,-.17,r.f(.84,1.12));
        med[i]=point(a+.13,r.f(.19,.55),r.f(.84,1.0));
        hi[i]=point(a+.21,r.f(.71,.98),r.f(.37,.79));
    }
    auto edge=[&](V a,V b){
        V q=(a+b)*.5;
        unsigned seed=unsigned(int(q.x*541.0f))*173u+unsigned(int(q.y*803.0f))*7349u+unsigned(int(q.z*427.0f))*8423u;
        float amount=.055f+.000003f*(int(hash32(seed)&65535)-32768);
        return q+norm(q-p)*len(a-b)*amount;
    };
    auto face=[&](auto&& sub,V a,V b,V d,Color base,int count)->void{
        if(count>0){
            V ab=edge(a,b),bd=edge(b,d),da=edge(d,a);
            sub(sub,a,ab,da,base,count-1);sub(sub,ab,b,bd,base,count-1);
            sub(sub,bd,d,da,base,count-1);sub(sub,ab,bd,da,base,count-1);
        }else{
            V normal=norm(cross(b-a,d-a));
            if(dot(normal,(a+b+d)/3-p)<0)normal=-normal;
            auto put=[&](V v){m.vertex(v,norm(normal+norm(v-p)*.97),base,16);};
            put(a);put(b);put(d);
        }
    };
    int levels=scale.x>.22?2:scale.x>.12?1:0;
    for(int i=0;i<n;i++){
        int j=(i+1)%n;
        Color l=shade(c,r.f(.83,1.05)),u=shade(c,r.f(.85,1.05));
        face(face,lo[i],med[i],med[j],l,levels);
        face(face,lo[i],med[j],lo[j],l,levels);
        face(face,med[i],hi[i],hi[j],u,levels);
        face(face,med[i],hi[j],med[j],u,levels);
        face(face,hi[i],peak,hi[j],shade(c,r.f(.84,1.07)),levels);
    }
}
inline void chaparral(Mesh&m,V p,float size,RNG&r){
    for(int j=0;j<17;j++){
        V a=radial(r.f(0,2*PI));
        V side=cross(a,vertical)*size;
        V origin=p+a*(r.f(.02,.38)*size);
        V bend=origin+(vertical*r.f(.18,.61)+a*.11)*size;
        V tip=bend+(vertical*r.f(.16,.32)+a*r.f(.09,.33))*size;
        Color c=shade(j%2?0x957448:0xb49152,r.f(.71,1.29));
        m.quad(origin-side*.012,bend-side*.008,bend+side*.008,origin+side*.012,c,1);
        m.tri(bend-side*.008,tip,bend+side*.008,c,1);
        if(j%4==0){
            V seed=mix(bend,tip,.69);
            m.tri(seed-side*.015,tip+vertical*.051,seed+side*.015,0xd9ba75,1);
        }
    }
}
inline void overlook(Mesh&m){
    RNG r(643);
    // Leave a dirt spine in the middle of the trail for the walking cycles.
    for(int i=0;i<1390;i++){
        V p=vista(r.f(-7.6,7.6),0,r.f(-8.5,7.5));
        float z=dot(p-trail,forward),x=dot(p-trail,lateral);
        bool path=(z<1.45f&&std::abs(x)<3.02);
        if(path&&i>690)continue;
        p.y=ground(p.x,p.z)-.009f;
        float size=path?r.f(.014,.052):r.f(.028,.118);
        if(!path&&i%17==0)size*=3.2;
        if(!path&&z>2.21&&i%14==0)size=std::min(.72f,size*4.7f);
        Color c=shade(i%4==1?0x866b58:0xb69a76,r.f(.64,1.28));
        rock(m,p,V(size,.64*size,size*r.f(.72,1.71)),r.f(0,3.1),c,r);
        if(!path&&i%4==1)chaparral(m,p,r.f(.16,.74),r);
    }
    for(int i=0;i<37;i++){
        V p=vista(r.f(-7,7),0,r.f(2.4,6.92));
        p.y=ground(p.x,p.z)-.019;
        rock(m,p,V(.68,.35,.41)*r.f(.32,1.52),r.f(0,3.14),shade(0x947e62,r.f(.71,1.24)),r);
    }
}

struct Walker {
    Mesh& m;
    V base,rt,fw;
    float t,scale;
    int who;
    Color cloth,trouser,skin,hair,bag;
    V local(float x,float y,float z)const{return base+(rt*x+vertical*y+fw*z)*scale;}
    V delta(float x,float y,float z)const{return (rt*x+vertical*y+fw*z)*scale;}

    // Elliptical rings follow the limbs and torso. Baked in local space,
    // wrinkles in the cotton move along the direction of the gusts.
    struct Section{float u,w,d,offset;};
    void shape(V a,V b,V width,std::initializer_list<Section> profile,Color c,int mat=10,float ripple=0){
        V v=norm(b-a),f=norm(cross(width,v)),w=cross(v,f);
        constexpr int n=28;
        V prev[n],pn[n];int id=0;
        for(auto& s:profile){
            V xy[n],nn[n];
            for(int j=0;j<n;j++){
                float u=j*2*PI/n;
                float breeze=1+ripple*(sinf(3.3*t+5*u-2*s.u)+.55f*sinf(6.6*t-4*u+2*s.u));
                V center=mix(a,b,s.u)+f*(s.offset*scale);
                xy[j]=center+(w*(s.w*cosf(u))+f*(s.d*sinf(u)))*(scale*breeze);
                nn[j]=norm(w*(s.d*cosf(u))+f*(s.w*sinf(u)));
            }
            for(int j=0;j<n;j++){
                int k=(j+1)%n;
                if(id==0)m.tri(a,xy[j],xy[k],c,mat);
                else plane(m,prev[j],xy[j],xy[k],prev[k],pn[j],nn[j],nn[k],pn[k],c,mat);
            }
            for(int j=0;j<n;j++){prev[j]=xy[j];pn[j]=nn[j];} id++;
        }
        for(int j=0;j<n;j++)m.tri(b,prev[j],prev[(j+1)%n],c,mat);
    }
    void boot(V a,int s,float swing){
        V front=fw+rt*(s*.08f),heel=a-vertical*(.065f*scale)-front*(.08f*scale);
        V toe=a-vertical*(.07f*scale)+front*(.18f*scale);
        shape(heel,toe,rt,{{0,.046,.036,0},{.23,.058,.075,.028},{.52,.057,.052,.012},{.78,.062,.043,.005},{1,.043,.029,0}},0x5b493a);
        shape(heel-vertical*.021*scale,toe-vertical*.02*scale,rt,{{0,.055,.018,0},{.47,.061,.017,0},{.84,.064,.02,0},{1,.05,.016,0}},0x292625);
        shape(a-vertical*.03*scale,a+vertical*.11*scale,rt,{{0,.064,.065,0},{.74,.062,.066,0},{1,.051,.05,0}},0x564b3d);
        for(int i=0;i<3;i++)
            m.beam(a+delta(-.046,.028-i*.017,.061+i*.019),a+delta(.046,.026-i*.017,.069+i*.021),.005,0x94846d,0,5);
    }
    void leg(V hip,V ankle,int s,float swing){
        float upper=.432*scale,lower=.442*scale,d=len(ankle-hip);
        V axis=norm(ankle-hip),bend=norm(fw-axis*dot(fw,axis));
        float u=(d*d+upper*upper-lower*lower)/(2*d);
        V knee=hip+axis*u+bend*sqrtf(std::max(0.f,upper*upper-u*u));
        shape(hip+vertical*.025*scale,knee-vertical*.03*scale,rt,
            {{0,.089,.102,0},{.25,.094,.1,0},{.54,.089,.094,0},{.80,.066,.073,0},{.94,.071,.077,0},{1,.062,.060,0}},trouser);
        shape(knee+vertical*.045*scale,ankle+vertical*.08*scale,rt,
            {{0,.065,.071,0},{.17,.063,.063,.002},{.40,.067,.077,.009},{.75,.055,.058,0},{.92,.058,.059,0},{1,.048,.05,0}},trouser);
        boot(ankle,s,swing);
    }
    void hand(V wrist,V aim,int s,float point){
        V out=norm(rt-aim*dot(aim,rt)),across=norm(cross(out,aim));
        shape(wrist,wrist+aim*(.089*scale),out,{{0,.026,.025,0},{.33,.024,.038,0},{.9,.020,.039,0},{1,.017,.035,0}},skin,0);
        for(int i=0;i<4;i++){
            V root=wrist+(aim*.079+across*((i-1.5)*.017))*scale;
            float curl=(i==0?1-point:1);
            V a=norm(aim-out*(s*curl*.36)),b=norm(aim-out*(s*curl*2.2));
            float size=(i==3?.049f:i==1?.076f:.069f)*scale;
            V mid=root+a*(size*.53);
            m.beam(root,mid,.009*scale,skin,0,5);
            m.beam(mid,mid+b*(size*.47),.0078*scale,skin,0,5);
        }
        V thumb=wrist+(across*(-.021)+aim*.024)*scale;
        m.beam(thumb,thumb+(aim*.047-across*.022-out*(s*.014))*scale,.013*scale,skin,0,6);
    }
    void arm(V shoulder,int s,float swing,float reach){
        float phase=swing*s+.054f;
        float theta=mix(phase,1.48f,reach),el=mix(phase+.42f,1.84f,reach);
        V upper=norm(fw*sinf(theta)-vertical*cosf(theta)+rt*(s*(.186+.43*reach)));
        V lower=norm(fw*sinf(el)-vertical*cosf(el)+rt*(s*(.012+.47*reach)));
        V elbow=shoulder+upper*(scale*.301),wrist=elbow+lower*(scale*.238);
        shape(shoulder-upper*(.048*scale),elbow+upper*(.038*scale),rt,
              {{0,.049,.05,0},{.15,.079,.087,0},{.40,.078,.076,0},{.76,.064,.063,0},{1,.055,.06,0}},cloth,10,.019f);
        shape(elbow-lower*(.048*scale),wrist,rt,{{0,.054,.058,0},{.21,.059,.060,0},{.43,.054,.056,0},{.77,.045,.049,0},{.89,.051,.053,0},{1,.036,.038,0}},cloth,10,.022f);
        hand(wrist,lower,s,reach);
    }
    void head(V neck,float angle,float look){
        V center=neck+delta(0,.166,.024);
        V side=rt*cosf(angle)-fw*sinf(angle),face=fw*cosf(angle)+rt*sinf(angle);
        V up=vertical*cosf(look)-face*sinf(look);
        face=face*cosf(look)+vertical*sinf(look);
        V chin=center-up*(scale*.124);
        shape(neck-vertical*(.065*scale),center,rt,{{0,.061,.061,0},{.5,.053,.052,0},{1,.062,.061,0}},skin,0);
        shape(chin,center+up*(.12*scale),side,{{0,.034,.053,.04},{.22,.061,.083,.013},{.52,.073,.096,0},{.78,.074,.089,-.003},{.96,.054,.067,-.003},{1,.031,.029,0}},skin,0);
        for(float s:{-1.f,1.f})m.ell(center+side*(.072*s*scale),V(.013,.031,.018)*scale,skin,0,7,4);
        m.ell(center+face*(.091*scale)-up*(.019*scale),V(.015,.026,.018)*scale,skin,0,7,5);
        shape(center-face*(.053*scale)-up*(.038*scale),center-face*(.022*scale)+up*(.128*scale),side,
              {{0,.055,.055,-.011},{.20,.074,.076,-.007},{.4,.081,.087,-.003},{.65,.082,.1,.004},{.77,.078,.095,.004},{.86,.071,.087,.002},{.93,.059,.069,0},{.982,.038,.043,0},{1,.009,.012,0}},hair,10);
        RNG strands(1281+who);
        for(int j=0;j<87;j++){
            float a=strands.f(-1.36f,1.36f),h=strands.f(.18f,.86f),k=1-.42f*smooth(.56,1,h);
            V q=center+side*(.077f*sinf(a)*scale*k)-face*((.033f+.086f*cosf(a)*k)*scale)+up*((-.032f+.165f*h)*scale);
            V end=q-face*(strands.f(.003,.008)*scale)+up*(strands.f(.006,.019)*scale);
            m.tri(q-side*.004,q+side*.004,end,shade(hair,strands.f(.69,1.43)),10);
        }
        if(who==1){
            V end=center-face*(.118*scale);
            for(int i=0;i<7;i++){
                V next=end+delta(.018*sinf(t*4-i*.8),-.022f,-.024f+.009*sinf(t*3-i*.5));
                m.beam(end,next,(.029-.002*i)*scale,hair,10,8);end=next;
            }
        }
        if(who!=2){
            Color cap=who==0?0x4e5243:0xd8b88e;
            V brim=center+up*(.048*scale);
            shape(brim,brim+up*(.096*scale),side,{{0,.089,.112,0},{.35,.087,.108,0},{.55,.082,.103,0},{.74,.073,.09,0},{.86,.061,.076,0},{.95,.041,.054,0},{1,.015,.017,0}},cap);
            m.ell(brim+up*.096f,{.009,.006,.009},shade(cap,.79),10,10,6);
            shape(brim,brim+up*.016,side,{{0,.09,.113,0},{1,.089,.112,0}},shade(cap,.8));
            shape(brim-face*(.041*scale),brim+face*(.185*scale)-up*(.022*scale),side,{{0,.062,.007,0},{.6,.089,.01,0},{.93,.071,.008,0},{1,.035,.006,0}},cap);
        }
    }
    void rucksack(V hip,V shoulder,float height){
        V lo=hip+delta(0,.095,-.163),hi=shoulder+delta(0,.03,-.143);
        shape(lo,hi,rt,{{0,.11,.067,0},{.11,.146,.109,0},{.59,.156,.112,0},{.9,.14,.104,0},{1,.091,.069,0}},bag);
        V pocket=mix(lo,hi,.24)+delta(0,0,-.09);
        V mid=mix(lo,hi,.58)+delta(0,0,-.112);
        for(int j=0;j<12;j++){
            float a=-1.18f+j*.196f,b=a+.196f;
            auto zip=[&](float q){return mid+delta(.158*sinf(q),.05+.034*cosf(q),.11*(1-cosf(q))-.004);};
            m.beam(zip(a),zip(b),.0045*scale,0x29231c,10,5);
        }
        m.beam(mid+delta(.042,.078,.002),mid+delta(.052,.041,-.01),.0038,0xa5a095,5);
        for(int side:{-1,1}){
            V anchor=mid+delta(side*.094,.057,.016);
            m.beam(anchor,anchor+delta(0,-.13,0),.008f,shade(bag,.54),10);
            m.box(anchor+delta(0,-.088,-.002),{.026,.032,.022},0x252423,10);
        }
        shape(pocket-vertical*.084,pocket+vertical*.116,rt,{{0,.102,.03,0},{.13,.125,.048,0},{.86,.126,.054,0},{1,.11,.039,0}},shade(bag,.78));
        for(int s:{-1,1}){
            V strap=hi+delta(s*.115,-.043,.052),over=shoulder+delta(s*.133,.035,.002);
            m.beam(strap,over,.026*scale,0x2b2821,10);
            m.beam(over,shoulder+delta(s*.154,-.17,.083),.026*scale,0x2b2821,10);
            m.beam(lo+delta(s*.137,.13,-.07),hi+delta(s*.115,-.051,-.055),.012*scale,0x302b27,10);
        }
        m.beam(lo+delta(.147,.031,0),lo+delta(.162,.239,0),.039*scale,0x7f9390,5);
        m.beam(lo+delta(.162,.232,0),lo+delta(.163,.262,0),.024*scale,0x292725,5);
    }
    void pose(){
        float start=who==0?33.07f:who==1?33.88f:33.47f;
        int count=who==0?5:who==1?7:6;
        float q=clamp((t-start)*(who==0?1.57f:1.68f),0,(float)count);
        int step=std::min((int)q,count-1);
        float u=q-step,ending=smooth(count-1.25f,count,q);
        float stride=who==0?.599f:.556f;
        float smoothQ=q-.5f-(q-count+1)*.32f*smooth(count-1,count,q);
        float center=(smoothQ-count+.82f)*stride;
        float shift=(.029*cosf(PI*q))*(1-.48f*ending)+.012f*sinf(t*1.98f+who)*ending;
        V hip=local(shift,.943f-.023f*cosf(2*PI*q)*(1-ending)+.027f*ending,center);
        for(int s:{-1,1}){
            bool moving=(step%2==0)==(s==1);
            float swing=moving?sinf(PI*u):0;
            float planted=(step-count+.82f)*stride;
            float advance=moving?mix(-1.f,step+1==count?.36f:1.f,smooth(.036,.965,u))*stride:0;
            V ankle=local(.127f*s,.111f+swing*.142f,planted+advance);
            leg(hip+delta(.091f*s,0,0),ankle,s,swing);
        }
        float raise=who==0?smooth(36.61,37.55,t)*(1-smooth(38.56,39.85,t)):0;
        float lean=.067f-.051f*ending+.014f*sinf(1.96*t+who)*ending;
        float turn=.071f*cosf(PI*q)*(1-ending)+raise*.09f;
        V shoulder=hip+delta(-shift*.41,.49f+.005f*sinf(3.4*t),lean);
        shape(hip-delta(0,.079,0),shoulder+delta(0,.044,0),rt,
              {{0,.184,.142,0},{.108,.17,.131,0},{.17,.183,.132,0},{.37,.158,.114,0},{.65,.191,.127,0},{.88,.218,.112,0},{.96,.189,.098,0},{1,.092,.083,0}},cloth,10,.036);
        for(int s:{-1,1})arm(shoulder+delta(s*.186,-.031,s*turn),s,.34f*cosf(PI*q)*(1-ending)-.103f+ending*.023f*sinf(2*t),s==1?raise:0);
        rucksack(hip,shoulder,.51);
        shape(shoulder-delta(0,.044,.011),shoulder+delta(0,.079,.002),rt,
              {{0,.145,.102,0},{.64,.133,.104,0},{1,.081,.084,0}},shade(cloth,.76),10,.027);
        head(shoulder+delta(0,.024,.026),.083*sinf(t*1.56+who)+.42*raise+.33*(who==1)*smooth(37,38,t),.064*ending-.111*(1-ending));
    }
};
inline void flight(Mesh&m,float t){
    RNG r(814);
    for(int i=0;i<8;i++){
        float j=(i+1)/2,s=i%2==0?1:-1;
        float speed=r.f(9.05,11.13),span=r.f(.52,.79);
        float phase=t*r.f(15,18)+i*1.72f,beat=sinf(phase);
        float glide=smooth(-.38,.61,sinf(t*2.66f+i*2.54f));
        float x=(t-37.06f)*speed-j*3.82f+r.f(-1.4,1.4);
        float y=r.f(4.95,8.07)+1.11*sinf(.60f*t+1.13f*i)+.048f*beat*glide;
        float z=33.1f+j*3.5f*s+(t-38)*.96f;
        V p=vista(x,y,z),heading=norm(lateral+forward*.1),wing=norm(cross(heading,vertical));
        m.ell(p,V(.119,.077,.212)*span,0x30271d,10,8,5);
        m.ell(p+heading*(.183*span)+vertical*.012,V(.064,.07,.083)*span,0x221e19,10,7,4);
        m.tri(p+heading*(.253*span)+vertical*.038,p+heading*(.365*span),p+heading*(.23*span)-vertical*.012,0x302922);
        m.tri(p,p-heading*(.51*span)-wing*(.12*span),p-heading*(.51*span)+wing*(.12*span),0x332d25);
        for(float side:{-1.f,1.f}){
            V a=wing*side;
            float up=.15+beat*.69*glide+.17f*sinf(1.98f*t+i)*side;
            float wr=.025+sinf(phase-.96f)*glide*.88f+.17f*sinf(t*1.98f+i)*side;
            V elbow=p+(a*cosf(up)+vertical*sinf(up))*(.49f*span);
            V wrist=elbow+(a*cosf(wr)+vertical*sinf(wr))*(.41f*span);
            V tip=wrist+(a*cosf(wr)+vertical*sinf(wr)-heading*.51f)*(.24f*span);
            m.quad(p+heading*.067,elbow+heading*.085,elbow-heading*.109,p-heading*.138,0x302a23,10);
            m.quad(elbow+heading*.085,wrist+heading*.036,wrist-heading*.095,elbow-heading*.109,0x322922,10);
            m.tri(wrist+heading*.036,tip,wrist-heading*.096,0x302d28,10);
            for(int k=0;k<5;k++){
                V h=heading*(.037-k*.035);
                m.tri(wrist+h,tip+h-heading*(.032*k)-a*(.016*k),wrist+h-heading*.051,0x302720,10);
            }
        }
    }
}
} // namespace mt
inline void hikeStatic(Mesh&m){mt::overlook(m);}
inline void hikeMotion(Mesh&m,float t){
    using namespace mt;
    for(int i=0;i<3;i++){
        float a=i==1?.13:i==0?.18:-.26;
        V f=forward*cosf(a)+lateral*sinf(a),w=lateral*cosf(a)-forward*sinf(a);
        V origin=i==0?vista(-1.56,0,1.26):i==1?vista(-.07,0,-.21):vista(1.68,0,.76);
        Color shirts[]={0xb37840,0xad4934,0x546b69},pants[]={0x41453b,0x333039,0x745e46},
              bags[]={0x3a504e,0x776546,0x4a4030};
        Walker h{m,origin,w,f,t,i==0?1.089f:i==1?.997f:1.049f,i,
                 shirts[i],pants[i],i==1?0xc99273u:0xa06448u,0x33261e,bags[i]};
        h.pose();
    }
    flight(m,t);
}
inline Camera hikeCamera(float t){
    float u=clamp((t-34)/9.f),v=smooth(0,1,u);
    float x=-4.56f+11.67f*u;
    float z=-17.76f+10.75f*u-.81f*sinf(PI*u);
    V eye=mt::vista(x,2.51f+1.19f*v,z);
    V target=mt::vista(-1.68f+6.56f*v,1.36f+1.37f*v,1+2.54f*u);
    return {eye,target,28.4f+.68f*v,.34f-.72f*u};
}
