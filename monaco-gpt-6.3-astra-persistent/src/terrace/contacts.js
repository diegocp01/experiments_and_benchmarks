/**
 * A second light-space footprint around the window. A city-sized texel is
 * wider than a glasses hinge, so only the objects within arm's reach share
 * this extra depth map. Their original geometry and skeletons are reused.
 */
import * as T from 'three';
import {V,smooth} from './kit.js';

function receive(material,uniforms,reflect=false) {
  const compile=material.onBeforeCompile;
  const id=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>id+(reflect?'-suite-balcony-3':'-suite-sun-2');
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      uniform mat4 closeProjection;
      varying vec3 vClose;
    `).replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 castPosition=modelMatrix*vec4(transformed+.0021*objectNormal,1.);
      vClose=.5+.5*(closeProjection*castPosition).xyz;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      uniform highp sampler2DShadow closeSurface;
      uniform float closeFade;
      varying vec3 vClose;
      float closeVisibility(){
        vec3 q=vec3(vClose.xy,vClose.z-.00011);
        float edges=max(abs(q.x-.5),abs(q.y-.5));
        if(edges>.50||closeFade<.001)return 1.;
        vec2 d=vec2(.0012,.00048);
        float s=texture(closeSurface,q+vec3( d.xy,0.))+texture(closeSurface,q-vec3( d.xy,0.))+
                texture(closeSurface,q+vec3(-d.y,d.x,0.))+texture(closeSurface,q+vec3(d.y,-d.x,0.));
        return mix(1.,s*.25,closeFade*(1.-smoothstep(.44,.50,edges)));
      }
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float nearby=closeVisibility();
      reflectedLight.directDiffuse*=nearby;
      reflectedLight.directSpecular*=nearby;
      reflectedLight.indirectDiffuse*=.76+.24*nearby;
      ${reflect?`
        // Reflected light from the limestone surrounds reaches under the
        // slab. The olive tree and crockery intercept this light as well.
        float facingSky=max(0.,inverseTransformDirection(normal,viewMatrix).y);
        vec3 bounce=mix(vec3(.43,.49,.64),vec3(1.03,.976,.91),nearby);
        reflectedLight.indirectDiffuse*=mix(vec3(1.),bounce,facingSky);
        reflectedLight.indirectDiffuse+=vec3(.72,.614,.507)*diffuseColor.rgb*
          nearby*facingSky*closeFade;
      `:''}
    `);
  };
  material.needsUpdate=true;
}

export function closeLight(root,table,actors) {
  const shadowScene=new T.Scene();
  const camera=new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,10);
  const depth=new T.DepthTexture(1024,1024,T.UnsignedIntType);
  depth.minFilter=depth.magFilter=T.LinearFilter;
  depth.compareFunction=T.LessEqualCompare;
  const target=new T.WebGLRenderTarget(1024,1024,{depthTexture:depth,generateMipmaps:false});
  const uniforms={closeSurface:{value:depth},closeProjection:{value:new T.Matrix4()},closeFade:{value:0}};
  const occluder=new T.MeshDepthMaterial({colorWrite:false,side:T.DoubleSide});
  const sources=[];
  for(const source of [table,...actors.map(g=>g.root)]){
    source.traverse(m=>{
      if(!m.isMesh||(!m.castShadow&&!m.userData.closeCaster))return;
      let proxy;
      if(m.isSkinnedMesh){
        const masked=occluder.clone();masked.map=m.material.map;masked.alphaTest=m.material.alphaTest;
        proxy=new T.SkinnedMesh(m.geometry,masked);proxy.skeleton=m.skeleton;
        proxy.bindMatrix.copy(m.bindMatrix);proxy.frustumCulled=false;
      }else proxy=new T.Mesh(m.geometry,m.customDepthMaterial??occluder);
      proxy.matrixAutoUpdate=false;proxy.matrixWorldAutoUpdate=false;
      sources.push([proxy,m]);shadowScene.add(proxy);
    });
  }
  for(const g of actors)receive(g.mesh.material,uniforms);
  // Only the marble at the window needs the small-scale leaf shadows.
  for(const m of table.children)if(m.name.endsWith(' / heroTop')||m.name.endsWith(' / ceramic')){
    const material=m.material.clone();
    material.customProgramCacheKey=m.material.customProgramCacheKey.bind(m.material);
    material.onBeforeCompile=m.material.onBeforeCompile;
    m.material=material;receive(material,uniforms,true);
  }
  const center=V(),dir=V();
  return (renderer,sunDir,distance)=>{
    uniforms.closeFade.value=1-smooth(3.2,5.8,distance);
    if(uniforms.closeFade.value===0||!sunDir||sunDir.lengthSq()<.001)return;
    for(const g of actors)g.root.updateWorldMatrix(true,true);
    table.updateWorldMatrix(true,true);
    for(const [proxy,m] of sources){
      proxy.matrixWorld.copy(m.matrixWorld);
      if(m.isSkinnedMesh)proxy.bindMatrixInverse.copy(m.matrixWorld).invert();
    }
    center.set(-.203,1.36,.129).applyMatrix4(root.matrixWorld);
    camera.position.copy(center).addScaledVector(dir.copy(sunDir).normalize(),4.8);
    camera.lookAt(center);camera.updateMatrixWorld();
    uniforms.closeProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.render(shadowScene,camera);
    }finally{renderer.setRenderTarget(old)}
  };
}
