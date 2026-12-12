import { T, scene, mesh, shader, noiseGLSL, rand, range } from './world.js'
import { nozzles, count, fps, frames, bake, duration } from './show.js'
import { rippleField } from './ripples.js'
const waterGLSL = `
uniform float time;
uniform float stage;
uniform highp sampler2D trajectory;
attribute vec4 nozzle;
varying vec3 tint;
const float loopTime=${duration}.;
const float frameRate=${fps}.;
const float samples=${frames}.;
vec4 emission(float age){
  float f=mod(time-age,loopTime)*frameRate;
  int row=int(nozzle.z);
  vec4 a=texelFetch(trajectory,ivec2(int(f),row),0);
  vec4 b=texelFetch(trajectory,ivec2(int(mod(floor(f)+1.,samples)),row),0);
  return mix(a,b,fract(f))*vec4(1.,1.,1.,stage);
}
vec3 water(float age,vec4 jet){
  float s=age*age;
  vec3 p=vec3(nozzle.x,.046,nozzle.y)+jet.xyz*age;
  p.y-=6.75*s;
  float d=sin(nozzle.z*13.3+time*6.51880476-age*7.)*.067;
  p.x+=s*(.126+d);
  p.z+=s*(.044+d*.65);
  return p;
}
vec3 lamp(float h){
  float b=mod(time,loopTime)*1.6;
  float gold=smoothstep(12.,23.,b)*(1.-smoothstep(30.,36.,b))+
    smoothstep(96.,111.,b)*(1.-smoothstep(123.,128.,b));
  float blue=smoothstep(61.,66.,b)*(1.-smoothstep(74.,84.,b));
  float base=exp(-max(0.,h)*.57);
  vec3 cool=mix(vec3(.64,.873,1.),vec3(.047,.362,1.),base*.8);
  cool=mix(cool,vec3(.16,.63,1.),blue*.65);
  return mix(cool,mix(vec3(1.,.87,.61),vec3(1.,.58,.21),base),gold);
}
`
function nozzleData(i) {
  let { x, z, kind } = nozzles[i]
  return [x, z, i, kind]
}
export function fountains() {
  const { data, wash, banks } = bake()
  const texture = new T.DataTexture(data, frames, count, T.RGBAFormat, T.FloatType)
  texture.needsUpdate = true
  const u = { trajectory: { value: texture } }
  const nozzle = new T.InstancedBufferAttribute(new Float32Array(nozzles.flatMap((v, i) => nozzleData(i))), 4)
  const strip = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 116))
  strip.setAttribute('nozzle', nozzle)
  strip.instanceCount = count
  const stream = mesh(
    strip,
    shader(
      waterGLSL +
        `
    varying vec4 spray;
    void main(){
      float age=uv.y*(nozzle.w==2.?4.25:3.14);
      vec4 e=emission(age);
      vec3 p=water(age,e);
      float level=smoothstep(.09,1.,age);
      float size=.042+.093*age+.05*age*age;
      if(nozzle.w==2.)size*=1.01;
      vec4 view=modelViewMatrix*vec4(p,1.);
      vec3 q=water(age+.011,emission(age+.011));
      vec2 dir=(modelViewMatrix*vec4(q-p,0.)).xy;
      vec2 norm=normalize(vec2(-dir.y,dir.x)+vec2(.00001));
      float speed=length(q-p)/.011;
      float attenuation=clamp(e.y/(speed+.01),.12,1.1);
      float w=max(.006,e.w*size);
      float spread=max(w,-view.z*.00034);
      view.xy+=norm*(2.*uv.x-1.)*spread;
      gl_Position=projectionMatrix*view;
      float fade=exp(-age*(nozzle.w==2.?.87:1.22))*(1.-smoothstep(24.,52.,speed));
      if(nozzle.w==2.){
        // Atomize the broad head; the separate spray cloud carries its momentum.
        float tip=smoothstep(.48,1.13,age);
        fade*=.88*(1.-.62*tip)*smoothstep(.12,2.9,abs(e.y-13.5*age)+.18);
      }
      fade*=smoothstep(.15,4.35,-view.z);
      spray=vec4(uv.x,age,p.y,e.w*fade*attenuation*w/spread);
      tint=lamp(p.y);
    }`,
      `
    uniform float time;
    varying vec4 spray;varying vec3 tint;
    ` +
        noiseGLSL +
        `
    void main(){
      if(spray.z<.052||spray.w<.013)discard;
      float u=clamp((spray.x-.5)*2.,-1.,1.);
      float t=spray.y;
      float rip=noise(vec2(u*4.,(t-time)*35.2));
      float m=.34+.99*rip;
      float body=pow(max(0.,1.-abs(u)),1.3);
      float g=(body*1.74+.105*(1.-u*u))*min(2.61,spray.w)*m;
      gl_FragColor=vec4(tint*g,1.);
    }`,
      u,
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending }
    )
  )
  stream.frustumCulled = false
  stream.renderOrder = 4
  // Spray retains the emitter velocity sampled at its actual release time.
  const origins = [],
    seeds = []
  for (let i = 0; i < count; i++) {
    let superJet = nozzles[i].kind === 2
    let n = superJet ? 1380 : 192
    for (let j = 0; j < n; j++) {
      origins.push(...nozzleData(i))
      seeds.push((j + rand()) / n, rand() + rand() - 1, rand() + rand() - 1, rand())
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(origins, 4))
  geo.setAttribute('nozzle', geo.attributes.position)
  geo.setAttribute('seed', new T.Float32BufferAttribute(seeds, 4))
  const spray = new T.Points(
    geo,
    shader(
      waterGLSL +
        `
    attribute vec4 seed;
    varying float opacity;
    void main(){
      float period=nozzle.w==2.?loopTime/18.:loopTime/24.;
      float age=mod(time+seed.x*period,period);
      vec4 e=emission(age);
      vec3 p=water(age,e);
      float s=seed.w;
      float scatter=(.085+age*(.13+.243*s)+age*age*.051)*e.w;
      if(nozzle.w==2.)scatter*=.74;
      p.xz+=seed.yz*scatter;
      p.y+=age*(s-.54)*(nozzle.w==2.?.103:.126)*e.y;
      if(e.w<.02||p.y<.042){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      float size=(.025+.048*age+.075*s*s)*sqrt(e.w)*1580./max(.5,-mv.z);
      gl_PointSize=clamp(size,1.15,42.);
      opacity=(.21+.48*s)*smoothstep(0.,.35,age)*min(1.,size/1.15);
      opacity*=.26+.74*exp(-age*.79);
      if(nozzle.w==2.)opacity*=1.56;
      opacity*=smoothstep(.19,4.1,-mv.z);
      tint=lamp(p.y);
    }`,
      `
    varying vec3 tint;varying float opacity;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float f=pow(max(0.,1.-r),1.84);
      gl_FragColor=vec4(tint*opacity*f,1.);
    }`,
      u,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
    )
  )
  scene.add(spray)
  spray.frustumCulled = false
  spray.renderOrder = 5
  const mistSeeds = [],
    anchors = []
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 5; j++) {
      anchors.push(...nozzleData(i))
      mistSeeds.push(rand(), range(-1, 1), range(-1, 1), rand())
    }
  }
  const mistGeo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  mistGeo.setAttribute('nozzle', new T.InstancedBufferAttribute(new Float32Array(anchors), 4))
  mistGeo.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(mistSeeds), 4))
  mistGeo.instanceCount = anchors.length / 4
  const mist = mesh(
    mistGeo,
    shader(
      waterGLSL +
        `
    attribute vec4 seed;
    varying vec4 mist;
    varying float light;
    varying float worldY;
    void main(){
      float age=mod(time+seed.x*5.,5.);
      vec4 e=emission(age);
      float air=e.y/6.75;
      float drift=max(0.,age-air*.51);
      float h=e.y*e.y/27.;
      float t=min(age,air*.62);
      vec3 p=water(t,e);
      p.y=max(.15,p.y-drift*(h*.46+.25));
      p+=vec3(seed.y+1.37,.32+seed.w*.33,seed.z)*drift;
      float size=(1.05+age*1.83)*sqrt(max(e.w,.001));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.xy+=size*position.xy;
      worldY=p.y+size*position.y;
      gl_Position=projectionMatrix*mv;
      mist=vec4(uv-.5,seed.y*78.+age*.36,seed.z*19.-age*.2);
      light=smoothstep(.52,4.1,-mv.z)*smoothstep(0.,.64,age)*(1.-smoothstep(1.3,5.,age))*smoothstep(.6,7.,h)*e.w*.042;
      tint=lamp(p.y);
    }`,
      `
    varying float light,worldY;
    varying vec4 mist;
    varying vec3 tint;
    ` +
        noiseGLSL +
        `
    void main(){
      if(light<.001||worldY<.03)discard;
      float radial=max(0.,1.-length(mist.xy)*2.);
      float billow=fbm(mist.xy*6.+mist.zw);
      gl_FragColor=vec4(tint*light*radial*radial*(.2+billow*billow*2.6),1.);
    }`,
      u,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
    )
  )
  mist.frustumCulled = false
  mist.renderOrder = 6
  const lightGeo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  lightGeo.setAttribute('nozzle', nozzle)
  lightGeo.instanceCount = count
  const light = mesh(
    lightGeo,
    shader(
      waterGLSL +
        `
    varying vec2 U;varying float strength;
    void main(){
      vec4 e=emission(.02);
      float h=e.y*e.y/27.;
      vec3 p=vec3(nozzle.x,.034,nozzle.y);
      p.xz+=position.xy*(2.15+e.w*.86+sqrt(h)*.3);
      strength=e.w*(.34+sqrt(h)*.24);
      tint=lamp(0.);
      U=uv-.5;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      `
    uniform float time;
    varying vec3 tint;varying float strength;varying vec2 U;
    ` +
        noiseGLSL +
        `
    void main(){
      float r=length(U)*2.;
      float ripple=noise(24.*U+vec2(sin(time*.0785398),1.-cos(time*.0785398))*17.3);
      float f=pow(max(0.,1.-r),3.)*(.14+.13*ripple);
      f+=exp(-r*17.)*3.1;
      f+=.093*exp(-r*3.)*sin(r*48.-time*8.01106126+ripple);
      gl_FragColor=vec4(tint*f*strength*.65,1.);
    }`,
      u,
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending }
    )
  )
  light.frustumCulled = false
  light.renderOrder = 3
  rippleField(waterGLSL, u)
  return { wash, banks }
}
