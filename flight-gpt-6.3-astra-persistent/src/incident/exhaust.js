import {viewDepth} from '../render/depth.js';
import * as T from 'three';

// The wake starts under the damaged casing and is pulled under the wing.
// Near the source it is traced with the flame. Downstream it is sampled
// over a coarser grid, with full resolution depth at reconstruction.
export const field=/* glsl */`
varying vec2 coord;
uniform sampler2D depth;
uniform highp sampler3D field;
uniform mat3 basis;
uniform vec2 frustum;
uniform vec2 offset;
uniform vec3 observer;
uniform vec3 light;
uniform float t;
uniform float logFar;
${viewDepth}
uniform float speed;
uniform float strength;
uniform float frame;
uniform vec3 flow;
uniform float fade;
uniform vec4 pulse;

vec2 span(vec3 lo,vec3 hi,vec3 origin,vec3 dir){
  vec3 inv=sign(dir+vec3(1.e-8))/max(abs(dir),vec3(1.e-8));
  vec3 a=(lo-origin)*inv,b=(hi-origin)*inv;
  vec3 c=min(a,b),d=max(a,b);
  return vec2(max(c.x,max(c.y,c.z)),min(d.x,min(d.y,d.z)));
}
vec2 eddy(vec3 p){return textureLod(field,p,0.).rg-.5;}
float jitter(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
float sq(float x){return x*x;}

// Return absorption and source radiance in linear RGB. The field holds a
// periodic density and a light-direction derivative at several scales. A
// chord to the sun through the local column supplies broad self-shadow.
vec4 smoke(vec3 p,vec3 dir,float tail,float cadence){
  float d=max(.0,p.z-1.07);
  float peel=1.-exp(-d*1.94);
  float wing=smoothstep(1.34,5.69,d);
  float roll=flow.x+.784*d;
  vec2 centre=vec2(1.04,.401)+peel*vec2(.439,.105);
  centre+=wing*vec2(-.123,-.474)+flow.yz*d;
  float width=.323+.131*peel+.058*d;
  vec3 q=vec3(p.xy*.174,.047*roll);
  vec2 curl=eddy(q+vec3(.413,.096,.21));
  centre+=width*(.291+.76*wing)*curl;
  vec2 local=(p.xy-centre)/width;
  local.y*=1.061+.458*wing*(1.-smoothstep(7.,17.,d));
  float radius2=dot(local,local);
  if(radius2>2.61)return vec4(0.);
  // Sheared parcels from the oil line and the rear of the engine. The
  // coarse and fine phases share their direction of travel, never a grid.
  vec2 coarse=eddy(q*1.51+vec3(.27,-.11,.097));
  vec3 scale=vec3(local,roll*.271);
  vec2 middle=eddy(scale*.371+vec3(.084*curl,coarse.x*.23));
  vec2 fine=eddy(scale*.885+vec3(middle*.101,.097*t));
  vec2 mass=coarse*.57+middle*.37+fine*.22;
  float dense=max(.0,.951-1.037*radius2+mass.x*3.54+curl.y*.71);
  float skirt=max(.0,.763-.594*sqrt(radius2)+middle.x*.876+fine.y*.517);
  float soot=(dense*1.396+skirt*.217)*smoothstep(.83,1.37,p.z);
  soot*=1.-smoothstep(2.07,2.6,radius2);
  soot*=1.-smoothstep(.61*tail,tail,p.z);
  // Keep the high-speed core under the lifting surface while billows
  // expand below it. A distant plume thins as the exhaust entrains air.
  float shield=smoothstep(1.17,2.31,d)*(1.-smoothstep(7.8,10.36,d));
  soot*=1.-shield*smoothstep(.392,.801,p.y);
  soot*=cadence/(1.+.111*d)*strength;
  if(soot<.001)return vec4(0.);
  vec2 sunDir=normalize(light.xy+vec2(.00001));
  float along=dot(local,sunDir);
  float chord=sqrt(max(0.,along*along+1.28-radius2))-along;
  float depthSun=max(0.,chord)*width*(soot+.249);
  float facing=clamp(.42+.311*dot(dir,light)+.34*mass.y+.201*local.y,.0,1.);
  float scatter=exp(-1.37*depthSun)*facing*(1.-.64*shield);
  // When glancing into the sun, the feather edge receives a cool sky
  // fill and a narrow orange rim. The bulk remains absorbing soot.
  float floorLight=.017+.056*clamp(local.y+.38+1.121*mass.y,.0,1.);
  float lightness=clamp(floorLight+scatter,.0,1.);
  return vec4(vec3(lightness),soot);
}
`;

const volume=field+/* glsl */`
void main(){
  vec3 v=vec3((coord*2.-1.+offset)*frustum,-1.);
  vec3 dir=normalize(basis*v);
  float z=metres(texture2D(depth,coord).x);
  float advance=clamp(speed/83.,0.,1.);
  float end=min(82.,1.6+t*72.)*mix(.24,1.,advance);
  vec2 segment=span(vec3(-7.,-7.3,mix(.83,3.41,fade)),vec3(9.4,7.4,end),observer,dir);
  float a=max(.0,segment.x),b=min(z*length(v),segment.y);
  float trans=1.,lit=0.;
  if(a<b){
    float random=jitter(gl_FragCoord.xy+vec2(frame,17.));
    float stepLength=(b-a)/36.;
    vec3 stepVec=dir*stepLength;
    vec3 p=observer+dir*a+random*stepVec;
    for(int i=0;i<36;i++){
      vec4 k=smoke(p,dir,end,1.);
      float density=k.a*(1.-fade*(1.-smoothstep(3.41,5.81,p.z)));
      float absorb=1.-exp(-density*stepLength);
      lit+=trans*absorb*k.r;
      trans*=1.-absorb;
      if(trans<.018)break;
      p+=stepVec;
    }
  }
  gl_FragColor=vec4(lit,1.-trans,min(z,6000.),1.);
}`;

export const gather=/* glsl */`
uniform sampler2D color;
uniform sampler2D media;
vec3 background(vec2 uv,float z){
  vec3 src=texture2D(color,uv).rgb;
  vec3 k=texture2D(media,uv).rgb;
  if(k.g>.0004){
    vec2 scatter=k.rg;
    if(abs(k.b-z)>max(.2,.032*z)){
      // Reject smoke on the wrong side of a wheel, wing, or window frame.
      vec2 at=uv*vec2(textureSize(media,0))-.5;
      vec2 f=fract(at);
      vec3 sum=vec3(0.);
      ivec2 hi=textureSize(media,0)-1;
      for(int i=0;i<4;i++){
        ivec2 ix=ivec2(i%2,i/2);
        vec2 w=mix(1.-f,f,vec2(ix));
        vec3 m=texelFetch(media,clamp(ivec2(floor(at))+ix,ivec2(0),hi),0).rgb;
        float dist=abs(m.b-z)/max(.4,.044*z);
        float weight=w.x*w.y/(1.+dist*dist*dist);
        sum+=vec3(m.rg,1.)*weight;
      }
      scatter=sum.rg/max(.00043,sum.b);
    }
    src=mix(src,vec3(.009,.008,.01),scatter.g)+vec3(.219,.196,.177)*scatter.r;
  }
  return src;
}
`;

const upsample=/* glsl */`
varying vec2 coord;
uniform sampler2D depth;
uniform float logFar;
${viewDepth}
${gather}
void main(){
  gl_FragColor=vec4(background(coord,metres(texture2D(depth,coord).x)),1.);
}`;

export function coldTrail(u,vertexShader){
  const haze=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const shader=fragmentShader=>new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,depthWrite:false,depthTest:false});
  const trace=shader(volume),scatter=shader(upsample);
  const rect=new T.Mesh(new T.PlaneGeometry(2,2),trace);
  rect.frustumCulled=false;scene.add(rect);
  u.media={value:haze.texture};
  return (renderer,result,hot)=>{
    // Trace distant broad structures below full resolution. Hot fragments
    // sample this result in their own pass to avoid an extra colour copy.
    const scale=Math.min(.56,Math.sqrt(359000/(result.width*result.height)));
    haze.setSize(Math.ceil(result.width*scale),Math.ceil(result.height*scale));
    rect.material=trace;renderer.setRenderTarget(haze);renderer.render(scene,camera);
    if(!hot){
      rect.material=scatter;renderer.setRenderTarget(result);renderer.render(scene,camera);
    }
    return result;
  };
}
