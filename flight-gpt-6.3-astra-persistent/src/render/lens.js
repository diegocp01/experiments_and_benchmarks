import {temporal,correspondence,samples} from './temporal.js';
import {redistribute} from './scatter.js';
import {viewDepth} from '../render/depth.js';
import * as T from 'three';
import {sat,smooth,mix,sunDir} from '../util.js';

const vertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
function shader(fragmentShader,uniforms){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:'varying vec2 vUv;\n'+fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false})
}
function buffer(depth=false,samples=0,reverse=false){
  return new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:depth,samples,
     depthTexture:depth?new T.DepthTexture(2,2,reverse?T.FloatType:T.UnsignedIntType):null});
}
const pyramid=`
uniform sampler2D source;
uniform vec2 pixel;
uniform float brightPass;
vec3 value(vec2 p){
  vec3 rgb=texture2D(source,p).rgb;
  // Keep each bloom footprint finite even where a tangent or a BRDF
  // degenerates on a single fragment at an edge-on silhouette.
  if(any(isnan(rgb))||any(isinf(rgb)))return vec3(0.);
  if(brightPass>.5){
    float v=max(max(rgb.g,rgb.r),rgb.b);
    rgb*=smoothstep(.69,2.3,v);
    rgb=rgb/(1.+.021*max(0.,v-3.));
  }
  return rgb;
}
void main(){
  vec2 a=vec2(1.,1.)*pixel,b=vec2(-1.,1.)*pixel;
  vec3 bloom=(value(vUv-a)+value(vUv+a)+value(vUv-b)+value(vUv+b))*.171;
  bloom+=value(vUv)*.316;
  gl_FragColor=vec4(bloom,1.);
}`;
const common=`
uniform sampler2D depth;
uniform vec2 invSize;
uniform vec2 frustum;
uniform float logFar;
${viewDepth}
float dist(vec2 p){return metres(texture2D(depth,p).x);}
vec3 point(vec2 p){p=(floor(p/invSize)+.5)*invSize;return vec3((p*2.-1.)*frustum,-1.)*dist(p);}
float noise(vec2 p){
  return fract(52.982915*fract(dot(p,vec2(.06711056,.00583715))));
}
`;
const occlusion=common+`
void main(){
  vec3 P=point(vUv);
  float z=-P.z;
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  if(z>77. || z<.04){gl_FragColor=vec4(1.,z,0.,1.);return;}
  float radius=clamp(z*.113,.038,1.28);
  float projected=.5*radius/(frustum.y*z);
  float ao=0.;
  float rot=noise(gl_FragCoord.xy)*6.283;
  vec2 D=vec2(cos(rot),sin(rot));
  for(int i=0;i<12;i++){
    D=mat2(-.73737,-.67549,.67549,-.73737)*D;
    float a=(float(i)+.67)/12.;
    vec2 duv=D*(.029+.971*a*a)*projected*vec2(invSize.x/invSize.y,1.);
    vec3 dir=point(vUv+duv)-P;
    float r=length(dir);
    float facing=max(0.,dot(N,dir)/max(.0001,r)-.11);
    ao+=smoothstep(.0007,.005,r)*facing*(1.-smoothstep(radius*.14,radius,r));
  }
  float atten=clamp(1.-ao*.171,.42,1.);
  gl_FragColor=vec4(atten,min(60000.,z),0.,1.);
}
`;
const composite=common+`
uniform sampler2D hdr;
uniform sampler2D contact;
uniform sampler2D haloA;
uniform sampler2D haloB;
uniform sampler2D haloC;
uniform sampler2D haloD;
uniform sampler2D haloE;
uniform vec3 sunScreen;
uniform float ev;
uniform float seat;
uniform float deck;
uniform float seed;
uniform float incident;
uniform float blur;
uniform float detail;
uniform float lensLevel;
uniform float strength;
uniform float shutter;
${correspondence}
${redistribute}
float ambient(vec2 uv,float z){
  float sum=0.;float weight=.00001;
  for(int i=0;i<5;i++){
    vec2 v=vec2(float(i%2),float((i+1)%2))*float(i==4?0:i<2?1:-1);
    vec2 s=texture2D(contact,uv+v*invSize*2.).rg;
    float w=max(.003,1.-abs(z-s.g)/max(.0001,z*.067));
    weight+=w;sum+=w*s.r;
  }
  return clamp(sum/weight,.48,1.);
}
// The fuselage and everything inside are a moving frame of reference.
// Reproject through *both* poses. A world-only velocity would smear the
// window frame past the observer at 170 kt even with the head perfectly still.
vec3 integrateExposure(vec2 uv,float z,vec3 src){
  vec4 last=previousClip(uv,z);
  if(last.w<=.014)return src;
  vec2 trail=(last.xy/last.w*.5+.5-uv)*shutter;
  float pixels=length(trail/invSize);
  if(pixels<.62)return src;
  trail*=min(1.,.036/(invSize.y*pixels));
  float wt=1.;
  float scramble=noise(gl_FragCoord.xy)-.5;
  int taps=min(6,1+int(pixels*.35));
  for(int k=0;k<6;k++){
    if(k>=taps)break;
    for(int j=-1;j<=1;j+=2){
      float q=(float(k)+.754+scramble*.644*float(j))/float(taps);
      vec2 uvS=uv+trail*(.5*q*float(j));
      float other=dist(uvS);
      float w=(1.-.22*q*q)*smoothstep(.81,.96,other/z);
      src+=texture2D(hdr,uvS).rgb*w;
      wt+=w;
    }
  }
  return src/wt;
}
vec3 lens(vec2 uv,float z,vec2 corner){
  vec3 src=texture2D(hdr,uv).rgb;
  // A narrowed field of view lets the eye resolve the near frame.
  float inspect=1.-smoothstep(.114,.452,frustum.y);
  float coc=clamp((.52-z)*3.58,0.,1.)*(1.+seat*3.8)*blur*(1.-.914*inspect);
  if(coc>.2){
    vec2 d=vec2(1.,0.);
    float norm=1.;
    for(int i=0;i<14;i++){
      d=mat2(-.73737,-.67549,.67549,-.73737)*d;
      vec2 q=uv+d*invSize*coc*sqrt(float(i)+1.)*.389;
      src+=texture2D(hdr,q).rgb;
      norm+=1.;
    }
    src/=norm;
  }else{
    vec2 shift=corner*dot(corner,corner)*invSize*.194;
    src.r=texture2D(hdr,uv-shift).r;
    src.b=texture2D(hdr,uv+shift).b;
  }
  if(shutter>.0001)src=integrateExposure(uv,z,src);
  if(strength>.001&&coc<.2){
    // Restore the middle spatial frequencies lost to repeated reconstruction.
    // Use luma and a rolloff at high contrast to avoid ringing at the sun
    // and fringing on fine instrument lettering.
    vec2 radius=invSize*1.236;
    vec3 avg=texture2D(hdr,uv+radius).rgb+texture2D(hdr,uv-radius).rgb;
    radius.x=-radius.x;
    avg+=texture2D(hdr,uv+radius).rgb+texture2D(hdr,uv-radius).rgb;
    vec3 weights=vec3(.23,.61,.16);
    float v=dot(src,weights),coarse=dot(avg,weights)*.25;
    float diff=(v-coarse)/(.014+v+coarse);
    float ok=1.-smoothstep(.32,.94,abs(diff));
    src*=1.+strength*diff*ok*1.62;
  }
  if(z<4.1&&diffusion>.0)src=diffuseSkin(src,uv,z);
  if(z<70.)src*=ambient(uv,z);
  return src;
}
vec3 curve(vec3 c){
  if(any(isnan(c))||any(isinf(c)))c=vec3(.05,.043,.04);
  c=clamp(c,vec3(0.),vec3(2048.));
  vec3 film=(c*(2.07*c+.097))/(c*(2.095*c+.876)+.154);
  float l=dot(film,vec3(.22,.7,.08));
  film=mix(vec3(l),film,1.075);
  film+=vec3(.00167,.0025,.0041)*(1.-l);
  return clamp(film,0.,1.);
}
void main(){
  vec2 v=vUv*2.-1.;
  vec2 q=vUv;
  float z=dist(q);
  vec3 src=lens(q,z,v);
  vec3 bloom=texture2D(haloA,q).rgb*.011
            +texture2D(haloB,q).rgb*.015
            +texture2D(haloC,q).rgb*.022
            +texture2D(haloD,q).rgb*.033
            +texture2D(haloE,q).rgb*.042;
  float f=dot(v,v);
  float vignette=1.-.108*f;
  vec2 axis=(q-sunScreen.xy)*vec2(invSize.y/invSize.x,1.);
  float ds=length(axis);
  vec3 sunlight=texture2D(haloB,sunScreen.xy).rgb;
  float solarExposure=smoothstep(2.,10.,sunlight.r)*sunScreen.z;
  float sheen=solarExposure*(exp(-ds*8.4)+.011/(ds+.052));
  vec3 flare=vec3(1.,.316,.051)*sheen*.307;
  float row=abs(q.y-sunScreen.y);
  flare+=vec3(1.,.57,.22)*exp(-row*62.-ds*5.)*.104*solarExposure;
  float transmission=mix(1.,.21,smoothstep(.04,.28,.44-z));
  float glare=seat*(.0012+.034*sheen)+deck*.004;
  src+=bloom*vec3(1.,.858,.742)*lensLevel;
  src+=transmission*(flare*mix(.72,1.4,seat)*lensLevel+vec3(1.,.47,.211)*glare*.42);
  // A camera metering the dark panel also sees the much brighter sky
  // and the runway through the windshield.
  src*=1.+deck*smoothstep(2.7,74.,z)*vec3(.474,.38,.265);
  src*=ev*vignette*vec3(1.022,1.,.987);
  vec3 outColor=curve(src);
  vec3 coord=fract(vec3(gl_FragCoord.xy,seed)*vec3(.1031,.1030,.0973));
  coord+=dot(coord,coord.yzx+33.33);
  float grain=fract((coord.x+coord.y)*coord.z)-.5;
  outColor+=grain*(.002+.009*sqrt(max(.0,outColor.g)))*detail;
  gl_FragColor=vec4(outColor,1.);
  #include <colorspace_fragment>
}`;
export function optics(renderer){
  const params=new URLSearchParams(location.search);
  const full=buffer(true,params.has('samples')?Number(params.get('samples')):2,renderer.capabilities.reversedDepthBuffer);
  const levels=Array.from({length:5},()=>buffer());
  const ao=buffer();
  const enabled=!params.has('raw');
  const stabilize=enabled&&!params.has('notaa');
  const buffers=stabilize?[buffer(),buffer()]:[];
  let read=0,phase=0,historyAge=0,stillPass=0;
  const shift=new T.Vector2(),projection=new T.Matrix4();
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={invSize:{value:new T.Vector2()},frustum:{value:new T.Vector2()},logFar:{value:0},depth:{value:full.depthTexture},
    previousWorld:{value:new T.Matrix4()},previousHull:{value:new T.Matrix4()},cameraToHull:{value:new T.Matrix4()},
    shutter:{value:0},exterior:{value:0},altitude:{value:0},cameraY:{value:new T.Vector3()},
    source:{value:full.texture},pixel:{value:new T.Vector2()},brightPass:{value:1},
    strength:{value:0},history:{value:null},accumulation:{value:0},sampling:{value:0},crispness:{value:0},
    hdr:{value:full.texture},physical:{value:full.texture},diffusion:{value:1},contact:{value:ao.texture},ev:{value:1},seat:{value:1},deck:{value:0},
    sunScreen:{value:new T.Vector3()},seed:{value:0},blur:{value:1},detail:{value:1},lensLevel:{value:1}};
  levels.forEach((t,i)=>u['halo'+'ABCDE'[i]]={value:t.texture});
  const down=shader(pyramid,u),shadow=shader(occlusion,u),finish=shader(composite,u);
  const resolve=stabilize?shader(common+temporal,u):null;
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),down);
  quad.frustumCulled=false;scene.add(quad);
  const draw=(m,target)=>{quad.material=m;renderer.setRenderTarget(target);renderer.render(scene,camera)};
  let currentEV=.887;
  let lastView='';
  const lastCamera=new T.Matrix4(),lastPlane=new T.Matrix4();
  const shutterTime=params.has('shutter')?Number(params.get('shutter')):1/104;
  const temp=new T.Vector2(),sun=new T.Vector3(),dir=new T.Vector3(),q=new T.Quaternion();
  let calls=0,triangles=0;
  return {u,full,levels,ao,stabilize,
    begin(cam,view,dt,samplePass=0){
      cam.userData.samples=full.samples||1;
      if(!stabilize)return;
      const {x:w,y:h}=renderer.getDrawingBufferSize(temp);
      stillPass=samplePass;
      if((!stillPass&&(dt<=0||dt>.082))||lastView!==view||buffers[0].width!==w||buffers[0].height!==h||stillPass===1){
        historyAge=phase=0;
        for(const target of buffers)target.setSize(w,h);
      }
      cam.userData.lensPhase=((phase*5)%8)*.125;
      projection.copy(cam.projectionMatrix);
      const x=cam.projectionMatrix.elements;
      if(dt>0&&dt<=.082||stillPass){
        shift.fromArray(samples[phase++%samples.length]).multiplyScalar(stillPass?1:.893);
        x[8]+=2*shift.x/w;x[9]+=2*shift.y/h;
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      }
    },
    get calls(){return calls},get triangles(){return triangles},
    render(world,cam,s,view,plane,dt,fx){
      if(!enabled){
        renderer.render(world,cam);
        calls=renderer.info.render.calls;triangles=renderer.info.render.triangles;return;
      }
      const {x:w,y:h}=renderer.getDrawingBufferSize(temp);
      full.setSize(w,h);ao.setSize(Math.ceil(w*.5),Math.ceil(h*.5));
      u.invSize.value.set(1/w,1/h);u.logFar.value=Math.log2(cam.far+1);
      u.frustum.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5]);
      const passenger=view==='passenger',deck=view==='cockpit';
      cam.getWorldDirection(dir);
      sun.copy(sunDir).multiplyScalar(10000).add(cam.position).project(cam);
      const inFront=sunDir.dot(dir)>0?1:0;
      const edge=Math.max(Math.abs(sun.x),Math.abs(sun.y));
      u.sunScreen.value.set(sun.x*.5+.5,sun.y*.5+.5,inFront*(1-smooth(.93,1.,edge)));
      dir.applyQuaternion(q.copy(plane.quaternion).invert());
      u.seat.value=passenger?smooth(-.28,-.75,dir.x):0;
      u.deck.value=deck?1:0;
      u.diffusion.value=passenger||deck?(params.has('diffusion')?+params.get('diffusion'):1):0;
      u.seed.value=Math.floor(s.t*48)%1024;
      const targetEV=passenger?mix(1.22,.831,u.seat.value):deck?1.073+.27*smooth(-.3,-.9,dir.y)+.455*smooth(-.13,.87,dir.z):.93;
      if(!dt||lastView!==view)currentEV=targetEV;
      else currentEV=mix(currentEV,targetEV,1-Math.exp(-dt*3.5));
      u.shutter.value=view===lastView&&dt>0&&dt<=.064?Math.min(.9,shutterTime/dt):0;
      u.exterior.value=passenger||deck?0:1;u.altitude.value=cam.position.y;
      const pose=cam.matrixWorld.elements;u.cameraY.value.set(pose[1],pose[5],pose[9]);
      u.cameraToHull.value.copy(plane.matrixWorld).invert().multiply(cam.matrixWorld);
      u.previousWorld.value.multiplyMatrices(lastCamera,cam.matrixWorld);
      u.previousHull.value.multiplyMatrices(lastCamera,lastPlane).multiply(u.cameraToHull.value);
      lastCamera.multiplyMatrices(stabilize?projection:cam.projectionMatrix,cam.matrixWorldInverse);
      lastPlane.copy(plane.matrixWorld);
      u.ev.value=currentEV*(+params.get('ev')||1);lastView=view;
      renderer.setRenderTarget(full);renderer.render(world,cam);
      calls=renderer.info.render.calls;triangles=renderer.info.render.triangles;
      let color=fx.volume(renderer,full,cam,s,view);
      u.hdr.value=color.texture;
      if(stabilize){
        cam.projectionMatrix.copy(projection);
        cam.projectionMatrixInverse.copy(projection).invert();
        u.history.value=buffers[read].texture;
        u.sampling.value=stillPass?1:0;
        u.accumulation.value=Math.min(historyAge/(1+historyAge),stillPass?1:Math.pow(.864,Math.max(.5,dt*60)));
        // A static inspection is an equal-weight sequence of subpixel
        // samples, not moving video. It needs no predictive sharpening.
        u.crispness.value=stillPass||!dt?0:.098;
        const level=params.has('sharp')?+params.get('sharp'):.397;
        u.strength.value=stillPass?.273:dt?level:0;
        historyAge++;read=1-read;
        draw(resolve,buffers[read]);
        color=buffers[read];u.hdr.value=color.texture;
      }
      draw(shadow,ao);
      for(let i=0;i<levels.length;i++){
        let source=i?levels[i-1]:color;
        u.pixel.value.set(1/source.width,1/source.height).multiplyScalar(i===0?.73:1.192);
        u.source.value=source.texture;u.brightPass.value=i===0?1:0;
        levels[i].setSize(Math.ceil(source.width*.5),Math.ceil(source.height*.5));
        draw(down,levels[i]);
      }
      draw(finish,null);
    }};
}
