// The first shadow cascade follows the spectator/driver. The second one does
// not have to move, since the harbor and the street walls are stationary.
// Bake their full silhouettes once and evaluate the penumbra in light space.
import * as T from 'three'
import {vec} from './mesh.js'
import {sunDir} from './lighting.js'
const radius=858, pixels=4096
const pass=`
uniform highp sampler2DShadow cityDepth;
uniform mat4 cityMatrix;
uniform vec4 cascade;
varying vec3 mcPoint;
vec2 skyVisibility(vec3 normalWorld) {
  vec3 sun=vec3(${sunDir.toArray().join(',')});
  vec4 p=cityMatrix*vec4(mcPoint+normalWorld*.274+sun*.25,1.);
  p.xyz=p.xyz*.5+.5;
  vec2 edge=abs(p.xy-.5);
  float bound=1.-smoothstep(.451,.5,max(edge.x,edge.y));
  vec3 c=(cityMatrix*vec4(mcPoint-cascade.xyz,0.)).xyz;
  float outside=smoothstep(.70,1.,max(abs(c.x),abs(c.y))*${radius.toFixed(1)}/cascade.w);
  if(bound<.01)return vec2(1.);
  vec2 s=vec2(.73,.32)/${pixels.toFixed(1)};
  float v=texture(cityDepth,p.xyz+vec3( s.xy,0.))
         +texture(cityDepth,p.xyz-vec3( s.xy,0.))
         +texture(cityDepth,p.xyz+vec3( s.y,-s.x,0.))
         +texture(cityDepth,p.xyz+vec3(-s.y,s.x,0.));
  float blocked=1.-.25*v;
  return vec2(1.-outside*bound*.95*blocked,1.-.20*blocked*bound);
}
`
function receive(material,uniforms){
 const init=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.onBeforeCompile=function(shader,renderer){
   init.call(this,shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='varying vec3 mcPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     mcPoint=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
   `)
   shader.fragmentShader=pass+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 across=(vec4(normal,0.)*viewMatrix).xyz;
    vec2 visibleSky=skyVisibility(across);
    reflectedLight.directDiffuse*=visibleSky.x;
    reflectedLight.directSpecular*=visibleSky.x;
    reflectedLight.indirectDiffuse*=visibleSky.y;
   `)
 }
 material.customProgramCacheKey=()=>key+'-citySun'
}
export function createSunfield(renderer,g,terrace){
 const atlas=new T.Scene(),cam=new T.OrthographicCamera(-radius,radius,radius,-radius,.1,2900)
 const aim=vec(265,44,-147)
 cam.position.copy(aim).addScaledVector(sunDir,1440);cam.lookAt(aim);cam.updateMatrixWorld(true)
 const depth=new T.DepthTexture(pixels,pixels,T.UnsignedIntType)
 depth.minFilter=depth.magFilter=T.LinearFilter;depth.compareFunction=T.LessEqualCompare
 const target=new T.WebGLRenderTarget(pixels,pixels,{depthTexture:depth,format:T.RedFormat,generateMipmaps:false})
 const matrix=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 const context={cityDepth:{value:depth},cityMatrix:{value:matrix},cascade:{value:new T.Vector4(0,0,0,43)}}
 const matte=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide})
 const silhouettes=new Map,done=new Set()
 for(const node of [g,terrace.structure]){
  node.updateWorldMatrix(true,true)
  node.traverse(obj=>{
    if(!obj.isMesh||obj.isSkinnedMesh||obj.isInstancedMesh)return
    const mat=obj.material
    if(mat.transparent||!mat.isMaterial)return
    if(obj.receiveShadow&&(mat.isMeshStandardMaterial||mat.isMeshLambertMaterial)&&!done.has(mat)){
      receive(mat,context)
      done.add(mat)
    }
    if(!obj.castShadow&&!obj.userData.staticCast&&obj.name!=='Alpes-Maritimes · Copernicus GLO-30')return
    let cover=matte
    if(mat.alphaTest>.1&&mat.map){
      if(!silhouettes.has(mat.map)){
       let m=matte.clone();m.map=mat.map;m.alphaTest=mat.alphaTest;silhouettes.set(mat.map,m)
      }
      cover=silhouettes.get(mat.map)
    }
    const proxy=new T.Mesh(obj.geometry,cover)
    proxy.matrixAutoUpdate=false;proxy.matrix.copy(obj.matrixWorld);atlas.add(proxy)
  })
 }
 const old=renderer.getRenderTarget()
 renderer.setRenderTarget(target);renderer.render(atlas,cam)
 renderer.setRenderTarget(old)
 for(let x of silhouettes.values())x.dispose()
 matte.dispose()
 return {target,update(sun){
   const p=sun.target.position
   context.cascade.value.set(p.x,p.y,p.z,sun.shadow.camera.right)
 }}
}
