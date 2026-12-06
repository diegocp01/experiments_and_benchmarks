import * as THREE from 'three'

// Each car is built around its finished floor. Positive X is forward.
const doorRadius = 0.75
const steel = 0x9da7ad
const rubber = 0x181e27
const liner = 0xc7bfa5
const fluorescent = 0xffeed0

const boxShape = new THREE.BoxGeometry()
const round = new THREE.SphereGeometry(0.5, 8, 6)
const discX = new THREE.CylinderGeometry(0.5, 0.5, 1, 20).rotateZ(Math.PI / 2)
const wheel = discX.clone().rotateY(Math.PI / 2)
const surface = new THREE.PlaneGeometry()
const end = surface.clone().rotateY(Math.PI / 2)

function decals(line, destination, number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const g = canvas.getContext('2d')
  function rect(x, y, w, h, fill) {
    g.fillStyle = fill
    g.fillRect(x, y, w, h)
  }
  function title(label, x, y, font, fill) {
    g.font = font
    g.textAlign = 'center'
    g.fillStyle = fill
    g.fillText(label, x, y)
  }
  function badge(x, y, r) {
    g.fillStyle = line === 'A' ? '#1757cf' : '#8b9099'
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
    title(line, x, y + r * 0.49, 'bold ' + r * 1.38 + 'px Arial', 'white')
  }
  rect(0, 0, 1024, 512, '#0a0d10')
  badge(128, 128, 123)
  badge(317, 72, 50)
  title(destination, 693, 97, 'bold 73px monospace', '#ffac4b')
  // LED grid visible on close inspection.
  for (let x = 260; x < 1024; x += 5) rect(x, 0, 1, 144, '#10100f55')
  for (let y = 0; y < 144; y += 5) rect(256, y, 768, 1, '#10100f55')
  for (let i = 0; i < 2; i++) title('' + (number + i), 445 + i * 384, 239, 'bold 100px Arial', '#eee')
  for (let y = 0; y < 13; y++) rect(4, 270 + 10 * y, 242, 10, y % 2 ? '#eee' : '#cf283d')
  rect(4, 270, 99, 70, '#274579')
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 6 - (y % 2); x++) rect(11 + x * 16 + 8 * (y % 2), 274 + y * 7, 3, 3, 'white')
  rect(266, 270, 740, 64, '#f2bb44')
  title('STAND CLEAR OF THE DOORS', 636, 315, 'bold 41px Arial', '#171b1e')
  for (let i = 0; i < 3; i++) {
    const x = 260 + i * 252
    rect(x, 355, 240, 128, ['#963549', '#317591', '#dbc19b'][i])
    title(
      ['BROADWAY', 'NIGHT', 'MoMA'][i],
      x + 120,
      432,
      ['bold 38px Arial', 'italic 54px Georgia', 'bold 61px Arial'][i],
      i === 2 ? '#182e40' : '#ffebc8'
    )
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const vertexShader = `
attribute vec3 tint;
attribute vec2 part;
uniform float doors;
varying vec3 rgb, n, eye, p;
varying vec2 tc;
varying float finish;
void main() {
  p = position;
  p.x += part.y * doors;
  vec4 q = modelViewMatrix * vec4(p, 1.);
  eye = (-q.xyz) * mat3(modelViewMatrix);
  n = normal;
  rgb = tint;
  tc = uv;
  finish = part.x;
  gl_Position = projectionMatrix * q;
}`

const fragmentShader = `
uniform sampler2D atlas;
uniform vec2 bounds;
uniform float shift, warning;
varying vec3 rgb, n, eye, p;
varying vec2 tc;
varying float finish;

void main(){
  float x = p.x + shift;
  if (x<bounds.x || x>bounds.y) discard;
  vec3 V=normalize(eye);
  vec3 N=normalize(n);
  N *= sign(dot(V,N));
  vec3 R=reflect(-V,N);
  float tunnel=mix(.28,1.,smoothstep(0.,4.,bounds.y-abs(x)));
  float light=tunnel*(.79+.21*cos(x*1.0833));
  float stripe=exp(-6.*abs(R.y-.23)) + .26*exp(-12.*abs(R.y+.28));
  vec3 cool=vec3(.72,.93,1.22);
  float sky=.57+.42*N.y;
  vec3 c=rgb;
  float opacity=1.;
  if(finish < .5) {
    c *= cool*sky*light;
  } else if(finish < 1.5) {
    // Broad station reflections between brushed-metal highlights.
    float ripple=cos(p.y*209.)*max(0.,1.-fwidth(p.y)*90.);
    float gloss=(.16+sky*.33+stripe*.85+.04*ripple)*light;
    gloss *= mix(.39,1.,smoothstep(-.2,.65,p.y));
    c *= gloss*cool;
    // Reflect the long fixtures as broken streaks across the curved roof.
    float luminaire=.42+.58*smoothstep(-.75,-.48,cos((x+R.x*2.2)*1.0833));
    float glint=exp(-12.*abs(R.y-.70))*smoothstep(2.33,2.51,p.y);
    c += cool * light * (.44 * luminaire * glint + .22 * exp(-13.*abs(p.y-2.19)));
  } else if(finish < 2.5) {
    float falloff = mix(.37,1.22,smoothstep(.0,2.,p.y));
    c *= vec3(1.78,1.46,1.09)*falloff*(1.04+.52*N.y);
  } else if(finish < 3.5) {
    c *= 3.;
  } else if(finish < 4.5) {
    c *= 15.;
  } else if(finish < 5.5) {
    c *= .06+warning*4.;
  } else if(finish < 7.5) {
    c = texture2D(atlas,tc).rgb*(finish>6.5?2.1:.84);
  } else if(finish < 8.5) {
    c = vec3(.025,.048,.06)+cool*.36*stripe*light;
    c += vec3(.93,.64,.29)*smoothstep(1.47,1.91,p.y);
    opacity=.23+.46*pow(1.-abs(dot(V,N)),3.);
  } else {
    // A pair of tapered light pools travel along the tracks.
    float d=tc.x;
    float off=(tc.y-.5)*2./(.17+.83*d);
    c *= exp(-3.1*off*off)*pow(1.-d,2.);
  }
  gl_FragColor=vec4(c,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// One opaque draw per train, plus independent glazing and additive light.
function batch() {
  const positions = [],
    normals = [],
    colors = [],
    parts = [],
    uvs = [],
    indices = []
  const color = new THREE.Color()
  const normal = new THREE.Vector3()
  function add(geometry, x, y, z, w, h, d, tint, finish = 0, slide = 0, decal) {
    const { position, normal: ns, uv } = geometry.attributes
    const base = positions.length / 3
    color.setHex(tint)
    for (let i = 0; i < position.count; i++) {
      positions.push(x + w * position.getX(i), y + h * position.getY(i), z + d * position.getZ(i))
      normal.set(ns.getX(i) / w, ns.getY(i) / h, ns.getZ(i) / d).normalize()
      normals.push(normal.x, normal.y, normal.z)
      colors.push(color.r, color.g, color.b)
      parts.push(finish, slide)
      const u = uv.getX(i),
        v = uv.getY(i)
      if (decal) {
        const [a, b, c, e] = decal
        uvs.push((a + u * c) / 1024, 1 - (b + (1 - v) * e) / 512)
      } else uvs.push(u, v)
    }
    for (const i of geometry.index.array) indices.push(base + i)
  }
  function mesh(uniforms, params) {
    const geometry = new THREE.BufferGeometry()
    for (const [name, data, size] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['tint', colors, 3],
      ['part', parts, 2],
      ['uv', uvs, 2]
    ])
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    geometry.setIndex(indices)
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      ...params
    })
    return new THREE.Mesh(geometry, material)
  }
  return { add, mesh }
}

function makeCar(body, glass, center, spacing, doorGap, car, line) {
  const length = spacing - 0.54,
    half = length / 2
  const number = [256 + car * 384, 145, 378, 110]
  const exterior = car === 1 ? 1 : -1
  const box = (x, ...args) => body.add(boxShape, x + center, ...args)
  const ball = (x, ...args) => body.add(round, x + center, ...args)

  // Bolsters, axle boxes, springs, third rail shoes and service cabinets.
  box(0, -0.15, 0, length, 0.28, 2.92, 0x404852, 1)
  box(0, -0.015, 0, length, 0.03, 2.83, 0x525665, 2)
  for (const s of [-1, 1]) {
    const truck = s * (half - 2.45)
    box(truck, -0.5, 0, 2.94, 0.46, 1.32, 0x1d262c)
    for (const side of [-1, 1]) {
      for (const dx of [-1, 1]) {
        const x = truck + dx
        body.add(wheel, x + center, -0.63, 0.75 * side, 0.84, 0.84, 0.14, 0x8c817e, 1)
        body.add(wheel, x + center, -0.63, 0.84 * side, 0.67, 0.67, 0.07, 0x282b32)
        box(x, -0.65, 1.09 * side, 0.34, 0.34, 0.33, 0x59616a, 1)
        for (let i = 0; i < 4; i++) box(x, -0.35 - 0.06 * i, 1.11 * side, 0.23, 0.044, 0.23, 0x635c54, 1)
      }
      box(truck, -0.61, 1.06 * side, 2.62, 0.19, 0.13, 0x495256)
      box(truck, -0.78, 1.27 * side, 0.55, 0.16, 0.36, 0x36373a)
    }
  }
  for (const x of [-2.26, 0, 2.26]) box(x, -0.56, 0, 2.06, 0.57, 2.25, 0x313637)
  for (let i = -12; i <= 12; i++) box(i * 0.075, -0.57, 0, 0.036, 0.44, 2.29, 0x485355)

  // Elliptical roof with turned shoulders and a shallow ventilation well.
  body.add(discX, center, 2.43, 0, length, 0.82, 3, steel, 1)
  box(0, 2.29, 0, length, 0.31, 2.99, steel, 1)
  box(0, 2.028, 0, length - 0.1, 0.038, 2.81, liner, 2)
  for (const x of [-doorGap, doorGap]) {
    box(x, 2.8, 0, 2.78, 0.18, 1.19, 0x535a5d, 1)
    for (let i = -11; i <= 11; i++) box(x + i * 0.112, 2.894, 0, 0.052, 0.02, 1.1, 0x252b32)
  }

  let riderIndex = car * 19 + line * 41
  function rider(x, z, s, seated) {
    const i = ++riderIndex
    const shoulder = 1.37 + (i % 7) * 0.023 - (seated ? 0.41 : 0)
    const coat = [0x161c22, 0x928b7e, 0x713b2b, 0x252639, 0x415467, 0x474834, 0x191e27][i % 7]
    const skin = [0xba795b, 0x735046, 0xe0b38e, 0x996045, 0xdf9776][i % 5]
    const hair = [0x251c1f, 0x171820, 0x644b35][i % 3]
    const pants = i % 2 ? 0x343d46 : 0x232631
    ball(x, shoulder - 0.255, z, 0.39, 0.74, 0.274, coat, 2)
    ball(x, shoulder + 0.154, z, 0.206, 0.275, 0.22, skin, 2)
    ball(x, shoulder + 0.217, z + s * 0.029, 0.22, i % 4 ? 0.17 : 0.26, 0.218, hair, 2)
    for (const side of [-1, 1]) {
      const foot = z - s * (seated ? 0.36 : 0)
      if (seated) box(x + side * 0.091, 0.51, z - s * 0.176, 0.15, 0.146, 0.4, pants, 2)
      box(x + side * 0.091, seated ? 0.27 : 0.48, foot, 0.115, seated ? 0.46 : 0.86, 0.15, pants, 2)
      box(x + side * 0.091, 0.048, foot - s * 0.049, 0.128, 0.093, 0.24, rubber, 2)
      ball(x + side * 0.182, shoulder - 0.23, z, 0.12, 0.53, 0.121, coat, 2)
      ball(x + side * 0.163, shoulder - 0.46, z - s * 0.038, 0.084, 0.137, 0.086, skin, 2)
    }
  }

  for (const s of [-1, 1]) {
    const sideBox = (x, y, z, w, h, d, ...args) => box(x, y, z * s, w, h, d, ...args)
    const sticker = (x, y, z, w, h, rect, finish = 6, slide = 0) =>
      body.add(surface, x + center, y, z * s, w * s, h, 1, 0xffffff, finish, slide, rect)
    sideBox(0, 1.994, 0.79, length - 0.15, 0.027, 0.127, fluorescent, 3)
    sideBox(0, 1.85, 0.62, length - 1, 0.032, 0.032, 0xe1c495, 2)
    sideBox(0, 2.25, 1.507, length - 0.06, 0.024, 0.027, 0xc4cad1, 1)
    sideBox(0, -0.054, 1.476, length, 0.087, 0.064, 0xc4cad1, 1)

    // Pocket doors retract between inner liner and outer steel skins.
    for (const x of [-doorGap, 0, doorGap]) {
      sideBox(x, 2.086, 1.451, 1.5, 0.1, 0.099, rubber)
      for (const k of [-1, 1]) {
        const slide = s === 1 ? k * (doorRadius + 0.02) : 0
        const dx = x + k * doorRadius * 0.5
        const leaf = (off, y, w, h, tint, finish) => sideBox(dx + off, y, 1.412, w, h, 0.038, tint, finish, slide)
        leaf(0, 0.456, 0.75, 0.91, steel, 1)
        leaf(0, 1.981, 0.75, 0.12, steel, 1)
        for (const b of [-1, 1]) {
          leaf(0.321 * b, 1.417, 0.108, 1.014, steel, 1)
          leaf(0.261 * b, 1.417, 0.026, 1.014, rubber, 0)
          leaf(0, 1.417 + b * 0.489, 0.51, 0.035, rubber, 0)
        }
        glass.add(surface, center + dx, 1.416, 1.412 * s, 0.52, 1, 1, 0xffffff, 8, slide)
        sideBox(dx - k * 0.363, 1.015, 1.438, 0.024, 2.03, 0.01, rubber, 0, slide)
        sticker(dx, 0.824, 1.435, 0.576, 0.055, [266, 270, 740, 64], 6, slide)
        sideBox(x + k * 0.769, 1.068, 1.479, 0.046, 2.136, 0.074, rubber)
      }
      sideBox(x, 2.116, 1.512, 0.17, 0.048, 0.027, 0xff2918, s === 1 ? 5 : 0)
    }
    const spans = [
      [-half, -doorGap - 0.75],
      [-doorGap + 0.75, -0.75],
      [0.75, doorGap - 0.75],
      [doorGap + 0.75, half]
    ]
    for (const [i, [left, right]] of spans.entries()) {
      const width = right - left,
        middle = (left + right) / 2
      const lo = left + (i === 0 ? 0.25 : 0.84),
        hi = right - (i === 3 ? 0.25 : 0.84)
      const window = (lo + hi) / 2,
        w = hi - lo
      function wall(x, y, dx, dy) {
        sideBox(x, y, 1.468, dx, dy, 0.059, steel, 1)
        sideBox(x, y, 1.361, dx, dy, 0.042, liner, 2)
      }
      wall(middle, 0.404, width, 0.828)
      wall(middle, 1.99, width, 0.29)
      wall((lo + left) / 2, 1.334, lo - left, 1.035)
      wall((right + hi) / 2, 1.334, right - hi, 1.035)
      for (let j = 0; j < 6; j++) {
        sideBox(middle, 0.128 + j * 0.11, 1.499, width - 0.058, 0.039, 0.029, 0xb6c0c5, 1)
        sideBox(middle, 0.104 + j * 0.11, 1.498, width - 0.059, 0.019, 0.009, 0x5a636c, 1)
      }
      for (const k of [-1, 1]) {
        sideBox(window + (k * w) / 2, 1.332, 1.477, 0.071, 1.084, 0.069, rubber)
        sideBox(window, 1.332 + k * 0.51, 1.477, w, 0.068, 0.069, rubber)
      }
      glass.add(surface, center + window, 1.332, s * 1.47, w, 1.025, 1, 0xffffff, 8)
      sideBox(window, 1.65, 1.478, w, 0.031, 0.061, 0x6e797c, 1)
      if (i === 1 || i === 2) {
        sticker(window, 2.005, 1.502, 1.46, 0.267, [256, 0, 768, 144], 7)
        sticker(lo - 0.387, 1.576, 1.502, 0.474, 0.252, [4, 270, 242, 130])
        sticker(hi + 0.395, 1.44, 1.328, -0.64, 0.38, [260 + ((i + car) % 3) * 252, 355, 240, 128])
      } else sticker(middle, 2.004, 1.502, 0.715, 0.215, number)
      const cab = exterior === 1 ? i === 3 : i === 0
      if (cab) {
        sideBox(window, 1.34, 1.345, w, 1.05, 0.04, 0x172332)
        continue
      }
      sideBox(window, 1.787, 1.374, w - 0.106, 0.028, 0.012, fluorescent, 3)
      sideBox(middle, 0.413, 1.042, width - 0.25, 0.093, 0.53, 0x457997, 2)
      sideBox(middle, 0.696, 1.283, width - 0.256, 0.454, 0.08, 0x4d83a4, 2)
      for (const pos of [left + 0.16, right - 0.16]) sideBox(pos, 1, 0.755, 0.028, 1.99, 0.028, 0xf4e0ae, 2)
      const variation = (car + line + i + (s + 1) / 2) % 3
      for (let j = 0; j < Math.floor(width / 0.6) - 1; j++) {
        if ((j + variation) % 3 === 0) continue
        rider(left + 0.58 + j * 0.581, s * 1.027, s, true)
      }
      if (variation !== 1) rider(middle + 0.27 * s, s * 0.248, s, false)
    }
  }

  for (const dir of [-1, 1]) {
    const x = dir * half
    const plate = (depth, y, z, h, w, tint, finish = 0) => box(x + dir * depth, y, z, 0.024, h, w, tint, finish)
    plate(-0.044, 1.07, 0, 2.165, 2.97, steel, 1)
    if (dir !== exterior) {
      for (let j = 0; j < 6; j++) box(x + dir * j * 0.05, 1.06, 0, 0.046, 2.26, 1.87 + (j % 2) * 0.09, 0x20252e)
      continue
    }
    // Dark wrap-around mask, twin windscreens, destination disk and escape door.
    plate(0.014, 1.53, 0, 1.7, 2.83, rubber)
    body.add(discX, center + x + dir * 0.02, 2.36, 0, 0.022, 0.82, 2.86, rubber)
    plate(0.032, 1.017, 0, 2.1, 0.74, 0x7e878e, 1)
    plate(0.049, 1.46, 0, 1.09, 0.622, rubber)
    plate(0.07, 1.45, 0, 0.963, 0.5, 0x375268, 1)
    plate(0.07, 0.731, 0.23, 0.042, 0.119, 0xddddce, 1)
    body.add(end, center + x + dir * 0.061, 2.387, 0, 1, 0.535, dir * 0.535, 0xffffff, 7, 0, [0, 0, 256, 256])
    body.add(end, center + x + dir * 0.045, 2.274, 0.88 * dir, 1, 0.18, dir * 0.55, 0xffffff, 6, 0, number)
    for (const s of [-1, 1]) {
      plate(0.031, 1.489, s * 0.89, 1.113, 0.84, 0x294355, 1)
      plate(0.05, 1.94, s * 0.89, 0.05, 0.84, 0x526578, 1)
      plate(0.058, 1.26, s * 0.74, 0.557, 0.022, rubber)
      plate(0.027, 0.488, s * 0.965, 0.389, 0.795, rubber)
      plate(0.082, 0.67, s * 0.412, 1.195, 0.035, steel, 1)
      for (const [j, z] of [0.802, 1.126].entries()) {
        const active = dir === 1 ? j === 1 : j === 0
        const bulb = j === 1 ? 0xffedcf : 0xff1208
        body.add(discX, center + x + dir * 0.054, 0.514, z * s, 0.083, 0.284, 0.284, steel, 1)
        body.add(
          discX,
          center + x + dir * 0.1,
          0.514,
          z * s,
          0.035,
          0.207,
          0.207,
          active ? bulb : 0x422b23,
          active ? 4 : 0
        )
      }
      plate(0.011, -0.402, s * 0.95, 0.44, 0.625, 0x343a40, 1)
      plate(0.096, -0.027, s * 0.88, 0.16, 1.12, steel, 1)
    }
    box(x, -0.44, 0, 0.59, 0.21, 0.3, 0x282b30)
    box(x + dir * 0.31, -0.44, 0, 0.21, 0.308, 0.423, 0x515051, 1)
  }
}

const lines = [
  { spacing: 18, gap: 5.5, z: 9.75, angle: 0, phase: 0, destination: 'FAR ROCKAWAY' },
  { spacing: 18, gap: 5.5, z: -12.5, angle: Math.PI, phase: 14, destination: 'INWOOD 207 ST' },
  { spacing: 16, gap: 4.9, z: -0.5, angle: -Math.PI / 2, phase: 28, destination: 'CANARSIE' }
]

const cycle = (time, index) => ((time + lines[index].phase + 2) % 30) - 2

// Constant acceleration near the platform, limited to cruising speed beyond it.
function offset(t) {
  const seconds = Math.min(0, t - 5.8) + Math.max(0, t - 20)
  const s = Math.abs(seconds)
  return Math.sign(seconds) * (s < 5 ? 0.99 * s * s : 9.9 * (s - 2.5))
}

export function trainHead(time, index) {
  const x = offset(cycle(time, index)) + lines[index].spacing - 0.17
  return index === 2 ? x - 0.5 : index === 1 ? -x : x
}

export function buildTrains({ scene, updates }) {
  const horizontal = surface.clone().rotateX(-Math.PI / 2)
  lines.forEach(({ spacing, gap, z, angle, destination }, index) => {
    const train = new THREE.Group()
    const lower = index === 2
    const edge = lower ? 17.5 : 24
    const uniforms = {
      atlas: { value: decals(lower ? 'L' : 'A', destination, [5182, 5207, 8284][index]) },
      bounds: { value: new THREE.Vector2(-edge, edge) },
      doors: { value: 0 },
      warning: { value: 0 },
      shift: { value: 0 }
    }
    const body = batch(),
      glass = batch(),
      beams = batch()
    for (let car = 0; car < 2; car++) makeCar(body, glass, (car - 0.5) * spacing, spacing, gap, car, index)
    for (const s of [-1, 1]) {
      const nose = spacing - 0.151
      beams.add(horizontal, nose + 4.75, -1.045, 1.126 * s, 9.5, 1, 3.6, 0x7b7361, 9)
      beams.add(surface, nose + 5, 0.514, 1.126 * s, 10, 1.98, 1, 0x685f54, 9)
      beams.add(horizontal, nose + 5, 0.513, 1.126 * s, 10, 1, 1.98, 0x453f39, 9)
    }
    const solid = body.mesh(uniforms)
    const panes = glass.mesh(uniforms, { transparent: true, depthWrite: false })
    const beamsMesh = beams.mesh(uniforms, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    train.add(solid, panes, beamsMesh)
    train.traverse((o) => {
      o.userData.dynamic = true
    })
    train.rotation.y = angle
    train.position.set(lower ? 21.25 : 0, lower ? -15.95 : -10.3, z)
    scene.add(train)
    updates.push((time) => {
      const t = cycle(time, index)
      const x = offset(t)
      if (lower) train.position.z = x + z
      else train.position.x = index === 1 ? -x : x
      uniforms.shift.value = x
      uniforms.doors.value = THREE.MathUtils.smoothstep(t, 6.2, 7.2) - THREE.MathUtils.smoothstep(t, 18, 19.2)
      uniforms.warning.value = t > 16.9 && t < 19.25 ? 0.5 - 0.5 * Math.cos(t * 16) : uniforms.doors.value * 0.42
      train.visible = x < edge + spacing + 0.3 && x > -edge - spacing - 10
    })
  })
}
