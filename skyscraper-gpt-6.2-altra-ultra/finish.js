import * as THREE from './vendor/three.module.js';

// Reconstruct local geometry from the depth buffer so small beams, workers and
// machinery shade nearby surfaces even when they are in diffuse skylight.
export function createFinish(renderer) {
  const buffer=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
  });
  const material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
    uniforms:{colorMap:{value:buffer.texture},depthMap:{value:buffer.depthTexture},
      pixel:{value:new THREE.Vector2()},orthoSize:{value:new THREE.Vector2()},clip:{value:new THREE.Vector2()}},
    vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUV;
      uniform sampler2D colorMap,depthMap;
      uniform vec2 pixel,orthoSize,clip;
      vec3 point(vec2 uv){float z=texture2D(depthMap,uv).r;return vec3((uv-.5)*orthoSize,-mix(clip.x,clip.y,z));}
      void main(){
        vec4 source=texture2D(colorMap,vUV);
        vec3 p=point(vUV);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        float occlusion=0.;
        if(p.z>-clip.y+.5){
          float spin=.48+.17*sin(p.x*2.+p.y*1.7);
          for(int i=0;i<20;i++){
            float k=(float(i)+.5)/20.;
            float a=float(i)*2.399963+spin;
            float reach=.09+1.45*k*k;
            vec2 uv=vUV+vec2(cos(a),sin(a))*reach/orthoSize;
            vec3 stepTo=point(uv)-p;float d=length(stepTo);
            float facing=max(dot(stepTo,normal)-.038,0.)/max(d,.02);
            occlusion+=facing*(1.-smoothstep(.12,reach*2.7+.1,d));
          }
        }
        vec3 linearColor=source.rgb/max(.001,source.a);
        linearColor*=1.-min(.52,occlusion*.105);
        // A narrow lens halo softens only genuine HDR highlights.
        vec3 halo=vec3(0.);
        if(p.z>-clip.y+.5)for(int j=0;j<8;j++){
          float angle=float(j)*2.39996;vec2 d=vec2(cos(angle),sin(angle))*(1.5+float(j)*.57)*pixel;
          vec3 bright=texture2D(colorMap,vUV+d).rgb;
          halo+=max(bright-vec3(1.16),vec3(0.));
        }
        gl_FragColor=vec4(linearColor+halo*.012,source.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=source.a;
      }`
  });
  const scene=new THREE.Scene();scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
  const camera=new THREE.Camera();
  return (world,view)=>{
    const w=renderer.domElement.width,h=renderer.domElement.height;
    if(buffer.width!==w||buffer.height!==h)buffer.setSize(w,h);
    material.uniforms.pixel.value.set(1/w,1/h);
    material.uniforms.orthoSize.value.set(view.right-view.left,view.top-view.bottom);
    material.uniforms.clip.value.set(view.near,view.far);
    renderer.setRenderTarget(buffer);renderer.render(world,view);
    renderer.setRenderTarget(null);renderer.render(scene,camera);
  };
}
