import {meadow} from './meadow.js';
import {roomAt} from './section.js';
import {highlands} from './highlands.js';
import {firmament} from './sky.js';
import {forest} from './forest.js';
import * as T from '../vendor/three.module.min.js';
import {fractures} from './gravity.js';
import {buildStone,buildArt} from './surfaces.js';
import {prepareLights,movingLightGrid} from './world.js';
import {solidVert,solidFrag,zVert,zFrag,shared} from './shading.js';
import {lampShadows} from './illumination.js';
import {postProcess} from './post.js';
import {clamp,TAU,phase,cos,sin,floor} from './math.js';

const waterVert=`
out vec3 P;
void main(){P=position;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
`;
const waterFrag=shared+`
uniform sampler2D mirror;
uniform vec4 ripples[12];
uniform mat4 mirrorVP;
uniform highp sampler2D lightTable;
in vec3 P;
out vec4 fragColor;
void main(){
 // The dry well to the cellar passes through the central island.
 if(abs(P.x)<14.54&&P.z>13.55&&P.z<19.675)discard;
 vec3 V=normalize(eye-P);
 float t=time*.07853981634;
 vec2 q=P.xz;
 vec2 drift=vec2(sin(t),cos(t));
 vec4 a=cloud(q*.058+drift*.25);
 vec4 b=cloud(q*.181+vec2(sin(t*3.),cos(t*2.))*.25);
 vec4 c=cloud(vec2(q.x+q.y*.22,q.y*3.7)*.082+vec2(2.*time/80.,3.*time/80.));
 vec2 wave=(a.rg-.5)*.065+(b.rb-.5)*.064+(c.bb-.5)*vec2(.034,.13);
 float foam=0.;
 for(int i=0;i<12;i++){
  vec4 event=ripples[i];
  if(event.w<.001)break;
  vec2 off=P.xz-event.xy;
  float d=length(off);
  float radius=event.z*3.67;
  float crest=d-radius+(a.g-.5)*.203+(b.r-.5)*.093;
  float energy=event.w*smoothstep(0.,.17,event.z)*(1.-smoothstep(.31,3.46,event.z));
  float height=sin(crest*7.8+.34*a.r)*exp(-abs(crest)*1.61)*energy*(.67+.25*b.r);
  wave+=off/(d+.036)*height*.165;
  foam+=smoothstep(.24,.988,height+b.r*.221)*(.027+.092*c.b);
 }
 vec3 N=normalize(vec3(wave.x,1.,wave.y));
 vec4 screen=mirrorVP*vec4(P,1.);
 vec2 uv=screen.xy/screen.w*.5+.5;
 vec2 skew=vec2(wave.x,wave.y)*.23;
 vec3 refl=texture(mirror,clamp(uv+skew,.001,.999)).rgb;
 float fres=.309+.638*pow(1.-sat(dot(N,V)),3.);
 vec3 lagoon=mix(vec3(.003,.012,.016),vec3(.013,.038,.043),a.b);
 float dazzle=pow(sat(dot(reflect(-V,N),normalize(vec3(-.833,.398,-.446)))),230.);
 vec3 color=mix(lagoon,refl,fres)+vec3(.40,.60,.85)*dazzle*.32;
 color+=vec3(.281,.461,.57)*foam+vec3(.04,.08,.1)*pow(b.a,8.)+.48*flashColor*flash;
 for(int i=0;i<12;i++){
   vec4 e=bursts[i];if(e.w==0.)break;
   vec3 d=e.xyz-P;
   float s=dot(d,d);
   color+=vec3(1.,.29,.044)*e.w/(s+1.7)*pow(sat(dot(reflect(-V,N),normalize(d))),22.);
 }
 fragColor=vec4(haze(color,P),1.);
}`;
export function createPipeline(canvas,world,options={}) {
 const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:false,preserveDrawingBuffer:!!options.capture});
 const hdr=renderer.extensions.has('EXT_color_buffer_float');
 renderer.info.autoReset=false;
 renderer.setClearColor(0,0);
 const camera=new T.PerspectiveCamera(34,1,.15,425);
 // Layer 1 contains the broad participating media. Ground contact shadows
 // on layer 2 go below these and the sharp sparks on layer 0 go above.
 camera.layers.enable(1);camera.layers.enable(2);
 const scene=new T.Scene(), sunScene=new T.Scene(), fx=new T.Scene();
 const simple=options.mobile?1:2;
 const damage=fractures(world);
 const u={relief:{value:buildStone()},art:{value:buildArt()},time:{value:0},flash:{value:0},eye:{value:camera.position},
  fracturePose:{value:damage.tex},
  ripples:{value:Array.from({length:12},()=>new T.Vector4())},
  scars:{value:Array.from({length:16},()=>new T.Vector4())},
  bursts:{value:Array.from({length:12},()=>new T.Vector4(0,0,0,0))},
  sun:{value:new T.Vector3(-.833,.398,-.446).normalize()},sunVP:{value:new T.Matrix4()},
  sunDepth:{value:null},clipWater:{value:0},sunTexel:{value:1},simple:{value:0}};
 const rooms=lampShadows(world,u,renderer,options.mobile);
 prepareLights(world.lamps,u);
 const torchlight=movingLightGrid(u);
 const post=postProcess(renderer,u,hdr,options);
 const solids=[],mats=new Map();
 function material(defines,extra,depth){
  const common={uniforms:extra?{...u,...extra}:u,defines,glslVersion:T.GLSL3,side:T.DoubleSide};
  return new T.ShaderMaterial({...common,vertexShader:depth?zVert:solidVert,fragmentShader:depth?zFrag:solidFrag,colorWrite:!depth});
 }
 function addSolid(geo,defines={},extra=null,mesh=null,shadow=true,actors=null,sunGeo=geo){
  const key=Object.keys(defines).join(',');
  if(!mats.has(key)||mats.get(key)[2]!==extra)mats.set(key,[material(defines,extra,false),shadow?material(defines,extra,true):null,extra]);
  const [surface,depth]=mats.get(key);
  const m=mesh||new T.Mesh(geo);m.material=surface; scene.add(m);
  let sm;
  if(shadow){
    if(!key||defines.COLLAPSE)rooms.addGeometry(geo,depth);
    if(actors)rooms.addPeople(m,depth,actors);
   if(sunGeo){
    sm=new T.Mesh(sunGeo,depth);sm.frustumCulled=m.frustumCulled;sm.matrixAutoUpdate=false;sm.matrix=m.matrix;sunScene.add(sm);
   }
  }
  solids.push(m);return m;
 }
 // Opaque walls enclose the occupied rooms. Keep the exterior in the shadow
 // passes but omit its colour pass when the eye is inside a closed chamber.
 const outdoors=new T.Object3D();
 const fields=new Set(['pines and meadow','siege camps']);
 for(const geo of world.static){
  const m=addSolid(geo,geo.attributes.piece?{COLLAPSE:1}:geo.userData.suspended?{FIXTURE:1}:{});
  if(fields.has(geo.userData.area))outdoors.add(m);
 }
 const firstExterior=scene.children.length;
 for(const geo of world.districts||[])addSolid(geo,{COUNTRY:1},null,null,false);
 forest(world,scene,u,addSolid);
 const grass=meadow(world,addSolid,options.mobile);
 highlands(world,scene,u);
 outdoors.add(...scene.children.slice(firstExterior));scene.add(outdoors);
 firmament(scene,u);
 const sunCam=new T.OrthographicCamera(-80,80,74,-74,1,254);
 sunCam.position.copy(u.sun.value).multiplyScalar(120);sunCam.position.y+=6;sunCam.lookAt(0,6,0);sunCam.updateMatrixWorld();
 u.sunVP.value.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
 const N=Math.min(renderer.capabilities.maxTextureSize,options.mobile?2048:4096);
 const shadow=new T.WebGLRenderTarget(N,N);
 shadow.depthTexture=new T.DepthTexture(N,N,T.UnsignedIntType);
 shadow.depthTexture.compareFunction=T.LessEqualCompare;shadow.depthTexture.minFilter=shadow.depthTexture.magFilter=T.LinearFilter;
 u.sunDepth.value=shadow.depthTexture;u.sunTexel.value=1/N;
 const frame=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:options.msaa||0});
 frame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const mirror=new T.WebGLRenderTarget(1,1,{type:frame.texture.type});
 const mirrorCam=new T.PerspectiveCamera();
 const mirrorVP=new T.Matrix4();
 const water=new T.Mesh(world.water,new T.ShaderMaterial({
  glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:waterVert,fragmentShader:waterFrag,
  uniforms:{...u,mirror:{value:mirror.texture},mirrorVP:{value:mirrorVP}}
 }));
 water.renderOrder=2;scene.add(water);
 const frustum=new T.Frustum(),vp=new T.Matrix4();
 const look=new T.Vector3(),prev=new T.Vector3(),prevLook=new T.Quaternion();
 // The below-grade escape route opens out onto the field at its far end.
 const indoors=()=>camera.position.y>0&&!!roomAt([camera.position.x,camera.position.y,camera.position.z]);
 let frameNo=0,quality=simple,dirty=true;
 function resize(w,h,dpr=1,q=simple){
  quality=q;
  let x=Math.max(2,Math.round(w*dpr)),y=Math.max(2,Math.round(h*dpr));
  renderer.setSize(x,y,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  frame.setSize(x,y);mirror.setSize(Math.max(2,Math.ceil(x*.38)),Math.max(2,Math.ceil(y*.38)));
  post.resize(x,y);dirty=true;
 }
 function overlay(dst,cam,layer=null,clear=false){
  const mask=cam.layers.mask;
  if(layer!==null)cam.layers.set(layer);
  renderer.autoClear=clear;
  renderer.setRenderTarget(dst);renderer.render(fx,cam);
  renderer.autoClear=true;
  cam.layers.mask=mask;
 }
 function draw(t,force=false) {
  u.time.value=t;
  outdoors.visible=!indoors();
  if(outdoors.visible)grass(camera.position);
  renderer.info.reset();
  camera.updateMatrixWorld();
  if(dirty||force||frameNo%(quality>1?6:13)===0){
   renderer.setRenderTarget(shadow);renderer.render(sunScene,sunCam);
  }
  if(force||dirty||quality>1||frameNo%2===0)rooms.draw(frameNo,camera,dirty||force);
  let moved=prev.distanceToSquared(camera.position)>.15||prevLook.angleTo(camera.quaternion)>.004;
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const moat=outdoors.visible&&frustum.intersectsBox(world.water.boundingBox);
  if(moat&&(!water.visible||force||dirty||moved||frameNo%(quality>1?5:11)===0)){
   prev.copy(camera.position);prevLook.copy(camera.quaternion);
   mirrorCam.copy(camera); mirrorCam.position.y*=-1;
   camera.getWorldDirection(look);look.y*=-1;
   mirrorCam.up.set(0,-1,0);mirrorCam.lookAt(look.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
   mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
   water.visible=false;u.clipWater.value=1;u.simple.value=1;u.eye.value=mirrorCam.position;
   renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCam);overlay(mirror,mirrorCam);
   u.clipWater.value=0;u.eye.value=camera.position;
  }
  water.visible=moat;
  u.simple.value=quality===0?1:0;
  renderer.setRenderTarget(frame);renderer.render(scene,camera);
  post.draw(frame,camera,quality,overlay);
  dirty=false;frameNo++;
 }
 return {torchlight,damage,realtime:options.realtime,mobile:options.mobile,renderer,camera,scene,fx,u,addSolid,resize,draw,post,frame,solids,hdr,indoors};
}
