import {
  T,
  cutGLSL,
  PI,
  sin,
  cos,
  box,
  ball,
  cyl,
  line,
  glow,
  mesh,
  shader,
  rand,
  range,
  pick,
  color,
  mod,
  animate
} from './world.js'
import { palm, lantern, pool } from './garden.js'
import { person, stroll } from './people.js'
import { vehicle, laneSizes, crossing, lightX } from './traffic.js'
const road = 0x434252,
  curb = 0xcabca6,
  gold = 0xf7b955,
  iron = 0x36313a
const cars = []
function car(x, z, sign, v, length = 1.55, way = 0, lane = 0, index = 0) {
  const cab = rand() < 0.21
  const paint = cab
    ? 0xffb21e
    : pick([0xb6d2e6, 0x404253, 0x841627, 0xf0ecdd, 0xf4efef, 0x1d1c24, 0x273552, 0xbfc4c6, 0x16121b, 0x397593])
  cars.push({ x, z, sign, v, length, way, cab, paint, lane, index })
}
function traffic() {
  const pos = [],
    norm = [],
    tint = [],
    ix = []
  function add(g, c, bright = 0) {
    let base = pos.length / 3
    pos.push(...g.attributes.position.array)
    norm.push(...g.attributes.normal.array)
    for (let i = 0; i < g.attributes.position.count; i++) tint.push(...color(c).toArray(), bright)
    for (let i of g.index.array) ix.push(base + i)
  }
  function cube(x, y, z, w, h, d, c, b = 0) {
    add(new T.BoxGeometry(w, h, d).translate(x, y, z), c, b)
  }
  // Longitudinal sections of the coachwork, chamfered sills and a
  // sloping glasshouse. The roof height and rear rake vary per vehicle.
  function body(rows, paint) {
    const g = new T.BufferGeometry(),
      vertices = [],
      indices = []
    for (let i = 0; i < rows.length; i++) {
      const [x, y0, y1, w] = rows[i]
      const base = vertices.length / 3
      const bevel = Math.min(0.037, 0.38 * (y1 - y0))
      for (let [y, z] of [
        [y0, -0.86],
        [y0, 0.86],
        [y0 + bevel, 1],
        [y1 - bevel, 0.99],
        [y1, 0.858],
        [y1, -0.858],
        [y1 - bevel, -0.99],
        [y0 + bevel, -1]
      ]) {
        vertices.push(x, y, w * z * 0.5)
      }
      if (i)
        for (let j = 0; j < 8; j++) {
          const a = base + j,
            b = base + ((j + 1) % 8)
          indices.push(a - 8, a, b, a - 8, b, b - 8)
        }
    }
    const end = vertices.length / 3 - 8
    for (let j = 1; j < 7; j++) indices.push(0, j, j + 1, end, end + j + 1, end + j)
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g, 0xffffff, paint)
  }
  body(
    [
      [-0.755, 0.141, 0.303, 0.497],
      [-0.683, 0.101, 0.338, 0.577],
      [-0.44, 0.103, 0.364, 0.588],
      [-0.06, 0.098, 0.363, 0.6],
      [0.293, 0.095, 0.347, 0.602],
      [0.482, 0.101, 0.333, 0.597],
      [0.608, 0.104, 0.318, 0.576],
      [0.755, 0.137, 0.272, 0.527]
    ],
    -1
  )
  const top = new T.BoxGeometry(1.041, 0.212, 0.54),
    v = top.attributes.position
  for (let i = 0; i < v.count; i++)
    if (v.getY(i) > 0.01) {
      v.setX(i, v.getX(i) * 0.638 - 0.039)
      v.setZ(i, v.getZ(i) * 0.84)
    }
  top.computeVertexNormals()
  add(top.translate(-0.022, 0.429, 0), 0x485768, -3)
  body(
    [
      [-0.417, 0.51, 0.554, 0.391],
      [-0.305, 0.507, 0.578, 0.472],
      [0.126, 0.512, 0.575, 0.467],
      [0.288, 0.51, 0.546, 0.383]
    ],
    -1
  )
  cube(-0.06, 0.607, 0, 0.167, 0.076, 0.271, 0xffefb5, -2)
  cube(-0.06, 0.62, 0, 0.068, 0.031, 0.282, 0x473c27, -5)
  for (let s of [-1, 1]) {
    const pillar = new T.BoxGeometry(0.036, 0.211, 0.022)
    add(pillar.rotateX(-s * 0.198).translate(-0.083, 0.425, s * 0.253), 0x11141e)
    // Sill and raked perimeter trim follow the actual edge of the glass.
    cube(-0.021, 0.351, s * 0.273, 0.991, 0.013, 0.021, 0xbcae9e, 0.158)
    cube(-0.06, 0.53, s * 0.229, 0.67, 0.016, 0.018, 0xb9b2ae, 0.191)
    add(
      new T.BoxGeometry(0.314, 0.019, 0.027)
        .rotateZ(-0.747)
        .rotateX(-s * 0.2)
        .translate(0.385, 0.431, s * 0.248),
      0xffffff,
      -1
    )
    add(
      new T.BoxGeometry(0.265, 0.02, 0.026)
        .rotateZ(0.93)
        .rotateX(-s * 0.2)
        .translate(-0.468, 0.431, s * 0.248),
      0xffffff,
      -1
    )
    cube(0.317, 0.367, s * 0.313, 0.102, 0.043, 0.074, 0xffffff, -1)
    cube(0.263, 0.365, s * 0.321, 0.009, 0.036, 0.056, 0x667687, 0.16)
    cube(0.742, 0.248, s * 0.184, 0.044, 0.064, 0.153, 0xfff5dd, 6)
    cube(-0.741, 0.273, s * 0.181, 0.042, 0.057, 0.167, 0xff161c, -4)
    cube(-0.719, 0.281, s * 0.18, 0.016, 0.016, 0.124, 0xffc14c, 0.78)
    cube(0, 0.126, s * 0.291, 1.192, 0.039, 0.017, 0x30313e)
    for (let a of [-1, 1]) {
      cube(a * 0.222 - 0.085, 0.309, s * 0.294, 0.057, 0.011, 0.013, 0xe6c8a8, 0.344)
      add(
        new T.CylinderGeometry(0.123, 0.123, 0.087, 16).rotateX(PI / 2).translate(a * 0.465, 0.13, s * 0.277),
        0x13131b
      )
      add(
        new T.CylinderGeometry(0.076, 0.076, 0.092, 14).rotateX(PI / 2).translate(a * 0.465, 0.13, s * 0.277),
        0xacb1ae,
        0.2
      )
      add(
        new T.CylinderGeometry(0.049, 0.049, 0.094, 12).rotateX(PI / 2).translate(a * 0.465, 0.13, s * 0.277),
        0x484345
      )
      for (let k = 0; k < 3; k++)
        add(
          new T.BoxGeometry(0.12, 0.013, 0.01).rotateZ((k * PI) / 3).translate(a * 0.465, 0.13, s * 0.325),
          0xddcfb2,
          -6
        )
    }
  }
  cube(0.752, 0.2, 0, 0.018, 0.092, 0.202, 0x292531)
  for (let i = 0; i < 3; i++) cube(0.762, 0.181 + 0.022 * i, 0, 0.015, 0.006, 0.185, 0x807166, 0.31)
  cube(-0.759, 0.21, 0, 0.018, 0.058, 0.151, 0xe0dfcc, 0.31)
  cube(-0.748, 0.152, 0, 0.044, 0.022, 0.49, 0x77777b, 0.29)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
  g.setAttribute('tint', new T.Float32BufferAttribute(tint, 4))
  g.setIndex(ix)
  const offset = new T.InstancedBufferAttribute(new Float32Array(4 * cars.length), 4)
  const movement = new T.InstancedBufferAttribute(new Float32Array(2 * cars.length), 2)
  const chassis = new T.InstancedBufferAttribute(
    new Float32Array(cars.flatMap((car) => [...color(car.paint).toArray(), car.cab ? 1 : 0])),
    4
  )
  const spec = new T.InstancedBufferAttribute(
    new Float32Array(cars.flatMap((car) => [car.length / 1.55, range(0.93, 1.23)])),
    2
  )
  g.setAttribute('offset', offset)
  g.setAttribute('chassis', chassis)
  g.setAttribute('spec', spec)
  g.setAttribute('movement', movement)
  g.instanceCount = cars.length
  const vertex = `
  attribute vec4 offset,chassis;attribute vec2 spec,movement;
  vec3 rotateCar(vec3 p){
    return vec3(p.x*offset.z+p.z*offset.w,p.y,p.z*offset.z-p.x*offset.w);
  }
  vec3 place(vec3 p){
    return rotateCar(p*vec3(spec.x,spec.y,1.))+vec3(offset.x,.404,offset.y);
  }`
  const carMesh = mesh(
    g,
    shader(
      vertex +
        `
    attribute vec4 tint;
    varying vec3 C,P,N,Q;
    varying vec4 surface;
    void main(){
      vec3 pt=position;
      float suv=smoothstep(1.07,1.14,spec.y);
      if(pt.x<-.1&&pt.y>.316)pt.x-=suv*smoothstep(.316,.52,pt.y)*.206;
      if(tint.a== -6.){
        float a=-movement.x/.123;
        vec2 hub=vec2(sign(pt.x)*.465,.13);
        pt.xy=hub+mat2(cos(a),sin(a),-sin(a),cos(a))*(pt.xy-hub);
      }
      vec3 p=place(pt);
      if((tint.a== -2.||tint.a== -5.)&&chassis.w<.5)p.y-=.28;
      vec3 n=normalize(rotateCar(normal/vec3(spec.x,spec.y,1.)));
      vec3 v=normalize(cameraPosition-p);
      vec3 r=reflect(-v,n);
      vec3 lit=vec3(.12,.17,.29)+vec3(.35,.32,.28)*max(0.,dot(n,vec3(-.4,.77,.41)));
      C=tint.a== -1.?chassis.rgb*lit:tint.a== -2.?tint.rgb*1.5:tint.rgb*(lit+tint.a);
      if(tint.a==-3.)C=tint.rgb*.143;
      if(tint.a==-4.)C=tint.rgb*(1.91+5.*movement.y);
      if(tint.a==-5.||tint.a==-6.)C=tint.rgb*.56;
      P=p;N=n;Q=position;
      surface=vec4(tint.a,chassis.w,spec.y,movement.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      cutGLSL +
        `varying vec3 C,P,N,Q;
    varying vec4 surface;
    void main(){
      if(cut(P)||abs(P.x)>48.38||P.z< -32.5)discard;
      vec3 col=C;
      if(surface.x== -1.||surface.x== -3.){
        bool glass=surface.x== -3.;
        vec3 n=normalize(N),v=normalize(cameraPosition-P);
        // A shallow compound curve gives the windshield a moving reflected
        // skyline. The street lights are eight units apart on each kerb.
        if(glass)n=normalize(n+vec3(.14*Q.x,(Q.y-.426)*.72,.35*Q.z));
        vec3 r=reflect(-v,n);
        float fres=pow(1.-clamp(dot(n,v),0.,1.),4.);
        float x=P.x+Q.z*.27;
        float lamps=mod(x+2.,8.)-4.;
        vec3 lamp=vec3(-lamps,3.34-P.y,24.48+sign(P.z-24.48)*2.-P.z);
        vec3 L=normalize(lamp);
        float pool=1./(1.+.198*dot(lamp,lamp));
        float highlight=max(0.,dot(r,L));
        vec3 bounce=vec3(1.,.756,.446)*pool*(.103+2.5*pow(highlight,32.)+4.34*pow(highlight,118.));
        float stripe=r.x*2.4+r.z*1.8+P.x*.111+P.z*.219;
        float band=exp(-6.7*abs(r.y-.187));
        float hotel=pow(.5+.5*cos(62.*stripe),6.)*.69+.24;
        float lane=exp(-15.*abs(r.y+.079))*(.3+.7*pow(.5+.5*sin(stripe*14.),4.));
        bounce+=vec3(.931,.613,.246)*hotel*band+vec3(.362,.498,.79)*lane;
        bounce+=vec3(.021,.043,.093)*(.47+.53*r.y);
        if(glass){
          float f=(Q.y-.323)/.212;
          float edge=min(f,1.-f);
          col+=(.31+fres*.66)*bounce;
          col+=vec3(.004,.017,.038)*(.5+f);
          col+=vec3(.055,.069,.13)*pow(.5+.5*cos(Q.x*19.+Q.z*16.-Q.y*21.),7.);
          if(edge<.076||abs(Q.x+.082)<.026)col*=.22;
        }else{
          col*=.78+pool*max(.0,dot(n,L))*.69;
          if(abs(Q.z)>.265&&Q.y<.329&&Q.y>.123){
            float groove=min(abs(Q.x+.083),abs(abs(Q.x+.011)-.342));
            float aa=max(.001,fwidth(Q.x));
            col*=1.-.68*(1.-smoothstep(.001,.003+aa,groove))*min(1.,.009/aa);
            if(surface.y>.5 && abs(Q.x)<.328 && abs(Q.y-.254)<.023){
              float ink=mod(floor(Q.x*42.)+floor(Q.y*42.),2.);
              col*=.081+.919*ink;
            }
          }
          if(surface.z>1.101&&surface.y<.5&&Q.y>.558&&abs(Q.z)<.161&&abs(Q.x+.027)<.206){
            col=vec3(.008,.016,.028)+.05*bounce;
          }
          col+=bounce*(.164+.588*fres+.213*pow(1.-abs(r.y),4.));
          col*=.46+.54*smoothstep(.111,.251,Q.y);
          col+=vec3(.38,.006,.001)*smoothstep(.43,.69,Q.x)*surface.w*max(0.,n.y);
        }
      }
      gl_FragColor=vec4(col,1.);
    }`
    )
  )
  carMesh.frustumCulled = false
  const glowGeo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  glowGeo.setAttribute('offset', offset)
  glowGeo.setAttribute('spec', spec)
  glowGeo.setAttribute('movement', movement)
  glowGeo.instanceCount = cars.length
  // Soft tyre and underbody contact shadows follow the same transforms as
  // the vehicles. Draw these before the headlight cones and brake glow.
  const shadows = mesh(
    glowGeo,
    shader(
      vertex +
        cutGLSL +
        `
    varying vec2 st;
    varying vec3 world;
    void main(){
      st=position.xy*vec2(1.983,1.153);
      world=place(vec3(st.x,.015,st.y));
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
      cutGLSL +
        `
    varying vec2 st;
    varying vec3 world;
    void main(){
      if(cut(world)||abs(world.x)>48.3||world.z< -32.35)discard;
      vec2 a=abs(st);
      float distance=length(max(a-vec2(.615,.219),0.));
      float contact=length((a-vec2(.465,.29))*vec2(1.,1.4));
      float value=.84*(1.-smoothstep(.013,.297,distance))+.47*exp(-contact*14.);
      gl_FragColor=vec4(.003,.003,.009,min(.958,value));
    }`,
      {},
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }
    )
  )
  shadows.frustumCulled = false
  shadows.renderOrder = -1
  const lights = mesh(
    glowGeo,
    shader(
      vertex +
        `
    varying vec2 U;varying vec3 P;varying float stopping;
    void main(){
      vec3 p=vec3(position.x*5.+.46,.016,position.y*1.67);
      U=p.xz;
      P=place(p);stopping=movement.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
      cutGLSL +
        `varying vec2 U;varying vec3 P;varying float stopping;
    void main(){
      if(cut(P)||abs(P.x)>48.3||P.z< -32.35)discard;
      float d=max(0.,U.x-.73);
      float beam=smoothstep(.7,.78,U.x)*exp(-1.54*d)*exp(-pow(abs(abs(U.y)-.197)/(.115+.21*d),2.));
      float brake=smoothstep(.7,.79,-U.x)*exp(-3.1*abs(U.x+.8))*exp(-pow(abs(abs(U.y)-.184)/.172,2.));
      gl_FragColor=vec4(vec3(.37,.38,.41)*beam+vec3(.424,.009,.003)*brake*(1.+stopping*1.62),1.);
    }`,
      {},
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending }
    )
  )
  lights.frustumCulled = false
  const lightsAt = new T.InstancedBufferGeometry()
  const spots = [],
    quads = []
  for (const s of [-1, 1])
    for (const end of [-1, 1]) {
      const start = spots.length / 3
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        spots.push(u, v, s * (end === 1 ? 1 : 2))
      quads.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
  lightsAt.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
  for (let [key, a] of Object.entries({ offset, spec, movement })) lightsAt.setAttribute(key, a)
  lightsAt.setIndex(quads)
  lightsAt.instanceCount = cars.length
  const glowLights = mesh(
    lightsAt,
    shader(
      vertex +
        cutGLSL +
        `
    varying vec2 st;varying vec3 C;
    void main(){
      bool front=abs(position.z)<1.5;
      vec3 p=place(vec3(front?.767:-.777,front?.244:.272,sign(position.z)*.187));
      if(cut(p)||abs(p.x)>48.34||p.z< -32.36){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 dir=rotateCar(vec3(front?1.:-1.,0.,0.));
      float f=max(.0,dot(normalize(cameraPosition-p),dir));
      mv.xy+=position.xy*vec2(.693,.593);
      mv.z+=.043;
      C=(front?vec3(1.14,1.11,.986):vec3(1.46,.024,.009)*(.64+1.2*movement.y))*(.17+f*f);
      st=position.xy;
      gl_Position=projectionMatrix*mv;
    }`,
      `
    varying vec2 st;varying vec3 C;
    void main(){
      float d=length(st);
      float ring=pow(max(0.,1.-d),4.);
      gl_FragColor=vec4(C*(.41*ring+1.24*exp(-d*20.)+.158*exp(-abs(st.y)*57.-abs(st.x)*4.)),1.);
    }`,
      {},
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
    )
  )
  glowLights.frustumCulled = false
  animate.push((t) => {
    cars.forEach(({ x, z, sign, v, way, lane, index }, i) => {
      const dx = way ? 0 : sign,
        dz = way ? sign : 0
      const u = way ? mod(z + dz * v * t + 33.5, 55.5) - 33.5 : z
      const [px, speed, brake, travel] = way ? [x, v, 0, t * v] : vehicle(sign, lane, index, t)
      offset.setXYZW(i, px, u, dx, -dz)
      movement.setXY(i, travel, brake)
    })
    offset.needsUpdate = movement.needsUpdate = true
  })
}
export function streets() {
  box(0, 0.375, 24.48, 97, 0.045, 5.92, road, -5)
  for (let sign of [-1, 1]) {
    box(0, 0.445, 24.48 + sign * 3.04, 97, 0.179, 0.22, curb, -7)
    box(0, 0.404, 24.48 + sign * 2.81, 97, 0.014, 0.045, 0xffe8b3, 0.33)
    box(0, 0.405, 24.48 + sign * 0.11, 97, 0.015, 0.043, 0xffc843, 0.47)
    for (let j = 0; j < 2; j++)
      for (let x = -48; x < 48; x += 1.71)
        box(x, 0.406, 24.48 + sign * (j + 1) * 0.935, 0.69, 0.012, 0.048, 0xfceccc, 0.39)
    for (let i = 0; i < 3; i++) {
      const n = laneSizes[i],
        v = [4.76, 3.9, 3.26][i]
      for (let j = 0; j < n; j++)
        car(((j + range(0.06, 0.67)) * 100) / n, 24.48 + sign * (0.54 + i * 0.906), sign, v, range(1.34, 1.87), 0, i, j)
    }
    for (let x = -46; x <= 45; x += 8) {
      const z = 24.48 + sign * 3.17
      cyl(x, 1.75, z, 0.053, 2.71, iron, -1, 'taper')
      cyl(x, 0.63, z, 0.102, 0.48, iron)
      line([x, 3.08, z], [x, 3.42, z - sign * 0.42], 0.041, iron)
      line([x, 3.42, z - sign * 0.42], [x, 3.42, z - sign * 1.2], 0.04, iron)
      box(x, 3.38, z - sign * 1.17, 0.236, 0.09, 0.53, iron)
      box(x, 3.325, z - sign * 1.17, 0.197, 0.045, 0.44, 0xffde97, 4.24)
      glow(x, 3.28, z - sign * 1.17, 3.91, 0xffb553, 0.68, 1, 0.25)
      pool(x, 0.426, z - sign * 1.29, 6.3, 0xffb352, 0.22, 3.44)
    }
  }
  for (let x of [-36, -23, 21, 31]) {
    for (let i = 0; i < 13; i++) box(x, 0.41, 21.84 + i * 0.443, 1.52, 0.013, 0.174, 0xe7e3cd, 0.32)
    for (let s of [-1, 1]) {
      cyl(x + 0.87 * s, 1.19, 24.48 + s * 3.03, 0.044, 1.63, iron)
      box(x + 0.87 * s, 2.04, 24.48 + s * 3.03, 0.21, 0.6, 0.24, iron)
      for (let j = -1; j <= 1; j++)
        ball(
          x + 0.739 * s,
          2.04 + 0.17 * j,
          24.48 + s * 3.03,
          0.067,
          j < 0 ? 0x35f1a6 : j === 0 ? 0xffac23 : 0xff211a,
          x === lightX ? -15 - j : j < 0 ? 4 : -17
        )
    }
  }
  box(-43.9, 0.38, -5.57, 3.48, 0.041, 54.1, road, -5)
  for (let x of [-45.59, -42.21]) box(x, 0.429, -5.57, 0.124, 0.138, 53.94, curb, -7)
  for (let z = -32; z < 21; z += 1.74) box(-43.9, 0.409, z, 0.068, 0.015, 0.81, 0xf9d682, 0.32)
  for (let s of [-1, 1]) for (let j = 0; j < 7; j++) car(-43.9 - 0.76 * s, j * 7.9, s, 2.775, 1.55, 1)
  for (let z = -31; z < 21; z += 4.62) {
    palm(-46.6, 0.37, z, range(3.4, 4.75))
    lantern(-45.99, 0.37, z + 2.04, 2)
    if (z > -16) palm(-41.27, 0.37, z + 1.8, range(3.4, 4.9))
  }
  traffic()
  for (let i = 0; i < 6; i++) person(0, 0, 0, 0, 'guest', (t) => crossing(t, i))
  for (let j = 0; j < 25; j++) {
    const x = -27 + (j + rand() * 0.72) * 2.028
    if (Math.abs(x - lightX) > 1.07) person(x, 0.368, range(20.84, 21.01), PI, rand() < 0.4 ? 'phone' : 'guest')
  }
  for (let j = 0; j < 11; j++)
    stroll(
      [
        [-32, 0.365, 20.68],
        [-6, 0.365, 20.68],
        [26, 0.365, 20.68],
        [28, 0.365, 21.1],
        [3, 0.365, 21.12],
        [-33, 0.365, 21.07]
      ],
      0.51,
      j / 11
    )
}
