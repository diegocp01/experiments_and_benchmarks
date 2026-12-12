import {
  T,
  PI,
  TAU,
  sin,
  cos,
  box,
  put,
  ball,
  orb,
  cyl,
  line,
  cable,
  arc,
  glow,
  local,
  mesh,
  shader,
  noiseGLSL,
  label,
  rand,
  range,
  pick,
  color
} from './world.js'
import { person, stroll } from './people.js'
import { deal } from './blackjack.js'
import { polished, floorPanels } from './render.js'
import { roomsGLSL } from './lighting.js'
import { bloom, spray, trees } from './botanical.js'
import { cypress, pool } from './garden.js'
const gold = 0xffc46a,
  brass = 0xc8853d,
  ivory = 0xf3dfba,
  walnut = 0x60301f,
  clay = 0xc5572e,
  emerald = 0x18524f,
  bronze = 0x483025,
  glass = 0x3d596c,
  iron = 0x252129,
  white = 0xfff6d8
const y = 0.566
export function column(x, z, bottom, h, r = 0.159) {
  cyl(x, bottom + h / 2, z, r, h, ivory, -8, 'taper')
  for (let u of [0, h - 0.238]) {
    box(x, bottom + u + 0.048, z, r * 2.87, 0.096, r * 2.87, ivory, -6)
    cyl(x, bottom + u + 0.124, z, r * 1.26, 0.068, brass, -1)
    cyl(x, bottom + u + 0.191, z, r * 1.13, 0.099, ivory, -8)
  }
  for (let j = 0; j < 8; j++) {
    let a = (j * PI) / 4
    line(
      [x + cos(a) * r, bottom + 0.241, z + sin(a) * r],
      [x + cos(a) * r * 0.66, bottom + h - 0.241, z + sin(a) * r * 0.66],
      0.014,
      0xf2d6ad,
      0.47
    )
  }
  glow(x, bottom + 0.149, z + 0.061, 1.04, gold, 0.34, 1.5)
}
function marble(x, z, w, d, kind) {
  const g = new T.PlaneGeometry(w, d)
  g.rotateX(-PI / 2)
  const m = mesh(
    g,
    shader(
      `
    varying vec2 st,U;varying vec3 P;varying vec4 screen;uniform mat4 refVP;
    void main(){
      st=position.xz;U=uv;P=(modelMatrix*vec4(position,1.)).xyz;
      screen=refVP*vec4(P,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }
  `,
      `varying vec2 st,U;varying vec3 P;varying vec4 screen;
  uniform float kind,gloss;
  uniform sampler2D reflection;
  ` +
        noiseGLSL +
        roomsGLSL +
        `
  void main(){
    vec2 p=st;
    vec2 grid=abs(fract(p*2.)-.5);
    float f=fbm((p+fbm(p*2.))*3.8);
    float streak=smoothstep(.044,.0,abs(f-.35));
    vec3 c=mix(vec3(.74,.52,.31),vec3(.29,.18,.084),streak*.64);
    if(kind==1.){
      float a=atan(p.y,p.x),r=length(p);
      if(abs(r-1.59)<.065||abs(r-1.34)<.029||r<.29)c=vec3(.15,.057,.029);
      if(r<1.3&&r>.27)c=mix(vec3(.059,.109,.104),vec3(.78,.42,.107),step(.46,.5+.5*cos(a*16.+sin(r*7.))));
      if(abs(r-.74)<.021)c=vec3(.88,.58,.31);
    }else if(kind==2.){
      vec2 t=fract(st*.81)-.5;
      float a=atan(t.x,t.y);
      float r=length(t);
      c=mix(vec3(.126,.011,.043),vec3(.247,.014,.046),.5+.5*cos(r*24.+sin(a*6.)));
      if(abs(r-.25-.09*sin(a*6.))<.015||abs(r-.53)<.014)c=vec3(.51,.192,.039);
      c*=.64+.53*noise(st*51.);
    }else if(kind==3.){
      c=vec3(.27,.285,.282)*(.85+.21*noise(p*12.));
    }
    float tile=.64+.36*(1.-smoothstep(.474,.5,max(grid.x,grid.y)));
    if(kind!=2.)c*=tile;
    vec3 v=normalize(cameraPosition-P);
    vec3 incident=roomField(P,vec3(0.,1.,0.),v,0.);
    c*=vec3(.265,.224,.186)+incident*1.15;
    c*=.68+.32*smoothstep(.0,.116,min(min(U.y,1.-U.y),min(U.x,1.-U.x)));
    if(gloss>.002&&kind!=2.){
      vec2 d=vec2(.0017,.0073)*(kind==3.?1.61:1.);
      vec2 uv=screen.xy/screen.w*.5+.5;
      uv+=d*vec2(noise(p*33.)-.5,f-.5);
      vec3 reflected=.30*texture2D(reflection,uv).rgb;
      reflected+=.21*(texture2D(reflection,uv+.61*d).rgb+texture2D(reflection,uv-.61*d).rgb);
      reflected+=.14*(texture2D(reflection,uv+d).rgb+texture2D(reflection,uv-d).rgb);
      float fres=.12+.51*pow(1.-clamp(v.y,0.,1.),4.);
      float intensity=gloss*fres*tile*(kind==3.?.64:1.);
      c=mix(c,min(reflected,vec3(3.6)),intensity);
    }
    gl_FragColor=vec4(c,1.);
  }`,
      { kind: { value: kind }, ...polished }
    )
  )
  m.position.set(x, y, z)
  floorPanels.push(m)
}
function chandelier(x, z, h, s) {
  cyl(x, h + 0.371 * s, z, 0.023 * s, 0.821 * s, brass, -1)
  for (let layer = 0; layer < 3; layer++) {
    let r = (0.39 + 0.18 * layer) * s,
      b = h + (0.179 * layer - 0.254) * s
    put('ring', x, b, z, 2 * r, 2 * r, 0.47 * s, brass, 0.69, [PI / 2, 0, 0])
    for (let i = 0; i < 14; i++) {
      let a = (i * TAU) / 14,
        t = x + r * cos(a),
        v = z + r * sin(a)
      line([x, h + 0.482 * s, z], [t, b, v], 0.009 * s, brass, -1)
      put('taper', t, b - 0.083 * s, v, 0.049 * s, 0.258 * s, 0.049 * s, 0xffe89c, 2.3)
      ball(t, b + 0.056 * s, v, 0.046 * s, white, 3.24)
    }
  }
  glow(x, h, z, s * 3.91, gold, 0.72)
  pool(x, y + 0.015, z, s * 3.2, gold, 0.29)
}
function glassFlowers() {
  // Fluted, cupped petals with individually rippled rims and translucent veins.
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 56, 9))
  let origins = [],
    params = [],
    colors = []
  const palette = [
    0xffb131, 0xeb2532, 0xe61466, 0x23b0fe, 0x3654f4, 0xff712a, 0x23dfb4, 0x71b63a, 0xf7c91c, 0xf23283, 0x964efd
  ]
  for (let j = 0; j < 215; j++) {
    let x = range(-3.98, 5.41),
      z = range(-10.94, -6.83),
      r = range(0.185, 0.53)
    let h = 4.088 - (r - 0.17) * 0.86 + range(-0.3, 0.38)
    if (j % 5 === 0) {
      z = range(-7.26, -6.77)
      h -= 0.304
    }
    origins.push(x, h, z, r)
    params.push(rand() * TAU, range(-0.74, 0.74), Math.floor(range(4, 10)), range(0.42, 1.08))
    let c = pick(palette)
    colors.push(...color(c).toArray())
    cyl(x, (h + 4.81) / 2, z, 0.008, 4.81 - h, brass, -1, 'pipe')
    if (j % 5 === 0) glow(x, h - 0.072, z, 1.74, c, 0.56)
  }
  geo.instanceCount = origins.length / 4
  for (let [name, ar, n] of [
    ['anchor', origins, 4],
    ['param', params, 4],
    ['tint', colors, 3]
  ])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(ar), n))
  const m = mesh(
    geo,
    shader(
      `
    attribute vec4 anchor,param;attribute vec3 tint;
    varying vec3 C,P,N;varying vec2 st;
    vec3 cup(float a,float t){
      float flute=sin(a*param.z+param.x);
      float r=t*(.93+.103*flute+.042*cos(a*3.));
      float z=r*sin(a);
      float x=r*cos(a);
      float y=-.031-.52*t*t+.24*t*t*flute+.047*t*sin(a*param.z*2.+.29*param.x);
      return vec3(x,y+param.y*x+.36*sin(param.x)*z,z);
    }
    void main(){
      float a=uv.x*6.283185;
      float t=uv.y;
      vec3 q=cup(a,t);
      N=normalize(cross(cup(a+.02,max(.003,t))-cup(a-.02,max(.003,t)),cup(a,t+.01)-q));
      P=anchor.xyz+anchor.w*q;
      C=tint*param.w;st=vec2(a,t);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
      `
    varying vec3 C,P,N;varying vec2 st;
    void main(){
      vec3 n=normalize(N);
      vec3 v=normalize(cameraPosition-P);
      vec3 r=reflect(-v,n);
      float t=clamp(st.y,0.,1.);
      float incidence=clamp(abs(dot(n,v)),0.,1.);
      float fres=pow(1.-incidence,2.9);
      float veins=.14*cos(st.x*29.+t*3.)+.17*cos(st.x*9.+t*4.3);
      float transmission=.48+.62*incidence+.24*abs(n.y);
      float rim=smoothstep(.936,1.,t);
      vec3 c=C*(transmission+veins+pow(1.-t,3.)*2.3)+vec3(.021,.006,.002);
      c+=rim*(.896*C+vec3(.539,.41,.291));
      c+=pow(1.-t,5.)*vec3(1.,.66,.21);
      float spec=pow(clamp(dot(r,vec3(.216,-.926,.304)),0.,1.),17.);
      float band=pow(max(0.,1.-abs(r.y-.031)),39.);
      c+=(.52*fres+spec*1.69+band*.51)*vec3(.947,.879,.76);
      gl_FragColor=vec4(c,.678+.263*max(fres,rim));
    }`,
      {},
      { side: T.DoubleSide, transparent: true, forceSinglePass: true }
    )
  )
  m.frustumCulled = false
}
export function lobby() {
  marble(0.61, -8.95, 10.81, 5.42, 1)
  glassFlowers()
  for (let x = -4.01; x <= 5.62; x += 1.58) {
    column(x, -11.39, y, 4.19, 0.152)
    box(x + 0.76, 2.51, -11.604, 1.42, 3.78, 0.116, 0x965536, -6)
    box(x + 0.76, 2.047, -11.51, 1.12, 2.42, 0.071, emerald, -6)
    arc(x + 0.76, 3.139, -11.417, 0.609, 0.729, 0, PI, 14, 0.044, gold, 0.69)
    box(x + 0.76, 2.039, -11.443, 0.951, 1.631, 0.062, brass, -1)
    box(x + 0.76, 2.039, -11.398, 0.888, 1.53, 0.036, 0x583b37, -6)
    for (let i = 0; i < 4; i++) box(x + 0.76, 1.556 + i * 0.249, -11.363, 0.65, 0.021, 0.013, gold, 0.58)
  }
  for (let s of [-1, 1]) {
    let x = 0.663 + s * 3.18
    box(x, 0.74, -10.229, 3.53, 0.35, 0.611, walnut, -6)
    box(x, 0.921, -10.229, 3.64, 0.079, 0.682, ivory, -6)
    box(x, 0.647, -9.916, 3.49, 0.023, 0.056, gold, 1.29)
    for (let j = -2; j <= 2; j++) {
      box(x + j * 0.668, 0.772, -9.908, 0.591, 0.211, 0.043, brass, -1)
      box(x + j * 0.668, 0.772, -9.878, 0.54, 0.163, 0.013, walnut, -6)
      if (j % 2 === 0) continue
      box(x + j * 0.668, 1.059, -10.24, 0.27, 0.149, 0.058, iron, -1)
      box(x + j * 0.668, 1.059, -10.201, 0.237, 0.125, 0.014, 0x34698e, 0.464)
      for (let line = 0; line < 3; line++)
        box(x + j * 0.668 - 0.026, 1.088 - line * 0.029, -10.189, 0.142, 0.009, 0.011, 0xffefc9, 0.571)
      box(x + j * 0.668 - 0.186, 0.974, -10.012, 0.199, 0.014, 0.141, ivory, -6, 0.144)
      cyl(x + j * 0.668, 1.001, -10.24, 0.02, 0.106, iron, -1)
      person(x + j * 0.668, y + 0.123, -10.748, 0, 'bell')
      person(x + j * 0.668, y, -9.597, PI, 'guest')
    }
    chandelier(x, -8.25, 3.05, 0.531)
    for (let u of [-1, 1]) column(x + u * 1.654, -6.59, y, 4.104, 0.144)
  }
  // Central arrangement and the polished brass luggage cart.
  cyl(0.59, 0.691, -8.908, 0.55, 0.251, brass, -1, 'round')
  cyl(0.59, 0.849, -8.908, 0.784, 0.103, walnut, -6, 'round')
  cyl(0.59, 1.143, -8.908, 0.238, 0.493, 0x3a86b5, -1, 'pot')
  for (let j = 0; j < 54; j++) {
    const a = rand() * TAU,
      r = rand() * 0.613,
      x = 0.59 + cos(a) * r,
      z = -8.908 + sin(a) * r,
      h = 1.64 + range(0, 0.47) - 0.33 * r
    line([0.59, 1.27, -8.908], [x, h, z], 0.009, 0x3e762c, -6)
    bloom(x, h, z, 0.174, pick([0xf8353a, 0xffc983, 0xfedacf, 0xff6462]))
    spray(x, h - 0.127, z, 0.099, 3)
  }
  for (let h of [0.976, 1, 1.351, 1.375]) cyl(0.59, h, -8.908, h < 1.1 ? 0.169 : 0.242, 0.019, brass, -1, 'round')
  local(-3.53, y, -7.474, 0.26, () => {
    box(0, 0.112, 0, 0.81, 0.073, 0.394, 0x842230, -6)
    for (let s of [-1, 1]) {
      cyl(s * 0.382, 0.466, 0, 0.016, 0.683, brass, -1)
      for (let u of [-1, 1]) ball(s * 0.291, 0.054, u * 0.144, 0.056, iron)
      box(s * 0.198, 0.275, 0, 0.311, 0.263, 0.287, s === 1 ? 0x90532f : 0x59334d, -6)
    }
    arc(0, 0.808, 0, 0.382, 0.281, 0, PI, 16, 0.021, gold, 0.38)
    ball(0, 1.124, 0, 0.054, gold, 0.8)
  })
  for (let j = 0; j < 9; j++)
    stroll(
      [
        [-3.43, y, -8.173],
        [-2.2, y, -9.09],
        [0.6, y, -9.888],
        [3.62, y, -9.04],
        [5.12, y, -7.28],
        [2.2, y, -6.94],
        [-1.68, y, -7.21]
      ],
      0.417,
      j / 9,
      j % 3 === 1 ? 'arrive' : 'guest'
    )
  person(-3.97, y, -7.119, 1.31, 'bell')
  person(1.531, y, -7.77, -0.97, 'phone')
  box(0.63, 2.311, -11.117, 3.199, 0.548, 0.121, brass, -1)
  label('B E L L A G I O', 0.63, 2.311, -11.042, 3.113, 0.472, '#ffdd8a', '#462616', 1.4)
}
function slot(x, z, a = 0) {
  let neon = pick([0xff2a59, 0x2cc9ff, 0xffb324, 0xf829cf, 0x6247fb])
  local(x, y, z, a, () => {
    box(0, 0.485, 0, 0.448, 0.97, 0.383, iron, -1)
    box(0, 0.193, 0.073, 0.491, 0.35, 0.41, 0x411a26, -6)
    box(0, 0.424, 0.154, 0.512, 0.093, 0.376, bronze, -1)
    box(0, 0.71, 0.202, 0.372, 0.416, 0.039, neon, -9)
    box(0, 0.722, 0.235, 0.318, 0.176, 0.019, white, -12)
    box(0, 1.053, 0.039, 0.496, 0.232, 0.35, neon, -9)
    for (let i = -1; i <= 1; i++) {
      box(i * 0.086, 0.517, 0.239, 0.062, 0.043, 0.02, ivory, 0.971)
      ball(i * 0.088, 1.052, 0.232, 0.039, gold, -11)
    }
    for (let s of [-1, 1]) {
      box(s * 0.227, 0.694, 0.213, 0.027, 0.564, 0.066, neon, 1.9)
      box(s * 0.217, 1.094, 0.231, 0.027, 0.18, 0.06, brass, -1)
      ball(s * 0.206, 1.188, 0.181, 0.034, neon, 2)
      ball(s * 0.144, 0.475, 0.283, 0.022, neon, 1.98)
    }
    box(0, 0.974, 0.221, 0.489, 0.021, 0.064, neon, 2.24)
    glow(0, 0.803, 0.294, 0.972, neon, 0.29)
    cyl(0, 0.03, 0.655, 0.137, 0.043, brass, -1)
    cyl(0, 0.099, 0.655, 0.037, 0.164, brass, -1)
    cyl(0, 0.175, 0.655, 0.128, 0.06, 0xb0384d, -6)
    box(0, 0.29, 0.786, 0.199, 0.172, 0.049, 0x7f2742, -6)
  })
  pool(x + sin(a) * 0.6, y + 0.011, z + cos(a) * 0.6, 1.313, neon, 0.137)
  if (rand() < 0.68) person(x + sin(a) * 0.624, y + 0.034, z + cos(a) * 0.624, a + PI, 'sit')
}
function cardTable(x, z, shade) {
  cyl(x, 0.74, z, 0.292, 0.312, brass, -1)
  put('round', x, 0.871, z, 1.978, 0.103, 1.177, walnut, -6)
  put('round', x, 0.931, z, 1.841, 0.024, 1.048, shade, -6)
  put('ring', x, 0.956, z, 1.85, 1.058, 0.611, 0x382328, -6, [PI / 2, 0, 0])
  deal(x, z, shade)
  for (let j = 0; j < 5; j++) {
    let a = j * 0.711 + 0.139
    const dx = cos(a),
      dz = sin(a)
    let xx = x + dx * 1.074,
      zz = z + dz * 0.683
    cyl(xx, 0.711, zz, 0.031, 0.238, brass, -1)
    cyl(xx, 0.773, zz, 0.113, 0.056, 0x902744, -6)
    if (j !== 2 || rand() > 0.53) person(xx, y + 0.072, zz, -PI / 2 - a, 'sit')
  }
  for (let i = 0; i < 25; i++) {
    const xx = x + ((i % 9) - 4) * 0.066 + range(-0.004, 0.004)
    const zz = z - 0.089 + 0.063 * Math.floor(i / 9) + range(-0.005, 0.005)
    const h = range(0.021, 0.073)
    const c = pick([0x252137, 0xdf233e, 0x314cb6])
    cyl(xx, 0.946 + h * 0.5, zz, 0.029, h, c, 0.53)
    cyl(xx, 0.949 + h, zz, 0.017, 0.005, white, 0.47)
    cyl(xx, 0.946 + h * 0.54, zz, 0.0297, 0.005, white, 0.49)
  }
  person(x, y + 0.039, z - 0.613, 0, 'dealer')
}
export function casino() {
  marble(-16.632, -8.909, 11.83, 5.55, 2)
  for (let i = 0; i < 18; i++) slot(-21.838 + i * 0.582, -11)
  for (let s of [-1, 1]) for (let j = 0; j < 4; j++) slot(-16.913 + s * 0.257, -8.983 + 0.562 * j, (s * PI) / 2)
  for (let j = 0; j < 4; j++) slot(-21.886 + j * 0.553, -7.678, 0.12)
  cardTable(-18.638, -7.364, 0x198461)
  cardTable(-14.535, -7.389, 0x126447)
  cardTable(-12.156, -8.368, 0x176473)
  for (let x = -21.3; x <= -11.1; x += 2.08) {
    box(x, 3.118, -11.403, 1.918, 2.331, 0.098, 0x4a0a1c, -6)
    arc(x, 3.478, -11.29, 0.883, 0.688, 0, PI, 13, 0.047, gold, 0.64)
    box(x, 3.27, -11.27, 1.39, 0.719, 0.082, 0x2f203e, -6)
    for (let j = 0; j < 3; j++)
      put('box', x + (j - 1) * 0.38, 3.26, -11.21, 0.225, 0.225, 0.038, j === 1 ? 0xfcc15b : 0xf62a5d, 1.74, [
        0,
        0,
        PI / 4
      ])
    for (let z of [-9.99, -7.81]) chandelier(x, z, 3.86, 0.685)
    column(x - 1.03, -11.19, y, 4.13, 0.127)
  }
  for (let x = -21.96; x <= -11.61; x += 0.3) {
    ball(x, 4.324, -6.796, 0.032, gold, -11)
    box(x, 4.69, -8.33, 0.048, 0.167, 4.45, brass, -1)
  }
  for (let j = 0; j < 8; j++)
    stroll(
      [
        [-21.84, y, -9.721],
        [-18.693, y, -9.728],
        [-16.83, y, -9.622],
        [-12.141, y, -9.535],
        [-11.42, y, -9.93],
        [-19.339, y, -10.06]
      ],
      0.39,
      j / 8
    )
  label('C A S I N O', -16.91, 2.749, -11.004, 3.08, 0.568, '#ffcc6b', '#541429', 2)
}
export function kitchen() {
  marble(-29.89, -6.396, 11.589, 6.717, 3)
  const steel = 0xbac1be
  box(-29.78, 2.553, -9.591, 11.49, 4.09, 0.104, 0xbdd4d1, -10)
  for (let i = 0; i < 21; i++) box(-35.254 + i * 0.531, 2.192, -9.512, 0.022, 3.19, 0.029, 0x869798, -10)
  for (let j = 0; j < 8; j++) box(-29.79, 0.824 + j * 0.372, -9.473, 11.49, 0.018, 0.034, 0x677777, -10)
  for (let i = 0; i < 6; i++) {
    const x = -34.61 + i * 1.79
    box(x, 2.19, -9.084, 1.732, 0.564, 0.651, steel, -1)
    box(x, 1.902, -8.822, 1.529, 0.053, 0.142, 0xefffff, 1.78)
    for (let n = 0; n < 21; n++) box(x - 0.748 + n * 0.075, 2.199, -8.746, 0.039, 0.367, 0.043, 0x485260, -1)
    box(x, 1.611, -9.239, 1.676, 0.051, 0.36, steel, -10)
    for (let q = 0; q < 10; q++) {
      const xx = x - 0.712 + q * 0.158
      if ((i + q) % 7 === 0) continue
      const fill = [0xc48937, 0xf0dec9, 0xb34027, 0x838852, 0x692120][(q + i * 3) % 5]
      cyl(xx, 1.717, -9.201, 0.047, 0.163, fill, -6)
      cyl(xx, 1.746, -9.201, 0.049, 0.056, ivory, -6)
      cyl(xx, 1.839, -9.201, 0.029, 0.087, fill, -6)
      cyl(xx, 1.892, -9.201, 0.031, 0.023, iron, -1)
    }
    box(x, 3.497, -9.154, 0.46, 2.245, 0.422, steel, -1)
    box(x, 0.855, -8.907, 1.724, 0.582, 0.863, steel, -1)
    for (let s of [-1, 1]) {
      box(x + s * 0.408, 0.815, -8.436, 0.638, 0.376, 0.065, iron, -1)
      const cooking = (i + (s + 1) * 0.5) % 3 !== 0
      box(x + s * 0.408, 0.796, -8.394, 0.536, 0.274, 0.03, cooking ? 0x91301a : 0x312e32, cooking ? 0.27 : 0)
      for (let rack = 0; rack < 3; rack++) {
        box(x + s * 0.408, 0.705 + rack * 0.082, -8.371, 0.489, 0.016, 0.021, steel, -1)
        if (cooking)
          for (let j = -2; j <= 2; j++)
            orb(x + s * 0.408 + j * 0.092, 0.741 + rack * 0.082, -8.374, 0.086, 0.059, 0.043, 0xe29950, 0.67)
      }
      if (cooking) glow(x + s * 0.408, 0.8, -8.325, 1.329, 0xff6a2b, 0.379, 0.584)
      box(x + s * 0.408, 0.991, -8.347, 0.553, 0.044, 0.076, ivory, -1)
      const xx = x + s * 0.372
      cyl(xx, 1.162, -8.819, 0.163, 0.034, 0x27313e, -1)
      for (let k = 0; k < 12; k++)
        ball(xx + 0.143 * sin((k * PI) / 6), 1.186, -8.819 + 0.143 * cos((k * PI) / 6), 0.017, 0x488cff, 2.97)
      if (cooking) {
        cyl(xx, 1.267, -8.819, 0.132, 0.17, steel, -10)
        cyl(xx, 1.358, -8.819, 0.139, 0.018, ivory, -1)
        ball(xx, 1.383, -8.819, 0.025, iron)
      } else {
        cyl(xx, 1.214, -8.819, 0.146, 0.043, 0x383239, -1)
        box(xx, 1.242, -8.604, 0.046, 0.039, 0.189, iron, -1)
      }
    }
    for (let j = 0; j < 8; j++) ball(x - 0.71 + j * 0.191, 1.089, -8.429, 0.048, j % 2 ? iron : 0xff5246, j % 2 ? 0 : 1)
  }
  for (let j = 0; j < 3; j++) {
    const x = -33.974 + j * 3.682
    for (let z of [-6.67, -4.619]) {
      box(x, 0.875, z, 2.964, 0.083, 0.891, steel, -10)
      box(x, 0.636, z, 2.794, 0.035, 0.818, steel, -1)
      for (let l of [-1, 1]) {
        box(x, 0.877, z + l * 0.45, 2.974, 0.031, 0.015, ivory, -1)
        box(x, 0.888, z + l * 0.455, 2.96, 0.009, 0.014, 0x8cddff, 0.837)
        for (let m = 0; m < 9; m++) {
          const xx = x - 1.32 + m * 0.329
          if ((m + j + Math.round(z)) % 4 === 0) continue
          box(xx, 0.728, z + l * 0.223, 0.27, 0.127, 0.285, 0x666c71, -10)
          box(xx, 0.782, z + l * 0.223, 0.274, 0.033, 0.292, 0xbed4dc, -1)
          box(xx, 0.741, z + l * 0.374, 0.109, 0.022, 0.015, steel, -1)
        }
      }
      for (let l of [-1, 1]) for (let k of [-1, 1]) cyl(x + l * 1.33, 0.727, z + k * 0.344, 0.033, 0.313, steel, -1)
      for (let i = 0; i < 6; i++) {
        let xx = x - 1.217 + i * 0.47
        if (i % 2 === 0) {
          if (j === 2 && z > -5) {
            cyl(xx, 0.94, z, 0.118, 0.046, white, -10)
            for (let q = 0; q < 3; q++) {
              cyl(xx, 0.993 + q * 0.042, z, 0.104, 0.045, q === 1 ? 0xb45230 : 0xffedcc, -6)
              if (q === 2)
                for (let a = 0; a < 8; a++)
                  ball(xx + 0.086 * cos((a * PI) / 4), 1.116, z + 0.086 * sin((a * PI) / 4), 0.023, 0xe42f47, 0.45)
            }
          } else {
            box(xx, 0.927, z, 0.379, 0.022, 0.242, j === 1 ? 0xba8251 : steel, j === 1 ? -6 : -10, 0.041 * i)
            for (let k = 0; k < 14; k++) {
              const a = k * 2.4,
                r = 0.136 * Math.sqrt(k / 14)
              orb(
                xx + r * sin(a),
                0.963 + 0.036 * (1 - r / 0.15),
                z + 0.73 * r * cos(a),
                0.069,
                0.055,
                0.052,
                pick(j === 1 ? [0xf4a451, 0xe6bc80, 0xf7d288] : [0xcb3425, 0x538637, 0x80a13c, 0xf58d28]),
                0.354,
                a
              )
            }
          }
        } else {
          const tall = (j + i) % 3
          const r = tall ? 0.106 : 0.129,
            top = tall ? 1.083 : 1.022
          cyl(xx, (0.917 + top) * 0.5, z, r, top - 0.917, tall ? steel : 0xbc7147, -1)
          for (let b of [top - 0.016, 0.934]) cyl(xx, b, z, r + 0.007, 0.016, 0x5f6566, -1)
          cyl(xx, top + 0.003, z, r + 0.006, 0.019, ivory, -1)
          put('cap', xx, top + 0.012, z, r * 2, 0.061, r * 2, steel, -10)
          ball(xx, top + 0.054, z, 0.021, iron)
          for (let u of [-1, 1]) box(xx + u * (r + 0.03), top - 0.041, z, 0.076, 0.024, 0.032, iron, -1)
        }
        if (i % 3 === 0) for (let k = 0; k < 5; k++) cyl(xx, 0.668 + k * 0.024, z, 0.145, 0.023, white, -6)
      }
      person(x + 0.531, y, z - 0.525, 0, 'chef')
      person(x - 0.513, y, z + 0.541, PI, 'chef')
      // Order slips and warm pass lights at the plating station.
      if (z > -5 && j !== 2) {
        box(x, 1.762, z + 0.117, 2.869, 0.037, 0.048, steel, -1)
        for (let u of [-1, 1]) cyl(x + u * 1.348, 2.479, z + 0.117, 0.013, 1.439, steel, -1)
        for (let i = 0; i < 8; i++) {
          if ((i + j) % 3 === 1) continue
          const xx = x - 1.024 + i * 0.267
          box(xx, 1.672, z + 0.131, 0.119, 0.182, 0.009, 0xfff1c9, -6, [0, 0, 0.083 * cos(i * 3)])
          for (let row = 0; row < 4; row++) box(xx, 1.713 - 0.021 * row, z + 0.138, 0.071, 0.005, 0.009, iron)
          box(xx, 1.751, z + 0.145, 0.044, 0.038, 0.019, iron, -1)
        }
        for (let i = -2; i <= 2; i++) {
          const xx = x + i * 0.561
          cyl(xx, 1.612, z + 0.047, 0.014, 0.304, brass, -1)
          cyl(xx, 1.447, z + 0.047, 0.122, 0.134, 0xb3703f, -1, 'taper')
          cyl(xx, 1.379, z + 0.047, 0.098, 0.027, 0xffcb81, 2.331)
          glow(xx, 1.348, z + 0.047, 0.842, 0xffb047, 0.51)
          pool(xx, 0.951, z + 0.047, 0.893, 0xffb553, 0.286)
        }
      }
    }
    for (let z of [-7.53, -5.12]) {
      box(x, 3.243, z, 2.69, 0.098, 0.23, steel, -1)
      box(x, 3.189, z, 2.5, 0.028, 0.206, 0xd9fafe, 2.23)
      for (let s of [-1, 1]) cyl(x + s * 0.912, 3.831, z, 0.018, 1.121, steel, -1)
      glow(x, 3.171, z, 3.61, 0xafedff, 0.31, 0.46)
      pool(x, y + 0.014, z, 3.74, 0xbadedf, 0.18)
    }
    box(x, 2.816, -6.66, 2.984, 0.056, 0.053, steel, -1)
    for (let side of [-1, 1]) cyl(x + side * 1.383, 3.336, -6.66, 0.015, 1.021, steel, -1)
    for (let k = 0; k < 10; k++) {
      const u = x - 1.239 + k * 0.276,
        z = -6.66
      const r = 0.099 + 0.025 * cos(j * 14.67 + k * 2.333)
      const height = 2.287 + 0.116 * cos(k * 1.79 + j)
      cyl(u, (height + 2.811) * 0.5, z, 0.014, 2.811 - height, brass, -1)
      put('ring', u, 2.8, z, 0.089, 0.089, 0.086, ivory, -1, [0, PI / 2, 0])
      if ((k + j) % 3 === 0) {
        put('orb', u, height, z, 0.098, 0.123, 0.054, steel, -10)
        box(u, height + 0.13, z, 0.031, 0.207, 0.021, iron, -1)
      } else {
        const angle = [PI / 2, 0.25, 0]
        put('cyl', u, height, z, r * 2, 0.089, r * 2, 0xbf7045, -1, angle)
        put('ring', u + 0.009, height, z + 0.045, r * 2.073, r * 2.073, 0.17, ivory, -1, [0, 0.25, 0])
        put('cyl', u + 0.011, height, z + 0.047, r * 1.623, 0.005, r * 1.623, k % 2 ? 0x985d36 : 0x6f7579, -1, angle)
      }
    }
  }
  for (let j = 0; j < 5; j++)
    stroll(
      [
        [-34.76, y, -7.78],
        [-30.87, y, -7.81],
        [-25.46, y, -7.711],
        [-25.51, y, -7.417],
        [-30.51, y, -7.411]
      ],
      0.472,
      j / 5,
      'chef'
    )
  for (let i = 0; i < 3; i++)
    stroll(
      [
        [-34.26, y, -3.568],
        [-29.97, y, -3.567],
        [-25.41, y, -3.659],
        [-30.06, y, -3.982]
      ],
      0.508,
      i / 3,
      'carry'
    )
  for (let j = 0; j < 12; j++) {
    let x = -35.31 + j * 0.937
    box(x, 4.069, -6.251, 0.54, 0.421, 6.21, steel, -1)
    box(x, 3.826, -6.251, 0.559, 0.051, 6.21, brass, -1)
  }
}
export function conservatory() {
  marble(13.617, -9.275, 14.82, 6.311, 0)
  for (let i = 0; i < 9; i++) {
    let x = 6.58 + i * 1.737
    column(x, -11.42, y, 4.231, 0.142)
    box(x + 0.846, 2.594, -11.66, 1.605, 3.982, 0.153, 0x194043, -1)
    arc(x + 0.846, 3.04, -11.434, 0.821, 1.22, 0, PI, 15, 0.041, gold, 0.48)
    for (let j = -2; j <= 2; j++) box(x + 0.846 + j * 0.269, 2.294, -11.533, 0.038, 3.222, 0.142, brass, -1)
  }
  for (let [x, z, h] of trees) {
    pool(x, y + 0.021, z, 2.21, 0xffab35, 0.38)
  }
  for (let i = 0; i < 10; i++) {
    let x = 7.283 + i * 1.396,
      z = -7.72 - 0.56 * cos(i * 1.33)
    if (i === 4 || i === 5) continue
    cyl(x, 0.663, z, 0.677, 0.221, walnut, -6)
    cyl(x, 0.787, z, 0.661, 0.047, 0x244e24, -2)
    let c = pick([0xff7867, 0xff3448, 0xfeba2e, 0xee5fbb, 0xfded99])
    for (let h of [0.588, 0.777]) cyl(x, h, z, 0.685, 0.023, brass, -1, 'round')
    spray(x, 0.889, z, 0.649, 203)
    for (let j = 0; j < 48; j++) {
      let r = 0.609 * Math.sqrt(rand()),
        a = rand() * TAU,
        xx = x + r * cos(a),
        zz = z + r * sin(a),
        h = 0.964 + rand() * 0.257 - r * 0.167
      line([xx, 0.822, zz], [xx, h, zz], 0.008, 0x42823c, -2)
      bloom(xx, h, zz, 0.171, j % 6 === 0 ? 0xffe8b6 : c)
    }
    glow(x, 0.91, z, 1.81, c, 0.27)
  }
  const x = 13.689,
    z = -9.478
  for (let [r, h, c] of [
    [1.881, 0.642, brass],
    [1.732, 0.718, ivory],
    [1.61, 0.704, 0x0e4341]
  ]) {
    cyl(x, h, z, r, 0.136, c, c === ivory ? -6 : 0.57, 'round')
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12,
      xx = x + cos(a) * 1.251,
      zz = z + sin(a) * 1.251
    cyl(xx, 1.838, zz, 0.051, 2.135, brass, -1)
    const path = []
    for (let k = 0; k <= 8; k++) {
      const t = k / 8,
        b = a + (t * TAU) / 12
      path.push([x + 1.26 * cos(b), 2.411 + 0.487 * sin(t * PI), z + 1.26 * sin(b)])
    }
    cable(path, 0.036, gold, 0.54)
    ball(xx, 2.471, zz, 0.078, gold, 2.24)
  }
  put('cap', x, 2.954, z, 2.84, 1.96, 2.84, 0x31928b, -1)
  for (let j = 0; j < 12; j++)
    local(x, 2.981, z, (j * TAU) / 12, () => arc(0, 0, 0, 1.431, 1.021, 0, PI / 2, 8, 0.026, gold, 0.68))
  ball(x, 4.058, z, 0.136, gold, 1.41)
  chandelier(x, z, 2.234, 0.751)
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      let xx = x + s * (i * 0.348 + 2.01)
      cypress(xx, y, -9.151, 1.28 + i * 0.342)
    }
  // Overhead iron-and-glass barrel vault.
  for (let i = 0; i < 16; i++) {
    const xx = 6.583 + i * 0.96
    const path = []
    for (let k = 0; k <= 24; k++) {
      let a = (PI * k) / 24
      path.push([xx, 4.706 + 2.23 * sin(a), -9.597 + 3.35 * cos(a)])
    }
    cable(path, 0.046, 0x735537, -1)
  }
  for (let i = 0; i <= 16; i++) {
    const a = (i * PI) / 16
    box(13.783, 4.706 + 2.23 * sin(a), -9.597 + 3.35 * cos(a), 14.441, 0.048, 0.053, brass, -1)
  }
  const dome = mesh(
    new T.CylinderGeometry(1, 1, 14.44, 36, 1, true, 0, PI),
    new T.MeshBasicMaterial({
      color: 0x4f9393,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.241
    })
  )
  dome.rotation.z = PI / 2
  dome.position.set(13.783, 4.703, -9.597)
  dome.scale.set(2.224, 1, 3.341)
  for (let j = 0; j < 10; j++)
    stroll(
      [
        [7.32, y, -6.772],
        [12.037, y, -6.756],
        [18.386, y, -6.731],
        [19.341, y, -6.692],
        [12.172, y, -6.448],
        [7.486, y, -6.482]
      ],
      0.379,
      j / 10
    )
  person(12.837, y, -7.61, 2.91, 'phone')
  person(15.883, y, -7.31, PI, 'chat')
  person(15.48, y, -7.426, 2.26, 'guest')
}
