import {
  T,
  cutGLSL,
  V,
  PI,
  TAU,
  sin,
  cos,
  rand,
  range,
  pick,
  mod,
  clamp,
  smooth,
  mix,
  mesh,
  shader,
  color,
  animate
} from './world.js'
const cast = []
const skin = [0xffccab, 0xa76b4b, 0xcc8e65, 0x844c37, 0xf8bd91, 0xd5946e, 0xf0ac85],
  hair = [0x3a2722, 0x1e1617, 0x311e18, 0xae784a, 0x796363, 0xd8c2a1]
const dress = [0xb62339, 0xe86b5c, 0x282936, 0x1e4a63, 0x1d3748, 0x683673, 0xbc953f, 0x14715e, 0xc4717b, 0xffe5d1]
const coats = [
  0xdddae6, 0xbad0ed, 0x1a1b28, 0x293756, 0x5d4052, 0xd1c0ac, 0x304057, 0x334860, 0x434a47, 0x191723, 0x5c8496,
  0x364256, 0x8f4048
]
const trousers = [0x343549, 0x263149, 0x181c27, 0x2e3951, 0x3d3532, 0x1b1a25, 0x242232]
export function person(x, y, z, a = 0, role = 'guest', motion = null) {
  const style =
    role === 'guest'
      ? rand() < 0.42
      : !['chef', 'worker', 'dealer', 'carry', 'bell', 'sit'].includes(role) && sin(x * 77 + z * 13) > 0.18
  const coat =
    role === 'chef' || role === 'dealer'
      ? 0xfff5e5
      : role === 'worker'
        ? 0x357ea8
        : role === 'bell'
          ? 0xa01d2b
          : pick(style ? dress : coats)
  const mode =
    { phone: 2, chat: 3, sit: 4, chef: 5, dealer: 6, worker: 7, wave: 8, carry: 9, bell: 10, arrive: 11 }[role] || 0
  const p = {
    x,
    y,
    z,
    a,
    role,
    motion,
    mode,
    style,
    skin: pick(skin),
    hair: pick(hair),
    coat,
    pants: style ? coat : pick(trousers),
    phase: rand() * TAU,
    height: range(0.523, 0.637)
  }
  cast.push(p)
  return p
}
export function stroll(points, speed = 0.49, phase = rand(), role = 'guest') {
  let route = new T.CatmullRomCurve3(
    points.map((p) => V(...p)),
    true
  )
  const len = route.getLength()
  person(...points[0], 0, role, (t) => {
    const u = mod((t * speed) / len + phase, 1)
    const p = route.getPointAt(u),
      d = route.getTangentAt(u)
    return [p.x, p.y, p.z, Math.atan2(d.x, d.z), speed]
  })
}
// The front hall crosses the open ends of the casino, lift gallery,
// reception and garden. Slow at the reception desk and the lotus pond.
function throughHall() {
  const floor = 0.572
  const itinerary = [
    [-20.1, -6.58],
    [-17.234, -6.565],
    [-14.302, -6.549],
    [-11.568, -6.55],
    [-10.178, -6.494],
    [-9.765, -6.712],
    [-9.011, -6.673],
    [-7.13, -6.645],
    [-6.29, -6.724],
    [-5.673, -6.611],
    [-4.993, -6.564],
    [-4.103, -6.776],
    [-3.011, -6.604],
    [-2.46, -6.492],
    [-1.465, -6.33],
    [-0.84, -6.355],
    [0.45, -6.507],
    [1.451, -6.362],
    [2.221, -6.339],
    [3.727, -6.554],
    [4.937, -6.844],
    [5.663, -7.029],
    [6.438, -6.958],
    [7.413, -6.611],
    [10.377, -6.501],
    [12.217, -6.742],
    [13.744, -7.101]
  ]
  const path = new T.CatmullRomCurve3(itinerary.map(([x, z]) => V(x, floor, z)))
  const length = path.getLength(),
    travel = length / 0.479,
    pause = 5.3,
    period = 2 * (travel + pause)
  for (let i = 0; i < 8; i++)
    person(0, 0, 0, 0, i % 4 === 0 ? 'arrive' : 'guest', (t) => {
      const v = mod(t + (i * period) / 8, period)
      const out = v < travel + pause,
        u = out ? v : v - travel - pause
      const f = clamp(u / travel)
      const dest = out ? f : 1 - f
      const p = path.getPointAt(dest),
        d = path.getTangentAt(dest)
      const turn = smooth(travel, travel + 1.34, u) + smooth(travel + pause - 1.27, travel + pause, u)
      return [
        p.x,
        p.y,
        p.z + (out ? -0.071 : 0.069),
        Math.atan2(d.x, d.z) + (out ? 0 : PI) + turn * PI * 0.5,
        u < travel ? 0.479 : 0
      ]
    })
}
export function crowd() {
  throughHall()
  const verts = [],
    norms = [],
    parts = [],
    indices = []
  // Articulated, tapered mesh, in metres relative to a person's height.
  function shape(x, y, z, w, h, d, part, material, taper = 1, n = 6, tilt = 0) {
    let base = verts.length / 3
    for (let row = 0; row < 2; row++)
      for (let j = 0; j < n; j++) {
        let a = (TAU * (j + 0.5)) / n,
          f = row ? taper : 1
        verts.push(x + sin(a) * w * 0.5 * f, y + (row - 0.5) * h, z + cos(a) * d * 0.5 * f + tilt * (row - 0.5))
        norms.push(sin(a), (1 - taper) * 0.65, cos(a))
        parts.push(part, material)
        let i = base + j,
          k = base + ((j + 1) % n)
        if (!row) indices.push(i, k, i + n, k, k + n, i + n)
      }
    for (let j = 1; j < n - 1; j++) {
      indices.push(base, base + j + 1, base + j, base + n, base + n + j, base + n + j + 1)
    }
  }
  // Rings of varying radii give the face, shoulders and clothing a continuous
  // profile. All joint pivots are normalized to the height of each guest.
  function profile(x, rows, part, material, n = 8) {
    const first = verts.length / 3
    for (let k = 0; k < rows.length; k++) {
      const [y, w, d, z = 0] = rows[k]
      const above = rows[Math.min(k + 1, rows.length - 1)],
        below = rows[Math.max(k - 1, 0)]
      for (let j = 0; j < n; j++) {
        const a = (TAU * j) / n,
          dx = sin(a),
          dz = cos(a),
          q = first + k * n + j,
          r = first + k * n + ((j + 1) % n)
        const slope = ((below[1] - above[1]) * dx * dx + (below[2] - above[2]) * dz * dz) / ((above[0] - below[0]) * 2)
        verts.push(x + dx * w * 0.5, y, z + dz * d * 0.5)
        const normal = V(dx, slope, dz).normalize()
        norms.push(...normal.toArray())
        parts.push(part, material)
        if (k < rows.length - 1) indices.push(q, r, q + n, r, r + n, q + n)
      }
    }
  }
  profile(
    0,
    [
      [0.507, 0.201, 0.146],
      [0.57, 0.186, 0.135],
      [0.694, 0.236, 0.167],
      [0.756, 0.268, 0.151],
      [0.786, 0.177, 0.11],
      [0.798, 0.064, 0.08]
    ],
    0,
    0
  )
  shape(0, 0.817, 0, 0.079, 0.095, 0.083, 0, 1)
  profile(
    0,
    [
      [0.836, 0.043, 0.075, 0.032],
      [0.865, 0.114, 0.125, 0.018],
      [0.898, 0.143, 0.159, 0.009],
      [0.946, 0.151, 0.161],
      [0.977, 0.084, 0.113]
    ],
    11,
    1,
    10
  )
  profile(
    0,
    [
      [0.935, 0.156, 0.186, -0.007],
      [0.977, 0.15, 0.153, -0.008],
      [1.001, 0.046, 0.06, -0.008],
      [1.003, 0.001, 0.001]
    ],
    11,
    2,
    10
  )
  shape(0, 0.907, -0.053, 0.132, 0.089, 0.083, 11, 2, 1.12, 8)
  shape(0, 0.892, 0.087, 0.021, 0.03, 0.038, 11, 1, 0.52, 5, -0.012)
  shape(0, 0.869, 0.081, 0.039, 0.006, 0.009, 11, 12, 0.65, 5)
  shape(0, 0.464, 0, 0.211, 0.106, 0.154, 0, 3, 1.02)
  shape(0, 0.513, 0, 0.227, 0.023, 0.172, 0, 5, 1.03, 8)
  shape(0, 0.512, 0.081, 0.038, 0.019, 0.008, 0, 10)
  shape(0, 0.373, 0, 0.261, 0.241, 0.2, 10, 3, 0.774, 8)
  profile(
    0,
    [
      [0.713, 0.18, 0.093, -0.081],
      [0.861, 0.168, 0.128, -0.063],
      [0.934, 0.15, 0.087, -0.062]
    ],
    10,
    2
  )
  shape(0, 1.03, 0, 0.154, 0.091, 0.15, 12, 4, 1.13, 8)
  profile(
    0,
    [
      [1.043, 0.16, 0.165],
      [1.072, 0.222, 0.206],
      [1.096, 0.208, 0.187],
      [1.113, 0.124, 0.12],
      [1.114, 0.001, 0.001]
    ],
    12,
    4
  )
  shape(0, 0.712, 0.085, 0.028, 0.137, 0.014, 13, 5, 1.21, 4)
  shape(0, 0.467, 0.084, 0.18, 0.248, 0.041, 14, 4, 0.98, 6)
  shape(0, 0.99, 0, 0.166, 0.058, 0.166, 19, 13, 1.1, 8)
  shape(0, 0.964, 0.011, 0.17, 0.012, 0.184, 19, 10, 1, 8)
  for (const side of [-1, 1]) {
    const j = side < 0 ? 1 : 5
    profile(
      side * 0.054,
      [
        [0.228, 0.081, 0.096],
        [0.387, 0.108, 0.132],
        [0.458, 0.113, 0.145]
      ],
      j,
      3,
      6
    )
    profile(
      side * 0.054,
      [
        [0.041, 0.073, 0.083],
        [0.159, 0.086, 0.1],
        [0.257, 0.081, 0.098]
      ],
      j + 1,
      3,
      6
    )
    profile(
      side * 0.054,
      [
        [0.001, 0.084, 0.154, 0.027],
        [0.025, 0.091, 0.162, 0.031],
        [0.063, 0.074, 0.095]
      ],
      j + 1,
      9,
      7
    )
    profile(
      side * 0.141,
      [
        [0.578, 0.069, 0.078],
        [0.711, 0.079, 0.096],
        [0.759, 0.072, 0.083],
        [0.774, 0.011, 0.013]
      ],
      j + 2,
      0,
      6
    )
    shape(side * 0.142, 0.504, 0.017, 0.055, 0.17, 0.062, j + 3, 6, 1.25, 6, -0.034)
    shape(side * 0.142, 0.437, 0.034, 0.061, 0.023, 0.079, j + 3, 11, 1.03, 6)
    profile(
      side * 0.142,
      [
        [0.378, 0.021, 0.036, 0.046],
        [0.409, 0.054, 0.069, 0.04],
        [0.436, 0.051, 0.054, 0.037]
      ],
      j + 3,
      1,
      6
    )
    shape(side * 0.031, 0.904, 0.086, 0.014, 0.009, 0.011, 11, 5, 1, 5)
    shape(side * 0.031, 0.919, 0.082, 0.027, 0.006, 0.008, 11, 2, 1, 4)
    shape(side * 0.073, 0.889, 0.003, 0.022, 0.036, 0.026, 11, 1, 1.07)
  }
  shape(0.14, 0.399, 0.074, 0.073, 0.016, 0.126, 15, 5)
  shape(0.14, 0.39, 0.074, 0.062, 0.01, 0.113, 15, 7)
  // A server's tray with two glasses and a domed silver cloche.
  shape(0, 0.671, 0.276, 0.463, 0.016, 0.343, 17, 10, 1.03, 12)
  profile(
    -0.021,
    [
      [0.683, 0.224, 0.22, 0.27],
      [0.741, 0.198, 0.196, 0.27],
      [0.779, 0.114, 0.12, 0.27],
      [0.784, 0.009, 0.01, 0.27]
    ],
    17,
    8
  )
  shape(-0.021, 0.791, 0.27, 0.041, 0.023, 0.041, 17, 10)
  for (const side of [-1, 1]) {
    shape(side * 0.16, 0.721, 0.287, 0.048, 0.08, 0.047, 17, 4, 1.21)
    shape(side * 0.16, 0.764, 0.287, 0.049, 0.01, 0.047, 17, 10, 1.21)
  }
  // A wooden spoon follows the chef's right hand through each stir.
  shape(0.142, 0.395, -0.011, 0.015, 0.013, 0.246, 18, 10)
  shape(0.142, 0.389, -0.14, 0.041, 0.019, 0.064, 18, 8)
  // Luggage for guests arriving at the reception desk.
  shape(0.161, 0.234, 0.012, 0.018, 0.349, 0.02, 20, 8)
  shape(0.161, 0.157, -0.049, 0.136, 0.261, 0.227, 20, 14, 1.04, 8)
  for (const s of [-1, 1]) shape(0.161, 0.023, -0.046 + s * 0.079, 0.105, 0.046, 0.05, 20, 9)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norms, 3))
  g.setAttribute('part', new T.Float32BufferAttribute(parts, 2))
  g.setIndex(indices)
  const attr = (name, values, n) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(values), n)
    g.setAttribute(name, a)
    return a
  }
  for (let name of ['skin', 'hair', 'coat', 'pants'])
    attr(
      name,
      cast.flatMap((p) => color(p[name]).toArray()),
      3
    )
  attr(
    'actor',
    cast.flatMap((p) => [p.height, p.phase, p.mode, +p.style]),
    4
  )
  const pos = attr('offset', cast.length * 4, 4),
    walk = attr('walk', cast.length * 2, 2)
  g.instanceCount = cast.length
  const m = mesh(
    g,
    shader(
      cutGLSL +
        `
    uniform float time;
    attribute vec3 skin,hair,coat,pants;
    attribute vec2 part,walk;
    attribute vec4 actor,offset;
    varying vec3 paint;
    varying vec4 outfit;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      if(cut(offset.xyz)){gl_Position=vec4(2.,2.,2.,1.);return;}
      float joint=part.x,id=part.y,mode=actor.z;
      vec3 p=position;
      outfit=vec4(0.);
      if((mode==12.||mode==13.)&&joint==0.&&id==0.)outfit=vec4(p,mode);
      vec3 base=id==0.?coat:id==1.?skin:id==2.?hair:id==3.?pants:id==4.?vec3(.98,.92,.84):id==6.?(actor.w==1.?skin:coat):id==7.?vec3(.35,1.,2.1):vec3(.021,.019,.028);
      if(id==8.)base=vec3(.47,.545,.61);
      if(id==10.)base=vec3(.81,.476,.126);
      if(id==11.)base=actor.w==1.?skin:coat*.64;
      if(id==12.)base=skin*.343;
      if(id==13.)base=vec3(.416,.019,.042);
      if(id==14.)base=mix(vec3(.115,.023,.057),vec3(.112,.219,.309),fract(actor.y));
      if(mode==13.&&id==3.&&joint>0.&&joint<9.)base=skin*.54;
      if((joint==17.&&mode!=9.)||(joint==18.&&(mode!=5.||walk.x>.05))||(joint==19.&&mode!=10.)||(joint==20.&&mode!=11.)||(joint==10.&&actor.w==0.)||(joint==12.&&mode!=5.)||(joint==13.&&mode!=6.)||(joint==14.&&mode!=5.)||(joint==15.&&mode!=2.)){
        gl_Position=vec4(2.,2.,2.,1.);return;
      }
      float phase=time*1.82+actor.y;
      float ride=mod(time*1.0875,29.);
      float chat=smoothstep(4.29,5.11,ride)-smoothstep(7.34,8.46,ride);
      float point=smoothstep(7.55,8.65,ride)-smoothstep(10.15,11.38,ride);
      float stepT=walk.y;
      float stride=min(1.,walk.x*1.8);
      bool sitting=mode==4.;
      float side=joint<5.?-1.:1.;
      float u=fract(stepT*.159154943+(side>0.?.5:0.));
      float contact=.55;
      float lift=clamp((u-contact)/(1.-contact),0.,1.);
      float swing=(u<contact?1.-2.*u/contact:2.*smoothstep(0.,1.,lift)-1.)*stride;
      float bob=stride*(-.012-.019*cos(2.*stepT-.29));
      vec3 n=normal;
      if((joint>0.&&joint<9.)||joint==15.||joint==18.){
        float bone=joint>=15.?3.:mod(joint-1.,4.);
        if(bone<2.){
          // Lock the planted foot in world space and solve a two-link knee.
          float stepLength=walk.x*6.283185*contact/(actor.x*(5.3+walk.x*5.8));
          float dz=.5*stepLength*swing/max(stride,.001);
          float down=.42+bob-.078*sin(lift*3.14159)*stride;
          float bend=acos(clamp(length(vec2(down,dz))/.42,0.,1.));
          float hip=sitting?-1.465:-atan(dz,down)-bend;
          float knee=sitting?1.44:2.*bend;
          if(bone==1.){
            if(id==9.)p.yz=rot(-hip-knee+.295*sin(lift*6.283)*stride)*(p.yz-vec2(.04,0.))+vec2(.04,0.);
            p.yz=rot(knee)*(p.yz-vec2(.25,0.))+vec2(.25,0.);
            n.yz=rot(knee)*n.yz;
          }
          p.yz=rot(hip)*(p.yz-vec2(.46,0.))+vec2(.46,0.);
          n.yz=rot(hip)*n.yz;
        }else{
          float arm=.336*swing+.047*sin(phase);
          float elbow=-.19-.23*stride;
          if(mode==2.&&side>0.){arm=-1.33+.045*cos(phase);elbow=-1.09;}
          if(mode==3.&&side<0.){arm=-.36+.31*sin(phase);elbow=-.82+.46*sin(phase+.8);}
          if((mode==5.&&stride<.1)||mode==6.||mode==7.||sitting){
            arm=-.55+.18*cos(phase*1.63+side);elbow=-.97+.37*sin(phase*(mode==5.?2.46:1.35)+side);
          }
          if(mode==9.){arm=-.599;elbow=-1.004;}
          if(mode==12.&&side>0.){
            arm-=chat*(.63+.264*sin(phase*2.35));elbow-=chat*(.77+.23*cos(phase*1.7));
          }
          if(mode==13.&&side>0.){
            arm-=point*(1.296+.072*sin(phase));elbow-=point*.284;
          }
          if(mode==11.&&side>0.){arm=.061;elbow=-.053;}
          if(mode==8.&&side<0.){arm=-2.48+.47*sin(phase*2.3);elbow=-.56;}
          if(bone==3.){
            p.yz=rot(elbow)*(p.yz-vec2(.587,0.))+vec2(.587,0.);
            n.yz=rot(elbow)*n.yz;
          }
          p.yz=rot(arm)*(p.yz-vec2(.754,0.))+vec2(.754,0.);
          n.yz=rot(arm)*n.yz;
          if(mode==13.&&side>0.){
            p.xz=rot(-.524*point)*(p.xz-vec2(.14,0.))+vec2(.14,0.);
            n.xz=rot(-.524*point)*n.xz;
          }
        }
      }
      if(joint==11.||joint==12.||joint==19.){
        float turn=.19*sin(phase*.83)+.112*cos(phase*.42);
        if(mode==12.||mode==13.){
          turn+=(mode==12.?-.53:.52)*chat-(mode==13.?.465:.689)*point;
          float nod=chat*(mode==13.?.113:.074)*sin(phase*2.53)-.11*point;
          p.yz=rot(nod)*(p.yz-vec2(.817,0.))+vec2(.817,0.);
          n.yz=rot(nod)*n.yz;
        }
        p.xz=rot(turn)*p.xz;n.xz=rot(turn)*n.xz;
      }
      if(joint!=20.)p.y+=bob-(sitting?.205:0.);
      if(joint==0.||joint==11.||joint==10.)p.y+=.0035*sin(phase);
      if(mode==12.||mode==13.){
        float lean=.029*sin(phase*.91)+chat*.035;
        p.yz=rot(lean*step(.515,p.y))*(p.yz-vec2(.515,0.))+vec2(.515,0.);
      }
      float a=offset.w;
      p.xz=rot(-a)*p.xz;
      n.xz=rot(-a)*n.xz;
      float l=max(dot(n,vec3(-.6,.65,.43)),0.);
      vec3 lit=vec3(.34,.335,.42)+l*vec3(.64,.59,.54)+max(0.,n.z)*vec3(.37,.22,.09);
      if(offset.z<-.6)lit+=vec3(.31,.18,.07);
      if(mode==12.||mode==13.)lit+=vec3(1.1,.75,.39)*max(0.,n.y-.45*n.z);
      paint=base*lit;
      if(id==8.||id==10.)paint+=vec3(.82,.707,.451)*pow(max(0.,n.y),12.);
      if(id==1.)paint*=.84+.16*smoothstep(.83,.92,p.y);
      paint*=.76+.24*smoothstep(.0,.38,p.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(offset.xyz+p*actor.x,1.);
    }`,
      `varying vec3 paint;
      varying vec4 outfit;
      void main(){
        vec3 c=paint;
        if(outfit.z>.017){
          float u=abs(outfit.x),v=outfit.y;
          if(outfit.w<12.5){
            float opening=.341*(v-.62);
            if(u<opening+.028&&v>.575)c*=.51;
            if(u<opening)c=vec3(.86,.83,.75);
            if(u<.013&&v>.618&&v<.76)c=vec3(.213,.016,.034);
            if(abs(v-.714)<.007&&abs(outfit.x-.077)<.021)c=vec3(1.,.86,.68);
            if(abs(u-opening-.022)<.002&&v>.605)c*=2.5;
          }else{
            if(abs(v-.707-u*u*10.)<.005||length(outfit.xy-vec2(0.,.696))<.012)c=vec3(1.52,.89,.39);
            c*=.983+.055*cos(221.*outfit.x);
          }
        }
        gl_FragColor=vec4(c,1.);
      }`,
      {},
      { side: T.DoubleSide }
    )
  )
  m.frustumCulled = false
  // Ground contact fades gradually, including on the moving cabin floor.
  const shadow = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  shadow.setAttribute('offset', pos)
  shadow.setAttribute('actor', g.attributes.actor)
  shadow.instanceCount = cast.length
  mesh(
    shadow,
    shader(
      cutGLSL +
        `
    attribute vec4 offset,actor;
    varying vec2 st;
    void main(){
      if(cut(offset.xyz)){gl_Position=vec4(2.,2.,2.,1.);return;}
      st=uv-.5;
      vec3 p=offset.xyz+vec3(position.x*.77,.013,position.y*.578)*actor.x;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      `
    varying vec2 st;
    void main(){
      float f=1.-smoothstep(.06,.5,length(st));
      gl_FragColor=vec4(.005,.004,.008,f*.738);
    }`,
      {},
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }
    )
  ).frustumCulled = false
  animate.push((t) => {
    for (let i = 0; i < cast.length; i++) {
      let p = cast[i]
      if (p.motion) {
        const [x, y, z, a, s = 0] = p.motion(t)
        pos.setXYZW(i, x, y, z, a)
        walk.setXY(i, s, p.phase + t * (p.mode >= 12 ? 8.49 : 5.3 + s * 5.8))
      } else {
        pos.setXYZW(i, p.x, p.y, p.z, p.a + 0.065 * sin(t * 0.92 + p.phase))
        walk.setXY(i, 0, 0)
      }
    }
    pos.needsUpdate = true
    walk.needsUpdate = true
  })
}
