import * as THREE from 'three';

const smoother=(a,b,x)=>{
  const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return v*v*(3-2*v);
};

function runoffMap(){
  // Water collects in shallow, elongated depressions in the wearing course.
  // Store the mask once in field coordinates to keep dry turf and shoulders exact.
  const w=768,h=320,pixels=new Uint8Array(w*h*4);
  const tile=new Float32Array(256*256);
  let random=24063127;
  for(let i=0;i<tile.length;i++){
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    tile[i]=random/4294967296;
  }
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),sx=smoother(0,1,x-i),sy=smoother(0,1,y-j);
    const corner=(a,b)=>tile[(a&255)+256*(b&255)];
    const a=corner(i,j)*(1-sx)+corner(i+1,j)*sx;
    const b=corner(i,j+1)*(1-sx)+corner(i+1,j+1)*sx;
    return a+(b-a)*sy;
  }
  function rect(x,z,left,right,back,front){
    return smoother(0,1.25,Math.min(x-left,right-x,z-back,front-z));
  }
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const x=500*(col+.5)/w-250,z=105-210*(row+.5)/h,k=4*(row*w+col);
    const runway=rect(x,z,-235,235,-77.7,-50.3);
    const apron=Math.max(rect(x,z,-227,155,-21.5,36.9),rect(x,z,-240,-128,4.5,70.8));
    const taxi=rect(x,z,-241,233,-35.7,-16.3);
    const pavement=Math.max(runway,apron,taxi*.92);
    if(pavement>0){
      const basin=noise(x*.045+7,z*.074+98)*.49+noise(x*.099+26,z*.23)*.34+noise(x*.23,z*.77+55)*.17;
      const gate=Math.max(...[-80,-17,46].map(g=>Math.exp(-((x-g)**2/300+(z-7)**2/186))));
      const water=smoother(.43,.70,basin+.12*gate+.024*runway)*pavement;
      pixels[k]=Math.round(water*240);
      pixels[k+1]=Math.round(255*noise(x*.30+1,z*.58+98));
      pixels[k+2]=Math.round(255*noise(x*.24+79,z*.52));
    }
    pixels[k+3]=255;
  }
  const tex=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat);
  tex.colorSpace=THREE.NoColorSpace;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Reflection geometry is sampled in the existing PBR pavement shader so the
// runway paint, expansion joints, shadow reception and dry grass stay intact.
export function createReflections(renderer,scene,camera){
  const hiddenDuringCapture=[],shadowLights=[];
  let surface=null;
  scene.traverse(o=>{
    if(o.isLight && o.castShadow && o.shadow)shadowLights.push(o);
    const m=o.material;
    if(o.isMesh && m?.isMeshStandardMaterial &&
      (m.name==='Airfield pavement' || (m.map?.image?.width===4096 && m.roughnessMap && m.emissiveMap))){
      surface=m;hiddenDuringCapture.push(o);
    } else if(o.name==='Below grade • baggage handling')hiddenDuringCapture.push(o);
  });
  if(!surface)return ()=>{};
  const runoff=runoffMap();
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const reflection=new THREE.WebGLRenderTarget(2,2,{
    type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,
    colorSpace:THREE.LinearSRGBColorSpace,depthBuffer:true,stencilBuffer:false,
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter
  });
  const matrix=new THREE.Matrix4(),enabled={value:0};
  const prevCompile=surface.onBeforeCompile,prevKey=surface.customProgramCacheKey.bind(surface);
  const originalKey=prevKey();
  surface.onBeforeCompile=function(shader,renderer){
    prevCompile.call(this,shader,renderer);
    Object.assign(shader.uniforms,{
      mirrorImage:{value:reflection.texture},mirrorMatrix:{value:matrix},
      runwayWater:{value:runoff},mirrorActive:enabled
    });
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      uniform mat4 mirrorMatrix;
      varying vec4 reflectedPosition;
      varying vec3 apronPosition;`).replace('#include <project_vertex>',`#include <project_vertex>
      apronPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      reflectedPosition=mirrorMatrix*vec4(apronPosition,1.);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 reflectedPosition;
      varying vec3 apronPosition;
      uniform sampler2D runwayWater, mirrorImage;
      uniform float mirrorActive;`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 surfaceWater=texture2D(runwayWater,vec2((apronPosition.x+250.)/500.,(105.-apronPosition.z)/210.)).rgb;
      float damp=surfaceWater.r;
      diffuseColor.rgb*=1.-.19*damp;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.22+.12*surfaceWater.g),damp*.81);`)
    .replace('#include <opaque_fragment>',`
      if(mirrorActive>.5 && damp>.006 && reflectedPosition.w>0.){
        vec2 mirrorUV=reflectedPosition.xy/reflectedPosition.w;
        float cosEye=clamp(normalize(cameraPosition-apronPosition).y,0.,1.);
        float edge=smoothstep(0.,.028,min(min(mirrorUV.x,1.-mirrorUV.x),min(mirrorUV.y,1.-mirrorUV.y)));
        // A shallow film follows the underlying aggregate rather than forming
        // wind waves. Only a fraction of a low-resolution reflection texel shifts.
        mirrorUV+=(surfaceWater.gb-.5)*.0012*(1.-damp*.55);
        float lod=.42+1.4*(1.-damp)+.70*cosEye+.36*surfaceWater.b;
        vec4 reflected=textureLod(mirrorImage,mirrorUV,lod);
        float fresnel=.045+.955*pow(1.-cosEye,4.);
        float amount=edge*damp*(.082+.86*fresnel);
        outgoingLight=outgoingLight*(1.-amount*reflected.a)+amount*reflected.rgb;
      }
      #include <opaque_fragment>`);
  };
  surface.customProgramCacheKey=()=>originalKey+'-meridian-wet-pavement-1';
  surface.needsUpdate=true;
  const reflectedCamera=new THREE.PerspectiveCamera();
  const planeY=.006,normal=new THREE.Vector3(0,1,0),point=new THREE.Vector3(0,planeY,0);
  const realPos=new THREE.Vector3(),look=new THREE.Vector3(),dir=new THREE.Vector3();
  const clip=new THREE.Plane(),cp=new THREE.Vector4(),q=new THREE.Vector4(),size=new THREE.Vector2();
  const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const frustum=new THREE.Frustum(),vp=new THREE.Matrix4();
  const pavementBounds=new THREE.Box3(new THREE.Vector3(-243,-.1,-80),new THREE.Vector3(235,.2,70));
  const lastPos=new THREE.Vector3(1e4,1e4,1e4),lastDir=new THREE.Vector3();
  const oldColor=new THREE.Color();
  let lastCapture=-1e9,lastSceneTime=NaN,lastHour=NaN,lastLight=NaN,lastAspect=0;
  function update(t,localHour){
    // The first beauty frame creates the comparison-depth textures. Sampling
    // their regular-color placeholders before allocation is invalid in WebGL.
    if(renderer.shadowMap.enabled && shadowLights.some(l=>!l.shadow.map)){enabled.value=0;return;}
    const now=performance.now()*.001;
    camera.updateWorldMatrix(true,false);realPos.setFromMatrixPosition(camera.matrixWorld);
    if(realPos.y<planeY+1){enabled.value=0;return;}
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!frustum.setFromProjectionMatrix(vp).intersectsBox(pavementBounds)){enabled.value=0;return;}
    camera.getWorldDirection(dir);
    const jumped=lastPos.distanceToSquared(realPos)>110 || dir.dot(lastDir)<.978 || lastAspect!==camera.aspect ||
      Math.abs(lastLight-surface.emissiveIntensity)>.15 || Math.abs(t-lastSceneTime)>1;
    const moved=lastPos.distanceToSquared(realPos)>.00002 || dir.dot(lastDir)<.9999995;
    if(enabled.value && !jumped && (now-lastCapture<.105 ||
      (!moved && t===lastSceneTime && localHour===lastHour && Math.abs(lastLight-surface.emissiveIntensity)<.002)))return;
    renderer.getSize(size);
    const maxDim=size.x<720?352:512;
    const aspect=Math.max(.1,camera.aspect);
    const w=Math.max(48,Math.round(maxDim*Math.min(1,aspect))),h=Math.max(48,Math.round(maxDim*Math.min(1,1/aspect)));
    if(w!==reflection.width || h!==reflection.height)reflection.setSize(w,h);
    reflectedCamera.position.copy(realPos);reflectedCamera.position.y=2*planeY-realPos.y;
    look.copy(dir).reflect(normal).add(reflectedCamera.position);
    reflectedCamera.up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(normal);
    reflectedCamera.lookAt(look);reflectedCamera.near=camera.near;reflectedCamera.far=camera.far;
    reflectedCamera.projectionMatrix.copy(camera.projectionMatrix);reflectedCamera.layers.mask=camera.layers.mask;
    reflectedCamera.updateMatrixWorld(true);
    matrix.copy(bias).multiply(reflectedCamera.projectionMatrix).multiply(reflectedCamera.matrixWorldInverse);
    // Lengyel's oblique near plane excludes the soil, terminal basement and
    // everything else below the reflecting surface from the mirrored camera.
    clip.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(reflectedCamera.matrixWorldInverse);
    cp.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const e=reflectedCamera.projectionMatrix.elements;
    q.set((Math.sign(cp.x)+e[8])/e[0],(Math.sign(cp.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const divisor=cp.dot(q);
    if(Math.abs(divisor)<.000001){enabled.value=0;return;}
    cp.multiplyScalar(2/divisor);e[2]=cp.x;e[6]=cp.y;e[10]=cp.z+1-.0003;e[14]=cp.w;
    reflectedCamera.projectionMatrixInverse.copy(reflectedCamera.projectionMatrix).invert();
    const originalTarget=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(oldColor);
    const auto=renderer.shadowMap.autoUpdate,updateShadows=renderer.shadowMap.needsUpdate,xr=renderer.xr.enabled;
    const visible=hiddenDuringCapture.map(o=>o.visible);
    try {
      hiddenDuringCapture.forEach(o=>{o.visible=false;});
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.xr.enabled=false;
      renderer.setClearColor(0x000000,0);
      renderer.setRenderTarget(reflection);renderer.clear();renderer.render(scene,reflectedCamera);
    } finally {
      hiddenDuringCapture.forEach((o,i)=>{o.visible=visible[i];});
      renderer.setRenderTarget(originalTarget);renderer.setClearColor(oldColor,alpha);
      renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=updateShadows;renderer.xr.enabled=xr;
    }
    enabled.value=1;lastCapture=now;lastSceneTime=t;lastHour=localHour;lastLight=surface.emissiveIntensity;
    lastPos.copy(realPos);lastDir.copy(dir);lastAspect=camera.aspect;
  }
  update.dispose=()=>{
    surface.onBeforeCompile=prevCompile;surface.customProgramCacheKey=prevKey;surface.needsUpdate=true;
    runoff.dispose();reflection.dispose();
  };
  return update;
}
