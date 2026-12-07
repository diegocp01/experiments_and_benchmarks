import {createBottle} from './bottle.js';
const fullVert='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makeOptics(T,renderer,scene,camera,room,exterior) {
  const quadCamera=new T.Camera(),geom=new T.PlaneGeometry(2,2);
  const target=(depth=false)=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const world=target(true),film=target();world.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  world.samples=Math.min(4,renderer.capabilities.maxSamples);
  const lens=new T.Scene(),glass=createBottle(T,scene,lens,room,world.texture,world.depthTexture,exterior);
  function pass(frag,uniforms) {
    const s=new T.Scene(),m=new T.ShaderMaterial({vertexShader:fullVert,fragmentShader:frag,uniforms,depthWrite:false,depthTest:false});
    const quad=new T.Mesh(geom,m);quad.frustumCulled=false;s.add(quad);return {s,m,u:uniforms};
  }
  const copy=pass('varying vec2 vUv;uniform sampler2D tex;void main(){gl_FragColor=vec4(texture2D(tex,vUv).rgb,0.);}',{tex:{value:world.texture}});
  const blur=pass(`varying vec2 vUv;uniform sampler2D tex;uniform vec2 dx;
    void main(){vec3 c=texture2D(tex,vUv).rgb*.24;
      c+=texture2D(tex,vUv+dx*vec2(1.,1.)).rgb*.14;
      c+=texture2D(tex,vUv+dx*vec2(1.,-1.)).rgb*.14;
      c+=texture2D(tex,vUv+dx*vec2(-1.,1.)).rgb*.14;
      c+=texture2D(tex,vUv-dx).rgb*.14;
      c+=texture2D(tex,vUv+dx*vec2(2.,0.)).rgb*.05;
      c+=texture2D(tex,vUv-dx*vec2(2.,0.)).rgb*.05;
      c+=texture2D(tex,vUv+dx*vec2(0.,2.)).rgb*.05;
      c+=texture2D(tex,vUv-dx*vec2(0.,2.)).rgb*.05;
      gl_FragColor=vec4(c,1.);}`,{tex:{value:null},dx:{value:new T.Vector2()}});
  const small=[target(),target(),target()];
  const final=pass(`varying vec2 vUv;uniform sampler2D tex,b1,b2,b3,depthTex;uniform float focus,nearClip,farClip;uniform vec2 size;
    float filmLuma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
    vec3 bloom(vec3 x){return x*smoothstep(.52,1.6,filmLuma(x));}
    void main(){
      vec4 source=texture2D(tex,vUv);vec3 c=source.rgb;
      vec3 a=texture2D(b1,vUv).rgb,b=texture2D(b2,vUv).rgb,d=texture2D(b3,vUv).rgb;
      float z=texture2D(depthTex,vUv).r;
      float distance=nearClip*farClip/(farClip-z*(farClip-nearClip));
      float coc=smoothstep(3.5,10.,distance-focus)*(1.-source.a);
      c=mix(c,a,coc*.84);
      c+=bloom(a)*.065+bloom(b)*.082+bloom(d)*.09;
      vec2 xy=vUv*2.-1.;float vig=1.-.16*dot(xy,xy);c*=max(.61,vig);
      c*=1.07;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
      c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
      float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
      gl_FragColor=vec4(c+noise*.0045,1.);
    }`,{tex:{value:film.texture},b1:{value:small[0].texture},b2:{value:small[1].texture},b3:{value:small[2].texture},depthTex:{value:world.depthTexture},nearClip:{value:camera.near},farClip:{value:camera.far},focus:{value:12},size:{value:new T.Vector2()}});
  renderer.autoClear=false;
  function resize(w,h) {
    world.setSize(w,h);film.setSize(w,h);glass.resolution.value.set(w,h);final.u.size.value.set(w,h);
    for(let i=0;i<3;i++){const div=[3,8,19][i];small[i].setSize(Math.max(1,Math.ceil(w/div)),Math.max(1,Math.ceil(h/div)));}
  }
  function draw(flash,focus,phase=0) {
    renderer.setRenderTarget(world);renderer.clear();renderer.render(scene,camera);
    renderer.setRenderTarget(film);renderer.render(copy.s,quadCamera);glass.flash.value=flash;glass.phase.value=phase;renderer.render(lens,camera);
    let src=film;for(const dest of small) {
      blur.u.tex.value=src.texture;blur.u.dx.value.set(1.5/src.width,1.5/src.height);
      renderer.setRenderTarget(dest);renderer.render(blur.s,quadCamera);src=dest;
    }
    final.u.focus.value=focus;renderer.setRenderTarget(null);renderer.render(final.s,quadCamera);
  }
  return {resize,draw};
}
