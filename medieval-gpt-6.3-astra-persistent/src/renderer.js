import {pastry} from './bakery.js';
import {councilContacts} from './treasury.js';
import {valleyChart} from './cartography.js';
import {rain} from './downpour.js';
import {stillWater} from './moat.js';
import {meadow} from './meadow.js';
import {roomAt,observerChamber,canSeeArea} from './section.js';
import {highlands} from './highlands.js';
import {firmament} from './sky.js';
import {forest} from './forest.js';
import * as T from '../vendor/three.module.min.js';
import {fractures} from './gravity.js';
import {buildStone,buildArt} from './surfaces.js';
import {prepareLights,movingLightGrid} from './world.js';
import {solidVert,solidFrag,actorDepth,zVert,zFrag,shared} from './shading.js';
import {lampShadows} from './illumination.js';
import {postProcess} from './post.js';
import {clamp,TAU,phase,cos,sin,floor} from './math.js';

export function createPipeline(canvas,world,options={}) {
 const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:false,preserveDrawingBuffer:!!options.capture});
 const gl=renderer.getContext();
 if(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)<384){
  delete options.library.blast;delete options.library.hearth;delete options.library.spume;
 }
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
 const {probeData,drops,...library}=options.library;
 const u={...library,rainAmount:{value:0},relief:{value:buildStone(512,probeData)},art:{value:buildArt(options.mobile?512:1024)},time:{value:0},flash:{value:0},eye:{value:camera.position},
  pin:{value:new T.Vector4(0,0,0,pastry.radius)},
  passageCut:{value:new T.Vector4(0,0,0,0)},
  pyres:{value:world.pyres.map(v=>new T.Vector4(...v))},
  contactPoint:{value:Array.from({length:5},()=>new T.Vector3())},
  warChart:{value:valleyChart(options.mobile?1536:options.capture?4096:3072)},
  fracturePose:{value:damage.tex},fibrePhase:{value:-1},
  poolStrike:{value:new T.Vector4(0,0,0,0)},incoming:{value:new T.Vector2(1,0)},
  ripples:{value:Array.from({length:12},()=>new T.Vector4())},
  scars:{value:Array.from({length:16},()=>new T.Vector4())},
  bursts:{value:Array.from({length:12},()=>new T.Vector4(0,0,0,0))},
  sun:{value:new T.Vector3(-.833,.398,-.446).normalize()},sunVP:{value:new T.Matrix4()},
  sunDepth:{value:null},clipWater:{value:0},sunTexel:{value:1},simple:{value:0}};
 const baker=world.cast.find(a=>a.style==='roll');
 const contact=councilContacts(world,u.contactPoint.value);
 const rooms=lampShadows(world,u,renderer,options.mobile);
 prepareLights(world.lamps,u);
 const torchlight=movingLightGrid(u);
 const weather=rain(world,fx,u,options.mobile);
 const post=postProcess(renderer,u,hdr,options);
 const solids=[],mats=new Map();
 const covered=[];
 let mask,lit;
 function material(defines,extra,depth){
  const common={uniforms:extra?{...u,...extra}:u,defines,glslVersion:T.GLSL3,side:T.DoubleSide};
  return new T.ShaderMaterial({...common,vertexShader:depth?zVert:solidVert,fragmentShader:depth?zFrag:solidFrag,colorWrite:!depth});
 }
 function addSolid(geo,defines={},extra=null,mesh=null,shadow=true,actors=null,sunGeo=geo){
  const key=Object.keys(defines).join(',');
  if(!mats.has(key)||mats.get(key)[2]!==extra)mats.set(key,[material(defines,extra,false),shadow?material(defines,extra,true):null,extra]);
  const [surface,depth]=mats.get(key);
  const m=mesh||new T.Mesh(geo);m.material=surface; scene.add(m);
  if(key==='PEOPLE'){
   if(!mask){
    mask=new T.ShaderMaterial({uniforms:surface.uniforms,defines,glslVersion:T.GLSL3,side:T.DoubleSide,
     vertexShader:solidVert,fragmentShader:actorDepth,colorWrite:false});
    lit=material({...defines,COVERED:1},extra,false);
    lit.depthFunc=T.EqualDepth;
    lit.depthWrite=false;
   }
   const stamp=new T.Mesh(geo,mask);
   stamp.frustumCulled=false;stamp.renderOrder=-1;stamp.matrixAutoUpdate=false;
   m.add(stamp);
   covered.push({m,stamp,surface});
  }
  let sm;
  if(shadow){
    if(!key||defines.COLLAPSE&&!defines.SPALL)rooms.addGeometry(geo,depth);
    if(actors)rooms.addPeople(m,depth,actors);
   if(sunGeo){
    sm=new T.Mesh(sunGeo,depth);sm.frustumCulled=m.frustumCulled;sm.matrixAutoUpdate=false;sm.matrix=m.matrix;sunScene.add(sm);
   }
  }
  solids.push(m);return m;
 }
 // Opaque walls enclose the occupied rooms. Keep the exterior in the shadow
 // passes but omit its colour pass when the eye is inside a closed chamber.
 const outdoors=new T.Object3D(),ranges=[];
 const fields=new Set(['pines and meadow','siege camps']);
 for(const geo of world.static){
  const m=addSolid(geo,geo.attributes.piece?{COLLAPSE:1}:geo.userData.suspended?{FIXTURE:1}:geo.userData.area==='pines and meadow'?{GROWTH:1}:{});
  if(fields.has(geo.userData.area))outdoors.add(m);
  else ranges.push(m);
 }
 const shards=new T.Mesh(damage.shape);
 shards.frustumCulled=false;
 addSolid(damage.shape,{COLLAPSE:1,SPALL:1},null,shards);
 const firstExterior=scene.children.length;
 for(const geo of world.districts||[])addSolid(geo,{COUNTRY:1},null,null,false);
 forest(world,scene,u,addSolid);
 const grass=meadow(world,addSolid,options.mobile);
 highlands(world,scene,u,options.mobile,options.capture);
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
 const water=stillWater(world,u,mirror,mirrorVP,options.mobile);scene.add(water);
 const frustum=new T.Frustum(),vp=new T.Matrix4();
 const look=new T.Vector3(),prev=new T.Vector3(),prevLook=new T.Quaternion();
 // The below-grade escape route opens out onto the field at its far end.
 const indoors=()=>camera.position.y>0&&!!roomAt([camera.position.x,camera.position.y,camera.position.z]);
 let frameNo=0,quality=simple,dirty=true;
 function resize(w,h,dpr=1,q=simple,still=false){
  quality=q;
  let x=Math.max(2,Math.round(w*dpr)),y=Math.max(2,Math.round(h*dpr));
  renderer.setSize(x,y,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const reflected=(options.capture||still&&!options.mobile)?.68:.417;
  frame.setSize(x,y);mirror.setSize(Math.max(2,Math.ceil(x*reflected)),Math.max(2,Math.ceil(y*reflected)));
  post.resize(x,y,still&&!options.mobile);dirty=true;
 }
 function overlay(dst,cam,layer=null,clear=false){
  const mask=cam.layers.mask;
  if(layer!==null)cam.layers.set(layer);
  renderer.autoClear=clear;
  renderer.setRenderTarget(dst);renderer.render(fx,cam);
  renderer.autoClear=true;
  cam.layers.mask=mask;
 }
 function draw(t,force=false,sample=null) {
  u.time.value=t;contact();
  const start=baker.id*192+14*12,poses=world.transforms;
  u.pin.value.set(poses[start+3],poses[start+7],poses[start+11],pastry.radius);
  u.fibrePhase.value=sample?.count>=4?(sample.index*.61803399)%1:-1;
  // While the window is open, both sides need their furnishings, actors
  // and lights. Keep the physical walls in the shadow passes.
  const cut=camera.userData.opening;
  if(cut)u.passageCut.value.fromArray(cut);
  else u.passageCut.value.w=0;
  const eye=camera.position,observer=observerChamber(eye.x,eye.y,eye.z);
  outdoors.visible=!indoors();
  for(const mesh of ranges)mesh.visible=!!cut||pipe.raw||pipe.checkPart==='lights'||canSeeArea(observer,mesh.geometry.userData.area);
  weather(t,outdoors.visible,frame.height,sample);
  if(outdoors.visible)grass(camera.position);
  renderer.info.reset();
  for(const {m,stamp,surface} of covered){
   stamp.visible=pipe.earlyZ&&!pipe.raw;
   m.material=stamp.visible?lit:surface;
  }
  camera.updateMatrixWorld();
  if(dirty||force||frameNo%(quality>1?6:13)===0){
   renderer.setRenderTarget(shadow);renderer.render(sunScene,sunCam);
  }
  let moved=prev.distanceToSquared(camera.position)>.15||prevLook.angleTo(camera.quaternion)>.004;
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  if(force||dirty||quality>1||frameNo%2===0)rooms.draw(frameNo,camera,dirty||force,frustum,observer,pipe.raw||pipe.checkPart==='ranges');
  const moat=outdoors.visible&&frustum.intersectsBox(world.water.boundingBox);
  // A parked observer near a strike should see its reflection at
  // the same instant, including the frames when the spray falls back.
  const hit=u.poolStrike.value;
  const disturbed=hit.w>0&&(eye.x-hit.x)**2+(eye.z-hit.y)**2+eye.y**2<24*24;
  if(moat&&(!water.visible||force||dirty||moved||disturbed||frameNo%(quality>1?5:11)===0)){
   prev.copy(camera.position);prevLook.copy(camera.quaternion);
   mirrorCam.copy(camera);mirrorCam.position.y*=-1;
   mirrorCam.projectionMatrix.elements[0]*=.909;mirrorCam.projectionMatrix.elements[5]*=.909;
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
  post.draw(frame,camera,quality,overlay,sample);
  dirty=false;frameNo++;
 }
 const pipe={drops,water,earlyZ:true,torchlight,damage,realtime:options.realtime,mobile:options.mobile,renderer,camera,scene,fx,u,addSolid,resize,draw,post,frame,solids,hdr,indoors};
 return pipe;
}
