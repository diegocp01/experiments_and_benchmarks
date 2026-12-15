// The last light on the ridge
// All the sound, including the field recording impression, is synthesized here.
// c++ -std=c++17 -O3 score.cpp -o score && ./score score.wav [optional stem prefix]
// Edit the cue sheets in orchestra(), landscape() and nearRoad() to retime the cut.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#if __has_include("common.h") && __has_include("road.h")
#include "common.h"
#include "road.h"
#define TRACK_CAMERA 1
#endif

namespace {
constexpr int rate=48000, frames=60*rate;
constexpr double tau=6.2831853071795864769;
constexpr float dt=1.f/rate;
using std::min; using std::max;
struct LR {
    float l=0,r=0;
    LR& operator+=(LR a) { l+=a.l; r+=a.r; return *this; }
    LR operator*(float a) const { return {l*a,r*a}; }
};
using Bus=std::vector<LR>;
Bus hall(frames), score(frames), air(frames), detail(frames);
int ix(double t){return int(t*rate+.5);}
float sat(float x){return std::clamp(x,0.f,1.f);}
float ramp(float a,float b,float t){float x=sat((t-a)/(b-a));return x*x*(3-2*x);}
float bell(float t,float c,float w){float x=(t-c)/w;return expf(-x*x);}
float window(float t,float a,float b,float fade=.12f){return ramp(a-fade,a,t)*ramp(b+fade,b,t);}
float hz(float key){return 440.f*exp2f((key-69)/12);}
LR place(float p){return {sqrtf(.5f-.47f*p),sqrtf(.5f+.47f*p)};}
struct Noise {
    uint32_t s;
    float white() {
        s^=s<<13; s^=s>>17; s^=s<<5;
        return float(int32_t(s))*(1.f/2147483648.f);
    }
    float range(float a,float b){return a+.5f*(b-a)*(white()+1);}
} rand1{142379531};
float vary(float a,float b) { return rand1.range(a,b); }
struct Pole{
    float k=0,last=0;
    explicit Pole(float f=1000){tune(f);}
    void tune(float f){k=-expm1f(-tau*f*dt);}
    float operator()(float x){return last+=k*(x-last);}
};
// Fractional sample delays for an 18 cm head, with a low-pass shadow in the
// more distant ear. This remains compatible with conventional stereo speakers.
struct Ears {
    float history[64]={}; int pos=0;
    Pole shadow{3350};
    LR operator()(float s,float azimuth){
        float u=fabsf(azimuth), lag=rate*.00057f*u;
        int delay=int(lag);
        history[pos]=s;
        float a=history[(pos-delay)&63], b=history[(pos-delay-1)&63];
        float remote=a+(b-a)*(lag-delay);
        remote+=.76f*u*(shadow(remote)-remote);
        pos=(pos+1)&63;
        LR amp=place(azimuth*.86f);
        if(azimuth>0)return {amp.l*remote,amp.r*s};
        return {amp.l*s,amp.r*remote};
    }
};
struct Band{
    // Normalized narrow noise resonance, state variable filter.
    float g,b,x=0,y=0,norm;
    Band(float freq,float q){tune(freq,q);}
    void tune(float freq,float q) {
        g=2*sinf(.5*tau*freq*dt); b=1/q;
        norm=sqrtf(6.f*b/g);
    }
    float operator()(float u) {
        x+=g*y;
        y+=g*(u-x-b*y);
        return y*norm;
    }
};
struct Drift{
    float start=0,end=0,t=1,inc=0,f;
    Drift(float h):f(h){}
    float operator()() {
        if(t>=1){t-=1; start=end; end=rand1.white(); inc=f*dt*vary(.62f,1.44f);}
        t+=inc; return start+(end-start)*(t*t*(3-2*t));
    }
};
constexpr int tab=2048;
struct Table{
    float v[tab+1]={};
    float operator()(double phase)const {
        double a=(phase-int(phase))*tab;
        int p=int(a);return v[p]+(a-p)*(v[p+1]-v[p]);
    }
    void normalize(){
        double sum=0;for(int i=0;i<tab;i++)sum+=v[i]*v[i];
        float scale=1.f/sqrt(sum/tab+1e-12);
        for(auto &a:v)a*=scale;
        v[tab]=v[0];
    }
    void partial(int n,float amp,float phi){
        // Recursive oscillator for fixed frequency harmonics.
        double a=tau*n/tab,u=sin(phi),q=sin(phi-a),k=2*cos(a);
        for(int i=0;i<tab;i++){ v[i]+=amp*u; double next=k*u-q; q=u; u=next; }
    }
};
Table sine;
enum Voice{Bass,Cello,Viola,Violin,Horn};
void sustain(Voice instrument,int key,float when,float length,float level,
             float pan,float attack,int players=5,float arc=.5f) {
    float base=hz(key);
    const bool brass=instrument==Horn;
    float tail=.56f;
    const float res[]={160,275,360,480,430};
    for(int k=0;k<players;k++){
        Table low,upper;
        float body=res[instrument]*vary(.92,1.08);
        // Different wood/cavity modes, string contact points and bow forces.
        float bow=vary(.065,.15);
        for(int h=1;h<=min(58,int(9400/base));h++) {
            float f=base*h,phase=vary(0,tau);
            float form=.21f+1.24f*bell(f,body*.6f,body*.27f)
                         +.87f*bell(f,body,body*.22f)
                         +.71f*bell(f,body*2,body*.62f)
                         +.79f*bell(f,2560,750);
            float mag=form*powf(h,-.97f)*(.36f+.68f*fabsf(sinf(.5*tau*h*bow)))*vary(.64,1.29);
            if(brass) mag=(.38f+1.3f*bell(f,520,280)+.48f*bell(f,940,240))
                          *powf(h,-.6f)*vary(.93,1.09);
            float cross=ramp(1.f,4.5f,h);
            low.partial(h,mag*(1-cross)*expf(-f/(brass?780:2750)),phase);
            upper.partial(h,mag*cross*expf(-f/(brass?590:3200)),phase);
        }
        low.normalize();upper.normalize();
        float partial=brass?.29f:instrument==Violin?.28f:instrument==Viola?.40f:.54f;
        float st=when+vary(-.075,.075),dur=length+vary(-.11,.15);
        LR bal=place(std::clamp(pan+vary(-.25,.25),-.98f,.98f))*(level/sqrtf(players));
        float f=base*(1+vary(-.0029,.0029));
        float speed=vary(4.65,5.86), vib=brass?.0012f:vary(.0028,.0068);
        float slide=vary(-.021,.01),rise=attack*vary(.84,1.19),launch=vary(.14,.48);
        double p=vary(.1,1),v=vary(.1,1);
        Drift drift(1.39), pressure(3.1), grain(13), morph(1);
        Band scrape(1830,.78);
        float gain=0,brightness=0;
        for(int i=max(0,ix(st));i<min(frames,ix(st+dur+tail));i++) {
            float t=i*dt-st;
            float d=drift(), w=pressure(), b=grain(),m=morph();
            v+=speed*dt*(1+.055f*w);
            p+=f*dt*(1+.0027f*d+slide*ramp(.32f,0,t)+vib*(.86f+.21f*m)*ramp(0,launch,t)*sine(v));
            if(!(i&15)){
                float a=ramp(0,rise,t)*ramp(dur+tail,dur-.18f,t);
                float shape=1.f-arc*(.9f-.86f*bell(t/dur,.66,.46));
                gain=a*shape*(1+.085f*w+.028f*b+.088f*m);
                brightness=partial*gain*(.62f+.38f*a+.16f*b+.2f*w);
            }
            float u=low(p)*gain+upper(p)*brightness+
                    scrape(rand1.white())*gain*(brass?.009f:.021f);
            LR pair=bal*u;
            score[i]+=pair;
            hall[i]+=pair*.87f;
        }
    }
}
// Felted grand. Each note is a small set of stretched, differently damped modes.
// A quiet moving hammer and damper release prevent bright stock synth attacks.
void felt(float start,float key,float level,float length=3.2f,float pan=0) {
    float f=hz(key);
    int n=ix(start),nSamples=min(frames-n,ix(length+.78));
    if(nSamples<=0||n<0)return;
    std::vector<float> sound(nSamples);
    float stiff=.000085f+.00018f*(f/600);
    for(int h=1;h<=min(16,int(9800/f));h++){
        float a=f*h*sqrtf((1+stiff*h*h)/(1+stiff));
        float pos=vary(-.0016,.0016);
        float vol=level*powf(h,-1.14f)*(.24f+.8f*fabsf(sinf(h*.395f)))*
                  (.67f+1.07f*bell(a,357,210)+.35f*bell(a,1080,440));
        if(h==1)vol*=1.3;
        for(int j=0;j<3;j++){
            double omega=tau*dt*a*(1+pos*(j-1));
            double d=exp(-dt*(.65+.11*h+a*.00083)*(j==0?1.9:.83));
            double phi=vary(1.07,1.78);
            double v0=vol*(j==0?.57:.31)*sin(phi),v1=vol*(j==0?.57:.31)*sin(phi-omega)/d;
            double k=2*d*cos(omega),dec=d*d;
            for(int i=0;i<nSamples;i++){sound[i]+=v0;double next=k*v0-dec*v1;v1=v0;v0=next;}
        }
    }
    Band feltNoise(760,.6),impact(125,1.2);
    LR pos=place(std::clamp(pan+(key-63)*.012f,-.7f,.7f));
    for(int i=0;i<nSamples;i++){
        float t=i*dt;
        float noise=level*(.044f*feltNoise(rand1.white())+.12f*impact(rand1.white()))*expf(-t*59);
        LR note=pos*((sound[i]+noise)*ramp(0,.004f,t)*ramp(length+.76f,length,t));
        score[n+i]+=note;
        hall[n+i]+=note*1.16f;
    }
}
void drum(float start,float amp) {
    Band tap(224,.85), rumble(67,2);
    double p=.2;
    for(int i=ix(start);i<min(frames,ix(start+3));i++){
        float t=i*dt-start;
        p+=dt*(40.4+14*expf(-t*12)+21*expf(-t*80));
        float v=(sine(p)+.29f*sine(p*1.54)+.20f*sine(p*2.18))*expf(-t*2.83)+
            .27f*rumble(rand1.white())*expf(-t*3.9)+.52f*tap(rand1.white())*expf(-t*21);
        LR a=place(.03f)*(amp*v*ramp(0,.013,t)*ramp(3.f,2.f,t));
        score[i]+=a;hall[i]+=a*1.1f;
    }
}
void swell(float at,float amp,float len) {
    Band bass(77,.94),mid(445,.53),high(4150,1.12);
    for(int i=ix(at-len);i<min(frames,ix(at+2));i++) {
        float t=i*dt-at;
        float e=powf(ramp(-len,.1,t),2)*expf(-max(t,0.f)*2.5f);
        float u=.69f*bass(rand1.white())+.17f*mid(rand1.white())+.073f*high(rand1.white());
        LR s=place(.42f*t/len)*(u*e*amp);
        score[i]+=s;hall[i]+=s;
    }
}
void orchestra() {
    struct Bar { float time,gain,attack; int bass,vc,va,v2,v1; };
    const Bar bars[]={
      //   in  level rise  bass & bowed voicing, low to high
        { .28,.34f,2.2f,37,49,56,60,65},
        {4.36,.56f,1.8f,36,48,51,58,68},
        {7.92,.77f,1.21f,41,48,56,63,72},
        {12.4,.66f,1.5f,39,46,55,60,70},
        {16.88,.99f,1.34f,37,49,56,65,72},
        {20.89,.8f,1.1f,32,51,58,60,68},
        {23.06,.6f,.86f,39,46,55,58,67},
        {24.94,.42f,.72f,41,48,56,63,68},
        {28.05,.39f,.82f,43,51,55,58,67},
        {31.04,.53f,.88f,32,51,56,60,70},
        {34.04,.51f,1.24f,37,49,56,65,72},
        {38.36,.33f,1.35f,41,48,56,60,67},
        {40.90,.49f,.91f,39,46,55,58,65},
        {43.01,.71f,1.21f,34,53,56,61,65},
        {46.96,.87f,.91f,37,49,56,60,68},
        {48.97,.9f,.83f,39,46,55,58,70},
        {50.96,.67f,.73f,36,48,55,63,67},
        {53.25,1.14f,.85f,37,49,56,65,72},
        {55.53,1.26f,.89f,32,51,58,60,68}
    };
    for(size_t i=0;i<std::size(bars);i++){
        auto b=bars[i];
        float g=b.gain*.029f, t=b.time-.23f;
        float len=(i+1<std::size(bars)?bars[i+1].time:58.37f)-t;
        sustain(Bass, b.bass,t,len,g*1.34f,.18f,b.attack,4,.51f);
        sustain(Cello,b.vc,t-.11,len+.21,g*1.08f,.34f,b.attack,6,.42f);
        sustain(Viola,b.va,t+.14,len-.06,g*.86f,.07f,b.attack,5,.52f);
        sustain(Violin,b.v2,t-.04,len+.24,g*.64f,-.20f,b.attack,6,.59f);
        sustain(Violin,b.v1,t+.06,len,g*.57f,-.46f,b.attack,7,.57f);
    }
    // Distant horns blossom on each widening vista.
    struct Cue{float start,duration;int key;float gain;};
    for(Cue c:std::initializer_list<Cue>{
        {6.45,1.73,51,.008},{7.92,2.86,53,.011},{10.66,1.75,56,.010},
        {12.29,2.15,55,.010},{14.49,2.41,58,.014},{16.46,4.49,61,.016},
        {16.63,4.3,49,.013},{20.65,2.3,60,.015},{22.68,2.38,58,.011},
        {42.71,3.77,53,.009},{46.75,2.03,56,.010},{48.68,2.38,58,.012},
        {50.78,2.48,55,.011},{52.96,2.41,56,.019},{53.06,2.58,61,.015},
        {55.12,3.04,60,.022},{55.17,3.12,51,.018},{55.27,2.96,56,.013}})
        sustain(Horn,c.key,c.start,c.duration,c.gain*1.19f,-.09f,.82f,3,.64f);
    // A higher desk answers the piano in the two wide shots.
    for(Cue c:std::initializer_list<Cue>{
        {16.83,1.82,68,.008},{18.48,1.21,70,.009},{19.49,1.43,72,.012},
        {20.76,2.22,75,.010},{22.79,1.69,70,.008},
        {46.86,1.12,72,.007},{47.87,1.09,73,.008},{48.82,1.97,75,.010},
        {50.91,2.42,70,.008},{53.09,1.26,72,.012},{54.25,1.18,73,.012},
        {55.45,2.97,75,.011}})
        sustain(Violin,c.key,c.start,c.duration,c.gain,-.57f,.53f,5,.72f);
    // The short rising figure changes register as the hills give way to the basin.
    for(Cue c:std::initializer_list<Cue>{
        {1.34,3.7,65,.058},{2.94,2.9,72,.042},{3.78,3.6,75,.033},
        {5.35,2.9,68,.055},{7.96,3.7,48,.069},{8.01,3.7,65,.059},
        {9.51,2.9,72,.045},{10.32,3.6,75,.033},{11.93,3.6,77,.048},
        {13.79,3.2,70,.053},{15.31,2.7,67,.044},{16.99,3.8,49,.089},
        {17.045,3.3,65,.057},{17.125,3.3,80,.035},{18.96,2.7,75,.042},
        {20.94,2.6,72,.053},{22.93,2.3,70,.045},{23.77,1.8,67,.04},
        {34.13,3,65,.061},{35.54,2.6,72,.038},{36.28,3,75,.031},
        {37.84,3,80,.038},{39.88,2.9,79,.031},{41.04,3.2,77,.026},
        {42.99,3,53,.067},{43.05,3,73,.043},{45.08,3,72,.042},
        {46.91,3,68,.046},{48.02,3,72,.047},{49.03,3,75,.044},
        {50.98,3,67,.061},{51.05,3,79,.037},{52.36,2.6,75,.036},
        {53.27,3,65,.057},{54.16,3,72,.049},{54.84,3,75,.043},
        {55.54,3.6,44,.101},{55.6,3.5,60,.066},{55.66,3.5,80,.059},
        {56.77,2.7,75,.036},{57.88,1.85,72,.031}})
        felt(c.start,c.key,c.gain,c.duration);
    int pulse[][6]={{41,60,65,68,65,60},{43,58,63,67,63,58},{44,60,63,70,68,63},
                    {46,61,65,68,65,61},{41,60,65,68,65,60},{37,56,60,65,60,56},{39,58,63,67,63,58}};
    for(int j=0;j<7;j++) for(int k=0;k<6;k++){
        float t=(j<3?25+j*3:43+(j-3)*2)+k*(j<3?.5f:1.f/3)+vary(-.021,.021);
        float vol=(k==0?.060f:k==3?.043f:.028f)*vary(.89,1.08);
        felt(t,pulse[j][k],vol,k==0?2.4f:1.25f,.06);
    }
    for(auto t:{8.f,17.f,25.f,28.f,31.f,43.f,47.f,49.f,51.f,53.25f,55.55f})
        drum(t,(t>=53||t==17)?.090:t>=25&&t<34?.044:.057);
    swell(7.98,.019f,2.4);swell(17,.027f,3.8);swell(25,.012f,1.65);
    swell(43,.017f,3);swell(51,.019f,2.37);swell(55.5f,.036f,4.34);
}

// Hillside. Slow independently moving gust fronts, with separate close leaf
// transients. The band positions drift, so the wind does not loop like a sample.
void wind(float pan) {
    Band low(67,.81),body(285,.7),breath(1300,.58),top(5020,.74);
    Drift longGust(.4), shortGust(2.04), buffeting(8.3),shimmer(20);
    float weight=0,near=0;
    Ears ear;
    for(int i=0;i<frames;i++){
        float t=i*dt;
        float a=longGust(),b=shortGust(),c=buffeting(),d=shimmer();
        if(!(i&63)){
            low.tune(72+19*b,.75);
            body.tune(248+74*a+43*c,.84);
            breath.tune(1220+420*b+255*d,.66);
            near=window(t,0,3.17,1.31)+.55f*window(t,34,42,1.2);
            weight=(.009f+.013f*near+.006f*bell(t,6.3f,2.0f)+.009f*bell(t,18.8f,2.4f)
                    +.003f*bell(t,32.f,2.2f)+.006f*bell(t,52.18f,2.6f))*
                   (.91f+.42f*a+.185f*b+.061f*c+.028f*d);
        }
        float r=rand1.white();
        float s=.78f*low(r)+.36f*body(r)+(.15f+.07f*near)*breath(r)+(.026f+.042f*near)*top(r);
        air[i]+=ear(s*weight*.78f,pan);
    }
}
void brush(float start,float span,float level,float pan0,float pan1,int count) {
    for(int j=0;j<count;j++){
        float x=vary(0,1),t=start+span*x, len=vary(.008,.13);
        float f=vary(1580,7300);
        Band brush(f,vary(.63,3.1)), flex(vary(410,1170),1.2);
        float pan=std::clamp((1-x)*pan0+x*pan1+vary(-.18,.18),-1.f,1.f); Ears ear;
        float gain=level*vary(.17,.86f)*bell(x,.51,.32)/sqrtf(count/span*.019f);
        int n=ix(t),end=min(n+ix(len),frames);
        float attack=vary(.0006,.018);
        for(int i=n;i<end;i++){
            float at=(i-n)*dt;
            float e=ramp(0,attack,at)*ramp(len,.001,at);
            float r=rand1.white();
            detail[i]+=ear(gain*e*(brush(r)+.76f*flex(r)),pan);
        }
    }
}
// Coupled whistle, small resonant airflow component and a quick pitch kink
// at the end of each syllable. Cues at the lookout follow the flock L to R.
void whistle(float at,float len,float f0,float peak,float end,float bend,
             float gain,float pan,float distance=0) {
    double phi=0,warble=0;
    float flutter=vary(18,41);
    Band airways(3440,2); Ears ear;
    int n=ix(at);
    for(int i=n;i<min(frames,n+ix(len));i++){
        float x=(i-n)*dt/len;
        float f=f0+(peak-f0)*ramp(0,bend,x)+(end-peak)*ramp(bend,1,x);
        warble+=dt*flutter;
        phi+=dt*f*(1+.018f*sine(warble)+rand1.white()*.007f);
        float e=ramp(0,.14,x)*ramp(1,bend*.7+.22,x)*(.89f+.11f*sine(warble+.1));
        float u=e*gain*(1.f+.96f*distance)*(sine(phi)+.137f*sine(phi*2)+.047f*airways(rand1.white()));
        detail[i]+=ear(u,pan);
        if(i+4681<frames)detail[i+4681]+=place(-pan)*(.066f*u);
        if(i+ix(.23)<frames)detail[i+ix(.23)]+=place(.42f*pan)*((.047f+.12f*distance)*u);
    }
}
void birds() {
    for(auto t:{.63f,2.85f,9.08f,15.21f,33.95f,41.62f}){
        float p=vary(-.85,.74),f=vary(2780,4120);
        float amp=(t<3?.018f:t<32?.008f:.011f);
        whistle(t,.124,f*.75,f*1.22,f*.9,.64,amp,p);
        whistle(t+.165,.085,f*.9,f*1.14,f*1.04,.51,amp*.83,p+.02);
        float delay=vary(.31,.55);
        int count=int(vary(2.4,5.9));
        for(int j=0;j<count;j++) {
            whistle(t+delay,.084,f*.87,f*1.14,f*.68,.37,amp*vary(.46,.83),p);
            delay+=vary(.084,.123);
        }
    }
    for(auto t:{36.12f,36.48f,37.94f,38.07f,39.08f,39.67f,40.15f}){
        float p=std::clamp((t-38.16f)*.42f+vary(-.17,.17),-.93f,.93f);
        float f=vary(1580,2630);
        float amp=vary(.006,.011)*(.64f+.36f*bell(t,38.14,1.17));
        whistle(t,vary(.095,.23),f*.84,f*1.23,f*.78,.28,amp,p,.52f);
        whistle(t+vary(.27,.42),.107,f*.87,f*1.12,f*.91,.4,amp*.59,p+.064f,.37f);
    }
}
// A continuous bed below the mixed traffic. Individual engines have geometric
// falloff and pitch shift from radial velocity. Very little high end gets up here.
void basin(){
    for(int j=0;j<3;j++){
        Band motor(vary(112,192),.93),wheels(521,.77),tire(1480,1.3);
        Drift gust(.32f),moving(1.2f);
        LR pos=place(j*.88f-.88f);
        for(int i=0;i<frames;i++){
            float t=i*dt,r=rand1.white();
            float dist=.0023f+.0048f*ramp(15.9,20,t)+.006f*window(t,26,32.8,1.8)
                         -.004f*window(t,34.2,41,2.1)+.0029f*ramp(44,49,t);
            float e=dist*(1+.18f*gust()+.07f*moving());
            air[i]+=pos*(e*(motor(r)*.55f+wheels(r)*.32f+tire(r)*.135f));
        }
    }
    for(int j=0;j<38;j++){
        float pass=vary(0,60),track=vary(36,128),speed=vary(15,34)*(j%3?-1:1);
        float key=vary(63,178),amp=pass<17?.0016f:pass>43?.0042f:.0024f;
        float coast=vary(-.011,.015);
        double phase=0;
        Band rattle(840,1.62); Ears ear;
        for(int i=max(0,ix(pass-10));i<min(frames,ix(pass+10));i++){
            float t=i*dt-pass,x=t*speed, d=sqrtf(x*x+track*track),p=x/d;
            phase+=key*(1+coast*t)*dt/(1+speed*p/344.f);
            float r=(sine(phase)+.56f*sine(2*phase)+.14f*sine(3*phase)+.63f*rattle(rand1.white()));
            air[i]+=ear(amp*r*48/(d+30)*window(t,-7,7,3),p);
        }
    }
}
struct Pass {float pan,distance;};
Pass roadListener(float t) {
#ifdef TRACK_CAMERA
    // Same lens trajectory and world-space exhaust as the rendered car.
    float x=mulholland::carX(t);
    V source=mulholland::track(x,1.89f,.43f)-mulholland::ahead(x)*1.97f;
    Camera cam=roadCamera(t);
    V right=norm(cross(cam.aim-cam.eye,V(0,1,0)));
    V delta=source-cam.eye;
    float pan=dot(norm(delta),right)/(1.77778f*tanf(cam.vfov*PI/360));
    return {std::clamp(pan,-.94f,.94f),len(delta)};
#else
    return {-.20f+.66f*ramp(27,30.34,t)-.53f*ramp(31.2,34,t),
            7.2f+24.f*ramp(29.7,25,t)+9.f*ramp(31.1,34,t)};
#endif
}
void nearRoad() {
    // Two banks of cylinders fire in a 720-degree cycle. Smooth throttle and
    // lift before upshifts, delayed exhaust resonances, tire noise on asphalt.
    Band pipes(117,2.6),trunk(276,2.2),crackle(655,1.47),suction(1160,.77);
    Band tread(711,.84),rubber(1560,.93),treble(3580,.73);
    Drift rev(6.2),floor(28),tire(3.2),effort(1.5);
    Pole damper(1700);
    double cycle=.31;
    float taps[1024]={}; Ears ear;
    for(int i=ix(24);i<ix(35);i++){
        float t=i*dt;
        Pass point=roadListener(t);
        float v=(roadListener(t+.016f).distance-roadListener(t-.016f).distance)/.032f;
        float rpm=1790+1050*ramp(24.9,27.67,t)-740*ramp(27.66,27.98,t)
                  +865*ramp(28,30.76,t)-620*ramp(30.76,31.09,t)
                  +521*ramp(31.09,32.74,t)-755*ramp(32.82,34.38,t)+26*rev();
        float throttle=.24f+.64f*window(t,25.58,27.5,.24)+.74f*window(t,28.14,30.61,.30)
                           +.56f*window(t,31.17,32.63,.29)+.11f*effort();
        float doppler=344.f/(344.f+v);
        cycle+=dt*doppler*rpm/120;
        double f=cycle*8;
        float s=sine(f)+.51f*sine(f*2+.06)+.29f*sine(f*3+.13)+.18f*sine(f*4+.15);
        float asym=.21f*sine(cycle*3)+.32f*sine(cycle*4+.31)+.13f*sine(cycle*5);
        float raw=(s+asym)*(.76f+.12f*sine(cycle)+.084f*floor())+.39f*rand1.white();
        taps[i&1023]=raw;
        raw=raw+.34f*taps[(i-117)&1023]+.29f*taps[(i-191)&1023];
        float combustion=.67f*raw+.021f*pipes(raw)+.035f*trunk(raw)
                       +.032f*crackle(raw)+.27f*suction(rand1.white());
        float hiss=.49f*tread(rand1.white())+.31f*rubber(rand1.white())+.16f*treble(rand1.white());
        float e=window(t,25.31,33.58,.59f);
        float g=e*.334f/max(5.f,point.distance);
        float eng=.635f*damper(combustion)*(.63+.94f*throttle);
        LR pair=ear(g*(eng+(.69f+.12f*tire())*hiss),point.pan);
        detail[i]+=pair;
        detail[i+1367]+=LR{pair.r,pair.l}*.19f;
        detail[i+3298]+=LR{pair.r,pair.l}*.094f;
    }
}
void landscape() {
    wind(-.97);wind(.84);wind(.07);
    basin();
    brush(.09,.96,.017,-.29,-.98,274);brush(.68,1.34,.012,.18,.87,447);
    brush(1.39,.59,.021,-.44,-.97,246);brush(1.88,1.61,.012,.28,.98,500);
    brush(3.14,.93,.008,-.82,-.99,173);brush(7.13,.91,.004,.57,.87,214);
    brush(26.94,1.19,.007,-.18,-.89,472);brush(32.55,.81,.009,-.4,-.99,376);
    brush(34.24,1.35,.011,.43,.17,436);brush(36.73,.56,.007,-.07,-.27,143);
    brush(37.05,.53,.006,-.15,-.27,94);brush(39.97,1.6,.008,-.34,-.84,526);
    birds();
    nearRoad();
}

// Small scoring stage. Hand placed early reflections feed a 16-line lossless
// scattering matrix. Frequency-dependent absorption shortens the treble decay.
void room(){
    constexpr int delays[]={1439,1601,2011,2179,2281,2551,2689,2897,
                            3067,3323,3671,3907,4211,4463,4813,5237};
    constexpr int offset[]={811,1303,1637,1987,2467,2731,3253,3919};
    float gain[16],smooth[16]={};int index[16]={};
    std::array<std::vector<float>,16> lines;
    for(int i=0;i<16;i++){
        lines[i].resize(delays[i]);
        gain[i]=powf(.001f,delays[i]*dt/3.52f);
    }
    for(int i=0;i<frames;i++){
        LR early;
        for(int j=0;j<8;j++)if(i>=offset[j]){
            LR a=hall[i-offset[j]];
            if(j%3)std::swap(a.l,a.r);
            early+=a*(.14f-.009f*j);
        }
        LR dry=i>=1021?hall[i-1021]:LR{};
        LR send=dry*.76f;send+=early;
        float d[16]; LR wet;
        for(int j=0;j<16;j++){
            float x=lines[j][index[j]];
            smooth[j]+=.376f*(x-smooth[j]);
            d[j]=gain[j]*(.67f*smooth[j]+.33f*x);
            wet.l+=(j&4?1:-1)*x;
            wet.r+=(j&8?1:-1)*x;
        }
        for(int step=1;step<16;step*=2) for(int j=0;j<16;j+=step*2)
            for(int k=j;k<j+step;k++){float a=d[k],b=d[k+step];d[k]=a+b;d[k+step]=a-b;}
        for(int j=0;j<16;j++){
            float x=(j&1?send.l:send.r)*(j&2?1:-1);
            lines[j][index[j]]=.25f*d[j]+.31f*x;
            if(++index[j]==delays[j])index[j]=0;
        }
        score[i]+=early*.79f;score[i]+=wet*.186f;
    }
}
void write(const std::string& name,const Bus &out,float gain){
    FILE *file=fopen(name.c_str(),"wb");
    if(!file){perror(name.c_str());exit(1);}
    auto word=[&](uint32_t x,int n=4){for(int i=0;i<n;i++)fputc((x>>(i*8))&255,file);};
    auto tag=[&](const char* name){fwrite(name,1,4,file);};
    tag("RIFF");word(frames*4+36);tag("WAVE");tag("fmt ");word(16);
    word(1,2);word(2,2);word(rate);word(rate*4);word(4,2);word(16,2);
    tag("data");word(frames*4);
    for(auto s:out){
        auto pcm=[&](float x){return int(lroundf(32766*std::clamp(gain*x,-1.f,1.f)
                                                +.5f*(rand1.white()+rand1.white())));};
        word(pcm(s.l),2);word(pcm(s.r),2);
    }
    if(ferror(file)||fclose(file)){perror("writing soundtrack");exit(1);}
}
void master(const char *name,const char* prefix) {
    Bus out(frames);
    Pole dcL(25),dcR(25);
    double sq=0,peak=0;
    for(int i=0;i<frames;i++){
        float t=i*dt;
        LR s=score[i]*(ramp(0,1.44,t)*ramp(60,58.45,t));
        s+=detail[i];s+=air[i];
        s=s*(ramp(0,.43,t)*ramp(60,58.61,t));
        s.l-=dcL(s.l);s.r-=dcR(s.r);
        if(!std::isfinite(s.l+s.r)){fprintf(stderr,"unstable at %d\n",i);exit(1);}
        peak=max(peak,double(max(fabsf(s.l),fabsf(s.r))));
        sq+=.5*(s.l*s.l+s.r*s.r);out[i]=s;
    }
    float rms=sqrt(sq/frames);
    float gain=.116f/rms;
    fprintf(stderr,"Unmastered mix RMS %.5f peak %.5f gain %.3f\n",rms,peak,gain);
    auto soft=[](float x){return fabsf(x)<.54?x:copysignf(.54f+.292f*tanhf((fabsf(x)-.54f)/.292f),x);};
    for(LR &s:out) s={soft(gain*s.l),soft(gain*s.r)};
    write(name,out,1.f);
    if(prefix){
        write(std::string(prefix)+"-orchestra.wav",score,gain*.74f);
        write(std::string(prefix)+"-landscape.wav",air,gain*.74f);
        write(std::string(prefix)+"-foreground.wav",detail,gain*.74f);
    }
}
}
int main(int argc,char** argv) {
    if(argc<2){fprintf(stderr,"Usage: %s mix.wav [stem-prefix]\n",argv[0]);return 1;}
    sine.partial(1,1,0);sine.v[tab]=0;
    orchestra();room();landscape();
    master(argv[1],argc>2?argv[2]:nullptr);
    return 0;
}
