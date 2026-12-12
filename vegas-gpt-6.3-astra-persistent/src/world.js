import * as T from '../vendor/three.module.min.js'
import { roomsGLSL } from './lighting.js'
import { cycle, green, amber } from './traffic.js'
export { T }
export const PI = Math.PI,
  TAU = 2 * PI,
  sin = Math.sin,
  cos = Math.cos
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const mod = (v, n) => v - n * Math.floor(v / n)
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, k) => a + (b - a) * k
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
let seed = 74852
export const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const range = (a, b) => mix(a, b, rand())
export const pick = (arr) => arr[Math.floor(rand() * arr.length)]
export const scene = new T.Scene()
export const clock = { value: 0 }
export const animate = []
const noiseSize = 256,
  pixels = new Uint8Array(noiseSize ** 2 * 4)
for (let i = 0; i < pixels.length; i++) pixels[i] = rand() * 256
export const noiseTex = new T.DataTexture(pixels, noiseSize, noiseSize, T.RGBAFormat)
noiseTex.magFilter = T.LinearFilter
noiseTex.minFilter = T.LinearMipmapLinearFilter
noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping
noiseTex.generateMipmaps = true
noiseTex.needsUpdate = true
export const uniforms = {
  time: clock,
  noiseMap: { value: noiseTex },
  section: { value: 0 },
  stage: { value: 1 },
  pump: { value: new Float32Array(8) }
}
export const color = (c) => new T.Color(c)
export const shader = (vertexShader, fragmentShader, extra = {}, opts = {}) =>
  new T.ShaderMaterial({
    uniforms: { ...uniforms, ...extra },
    vertexShader,
    fragmentShader,
    ...opts
  })
export function mesh(geometry, material, parent = scene) {
  const m = new T.Mesh(geometry, material)
  parent.add(m)
  return m
}
export const cutGLSL = `
uniform float section;
bool cut(vec3 p){
  return section>.001 && abs(p.x+5.5)<15.46*section&&p.z>15.14&&p.z<27.941&&p.y>-.782;
}
`
export const noiseGLSL = `
uniform sampler2D noiseMap;
float hash21(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){return texture2D(noiseMap,p/256.).r;}
float fbm(vec2 p){return noise(p)*.55+noise(2.07*p+23.)*.27+noise(4.2*p)*.13+noise(8.3*p)*.05;}
`
const vertex = `
attribute vec4 paint;
varying vec3 P,N;
varying vec4 C;
varying vec2 U;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  P=(m*vec4(position,1.)).xyz;
  mat3 d=mat3(m);
  N=normalize(d*(normal/vec3(dot(d[0],d[0]),dot(d[1],d[1]),dot(d[2],d[2]))));
  U=uv;
  C=paint;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`
const fragment =
  `
varying vec3 P,N;
varying vec4 C;
varying vec2 U;
uniform float time,pump[8];
` +
  cutGLSL +
  noiseGLSL +
  roomsGLSL +
  `
void main(){
  if(cut(P))discard;
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  vec2 st=P.xz+n.y*.1+vec2(P.z*.63,P.y)* (1.-abs(n.y));
  vec3 base=C.rgb;
  float grain=noise(st*14.);
  float low=noise(st*1.28);
  float k=C.a;
  float up=max(0.,n.y);
  float key=max(0.,dot(n,vec3(-.48,.61,.61)));
  float warm=max(0.,dot(n,vec3(.44,-.36,.75)));
  vec3 light=vec3(.055,.066,.118)+vec3(.14,.195,.33)*key+vec3(.11,.075,.046)*warm;
  light+=vec3(.053,.072,.12)*up;
  float fres=pow(1.-max(0.,dot(v,n)),4.);
  vec3 r=reflect(-v,n);
  vec3 c;
  float emission=max(k,0.);
  if(k== -1.){ // polished metal
    float band=pow(max(0.,1.-abs(r.y-.04)),7.);
    light+=.34*vec3(.5,.64,1.)*fres+vec3(1.,.72,.38)*band*(.3+.8*low);
    light+=vec3(1.8,1.8,2.)*pow(max(0.,dot(r,normalize(vec3(-.5,.6,.4)))),28.);
  }else if(k== -2.){ // leaves
    light*=.5+low;
    light+=vec3(.31,.34,.13)*max(0.,.4-n.y)*(.35+grain);
  }else if(k== -3.){ // clay roof
    float rib=sin(st.x*43.);
    light*=.88+.16*rib+.13*sin(st.y*45.);
  }else if(k== -4.){ // curtain glass
    light=vec3(.045,.067,.12)+vec3(.16,.26,.49)*(.26+fres);
    light+=.4*max(0.,r.y)*vec3(.42,.64,1.);
    light+=vec3(.24,.15,.08)*smoothstep(.1,0.,abs(r.y))*(low+.1);
  }else if(k== -5.){ // asphalt
    light*=.59+grain*.8;
    light+=vec3(.7,.37,.17)*pow(max(0.,cos((P.x+2.)*.7854)),4.);
  }else if(k== -6.){ // interior
    light+=vec3(.65,.39,.202)*(.72+.28*n.y)*(.61+.39*noise(P.xz*.78));
  }else if(k== -7.){ // cut stone
    vec2 pt=st*vec2(1.,2.);
    pt.x+=.5*mod(floor(pt.y),2.);
    vec2 edge=abs(fract(pt)-.5);
    float seam=1.-smoothstep(.475,.5,max(edge.x,edge.y));
    light*=(.72+.28*seam)*(.8+low*.3);
  }else if(k== -8.){ // architectural wall wash
    float splash=pow(max(0.,cos(P.x*1.04)),4.);
    float band=pow(abs(cos((P.y-6.)*.14)),4.);
    float falloff=.19+.81*band;
    light*=.81;
    light+=vec3(.57,.26,.044)*band*.54;
    light+=vec3(1.08,.57,.22)*(.063+.54*splash+.23*max(0.,-n.y))*falloff;
  }else if(k== -9.){ // slot display
    vec2 pix=floor(U*vec2(3.,4.)+vec2(0.,mod(floor(time*5.+P.x),40.)));
    light=.12+.34*vec3(hash21(pix),hash21(pix-3.),hash21(pix+8.));
    light+=smoothstep(.424,.5,max(abs(U.x-.5),abs(U.y-.5)))*1.51;
  }else if(k== -12.){ // staggered fruit reels
    vec2 q=vec2(U.x*3.,U.y*1.86-.43);
    float roll=mod(time*.6+floor(P.x*1.6)*.417,3.);
    float slot=floor(q.x);
    q.y+=floor(time*.2+floor(P.x*1.6)*.139)*9.+9.*smoothstep(.1,1.23+slot*.36,roll);
    vec2 cell=fract(q)-.5;
    float v=mod(floor(q.y)+slot*2.,4.);
    vec3 sym=v<1.?vec3(1.,.026,.046):v<2.?vec3(.031,.117,.58):v<3.?vec3(.012,.55,.13):vec3(1.,.443,.023);
    float shape=v<1.?max(abs(cell.x)+abs(cell.y),.0)*.71:v<2.?max(abs(cell.x),abs(cell.y))*1.18:length(cell);
    base=abs(cell.x)>.45?vec3(.056,.017,.023):mix(sym,vec3(.81,.67,.46),smoothstep(.246,.293,shape));
    light=vec3(1.3);
  }else if(k== -13.){ // changing telemetry
    int bank=int(clamp(floor((P.x+21.)/3.875),0.,7.));
    float draw=pump[bank];
    light=vec3(.79+1.9*draw);
    if(U.y>.066+.81*draw+.115*sin(P.x*23.+time*2.984513))base=vec3(.004,.025,.04);
    if(draw>.79&&U.y>.76)base=vec3(1.,.397,.069);
  }else if(k==-18.){
    int bank=int(clamp(floor((P.x+21.)/3.875),0.,7.));
    float draw=pump[bank];
    float run=pow(.5+.5*cos(P.z*4.1+time*8.87499925),3.);
    light=vec3(.31+draw*(1.28+2.86*run));
  }else if(k<=-14.&&k>=-17.){
    float phase=mod(time,${cycle}.);
    float signalState=phase<${green}?-16.:phase<${amber}?-14.:-15.;
    light=vec3(k==signalState?5.8:.031);
  }else if(k== -10.){
    light+=vec3(.21,.489,.62)*(.55+.45*up+.19*low);
    light+=vec3(.29,.37,.43)*pow(1.-abs(r.y),6.);
    if(P.y<0.)light*=.74+.32*smoothstep(-5.,-1.,P.y);
  }else if(k== -11.){
    emission=.4+3.*smoothstep(.89,1.,sin(time*6.99004365+P.x*35.+P.z*29.+P.y*4.));
  }
  if(P.y>.545&&P.y<4.79&&P.x>-35.7&&P.x<21.25&&P.z>-12.23&&P.z<(P.x<-23.9?-3.07:-6.04)){
    float metal=(k==-1.||k==-10.)?1.:0.;
    vec3 pool=roomField(P,n,v,metal);
    if(k!=-11.&&k!=-9.&&k!=-12.){
      float shade=.47+.36*smoothstep(.56,1.95,P.y);
      light=light*shade+pool;
      if(metal>0.)light+=vec3(.13,.16,.21)*fres;
    }
  }
  light*=.85+.17*grain+.13*low;
  c=base*(light+emission);
  gl_FragColor=vec4(c,1.);
}
`
const shapes = {
  box: new T.BoxGeometry(),
  sphere: new T.SphereGeometry(0.5, 9, 6),
  orb: new T.IcosahedronGeometry(0.5, 1),
  pebble: new T.IcosahedronGeometry(0.5, 0),
  cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  pipe: new T.CylinderGeometry(0.5, 0.5, 1, 6),
  round: new T.CylinderGeometry(0.5, 0.5, 1, 36),
  cone: new T.CylinderGeometry(0.025, 0.5, 1, 12),
  taper: new T.CylinderGeometry(0.33, 0.5, 1, 10),
  ring: new T.TorusGeometry(0.46, 0.04, 6, 32),
  cap: new T.SphereGeometry(0.5, 32, 12, 0, TAU, 0, PI / 2),
  pot: new T.CylinderGeometry(0.5, 0.31, 1, 10)
}
const temp = new T.Object3D(),
  axis = V(0, 1, 0)
let basis = new T.Matrix4()
const batches = new Map()
let group = scene
export function local(x, y, z, a, fn) {
  const b = basis
  basis = b.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x, y, z))
  fn()
  basis = b
}
export function makeGroup(fn) {
  const g = group,
    b = basis
  group = new T.Group()
  basis = new T.Matrix4()
  g.add(group)
  fn()
  let newGroup = group
  group = g
  basis = b
  return newGroup
}
export function put(shape, x, y, z, w, h, d, c, k = 0, rot = 0) {
  let key = group.id + ':' + shape,
    b = batches.get(key)
  if (!b) {
    b = { shape, group, data: [], paint: [] }
    batches.set(key, b)
  }
  temp.position.set(x, y, z)
  temp.scale.set(w, h, d)
  if (typeof rot === 'number') temp.rotation.set(0, rot, 0)
  else if (rot.isQuaternion) temp.quaternion.copy(rot)
  else temp.rotation.set(...rot)
  temp.updateMatrix()
  temp.matrix.premultiply(basis).toArray(b.data, b.data.length)
  const col = color(c)
  b.paint.push(col.r, col.g, col.b, k)
}
export const box = (...args) => put('box', ...args)
export const orb = (x, y, z, w, h, d, c, k = 0, rot = 0) => put('orb', x, y, z, w, h, d, c, k, rot)
export const ball = (x, y, z, r, c, k = 0) => put('sphere', x, y, z, 2 * r, 2 * r, 2 * r, c, k)
export const cyl = (x, y, z, r, h, c, k = 0, n = 'cyl', rot = 0) => put(n, x, y, z, r * 2, h, r * 2, c, k, rot)
export function line(a, b, r, c, k = 0, shape = 'pipe', depth = r * 2) {
  const p = V(...a),
    q = V(...b),
    dir = q.clone().sub(p),
    len = dir.length()
  if (len < 0.00001) return
  const mid = p.lerp(q, 0.5)
  put(shape, mid.x, mid.y, mid.z, r * 2, len, depth, c, k, new T.Quaternion().setFromUnitVectors(axis, dir.normalize()))
}
export function cable(pts, r, c, k = 0, shape = 'pipe') {
  for (let i = 1; i < pts.length; i++) line(pts[i - 1], pts[i], r, c, k, shape)
}
export function arc(x, y, z, rx, ry, start, end, n, r, c, k = 0, shape = 'pipe') {
  cable(
    Array.from({ length: n + 1 }, (_, i) => [
      x + rx * cos(mix(start, end, i / n)),
      y + ry * sin(mix(start, end, i / n)),
      z
    ]),
    r,
    c,
    k,
    shape
  )
}
const glows = new Map()
export function glow(x, y, z, r, c, power = 0.5, ratio = 1, star = 0) {
  let b = glows.get(group)
  if (!b) {
    b = { pos: [], colors: [], size: [] }
    glows.set(group, b)
  }
  const col = color(c)
  V(x, y, z).applyMatrix4(basis).toArray(b.pos, b.pos.length)
  b.colors.push(col.r * power, col.g * power, col.b * power)
  b.size.push(r, ratio, star)
}
export function flush() {
  const mat = shader(vertex, fragment)
  for (const { shape, group, data, paint } of batches.values()) {
    let geo = shapes[shape].clone()
    geo.setAttribute('paint', new T.InstancedBufferAttribute(new Float32Array(paint), 4))
    const m = new T.InstancedMesh(geo, mat, data.length / 16)
    m.instanceMatrix.array.set(data)
    m.computeBoundingSphere()
    group.add(m)
  }
  batches.clear()
  const gm = shader(
    `
  ` +
      cutGLSL +
      `
  attribute vec3 anchor,tint,sizes;
  varying vec3 C;varying vec2 U;varying float star;
  void main(){
    if(cut((modelMatrix*vec4(anchor,1.)).xyz)){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec4 p=modelViewMatrix*vec4(anchor,1.);
    p.xy+=position.xy*sizes.x*vec2(1.,sizes.y);
    p.z+=min(.045,sizes.x*.04);
    gl_Position=projectionMatrix*p;
    C=tint;U=uv-.5;star=sizes.z;
  }`,
    `
  varying vec3 C;varying vec2 U;varying float star;
  void main(){
    float d=length(U)*2.;
    float g=pow(max(1.-d,0.),3.)*.46+.55*exp(-d*17.);
    if(star>.0)g+=star*pow(max(1.-d,0.),2.)*(exp(-abs(U.x)*185.)+exp(-abs(U.y)*195.));
    gl_FragColor=vec4(C*g,1.);
  }`,
    {},
    { blending: T.AdditiveBlending, transparent: true, depthWrite: false }
  )
  for (let [parent, b] of glows) {
    const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
    geo.instanceCount = b.pos.length / 3
    for (const [name, data] of [
      ['anchor', b.pos],
      ['tint', b.colors],
      ['sizes', b.size]
    ])
      geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 3))
    const m = mesh(geo, gm, parent)
    m.frustumCulled = false
    m.renderOrder = 8
  }
  glows.clear()
}
export function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export function panel(tex, x, y, z, w, h, intensity = 1, rot = 0, alpha = false) {
  const m = mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: tex,
      color: new T.Color().setScalar(intensity),
      transparent: alpha,
      depthWrite: !alpha,
      side: T.DoubleSide
    }),
    group
  )
  m.position.set(x, y, z)
  if (typeof rot === 'number') m.rotation.y = rot
  else m.rotation.set(...rot)
  m.applyMatrix4(basis)
  return m
}
export function label(str, x, y, z, w, h, ink = '#fff3be', bg = null, brightness = 1, font = 'Georgia', rot = 0) {
  const texture = canvasTexture(1024, Math.max(64, Math.round((1024 * h) / w)), (c, W, H) => {
    if (bg) {
      c.fillStyle = bg
      c.fillRect(0, 0, W, H)
    }
    c.font = 'bold ' + Math.round(0.83 * H) + 'px ' + font
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.translate(W / 2, H * 0.54)
    c.scale((0.94 * W) / c.measureText(str).width, 1)
    c.fillText(str, 0, 0)
  })
  return panel(texture, x, y, z, w, h, brightness, rot, !bg)
}
