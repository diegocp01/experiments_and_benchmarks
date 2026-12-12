import {meshSampler} from './talus.js';
import {PI,cos,sin,sqrt,abs,min,max,exp,hypot,mix,clamp,smooth,noise,fbm} from './math.js';
import {sculpt} from './sculpt.js';

function dimensions(y){
 const talus=clamp((-y-26)/42), dome=sqrt(max(.0,1-clamp((y-10.3)/4.2)**2));
 return [(39.4-.22*y+27*talus**1.5)*dome,(18.5-.42*y+21*talus**1.6)*dome];
}
// Tilted, faulted granite. The domain is sheared before sampling, so the
// fracture families continue over the ridge instead of following its UVs.
function relief(x,y,z){
 const a=.77*x+.59*z-.143*y, b=y+.238*x-.074*z;
 const w=fbm(.073*a+12,.086*b,4,.49);
 const t=a+.59*w, h=b+.88*w;
 const ledge=fbm(.101*h+.015*x,.033*t+42,4,.48);
 const seam=fbm(.176*t,.078*h+30,5,.47);
 const rib=fbm(.073*(z-x)-.026*y,.063*b+11,4,.49);
 return 3.9*abs(seam)+3.4*abs(rib)+2.65*ledge-2.4
    +1.09*clamp(ledge*9,-1,1)+.86*clamp(rib*8,-1,1)
    +1.33*fbm(.48*a,.28*b,4,.56)-1.42*exp(-32*seam*seam);
}
export function surface(t,y){
 const [rx,rz]=dimensions(y), sx=sin(t),sz=cos(t);
 let x=rx*sx,z=rz*sz;
 const face=smooth(.18,.67,sz), top=smooth(10.1,14.5,y);
 const fall=smooth(-24,-41,y), ramp=1-.84*fall*face;
 const flank=1-smooth(.26,.74,sz);
 const ridge=7*noise(.049*x+.029*z,y*.031+5)+4.1*noise(.083*x,.108*z+y*.035);
 const flake=relief(x,y,z);
 const d=((ridge*mix(.46,.95,flank)+flake)*ramp)*(1-top);
 const crest=top*(3.8*fbm(x*.097,z*.125,5,.52)+3.8*noise(.036*x,.064*z)-2-.005*x*x);
 const bank=7.1*exp(-((x+24)**2)/109)+3.4*exp(-((x-24)**2)/90);
 const recess=face*(1-fall)*(1-top)*(6.9+1.2*sin(.22*x)+4.3*smooth(-14,5,x)-bank);
 const cut=smooth(.37,.62,sz)*smooth(-23,-8,y)*smooth(12,8,y)*smooth(30,24,abs(x));
 const faceLimit= -7.3+10*smooth(-9,-21,x)+3*smooth(12,25,x);
 const front=z+sz*d-12-recess;
 return [x+sx*(d*(1-smooth(-4,10,y)*.61)-8*smooth(-9,10,y)*(1-top))*(1-smooth(.21,.49,sz)),y+crest,mix(front,min(front,faceLimit),cut)];
}

export function buildMountain(detail=1){
 const nx=Math.round(980*detail),ns=Math.round(590*detail),stride=nx+ns,ys=[];
 const section=(a,b,n)=>{n=Math.round(n*detail);for(let i=0;i<n;i++)ys.push(mix(a,b,i/n))};
 section(-88,-31,145);section(-31,-14,105);section(-14,12,370);// Narrow the last bands at the summit so no long triangles converge
 // on the pole of the parameterization.
 for(let i=0;i<=96;i++)ys.push(12+2.5*sin(i*PI/192));
 const ny=ys.length,N=ny*stride,verts=new Float32Array(N*10),indices=new Uint32Array((ny-1)*stride*6);
 const ix=(i,j)=>j*stride+(i+stride)%stride;
 const ang=1.10;
 let offset=0;
 for(let j=0;j<ny;j++){
  let y=ys[j];
  for(let i=0;i<stride;i++){
   const t=i<nx?Math.asin((2*i/nx-1)*sin(ang)):mix(ang,2*PI-ang,(i-nx)/ns);
   let [x,h,z]=surface(t,y);
   const n=ix(i,j),k=10*n;
   let c=0;
   if(i<=nx&&y>-30){
    const carving=sculpt(x,y);
    if(carving){
     const [front,polish]=carving;
     const blend=smooth(ang,ang-.09,abs(t))*smooth(14.5,11,y);
     let m=clamp(.5+.5*(front-z)/1.25);
     z=mix(z,mix(z,front,m)+1.25*m*(1-m),blend);
     c=polish*m*blend;
     const chipped=1-smooth(.29,.92,c);
     if(c>.01&&polish<.94){
      const weave=fbm(.45*x+z*.16,y*.34,4,.52);
      const flakes=abs(noise(x*.31+y*.068,y*.17));
      z+=chipped*m*blend*(.46*weave+.11*noise(1.22*x,y*1.27)+1.05*flakes-.38);
     }
     h=mix(h,y,c);
    }
   }
   const crown=smooth(7.8,11,h)*smooth(8.5,1,z);
   h+=crown*(1.04*fbm(x*.36,z*.22,4,.47)+.58*noise(.78*x,z*.58));
   verts[k]=x;verts[k+1]=h;verts[k+2]=z;verts[k+6]=c;
   verts[k+7]=1;verts[k+8]=noise(x*.14+z*.07,h*.13)*.45;
   if(j){
    const a=ix(i,j-1),b=ix(i+1,j-1),d=ix(i+1,j);
    indices[offset++]=a;indices[offset++]=b;indices[offset++]=n;
    indices[offset++]=n;indices[offset++]=b;indices[offset++]=d;
   }
  }
 }
 // Relax the joins without shrinking the planes of the carving.
 const tmp=new Float32Array(N*3);
 const stiff=new Float32Array(N);
 for(let n=0;n<N;n++){
  const k=10*n;
  const top=smooth(7.4,10.6,verts[k+1])*smooth(16,-5,verts[k+2]);
  const end=smooth(.83,.22,verts[k+6])*smooth(-24,-7,verts[k+1]);
  stiff[n]=max(top*.19,end*.125);
 }
 
 for(let step=0;step<14;step++){
  for(let j=1;j<ny-1;j++)for(let i=0;i<stride;i++){
   let n=ix(i,j),k=n*10,l=ix(i-1,j)*10,r=ix(i+1,j)*10,u=k+stride*10,v=k-stride*10;
   let f=step<2?.105:step<5?mix(.018,.013,verts[k+6]):stiff[n];
   for(let m=0;m<3;m++)tmp[n*3+m]=verts[k+m]*(1-4*f)+f*(verts[l+m]+verts[r+m]+verts[u+m]+verts[v+m]);
  }
  for(let n=stride;n<N-stride;n++)for(let m=0;m<3;m++)verts[10*n+m]=tmp[n*3+m];
 }
 for(let j=0;j<ny;j++)for(let i=0;i<stride;i++){
  const k=10*ix(i,j),l=10*ix(i-1,j),r=10*ix(i+1,j),u=10*ix(i,min(j+1,ny-1)),v=10*ix(i,max(j-1,0));
  let ax=verts[r]-verts[l],ay=verts[r+1]-verts[l+1],az=verts[r+2]-verts[l+2];
  let bx=verts[u]-verts[v],by=verts[u+1]-verts[v+1],bz=verts[u+2]-verts[v+2];
  let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,m=sqrt(x*x+y*y+z*z)||1;
  verts[k+3]=x/m;verts[k+4]=y/m;verts[k+5]=z/m;
 }
 bakeOcclusion(verts,stride,ny);
 return {vertices:verts,indices,sample:meshSampler(verts,ys,nx,ns,ang)};
}
function bakeOcclusion(v,w,h){
 // Integrate the local horizon across the surface, including the deep cuts.
 const dirs=[1,-1,w,-w,w+1,-w+1,w-1,-w-1];
 for(let i=0;i<w*h;i++){
  let k=10*i;
  const x=v[k],y=v[k+1],z=v[k+2],nx=v[k+3],ny=v[k+4],nz=v[k+5];
  let occlusion=0;
  for(let d=0;d<8;d++){
   let peak=0;
   for(let p=2;p<=128;p*=2){
    let j=k+10*dirs[d]*p;if(j<0||j>=v.length)break;
    let dx=v[j]-x,dy=v[j+1]-y,dz=v[j+2]-z;
    let dist=sqrt(dx*dx+dy*dy+dz*dz);
    let cut=(dx*nx+dy*ny+dz*nz-.012)/(dist+.001)*(1/(1+.075*dist));
    if(cut>peak)peak=cut;
   }
   occlusion+=peak;
  }
  v[k+7]=clamp(1-occlusion*.198,.085,1);
 }
}
