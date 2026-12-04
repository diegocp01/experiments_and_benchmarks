import * as THREE from 'three';

// All optical calculations are linear. Everything renders into HDR targets and a
// single final pass adds bloom, applies the film curve and converts for display.
export const WATER_OPTICS=`
uniform sampler2D uSceneColor,uSceneDepth;
uniform highp sampler2DShadow uSunShadow;
uniform mat4 uProjection,uInvProjection,uCameraWorld,uShadowMatrix;
uniform vec2 uViewport,uShadowTexel;
uniform float uHasShadow;
vec3 worldAt(vec2 uv,float depth){
 vec4 p=uInvProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
 return (uCameraWorld*vec4(p.xyz/p.w,1.)).xyz;
}
float waterShadow(vec3 p){
 if(uHasShadow<.5)return 1.;
 vec4 q=uShadowMatrix*vec4(p,1.);q.xyz/=q.w;
 if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xyz,vec3(1.))))return 1.;
 float lit=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
  lit+=texture(uSunShadow,vec3(q.xy+vec2(i,j)*uShadowTexel*1.4,q.z-.0005));
 return lit/9.;
}
vec3 reflectedStudio(vec3 r){
 float e=clamp(r.y,0.,1.);
 vec3 c=mix(vec3(.24,.32,.42),vec3(.055,.11,.19),smoothstep(0.,.42,e));
 return mix(c,vec3(.8,.82,.84),exp(-pow((dot(r,normalize(vec3(.05,.42,-.9)))-1.)*5.2,2.))*.26);
}
// Flood water mirrors the house: a ray leaving the surface may meet the lit rooms.
uniform float uFacadeOn;uniform vec4 uFacade;uniform vec4 uFacadeLevels;
vec3 reflectedWorld(vec3 p,vec3 r){
 vec3 c=reflectedStudio(r);
 if(uFacadeOn<.5)return c;
 vec2 along=uFacade.zw,out_=vec2(-along.y,along.x);
 float toward=dot(r.xz,out_);
 if(toward>=-.02)return c;
 float t=-dot(p.xz-uFacade.xy,out_)/toward;
 if(t<=0.)return c;
 vec3 q=p+r*t;float u=dot(q.xz-uFacade.xy,along);
 if(u<-2.6||u>4.7)return c;
 float y=q.y;
 if(y<uFacadeLevels.x)return c;
 float mullion=smoothstep(.0,.03,abs(fract((u+1.69)/1.37)-.5)-.47);
 vec3 room=vec3(1.5,1.2,.86)*(1.-.75*mullion);
 if(u>3.79)room=vec3(.75,.76,.78);
 if(u<-1.69)room=vec3(.62,.63,.66);
 if(y<uFacadeLevels.y)return room;
 if(y<uFacadeLevels.z)return vec3(.92,.93,.95);
 if(y<uFacadeLevels.w)return u>-.9&&u<3.79?vec3(1.25,1.02,.76)*(1.-.75*mullion):vec3(.82,.83,.86);
 return c;
}
uniform float uSeaEdge;
float sideExit(vec3 p,vec3 d){
 float tx=abs(d.x)<1e-8?1e20:((d.x>0.?12.:uSeaEdge)-p.x)/d.x;
 float tz=abs(d.z)<1e-8?1e20:((d.z>0.?6.065:-6.065)-p.z)/d.z;
 return max(min(tx,tz),0.);
}
// Red dies within a body length, green and blue carry much further: the path through
// the water sets the colour, from clear turquoise over sand to deep blue offshore.
const vec3 WATER_ABSORB=vec3(1.9,.46,.32);
vec3 waterBody(vec3 p,vec3 n,vec3 view,float verticalDistanceToBed,float shadow){
 vec2 screen=gl_FragCoord.xy/uViewport;
 vec3 ray=refract(-view,n,1./1.333);
 float exitDistance=sideExit(p,ray);
 float depth=texture2D(uSceneDepth,screen).r;
 vec3 back=worldAt(screen,depth);
 float thickness=min(length(back-p),exitDistance);
 // Local flat-bed estimate along the refracted ray, not the incident ray.
 // Screen-space candidate validation is still approximate near disocclusions.
 float advance=exitDistance;
 if(ray.y < -1e-6)advance=min(advance,max(verticalDistanceToBed,0.)/-ray.y);
 vec4 clip=uProjection*viewMatrix*vec4(p+ray*advance,1.);
 vec2 shifted=clip.xy/clip.w*.5+.5;
 bool inFrame=clip.w>0.&&all(greaterThan(shifted,vec2(.001)))&&all(lessThan(shifted,vec2(.999)));
 if(inFrame){
  float shiftedDepth=texture2D(uSceneDepth,shifted).r;
  vec3 candidate=worldAt(shifted,shiftedDepth);
  if(shiftedDepth>gl_FragCoord.z+.00002&&dot(candidate-p,ray)>0.){
   screen=shifted;back=candidate;thickness=min(length(back-p),exitDistance);
  }
 }
 vec3 transmitted=texture2D(uSceneColor,screen).rgb;
 vec3 attenuation=exp(-WATER_ABSORB*1.75*max(thickness,0.));
 vec3 scatter=vec3(.002,.03,.056)*(.62+.38*shadow);
 vec3 body=transmitted*attenuation+scatter*(1.-attenuation);
 float nv=clamp(dot(view,n),0.,1.),fresnel=.02037+.97963*pow(1.-nv,5.);
 vec3 reflected=reflect(-view,n);reflected.y=abs(reflected.y);
 return mix(body,reflectedWorld(p,reflected),fresnel);
}
`;

const FULLSCREEN=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// Thirteen taps keep a one-pixel sun glint from flickering as it crosses texels.
const DOWNSAMPLE=`uniform sampler2D uSource;uniform vec2 uTexel;uniform float uFirst;varying vec2 vUv;
vec3 t(float x,float y){return texture2D(uSource,vUv+vec2(x,y)*uTexel).rgb;}
vec3 bright(vec3 c){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.,2.2,l);}
void main(){
 vec3 a=t(-2.,2.),b=t(0.,2.),c=t(2.,2.),d=t(-2.,0.),e=t(0.,0.),f=t(2.,0.),g=t(-2.,-2.),h=t(0.,-2.),i=t(2.,-2.),j=t(-1.,1.),k=t(1.,1.),l=t(-1.,-1.),m=t(1.,-1.);
 vec3 s=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
 gl_FragColor=vec4(uFirst>.5?bright(s):s,1.);
}`;
const UPSAMPLE=`uniform sampler2D uSource;uniform vec2 uTexel;varying vec2 vUv;
vec3 t(float x,float y){return texture2D(uSource,vUv+vec2(x,y)*uTexel).rgb;}
void main(){
 vec3 s=t(0.,0.)*4.+(t(-1.,0.)+t(1.,0.)+t(0.,-1.)+t(0.,1.))*2.+t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.);
 gl_FragColor=vec4(s/16.,1.);
}`;
const FINISH=`uniform sampler2D uColor,uBloom;uniform float uBloomAmount,uExposure;varying vec2 vUv;
vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec3 c=texture2D(uColor,vUv).rgb+texture2D(uBloom,vUv).rgb*uBloomAmount;
 // The background stays display white; geometry retains its original film curve.
 gl_FragColor=vec4(mix(vec3(1.),film(c*uExposure),texture2D(uColor,vUv).a),1.);
 #include <colorspace_fragment>
}`;

export function buildWaterOptics(renderer,scene,shared){
 const colorOptions={type:THREE.HalfFloatType,colorSpace:THREE.LinearSRGBColorSpace,samples:4};
 const target=new THREE.WebGLRenderTarget(1,1,{...colorOptions,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
 const composite=new THREE.WebGLRenderTarget(1,1,{...colorOptions,samples:2,depthBuffer:true});
 const bloomLevels=Array.from({length:5},()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false}));
 const light=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
 Object.assign(shared,{
  uSceneColor:{value:target.texture},uSceneDepth:{value:target.depthTexture},
  uProjection:{value:new THREE.Matrix4()},uInvProjection:{value:new THREE.Matrix4()},uCameraWorld:{value:new THREE.Matrix4()},
  uViewport:{value:new THREE.Vector2()},uSunShadow:{value:null},
  uShadowMatrix:{value:new THREE.Matrix4()},uShadowTexel:{value:new THREE.Vector2(1/4096,1/4096)},uHasShadow:{value:0},
 });
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const copyMat=new THREE.ShaderMaterial({depthTest:true,depthWrite:true,depthFunc:THREE.AlwaysDepth,
  uniforms:{uColor:shared.uSceneColor,uDepth:shared.uSceneDepth},
  vertexShader:`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D uColor,uDepth;varying vec2 vUv;void main(){gl_FragColor=texture2D(uColor,vUv);gl_FragDepth=texture2D(uDepth,vUv).r;}`,
 });
 const flat=(fragmentShader,uniforms,extra={})=>new THREE.ShaderMaterial({vertexShader:FULLSCREEN,fragmentShader,uniforms,depthTest:false,depthWrite:false,...extra});
 const downMat=flat(DOWNSAMPLE,{uSource:{value:null},uTexel:{value:new THREE.Vector2()},uFirst:{value:0}});
 const upMat=flat(UPSAMPLE,{uSource:{value:null},uTexel:{value:new THREE.Vector2()}},{transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor});
 const finishMat=flat(FINISH,{uColor:{value:composite.texture},uBloom:{value:bloomLevels[0].texture},uBloomAmount:{value:.06},uExposure:{value:1}});
 const copyScene=new THREE.Scene(),copyCamera=new THREE.Camera();
 const quad=new THREE.Mesh(geo,copyMat);quad.frustumCulled=false;copyScene.add(quad);
 const draw=(material,output)=>{quad.material=material;renderer.setRenderTarget(output);renderer.render(copyScene,copyCamera);};
 return {
  render(camera){
   const w=renderer.domElement.width,h=renderer.domElement.height;
   if(target.width!==w||target.height!==h){
    target.setSize(w,h);composite.setSize(w,h);
    bloomLevels.forEach((level,i)=>level.setSize(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1))));
   }
   camera.updateWorldMatrix(true,false);
   shared.uViewport.value.set(w,h);
   shared.uProjection.value.copy(camera.projectionMatrix);
   shared.uInvProjection.value.copy(camera.projectionMatrixInverse);
   shared.uCameraWorld.value.copy(camera.matrixWorld);
   const mask=camera.layers.mask,clear=renderer.autoClear;
   camera.layers.set(0);renderer.autoClear=true;
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   if(light?.shadow.map){
    shared.uSunShadow.value=light.shadow.map.depthTexture;
    shared.uShadowMatrix.value.copy(light.shadow.matrix);
    shared.uShadowTexel.value.set(1/light.shadow.mapSize.x,1/light.shadow.mapSize.y);
    shared.uHasShadow.value=1;
   }
   draw(copyMat,composite);
   renderer.autoClear=false;camera.layers.set(1);renderer.render(scene,camera);
   camera.layers.mask=mask;
   // Bloom: bright glints spread through a pyramid, so a one-pixel flash of sun gets a soft halo.
   renderer.autoClear=true;
   let source=composite.texture,sw=w,sh=h;
   bloomLevels.forEach((level,i)=>{
    const u=downMat.uniforms;u.uSource.value=source;u.uTexel.value.set(1/sw,1/sh);u.uFirst.value=i===0?1:0;
    draw(downMat,level);source=level.texture;sw=level.width;sh=level.height;
   });
   renderer.autoClear=false;
   for(let i=bloomLevels.length-1;i>0;i--){
    const u=upMat.uniforms;u.uSource.value=bloomLevels[i].texture;u.uTexel.value.set(1/bloomLevels[i].width,1/bloomLevels[i].height);
    draw(upMat,bloomLevels[i-1]);
   }
   renderer.autoClear=true;
   draw(finishMat,null);
   quad.material=copyMat;renderer.autoClear=clear;
  },
  dispose(){target.dispose();composite.dispose();bloomLevels.forEach(t=>t.dispose());copyMat.dispose();downMat.dispose();upMat.dispose();finishMat.dispose();geo.dispose();},
 };
}
