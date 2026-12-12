import { T, scene, shader, uniforms, V, smooth } from './world.js'
import { wakes } from './ripples.js'
const canvas = document.querySelector('canvas')
const renderer = new T.WebGLRenderer({
  canvas,
  powerPreference: 'high-performance',
  alpha: false,
  antialias: false,
  preserveDrawingBuffer: false
})
renderer.autoClear = true
renderer.info.autoReset = false
export const camera = new T.PerspectiveCamera(32, 1, 0.16, 350)
export const mirror = new T.PerspectiveCamera()
const hdr = renderer.extensions.has('EXT_color_buffer_float')
const options = { type: hdr ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false }
const target = () => new T.WebGLRenderTarget(1, 1, { ...options, depthBuffer: true })
const main = target(),
  reflection = target()
main.samples = Math.min(renderer.capabilities.maxSamples, 4)
main.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
const foam = new T.WebGLRenderTarget(896, 368, options)
export const waterUniforms = {
  wakes: { value: foam.texture },
  reflection: { value: reflection.texture },
  refVP: { value: new T.Matrix4() }
}
// The lake and polished floors are less than one unit apart. As the viewer
// moves inside, slide the reflection plane to the marble without an extra pass.
export const polished = { reflection: waterUniforms.reflection, refVP: waterUniforms.refVP, gloss: { value: 0 } }
export const floorPanels = []
const levels = Array.from({ length: 6 }, () => [
  new T.WebGLRenderTarget(1, 1, options),
  new T.WebGLRenderTarget(1, 1, options)
])
export const focusDistance = { value: 150 }
const screen = new T.Scene(),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  quad = new T.Mesh(new T.PlaneGeometry(2, 2))
screen.add(quad)
const vert = `varying vec2 U;
void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur = shader(
  vert,
  `
varying vec2 U;uniform sampler2D tex;uniform vec2 stepUV;uniform bool first;
void main(){
  vec3 col=texture2D(tex,U).rgb*.227027;
  vec2 o=stepUV*1.3846154;
  col+=(texture2D(tex,U+o).rgb+texture2D(tex,U-o).rgb)*.316216;
  o=stepUV*3.230769;
  col+=(texture2D(tex,U+o).rgb+texture2D(tex,U-o).rgb)*.0702703;
  if(first)col=min(max(col-.31,0.)+.085*col,vec3(5.8));
  gl_FragColor=vec4(col,1.);
}`,
  { tex: { value: null }, stepUV: { value: new T.Vector2() }, first: { value: false } }
)
const output = shader(
  vert,
  `
varying vec2 U;uniform sampler2D original,depthTex,b0,b1,b2,b3,b4,b5;
uniform vec2 pixel,frustum;uniform float near,far,aoStrength,focus;
float depth(vec2 u){float d=texture2D(depthTex,u).x;return near*far/(far+(near-far)*d);}
vec3 xyz(vec2 u){return vec3((u*2.-1.)*frustum,-1.)*depth(u);}
float ao(float z){
  vec3 p=xyz(U);
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 n=normalize(cross(dx,dy));
  float radius=clamp(z*.012,.085,1.28);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float a=jitter*6.2831853;
  vec2 dir=vec2(cos(a),sin(a));
  float sum=0.;
  for(int i=0;i<11;i++){
    float f=(float(i)+jitter+.25)/11.;
    vec2 o=dir*max(1.35*pixel.y,f*f*radius/(z*2.*frustum.y));
    vec3 d=xyz(U+o*vec2(frustum.y/frustum.x,1.))-p;
    float dist=length(d);
    sum+=max(0.,dot(n,d)/(dist+.0001)-.13)*max(0.,1.-dist/radius);
    dir=mat2(-.737,.676,-.676,-.737)*dir;
  }
  return max(.29,1.-sum*.301*aoStrength);
}
vec3 aa(){
  vec3 a=texture2D(original,U).rgb;
  vec3 l=texture2D(original,U-vec2(pixel.x,0.)).rgb;
  vec3 r=texture2D(original,U+vec2(pixel.x,0.)).rgb;
  vec3 t=texture2D(original,U+vec2(0.,pixel.y)).rgb;
  vec3 b=texture2D(original,U-vec2(0.,pixel.y)).rgb;
  vec3 y=vec3(.245,.62,.135);
  vec2 edge=vec2(dot(l-r,y),dot(t-b,y));
  float e=length(edge);
  vec2 dir=edge.yx*vec2(1.,1.)/(e+.001);
  vec3 soft=.5*(texture2D(original,U+dir*pixel*.55).rgb+texture2D(original,U-dir*pixel*.55).rgb);
  return mix(a,soft,smoothstep(.04,.36,e)*.77);
}
vec3 lens(vec3 centre,float z){
  // A small circle of confusion only on macro shots. Leave the room
  // around the selected focus plane sharp, even on a very narrow display.
  float radius=clamp(abs(1.-focus/z)-.158,0.,.81)*.0046/pixel.y;
  radius*=1.-smoothstep(20.,38.,focus);
  if(radius<.41)return centre;
  float sum=1.;
  vec3 col=centre;
  vec2 dir=vec2(.871,.491);
  for(int i=0;i<12;i++){
    vec2 offset=dir*sqrt((float(i)+.6)/12.)*pixel*radius;
    vec3 tap=texture2D(original,U+offset).rgb;
    col+=tap;
    sum+=1.;
    dir=mat2(-.737,.676,-.676,-.737)*dir;
  }
  return mix(centre,col/sum,smoothstep(.41,1.25,radius));
}
vec3 film(vec3 t){
  t=max(vec3(0.),t-.003);
  vec3 x=(t*(2.04*t+.135))/(t*(1.96*t+.755)+.208);
  return pow(clamp(x,0.,1.),vec3(.4545));
}
void main(){
  float z=depth(U);
  vec2 uv=U-.5;
  float occ=ao(z);
  vec3 col=aa();
  if(z>far-.65){
    col+=vec3(.0038,.0047,.0085)+vec3(.006,.011,.023)*exp(-dot(uv,uv)*7.);
  }else{
    if(focus<38.)col=lens(col,z);
    col*=mix(occ,1.,smoothstep(.32,1.5,max(max(col.x,col.y),col.z)));
  }
  vec3 glow=texture2D(b0,U).rgb*.26+texture2D(b1,U).rgb*.235+texture2D(b2,U).rgb*.205+
    texture2D(b3,U).rgb*.18+texture2D(b4,U).rgb*.17+texture2D(b5,U).rgb*.16;
  col+=glow*.564;
  col=film(col*.938);
  col=pow(col,vec3(1.16,1.155,1.112));
  col*=vec3(1.019,1.01,1.02);
  col+=vec3(.003,.005,.013)*(1.-smoothstep(.0,.32,col.b));
  col*=1.-dot(uv,uv)*.51;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(col+.009*grain,1.);
}`,
  {
    original: { value: main.texture },
    depthTex: { value: main.depthTexture },
    ...Object.fromEntries(levels.map((v, i) => ['b' + i, { value: v[1].texture }])),
    near: { value: camera.near },
    far: { value: camera.far },
    pixel: { value: new T.Vector2() },
    frustum: { value: new T.Vector2() },
    aoStrength: { value: 1 },
    focus: focusDistance
  }
)
export let size = {}
export function resize(scale = 1) {
  const d = Math.min(devicePixelRatio, 2.2, Math.sqrt(3456000 / (innerWidth * innerHeight))) * scale
  const w = Math.floor(innerWidth * d),
    h = Math.floor(innerHeight * d)
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  main.samples = Math.min(renderer.capabilities.maxSamples, scale < 0.72 ? 0 : scale < 0.9 ? 2 : 4)
  main.setSize(w, h)
  reflection.setSize(Math.ceil(w * 0.5), Math.ceil(h * 0.5))
  output.uniforms.pixel.value.set(1 / w, 1 / h)
  let t = Math.tan((camera.fov * Math.PI) / 360)
  output.uniforms.frustum.value.set(t * camera.aspect, t)
  for (let i = 0; i < levels.length; i++)
    for (let rt of levels[i]) rt.setSize(Math.ceil(w / (2 << i)), Math.ceil(h / (2 << i)))
  size = { w, h, scale }
}
function drawReflection(lake) {
  const amount = (1 - uniforms.stage.value) * smooth(0.65, 1, camera.position.y)
  const level = 0.566 * amount
  polished.gloss.value = amount
  const target = camera.getWorldDirection(V()).add(camera.position)
  target.y = level * 2 - target.y
  mirror.copy(camera)
  mirror.position.y = level * 2 - camera.position.y
  mirror.up.set(0, -1, 0)
  mirror.lookAt(target)
  mirror.updateMatrixWorld()
  const plane = new T.Plane(V(0, 1, 0), -level - 0.015).applyMatrix4(mirror.matrixWorldInverse)
  const normal = plane.normal
  const clip = new T.Vector4(normal.x, normal.y, normal.z, plane.constant)
  const p = mirror.projectionMatrix.elements
  const q = new T.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
  clip.multiplyScalar(2 / clip.dot(q))
  p[2] = clip.x
  p[6] = clip.y
  p[10] = clip.z + 1
  p[14] = clip.w
  waterUniforms.refVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
  lake.visible = false
  for (const floor of floorPanels) floor.visible = false
  renderer.setRenderTarget(reflection)
  renderer.render(scene, mirror)
  lake.visible = true
  for (const floor of floorPanels) floor.visible = true
}
export function render(lake, reflect = true) {
  renderer.info.reset()
  output.uniforms.near.value = camera.near
  output.uniforms.far.value = camera.far
  renderer.setRenderTarget(foam)
  renderer.render(wakes, ortho)
  if (lake && reflect && camera.position.y > 0.06) drawReflection(lake)
  renderer.setRenderTarget(main)
  renderer.render(scene, camera)
  let tex = main.texture
  quad.material = blur
  for (let i = 0; i < levels.length; i++) {
    for (let j = 0; j < 2; j++) {
      const dst = levels[i][j]
      blur.uniforms.tex.value = tex
      blur.uniforms.first.value = i === 0 && j === 0
      blur.uniforms.stepUV.value.set(j === 0 ? 0.74 / dst.width : 0, j === 1 ? 0.74 / dst.height : 0)
      renderer.setRenderTarget(dst)
      renderer.render(screen, ortho)
      tex = dst.texture
    }
  }
  quad.material = output
  renderer.setRenderTarget(null)
  renderer.render(screen, ortho)
  return renderer.info.render
}
const probe = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
const readPoint = shader(
  vert,
  `
uniform sampler2D depthMap;
uniform vec2 sampleAt;
void main(){
 float d=texture2D(depthMap,sampleAt).r;
 vec3 bytes=fract(d*vec3(1.,255.,65025.));
 bytes.xy-=bytes.yz/255.;
 gl_FragColor=vec4(bytes,1.);
}`,
  { depthMap: { value: main.depthTexture }, sampleAt: { value: new T.Vector2() } }
)
export function pickPoint(x, y) {
  const u = x / innerWidth,
    v = 1 - y / innerHeight
  readPoint.uniforms.sampleAt.value.set(u, v)
  quad.material = readPoint
  renderer.setRenderTarget(probe)
  renderer.render(screen, ortho)
  const bytes = new Uint8Array(4)
  renderer.readRenderTargetPixels(probe, 0, 0, 1, 1, bytes)
  renderer.setRenderTarget(null)
  const d = (bytes[0] + bytes[1] / 255 + bytes[2] / 65025) / 255
  if (d < 0.01 || d > 0.99999) return null
  return V(u * 2 - 1, v * 2 - 1, d * 2 - 1).unproject(camera)
}
