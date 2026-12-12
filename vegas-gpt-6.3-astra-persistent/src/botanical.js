import {
  T,
  PI,
  TAU,
  sin,
  cos,
  mesh,
  shader,
  noiseGLSL,
  put,
  ball,
  orb,
  line,
  glow,
  animate,
  makeGroup,
  color
} from './world.js'

// Keep the planting stream independent of the hotel and its guests.
let seed = 43007835
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const between = (a, b) => a + (b - a) * random()
const choose = (a) => a[Math.floor(random() * a.length)]
const centers = [],
  tints = []
export function bloom(x, y, z, d, c) {
  centers.push(x, y, z, d)
  tints.push(...color(c).multiplyScalar(between(0.66, 1.35)).toArray(), random() * TAU)
}
function flowers() {
  const positions = [],
    indices = [],
    st = []
  // Rounded petals unfurl in three staggered whorls.
  for (let layer = 0; layer < 3; layer++)
    for (let petal = 0; petal < 7 - layer; petal++) {
      const a = (petal * TAU) / (7 - layer) + layer * 1.262,
        base = positions.length / 3
      const rad = 0.478 - 0.119 * layer
      for (let j = 0; j < 4; j++) {
        const u = j / 3
        for (let k = -1; k <= 1; k++) {
          const span = k * (0.027 + 0.477 * Math.sqrt(Math.max(0.02, sin(u * 2.65))))
          const x = (0.025 + rad * u) * (1 - 0.147 * k * k)
          positions.push(
            cos(a + span) * x,
            (0.19 + layer * 0.23) * u + 0.131 * sin(u * PI) + 0.062 * k * k * u - 0.137,
            sin(a + span) * x
          )
          st.push(u, k * 0.48 + 0.5)
          if (k === 1 || j === 3) continue
          const p = base + j * 3 + k + 1
          indices.push(p, p + 1, p + 3, p + 1, p + 4, p + 3)
        }
      }
    }
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(st, 2))
  g.setIndex(indices)
  g.setAttribute('center', new T.InstancedBufferAttribute(new Float32Array(centers), 4))
  g.setAttribute('pigment', new T.InstancedBufferAttribute(new Float32Array(tints), 4))
  g.instanceCount = centers.length / 4
  const m = mesh(
    g,
    shader(
      `
    attribute vec4 center,pigment;
    varying vec3 P,C;varying vec2 st;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position;
      p.xz=rot(pigment.w)*p.xz;
      p.yz=rot(.665+.521*cos(pigment.w*6.3))*p.yz;
      p.xy=rot(.61*sin(pigment.w*11.31))*p.xy;
      P=center.xyz+p*center.w;
      C=pigment.rgb;st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
      `
    varying vec3 P,C;varying vec2 st;
    void main(){
      vec3 n=normalize(cross(dFdx(P),dFdy(P)));
      float diffuse=abs(dot(n,vec3(-.35,.81,.46)));
      float u=clamp(st.x,0.,1.);
      vec3 petal=mix(vec3(.945,.398,.023),C,smoothstep(.03,.51,u));
      float silk=pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-P)))),3.);
      vec3 col=petal*(.31+.67*diffuse+.16*u)+silk*vec3(.15,.05,.027);
      col+=vec3(.18,.09,.06)*pow(u,6.);
      gl_FragColor=vec4(col,1.);
    }`,
      {},
      { side: T.DoubleSide }
    )
  )
  m.frustumCulled = false
}
const leaves = [],
  leafPaint = []
function leaf(x, y, z, w, c) {
  leaves.push(x, y, z, w)
  leafPaint.push(...color(c).multiplyScalar(between(0.46, 1.26)).toArray(), random() * TAU)
}
export function spray(x, y, z, r, n) {
  for (let j = 0; j < n; j++) {
    const a = random() * TAU,
      u = r * Math.sqrt(random())
    leaf(
      x + u * cos(a),
      y + r * between(-0.1, 0.45),
      z + u * sin(a),
      between(0.093, 0.215),
      choose([0x245e37, 0x344827, 0x71922f, 0x478636, 0x59873f])
    )
  }
}
export const trees = [
  [7.52, -9.63, 2.46],
  [9.17, -10.14, 3.7],
  [18.93, -9.74, 3.49],
  [19.922, -7.81, 2.694],
  [11.669, -10.99, 2.732],
  [16.423, -10.876, 3.61]
]
function orchard() {
  const bark = 0x634129
  for (const [x, z, h] of trees) {
    const root = [x, 0.565, z],
      fork = [x + 0.076, 0.57 + h * 0.354, z - 0.06]
    line(root, fork, h * 0.04, bark, -6, 'taper')
    for (let i = 0; i < 14; i++) {
      let a = i * 2.4,
        r = h * between(0.161, 0.358),
        t = between(0.617, 0.832)
      let branch = [x + cos(a) * r * 0.52, 0.57 + h * (t - 0.171), z + sin(a) * r * 0.52]
      line(fork, branch, h * 0.017, bark, -6, 'taper')
      for (let j = 0; j < 4; j++) {
        const b = a + between(-0.47, 0.47),
          radius = r * between(0.77, 1.16)
        const p = [x + radius * cos(b), 0.575 + h * (t + between(-0.05, 0.115)), z + radius * sin(b)]
        line(branch, p, h * 0.0078, bark, -6, 'taper')
        for (let k = 0; k < 67; k++) {
          const az = random() * TAU,
            cy = between(-1, 1),
            u = h * 0.153 * Math.cbrt(random())
          const rad = u * Math.sqrt(1 - cy * cy)
          const xx = p[0] + rad * cos(az),
            yy = p[1] + cy * u,
            zz = p[2] + rad * sin(az)
          const spring = h > 3.32 && yy > h * 0.881
          const c =
            spring && random() > 0.31
              ? choose([0xe2687a, 0xffa9b8, 0xe35076, 0xe7a8a9])
              : choose([0x296035, 0x225338, 0x376528, 0x4d862e, 0x37602a, 0x71954c])
          leaf(xx, yy, zz, between(0.095, 0.226), c)
          if (k === 0 && j % 2 === 0 && i % 2 === 0) {
            ball(xx, yy, zz, 0.024, 0xffde9e, 4)
            glow(xx, yy, zz, 0.73, 0xffc162, 0.78)
          }
        }
      }
    }
    for (let i = 0; i < 24; i++) {
      let u = i / 24,
        a = u * TAU * 4,
        r = h * 0.04 * (1 - 0.31 * u)
      ball(x + 0.076 * u + cos(a) * r, 0.651 + u * h * 0.338, z - 0.06 * u + sin(a) * r, 0.013, 0xffd681, 3.81)
    }
  }
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  g.setAttribute('leaf', new T.InstancedBufferAttribute(new Float32Array(leaves), 4))
  g.setAttribute('pigment', new T.InstancedBufferAttribute(new Float32Array(leafPaint), 4))
  g.instanceCount = leaves.length / 4
  const m = mesh(
    g,
    shader(
      `
    attribute vec4 leaf,pigment;varying vec3 C;varying vec2 U;
    uniform float time;
    void main(){
      float a=pigment.w+.052*sin(time*2.41+leaf.x*4.6);
      vec4 p=modelViewMatrix*vec4(leaf.xyz,1.);
      p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*vec2(1.,.533))*leaf.w;
      U=uv-.5;C=pigment.rgb;
      gl_Position=projectionMatrix*p;
    }`,
      `
    varying vec3 C;varying vec2 U;
    void main(){
      if(abs(U.y)>.5-1.999*U.x*U.x)discard;
      float mid=1.-smoothstep(.0,.032,abs(U.y));
      gl_FragColor=vec4(C*(.754+U.y*.74+mid*.31),1.);
    }`,
      {},
      { side: T.DoubleSide }
    )
  )
  m.frustumCulled = false
}
function pond() {
  const x = 13.689,
    z = -9.478,
    y = 0.836
  const g = new T.CircleGeometry(1.612, 72)
  g.rotateX(-PI / 2)
  const water = mesh(
    g,
    shader(
      `
    varying vec2 st;
    void main(){st=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
      `
    varying vec2 st;uniform float time;
    ` +
        noiseGLSL +
        `
    void main(){
      vec2 p=st*vec2(1.,1.97);
      float w=fbm(p*5.45+time*vec2(.79,-.546));
      float r=length(st);
      float caustic=pow(1.-abs(noise(p*8.+w*3.)-.57),19.);
      vec3 c=mix(vec3(.004,.058,.083),vec3(.038,.392,.326),w*w+.56*caustic);
      float shine=pow(.5+.5*sin(40.*r+w*11.-time*2.6),6.);
      c+=vec3(.976,.735,.316)*exp(-abs(st.x+.16*w)*4.)*shine*.78;
      c*=1.-.73*smoothstep(1.36,1.64,r);
      gl_FragColor=vec4(c,.755);
    }`,
      {},
      { transparent: true, depthWrite: false }
    )
  )
  water.position.set(x, y, z)
  for (let i = 0; i < 3; i++) {
    const radius = 0.524 + i * 0.193
    const fish = makeGroup(() => {
      orb(0, 0, 0, 0.209, 0.049, 0.078, 0xffdbb6, 0.86)
      orb(0.063, 0.014, 0.004, 0.085, 0.037, 0.077, 0xff7726, 0.82)
      orb(-0.024, 0.019, -0.004, 0.043, 0.029, 0.055, 0xe45524, 0.81)
      for (let s of [-1, 1]) orb(-0.109, 0.003, 0.029 * s, 0.083, 0.021, 0.039, 0xffb245, 0.71, 0.57 * s)
    })
    animate.push((t) => {
      const a = (i * TAU) / 3 + (0.52 - i * 0.081) * t
      fish.position.set(x + radius * sin(a), 0.828, z + radius * cos(a))
      fish.rotation.y = a + 0.121 * sin(t * 6.9 + i)
    })
  }
  for (let j = 0; j < 16; j++) {
    const a = (j * TAU) / 16 + 0.03,
      r = 1.391 + 0.073 * sin(j * 4.71)
    put('round', x + cos(a) * r, y + 0.006, z + sin(a) * r, 0.211, 0.017, 0.136, 0x378151, -2, -a)
    if (j % 3 === 0) bloom(x + cos(a) * r, y + 0.051, z + sin(a) * r, 0.159, 0xffceda)
  }
  // Layered lotus beneath the pavilion.
  for (let layer = 0; layer < 3; layer++) {
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.4 * layer) * TAU) / 10
      const r = 0.267 - 0.064 * layer
      put(
        'sphere',
        x + sin(a) * r,
        y + 0.127 + 0.104 * layer,
        z + cos(a) * r,
        0.209,
        0.079,
        0.48,
        layer === 0 ? 0xf57988 : layer === 1 ? 0xffacb4 : 0xffdeaa,
        0.876,
        [-0.38 - 0.369 * layer, a, 0, 'YXZ']
      )
    }
  }
  ball(x, y + 0.373, z, 0.131, 0xffbf44, 1.86)
  glow(x, y + 0.397, z, 1.739, 0xffb852, 0.52)
  // Hanging trails of wisteria, with individual purple florets.
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12
    for (let k = 0; k < 10; k++) {
      const b = a + 0.072 * (k - 4.5),
        r = 1.403,
        f = between(0.159, 0.486)
      const xx = x + r * cos(b),
        zz = z + r * sin(b)
      for (let l = 0; l < 8; l++) {
        const t = l / 8
        const ink = t < 0.29 ? 0x669539 : choose([0xc476d8, 0xba6fc2, 0x994ebb, 0xf3c4f6])
        leaf(xx + between(-0.043, 0.043), 2.972 - f * t, zz + between(-0.044, 0.044), 0.115 - t * 0.057, ink)
      }
    }
  }
}
export function botanicals() {
  pond()
  orchard()
  flowers()
}
