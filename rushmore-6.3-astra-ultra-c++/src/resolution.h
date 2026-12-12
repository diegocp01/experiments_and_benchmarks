#pragma once
#include <algorithm>
#include <cmath>

// Budget the CPU by pixel count. The height cap matters on tall windows.
struct PreviewBudget {
    float pixels=360000.f;
    int width(int w,int h)const {
        return std::max(1,std::min(w,int(sqrtf(pixels*w/h))));
    }
    void feedback(float ms,int w,int h){
        if(ms<1.f)return;
        float target=w*h*24.f/ms;
        pixels=std::clamp(.68f*pixels+.32f*std::clamp(target,pixels*.55f,pixels*1.5f),
                          195000.f,525000.f);
    }
};
