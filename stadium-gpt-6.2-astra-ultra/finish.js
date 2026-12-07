// One depth buffer supplies contact shade at two architectural scales. Every sample is
// reconstructed in view space, so the radius stays measured in metres while zooming.
export function photographicFinish(T, renderer, camera) {
  const depth = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
  const color = new T.WebGLRenderTarget(1, 1, {
    type,
    format: T.RGBAFormat,
    depthTexture: depth,
    depthBuffer: true,
    samples: Math.min(4, renderer.capabilities.maxSamples)
  });
  const screen = new T.Scene(),
    quadCamera = new T.Camera();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uniforms = {
    image: { value: color.texture },
    zMap: { value: depth },
    pixel: { value: new T.Vector2() },
    invProj: { value: camera.projectionMatrixInverse },
    proj: { value: camera.projectionMatrix },
    strength: { value: 1 },
    focus: { value: 280 },
    photoScale: { value: 1 }
  };
  const pass = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    blending: T.NoBlending,
    vertexShader: `varying vec2 uvScreen;void main(){uvScreen=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D image,zMap;uniform mat4 invProj,proj;uniform vec2 pixel;uniform float strength,focus,photoScale;
      varying vec2 uvScreen;
      vec3 unproject(vec2 uv,float z){vec4 pt=invProj*vec4(uv*2.-1.,z*2.-1.,1.);return pt.xyz/pt.w;}
      vec3 positionAt(vec2 uv){return unproject(uv,texture2D(zMap,uv).r);}
      float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){
        vec4 sceneColor=texture2D(image,uvScreen);
        float z=texture2D(zMap,uvScreen).r;
        if(z<.999995 && sceneColor.a>.98){
          vec3 p=unproject(uvScreen,z);
          // A restrained finite aperture softens the nearest and most distant details.
          float coc=clamp((abs(1.-focus/(-p.z))-.065)*3.2,0.,1.85)*photoScale;
          if(coc>.12){
            vec3 sum=sceneColor.rgb;float total=1.;
            for(int j=0;j<7;j++){
              float a=float(j)*.897598;
              vec2 coord=uvScreen+pixel*coc*vec2(cos(a),sin(a));
              vec4 sampleColor=texture2D(image,coord);
              float weight=sampleColor.a*smoothstep(.0,.28,1.-min(1.,abs(positionAt(coord).z-p.z)/11.));
              sum+=sampleColor.rgb*weight;total+=weight;
            }
            sceneColor.rgb=sum/total;
          }
          vec3 left=p-positionAt(uvScreen-vec2(pixel.x,0.)),right=positionAt(uvScreen+vec2(pixel.x,0.))-p;
          vec3 down=p-positionAt(uvScreen-vec2(0.,pixel.y)),up=positionAt(uvScreen+vec2(0.,pixel.y))-p;
          vec3 n=normalize(cross(abs(left.z)<abs(right.z)?left:right,abs(down.z)<abs(up.z)?down:up));
          float angle=hash(gl_FragCoord.xy)*6.28318,ao=0.;
          for(int i=0;i<16;i++){
            float k=(float(i)+.7)/16.;
            float radius=mix(.32,4.9,k*k);
            float a=angle+float(i)*2.399963;
            vec2 uv=uvScreen+vec2(proj[0][0],proj[1][1])*.5*radius/(-p.z)*vec2(cos(a),sin(a));
            vec3 d=positionAt(uv)-p;float l=max(length(d),.001);
            ao+=max(0.,dot(n,d)/l-.095)*(1.-smoothstep(.2,6.5,l));
          }
          float contact=clamp(1.-ao/16.*strength,.47,1.);
          sceneColor.rgb*=contact;
        }
        gl_FragColor=sceneColor;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad = new T.Mesh(geometry, pass);
  quad.frustumCulled = false;
  screen.add(quad);
  const extent = new T.Vector2();
  return {
    resize() {
      renderer.getDrawingBufferSize(extent);
      color.setSize(extent.x, extent.y);
      uniforms.pixel.value.set(1 / extent.x, 1 / extent.y);
    },
    draw(scene, night) {
      uniforms.focus.value = camera.focus;
      uniforms.photoScale.value = extent.y / 960;
      uniforms.strength.value = 2.35 - night * 0.45;
      renderer.setRenderTarget(color);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, quadCamera);
    }
  };
}
