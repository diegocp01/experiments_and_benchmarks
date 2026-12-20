import {wakeVertex,wakeFragment} from './wake.js';
export {wakes} from './wake.js';
import * as T from 'three';
import {sunDir,shaderEnd,rng} from '../../util.js';

const hullIO=`
uniform vec3 lightDir;
uniform float time;
varying vec3 worldPoint,worldNormal,albedo,bodyPoint,sunLocal;
varying float trim,kind;
`;
const hullVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
${hullIO}
attribute float finish;
attribute vec2 behavior;
attribute vec3 color;
void main(){
  mat4 boat=modelMatrix*instanceMatrix;
  vec3 local=position,n=normal;
  trim=finish;
  kind=behavior.y;
  float phase=dot(boat[3].xz,vec2(.003,.0007));
  if(finish>4.5&&finish<5.5){
    float z=(finish-5.)*20.;
    float angle=time*2.51+phase;
    mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    local.xz=spin*(local.xz-vec2(0.,z))+vec2(0.,z);
    n.xz=spin*n.xz;
    trim=1.;
  }
  if(finish==3.){
    float tension=clamp(-position.x,0.,1.);
    float bend=4.8*time+phase+local.y*1.36+local.z*.79;
    local.x+=tension*(.044*sin(bend)+.028*cos(1.94*time+phase+local.y*.69));
    n.y-=tension*.069*cos(bend);
  }
  local.x*=behavior.x;n.x*=behavior.x;
  worldPoint=(boat*vec4(local,1.)).xyz;
  bodyPoint=local;
  worldNormal=normalize(mat3(boat)*n);
  sunLocal=normalize(transpose(mat3(boat))*lightDir);
  albedo=color;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
  #include <logdepthbuf_vertex>
}`;
const hullFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <cube_uv_reflection_fragment>
${hullIO}
uniform sampler2D foam;
uniform sampler2D horizon;
// Directional shadows for major overhangs, including a ray starting outside
// either side of the wheelhouse. Tiny rails stay out of the shadow map.
float occluder(vec3 p,vec3 halfSize){
  vec3 s=sign(sunLocal)/max(abs(sunLocal),vec3(.001));
  vec3 n=-s*p,k=abs(s)*halfSize;
  vec3 lo=n-k,hi=n+k;
  float start=max(max(lo.x,lo.y),lo.z);
  float end=min(min(hi.x,hi.y),hi.z);
  return smoothstep(.014,.29,min(end-start,end))*
    smoothstep(-.016,.012,start);
}
float shade(vec3 p,int type){
  if(type==1){
    float bridge=occluder(p-vec3(0.,9.,-4.34),vec3(4.67,.94,3.17));
    float upper=occluder(p-vec3(0.,6.91,1.74),vec3(5.21,1.03,9.23));
    float lower=occluder(p-vec3(0.,3.61,0.),vec3(5.27,1.34,14.77));
    float stack=occluder(vec3(abs(p.x)-4.27,p.y-8.83,p.z-10.63),vec3(.52,.72,.61));
    return max(max(bridge,upper),max(lower,stack));
  }
  if(type==2){
    float deck=occluder(p-vec3(0.,1.34,.02),vec3(1.,.221,2.41));
    float d=-p.x/(sunLocal.x+.0001);
    vec2 hit=p.yz+d*sunLocal.yz;
    float f=clamp((17.-hit.x)/14.42,0.,1.);
    float beam=step(0.,d)*step(2.3,hit.x)*smoothstep(.04,.21,f*5.86-abs(hit.y+1.13));
    return max(deck,.48*beam);
  }
  if(type==3)return max(occluder(p-vec3(0.,5.1,-1.),vec3(3.7,2.42,6.57)),
    occluder(p-vec3(0.,8.61,-2.04),vec3(3.45,1.09,4.9)));
  float cabin=occluder(p-vec3(0.,2.39,-.05),vec3(1.59,1.17,3.02));
  if(type==0)cabin=max(cabin,occluder(p-vec3(0.,4.22,.89),vec3(1.17,.5,1.51)));
  return cabin;
}
float line(float f,float width){
  float d=fwidth(f);
  return (1.-smoothstep(width,width+.6*d+.0001,abs(fract(f+.5)-.5)))*(1.-smoothstep(.21,.67,d));
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 V=normalize(cameraPosition-worldPoint);
  float range=distance(cameraPosition,worldPoint);
  vec3 N=normalize(worldNormal);
  if(dot(N,V)<0.)N=-N;
  int type=int(kind+.5);
  int film=int(trim+.5);
  vec3 p=bodyPoint;
  vec3 grain=texture2D(foam,(p.xz+vec2(.37,-.72)*p.y)*.078).rgb-.5;
  vec3 stain=texture2D(foam,(p.zy+p.x*.63)*.00243).rgb-.5;
  vec3 pigment=albedo*(1.+.059*grain.r+.044*stain.g);
  float waterline=smoothstep(-3.56,-2.34,worldPoint.y);
  float ambient=mix(.65,1.,waterline);
  float mask=shade(p,type);
  float direct=1.-.866*mask;
  float rough=.28;
  float f0=.047;
  if(film==1){
    rough=.166;f0=.45;
    pigment*=.37;
  }else if(film==2){
    rough=.106;f0=.187;
    N=normalize(N+vec3(stain.x*.034,stain.y*.014,0.));
    float bay=p.z*.636+p.x*.64;
    float pane=.83+.18*sin(floor(bay)*9.14);
    pigment=(pigment+vec3(.015,.042,.054))*pane*(1.+.36*stain.x);
  }else if(film==3){
    float stripe=line(p.y*1.13-p.z*.09,.008);
    float wrinkle=sin(p.y*16.1+p.z*4.74+2.88*sin(p.z*4.16+time*.52));
    N=normalize(N+vec3(.0,.027*wrinkle,.012*wrinkle));
    pigment*=1.-stripe*.24;
    rough=.64;f0=.018;
  }else if(film==6){
    float plank=p.x*9.19;
    float seam=line(plank,.041);
    float ends=line(p.z*.408+floor(plank+.5)*.379,.004);
    float wood=texture2D(foam,p.xz*vec2(.621,.013)).r;
    pigment*=.82+.36*wood+.084*sin(1.62*floor(plank+.5));
    pigment*=1.-.71*max(seam,ends);
    rough=.53;f0=.026;
  }else if(film==7){
    float seam=max(line(p.z*.72,.007),line(p.x*.72,.007));
    pigment*=1.-.25*seam;
    rough=.49;f0=.031;
  }else if(film==8){
    rough=.78;f0=.009;
  }else if(film==9){
    float stainY=1.-smoothstep(.13,.51,p.y+.056*stain.y);
    pigment*=1.-.21*stainY;
    f0=.061+.12*stainY;
    rough=.204;
  }
  float sun=max(dot(N,lightDir),0.);
  float nh=clamp(dot(N,normalize(V+lightDir)),0.,1.);
  float eye=clamp(dot(N,V),0.,1.);
  vec3 R=reflect(-V,N);
  vec3 env=mix(vec3(.036,.068,.068),vec3(.382,.478,.563),smoothstep(-.06,.28,R.y));
  #ifdef ENVMAP_TYPE_CUBE_UV
    vec3 sampled=textureCubeUV(horizon,R,rough).rgb;
    env=mix(env,min(sampled,vec3(2.16,1.56,1.04)),.79*smoothstep(-.19,.12,R.y));
  #endif
  if((film==2||film==9)&&R.y<-.024){
    // A ray below the horizon hits water. Reflected wave light moves over
    // the hull and windows as the boat rolls and the surface advects.
    vec2 hit=worldPoint.xz+max(0.,worldPoint.y+3.5)*R.xz/(-R.y);
    vec3 ripple=texture2D(foam,(hit-vec2(.44,.71)*time)*.00251).rgb-.5;
    vec3 broken=normalize(vec3(.19*ripple.x,1.,.24*ripple.z));
    vec3 bounced=reflect(R,broken);
    float flash=pow(max(0.,dot(bounced,lightDir)),89.);
    env+=vec3(.091,.137,.157)*(.5+ripple.y)+vec3(2.17,1.32,.617)*flash;
  }
  env+=vec3(1.72,.79,.29)*exp(-4.48*length(R-lightDir));
  float schlick=f0+(1.-f0)*pow(1.-eye,5.);
  float alpha=rough*rough;
  float spec=alpha*alpha/(PI*pow(1.-nh*nh*(1.-alpha*alpha),2.));
  vec3 indirect=mix(vec3(.097,.151,.151),vec3(.433,.477,.579),.5+.5*N.y);
  vec3 light=vec3(1.85,1.12,.612);
  vec3 c=pigment*(indirect*ambient*(1.-mask*.19)+light*sun*direct);
  c=mix(c,env*(.52+.37*ambient),schlick*(1.-.47*rough));
  c+=light*min(4.6,schlick*spec*.187)*direct;
  if(film==2){
    float band=smoothstep(-.35,.02,R.y)*(.54+.46*stain.x);
    float cabin=smoothstep(.51,.93,sin(p.z*2.91+p.x*1.17));
    c+=(vec3(.028,.066,.084)*band+vec3(.017,.014,.009)*cabin)*(1.-schlick);
  }
  if(film==3){
    c+=pigment*max(0.,-dot(N,lightDir))*vec3(1.34,.804,.372);
    // Reinforcement bands high on the mainsail.
    if(p.z>-.93&&p.y>10.37&&p.y<11.36){
      c*=p.y<10.66?vec3(.135,.215,.391):p.y>10.96?vec3(.842,.363,.174):vec3(.81);
    }
  }
  if(film==4)c=(type==2?(p.x<0.?vec3(1.,.052,.009):vec3(.034,1.,.288)):albedo)*4.93;
  float haze=1.-exp(-range*.000052);
  vec3 air=mix(vec3(.394,.385,.434),vec3(1.037,.5,.206),exp(-length(V+lightDir)*2.91));
  gl_FragColor=vec4(mix(c,air,haze),1.);
  ${shaderEnd}
}`;

export function materials(){
  const random=rng(37201);
  const pixels=new Uint8Array(256*256*4);
  for(let k=0;k<pixels.length;k++)pixels[k]=Math.floor(random()*256);
  const foam=new T.DataTexture(pixels,256,256);
  foam.generateMipmaps=true;
  foam.wrapS=foam.wrapT=T.RepeatWrapping;
  foam.magFilter=T.LinearFilter;foam.minFilter=T.LinearMipmapLinearFilter;
  foam.needsUpdate=true;
  const time={value:0},lightDir={value:sunDir},horizon={value:null};
  const hull=new T.ShaderMaterial({
    uniforms:{time,lightDir,foam:{value:foam},horizon},side:T.DoubleSide,
    vertexShader:hullVertex,fragmentShader:hullFragment
  });
  function bindEnvironment(env){
    if(!env?.image||env===horizon.value)return;
    const {width,height}=env.image;
    horizon.value=env;
    hull.defines={ENVMAP_TYPE_CUBE_UV:1,CUBEUV_TEXEL_WIDTH:1/width,CUBEUV_TEXEL_HEIGHT:1/height,
      CUBEUV_MAX_MIP:(Math.log2(height)-2).toFixed(1)};
    hull.needsUpdate=true;
  }
  const wake=new T.ShaderMaterial({
    uniforms:{time,lightDir,foam:{value:foam}},transparent:true,depthWrite:false,
    vertexShader:wakeVertex,fragmentShader:wakeFragment
  });
  return {time,hull,wake,bindEnvironment};
}
