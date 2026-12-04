import * as THREE from 'three';
import {WebGLPathTracer} from 'three-gpu-pathtracer';

// The photographic side is path traced: every pixel averages many light paths through the real
// geometry, with a pinhole lens so nothing is out of focus. The only finishing is a faint lens veil
// around the brightest highlights and a light capture sharpen.
export function createTracer(renderer,camera,scene){
 const tracer=new WebGLPathTracer(renderer);
 tracer.renderToCanvas=false;tracer.rasterizeScene=false;tracer.renderDelay=0;tracer.fadeDuration=0;tracer.minSamples=1;
 tracer.bounces=10;tracer.transmissiveBounces=14;tracer.filterGlossyFactor=.35;tracer.multipleImportanceSampling=true;
 tracer.textureSize.set(2048,2048);tracer.tiles.set(2,2);
 tracer.setScene(scene,camera);
 return tracer;
}

// Develops a linear HDR picture from the path tracer.
export function createDarkroom(renderer){
 const hdr={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false};
 const bloomTargets=[0,1,2].map(()=>[new THREE.WebGLRenderTarget(1,1,hdr),new THREE.WebGLRenderTarget(1,1,hdr)]);
 const finalTarget=new THREE.WebGLRenderTarget(1,1,hdr);
 const fsCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsScene=new THREE.Scene();
 const fsQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));fsQuad.frustumCulled=false;fsScene.add(fsQuad);
 const FS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const pass=(fragmentShader,uniforms={})=>new THREE.ShaderMaterial({vertexShader:FS,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false});
 const copy=pass(`uniform sampler2D uTex;varying vec2 vUv;void main(){gl_FragColor=texture2D(uTex,vUv);}`,{uTex:{value:null}});
 const bright=pass(`uniform sampler2D uTex;uniform vec2 uPixel;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++)c+=min(texture2D(uTex,vUv+(vec2(x,y)-.5)*uPixel).rgb,vec3(14.));c/=16.;float l=max(max(c.r,c.g),c.b);gl_FragColor=vec4(c*smoothstep(1.6,4.,l),1.);}`,{uTex:{value:null},uPixel:{value:new THREE.Vector2()}});
 const blur=pass(`uniform sampler2D uTex;uniform vec2 uStep;varying vec2 vUv;void main(){vec3 c=texture2D(uTex,vUv).rgb*.227;for(int i=1;i<=4;i++){float f=float(i);float w=.227*exp(-f*f/5.);c+=(texture2D(uTex,vUv+uStep*f).rgb+texture2D(uTex,vUv-uStep*f).rgb)*w;}gl_FragColor=vec4(c,1.);}`,{uTex:{value:null},uStep:{value:new THREE.Vector2()}});
 const finish=pass(`uniform sampler2D uTex,uBloom0,uBloom1,uBloom2;uniform vec2 uPixel;varying vec2 vUv;
  vec3 at(vec2 o){return min(texture2D(uTex,vUv+o*uPixel).rgb,vec3(30.));}
  void main(){vec3 c=at(vec2(0.)),edge=(at(vec2(1.,0.))+at(vec2(-1.,0.))+at(vec2(0.,1.))+at(vec2(0.,-1.)))*.25;
   vec3 lc=log(c+.002),le=log(edge+.002);c=exp(lc+(lc-le)*.3)-.002;
   c=max(c,vec3(0.))+texture2D(uBloom0,vUv).rgb*.035+texture2D(uBloom1,vUv).rgb*.03+texture2D(uBloom2,vUv).rgb*.02;gl_FragColor=vec4(c,1.);}`,{uTex:{value:null},uPixel:{value:new THREE.Vector2()},uBloom0:{value:bloomTargets[0][0].texture},uBloom1:{value:bloomTargets[1][0].texture},uBloom2:{value:bloomTargets[2][0].texture}});
 const run=(material,target)=>{fsQuad.material=material;renderer.setRenderTarget(target);renderer.render(fsScene,fsCamera);};

 function resize(width,height){
  finalTarget.setSize(width,height);
  bloomTargets.forEach((pair,i)=>{const s=4*2**i;for(const t of pair)t.setSize(Math.ceil(width/s),Math.ceil(height/s));});
  finish.uniforms.uPixel.value.set(1/width,1/height);bright.uniforms.uPixel.value.set(1/width,1/height);
 }
 function develop(source){
  const previous=renderer.autoClear;renderer.autoClear=false;
  bright.uniforms.uTex.value=source;run(bright,bloomTargets[0][0]);
  bloomTargets.forEach((pair,i)=>{
   if(i>0){copy.uniforms.uTex.value=bloomTargets[i-1][0].texture;run(copy,pair[0]);}
   for(const [from,to,x,y] of [[pair[0],pair[1],1/pair[0].width,0],[pair[1],pair[0],0,1/pair[0].height]]){blur.uniforms.uTex.value=from.texture;blur.uniforms.uStep.value.set(x,y);run(blur,to);}
  });
  finish.uniforms.uTex.value=source;run(finish,finalTarget);
  renderer.setRenderTarget(null);renderer.autoClear=previous;
 }
 return {resize,develop,texture:finalTarget.texture};
}
