import {
  T,
  PI,
  TAU,
  sin,
  cos,
  shader,
  noiseGLSL,
  mesh,
  box,
  put,
  cyl,
  line,
  orb,
  arc,
  rand,
  range,
  animate,
  makeGroup,
  canvasTexture,
  panel
} from './world.js'
import { pool } from './garden.js'
import { botanicals, trees } from './botanical.js'
const gold = 0xffc46a,
  walnut = 0x452614,
  ivory = 0xfff0cc,
  brass = 0xcc8f3e,
  teal = 0x316762
const shadows = []
export function shade(x, y, z, w, d, p = 0.65) {
  shadows.push([x, y, z, w, d, p])
}
function contact() {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  for (let [name, i] of [
    ['p', 0],
    ['sz', 3]
  ])
    g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(shadows.flatMap((v) => v.slice(i, i + 3))), 3))
  g.instanceCount = shadows.length
  mesh(
    g,
    shader(
      `
    attribute vec3 p,sz;varying vec2 U;varying float strength;
    void main(){
      vec3 q=p;q.xz+=position.xy*sz.xy;
      U=position.xy*2.;strength=sz.z;
      gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
    }`,
      `
    varying vec2 U;varying float strength;
    void main(){
      float d=length(U);float m=(1.-smoothstep(.18,1.,d))*strength;
      gl_FragColor=vec4(.002,.002,.004,m);
    }`,
      {},
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }
    )
  ).frustumCulled = false
}
function steam() {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const pots = []
  for (let j = 0; j < 3; j++) {
    for (let z of [-6.67, -4.619]) {
      for (let i of [1, 3, 5]) {
        const x = -33.974 + j * 3.682 - 1.217 + i * 0.47
        for (let n = 0; n < 9; n++) pots.push(x, z, (n + rand()) / 9, rand())
      }
    }
  }
  g.setAttribute('source', new T.InstancedBufferAttribute(new Float32Array(pots), 4))
  g.instanceCount = pots.length / 4
  const steam = mesh(
    g,
    shader(
      `
    attribute vec4 source;
    varying vec3 st;
    uniform float time;
    void main(){
      float t=fract(time*.519+source.z);
      float a=source.x+sin(time*2.2+source.x*9.+t*6.)*.086*t;
      vec4 mv=modelViewMatrix*vec4(a+t*.137,1.102+t*.679,source.y+t*.117*sin(time+source.w*8.),1.);
      mv.xy+=position.xy*vec2(.162+t*.34,.181+t*.384);
      st=vec3(uv-.5,t);
      gl_Position=projectionMatrix*mv;
    }`,
      `
    varying vec3 st;uniform float time;
    ` +
        noiseGLSL +
        `
    void main(){
      float d=max(0.,1.-2.*length(st.xy));
      float density=fbm(st.xy*5.+vec2(-time*.68,-time*.4));
      gl_FragColor=vec4(vec3(.87,.97,1.)*d*d*density*(1.-st.z)*.51,1.);
    }`,
      {},
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
    )
  )
  steam.frustumCulled = false
}
function butterfly() {
  const patterns = canvasTexture(256, 320, (c, w, h) => {
    c.fillStyle = '#211636'
    c.beginPath()
    c.moveTo(0, 194)
    c.bezierCurveTo(27, 108, 150, -11, 239, 12)
    c.bezierCurveTo(273, 139, 146, 181, 143, 185)
    c.bezierCurveTo(228, 232, 182, 302, 126, 314)
    c.bezierCurveTo(62, 312, 4, 254, 0, 194)
    c.fill()
    for (let i = 0; i < 9; i++) {
      const a = -1.129 + i * 0.285
      let length = i < 5 ? 96 : 62
      let x = 16 + cos(a) * length,
        y = 197 + sin(a) * length
      c.beginPath()
      c.ellipse(x, y, length * 0.847, 11.69, a, 0, TAU)
      c.fillStyle = i % 3 === 0 ? '#fff27a' : i % 3 === 1 ? '#ffc54d' : '#ec6709'
      c.fill()
    }
    for (let i = 0; i < 9; i++) {
      c.beginPath()
      c.arc(216 - i * 6, 35 + i * 14, 6, 0, TAU)
      c.fillStyle = '#fff7be'
      c.fill()
    }
  })
  for (let i = 0; i < 8; i++) {
    const g = makeGroup(() => {
      put('orb', 0, 0, 0, 0.024, 0.142, 0.023, walnut, -6)
      for (let sign of [-1, 1]) {
        const wing = panel(patterns, 0, 0, 0, 0.219, 0.26, 1.17, 0, true)
        wing.geometry.translate(0.1095, 0, 0)
        animate.push((t) => {
          wing.rotation.y = (sign === 1 ? 0 : PI) + sign * 0.83 * sin(12.63 * t + i)
        })
      }
    })
    animate.push((t) => {
      const a = t * 0.479 + (i * TAU) / 8
      g.position.set(
        13.59 + sin(a) * (3.88 + 0.3 * cos(2 * t + i)),
        2.342 + 0.548 * sin(t * 1.29 + i),
        -8.76 + 1.656 * cos(a)
      )
      g.rotation.set(0.38 * cos(a), a * 0.77, 0.34 * sin(a))
    })
  }
}
function gallery() {
  // Carved side panels, decorative vases and inlaid marble beneath the escalators.
  for (let x of [-6.413, -9.72]) {
    cyl(x, 0.673, -6.388, 0.164, 0.174, walnut, -6)
    cyl(x, 0.892, -6.388, 0.187, 0.329, teal, -1, 'pot')
    for (let i = 0; i < 16; i++) {
      let a = i * 0.392699,
        r = range(0.06, 0.243)
      const b = [x + r * cos(a), 1.218 + range(0.056, 0.224), -6.388 + r * sin(a)]
      line([x, 1.032, -6.388], b, 0.025, 0x3f672b, -2)
      orb(...b, 0.092, 0.16, 0.071, i % 2 ? 0x5d8134 : 0xffae4d, -6)
    }
    shade(x, 0.586, -6.45, 0.781, 0.692)
  }
  for (let j = 0; j < 8; j++) box(-10.114 + 0.727 * j, 0.58, -6.241, 0.631, 0.007, 0.059, brass, -1)
  for (let z of [-6.93, -8.643]) box(-7.349, 0.581, z, 5.235, 0.012, 0.056, walnut, -1)
  for (let j = 0; j < 5; j++) pool(-10.24 + j * 1.028, 0.586, -7.592, 2.136, gold, 0.261)
}
function kitchenProps() {
  for (let j = 0; j < 3; j++) {
    for (let z of [-6.67, -4.619]) {
      const x = -33.974 + j * 3.682
      shade(x, 0.57, z, 4.339, 1.68, 0.72)
      for (let v of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          cyl(
            x + v * 1.452,
            z === -6.67 ? 0.986 : 0.969,
            z + 0.16 - 0.161 * k,
            0.042,
            0.166,
            [0x946738, 0xdc6c2e, 0x718c3d][k],
            -6
          )
          cyl(x + v * 1.452, 1.062, z + 0.16 - 0.161 * k, 0.03, 0.064, ivory, -1)
        }
        let xx = x + v * 0.56
        box(xx, 0.928, z + v * 0.277, 0.411, 0.022, 0.22, 0xad794b, -6)
        for (let k = 0; k < 5; k++)
          orb(xx - 0.14 + k * 0.062, 0.957, z + v * 0.247, 0.045, 0.048, 0.076, k % 2 ? 0xd7532c : 0x487d28, -6)
      }
    }
  }
}
export function details() {
  botanicals()
  for (const [x, z, h] of trees) shade(x, 0.579, z, h, h * 0.653)
  butterfly()
  gallery()
  steam()
  kitchenProps()
  shade(0.59, 0.571, -8.91, 2.62, 2.54, 0.79)
  shade(-3.5, 0.573, -7.461, 1.537, 0.946)
  for (let s of [-1, 1]) {
    shade(0.663 + s * 3.18, 0.571, -10.229, 5.331, 1.686, 0.8)
    for (let u of [-1, 1]) shade(0.663 + s * 3.18 + u * 1.654, 0.572, -6.653, 1.358, 1.123, 0.68)
  }
  for (let [x, z] of [
    [-18.638, -7.364],
    [-14.535, -7.389],
    [-12.156, -8.368]
  ])
    shade(x, 0.573, z, 3.361, 2.417, 0.851)
  for (let j = 0; j < 18; j++) shade(-21.838 + j * 0.582, 0.571, -10.865, 1.344, 1.84, 0.704)
  shade(-16.913, 0.572, -8.189, 2.518, 4.329, 0.716)
  for (let j = 0; j < 8; j++) {
    shade(-19.07 + j * 3.875, -5.095, 29.607, 3.931, 5.441, 0.81)
    const x = -19.07 + j * 3.875
    // Service platforms and insulated conduit trays, with seats for each main riser.
    for (let z of [20.7, 23.77, 26.63]) {
      for (let s of [-1, 1]) box(x + s * 0.354, -3.244, z, 0.085, 3.672, 0.111, 0x304f68, -1)
      box(x, -1.564, z, 0.937, 0.136, 0.171, 0x96a9b1, -1)
      box(x, -4.926, z, 0.978, 0.277, 0.35, 0x637374, -10)
    }
    for (let s of [-1, 1]) line([x + s * 0.329, -1.624, 18.094], [x + s * 0.329, -1.624, 27.411], 0.036, brass, -1)
  }
  for (let i = 0; i < 6; i++) {
    let x = -19.029 + i * 5.412
    box(x, -3.248, 17.884, 0.291, 3.599, 0.333, 0x718492, -1)
    for (let s of [-1, 1]) line([x, -4.835, 17.911], [x + s * 1.364, -2.039, 18.027], 0.052, 0x7f949f, -1, 'box')
  }
  for (let z of [19.235, 19.86]) {
    box(-5.5, -3.186, z, 30.159, 0.082, 0.361, 0x576978, -1)
    line([-20.545, -2.729, z], [9.493, -2.729, z], 0.021, gold, -1)
    for (let i = 0; i < 30; i++) box(-20.533 + i * 1.034, -2.962, z, 0.029, 0.469, 0.028, brass, -1)
  }
  for (let x = -20.6; x < 9.7; x += 0.128) box(x, -3.213, 19.518, 0.067, 0.088, 0.959, 0x536d7b, -1)
  contact()
}
