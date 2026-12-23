import * as T from 'three'
import {vec} from './mesh.js'
export const sunDir=vec(.602,.693,.493).normalize()
export function skyAndLight(scene,renderer,maps){
 const sun=new T.DirectionalLight(0xffefda,3.8),sky=new T.HemisphereLight(0xb7d6ff,0xffdfbe,1)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.000082;sun.shadow.normalBias=.021
 Object.assign(sun.shadow.camera,{near:.4,far:275,left:-43,right:43,bottom:-43,top:43})
 sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun,sun.target,sky)
 scene.fog=new T.FogExp2(0x86afdf,.000202)
 scene.environment=maps.reflection;scene.environmentIntensity=.94
 let dome=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:true,fog:false,
  uniforms:{skyMap:{value:maps.skyMap},sunDir:{value:sunDir}},
  vertexShader:`
  varying vec3 direction;
  void main(){
   direction=position;
   vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position*4500.,1.);
   gl_Position=p.xyww;
  }`,
  fragmentShader:`
  varying vec3 direction;uniform vec3 sunDir;uniform sampler2D skyMap;
  void main(){
   vec3 d=normalize(direction);
   float sd=dot(d,sunDir);
   float az=atan(d.z,d.x)-atan(sunDir.z,sunDir.x)+.62893;
   float el=asin(clamp(d.y,-1.,1.));
   vec2 uv=vec2(fract(az*.159155+.5),clamp(.5+max(0.,el)*.2615,.501,.998));
   vec3 col=texture2D(skyMap,uv).rgb;
   col=col*vec3(.247,.589,1.125)*1.15;
   col=mix(col,vec3(.36,.57,1.04),.24*exp(-max(0.,d.y)*13.));
   col+=vec3(1.,.72,.48)*.1*pow(max(sd,0.),11.);
   col*=mix(.72,1.,smoothstep(-.12,.018,d.y));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 dome.frustumCulled=false;dome.name='Riviera daylight';dome.renderOrder=3000;scene.add(dome)
 const amberA=new T.PointLight(0xffbe79,0,13,1.7),amberB=amberA.clone()
 scene.add(amberA,amberB)
 const target=vec(),view=vec()
 return {sun,sky,dome,update(camera,tunnel=0,dist=0,indoor=false){
   const w=indoor?35:40
   if(sun.shadow.camera.right!==w){
     Object.assign(sun.shadow.camera,{left:-w,right:w,top:w,bottom:-w})
     sun.shadow.camera.updateProjectionMatrix()
   }
   target.copy(camera.position).addScaledVector(camera.getWorldDirection(view),indoor?13:17)
   // Snap in the light's view plane to reduce shimmer from sub-texel motion.
   const ax=vec().crossVectors(sunDir,vec(0,1,0)).normalize(),ay=vec().crossVectors(sunDir,ax),unit=2*w/2048
   for(const d of [ax,ay]){const u=d.dot(target);target.addScaledVector(d,Math.round(u/unit)*unit-u)}
   sun.position.copy(target).addScaledVector(sunDir,145)
   sun.target.position.copy(target)
   const phase=dist%8
   amberA.position.copy(camera.position).addScaledVector(view,4-phase);amberA.position.y=camera.position.y+3.75
   amberB.position.copy(amberA.position).addScaledVector(view,8)
   amberA.intensity=24*tunnel;amberB.intensity=21*tunnel
   sun.intensity=4.971;sky.intensity=.967-.607*tunnel;scene.environmentIntensity=.86-.653*tunnel
   renderer.toneMappingExposure=1.01+tunnel*.786
 }}
}
