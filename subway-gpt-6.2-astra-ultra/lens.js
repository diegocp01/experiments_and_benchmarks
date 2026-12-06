import * as T from 'three'

// Linear HDR pyramid for halation. Reconstruct nearby geometry from the
// resolved depth buffer for contact shading without a second geometry pass.
export function lens(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const main = new T.WebGLRenderTarget(1, 1, { type, samples: Math.min(4, renderer.capabilities.maxSamples) })
  main.depthTexture = new T.DepthTexture(1, 1)
  const mips = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false }))
  const ortho = new T.Camera()
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2))
  screen.frustumCulled = false
  function filter(uniforms, fragmentShader) {
    return new T.ShaderMaterial({
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st; void main(){ st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 st;\n' + fragmentShader
    })
  }
  const down = filter(
    { inputMap: null, threshold: 1, stepSize: new T.Vector2() },
    `
    uniform sampler2D inputMap;
    uniform float threshold;
    uniform vec2 stepSize;
    vec3 sampleLight(vec2 uv){
      vec3 c=clamp(texture2D(inputMap,uv).rgb,vec3(0.),vec3(18.));
      return c*max(0.,1.-threshold/max(.0001,max(c.r,max(c.g,c.b))));
    }
    void main(){
      vec2 x=stepSize*vec2(1.,0.), y=stepSize*vec2(0.,1.);
      vec3 c=sampleLight(st)*4.+sampleLight(st+x+y)+sampleLight(st+x-y)+sampleLight(st-x+y)+sampleLight(st-x-y);
      gl_FragColor=vec4(c*.125,1.);
    }`
  )
  const compose = filter(
    {
      hdr: main.texture,
      depth: main.depthTexture,
      light: mips.map((m) => m.texture),
      proj: null,
      aspect: 1,
      world: null
    },
    `
    uniform sampler2D hdr,depth,light[5];
    uniform mat4 proj,world;
    uniform float aspect;
    vec3 positionAt(vec2 uv) {
      vec4 v=proj*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
      return v.xyz/v.w;
    }
    float ao(float phi,vec3 p,vec3 normal) {
      vec2 size=1./(-2.*p.z*vec2(proj[0].x,proj[1].y));
      vec2 dir=vec2(cos(phi),sin(phi));
      float obscured=0.;
      for(int i=0;i<20;i++){
        dir=mat2(-.737,.675,-.675,-.737)*dir;
        float radius=(.5+float(i))/20.;
        vec3 d=positionAt(st+dir*size*(.045+1.95*radius*radius))-p;
        float l=length(d);
        obscured+=max(0.,(dot(normal,d)-.014)/(l+.001)-.06)*max(0.,1.-l*.34);
      }
      return max(.19,1.-obscured*.177);
    }
    // Trace a short, rough reflection only on the exposed polished tile floors.
    vec3 polished(vec3 p,vec3 normal,vec3 c,float noise) {
      vec3 up=vec3(world[0].y,world[1].y,world[2].y);
      float y=dot(up,p)+world[3].y;
      if(min(abs(y+5.1),min(abs(y+10.30),abs(y+15.95)))>.014 || dot(up,normal)<.94)return c;
      vec3 incident=normalize(p);
      vec3 ray=reflect(incident,up);
      float weight=.115+.42*pow(1.-abs(dot(up,incident)),3.);
      vec2 viewSize=vec2(proj[0].x,proj[1].y);
      float len=.06+noise*.045;
      for(int i=0;i<22;i++) {
        vec3 samplePos=p+ray*len;
        vec2 uv=.5+.5*(-samplePos.xy/samplePos.z-proj[3].xy)/viewSize;
        vec3 actual=positionAt(uv);
        if(actual.z>samplePos.z&&actual.z<samplePos.z+.45+len*.22 && dot(up,actual-p)>.045){
          vec2 blur=vec2(0.,len*.023/(-p.z*viewSize.y));
          vec3 reflected=.4*texture2D(hdr,uv).rgb+.3*(texture2D(hdr,uv+blur).rgb+texture2D(hdr,uv-blur).rgb);
          return mix(c,min(vec3(1.7),reflected),weight*max(0.,1.-len*.1));
        }
        len=len*1.15+.055;
      }
      return c;
    }
    vec3 film(vec3 x){
      x=max(vec3(0.),x-.002);
      return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
    }
    // Keep the action sharp, with a gentle optical falloff toward the
    // furthest roofs and the nearest corners of the miniature.
    vec4 defocus(float d) {
      vec2 r=vec2(1./aspect,1.) * .00079*smoothstep(13.,32.,abs(d-111.));
      vec4 c=texture2D(hdr,st);
      if(r.y>.00008) {
        vec2 angle=vec2(1.,0.);
        c*=.28;
        for(int i=0;i<6;i++){
          c+=.12*texture2D(hdr,st+r*angle);
          angle=mat2(.5,.866,-.866,.5)*angle;
        }
      }
      return c;
    }
    void main(){
      vec2 ndc=(st-.5)*2.;
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 p=positionAt(st);
      vec4 sampleColor=defocus(-p.z);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      float cavity=1.;
      if(p.z > -200.) {
        cavity=ao(noise*6.283,p,normal);
        sampleColor.rgb=polished(p,normal,sampleColor.rgb,noise);
      }
      vec3 glow=vec3(0.);
      #pragma unroll_loop_start
      for (int i = 0; i < 5; i++) {
        glow+=texture2D(light[i],st).rgb*(.106-.002*float(UNROLLED_LOOP_INDEX));
      }
      #pragma unroll_loop_end
      vec2 q=ndc*vec2(max(1.,aspect*.73),1.);
      vec3 bg=vec3(.010,.014,.024)+vec3(.031,.053,.084)*exp(-1.8*dot(q,q));
      vec3 color=bg*max(0.,1.-sampleColor.a)+sampleColor.rgb*cavity+glow;
      color*=1.-.13*dot(ndc,ndc);
      gl_FragColor=vec4(film(color),1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(noise-.5)*.009;
    }`
  )
  function draw(material, target) {
    renderer.setRenderTarget(target)
    screen.material = material
    renderer.render(screen, ortho)
  }
  return {
    resize(w, h) {
      main.setSize(w, h)
      for (const target of mips) {
        w = Math.max(1, Math.floor(w / 2))
        h = Math.max(1, Math.floor(h / 2))
        target.setSize(w, h)
      }
    },
    render(scene, camera) {
      renderer.setRenderTarget(main)
      renderer.render(scene, camera)
      let prev = main
      for (const target of mips) {
        down.uniforms.inputMap.value = prev.texture
        down.uniforms.threshold.value = prev === main ? (hdr ? 0.8 : 0.6) : 0
        down.uniforms.stepSize.value.set(1.32 / prev.width, 1.32 / prev.height)
        draw(down, target)
        prev = target
      }
      compose.uniforms.proj.value = camera.projectionMatrixInverse
      compose.uniforms.world.value = camera.matrixWorld
      compose.uniforms.aspect.value = camera.aspect
      draw(compose, null)
    }
  }
}
