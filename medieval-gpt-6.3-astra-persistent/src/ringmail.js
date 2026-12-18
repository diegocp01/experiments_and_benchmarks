import {sin,cos,floor,min,max,TAU,random,clamp,hash} from './math.js';

// Project interleaved courses of riveted iron wire into one periodic
// tile. Units are the mean bend radius of a link (4.8 mm). Successive
// rows slope in opposite directions and slip through two links above
// and two below. A wire is a series of swept spheres. Intersect its
// round surface rather than differencing the height at an overlap.
export function weave(N,data,layer=11){
 const size=N*N,offset=4*size*layer;
 const r=random(719916),depth=new Float32Array(size).fill(-N);
 const columns=7,rows=22,stride=2.45,width=columns*stride;
 const scale=N/width;
 function segment(a,b,d,tone){
  const x=a[0],y=a[1],z=a[2],u=b[0]-x,v=b[1]-y,w=b[2]-z;
  const x0=floor(min(x,b[0])-d),y0=floor(min(y,b[1])-d);
  const x1=floor(max(x,b[0])+d),y1=floor(max(y,b[1])+d);
  const d2=d*d,ds=u*u+v*v,inv=1/ds;
  const slope=w/Math.sqrt(ds*(ds+w*w));
  for(let j=y0;j<=y1;j++){
   const row=((j+N)%N)*N;
   for(let i=x0;i<=x1;i++){
    let dx=i+.5-x,dy=j+.5-y;
    const t=(u*dx+v*dy)*inv,perp=u*dy-v*dx;
    const h2=d2-perp*perp*inv;
    if(h2<=0)continue;
    const along=clamp(t+slope*Math.sqrt(h2));
    dx-=along*u;dy-=along*v;
    const q=d2-dx*dx-dy*dy;
    if(q<=0)continue;
    const h=z+along*w+Math.sqrt(q);
    const index=row+(i+N)%N;
    if(h<=depth[index])continue;
    depth[index]=h;
    const k=offset+index*4;
    data[k]=127.5+127.5*dx/d;
    data[k+1]=127.5+127.5*dy/d;
    data[k+2]=tone*161;
   }
  }
 }
 const count=38;
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
  const parity=j%2,side=1-2*parity;
  const tilt=side*r(.626,.704),pitch=sin(tilt),base=cos(tilt);
  const cx=(i+.5*parity)*stride+r(-.042,.042);
  const cy=j*width/rows+r(-.031,.031);
  const cz=r(-.052,.052);
  const gauge=r(.156,.173)*scale,round=r(.974,1.03),spin=r(.0,TAU);
  const finish=r(.86,1.102),swage=r(-.027,.027),splay=r(-.059,.059);
  const link=(k,raised=0)=>{
   const a=k*TAU/count+spin;
   const stretch=round+.012*cos(3*a+spin)+swage*sin(2*a);
   const x=cos(a)*stretch,y=sin(a)*stretch;
   return [(cx+x)*scale,(cy+base*y+splay*x)*scale,(cz+pitch*y+raised)*scale];
  };
  let p=link(0);
  for(let k=1;k<=count;k++){
   const b=link(k);
   const join=k===1||k===count;
   segment(p,b,gauge*(join?1.18:1),finish*(join?.812:1));
   p=b;
  }
  // A small peened boss on the flattened lap of each closed link.
  segment(link(-.102,.132),link(.102,.132),.103*scale,finish*1.31);
 }
 // Darken the flanks sheltered by the adjacent wires. Store the height for
 // the short parallax trace, reserving zero for the dark padded backing.
 const d=max(1,Math.round(.287*scale)),far=Math.round(.611*scale);
 for(let j=0,idx=0;j<N;j++)for(let i=0;i<N;i++,idx++){
  const k=offset+4*idx,h=depth[idx];
  if(h===-N){
   data[k]=data[k+1]=128;data[k+2]=24+hash(i,j,145)*24;data[k+3]=0;
   continue;
  }
  const x0=(i+N-d)%N,x1=(i+d)%N,y0=((j+N-d)%N)*N,y1=((j+d)%N)*N;
  const fx0=(i+N-far)%N,fx1=(i+far)%N,fy0=((j+N-far)%N)*N,fy1=((j+far)%N)*N;
  const occl=(other,distance)=>clamp((other-h)/distance);
  const nearby=occl(depth[x0+j*N],d)+occl(depth[x1+j*N],d)+occl(depth[y0+i],d)+occl(depth[y1+i],d);
  const distant=occl(depth[fy0+fx0],far)+occl(depth[fy0+fx1],far)+occl(depth[fy1+fx0],far)+occl(depth[fy1+fx1],far);
  const level=clamp(.5+.535*h/scale);
  data[k+2]=min(255,data[k+2]*(.687+.458*level-.092*nearby-.067*distant+.084*(hash(i,j,171)-.5)));
  data[k+3]=1+254*level;
 }
}

// Use explicit derivatives across course boundaries. Blend towards the
// prefiltered iron as individual rings shrink below the pixel footprint.
export const linkSurface=`
 if(mat==26){
   vec2 st=detailUV*scale;
   vec2 du=tx*scale,dv=ty*scale;
   float pixel=max(length(du),length(dv));
   float discrete=1.-smoothstep(.004,.034,pixel);
   vec3 X=cross(dy,N),Y=cross(N,dx);
   vec3 T=X*du.x+Y*dv.x,B=X*du.y+Y*dv.y;
   float area=dot(X,dx);
   if(discrete>.01&&simple<.5){
    vec2 view=vec2(dot(T,V),dot(B,V))*sign(area)/max(abs(area),1.e-12);
    vec2 delta=discrete*.00513*view/max(.427,dot(N,V));
    float f=field.a-1.,prev=f,k=0.;
    for(int i=1;i<=7;i++){
     if(f>=0.)break;
     k=float(i)/7.;
     prev=f;
     f=textureGrad(relief,vec3(st-delta*k,11.),du,dv).a-(1.-k);
    }
    float w=clamp(f/max(.001,f-prev),0.,1.);
    st-=delta*(k-w/7.);
    field=textureGrad(relief,vec3(st,11.),du,dv);
   }
   vec2 xy=field.xy*2.-1.;
   float wire=smoothstep(.057,.258,field.a);
   float coarseness=1.-smoothstep(.173,.881,length(xy));
   float z=sqrt(max(.045,1.-dot(xy,xy)));
   T*=inversesqrt(max(1.e-15,dot(T,T)));
   B*=inversesqrt(max(1.e-15,dot(B,B)));
   n=normalize(N*z+(T*xy.x+B*xy.y)*(.571+.423*discrete));
   grain=field.b*1.594*(.837+.298*(patina.b-.5)+.157*(streak.g-.5));
   grain*=1.-.281*(1.-wire);
   metal=.069+.791*wire;
   rough=clamp(.571-.239*wire+.079*coarseness*(1.-discrete)+.157*oxide,.238,.712);
   microAO*=.469+.531*wire;
 }
`;

