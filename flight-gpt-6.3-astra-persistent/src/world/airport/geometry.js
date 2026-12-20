// Local frames make a gate layout independent of the heading of its pier.
// Positive yaw moves local +Z towards +X. Distances are in metres.
import * as T from 'three'
import {sunDir,shaderEnd} from '../../util.js'
import {aerial} from '../terrain.js'

export const PI=Math.PI, TAU=2*PI, DEG=PI/180, GROUND=-.076
export const WALL=1,GLASS=2,ROOF=3,METAL=4,HANGAR=5,PANEL=6,FUSELAGE=7,LAMP=8,BLUE=9,DOOR=10
export const FRAME=0xa7aaa9,SILVER=0xc8cccb,WHITE=0xe6e5e0,ALLOY=0x818c90,CHARCOAL=0x252d35,RUBBER=0x18191c,WINDOW=0x3e5a69

export class Frame {
  constructor(x=0,y=0,z=0,yaw=0){
    this.x=x;this.y=y;this.z=z;this.yaw=yaw;this.c=Math.cos(yaw);this.s=Math.sin(yaw)
  }
  sub(x=0,y=0,z=0,yaw=0){
    return new Frame(this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x,this.yaw+yaw)
  }
  p(x,y,z){return [this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x]}
  v(x,y,z){return [this.c*x+this.s*z,y,this.c*z-this.s*x]}
}
export const origin = new Frame()
export function axis(x1,z1,x2,z2){
  return new Frame((x1+x2)/2,0,(z1+z2)/2,Math.atan2(x2-x1,z2-z1))
}
const colors=new Map()
function tint(hex){
  if(!colors.has(hex))colors.set(hex,new T.Color(hex).toArray())
  return colors.get(hex)
}
const normal=(x,y,z)=>{const d=Math.hypot(x,y,z)||1;return [x/d,y/d,z/d]}
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>normal(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
const mag=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// All opaque surfaces in a district use one indexed, interleaved-material draw.
// UVs are measured in metres so the spacing of panels survives tapering.
export class ShapeBatch {
  constructor(){
    this.p=[];this.n=[];this.c=[];this.uv=[];this.i=[]
  }
  vertex(p,n,k,m,u,v){
    this.p.push(...p);this.n.push(...n);this.c.push(...k,m);this.uv.push(u,v)
  }
  quad(a,b,c,d,col,m=0,uv){
    const j=this.p.length/3,k=tint(col)
    const n=cross(delta(b,a),delta(d,a))
    const u=uv?.[0]??0,v=uv?.[1]??0,w=uv?.[2]??mag(a,b),h=uv?.[3]??mag(a,d)
    this.vertex(a,n,k,m,u,v);this.vertex(b,n,k,m,u+w,v)
    this.vertex(c,n,k,m,u+w,v+h);this.vertex(d,n,k,m,u,v+h)
    this.i.push(j,j+1,j+2,j,j+2,j+3)
  }
  face(f,a,b,c,d,col,m,uv){this.quad(f.p(...a),f.p(...b),f.p(...c),f.p(...d),col,m,uv)}
  box(f,x,y,z,w,h,d,col,m=0,cap=m){
    const x0=x-w*.5,x1=x+w*.5,y0=y-h*.5,y1=y+h*.5,z0=z-d*.5,z1=z+d*.5
    const a=f.p(x0,y0,z0),b=f.p(x1,y0,z0),c=f.p(x1,y0,z1),q=f.p(x0,y0,z1)
    const A=f.p(x0,y1,z0),B=f.p(x1,y1,z0),C=f.p(x1,y1,z1),Q=f.p(x0,y1,z1)
    this.quad(b,a,A,B,col,m)
    this.quad(c,b,B,C,col,m)
    this.quad(q,c,C,Q,col,m)
    this.quad(a,q,Q,A,col,m)
    this.quad(Q,C,B,A,col,cap)
    if(f.y+y0>GROUND+.01)this.quad(a,b,c,q,col,cap)
  }
  deck(f,x,y,z,w,d,col,m=0){
    const a=x-w*.5,b=x+w*.5,c=z-d*.5,e=z+d*.5
    this.quad(f.p(a,y,e),f.p(b,y,e),f.p(b,y,c),f.p(a,y,c),col,m)
  }
  beam(f,a,b,w,d,col,m=0){
    const e=normal(...delta(b,a))
    const x=cross(Math.abs(e[1])>.999?[0,0,1]:[0,1,0],e),z=cross(e,x)
    const v=(p,i,j)=>f.p(p[0]+x[0]*i+z[0]*j,p[1]+x[1]*i+z[1]*j,p[2]+x[2]*i+z[2]*j)
    const section=p=>[v(p,-w/2,-d/2),v(p,w/2,-d/2),v(p,w/2,d/2),v(p,-w/2,d/2)]
    const l=section(a),r=section(b)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.quad(l[i],l[j],r[j],r[i],col,m)
    }
    this.quad(...l,col,m);this.quad(...r,col,m)
  }
  // A vertical ring with independent lower and upper diameters and offsets.
  ring(f,y0,y1,r0,r1,col,m=0,n=16,x0=0,x1=0,z0=0,z1=0,ratio=1,cap=false){
    const make=(a,h,r,x,z)=>f.p(x+r*Math.sin(a),h,z+ratio*r*Math.cos(a))
    for(let j=0;j<n;j++){
      const a=j*TAU/n,b=(j+1)*TAU/n
      const p=make(a,y0,r0,x0,z0),q=make(b,y0,r0,x0,z0),r=make(b,y1,r1,x1,z1),s=make(a,y1,r1,x1,z1)
      this.quad(p,q,r,s,col,m,[r0*a,0,r0*(b-a),y1-y0])
      if(cap)this.quad(s,r,f.p(x1,y1,z1),f.p(x1,y1,z1),col)
    }
  }
  cylinder(f,x,y,z,r,h,col,m=0,n=10,s=r){
    this.ring(f,y-h/2,y+h/2,r,s,col,m,n,x,x,z,z,1,true)
  }
  // Horizontal smooth-skin loft. Sections are [station, radius, centre height].
  pod(f,profile,col,m=0,n=10){
    const base=this.p.length/3,k=tint(col)
    for(let i=0;i<profile.length;i++){
      const [z,r,dy=0]=profile[i],l=profile[Math.max(0,i-1)],h=profile[Math.min(i+1,profile.length-1)]
      for(let j=0;j<=n;j++){
        const a=TAU*j/n,s=Math.sin(a),c=Math.cos(a)
        const slope=(l[1]-h[1]+((l[2]||0)-(h[2]||0))*c)/(h[0]-l[0]||.001)
        this.vertex(f.p(r*s,dy+r*c,z),f.v(...normal(s,c,slope)),k,m,z,r*c+dy)
        if(i>0&&j>0){
          const p=base+i*(n+1)+j
          this.i.push(p-n-2,p-1,p,p-n-2,p,p-n-1)
        }
      }
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    for(const [key,array,size] of [['position',this.p,3],['normal',this.n,3],['coating',this.c,4],['uv',this.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(array,size))
    g.setIndex(this.i)
    g.computeBoundingSphere()
    return g
  }
  build(parent,material,name){
    if(!this.i.length)return
    const item=new T.Mesh(this.geometry(),material)
    item.name=name;parent.add(item)
    return item
  }
}

const vertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 coating;
uniform float time;
varying vec3 vWorld, vN;
varying vec4 vPaint;
varying vec2 vUV;
void main(){
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_INSTANCING
    if(coating.a>11.5&&coating.a<13.5){
      float phase=dot(instanceMatrix[3].xz,vec2(.47,.19));
      if(coating.a>12.5){
        float side=sign(p.x);
        float theta=side*(.15+.69*sin(time*2.96+phase));
        mat2 turn=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
        vec2 shoulder=vec2(side*.201,1.391);
        p.xy=turn*(p.xy-shoulder)+shoulder;
        n.xy=turn*n.xy;
      }
      p.x+=.046*sin(time*1.43+phase)*smoothstep(.34,1.47,p.y);
    }
    p=instanceMatrix*p;
    n=mat3(instanceMatrix)*n;
  #endif
  vWorld=(modelMatrix*p).xyz; vN=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  vPaint=coating;
  if(coating.a>13.5){
    vPaint.rgb*=.18+1.79*smoothstep(.3,.91,sin(time*8.29+vWorld.z*.21));
    vPaint.a=8.;
  }
  #ifdef USE_INSTANCING_COLOR
    if(coating.a>10.5)vPaint.rgb*=instanceColor;
    if(coating.a==7.)vPaint.rgb=instanceColor;
  #endif
  vUV=uv;
  #include <logdepthbuf_vertex>
}`
const fragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 lightDir;
varying vec3 vWorld, vN;
varying vec4 vPaint;
varying vec2 vUV;
${aerial}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.11369,.13787,.1019));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float seam(float a,float w){
  float d=abs(fract(a+.5)-.5);
  float h=max(.0001,.52*fwidth(a));
  return (1.-smoothstep(w-h,w+h,d))*(1.-smoothstep(.18,.63,h));
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vN);
  vec3 d=cameraPosition-vWorld;
  float dist=length(d);
  vec3 eye=d/dist;
  if(dot(n,eye)<0.)n=-n;
  vec3 paint=vPaint.rgb,emission=vec3(0.);
  float spec=.022;
  float ndl=max(0.,dot(n,lightDir));
  float nv=max(.0,dot(n,eye));
  vec3 r=reflect(-eye,n);
  vec2 uv=vUV;
  float farBlend=smoothstep(1800.,5500.,dist);
  int kind=int(vPaint.w+.5);
  if(kind==2||kind==9){
    // Curtain wall with warm, independently occupied bays behind cool glazing.
    vec2 cell=uv/vec2(1.93,3.29);
    float seed=hash(floor(cell)+floor(vWorld.y*.298));
    float frame=max(seam(cell.x,.027),seam(cell.y,.027));
    float reflection=smoothstep(-.17,.37,r.y+.09*sin(dot(vWorld.xz,vec2(.063,.084))));
    vec3 sky=mix(vec3(.054,.068,.088),vec3(.17,.249,.342),reflection);
    float inside=smoothstep(.684,.99,seed);
    float ceiling=seam(cell.y-.84,.049);
    emission=(mix(.007,.037,inside)+sky*(.21+.48*pow(1.-nv,3.)))*vec3(.61,.85,1.09);
    emission+=(.03+inside)*vec3(.51,.271,.103)*(.17+.72*ceiling);
    emission=mix(emission,vec3(.103,.115,.14),farBlend*.67);
    emission*=1.-.8*frame;
    paint*=.37+frame*.9;
    spec=.33;
    if(kind==9)emission=vec3(.02,.47,.73)*(.48+.5*fract(uv.y*.014))*(1.-.57*frame);
  }else if(kind==7){
    vec3 fleet=paint;
    float accent=fract(dot(fleet,vec3(13.62,31.78,26.98)));
    float slope=uv.y+.808-smoothstep(20.7,33.,uv.x)*(.822+accent);
    float belly=1.-smoothstep(-.156,.015,slope);
    float ribbon=1.-smoothstep(.073,.121,abs(slope-.211));
    paint=mix(vec3(.887,.882,.839),fleet,ribbon*.73+belly*mix(.17,.874,smoothstep(.447,.672,accent)));
    float dx=min(abs(uv.x-4.58),abs(uv.x-27.34));
    float cut=max(dx-.537,abs(uv.y-.468)-1.031);
    float trim=1.-smoothstep(.019,.073+min(fwidth(uv.x)*.34,.09),abs(cut));
    float pane=length(vec2((fract(uv.x/.774)-.5)/.231,(uv.y-.55)/.284));
    float row=1.-smoothstep(.806,1.086,pane);
    float glass=smoothstep(.28,.377,uv.y)*(1.-smoothstep(.725,.826,uv.y));
    glass*=smoothstep(5.09,5.349,uv.x)*(1.-smoothstep(26.58,26.91,uv.x));
    float stripe=mix(row,.472,smoothstep(264.,834.,dist));
    paint*=1.-glass*stripe*.941-.53*trim;
    spec=.14;
  }else if(kind==8){
    emission=paint*1.8;
  }else if(kind>0){
    if(kind==1||kind==4){
      float line=max(seam(uv.x/3.74,.012),seam(uv.y/1.52,.019));
      paint*=1.-.24*line;
      if(kind==4)spec=.14;
    }else if(kind==3||kind==6){
      vec2 q=kind==3?uv*vec2(.83,.19):uv*vec2(.57,.825);
      float line=max(seam(q.x,.022),seam(q.y,.012));
      paint*=.943+.051*hash(floor(q))-.21*line;
      if(kind==6){paint+=vec3(.122,.147,.147)*line;spec=.132;}
    }else if(kind==5||kind==10){
      float rib=max(seam(uv.x/4.,.027),seam(uv.x/1.15,.042)*.55);
      paint*=.918-.38*rib-.184*seam(uv.y/3.,.016);
      if(kind==10&&uv.y>3.2&&uv.y<5.4)paint=mix(paint,vec3(.052,.065,.08),.89);
    }
  }
  float occl=.52+.48*smoothstep(.16,4.22,vWorld.y);
  if(vWorld.y<.025&&n.y>.97)occl=1.;
  vec3 light=vec3(.25,.269,.335)*(.81+.29*n.y)+vec3(1.29,.76,.451)*ndl;
  vec3 glint=vec3(1.,.61,.334)*spec*(3.92*pow(max(.0,dot(r,lightDir)),77.)+.112);
  vec3 c=paint*occl*light+emission+glint;
  gl_FragColor=vec4(aerial(c,vWorld),1.);
  ${shaderEnd}
}`
export function surfaceMaterial(){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{lightDir:{value:sunDir},time:{value:0}},vertexShader:vertex,fragmentShader:fragment})
}
