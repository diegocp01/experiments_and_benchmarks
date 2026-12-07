import * as T from './vendor/three.module.min.js';

const vertex=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const makeMat=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthWrite:false,depthTest:false});
function target(w,h,depth=false){
  return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:depth,stencilBuffer:false});
}
export function makeOptics(renderer,scene,camera) {
  const hdr=target(1,1,true), levels=Array.from({length:4},()=>target(1,1));
  hdr.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  hdr.samples=Math.min(4,renderer.capabilities.maxSamples);
  const screen=new T.Scene(),ortho=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2));
  screen.add(quad);quad.frustumCulled=false;
  const down=makeMat({source:{value:null},px:{value:new T.Vector2()},first:{value:1}},`
  varying vec2 vUv;uniform sampler2D source;uniform vec2 px;uniform float first;
  void main(){
    vec3 c=texture2D(source,vUv).rgb*.20;
    c+=(texture2D(source,vUv+px*vec2(-1.3,-1.3)).rgb+texture2D(source,vUv+px*vec2(1.3,-1.3)).rgb+
        texture2D(source,vUv+px*vec2(-1.3,1.3)).rgb+texture2D(source,vUv+px*vec2(1.3,1.3)).rgb)*.134;
    c+=(texture2D(source,vUv+px*vec2(-2.5,0)).rgb+texture2D(source,vUv+px*vec2(2.5,0)).rgb+
        texture2D(source,vUv+px*vec2(0,-2.5)).rgb+texture2D(source,vUv+px*vec2(0,2.5)).rgb)*.066;
    float br=max(max(c.r,c.g),c.b);
    gl_FragColor=vec4(c*mix(1.,smoothstep(.88,2.5,br),first),1.);
  }`);
  const uniforms={
    source:{value:hdr.texture},depths:{value:hdr.depthTexture},px:{value:new T.Vector2()},
    invProj:{value:camera.projectionMatrixInverse},proj:{value:camera.projectionMatrix},
    bloom0:{value:levels[0].texture},bloom1:{value:levels[1].texture},bloom2:{value:levels[2].texture},bloom3:{value:levels[3].texture}
  };
  const finish=makeMat(uniforms,`
    varying vec2 vUv;
    uniform sampler2D source,depths,bloom0,bloom1,bloom2,bloom3;
    uniform vec2 px;uniform mat4 invProj,proj;
    vec3 unproject(vec2 uv,float depth){
      vec4 v=invProj*vec4(uv*2.-1.,depth*2.-1.,1.);return v.xyz/v.w;
    }
    float noise(vec2 v){return fract(52.9829189*fract(dot(v,vec2(.06711056,.00583715))));}
    void main(){
      vec3 c=texture2D(source,vUv).rgb;
      // Edge-directed reconstruction limits shimmer on thin rails and specular trim.
      vec3 luma=vec3(.2126,.7152,.0722);
      float nw=dot(texture2D(source,vUv+px*vec2(-1.,1.)).rgb,luma);
      float ne=dot(texture2D(source,vUv+px*vec2(1.,1.)).rgb,luma);
      float sw=dot(texture2D(source,vUv-px).rgb,luma);
      float se=dot(texture2D(source,vUv+px*vec2(1.,-1.)).rgb,luma);
      float mid=dot(c,luma),peak=max(max(nw,ne),max(sw,se)),low=min(min(nw,ne),min(sw,se));
      if(peak-low>max(.02,mid*.13)){
        vec2 direction=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));
        float divisor=min(abs(direction.x),abs(direction.y))+max((nw+ne+sw+se)*.025,.012);
        direction=clamp(direction/divisor,-2.,2.)*px;
        c=mix(c,(texture2D(source,vUv-direction*.30).rgb+texture2D(source,vUv+direction*.30).rgb)*.5,.64);
      }
      float depth=texture2D(depths,vUv).r;
      if(depth<.99997){
        vec3 p=unproject(vUv,depth);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        float occlusion=0.;float rot=noise(floor(gl_FragCoord.xy*.5))*6.283185;
        for(int i=0;i<12;i++){
          float fi=float(i)+.5;
          float a=rot+fi*2.39996, radius=.085+fi*.059;
          vec2 st=vUv+vec2(cos(a)*proj[0][0],sin(a)*proj[1][1])*(radius*.5/-p.z);
          vec3 delta=unproject(st,texture2D(depths,st).r)-p;
          float d=length(delta);
          occlusion+=max(0.,dot(normal,delta)/max(d,.0001)-.12)*(1.-smoothstep(radius*.3,radius*1.48,d));
        }
        c*=1.-min(.43,occlusion*.099);
      }
      vec3 bloom=texture2D(bloom0,vUv).rgb*.075+texture2D(bloom1,vUv).rgb*.098+
                  texture2D(bloom2,vUv).rgb*.132+texture2D(bloom3,vUv).rgb*.161;
      c+=bloom;
      float vignette=dot(vUv-.5,vUv-.5);
      gl_FragColor=vec4(c*(1.-.26*vignette),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(noise(gl_FragCoord.xy)-.5)*.0037;
    }`);
  function resize(w,h){
    hdr.setSize(w,h);
    uniforms.px.value.set(1/w,1/h);
    for(const rt of levels){w=Math.max(1,Math.ceil(w/2));h=Math.max(1,Math.ceil(h/2));rt.setSize(w,h);}
  }
  function render(){
    renderer.setRenderTarget(hdr);renderer.render(scene,camera);
    let src=hdr;quad.material=down;
    for(let i=0;i<levels.length;i++){
      down.uniforms.source.value=src.texture;down.uniforms.first.value=i===0?1:0;
      down.uniforms.px.value.set(1/src.width,1/src.height);
      renderer.setRenderTarget(levels[i]);renderer.render(screen,ortho);src=levels[i];
    }
    quad.material=finish;renderer.setRenderTarget(null);renderer.render(screen,ortho);
  }
  return {render,resize};
}
