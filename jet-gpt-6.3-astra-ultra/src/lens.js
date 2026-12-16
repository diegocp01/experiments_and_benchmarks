import {crossSections} from './condensation.js';
import {airborne} from './debris.js';
import {makeHaze,turbulence} from './haze.js';
import * as T from 'three';
import {v3,smooth} from './math.js';
import {listeners} from './response.js';
import {occlusion,grade,expose} from './optics.js';
import {sunDir} from './sky.js';
export function lens(renderer,shade,contacts){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const hdr=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)});
 const glare=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false});
 const haze=glare.clone(),ao=glare.clone();
 const eyeJet=new T.Matrix4(),sun=v3();
 const u={
   sections:{value:crossSections()},mistSpread:{value:v3()},sunLocal:{value:v3()},
   peopleInSun:{value:shade},stagger:{value:0},clipNear:{value:.13},subWeight:{value:0},contact:{value:ao.texture},viewScale:{value:new T.Vector2()},backgroundMove:{value:new T.Matrix4()},
   aircraftMove:{value:new T.Matrix4()},gritAge:{value:0},stain:{value:0},aperture:{value:0},shutter:{value:0},
   depthMap:{value:hdr.depthTexture},focus:{value:40},raw:{value:hdr.texture},bloom:{value:glare.texture},pixel:{value:new T.Vector2()},stepUV:{value:new T.Vector2()},source:{value:null},
   clock:{value:0},impact:{value:0},eyeJet:{value:eyeJet},heatNoise:{value:turbulence()},sun:{value:sun},exposure:{value:1},amount:{value:0},scan:{value:0},early:{value:new T.Matrix3()},late:{value:new T.Matrix3()},flash:{value:0}};
 function filter(frag){return new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:'varying vec2 q; uniform sampler2D raw,bloom,source;uniform vec2 pixel,stepUV;\n'+frag})}
 const dust=makeHaze(u,filter,contacts),grains=airborne(renderer,u,contacts);
 const pick=filter(`
 void main(){vec3 sum=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec3 c=texture2D(raw,q+vec2(i,j)*pixel*1.51).rgb;
  float lum=max(c.r,max(c.g,c.b));sum+=min(c,vec3(8.))*smoothstep(.72,2.9,lum);
 }
 gl_FragColor=vec4(sum/9.,1.);}`);
 const blur=filter(`
 void main(){
 vec3 c=texture2D(source,q).rgb*.215;
 c+=.245*(texture2D(source,q+stepUV*1.35).rgb+texture2D(source,q-stepUV*1.35).rgb);
 c+=.119*(texture2D(source,q+stepUV*3.2).rgb+texture2D(source,q-stepUV*3.2).rgb);
 c+=.0285*(texture2D(source,q+stepUV*5.1).rgb+texture2D(source,q-stepUV*5.1).rgb);
 gl_FragColor=vec4(c,1.);}`);
 const finish=filter(grade),contact=filter(occlusion);
 let accumulator=null,subframe=null,display=null;
 // For offline photography accumulate sensor radiance before the film
 // shoulder, transfer function and grain. Use a single pass in playback.
 function exposeFrame(j,count) {
   if(!accumulator){
     accumulator=glare.clone();
     subframe=filter(grade);
     subframe.blending=T.AdditiveBlending;
     subframe.transparent=true;
     display=filter(expose);
   }
   accumulator.setSize(hdr.width,hdr.height);
   u.subWeight.value=1/count;
   const clear=renderer.autoClear;
   renderer.autoClear=j===0;
   paint(subframe,accumulator);
   renderer.autoClear=clear;
   u.subWeight.value=0;
   if(j+1===count){
     u.source.value=accumulator.texture;
     paint(display,null);
   }
 }
 const stage=new T.Mesh(new T.PlaneGeometry(2,2),pick);stage.frustumCulled=false;scene.add(stage);
 function paint(mat,target){
   renderer.setRenderTarget(target);stage.material=mat;renderer.render(scene,cam);
 }
 const dir=v3();
 return {resize(w,h,photo=false){
    hdr.setSize(w,h);grains.resize(w,h);dust.resize(w,h,photo);ao.setSize(Math.ceil(w/2),Math.ceil(h/2));glare.setSize(Math.ceil(w/4),Math.ceil(h/4));haze.setSize(glare.width,glare.height);u.pixel.value.set(1/w,1/h)
 },render(world,camera,jet,t,wall,intensity,grit,optics,j=0,count=1){
   renderer.setRenderTarget(hdr);renderer.render(world,camera);
   camera.getWorldDirection(dir);
   sun.copy(camera.position).addScaledVector(sunDir,1000).project(camera);
   sun.set(sun.x*.5+.5,sun.y*.5+.5,smooth(.66,.982,dir.dot(sunDir)));
   u.exposure.value=optics.gain||1.03-.13*sun.z+.104*smooth(.83,-.45,dir.y);
   const tan2=2/camera.projectionMatrix.elements[5],f=.0263/tan2,iris=1.94+1.53*smooth(10,3,camera.fov);
   u.clipNear.value=camera.near;
   u.viewScale.value.set(tan2*camera.aspect,tan2);
   u.backgroundMove.value=optics.environment;u.aircraftMove.value=optics.airframe;
   u.shutter.value=optics.shutter>0?1:0;
   u.aperture.value=.5*(f/iris)/(tan2*Math.max(1.,optics.focus-f));
   let dist=jet.position.distanceTo(camera.position);
   u.focus.value=optics.focus;
   eyeJet.copy(jet.matrixWorld).invert();
   u.sunLocal.value.copy(sunDir).transformDirection(eyeJet);
   u.mistSpread.value.copy(jet.userData.mist);
   eyeJet.multiply(camera.matrixWorld);
   u.amount.value=.84+.16*smooth(118,34,dist);
   u.clock.value=wall;u.impact.value=intensity;u.scan.value=optics.readout;u.early.value=optics.top;u.late.value=optics.bottom;
   u.flash.value=grit*.55;
   const age=t-listeners[optics.direction===1?1:0].p.wash;
   u.gritAge.value=age;
   u.stain.value=(optics.direction===1?.86:optics.direction===2?0:.13)*smooth(6.6,2.22,age);
   u.stagger.value=count>1?(j*.6180339887498948)%1:0;
   paint(contact,ao);dust.render(paint,camera,t);grains.render(camera,t,optics.shutter);
   paint(pick,glare);u.source.value=glare.texture;u.stepUV.value.set(1.5/glare.width,0);
   paint(blur,haze);u.source.value=haze.texture;u.stepUV.value.set(0,1.15/glare.height);
   paint(blur,glare);
   if(count>1)exposeFrame(j,count);else paint(finish,null);
 }};
}
