#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <vector>
using R=float;
struct V{R h,qx,qy;};
struct F{R m,n,t;};
constexpr R G=7.2f,DT=1.f/330,EPS=.002f,HMEAN=3.35f;
F flux(R hl,R ul,R vl,R hr,R ur,R vr){
 if(hl<EPS&&hr<EPS)return {0,0,0};
 R cl=sqrtf(G*hl),cr=sqrtf(G*hr),us=.5f*(ul+ur)+cl-cr,cs=.5f*(cl+cr)+.25f*(ul-ur);
 R sl=hl<EPS?ur-2*cr:std::min(ul-cl,us-cs),sr=hr<EPS?ul+2*cl:std::max(ur+cr,us+cs);
 R flh=hl*ul,flq=hl*ul*ul+.5f*G*hl*hl,frh=hr*ur,frq=hr*ur*ur+.5f*G*hr*hr,fh,fq;
 if(sl>=0){fh=flh;fq=flq;}else if(sr<=0){fh=frh;fq=frq;}else{fh=(sr*flh-sl*frh+sl*sr*(hr-hl))/(sr-sl);fq=(sr*flq-sl*frq+sl*sr*(hr*ur-hl*ul))/(sr-sl);}
 return{fh,fq,fh>0?fh*vl:fh*vr};
}
int main(int argc,char**argv){
 const int nx=atoi(argv[1]),ny=nx/2,steps=atoi(argv[2]);const bool force=atoi(argv[3]);
 const R dx=24.f/nx,dy=12.13f/ny;
 std::vector<R>b(nx*ny),raw(nx*ny*4);std::ifstream file(std::string(argc>4?argv[4]:"review-work/numerics/inputs")+"/bed-"+std::to_string(nx)+".bin",std::ios::binary);file.read((char*)raw.data(),raw.size()*sizeof(R));
 std::vector<V>a(nx*ny),next(nx*ny);double m0=0;for(int k=0;k<nx*ny;k++){b[k]=raw[k*4];a[k]={std::max(HMEAN-b[k],0.f),0,0};m0+=a[k].h*dx*dy;}
 double injected=0,clipped=0;long negcells=0,caps=0;R allcfl=0,allvel=0,minraw=0,allq=0;double lastm=m0;
 printf("nx,steps,forced,t,m0,mass,mass_delta,forcing_mass,negative_clip_mass,mass_residual,negative_cell_steps,min_h_preclip,max_cfl,max_speed,speedcap_cell_steps,max_q\n");
 for(int step=0;step<steps;step++){
 const R time=step*DT;
 const double th=2*M_PI*double(time)/5.3+.55*sin(double(time)*.19);const double amp=.95+.24*sin(double(time)*.37+1)+.13*sin(double(time)*.83);const R etaTarget=HMEAN+amp*(cos(th)+.3*cos(2*th+.25)+.08*cos(3*th+.5))/1.2;
 for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
 const int k=j*nx+i;V c=a[k];R ux=c.h>EPS?c.qx/c.h:0,uy=c.h>EPS?c.qy/c.h:0;
 allcfl=std::max(allcfl,DT*((fabsf(ux)+sqrtf(G*c.h))/dx+(fabsf(uy)+sqrtf(G*c.h))/dy));allvel=std::max(allvel,sqrtf(ux*ux+uy*uy));
 auto face=[&](int di,int dj,bool low){int ii=std::clamp(i+di,0,nx-1),jj=std::clamp(j+dj,0,ny-1),nk=jj*nx+ii;V n=a[nk];R un=n.h>EPS?n.qx/n.h:0,vn=n.h>EPS?n.qy/n.h:0;if(ii!=i+di)un=-un;if(jj!=j+dj)vn=-vn;R bf=std::max(b[k],b[nk]),hc=std::max(0.f,c.h+b[k]-bf),hn=std::max(0.f,n.h+b[nk]-bf);R uc=ux,vc=uy;if(dj){std::swap(uc,vc);std::swap(un,vn);}F f=low?flux(hn,un,vn,hc,uc,vc):flux(hc,uc,vc,hn,un,vn);f.n+=.5f*G*(c.h*c.h-hc*hc);return f;};
 F e=face(1,0,false),w=face(-1,0,true),n=face(0,1,false),s=face(0,-1,true);
 V out={c.h-DT/dx*(e.m-w.m)-DT/dy*(n.m-s.m),c.qx-DT/dx*(e.n-w.n)-DT/dy*(n.t-s.t),c.qy-DT/dx*(e.t-w.t)-DT/dy*(n.n-s.n)};
 if(out.h<0){if(negcells==0)fprintf(stderr,"First negative depth at step %d, t %.9g, h %.9g\n",step+1,(step+1)*DT,out.h);negcells++;minraw=std::min(minraw,out.h);clipped+=-out.h*dx*dy;out.h=0;}
 if(out.h<EPS){out.qx=out.qy=0;}else{R vx=out.qx/out.h,vy=out.qy/out.h,sp=sqrtf(vx*vx+vy*vy),d=1+DT*G*.0011f*sp/powf(std::max(out.h,.02f),1.333f);vx/=d;vy/=d;if(sp>8.5){caps++;vx*=8.5f/sp;vy*=8.5f/sp;}out.qx=vx*out.h;out.qy=vy*out.h;}
 R x=(i+.5f)*dx,y=(j+.5f)*dy;if(force&&x<2){R eta=etaTarget+.05f*sinf(y*.7f+time*.43f)+.035f*sinf(y*1.9f-time*.7f);R h=std::max(eta-b[k],0.f),amp=eta-HMEAN,q=h*amp*sqrtf(G/std::max(HMEAN-b[k],.5f)),alpha=.09f*(1-x/2)*(1-x/2);R nh=out.h*(1-alpha)+h*alpha;injected+=(nh-out.h)*dx*dy;out.h=nh;out.qx=out.qx*(1-alpha)+q*alpha;out.qy*=1-alpha;}
 if(!std::isfinite(out.h)||!std::isfinite(out.qx)||!std::isfinite(out.qy)){static bool first=true;if(first){fprintf(stderr,"First nonfinite state at step %d, t %.9g\n",step+1,(step+1)*DT);first=false;}}
 allq=std::max(allq,std::max(fabsf(out.qx),fabsf(out.qy)));next[k]=out;
 }
 a.swap(next);
 if((step+1)%330==0||step+1==steps){double m=0;for(auto c:a)m+=c.h*dx*dy;lastm=m;printf("%d,%d,%d,%.9g,%.12g,%.12g,%.12g,%.12g,%.12g,%.12g,%ld,%.9g,%.9g,%.9g,%ld,%.9g\n",nx,step+1,force,(step+1)*DT,m0,m,m-m0,injected,clipped,m-m0-injected-clipped,negcells,minraw,allcfl,allvel,caps,allq);fflush(stdout);}
 }
}
