import * as T from 'three';

// Common photometric response, evaluated in the scene materials so we can
// keep MSAA and render directly to the browser framebuffer in a single pass.
export function film(scene,renderer){
  const frame={value:new T.Vector2()};
  const response=`
    vec2 lensUV=gl_FragCoord.xy/filmFrame-.5;
    float radius2=dot(lensUV,lensUV);
    float falloff=1.-.51*radius2-.26*radius2*radius2;
    vec3 rgb=gl_FragColor.rgb;
    float luminance=dot(rgb,vec3(.2126,.7152,.0722));
    rgb=mix(vec3(luminance),rgb,1.09);
    rgb=max(rgb,0.)*falloff;
    rgb=rgb*(.82+1.04*rgb)/(.938+.985*rgb);
    float highlights=smoothstep(.22,.97,luminance);
    rgb*=vec3(.986,1.012,1.06)+vec3(.19,.06,-.026)*highlights;
    rgb+=vec3(.001,.0026,.004);
    gl_FragColor.rgb=mix(rgb,.76+.24*(1.-exp(-max(vec3(0.),rgb-.76)*4.16)),step(vec3(.76),rgb));
    #include <colorspace_fragment>
  `;
  const mats=new Set();
  scene.traverse(obj=>{if(obj.isMesh)mats.add(obj.material)});
  for(const material of mats){
    material.onBeforeCompile=shader=>{
      shader.uniforms.filmFrame=frame;
      shader.fragmentShader='uniform vec2 filmFrame;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>',response);
    }
  }
  return ()=>renderer.getDrawingBufferSize(frame.value);
}
