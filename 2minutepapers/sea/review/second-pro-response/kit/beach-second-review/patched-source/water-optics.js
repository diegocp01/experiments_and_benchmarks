import * as THREE from 'three';

// All optical calculations are linear. The final screen shaders perform the
// output conversion once; the opaque scene target stays linear HDR.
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
 vec3 c=mix(S(.74,.71,.66),S(.31,.30,.28),smoothstep(0.,.55,e));
 return mix(c,S(.92,.90,.85),exp(-pow((dot(r,normalize(vec3(.05,.42,-.9)))-1.)*5.2,2.))*.72);
}
float sideExit(vec3 p,vec3 d){
 // Parallel slab directions have no finite exit, including at a boundary.
 // Multiplying a clamped denominator by sign(0.) would still divide by zero.
 float tx=abs(d.x)<1e-8?1e20:((d.x>0.?12.:-12.)-p.x)/d.x;
 float tz=abs(d.z)<1e-8?1e20:((d.z>0.?6.065:-6.065)-p.z)/d.z;
 return max(min(tx,tz),0.);
}
vec3 waterBody(vec3 p,vec3 n,vec3 view,float verticalDistanceToBed,float shadow){
 vec2 screen=gl_FragCoord.xy/uViewport;
 vec3 ray=refract(-view,n,1./1.333);
 float exitDistance=sideExit(p,ray);
 float depth=texture2D(uSceneDepth,screen).r;
 vec3 back=worldAt(screen,depth);
 float thickness=min(length(back-p),exitDistance);
 // A local flat-bed estimate, bounded by the block exit. Do not cap this
 // refracted path using the distance measured along the unrefracted view ray.
 // This remains screen-space transmission, not a general ray/bed intersection.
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
 vec3 attenuation=exp(-vec3(2.4,1.5,1.2)*max(thickness,0.));
 vec3 scatter=vec3(.004,.012,.017)*(.7+.3*shadow);
 vec3 body=transmitted*attenuation+scatter*(1.-attenuation);
 float nv=clamp(dot(view,n),0.,1.),fresnel=.02037+.97963*pow(1.-nv,5.);
 vec3 reflected=reflect(-view,n);reflected.y=abs(reflected.y);
 return mix(body,reflectedStudio(reflected),fresnel);
}
`;

export function buildWaterOptics(renderer,scene,shared){
 const target=new THREE.WebGLRenderTarget(1,1,{
  type:THREE.HalfFloatType,colorSpace:THREE.LinearSRGBColorSpace,
  samples:4,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
 });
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
  fragmentShader:`uniform sampler2D uColor,uDepth;varying vec2 vUv;void main(){gl_FragColor=texture2D(uColor,vUv);gl_FragDepth=texture2D(uDepth,vUv).r;\n#include <colorspace_fragment>\n}`,
 });
 const copyScene=new THREE.Scene(),copyCamera=new THREE.Camera();
 const quad=new THREE.Mesh(geo,copyMat);quad.frustumCulled=false;copyScene.add(quad);
 return {
  render(camera){
   const w=renderer.domElement.width,h=renderer.domElement.height;
   if(target.width!==w||target.height!==h)target.setSize(w,h);
   // OrbitControls.lookAt changes the quaternion after its own matrix update.
   // Publish the same camera transform used by the upcoming opaque render.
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
   renderer.setRenderTarget(null);renderer.render(copyScene,copyCamera);
   renderer.autoClear=false;camera.layers.set(1);renderer.render(scene,camera);
   camera.layers.mask=mask;renderer.autoClear=clear;
  },
  dispose(){target.dispose();copyMat.dispose();geo.dispose();},
 };
}
