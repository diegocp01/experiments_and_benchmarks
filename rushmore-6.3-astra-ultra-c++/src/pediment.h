#pragma once
#include "crags.h"

// Continuous west-to-east shelf connecting the backs and bases of the
// sculptures to the mountain. Vertical joints break up the unfinished cuts.
inline void pediment(Model& m){
    m.grid(510,220,stone*.94f,Rock,[](float u,float v){
        float x=96*u-48;
        float top=curve(x,{{-48,36},{-39,48},{-28,57},{-21,53},{-11,58},{-1,57},{6,54},{16,54},{25,55},{39,49},{48,35}});
        float y=mix(-12,top,v);
        float upper=curve(x,{{-49,-21},{-39,-2},{-34,4},{-29,9},{-23,8},{-18,4},{-12,.3f},{-5,-1},{3,-4.7f},{11,-6.2f},{17,-.82f},{27,-1.26f},{34,-6},{48,-24}});
        float apron=curve(x,{{-48,-12},{-42,12},{-34,20},{-24,23},{-14,18},{-6,10},{6,8},{13,11},{22,16},{32,14},{43,7},{48,-15}});
        float rise=curve(x,{{-48,44},{-37,43},{-27,30},{-17,28},{-9,31},{-4,32},{6,29},{14,33},{22,30},{31,35},{48,40}});
        float z=mix(apron,upper,smooth(rise-16,rise+6,y));
        V p(x,y,z);
        float noise=blockNoise(p);
        float y0=y-.23f*x+.84f*noise;
        float x0=x-.086f*y+.35f*noise;
        float scar=ridge(x0*.19f)+.12f*value(p*1.3f);
        float joint=1.63f*smooth(.21f,.0f,scar)+.72f*smooth(.24f,0,ridge(y0*.197f));
        z+=1.92f*noise-joint+.79f*fbm(p*.61f,3);
        z+=smooth(19,0,y)*5;
        z-=smooth(.925f,1,v)*22;
        return V(x+.39f*noise,y+.51f*noise,z);
    });
    Rng r{726161};
    auto group=[&](V p,float w,float d,float h,float res=1.24f,int level=2){
        geology::spur(m,r,p,norm(V(r(-.25f,.21f),0,1)),w,d,h,res,level);
    };
    // The stone continues above and behind the crowns, with varying depths
    // corresponding to how far each portrait was excavated.
    group({-34,56,-1},10,15,45);
    group({-28,61,-.5},13,14,34);
    group({-21,60,-6},12,15,31);
    group({-12,61,-6},10,16,34);
    group({-4,59,-9},9,12,32);
    group({5,57,-15},10,17,32);
    group({15,56,-10},9,14,31);
    group({25,57,-7},14,14,31);
    group({32,52,-5},10,12,31);
    group({-39,44,9},11,14,43);
    group({-34,37,15},10,12,35);
    group({-30,29,19},9,9,32);
    group({-23,29,19},10,11,30);
    group({-18,25,18},9,9,28);
    group({-13,30,13},8,12,28);
    group({-8,34,7},9,12,31);
    group({-2,33,4},8,12,31);
    group({7,30,4},13,12,29);
    group({14,36,5},9,9,35);
    group({20,34,7},10,9,31);
    group({26,36,6},10,9,36);
    group({30,39,5},8,10,39);
    group({34,45,4},10,12,39);
    group({38,38,12},13,12,39);
    for(int i=0;i<55;i++){
        float x=r(-43,41),z=curve(x,{{-43,17},{-27,25},{-14,19},{2,10},{14,13},{36,17},{43,14}})+r(-1,5);
        float y=ground(x,z);
        group({x,std::min(r(23,28),y+r(4,14)),z},r(3,8),r(3,7),r(12,20),1.39f,1);
    }
}
