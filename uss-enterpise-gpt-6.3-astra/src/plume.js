// Open water entry in the translating ship frame. Mesh sheets, individual
// drops and slower windblown mist share the same transient surface origin.
// The miniature and full-size practice props use different length and time
// scales. These visual parameters are independent of the aircraft type.
import * as T from 'three';
import { rand } from './kit.js';
const dynamics = /*glsl*/ `
 uniform float scale,age,night,screen;
 uniform vec3 origin;
 const float tau=6.283185307;
 const vec3 key=vec3(.352,.76,.545);
 vec3 particle(float t,vec3 v,float drag,vec2 wind){
   float d=(1.-exp(-drag*t))/drag;
   return v*d+vec3(wind.x,-9.81/drag,wind.y)*(t-d);
 }
 vec3 sheet(float a,float h,float time,out vec3 v,out float t){
   float lobe=.52*sin(a*5.+.7)+.32*cos(a*11.)+.14*sin(a*29.+.1)+.084*cos(a*73.);
   vec2 p=vec2(cos(a),sin(a));
   t=time-h*.142;
   float bend=3.34+1.4*lobe+1.07*p.x*p.x+3.*h;
   float jet=2.6*(1.-h)*(1.-p.y);
   vec2 planar=p*bend;
   v=vec3(planar.x+.51,6.3+2.6*lobe+jet-4.31*h,planar.y-4.7-3.1*h);
   return vec3(.19*p.x,.035,.27*p.y-2.14*h)+particle(max(0.,t),v,.77,vec2(1.28,-.6));
 }
`;
function material(uniforms, vertex, fragment) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader: dynamics + '\n#include <common>\n#include <logdepthbuf_pars_vertex>\n' + vertex,
    fragmentShader:
      'uniform float night;\n#include <common>\n#include <logdepthbuf_pars_fragment>\n' +
      fragment +
      '\n#include <logdepthbuf_fragment>\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
}
const sheetVertex = /*glsl*/ `
 varying vec2 local;
 varying vec3 p;
 varying float t,life;
 void main(){
   vec3 v;
   float h=uv.y*uv.y;
   p=sheet(uv.x*tau,h,age,v,t);
   local=vec2(sin(uv.x*tau+1.1),h);
   float form=.36+.12*sin(uv.x*tau*9.)+.12*sin(uv.x*tau*13.+h*4.2);
   life=(1.-smoothstep(form*.41,form*1.7,t))*smoothstep(0.,.023,t);
   gl_Position=projectionMatrix*viewMatrix*vec4(origin+scale*p,1.);
   #include <logdepthbuf_vertex>
 }
`;
const sheetFragment = /*glsl*/ `
 varying vec2 local;
 varying vec3 p;
 varying float t,life;
 void main(){
   if(t<=0.||life<.012)discard;
   // Stretch thin sheets into perforated, translucent ribbons.
   float holes=sin(25.*p.x-6.*p.y+sin(p.z*34.))+cos(15.3*p.z+3.*p.y)+.82*sin(p.x*35.+p.y*5.+p.z*10.);
   vec3 n=normalize(cross(dFdx(p),dFdy(p)));
   float glint=pow(max(0.,dot(n,normalize(vec3(.75,.77,.918)))),8.);
   float edge=1.-smoothstep(.43,1.,local.y);
   float alpha=.67*life*edge*smoothstep(-1.2,1.3,holes+life*1.51-.1);
   gl_FragColor=vec4(mix(vec3(.79,1.07,1.15)*(.56+.28*n.y)+glint,vec3(.075,.102,.145),night),alpha);
`;
const sprayVertex = /*glsl*/ `
 varying vec4 col;
 varying vec3 kernel;
 varying vec2 drift;
 void main(){
   float a=position.x*tau, h=position.y, j=position.z;
   float delay=scheme.z,group=scheme.w;
   float t=age-delay;
   float mist=step(2.5,group);
   vec3 p,v;
   if(group<.5){
     p=sheet(a,h,age-delay,v,t);
     p+=vec3(j-.5,h-.5,scheme.y-.5)*max(0.,t)*(1.+3.91*h);
   } else {
     // Several overlapping fans. Correlated streaks break the outline up
     // as larger clumps overtake the finer, drag-limited droplets.
     float jet=step(1.5,group);
     vec2 axis=vec2(cos(a),sin(a));
     float spread=(.115+1.13*h)*(1.12+.28*sin(a*9.)+.26*cos(a*5.));
     vec2 rad=axis*spread*mix(7.5,4.16,jet);
     float vy=mix(3.24+j*4.59,9.261+j*6.997-3.72*h,jet);
     float drag=mix(.94-.63*scheme.y,1.82+1.26*h,mist);
     float cluster=sin(a*7.+j*.37)+.751*sin(13.*a+1.54)+.36*sin(a*29.);
     float trail=mix(4.2+2.1*j,3.18+5.92*scheme.y+cluster*1.35,jet);
     v=vec3(rad.x+.61+cluster*.57,vy+1.19*cluster,rad.y-trail);
     if(mist>.5)v*=vec3(1.42,1.35,1.81);
     p=particle(max(0.,t),v,drag,vec2(1.89,.62));
     p.z-=delay*(jet*3.9+3.31);
     p.x+=(j-.5)*.36;
     p.y+=.025;
   }
   vec4 q=viewMatrix*vec4(origin+p*scale,1.);
   float diameter=mix(.021+.079*pow(scheme.x,3.),.27+.42*scheme.x+.78*max(t,0.),mist);
   float px=.5*projectionMatrix[1][1]*screen*scale*diameter/max(.01,-q.z);
   float life=mix(2.72,3.88,mist);
   float fade=(1.-smoothstep(life*.53,life,t))*smoothstep(-.16,.076,p.y)*smoothstep(0.,.018,t);
   // Warm sunlit rim and cool shadow inside the descending curtain.
   vec3 direction=normalize(vec3(cos(a),.8*j,sin(a)));
   float sun=.28+.56*max(dot(direction,key),0.)+.17*scheme.x+.16*smoothstep(.3,3.5,p.y);
   vec3 water=mix(vec3(.704,.889,.952),vec3(1.25,1.27,1.28),scheme.y);
   vec3 tint=mix(water*sun,vec3(.056,.08,.131)*sun,night);
   float alpha=mix(.85,.009+.016*scheme.x,mist)*fade*min(1.,px);
   col=vec4(tint,alpha);
   kernel=vec3(mist,j,h);
   vec3 vel=(viewMatrix*vec4(v-vec3(0.,9.81*t,0.),0.)).xyz;
   drift=normalize(vec2(vel.x,-vel.y)+vec2(.01));
   gl_PointSize=clamp(px,1.,181.);
   gl_Position=alpha<.001?vec4(2.,2.,2.,1.):projectionMatrix*q;
   #include <logdepthbuf_vertex>
 }
`;
const sprayFragment = /*glsl*/ `
 varying vec4 col;
 varying vec3 kernel;
 varying vec2 drift;
 void main(){
   vec2 r=gl_PointCoord*2.-1.;
   vec2 uv=vec2(dot(r,drift),dot(r,vec2(-drift.y,drift.x)));
   uv.y*=mix(1.17+kernel.z*1.32,1.,kernel.x);
   float d=dot(uv,uv);
   if(d>1.)discard;
   float alpha=mix(1.-smoothstep(.046,.93,d),exp(-4.18*d)-.015,kernel.x);
   float spark=(1.-kernel.x)*smoothstep(.51,.99,kernel.y)*pow(1.-d,3.);
   gl_FragColor=vec4(col.rgb*(1.+spark),alpha*col.a);
`;
export function entryPlume(scene) {
  const root = new T.Group(),
    r = rand(5032);
  root.name = 'Water entry';
  root.visible = false;
  const uniforms = {
    origin: { value: new T.Vector3() },
    scale: { value: 1 },
    age: { value: 0 },
    night: { value: 0 },
    screen: { value: 900 },
  };
  const surface = new T.Mesh(new T.PlaneGeometry(1, 1, 224, 38), material(uniforms, sheetVertex, sheetFragment));
  root.add(surface);
  const count = 81000;
  const attributes = new Float32Array(4 * count),
    position = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) {
    const group = i < 20000 ? 0 : i < 38000 ? 1 : i < 77500 ? 2 : 3;
    const j = r(),
      dense = group === 2 && r() < 0.6;
    const turn = dense ? (Math.floor(j * 29) + 0.34 * r()) / 29 : j;
    position.set([turn, r() ** (group === 2 ? 1.4 : 1), r()], 3 * i);
    const v = group === 0 ? 0.041 : group === 1 ? 0.126 : group === 2 ? 0.332 : 0.51;
    attributes.set([r(), r(), v * r() ** 2 + (group === 2 ? 0.063 : 0), group], 4 * i);
  }
  const cloud = new T.BufferGeometry();
  cloud.setAttribute('position', new T.BufferAttribute(position, 3));
  cloud.setAttribute('scheme', new T.BufferAttribute(attributes, 4));
  const points = new T.Points(cloud, material(uniforms, 'attribute vec4 scheme;\n' + sprayVertex, sprayFragment));
  root.add(points);
  for (const obj of root.children) {
    obj.frustumCulled = false;
    obj.renderOrder = 7;
  }
  points.onBeforeRender = (renderer) => {
    uniforms.screen.value = renderer.domElement.height;
  };
  scene.add(root);
  return (drop, hit, age, night) => {
    root.visible = !!drop && age >= 0 && age < 4.32;
    if (!root.visible) return;
    const k = drop.small ? 0.445 : 1;
    uniforms.scale.value = k;
    uniforms.age.value = age / Math.sqrt(k);
    uniforms.night.value = night;
    uniforms.origin.value.copy(hit);
    uniforms.origin.value.z += age * drop.drift;
  };
}
