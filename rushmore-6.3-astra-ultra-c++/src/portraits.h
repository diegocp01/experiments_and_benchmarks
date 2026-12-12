#pragma once
#include "land.h"

namespace portraits {
inline float bell(float x){return expf(-x*x);}
inline float gauss(float x,float y,float rx,float ry){return expf(-sq(x/rx)-sq(y/ry));}
struct Portrait {
    int id;
    Frame f;
    float width,height;
    float pick(float w,float j,float t,float l)const{return id==0?w:id==1?j:id==2?t:l;}
    V place(V p)const{return f(p*V(width,height,1));}
    float radius(float y)const{
        float r=curve(y,{{-17,7},{-10,5},{-9.6f,3.2f},{-8.9f,3.6f},{-7.5f,4.68f},{-5.9f,5.63f},{-3,6.1f},{-1.4f,6.45f},{2,6.37f},{5,6.49f},{7,6.15f},{8.7f,5.1f},{9.6f,3.6f},{10.3f,.1f}});
        return r+pick(.04f,-.52f,.58f,-.44f)*bell((y+4)/3.4f)
            +pick(.14f,-.25f,.61f,.105f)*bell((y+7.1f)/1.84f)
            +pick(.08f,.14f,.31f,-.32f)*bell((y-4.1f)/2.5f);
    }
    float profile(float y)const{
        return curve(y,{{-17,-1},{-11,-2.9f},{-9.7f,-3.35f},{-9,-1.31f},{-8.36f,.25f},{-7.6f,.61f},{-6.96f,.49f},{-6.12f,.04f},{-5.56f,.45f},{-4.6f,.63f},{-3.2f,.39f},{-2.2f,.23f},{-.65f,.05f},{.65f,-.08f},{1.88f,.66f},{2.38f,.65f},{3.61f,.3f},{5,.16f},{6.7f,-.27f},{8.16f,-1.26f},{9.4f,-3.38f},{10.3f,-7.6f}});
    }
    float eyeX()const{return pick(2.75f,2.59f,2.72f,2.72f);}
    float eyeY(float x)const{return .75f+pick(-.11f,.15f,-.12f,.13f)+pick(.014f,.025f,-.018f,-.031f)*x;}
    float lipY(float x)const{return pick(-4.97f,-5.18f,-5.12f,-5.22f)-pick(.23f,.13f,.36f,.37f)*sq(x/2.38f)-.075f*bell(x/.37f)+.036f*x;}
    float relief(float x,float y)const{
        float u=fabsf(x),d=0;
        float ex=u-eyeX(),ey=y-eyeY(x);
        // Deep orbital shelves are carved as planes, undercut more on the
        // inside. Preserve a different expression and focus on each portrait.
        float socket=smooth(3.51f,1.4f,fabsf(ex))*smooth(3.56f,1.4f,fabsf(ey));
        d+=pick(.18f,.04f,.25f,.32f)*socket*std::min(.84f,ey+.23f);
        d-=pick(.032f,.058f,.12f,.23f)*gauss(ex+.12f,ey-.8f+.26f*ex,1.7f,.18f);
        // Orbital bones, brow ridge, the pocket below the temple
        d-=pick(1.f,1.11f,1.07f,1.34f)*gauss(ex,ey,2.04f,1.22f);
        d-=.44f*gauss(u-5.61f,y-1.45f,.97f,2.31f);
        float brow=pick(1.03f,1.21f,.90f,1.04f)+pick(.18f,.08f,.12f,-.14f)*ex-.125f*ex*ex+.11f*(x<0);
        d+=pick(.79f,.58f,.84f,1.00f)*gauss(ex,ey-brow,1.94f,.49f);
        d+=.26f*gauss(u-.44f,y-2.23f,.44f,1.03f);
        d-=pick(.073f,.06f,.12f,.156f)*gauss(u-.58f-.17f*(y-2),y-2.96f,.148f,.82f);
        // Eyelid rolls merge into the zygomatic plane
        float eye=ex/pick(1.48f,1.36f,1.27f,1.43f), arch=1-eye*eye;
        float slope=pick(.018f,-.095f,.014f,-.068f)*ex;
        float upper=pick(.302f,.358f,.25f,.31f)*arch+slope, lower=-.297f*arch+slope;
        float mask=smooth(1.24f,.80f,fabsf(eye));
        d+=.53f*gauss(ex,ey,1.36f,.66f);
        // A drilled recess with a narrow stone catchlight projecting into the socket.
        float iris=sqrtf(sq((ex-(x<0?-.048f:.048f))/.478f)+sq((ey-.03f)/.49f));
        float opening=smooth(upper+.048f,upper-.042f,ey)*smooth(lower-.05f,lower+.04f,ey);
        float fleck=smooth(.16f,.066f,fabsf((x<0?-ex:ex)+.119f))*smooth(-.1f,.04f,ey);
        d-=opening*(.11f+.59f*smooth(1.08f,.82f,iris)*(1-fleck));
        d+=.135f*fleck*opening;
        d+=mask*(.30f*bell((ey-upper-.09f)/.176f)+.145f*bell((ey-lower+.05f)/.154f)
           -.168f*bell((ey-upper-.356f)/.12f)-.081f*bell((ey-lower+.24f)/.125f));
        d+=pick(.26f,.31f,.39f,.29f)*gauss(ex,ey+.91f-.16f*ex*ex,1.48f,.32f);
        d-=.124f*gauss(ex+.52f,ey+1.24f-.19f*ex*ex,1.72f,.145f);
        d-=pick(.06f,.12f,.09f,.18f)*gauss(ex-1.46f,ey+.42f+.46f*ex,.86f,.114f);
        d-=pick(.04f,.08f,.09f,.122f)*gauss(ex-1.64f,ey+.12f+.23f*ex,.87f,.097f);
        d+=pick(.04f,.146f,.198f,.15f)*gauss(ex,ey-2.58f,1.82f,.99f);
        for(int i=0;i<3;i++){
            float line=y-(3.42f+i*pick(.83f,.63f,.52f,.77f)+.09f*sinf(1.4f*x+i+id)+.018f*x*x+.061f*sinf(2.9f*x+id)*cosf(.68f*x+i));
            d-=pick(.033f,.054f,.042f,.084f)*gauss(x-.21f,line,3.49f,.072f);
        }
        d+=pick(.43f,.5f,.47f,.65f)*gauss(u-3.91f,y+1.46f,1.83f,1.16f);
        d-=pick(.25f,.33f,.05f,.87f)*gauss(u-4.3f,y+4.05f,1.25f,1.91f);
        d+=.28f*gauss(u-4.05f,y+5.92f,1.01f,1.19f);
        // Nose. The bridge widens into a planar tip with a sharp underside.
        float wing=pick(1.08f,1.02f,1.19f,1.05f),ny=y-pick(.02f,-.02f,.19f,-.19f);
        float ridgeWidth=curve(ny,{{-3.6f,.35f},{-2.56f,.72f},{-1.84f,.86f},{-.75f,.72f},{1,.67f},{2.3f,.94f}});
        float bridge=curve(ny,{{-3.43f,0},{-3.15f,.27f},{-2.85f,2.01f},{-2.54f,2.86f},{-2.24f,3.04f},{-1.75f,2.88f},{-.6f,2.18f},{.7f,1.28f},{1.74f,.42f},{2.81f,.02f},{3.8f,0}});
        float nx=(x+pick(.012f,.072f,-.064f,.046f)*ny)/(ridgeWidth*pick(1.046f,.92f,1.16f,.98f));
        d+=pick(.22f,.062f,.20f,.46f)*gauss(u-1.23f,ny+1.27f,.54f,1.45f);
        d-=pick(.097f,.046f,.15f,.26f)*gauss(u-1.87f,ny+1.37f,.52f,1.03f);
        d+=pick(1.032f,.979f,.92f,1.07f)*bridge*(.66f*expf(-.78f*nx*nx)+.34f*expf(-.45f*nx*nx*nx*nx));
        d+=pick(1.05f,1.09f,1.34f,1.12f)*gauss(u-wing,ny+2.43f,.55f,.54f);
        d-=.66f*gauss(u-wing+.11f,ny+2.79f-.2f*(u-1),.33f,.15f);
        d-=.28f*gauss(u-1.60f,ny+2.56f,.19f,.51f);
        // Nasolabial fold, philtrum and lips
        float fold=1.64f-.56f*(y+2.82f)-.065f*sq(y+3.28f);
        d+=.26f*gauss(u-fold+.56f,y+4.35f,.62f,1.60f);
        d-=pick(.146f,.168f,.246f,.247f)*gauss(u-fold,y+4.31f,.213f,1.69f);
        d+=.069f*gauss(u-.41f,y+3.93f,.31f,.66f);
        d-=.046f*gauss(u,y+3.74f,.24f,.62f);
        float lip=lipY(x),dy=y-lip;
        float l=smooth(pick(2.66f,2.50f,2.72f,2.7f),1.1f,u);
        d+=l*(pick(.246f,.32f,.31f,.246f)*bell((dy-.19f)/.23f)+pick(.33f,.414f,.37f,.355f)*bell((dy+.30f)/.292f)-.31f*bell(dy/.08f)-.11f*bell((dy+.79f)/.26f));
        d-=pick(.264f,.293f,.31f,.28f)*gauss(u-2.34f,dy,.32f,.35f);
        d+=.071f*gauss(u-1.96f,dy+.39f,.46f,.28f);
        d-=.085f*gauss(u-1.56f,dy+.63f,.61f,.127f);
        d-=.18f*gauss(u-2.52f+.12f*(dy+.3f),dy+.5f,.16f,.72f);
        d+=.29f*gauss(u-.84f,y+7.68f,1.15f,1.01f);
        d-=.60f*gauss(u-3.27f,y+7.78f,1.26f,1.14f);
        // Broad planes and asymmetries of the individual likenesses.
        d+=.07f*sinf(x*.85f+y*.37f)+.04f*sinf(y*1.38f-x*.62f);
        if(id==0){
            d+=.19f*gauss(u-3.24f,y+3.26f,2.18f,1.78f);
            d+=.087f*gauss(u-2.91f,y+6.18f,1.31f,1.45f);
            d-=.23f*gauss(x,y+5.21f,2.19f,.81f);
            d+=.12f*gauss(x,y+4,2.03f,.76f);
            d+=.22f*gauss(u-4.14f,y+4.62f,.97f,1.14f);
            d-=.14f*gauss(u-3.93f,y+5.56f+.21f*ex,1.21f,.5f);
            d+=.18f*gauss(u-1.33f,y+2.3f,.47f,.43f);
            d+=.18f*gauss(x,y+7.38f,2.55f,.78f);
            d+=.22f*gauss(u-2.55f,y-1.63f-.09f*u,1.54f,.38f);
            d-=.23f*gauss(x,y+2.16f,.66f,.55f);
            d+=.16f*gauss(u-1.43f,y+5.12f,.85f,.41f);
        }else if(id==1){
            d-=.31f*gauss(u-3.8f,y+3.72f,1.55f,1.31f);
            d+=.37f*gauss(x,y+7.76f,1.87f,1.25f);
            d+=.09f*gauss(x,y+.45f,.96f,.74f);
            d+=.18f*gauss(u-2,y-4.12f,1.72f,2.1f);
            d+=.17f*gauss(x,y+5.24f,1.83f,.68f);
            d+=.21f*gauss(u-3.39f,ey+1.69f,1.42f,.73f);
            d+=.11f*gauss(u-1.42f,y+.74f,.32f,1.01f);
            d-=.2f*gauss(u-2.23f,y+5.69f,.51f,.41f);
        }else if(id==2){
            d+=.62f*gauss(u-3.04f,y+2.66f,2.2f,1.71f);
            d+=.39f*gauss(x,y+5.68f,2.88f,1.68f);
            d+=.45f*gauss(u-4.52f,y+4.63f,1.44f,1.24f);
            d-=.139f*gauss(x,y+6.77f,1.35f,.37f);
            d+=.21f*gauss(u-1.83f,ey+.99f,.97f,.45f);
            d+=.23f*gauss(u-1.87f,y+7.65f,1.2f,1.04f);
            d-=.108f*gauss(u-2.21f,y+6.67f-.16f*x*x,1.75f,.21f);
        }else{
            d+=.50f*gauss(u-3.78f,y+1.97f,1.28f,.87f);
            d-=.31f*gauss(u-3.72f,y+3.7f,1.22f,.81f);
            d-=.23f*gauss(u-2.71f,y+3.78f,.66f,1.22f);
            d+=.27f*gauss(x+.06f,y+1.22f,.75f,1.03f);
            d+=.34f*gauss(u-.96f,y-2.28f,.75f,.75f);
            d-=.19f*gauss(u-1.09f-.13f*y,y-3.2f,.21f,.85f);
            d-=.19f*gauss(u-2.41f+.34f*(y+4.14f),y+4.51f,.207f,1.33f);
            d+=.32f*gauss(u-3.67f,y-2.05f+.12f*x,.98f,.37f);
            d-=.16f*gauss(u-3.43f,y+5.43f,.54f,1.62f);
            d+=.3f*gauss(x,y+5.46f,1.93f,.65f);
            d-=.17f*gauss(u-3.35f,ey+1.45f-.25f*ex*ex,1.05f,.124f);
        }
        return d;
    }
    V sample(float a,float y)const{
        float x=radius(y)*sinf(a);
        float c=cosf(a);
        float side=1-signpow(c,.83f);
        float center=smooth(.2f,1.f,c);
        float z=mix(-.61f,profile(y),.26f+.74f*center)-7.74f*side;
        if(c>0)z+=relief(x,y)*smooth(0,.42f,c);
        float top=smooth(7.16f,10.3f,y);
        z=mix(z,-7.58f+(z+7.58f)*radius(y)/6.88f,top*smooth(.91f,-.12f,c));
        if(y>9.85f)z=mix(z,-7.58f,smooth(9.85f,10.3f,y));
        return {x,y,z};
    }
    V front(float x,float y)const{return sample(asinf(std::clamp(x/radius(y),-.999f,.999f)),y);}
    #include "sculpt.inl"
    void build(Model& m)const{
        // Full wrap of each stone volume. Concentrate tessellation on the face.
        m.grid(458,343,marble,Carving,[&](float u,float v){
            float a=(u-.5f)*2;
            // Additional rings around the lower eyelids and mouth.
            float y=curve(v,{{0,-11},{.192f,-6.46f},{.36f,-3.9f},{.5f,-1.3f},{.66f,1.54f},{.76f,3.26f},{1,10.3f}});
            float theta=1.72f*a+1.42159265f*signpow(a,7);
            V p=sample(theta,y);
            // Slight changes in cutting plane on a hand-finished surface.
            V q=p+V(id*50.f);
            p.z+=.026f*fbm(q*1.37f,3)+.045f*value(q*.68f);
            p.x+=.018f*value(q*1.47f);
            return place(p);
        },true,true);
        finish(m);
    }
};
const Portrait sitters[4]={
    {0,{{-24,51,15.3f},.134f,.012f,-.022f},1.02f,1},
    {1,{{-7.99f,50.65f,8.27f},.223f,.149f,-.129f},1,1},
    {2,{{6.91f,45.29f,1.73f},.078f,-.071f,-.035f},.986f,.949f},
    {3,{{22.6f,47.6f,7.5f},-.387f,-.018f,.044f},1,1.074f}
};
inline void carve(Model& m){for(auto& h:sitters)h.build(m);}
}
