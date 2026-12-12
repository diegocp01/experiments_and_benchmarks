import { T, shader, mesh } from './world.js'
import { count, nozzles } from './show.js'
export const wakes = new T.Scene()
// Each instance follows one parcel's impact. Its two signed derivatives perturb
// the reflection map and the blue channel stores the foam at the point of entry.
export function rippleField(waterGLSL, u) {
  const anchors = [],
    ages = []
  for (let j = 0; j < count; j++) {
    const { x, z, kind } = nozzles[j]
    for (let k = 0; k < 19; k++) {
      anchors.push(x, z, j, kind)
      ages.push(((k + ((j * 0.6180339) % 1)) / 19) * (80 / 13))
    }
  }
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geo.setAttribute('nozzle', new T.InstancedBufferAttribute(new Float32Array(anchors), 4))
  geo.setAttribute('offset', new T.InstancedBufferAttribute(new Float32Array(ages), 1))
  geo.instanceCount = ages.length
  const m = mesh(
    geo,
    shader(
      waterGLSL +
        `
    attribute float offset;
    varying vec2 st;
    varying vec2 wave;
    void main(){
      float age=mod(time+offset,loopTime/13.);
      vec4 e=emission(age);
      float flight=e.y/6.75;
      float life=age-flight;
      if(life<0.||life>1.8||e.a<.075){
        gl_Position=vec4(3.,3.,0.,1.);return;
      }
      vec2 endPoint=nozzle.xy+flight*(e.xz+flight*vec2(.126,.044));
      float radius=.21+life*1.14;
      float size=radius+.42;
      st=position.xy*2.*size;
      wave=vec2(life,e.w*smoothstep(0.,.12,life)*(1.-smoothstep(.12,1.8,life)));
      vec2 p=(endPoint+st-vec2(0.,7.))/vec2(34.,14.);
      gl_Position=vec4(p,0.,1.);
    }`,
      `
    varying vec2 st;varying vec2 wave;
    void main(){
      float d=length(st);
      float h=d-.21-wave.x*1.14;
      float slope=sin(h*24.)*exp(-h*h*14.)*.116*wave.y;
      float foam=exp(-d*d*5.7-wave.x*4.)*wave.y;
      gl_FragColor=vec4(st/(d+.0001)*slope,foam,1.);
    }`,
      u,
      { transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false }
    ),
    wakes
  )
  m.frustumCulled = false
}
