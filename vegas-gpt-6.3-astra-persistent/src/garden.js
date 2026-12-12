import {
  T,
  cutGLSL,
  PI,
  TAU,
  sin,
  cos,
  put,
  ball,
  orb,
  cyl,
  line,
  glow,
  mesh,
  shader,
  rand,
  range,
  pick,
  mod,
  color
} from './world.js'
import { point } from './lake.js'
import { person } from './people.js'
const brass = 0x966338,
  leaf = 0x36613b,
  limestone = 0xcbb591
const fronds = [],
  pools = []
export function pool(x, y, z, r, c, power = 1, d = r) {
  pools.push([x, y, z, r, d, ...color(c).multiplyScalar(power).toArray()])
}
export function lantern(x, y, z, h = 1.66) {
  const pole = 0x513c2b
  cyl(x, y + 0.11, z, 0.109, 0.21, pole, -1)
  cyl(x, y + h * 0.43, z, 0.044, h * 0.85, pole, -1, 'taper')
  for (let t of [0.19, 0.72, 0.83]) cyl(x, y + h * t, z, 0.067, 0.048, brass, -1)
  cyl(x, y + h * 0.845, z, 0.128, 0.085, brass, -1, 'pot')
  put('pot', x, y + h * 0.94, z, 0.196, h * 0.159, 0.196, 0xffdc98, 4.31)
  cyl(x, y + 1.07 * h, z, 0.161, 0.1 * h, pole, -1, 'cone')
  ball(x, y + 1.13 * h, z, 0.039, brass, 0.6)
  glow(x, y + 0.94 * h, z, 2.5, 0xffb143, 0.94, 1, 0.24)
  pool(x, y + 0.018, z, h * 2.3, 0xffb553, 0.31)
}
export function cypress(x, y, z, h = 2.1) {
  const s = h * 0.225
  cyl(x, y + 0.21, z, s * 0.142, 0.54, 0x4c3428)
  put('taper', x, y + h * 0.44, z, s, h * 0.67, s, 0x265134, -2)
  put('cone', x, y + h * 0.79, z, s * 0.86, h * 0.59, s * 0.86, 0x325535, -2)
  for (let j = 0; j < 7; j++) {
    let t = rand() * 0.64 + 0.23,
      a = rand() * TAU,
      r = s * (1.1 - t) * 0.36
    put(
      'pebble',
      x + r * cos(a),
      y + h * t,
      z + r * sin(a),
      s * 0.63,
      h * 0.38,
      s * 0.64,
      pick([0x2d643b, 0x2d492b, 0x35562e]),
      -2
    )
  }
}
export function tree(x, y, z, h = 2.34, flower = false) {
  const r = h * 0.32
  cyl(x, y + h * 0.32, z, h * 0.048, h * 0.66, 0x694430, 0, 'taper')
  for (let i = 0; i < 9; i++) {
    let a = (i * TAU) / 9,
      u = x + r * cos(a) * 0.72,
      v = z + r * sin(a) * 0.72,
      b = y + h * range(0.52, 0.84)
    line([x, y + h * 0.27, z], [u, b, v], 0.027, 0x614132)
    orb(u, b, v, r * 1.3, r * 1.49, r * 1.32, pick([0x2d593f, 0x416936, 0x326043, 0x355234]), -2, a)
    for (let k = 0; k < 5; k++) {
      let xx = u + range(-r * 0.5, r * 0.5),
        zz = v + range(-r * 0.5, r * 0.5)
      let c = flower ? pick([0xd64050, 0xf79899, 0xee6664]) : pick([0x3f6d30, 0x557634, 0x30644f])
      put('pebble', xx, b + r * range(0.07, 0.7), zz, r * 0.29, r * 0.342, r * 0.311, c, flower ? 0.39 : -2)
    }
  }
  glow(x, y + 0.32, z, 1.79, 0xffba43, 0.37, 1.66)
}
export function palm(x, y, z, h = 4, s = 1) {
  const a = rand() * TAU,
    bend = range(0.08, 0.41)
  const tx = x + cos(a) * bend,
    tz = z + sin(a) * bend
  line([x, y, z], [tx, y + h, tz], 0.097 * s, 0x986339, -1, 'taper')
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.61) / 15
    cyl(x + (tx - x) * t, y + h * t, z + (tz - z) * t, 0.106 * s, 0.041, 0x75533a, -1, 'pipe')
    if (i % 2 === 0) glow(x + (tx - x) * t, y + h * t, z + (tz - z) * t, 0.36, 0xffaa47, 0.36)
  }
  for (let i = 0; i < 18; i++) {
    let angle = i * 2.4 + a,
      f = i / 18,
      sz = range(0.82, 1.2) * s
    let r = (1.52 - 0.85 * f * f) * sz
    fronds.push([
      tx,
      y + h,
      tz,
      angle,
      r,
      sz * (0.86 + f * 0.98),
      sz * (1.66 - 0.95 * f),
      sz * range(0.15, 0.23),
      rand()
    ])
  }
  for (let i = 0; i < 4; i++)
    orb(tx + cos(i * 1.57) * 0.15, y + h - 0.11, tz + sin(i * 1.57) * 0.15, 0.21, 0.31, 0.2, 0x885024, -1)
  glow(tx, y + h - 0.26, tz, 2.81, 0xffb347, 0.31)
  pool(x, y + 0.017, z, 2.16, 0xffb95c, 0.31)
}
export function plantings() {
  const occupied = []
  for (let i = 0; i < 50; i++) {
    let t = i / 50
    let [x, z] = point(t, 1.45)
    if (z < -0.24 || z > 19.85 || x > 32.5) continue
    cyl(x, 0.51, z, 0.443, 0.28, limestone, -7)
    cyl(x, 0.665, z, 0.411, 0.069, leaf, -2)
    if (i % 3 === 1) cypress(x, 0.67, z, range(1.65, 2.5))
    else palm(x, 0.65, z, range(2.67, 4.65), range(0.79, 1.09))
  }
  for (let i = 0; i < 46; i++) {
    let [x, z] = point((i + 0.4) / 46, 0.63)
    if (z > -0.5) {
      lantern(x, 0.368, z, range(1.47, 1.74))
      occupied.push([x, z])
    }
  }
  for (let i = 0; i < 394; i++) {
    const t = rand()
    let [x, z, a] = point(t, 0.43 + rand() * 0.49)
    if (z < -0.39 || x > 33.25 || rand() < (z < 10 ? 0.54 : 0.05)) continue
    if (occupied.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 0.064)) continue
    occupied.push([x, z])
    person(x, 0.371, z, a + range(-0.26, 0.26), pick(['phone', 'phone', 'guest', 'guest', 'guest', 'chat', 'wave']))
  }
  for (let i = 0; i < 32; i++) {
    const v = 0.481,
      offset = (i + 0.56 * rand()) / 32
    person(0, 0, 0, 0, 'guest', (t) => {
      const s = mod(offset + (t * v) / 150, 1)
      const [x, z, a] = point(s, 0.967)
      const floor = 0.37 + 0.19 * Math.min(1, Math.max(0, (-z - 5.47) * 1.43))
      return [x, floor, z, a + PI / 2, v]
    })
  }
}
export function foliage() {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 8))
  for (const [name, start, n] of [
    ['root', 0, 3],
    ['leaf', 3, 4],
    ['param', 7, 2]
  ]) {
    g.setAttribute(
      name,
      new T.InstancedBufferAttribute(new Float32Array(fronds.flatMap((row) => row.slice(start, start + n))), n)
    )
  }
  g.instanceCount = fronds.length
  const m = mesh(
    g,
    shader(
      `
    attribute vec3 root;attribute vec4 leaf;attribute vec2 param;
    varying vec2 U;varying float value;
    uniform float time;
    void main(){
      float t=uv.y;
      float a=leaf.x+.06*sin(time*1.64933614+root.x+root.z+t)*t;
      float w=param.x*position.x*2.*pow(max(.001,sin(t*3.14159)),.53);
      vec3 p=root+vec3(cos(a)*t*leaf.y-sin(a)*w,leaf.z*t-leaf.w*t*t-.35*abs(w),sin(a)*t*leaf.y+cos(a)*w);
      value=param.y;
      U=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      `
    varying vec2 U;varying float value;
    void main(){
      float w=abs(U.x-.5)*2.;
      float barb=fract(29.*U.y-2.47*w);
      if(barb<.36*w&&fwidth(U.y)<.048)discard;
      vec3 col=mix(vec3(.007,.046,.023),vec3(.055,.172,.039),value);
      col*=.74+.44*barb+.42*U.y;
      col+=vec3(.16,.086,.008)*pow(1.-U.y,3.);
      col+=vec3(.09,.082,.025)*(1.-smoothstep(.0,.085,w));
      gl_FragColor=vec4(col,1.);
    }`,
      {},
      { side: T.DoubleSide }
    )
  )
  m.frustumCulled = false
  const pgeo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  for (const [name, start, n] of [
    ['root', 0, 3],
    ['size', 3, 2],
    ['light', 5, 3]
  ]) {
    pgeo.setAttribute(
      name,
      new T.InstancedBufferAttribute(new Float32Array(pools.flatMap((row) => row.slice(start, start + n))), n)
    )
  }
  pgeo.instanceCount = pools.length
  mesh(
    pgeo,
    shader(
      cutGLSL +
        `
    attribute vec3 root,light;attribute vec2 size;varying vec2 U;varying vec3 C;
    void main(){
      if(cut(root)){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 p=root;p.xz+=position.xy*size;
      U=uv;C=light;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      `
    varying vec3 C;varying vec2 U;
    void main(){gl_FragColor=vec4(C*pow(max(0.,1.-2.*length(U-.5)),2.1),1.);}
    `,
      {},
      { transparent: true, side: T.DoubleSide, forceSinglePass: true, depthWrite: false, blending: T.AdditiveBlending }
    )
  ).frustumCulled = false
}
