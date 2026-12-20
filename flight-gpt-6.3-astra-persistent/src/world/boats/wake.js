import * as T from 'three';
import {waterHeight} from '../../render/waterHeight.js';
import {shaderEnd} from '../../util.js';
import {projectedShade} from './shadow.js';

const common=`
uniform float time;
uniform vec3 lightDir;
${waterHeight}
varying vec4 size,flow,motion;
varying vec2 p,localSun,localEye;
varying vec3 worldPoint;
varying float layer,sprayOffset;
`;
export const wakeVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
${common}
attribute vec4 vessel;
attribute vec4 trail;
attribute vec4 attitude;
void main(){
  mat4 boat=modelMatrix*instanceMatrix;
  size=vessel;flow=trail;motion=attitude;
  float beam=vessel.y,L=vessel.x;
  mat2 local=transpose(mat2(boat[0].xz,boat[2].xz));
  localSun=local*lightDir.xz/lightDir.y;
  layer=position.y;
  sprayOffset=0.;
  float rise=0.;
  if(layer>1.5){
    // Two thin arcing ribbons follow the stem. Their crests rise well above
    // the mean water level on a fast launch and barely clear it under sail.
    float wing=layer<2.5?-1.:1.;
    float u=.5+.5*position.x*wing;
    float t=position.z;
    float twin=1.-step(.48,abs(size.w-1.));
    float motor=smoothstep(.9,10.,vessel.z);
    float shoulder=.046+.289*twin;
    float span=mix(shoulder,.431+.044*twin,smoothstep(-.04,.52,t));
    float nose=smoothstep(0.,.29,t)*(1.-smoothstep(.33,.99,t));
    float s=sin(5.09*time-12.78*t+wing*4.45);
    float curl=(.58+.42*sin(3.41*u))*(.96+.11*s);
    float broad=.04+.17*motor;
    p=vec2(wing*beam*(span+u*broad+nose*.04*s),L*(-.49+.47*t));
    p.x-=motion.x*.29;
    rise=(.132+.077*vessel.z)*nose*curl*(1.-u*u);
    sprayOffset=u;
  }else if(layer>.5){
    vec2 axis=normalize(-localSun);
    vec2 lateral=vec2(axis.y,-axis.x);
    float width=dot(abs(lateral),vec2(beam*.65,L*.526))+4.;
    float height=trail.w*length(localSun);
    p=axis*mix(-L*.61,height+.56*L,position.z)+lateral*position.x*width;
  }else{
    float z=position.z<0.?position.z*L:position.z*trail.x;
    float side=max(beam*.77,1.01*L*(1.-smoothstep(.72*L,1.41*L,abs(z))));
    p=vec2(position.x*max(side,.71*beam+max(0.,z)*trail.y*1.19),z);
  }
  worldPoint=(boat*vec4(p.x,0.,p.y,1.)).xyz;
  float range=distance(cameraPosition,worldPoint);
  float bias=(.044+.076*smoothstep(53.,106.,range))*(1.-smoothstep(134.,227.,range));
  worldPoint.y+=surfaceRise(worldPoint,time)+bias+rise;
  localEye=local*(cameraPosition.xz-worldPoint.xz)/max(.5,cameraPosition.y-worldPoint.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
  #include <logdepthbuf_vertex>
}`;

export const wakeFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
${common}
uniform sampler2D foam;
${projectedShade}
float gauss(float x){return exp(-x*x);}
float reflected(vec2 pos,vec2 slope,float h,vec2 radius){
  float depth=clamp(dot(pos,slope)/max(.001,dot(slope,slope)),0.,h);
  vec2 offset=(pos-slope*depth)/radius;
  return (1.-smoothstep(.71,1.15,length(offset)))*(1.-depth/h*.59);
}
void main(){
  #include <logdepthbuf_fragment>
  float L=size.x,B=size.y,speed=size.z;
  float twin=1.-step(.48,abs(size.w-1.));
  float sail=1.-step(.48,abs(size.w-2.));
  float slope=flow.y,reach=flow.x;
  float bow=p.y+.494*L,aft=p.y-.486*L;
  float tail=max(aft,0.),fetch=max(bow,0.);
  float motor=(.23+.77*smoothstep(.94,9.8,speed))*(1.-sail);
  float pixel=clamp(.39*(fwidth(p.x)+fwidth(p.y)),.016,4.);
  vec2 uv=worldPoint.xz-vec2(.46,.69)*time;
  vec3 swell=texture2D(foam,uv*.000373).rgb-.5;
  vec3 chop=texture2D(foam,uv*.00171+swell.yz*.0024).rgb-.5;
  vec3 rip=texture2D(foam,uv*.0124+chop.xy*.003).rgb-.5;
  vec3 rip2=texture2D(foam,(uv+vec2(-.64,.41)*time)*.0692+vec2(.25)).rgb-.5;
  vec3 r=rip+.68*rip2;
  if(layer>1.5){
    float place=bow/(.47*L);
    vec2 sp=vec2(sprayOffset-.063*time,p.y*.147-2.19*time);
    vec3 fine=texture2D(foam,sp*.049+chop.xy*.006).rgb-.5;
    float span=smoothstep(.023,.29,place)*(1.-smoothstep(.35,.955,place));
    float edge=sprayOffset+.35*r.x+.24*fine.z;
    float fan=smoothstep(-.15,.23,edge)*(1.-smoothstep(.45,.93,edge));
    float froth=clamp(.69+1.19*r.y+1.08*fine.x+.86*chop.z,.0,1.);
    float alpha=span*fan*froth*(.34+motor*.56)*smoothstep(.34,2.21,speed);
    if(alpha<.013)discard;
    vec3 plume=mix(vec3(.256,.421,.428),vec3(1.18,1.094,.921),froth);
    gl_FragColor=vec4(plume,alpha*flow.z);
    ${shaderEnd}
    return;
  }
  if(layer>.5){
    float shadow=projectedOpacity(p,.92*r.xy+chop.zx+.46*swell.xy,pixel);
    if(shadow<.003)discard;
    gl_FragColor=vec4(vec3(.014,.03,.035),shadow*flow.z);
    ${shaderEnd}
    return;
  }
  float distanceFade=1.-smoothstep(reach*.52,reach,p.y);
  float noisy=clamp(.59+r.x*1.16+r.y*.73+.62*chop.x+.51*swell.y,0.,1.);
  vec2 turbulence=r.xy+.63*chop.zy+.38*swell.xy;
  float x=abs(p.x+(turbulence.x*.068+.054*swell.z)*(B+tail*.33));
  // Propeller turbulence separates at the twin transoms, then rolls inward.
  // Irregular shear bands keep the two tracks discernible in the far field.
  float span=(.126+.051*motor-.085*twin)*B+tail*(.049-.019*twin);
  float shafts=(.156+.191*twin)*B*(1.-.32*smoothstep(0.,L*2.,tail));
  shafts+=tail*(.004+.019*twin)+.097*B*chop.x;
  float u=x-shafts;
  float start=smoothstep(-1.42,1.34,aft);
  float decay=exp(-tail*2.83/reach);
  float wash=start*gauss(u/(span+pixel*.35))*decay;
  float bubble=start*gauss((abs(u)-span*.83)/(span*.39+pixel*.44))*decay;
  float braid=sin(tail*.647+u*.94+swell.x*3.7+r.x*1.49-time*.74);
  wash*=.91+braid*.16;
  // Bow and stern crests, inner diverging ridges and transverse ripples.
  float startBow=smoothstep(-.22,.114*L,bow+.24);
  float halfBeam=B*mix(.058+.273*twin,.487+.012*twin,smoothstep(0.,.241*L,fetch));
  float jitter=(.62*swell.y+.25*chop.x+.37*r.x)*smoothstep(0.,L,fetch);
  float edge=halfBeam+slope*max(0.,fetch-.301*L)+jitter*(1.11+.014*tail);
  float across=x-edge;
  float crestWidth=B*(.054+.012*motor)+.012*tail;
  float crest=gauss(across/(crestWidth+pixel*.36));
  float stern=gauss((x-.392*B-.91*slope*tail)/(crestWidth*.84+pixel*.32));
  float sternWake=stern*start*exp(-tail*3.21/reach);
  float side=startBow*exp(-fetch*2.49/reach);
  float spacing=.86+.026*tail+.062*speed;
  float phase=across/spacing*4.91+r.y*1.36+swell.z*3.34+time*.31-.062*fetch;
  float ridge=pow(max(0.,cos(phase)),3.);
  ridge*=1.-smoothstep(.67,1.69,pixel/spacing);
  ridge*=gauss((across+spacing*1.74)/(spacing*1.72))*smoothstep(0.,L*.82,fetch);
  float flare=startBow*gauss((fetch-.18*L)/(.146*L))*gauss(across/(crestWidth*2.05+pixel*.23+.246));
  float run=tail+.12*x*x/max(4.,tail*.11)+.54*chop.y;
  float transverse=pow(max(0.,sin(run*9.81/max(3.,.64*speed*speed)+.7*chop.x+.45*r.x+.37*chop.y)),3.);
  transverse*=start*gauss(x/(.44*B+.104*tail))*exp(-tail*3.04/reach)*(.81+.53*chop.z);
  float aeration=(wash*.879+bubble*.31)*(.18+.82*motor);
  float foamLevel=clamp(.89+.49*swell.x+.42*chop.y,.31,1.23);
  float wave=side*(crest*(.631+.09*twin)+ridge*.479)+sternWake*.34+flare*(.418+.19*twin);
  wave*=foamLevel;
  float raw=distanceFade*(aeration+wave*(.35+.65*motor)+transverse*.11);
  float white=clamp(raw*(.19+noisy*1.27)+flare*.064,0.,.962)*smoothstep(0.,.97,speed);
  vec2 footprint=vec2(B*.471,L*.502);
  vec2 broken=p+(r.xy+.62*chop.xy)*B*.31;
  float near=1.-smoothstep(.53,.98,length(p/L));
  float mirror=reflected(broken,localEye,.204*L,footprint)*near;
  float contact=1.-smoothstep(.73,1.192,length(p/footprint));
  float shine=0.;
  if(sail>.5){
    float h=clamp(dot(broken,localEye)/max(.01,dot(localEye,localEye)),0.,flow.w);
    vec2 bias=broken-localEye*h;
    shine=(1.-smoothstep(.43,1.04,length(bias/vec2(.13*L,.41*L))))*near;
  }
  float coverage=clamp(mirror*.49+contact*.58+shine*.19,0.,.86);
  float alpha=coverage+white*(1.-coverage);
  if(alpha<.005)discard;
  vec3 V=normalize(cameraPosition-worldPoint);
  vec3 H=normalize(V+lightDir);
  vec3 N=normalize(vec3(r.x*.19,1.,r.z*.24));
  float highlight=pow(max(0.,dot(N,H)),162.)*smoothstep(.23,.78,noisy);
  vec3 bubbles=mix(vec3(.047,.218,.204),vec3(1.12,1.01,.835),.295+.591*white+.084*noisy);
  bubbles+=vec3(1.62,.81,.31)*highlight;
  vec3 glints=mix(vec3(.025,.047,.059),vec3(.411,.368,.322),smoothstep(.49,.82,noisy));
  vec3 reflection=mix(mix(vec3(.018,.041,.051),glints,mirror),vec3(.008,.018,.022),contact*.81);
  reflection+=shine*vec3(.16,.137,.096)*noisy;
  vec3 color=mix(reflection,bubbles,white/max(.001,alpha));
  float haze=1.-exp(-distance(cameraPosition,worldPoint)*.000052);
  vec3 mist=mix(vec3(.394,.385,.434),vec3(1.037,.5,.206),exp(-length(V+lightDir)*2.91));
  gl_FragColor=vec4(mix(color,mist,haze),alpha*flow.z);
  ${shaderEnd}
}`;

// Use a denser version of the same mesh only where the displaced water can
// intersect a wake. The opening window normally draws the coarse version.
export function wakes(count){
  const pos=[],idx=[];
  function grid(layer,n,m){
    const start=pos.length/3;
    for(let j=0;j<=m;j++){
      const t=j/m;
      const z=layer?t:t<.25?(t-.25)*4.24:Math.pow((t-.25)/.75,1.435);
      for(let i=0;i<=n;i++){
        const a=start+j*(n+1)+i;
        pos.push(2*i/n-1,layer,z);
        if(j&&i)idx.push(a-n-2,a-1,a-n-1,a-n-1,a-1,a);
      }
    }
  }
  const g=new T.BufferGeometry();
  grid(1,1,1);grid(0,2,12);grid(2,2,6);grid(3,2,6);
  const coarse=idx.length;
  grid(1,10,72);grid(0,24,96);grid(2,5,21);grid(3,5,21);
  g.setDrawRange(0,coarse);
  g.userData.detail=close=>g.setDrawRange(close?coarse:0,close?idx.length-coarse:coarse);
  g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  for(const name of ['vessel','trail','attitude']){
    const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
    g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
  }
  return g;
}
