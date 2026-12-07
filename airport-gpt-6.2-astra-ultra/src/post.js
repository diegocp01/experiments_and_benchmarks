import * as THREE from 'three';

const screenVertex = /* glsl */`
varying vec2 screenUV;
void main(){
  screenUV = .5 * position.xy + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

const unproject = /* glsl */`
uniform mat4 inverseProjection;
uniform highp sampler2D sceneDepth;
vec3 eyePixel(ivec2 coord) {
  ivec2 size=textureSize(sceneDepth,0);
  coord=clamp(coord,ivec2(0),size-1);
  vec2 uv=(vec2(coord)+.5)/vec2(size);
  float d=texelFetch(sceneDepth,coord,0).r;
  vec4 eye = inverseProjection * vec4(uv * 2. - 1., d * 2. - 1., 1.);
  return eye.xyz / eye.w;
}
vec3 eyePosition(vec2 uv) {
  return eyePixel(ivec2(uv*vec2(textureSize(sceneDepth,0))));
}`;

const contactFragment = /* glsl */`
varying vec2 screenUV;
uniform vec2 sceneTexel;
uniform vec2 projectionScale;
uniform float farClip;
uniform float orthographic;
${unproject}
void main() {
  // A half-resolution pixel can land exactly between two source texels.
  // Select a single integer centre and reconstruct every neighbour from its
  // own pixel ray. This keeps a sloping apron planar in view space.
  ivec2 centre=ivec2(screenUV*vec2(textureSize(sceneDepth,0)));
  if(texelFetch(sceneDepth,centre,0).r >= .999999){
    gl_FragColor=vec4(1.,1.,0.,1.); return;
  }
  vec3 p=eyePixel(centre);
  vec3 l=p-eyePixel(centre-ivec2(1,0));
  vec3 r=eyePixel(centre+ivec2(1,0))-p;
  vec3 b=p-eyePixel(centre-ivec2(0,1));
  vec3 t=eyePixel(centre+ivec2(0,1))-p;
  vec3 cr=cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t);
  vec3 normal=cr*inversesqrt(max(dot(cr,cr),.00000001));
  // metre-space radii keep apron contact shadows the same physical size
  // while the camera travels between the overview and an individual gate.
  const float radius=3.9;
  vec2 disk=radius*projectionScale/max(mix(-p.z,1.,orthographic),.025);
  disk=clamp(disk,sceneTexel*2.2,sceneTexel*55.);
  float turn=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 spin=vec2(cos(turn),sin(turn));
  float occlusion=0.;
  for(int i=0;i<12;i++){
    float f=(float(i)+.65)/12.;
    // Golden-angle spiral, sampled more densely near contact.
    spin=vec2(-.737369*spin.x-.675490*spin.y,.675490*spin.x-.737369*spin.y);
    vec2 uv=clamp(screenUV+disk*spin*(.09+.91*f),sceneTexel,1.-sceneTexel);
    vec3 delta=eyePosition(uv)-p;
    float dist=max(length(delta),.0001);
    float horizon=max(dot(normal,delta)/dist-.095,0.);
    float falloff=1.-smoothstep(radius*.28,radius,dist);
    occlusion+=horizon*falloff*smoothstep(.035,.22,dist);
  }
  float visibility=clamp(1.-occlusion*(2.45/12.),.51,1.);
  gl_FragColor=vec4(visibility,clamp(-p.z/farClip,0.,1.),0.,1.);
}`;

const highlightsFragment = /* glsl */`
varying vec2 screenUV;
uniform sampler2D sceneColor;
uniform vec2 sceneTexel;
uniform float threshold;
vec3 bright(vec2 uv){
  vec4 texel=texture2D(sceneColor,uv);
  vec3 c=max(texel.rgb,vec3(0.));
  float peak=mix(dot(c,vec3(.2126,.7152,.0722)),max(c.r,max(c.g,c.b)),.48);
  float knee=threshold*.43;
  float soft=clamp(peak-threshold+knee,0.,2.*knee);
  soft=soft*soft/(4.*knee+.00001);
  float mask=max(soft,peak-threshold)/max(peak,.00001);
  return min(c,vec3(16.))*mask*smoothstep(0.,.02,texel.a);
}
void main(){
  vec3 c=bright(screenUV+sceneTexel*vec2(-1.,-1.))+bright(screenUV+sceneTexel*vec2(1.,-1.));
  c+=bright(screenUV+sceneTexel*vec2(-1.,1.))+bright(screenUV+sceneTexel*vec2(1.,1.));
  gl_FragColor=vec4(c*.25,1.);
}`;

const blurFragment = /* glsl */`
varying vec2 screenUV;
uniform sampler2D source;
uniform vec2 stepUV;
void main(){
  vec3 b=texture2D(source,screenUV).rgb*.227027;
  b+=(texture2D(source,screenUV+stepUV*1.384615).rgb+texture2D(source,screenUV-stepUV*1.384615).rgb)*.316216;
  b+=(texture2D(source,screenUV+stepUV*3.230769).rgb+texture2D(source,screenUV-stepUV*3.230769).rgb)*.070270;
  gl_FragColor=vec4(b,1.);
}`;

const compositeFragment = /* glsl */`
varying vec2 screenUV;
uniform sampler2D sceneColor;
uniform highp sampler2D occlusionMap;
uniform sampler2D bloomMap;
uniform vec2 occlusionSize;
uniform float farClip;
uniform float premultiply;
uniform vec2 lens;
${unproject}
vec2 gatherAO(vec2 uv,float baseWeight,float eyeZ) {
  vec2 tap=texture2D(occlusionMap,uv).rg;
  float depthDelta=abs(tap.g*farClip-eyeZ);
  float weight=baseWeight/(1.+depthDelta*depthDelta*2.8);
  return vec2(tap.r*weight,weight);
}
void main(){
  vec4 base=texture2D(sceneColor,screenUV);
  float eyeZ=-eyePosition(screenUV).z;
  float coc=min(2.35,lens.y*abs(1./max(eyeZ,.1)-1./max(lens.x,.1)));
  if(coc>.35 && base.a>.015) {
    vec2 stepUV=coc/vec2(textureSize(sceneColor,0));
    vec4 blurred=base*2.;
    float weights=2.;
    vec2 tap=vec2(.97,.24);
    for(int i=0;i<6;i++){
      vec2 sampleUV=screenUV+tap*stepUV;
      vec4 sampleColor=texture2D(sceneColor,sampleUV);
      // Prevent a sharply focused foreground edge from bleeding across sky.
      float weight=smoothstep(0.,.75,sampleColor.a);
      blurred+=sampleColor*weight; weights+=weight;
      tap=vec2(.5*tap.x-.8660254*tap.y,.8660254*tap.x+.5*tap.y);
    }
    base=mix(base,blurred/weights,smoothstep(.35,.8,coc));
  }
  // Bilateral upsampling preserves roof lines and aircraft silhouettes.
  vec2 grid=screenUV*occlusionSize-.5;
  vec2 blend=fract(grid);
  vec2 cell=(floor(grid)+.5)/occlusionSize;
  vec2 stepUV=1./occlusionSize;
  vec2 ao=gatherAO(cell,(1.-blend.x)*(1.-blend.y),eyeZ);
  ao+=gatherAO(cell+vec2(stepUV.x,0.),blend.x*(1.-blend.y),eyeZ);
  ao+=gatherAO(cell+vec2(0.,stepUV.y),(1.-blend.x)*blend.y,eyeZ);
  ao+=gatherAO(cell+stepUV,blend.x*blend.y,eyeZ);
  float visibility=(ao.x+.003)/(ao.y+.003);
  vec3 halo=texture2D(bloomMap,screenUV).rgb*.135;
  float haloAlpha=clamp(max(halo.r,max(halo.g,halo.b))*.68,0.,.48);
  float alpha=base.a+(1.-base.a)*haloAlpha;
  // Framebuffer interpolation and blending produce premultiplied linear
  // samples. Convert to straight RGB before the nonlinear display transform.
  vec3 linearRGB=(base.rgb*visibility+halo)/max(alpha,.00001);
  gl_FragColor=vec4(linearRGB,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=mix(1.,alpha,premultiply);
}`;

function pass(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: screenVertex, fragmentShader,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    toneMapped: fragmentShader === compositeFragment
  });
}

export function createPost(renderer, scene, camera) {
  const gl=renderer.getContext();
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
  function target(depthBuffer=false, nearest=false){
    const rt=new THREE.WebGLRenderTarget(1,1,{
      type, depthBuffer, stencilBuffer:false,
      minFilter:nearest?THREE.NearestFilter:THREE.LinearFilter,
      magFilter:nearest?THREE.NearestFilter:THREE.LinearFilter,
      colorSpace:THREE.LinearSRGBColorSpace,generateMipmaps:false
    });
    return rt;
  }
  const color=target(true), ao=target(false,true), high=target(), blur=target();
  color.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  color.depthTexture.format=THREE.DepthFormat;
  color.depthTexture.minFilter=color.depthTexture.magFilter=THREE.NearestFilter;
  const sampleCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)||[];
  const preferredSamples=Math.max(0,...[...sampleCounts].filter(n=>n<=4));
  const texture=v=>({value:v});
  const inverseProjection=texture(camera.projectionMatrixInverse);
  const farClip=texture(camera.far);
  const sceneTexel=texture(new THREE.Vector2());
  const sceneDepth=texture(color.depthTexture);
  const sceneColor=texture(color.texture);
  const contact=pass(contactFragment,{
    sceneTexel,sceneDepth,inverseProjection,farClip,
    projectionScale:texture(new THREE.Vector2()),orthographic:texture(camera.isOrthographicCamera?1:0)
  });
  const highlights=pass(highlightsFragment,{sceneTexel,sceneColor,threshold:texture(hdr?1.34:.82)});
  const gaussian=pass(blurFragment,{source:texture(high.texture),stepUV:texture(new THREE.Vector2())});
  const output=pass(compositeFragment,{
    lens:texture(new THREE.Vector2(1000,0)),sceneColor,sceneDepth,inverseProjection,farClip,
    occlusionMap:texture(ao.texture),occlusionSize:texture(new THREE.Vector2()),bloomMap:texture(high.texture),
    premultiply:texture(gl.getContextAttributes()?.premultipliedAlpha===false?0:1)
  });
  const screen=new THREE.Scene(), eye=new THREE.Camera(), geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const triangle=new THREE.Mesh(geom,output);triangle.frustumCulled=false;screen.add(triangle);
  const scale=new THREE.Vector2(), oldClearColor=new THREE.Color();
  let bloomStep=1;
  function resize(w,h,dpr=renderer.getPixelRatio()){
    const x=Math.max(1,Math.round(w*dpr)),y=Math.max(1,Math.round(h*dpr));
    // Four-sample HDR is most helpful at a single device pixel per CSS pixel.
    // Retina screens already supersample edges and can spare the extra buffers.
    const msaa=dpr<=1.55 && x*y<2550000?preferredSamples:0;
    if(msaa!==color.samples){color.samples=msaa;color.dispose();}
    color.setSize(x,y);
    ao.setSize(Math.ceil(x/2),Math.ceil(y/2));
    high.setSize(Math.ceil(x/4),Math.ceil(y/4));
    blur.setSize(high.width,high.height);
    sceneTexel.value.set(1/x,1/y); output.uniforms.occlusionSize.value.set(ao.width,ao.height);
    bloomStep=Math.min(1.8,Math.max(.88,dpr));
  }
  function draw(material,destination){
    triangle.material=material;
    renderer.setRenderTarget(destination);
    renderer.render(screen,eye);
  }
  function render(focusDistance){
    const autoReset=renderer.info.autoReset;
    if(autoReset) renderer.info.reset();
    renderer.info.autoReset=false;
    const oldAlpha=renderer.getClearAlpha();
    renderer.getClearColor(oldClearColor);
    renderer.setClearColor(0x000000,0);
    renderer.setRenderTarget(color);renderer.render(scene,camera);
    renderer.setClearColor(oldClearColor,oldAlpha);
    farClip.value=camera.far;
    const proj=camera.projectionMatrix.elements;
    const focus=Number.isFinite(focusDistance)?Math.max(1,focusDistance):1000;
    const aperture=.14*(1.-THREE.MathUtils.smoothstep(focus,78,170));
    output.uniforms.lens.value.set(focus,aperture*proj[5]*color.height*.5);
    contact.uniforms.projectionScale.value.set(proj[0]*.5,proj[5]*.5);
    draw(contact,ao);
    draw(highlights,high);
    gaussian.uniforms.source.value=high.texture;
    gaussian.uniforms.stepUV.value.set(bloomStep/high.width,0);
    draw(gaussian,blur);
    gaussian.uniforms.source.value=blur.texture;
    gaussian.uniforms.stepUV.value.set(0,bloomStep/blur.height);
    draw(gaussian,high);
    draw(output,null);
    renderer.info.autoReset=autoReset;
  }
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.getSize(scale);resize(scale.x,scale.y);
  return {render,resize,dispose(){
    color.dispose();ao.dispose();high.dispose();blur.dispose();
    geom.dispose();for(const m of [contact,highlights,gaussian,output])m.dispose();
  }};
}
