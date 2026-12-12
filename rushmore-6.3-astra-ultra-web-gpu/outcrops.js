// Bedrock spurs and the tors along the back of the summit.
// The main joint set leans west. Splinter spires share their parent's dip.
import {PI,sin,cos,max,min,sqrt,abs,pow,exp,floor,noise,fbm,randomStream,mix,smooth,clamp} from './math.js';

// top centre x,z, summit elevation, base elevation, half-axes, dip, strike
const spurs=[
 [-33,-6,4,-43,6,6,-.14,-.28],[-37,-5,-3,-56,4.6,5.8,-.14,-.23],
 [-43,-3,-13,-61,5.2,5.8,-.14,-.35],[-47,2,-25,-66,5.9,6,-.18,-.64],
 [-33,5,-15,-48,4.4,5.5,-.08,-.28],[-39,11,-26,-55,6,7,.15,.15],
 [-32,-17,6,-33,8,10,-.1,-.34],[-42,-21,-7,-58,6.9,10,-.16,-.22],
 [-48,-27,-20,-63,7,8,-.12,.23],[-33,-28,3,-49,7,10,-.18,.27],
 [-26,-33,10,-42,7,8,-.12,.37],[-19,-34,13,-38,7,5,-.1,.3],
 [-11,-38,10,-43,7,6,-.119,.29],[1,-39,5,-38,5,6,-.1,.33],
 [15,-35,3,-40,6.5,5,-.13,-.03],[21,-30,7,-44,6,5,-.14,-.23],
 [30,-29,1,-53,8,5,-.16,-.22],[37,-25,-2,-53,8,7,-.19,-.47],
 [43,-19,-11,-60,7,8,-.18,-.5],[47,-10,-19,-55,6.8,7,-.18,-.45],
 [35,-11,8,-42,6.45,6,-.08,-.18],[31,-4,12,-41,5.5,4.2,-.093,-.31],
 [32,2,5,-44,4.3,4.8,-.13,-.45],[39,-4,2,-44,6,7,-.13,-.45],
 [45,1,-16,-56,7.8,6,-.12,-.45],[42,9,-21,-54,7,7,-.12,-.54],
 [29,7,-8,-44,3.9,5.8,-.21,-.31],[26,9,-17,-47,5.7,4.7,-.32,-.27],
 [8,-17,14,-7,8,6,-.03,-.17],[3,-14,11,-10,6.5,5,-.07,-.17],
 [-15,-16,14,-9,9,8,-.05,-.22],[-24,-18,11,-17,8,7,-.08,.04],
 [-4,-29,17,-24,8,6,-.165,.34],[5,-26,15,-18,6,4.5,-.176,.35],
 [18,-19,12,-19,8,5,-.16,.31]
];

export function buildOutcrops(){
 const rng=randomStream(1328);
 const capacity=spurs.length*(52*88+7*21*37);
 const v=new Float32Array(capacity*10),ind=new Uint32Array(capacity*6);
 let start=0,idx=0;
 function spire(cx,cz,top,bottom,rx,rz,dip,strike,small){
  const w=small?21:52,h=small?36:87;
  const spine=cz < -24;
  if(spine)bottom-=min(35,76+bottom);
  const phase=83*rng(), alpha=1.75+rng()*2.3, a=cos(strike),b=sin(strike);
  const layer=2.4+4.5*rng(), color=rng()*.72-.45;
  const leanZ=cz<-15?mix(-.078,-.218,rng()):mix(.01,.16,rng());
  const bevel=mix(.09,.26,rng());
  for(let j=0;j<=h;j++){
   let t=j/h;
   const y=mix(bottom,top,t);
   const cap=clamp((t-1+bevel)/bevel);
   const taper=sqrt(1-pow(cap,1.53));
   const root=1-smooth(0,spine?.19:.32,t);
    const mass=(1+.22*pow(1-t,1.3))*taper;
   for(let i=0;i<w;i++){
    const angle=2*PI*i/w;
    const u=sin(angle),d=cos(angle);
    const m=mass/(pow(abs(u),alpha)+pow(abs(d),alpha))**(1/alpha);
    let x=u*rx*m,z=d*rz*m;
    const q=x+.53*z+phase+.074*y;
    const joint=noise(.42*q,.138*z+.022*y)+.24*noise(.88*q,.43*z-y*.16);
    const f=fbm(.44*x+.19*z,.31*y+.27*z+phase,4,.56);
    const cut=noise(.09*q+.053*z,(y-.28*x+.15*z)/layer);
    const rough=.093*joint+.093*f+.096*cut+.052*clamp(13*cut,-1,1)
        -.148*exp(-94*joint*joint);
    x*=1+rough;z*=1+rough;
    let k=10*(start+j*w+i);
    v[k]=(cx+x*a+z*b-dip*(top-y))*(1-root*.32);
    v[k+1]=y+(.19*x-.21*z+.96*f+.21*joint)*smooth(.47,1,t)+.14*f;
    v[k+2]=mix(cz+z*a-x*b+leanZ*(top-y),-12,.50*root);
    v[k+7]=clamp(.56+.39*t+.31*rough-.11*exp(-50*cut*cut));
    v[k+8]=color+.42*f-.4*abs(joint);
    if(j){
     const n=start+j*w+i,r=start+j*w+(i+1)%w;
     ind[idx++]=n-w;ind[idx++]=r-w;ind[idx++]=n;
     ind[idx++]=n;ind[idx++]=r-w;ind[idx++]=r;
    }
   }
  }
  for(let j=0;j<=h;j++)for(let i=0;i<w;i++){
   const n=10*(start+j*w+i),l=10*(start+j*w+(i+w-1)%w),r=10*(start+j*w+(i+1)%w);
   const s=n-(j?10*w:0),t=n+(j<h?10*w:0);
   let dx=v[r]-v[l],dy=v[r+1]-v[l+1],dz=v[r+2]-v[l+2];
   let ax=v[t]-v[s],ay=v[t+1]-v[s+1],az=v[t+2]-v[s+2];
   let x=dy*az-dz*ay,y=dz*ax-dx*az,z=dx*ay-dy*ax;
   if(j===h)y=1;
   const len=sqrt(x*x+y*y+z*z)||1;
   v[n+3]=x/len;v[n+4]=y/len;v[n+5]=z/len;
  }
  start+=w*(h+1);
 }
 for(let p of spurs){
  spire(...p,false);
  const [x,z,top,bottom,rx,rz,dip,strike]=p;
  const count=floor(2+rng()*6);
  for(let j=0;j<count;j++){
   const angle=rng()*2*PI;
   spire(x+rx*sin(angle)*.97,z+rz*cos(angle)*.96,top-(top-bottom)*rng()*.5,bottom,
     rx*(.19+.42*rng()),rz*(.27+.35*rng()),dip+.036*rng(),strike+.34*rng(),true);
  }
 }
 return {vertices:v.subarray(0,start*10),indices:ind.subarray(0,idx)};
}

// Trees take root in upward facing ledges below the crest, in small stands
// of much shorter trees than those on the floor of the forest.
export function ledgePines(meshes){
 const size=186,heights=new Float32Array(size*size).fill(-1e4);
 const map=(x,z)=>floor(x+93)+floor(z+96)*size;
 const rand=randomStream(9943),trees=[];
 for(let mesh of meshes){
  const v=mesh.vertices;
  for(let i=0;i<v.length;i+=10){
   let k=map(v[i],v[i+2]);heights[k]=max(heights[k],v[i+1]);
  }
 }
 for(let mesh of meshes){
  const v=mesh.vertices;
  for(let i=0;i<v.length;i+=10){
   let x=v[i],y=v[i+1],z=v[i+2];
   if(y>10||y< -67|| (abs(x)<30&&z> -22) || v[i+4]<.66)continue;
   if(y>-16&&z>-16&&(abs(x)<32||x<0&&x>-36))continue;
   if(y<heights[map(x,z)]-.38)continue;
   let patch=noise(x*.122,z*.136);
   if(rand()>.28*smooth(-.59,.39,patch)*(.119+.881*smooth(0,-33,y)))continue;
   const h=mix(2.7,9.5,smooth(1,-55,y))*(.37+1.09*rand());
   if(trees.some(t=> (x-t.x)**2+(z-t.z)**2<.043*(h+t.h)**2))continue;
   trees.push({x,y:y-.19,z,h,seed:floor(rand()*2e6)});
  }
 }
 return trees;
}
