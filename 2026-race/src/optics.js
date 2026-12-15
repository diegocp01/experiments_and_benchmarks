import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {pt} from './track'
import {V} from './kit'
const sunDir=V(.503,.208,-.839).normalize()
export function lights(scene,renderer,film){
 const buf=Uint8Array.from(atob(ASSETS.sun),c=>c.charCodeAt(0))
 const {data,width,height}=new HDRLoader().parse(buf.buffer)
 const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType)
 tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.flipY=true;tex.needsUpdate=true
 scene.environment=tex;scene.environmentIntensity=.57
 scene.background=tex;scene.backgroundIntensity=.82
 scene.backgroundRotation.y=scene.environmentRotation.y=1.655
 scene.fog=new T.FogExp2('#c9ced1',.0069)
 const key=new T.DirectionalLight(0xffd5a7,3.97)
 const sky=new T.HemisphereLight(0xc4dbfb,0xd4c2a9,.68)
 scene.add(sky,key,key.target)
 key.castShadow=true
 const size=film?3072:2048
 key.shadow.mapSize.set(size,size)
 Object.assign(key.shadow.camera,{left:-26,right:26,top:17,bottom:-17,near:.3,far:122})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.normalBias=.014;key.shadow.bias=-.00012;key.shadow.radius=1.45
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 return d=>{
  key.target.position.copy(pt(d-7,0,.5))
  key.position.copy(key.target.position).addScaledVector(sunDir,61)
 }
}
export function optics(renderer,w,h,film){
 const rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:film?4:2,depthBuffer:true})
 rt.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
 const uniforms={
  frame:{value:rt.texture},zMap:{value:rt.depthTexture},resolution:{value:new T.Vector2(w,h)},
  horizon:{value:new T.Matrix4()},focus:{value:7},time:{value:0},shutter:{value:1},prev:{value:new T.Matrix4()},
  sun:{value:new T.Vector3()}
 }
 const postScene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
  uniform sampler2D frame,zMap;
  uniform float focus,time,shutter;
  uniform mat4 prev,horizon;
  uniform vec3 sun;
  uniform vec2 resolution;
  varying vec2 tex;
  float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 curve(vec3 x){
    x=max(x,vec3(0.));
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
  }
  void main(){
   vec2 uv=tex;
   vec4 fg=texture2D(frame,uv);
   float z=texture2D(zMap,uv).x;
   float dist=.075*560./(560.-z*(560.-.075));
   vec4 last=prev*vec4(vec3(uv,z)*2.-1.,1.);
   vec2 delta=((last.xy/last.w)*.5+.5-uv)*shutter;
   delta=delta/max(1.,length(delta)*13.);
   float grain=noise(gl_FragCoord.xy+fract(time*57.63)*563.);
   float dof=min(6.,abs(1.-focus/dist)*2.17)*(resolution.y/1080.);
   float amt=fg.a;
   float angle=grain*6.283;
   vec2 disk=vec2(cos(angle),sin(angle));
   vec3 sum=fg.rgb;
   float count=1.;
   if(amt>.02 && (dof>.5||length(delta)*resolution.y>1.)){
    const int N=SHUTTER_SAMPLES;
    for(int i=0;i<N;i++){
     float f=(float(i)+grain)/float(N);
     disk=mat2(-.737,.676,-.676,-.737)*disk;
     vec4 px=texture2D(frame,uv+delta*(f-.5)+disk*sqrt(f)*dof/resolution);
     sum+=min(px.rgb,vec3(8.0))*px.a;
     count+=px.a;
    }
   }
   vec3 col=mix(fg.rgb,sum/count,amt);
   // Bring the bottom of the sky into the same haze as distant geometry.
   if(z>.999999){
    float a=dot(normalize((horizon*vec4(uv*2.-1.,1.,1.)).xyz),vec3(0.,1.,0.));
    col+= (vec3(.584,.618,.638)-min(fg.rgb,vec3(1.45)))*(.75*(1.-smoothstep(-.028,.108,a)));
   }
   vec2 dir=uv-vec2(.5);
   vec2 pos=(uv-sun.xy)*vec2(1.7778,1.);
   float sunGlow=max(0.,sun.z);
   float flare=length(pos);
   col+=vec3(1.,.6,.26)*sunGlow*(.20*exp(-flare*3.6)+.68*exp(-flare*15.)+.063*exp(-abs(pos.y)*80.-abs(pos.x)*3.));
   // Bright specular glints and subtle halation on sunlit edges.
   vec3 light=vec3(0.);
   if(amt<.99 || fg.r>.82){
    for(int i=0;i<9;i++){
     disk=mat2(-.737,.676,-.676,-.737)*disk;
     float radius=(.4+float(i))*.00164;
     vec3 tap=texture2D(frame,uv+disk*radius*vec2(.5625,1.)).rgb;
     light+=max(min(tap,vec3(5.))-1.,vec3(0.));
    }
   }
   col+=light*.014;
   col*=1.0-.66*dot(dir,dir);
   col=curve(col*.94);
   col=pow(col,vec3(.467));
   float y=dot(col,vec3(.22,.66,.12));
   col=mix(vec3(y),col,1.09);
   col+=vec3(-.016,.002,.022)*(1.-y)+vec3(.02,.001,-.023)*y;
   col+=.018*(grain-.5);
   gl_FragColor=vec4(col,1.);
  }
 `.replace('SHUTTER_SAMPLES',film?'19':'8')})
 postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 return (scene,camera,prior,shot,time)=>{
  uniforms.horizon.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
  uniforms.time.value=time
  uniforms.shutter.value=shot.shutter*60
  uniforms.prev.value.multiplyMatrices(prior.projectionMatrix,prior.matrixWorldInverse)
   .multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  uniforms.focus.value=shot.focus
  let sun=uniforms.sun.value.copy(sunDir).multiplyScalar(99).add(camera.position).project(camera)
  sun.x=.5+.5*sun.x;sun.y=.5+.5*sun.y
  sun.z=sunDir.dot(camera.getWorldDirection(V()))
  renderer.setRenderTarget(rt)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  renderer.render(postScene,cam)
 }
}
