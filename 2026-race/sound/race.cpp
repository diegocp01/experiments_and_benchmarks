// Race film soundtrack. No samples, plugins or external libraries.
// c++ -std=c++17 -O3 race.cpp -o race && ./race
// ./race [file.wav] [seconds per chapter] [tail] [shot string] [music gain] [engine gain] [telemetry.txt]
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using namespace std;
constexpr int rate=48000;
constexpr double pi=3.14159265358979323846, tau=2*pi, dt=1./rate;
double period=6.0, tail=4.0, duration, musicLevel=1.60, engineLevel=.39;
string shots="LSPACPSOAPCF";
int N;
using Track=vector<float>;
struct Stereo{ float l=0, r=0;
    void add(double v, double pan){l+=v*sqrt(.5-.5*pan); r+=v*sqrt(.5+.5*pan);}
};
using Bus=vector<Stereo>;
double sat(double f){return min(1.,max(f,0.));}
double ease(double f){f=sat(f);return f*f*(3-2*f);}
double pow2(double f){return f*f;}
double sinT(double phase){return sin(tau*phase);}
double db(double x){return 20*log10(max(1e-12,x));}
struct Rand {
    uint32_t seed;
    double white(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5; return double(int32_t(seed))/2147483648.;}
    double unit(){return .5+.5*white();}
};
struct LP {
    double y=0,a=1;
    LP(double freq=1000){cutoff(freq);}
    void cutoff(double freq){a=1-exp(-tau*freq/rate);}
    double operator()(double v){return y+=a*(v-y);}
};
struct BQ {
    double b0=1,b1=0,b2=0,a1=0,a2=0,s1=0,s2=0;
    BQ()=default;
    BQ(double f,double q){bp(f,q);}
    void bp(double f,double q){
        double w=tau*f/rate,b=sin(w)/2/q,n=1/(1+b);
        b0=b*n;b1=0;b2=-b0;a1=-2*cos(w)*n;a2=(1-b)*n;
    }
    double operator()(double x){double y=b0*x+s1; s1=b1*x-a1*y+s2; s2=b2*x-a2*y; return y;}
};
struct Delay {
    vector<double> z; int i=0;
    Delay(double sec=0.15):z(max(1,int(round(sec*rate))),0){}
    double operator()(double x){double o=z[i];z[i]=x; if(++i>=int(z.size()))i=0;return o;}
};
double sample(const Track& src,double i){
    int k=int(i); double f=i-k;
    if(k<1 || k+2>=int(src.size())) return 0;
    double a=src[k-1],b=src[k],c=src[k+1],d=src[k+2];
    return b+f*(.5*(c-a)+f*(a-2.5*b+2*c-.5*d+f*(.5*(d-a)+1.5*(b-c))));
}
// Wheel speed in m/s follows a common braking and acceleration envelope.
// Each powertrain has its own gearbox spacing, firing pattern, and resonance.
struct Data { double lateral,gap,active,velocity; };
vector<array<Data,5>> path;
bool readPath(char const* filename){
    FILE* f=fopen(filename,"r"); if(!f)return false;
    path.resize(72*120+1);
    for(auto& frame:path)for(auto& d:frame){
        if(fscanf(f,"%lf%lf%lf%lf",&d.lateral,&d.gap,&d.active,&d.velocity)!=4){fclose(f);return false;}
    }
    fclose(f);
    return true;
}
Data vehicle(double t,int id){
    double frame=clamp(t*6/period*120,0.,double(path.size()-1));
    int i=min(int(frame),int(path.size())-2);
    auto a=path[i][id], b=path[i+1][id];
    auto lerp=[=](double x,double y){return x+(y-x)*(frame-i);};
    return {lerp(a.lateral,b.lateral),lerp(a.gap,b.gap),lerp(a.active,b.active),lerp(a.velocity,b.velocity)};
}
struct Knot {double t,speed;};
const Knot knots[]={{0,0},{1.0,24},{1.98,43},{3.45,61},{6,77},{8.35,82},{10.2,57},{11.1,60},{14.9,85},{16.3,86},{18,52},{20.9,70},{22.1,48},{25,70},{28.2,87},{29.8,55},{33.5,84},{35.1,89},{36.4,57},{37.5,58},{41.7,87},{43.12,59},{46.6,84},{48.1,50},{51.9,78},{53.3,57},{56.8,82},{58.1,88},{59.5,58},{63.6,82},{64.9,61},{69.6,85},{71.95,92},{73.8,56},{80,39}};
double speed(double t,int id){
    if(!path.empty()){
        // Effective gearing for a close ratio racing transmission.
        double velocity=vehicle(t,id).velocity;
        double decel=1-.39*ease((t/period-12)*3.);
        return clamp(velocity*1.62*decel,0.,93.);
    }
    const double offset[]={0,-.074,.061,-.093,.14};
    const double ratio[]={1.,.996,.982,1.018,.989};
    t=t*6/period+offset[id]+.057*sin(t*2.1+id*.73);
    if(t<=0)return 0;
    int n=int(sizeof(knots)/sizeof(Knot))-1,j=0;
    while(j<n-1&&t>knots[j+1].t)++j;
    double f=sat((t-knots[j].t)/(knots[j+1].t-knots[j].t));
    f=.43*f+.57*ease(f);
    return (knots[j].speed+(knots[j+1].speed-knots[j].speed)*f)*ratio[id];
}
constexpr double lead=2.;
Track makeEngine(int id){
    Track source(N+int((lead+1)*rate));
    const double redlines[]={12900,14300,13200,12050,13600};
    const double topSpeeds[]={31.,42.2,54.2,65.4,74.2,82.7,90.6,98.};
    const int cylinderCounts[]={6,8,6,8,6};
    Rand r{uint32_t(712533+id*77773)};
    int gear=0;
    double shift=1,down=0,wheel=0,acc=0,cyl=cylinderCounts[id],factor=.944+.023*id;
    double phase=id*.044,whine=.27,boost=.817,drv=100,throttle=.6;
    LP rev(12.4),load(15.),turbospin(4.2),pop(80),micro(72),chug(22), rough(1020), grain(4100), flow(6300), zero(38);
    BQ header(427*factor,1.9), manifold(1290/factor,1.38), horn(2410*factor,1.25), low(116*factor,1.5), pipe(712*factor,1.4), shred(3800*factor,.94), tire(770/factor,.65), flutter(152,1.09),body(317,1.25);
    Delay reflection(.00142*factor), intake(.0027/factor);
    double old=0,old2=0,e=0;
    for(int i=0;i<int(source.size());++i){
        double t=i*dt-lead;
        if(!(i%24)){
            wheel=speed(t,id);
            acc=(speed(t+.014,id)-speed(t-.014,id))/.028;
            if(wheel>topSpeeds[gear]*factor&&gear<7&&shift>.11){++gear;shift=0;down=0;}
            if(gear>0 && wheel<topSpeeds[gear-1]*factor*.915 && shift>.098){--gear;shift=0;down=1;}
        }
        double coupling=ease((wheel-14)/9);
        double target=(.65+.06*sinT(3.7*t+.12*id)+.025*sinT(8.26*t))*(1-coupling)
                     +wheel/(topSpeeds[gear]*factor)*coupling;
        double breakTime=down?.077:.052;
        double cut=(1-ease((shift-breakTime)/.02))*ease(shift/.0025);
        double blip=down?cut:0;
        double gate=.22+.78*sat(.56+acc*.19);
        if(wheel<22)gate=.81+.155*sinT(3.7*t+.12*id);
        throttle=load(gate*(1-cut)+blip*.92);
        double crank=rev((target+.044*blip)*redlines[id]/60);
        double n=r.white(), slowNoise=chug(n);
        crank*=1+.0029*sinT(t*8.2+id)+.027*slowNoise+.025*micro(n);
        phase+=crank*dt; if(phase>=2)phase-=2;
        double firing=phase*cyl*.5+.009*sinT(phase+id*.05)+.004*sinT(phase*.5);
        // Two banks produce pressure pulses with distinct cylinder-to-cylinder loading.
        double cycle=firing-floor(firing);
        double combustion=(exp(-cycle*13.3)-.075188)*(.88+.09*sinT(.5*phase+.21*id)+.08*sinT(1.5*phase+.2)+.19*rough(n));
        double beat=sinT(firing*.5+.14*id);
        double raw=combustion*(1.93+throttle*.54)+.205*beat+.131*sinT(.5*phase+.3)+.139*sinT(phase+.38);
        double noise=r.white(), x=grain(noise), y=flow(r.white());
        double backfire=pop(shift<.006?1:0);
        double crackle=backfire*(.55+x*3.1)+((acc<-6&&r.unit()>.99915)?4.5*x:0);
        double intakeAir=.71*abs(raw)*x+.33*y;
        double pipeSound=raw+.41*intakeAir+crackle+reflection(old*.32);
        old=pipeSound;
        double growl=.58*header(pipeSound)+.73*pipe(pipeSound)+.75*manifold(pipeSound)+.4*horn(pipeSound)+.33*shred(pipeSound)+.48*low(pipeSound);
        double block=.54*growl+.32*pipeSound+.52*body(pipeSound)+intake(.39*old2);
        old2=block;
        double engine=tanh((1.27+.41*throttle)*block);
        // Transmission and turbo are much quieter than combustion.
        drv=turbospin(4100*clamp((crank/234)*(.666+.34*throttle),.15,1.));
        whine+=dt*(crank*(9.5+.33*id)+wheel*5.25); whine-=floor(whine);
        boost+=dt*drv; boost-=floor(boost);
        double turbo=.024*sinT(whine)+.011*sinT(boost)+.017*sinT(whine*2+.13);
        double road=(tire(noise)*.63+flutter(n)*1.53)*sat(wheel/73.);
        double sound=engine*(.38+.62*throttle)+.24*intakeAir+turbo+.64*road+.57*crackle;
        sound=sound-zero(sound); source[i]=sound; e+=sound*sound;
        shift+=dt;
    }
    double gain=.218/sqrt(e/source.size());
    for(float& v:source)v*=gain;
    return source;
}
struct Position{
    double d,pan,level;
};
Position listener(char camera,int car,int seg,double t,double u){
    int k=(car+seg*2)%5;
    double x[]={-.5,3.7,-4.2,6.6,-7.4}, y[]={0,3.,6.,12.,16.};
    double lateral=x[k]+.43*sinT(.29*t+car*.731);
    double longitudinal=y[k]+1.6*sinT(.12*t+.34*car);
    double distance=0,pan=0,volume=1;
    bool sync=!path.empty();
    if(sync){
        Data d=vehicle(t,car);
        lateral=d.lateral;
        longitudinal=d.gap;
    }
    switch(camera){
        case 'O': // nose camera
            distance=hypot(lateral,longitudinal+1.9)+1.22;
            pan=.68*lateral/distance;
            volume=sync?(longitudinal<2?.91:.55):(k==0?.91:.55);
            break;
        case 'A': // overhead
            distance=hypot(21+6*cos(pi*u),hypot(lateral,longitudinal-8+15*(u-.5)));
            pan=(lateral+4*(u-.5))/distance;
            volume=1.16;
            break;
        case 'S': // lateral dolly
            distance=hypot(lateral+10.6,longitudinal-7+19*(u-.5));
            pan=.92*(longitudinal-7+19*(u-.5))/distance;
            volume=.93;
            break;
        case 'P': case 'F': { // exact retarded time for constant-velocity pass
            const double c=343, h=9+lateral*.58;
            double v=camera=='F'?86:74;
            const double pass=(camera=='F'?.97:.45)*period;
            double delay=.079*k;
            if(sync){
                Data crossing=vehicle(seg*period+pass,car);
                v=clamp(crossing.velocity,42.,58.);
                delay=crossing.gap/v;
            }
            double delta=u*period-pass-delay;
            double te=(c*c*delta-sqrt(c*c*v*v*delta*delta+(c*c-v*v)*h*h))/(c*c-v*v);
            distance=hypot(v*te,h);
            pan=(seg==5?-1.:1.)*.95*v*te/distance;
            volume=1.26+.31*ease((distance-20)/160);
            break;
        }
        default:
            distance=hypot(lateral,6.7+(sync?-1:1)*longitudinal+2.1*cos(tau*(.65*u+.041*seg)))+1.71;
            pan=lateral/distance;
            volume=camera=='L'?1.36:1.;
    }
    if(sync)volume*=vehicle(t,car).active;
    else if(car==4)volume*=ease((t*6/period-19.6)/.8);
    return {distance,pan,volume};
}
void renderCar(Bus& engines,const Track& src,int car){
    const double xf=.061;
    for(int seg=0;seg<int(shots.size());++seg){
        const char cam=shots[seg];
        double start=seg*period,end=start+period;
        BQ resonance(260,1.37);
        LP air(9200), occlusion(4800), air2(11800), bass(580);
        int a=max(0,int((start-xf-.05)*rate)),b=min(N,int((end+xf)*rate));
        if(seg+1==int(shots.size()))b=N;
        int piece=32;
        for(int i=a;i<b;i+=piece){
            int len=min(b-i,piece);
            auto p0=listener(cam,car,seg,i*dt,(i*dt-start)/period),p1=listener(cam,car,seg,(i+len)*dt,((i+len)*dt-start)/period);
            const double dinc=(p1.d-p0.d)/len,pinc=(p1.pan-p0.pan)/len;
            double d=p0.d,pan=p0.pan;
            double cut=min(12100.,320000./(d+22));
            if(cam=='O')cut*=.73;
            air.cutoff(cut);air2.cutoff(cut*1.51);
            for(int j=i;j<i+len;++j,d+=dinc,pan+=pinc){
                double t=j*dt,pos=j+rate*(lead-d/343.);
                double weight=(seg?ease((t-start+xf)/(2*xf)):1)*(seg+1<int(shots.size())?1-ease((t-end+xf)/(2*xf)):1);
                double level=(p0.level+(p1.level-p0.level)*(j-i)/len)*weight*pow(7.3/(2.7+d),.845);
                double shadow=cam=='O'?1.11:.54;
                double s=sample(src,pos);
                double l=sample(src,pos-rate*.000305*pan);
                double r=sample(src,pos+rate*.000305*pan);
                double mid=air2(air(s));
                double thump=.31*bass(s)+shadow*resonance(s);
                double diff=.53*occlusion(l-r);
                engines[j].l+=level*(mid+thump+diff)*sqrt(.5-.43*pan);
                engines[j].r+=level*(mid+thump-diff)*sqrt(.5+.43*pan);
            }
        }
    }
}
// Diffuse barrier reflections. Four delay paths exchange energy by an
// orthogonal Hadamard transform. Their high frequencies decay first.
void reflect(Bus& bus,double mix,double feedback,double size){
    Delay a(.05313*size),b(.07141*size),c(.08631*size),d(.12479*size);
    LP l1(3850),l2(3200),l3(2620),l4(3460);
    double w=0,x=0,y=0,z=0;
    for(auto& frame:bus){
        double u=l1(a(frame.l+.5*feedback*(w+x+y+z)));
        double v=l2(b(frame.r+.5*feedback*(w-x+y-z)));
        double h=l3(c(frame.l+.5*feedback*(w+x-y-z)));
        double j=l4(d(frame.r+.5*feedback*(w-x-y+z)));
        w=u;x=v;y=h;z=j;
        frame.l+=mix*(.57*x+.48*y-.35*z);
        frame.r+=mix*(.64*w-.29*x+.47*z);
    }
}
void atmosphere(Bus& bus){
    double finish=period*shots.size();
    for(int side=0;side<2;++side){
        Rand r{uint32_t(383675+side*15711)};
        BQ buff(74,.88),rumble(163,1.5),air(441,.8),road(1190,1.27),whip(3230,.67);
        BQ crowdA(850,2.1),crowdB(1450,2.2),crowdC(522,4.8),crowdD(2700,2.2);
        LP smooth(5.4),gust(1.68),accel(6.3);
        double tire=0;
        for(int i=0;i<N;++i){
            double t=i*dt;
            int seg=min(int(shots.size())-1,int(t/period));
            char cam=shots[seg];
            double u=t/period-seg;
            bool pass=cam=='F'||cam=='P';
            double whoosh=pass?1/(1+pow2((u-(cam=='F'?.994:.475))*period*3.2)):0;
            double airLevel=pass?.19+whoosh*2.45:cam=='A'?.49:cam=='O'?1.12:.81;
            double gusts=clamp(1+8*gust(r.white()),.59,1.42);
            double vol=smooth(airLevel)*gusts;
            double n=r.white();
            double wind=(.69*buff(n)+.24*rumble(n)+.140*air(n)+.065*road(n)+.042*whip(n))*vol;
            double cheers=.31+.11*sinT(.69*t+.22*side)+.04*sinT(1.7*t);
            if(cam=='P') cheers+=.49*ease(u*6)*ease((1-u)*4);
            cheers+=1.61*ease((t-finish+2.45)/2.72);
            double c=r.white();
            double stadium=(.063*crowdA(c)+.039*crowdB(c)+.092*crowdC(c)+.017*crowdD(c))*cheers;
            double motion=speed(t,0);
            double grip=sat((motion-speed(t+.09,0))*.46);
            tire+=dt*(1170+128*sinT(.8*t+side*.13)+23*sinT(5.1*t)+135*r.white());
            double slip=accel(grip)*.015*(sinT(tire)+.37*sinT(tire*2));
            (side?bus[i].r:bus[i].l)+=wind+stadium+slip;
        }
    }
    // Individual dispersed distant cheers at the finish line.
    Rand r{44211};
    for(int call=0;call<660;++call){
        double t0=finish-1.65+r.unit()*(tail+1.45);
        double len=.18+r.unit()*1.35, start=225+410*r.unit(), bend=.17+.43*r.unit();
        double pan=.89*r.white(),vib=3+4*r.unit(),p=r.unit(),amp=.0005+.0024*r.unit();
        for(int i=max(0,int(t0*rate));i<min(N,int((t0+len)*rate));++i){
            double t=i*dt-t0,u=t/len;
            p+=dt*start*(1.+bend*sin(pi*u)+.033*sinT(vib*t)+.024*r.white());
            double wave=sinT(p)+.71*sinT(2*p)+.24*sinT(3*p);
            bus[i].add(amp*wave*ease(u*4)*ease((1-u)*2.3),pan);
        }
    }
}
double hz(double note){return 440*exp2((note-69)/12.);}
void music(Bus& bus){
    Rand r{49266};
    const double beat=period/12.;
    int count=int(shots.size());
    int roots[]={38,38,34,36,38,41,34,36,31,34,36,33,38};
    for(int segment=0;segment<=count;++segment){
        bool end=segment==count;
        double start=segment*period;
        int root=end?38:roots[segment%12];
        double base=hz(root);
        // A bowed, slightly detuned two-voice chord beneath each cut.
        for(int j=0;j<6;++j){
            double f=base*(j<2?1:j<4?1.5:2.0)*(1.+r.white()*.005);
            double phase=r.unit(),pan=(j&1?.78:-.78);
            for(int i=max(0,int((start-.5)*rate));i<min(N,int((start+period+.5)*rate));++i){
                double t=i*dt-start;
                phase+=dt*f*(1+.0013*sinT(t*.71+r.seed*.00021));
                double wave=sinT(phase)+.38*sinT(2*phase)+.23*sinT(3*phase)+.16*sinT(4*phase)+.09*sinT(6*phase);
                double env=ease((t+.5)/.78)*ease((period+.5-t)/1.2)*(end?exp(-t*.5):.91);
                bus[i].add(.0158*env*wave,pan);
            }
        }
        // A short pressure wave as the leader crosses the timing gantry.
        if(!end){
            double gate=start+period*(segment==count-1?5.78:4.56)/6.;
            BQ highBand(3350,.83),midBand(710,1.04),lowBand(158,1.56);
            for(int i=max(0,int((gate-.50)*rate));i<min(N,int((gate+.42)*rate));++i){
                double t=i*dt-gate,n=r.white(),env=exp(-abs(t)*(t<0?10:15));
                double wind=.093*highBand(n)+.191*midBand(n)+.511*lowBand(n);
                bus[i].add(env*wind,.74*tanh(11*t));
                if(t>0)bus[i].add(.175*sinT(61*t+.5*(1-exp(-t*112)))*exp(-t*19),0);
            }
        }else{
            // Sustained D5(add9) stinger played by a detuned brass-like stack.
            const int notes[]={38,45,50,57,62,64,69};
            for(int voice=0;voice<21;++voice){
                double onset=start+.020*r.unit(),freq=hz(notes[voice%7])*(1+.004*r.white());
                double pan=.83*r.white(),phase=r.unit();
                for(int i=int(ceil(onset*rate));i<N;++i){
                    double t=i*dt-onset;
                    phase+=dt*freq*(1-.072*exp(-22*t)+.002*sinT(3.9*t));
                    double q=sinT(phase)+.45*sinT(2*phase)+.23*sinT(3*phase)+.096*sinT(4*phase)+.064*sinT(5*phase);
                    bus[i].add(.022*q*ease(19*t)*exp(-.61*t),pan);
                }
            }
        }
        // Transition sweep and sub impact at each camera cut.
        BQ rising(1110,.7),high(4210,1.08),low(227,.88);
        for(int i=max(0,int((start-1.03)*rate));i<min(N,int((start+1.55)*rate));++i){
            double t=i*dt-start,swipe=exp(-abs(t+.06)*(t<0?4.6:7.7));
            double w=r.white(),s=.16*rising(w)+.095*high(w)+.475*low(w);
            bus[i].add(s*swipe,.92*tanh((segment%2?1:-1)*t*5));
            if(t>=0){
                double p=36*t+.63*(1-exp(-t*53));
                double impact=(sinT(p)+.43*sinT(1.99*p)+.24*sinT(2.99*p))*exp(-t*4.8);
                bus[i].add((end?.32:.18)*impact,0);
            }
        }
        if(end)break;
        // Short, hand-patterned bass / percussion sequence, 3 bars at 120 BPM.
        int meter=segment<2?1:segment>=9?3:2;
        for(int step=0;step<48;++step){
            int k=step%16;
            bool kick=k==0||k==10||(meter>1&&k==6)||(meter>2&&k==12);
            bool snare=k==8;
            bool bass=k==0||k==3||k==6||k==10||k==14;
            bool hat=!(k%2)||(meter>2&&(k==7||k==13||k==15));
            if(!kick&&!bass&&!snare&&!hat)continue;
            double onset=start+step*beat/4;
            double accent=(step/16==2?1.:.86)*(.94+.056*r.white());
            if(segment==count-1&&step>43)continue;
            BQ snap(770,1.07),sn(213,1.61),metal(8150,2.6),click(1600,.73);
            LP cut(4900);
            double pan=.62*r.white(),note=base*(k==3?1.498:k==14?2.:1.);
            for(int i=int(ceil(onset*rate));i<min(N,int((onset+.51)*rate));++i){
                double t=i*dt-onset;
                double n=r.white(),s=0;
                if(kick){
                    double p=t*48+1.84*(1-exp(-t*37));
                    s+=.21*tanh(1.62*sinT(p))*exp(-13.4*t)+.13*click(n)*exp(-116*t);
                }
                if(snare){
                    s+=.149*(snap(n)+.7*sn(n)+.32*n)*exp(-13*t)+.079*sinT(t*174+.39*(1-exp(-t*82)))*exp(-21*t);
                }
                if(bass){
                    double p=note*t;
                    double tone=sinT(p)+.37*sinT(2*p)+.16*sinT(3*p)+.09*sinT(4*p)+.08*sinT(6*p);
                    s+=.081*tone*ease(t*123)*exp(-(kick?7.1:10.9)*t);
                }
                bus[i].add(s*accent,0);
                if(hat&&meter>1){
                    double noise=n-cut(n);
                    bus[i].add(.058*(noise+.57*metal(noise))*exp(-(k%4==2?29:71)*t)*accent,pan);
                }
            }
        }
    }
}
// Integrated K-weighted loudness using 400 ms, 75%-overlap windows.
struct Weight {
    BQ shelf,cut;
    Weight(){
        shelf.b0=1.53512485958697; shelf.b1=-2.69169618940638; shelf.b2=1.19839281085285;
        shelf.a1=-1.69065929318241; shelf.a2=.73248077421585;
        cut.b0=1;cut.b1=-2;cut.b2=1;cut.a1=-1.99004745483398;cut.a2=.99007225036621;
    }
    double operator()(double x){return cut(shelf(x));}
};
double loudness(Bus const& bus){
    vector<double> power;
    Weight l,r; double sum=0;
    for(int i=0;i<int(bus.size());++i){
        sum+=pow2(l(bus[i].l))+pow2(r(bus[i].r));
        if((i+1)%(rate/10)==0){power.push_back(sum/(rate/10));sum=0;}
    }
    double gate=1.172e-7,value=0;
    for(int pass=0;pass<2;++pass){
        int count=0;double sum=0;
        for(int i=3;i<int(power.size());++i){
            double p=.25*(power[i]+power[i-1]+power[i-2]+power[i-3]);
            if(p>gate){++count;sum+=p;}
        }
        value=sum/max(count,1);gate=max(1.172e-7,value*.1);
    }
    return -.691+10*log10(max(value,1e-13));
}
void finalise(Bus& bus){
    LP hpL(28),hpR(28);
    BQ softenL(3200,.72),softenR(3200,.72);
    BQ chestL(172,.96),chestR(172,.96);
    double env=0;
    for(int i=0;i<N;++i){
        auto& s=bus[i]; double t=i*dt;
        s.l-=hpL(s.l);s.r-=hpR(s.r);
        s.l+=.11*chestL(s.l)-.24*softenL(s.l);s.r+=.11*chestR(s.r)-.24*softenR(s.r);
        double p=.5*(s.l*s.l+s.r*s.r);
        env+=(p>env?.0012:.000132)*(p-env);
        double gain=pow(.022/(.015+env),.25)*ease(t/.035)*ease((duration-t)/min(1.63,tail*.73+.07));
        s.l*=gain;s.r*=gain;
    }
    double before=loudness(bus);
    double gain=pow(10.,(-15.-before)/20.);
    double peak=0;
    for(auto& s:bus){
        s.l=.875*tanh(s.l*gain/.875);s.r=.875*tanh(s.r*gain/.875);
        peak=max(peak,max(abs(double(s.l)),abs(double(s.r))));
    }
    fprintf(stderr,"Master %.2f LUFS, %.2f dBFS sample peak, %.3f s.\n",loudness(bus),db(peak),duration);
}
bool writeFile(char const* out,Bus const& bus){
    FILE* f=fopen(out,"wb");
    if(!f)return false;
    auto u16=[&](uint16_t v){fputc(v&255,f);fputc(v>>8,f);};
    auto u32=[&](uint32_t v){u16(v&65535);u16(v>>16);};
    auto four=[&](char const* s){fwrite(s,1,4,f);};
    four("RIFF");u32(36+4*N);four("WAVE");four("fmt ");u32(16);u16(1);u16(2);u32(rate);u32(rate*4);u16(4);u16(16);
    four("data");u32(4*N); Rand r{6141};
    for(auto frame:bus)for(double v:{frame.l,frame.r})
        u16(uint16_t(int16_t(lround(clamp(32767.*v+r.unit()-r.unit(),-32768.,32767.)))));
    return fclose(f)==0;
}
int main(int argc,char** argv){
    const char* out=argc>1?argv[1]:"race.wav";
    if(argc>2)period=atof(argv[2]);
    if(argc>3)tail=atof(argv[3]);
    if(argc>4)shots=argv[4];
    if(argc>5)musicLevel=atof(argv[5]);
    if(argc>6)engineLevel=atof(argv[6]);
    if(!(period>=.5&&period<=60&&tail>=0&&tail<=30&&shots.size()==12&&shots.find_first_not_of("LSPACOF")==string::npos)){
        fprintf(stderr,"Expected 12 camera cuts, e.g. ./race race.wav 6 4 LSPACPSOAPCF 1 1\n");return 2;
    }
    if(argc>7&&!readPath(argv[7])){fprintf(stderr,"Invalid telemetry file.\n");return 2;}
    duration=period*shots.size()+tail;N=int(round(duration*rate));
    Bus engines(N),ambience(N),score(N);
    for(int id=0;id<5;++id)renderCar(engines,makeEngine(id),id);
    atmosphere(ambience);
    music(score);
    reflect(engines,.33,.48,1.);
    reflect(ambience,.28,.69,1.08);
    reflect(score,.34,.56,1.78);
    fprintf(stderr,"Unmixed LUFS. Engines %.1f, stadium %.1f, music %.1f\n",loudness(engines),loudness(ambience),loudness(score));
    for(int i=0;i<N;++i){
        engines[i].l=engineLevel*engines[i].l+ambience[i].l+musicLevel*score[i].l;
        engines[i].r=engineLevel*engines[i].r+ambience[i].r+musicLevel*score[i].r;
    }
    finalise(engines);
    return writeFile(out,engines)?0:1;
}
