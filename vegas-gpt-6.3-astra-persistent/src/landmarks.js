import {
  T,
  PI,
  TAU,
  sin,
  cos,
  box,
  ball,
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
  range,
  pick
} from './world.js'
const brass = 0xe18e31,
  iron = 0xa25418,
  bright = 0xffad3a,
  bone = 0xffdeb0,
  stone = 0xdec49e,
  slate = 0x273047
export function sphere() {
  const radius = 8.24
  const m = mesh(
    new T.SphereGeometry(radius, 104, 70),
    shader(
      `
    varying vec3 N;varying vec2 U;varying vec3 P;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;
      N=normal;U=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
      `
    varying vec3 N;varying vec2 U;varying vec3 P;
    uniform float time;
    ` +
        noiseGLSL +
        `
    vec3 palette(float t){
      return .52+.48*cos(6.28318*(vec3(.04,.23,.61)+t*vec3(.94,.83,1.)));
    }
    // A luminous iris studies the lake during the quiet passage.
    vec3 iris(vec3 p){
      float a=-.49+.31*sin(time*.635)+.052*cos(time*3.81);
      float b=.28+.187*cos(time*.827);
      vec3 axis=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
      vec3 tangent=vec3(cos(a),0.,-sin(a));
      vec2 q=vec2(dot(p,tangent),dot(p,cross(axis,tangent)));
      float d=acos(clamp(dot(p,axis),-.99999,.99999));
      float ang=atan(q.y,q.x);
      float pupil=.198+.034*sin(time*1.7);
      float r=d+.007*sin(ang*97.+cos(ang*17.));
      float fiber=noise(vec2(ang*123.,r*5.))*.32+noise(vec2(ang*41.+.38*sin(r*16.),r*4.))*.68;
      float spoke=.5+.5*cos(ang*72.+fiber*9.+r*3.);
      vec3 base=mix(vec3(.003,.064,.237),vec3(.123,1.07,.86),fiber*1.24);
      base+=vec3(.14,.44,.616)*spoke*pow(sin(clamp((d-pupil)*6.4,.0,3.14159)),2.);
      base+=vec3(1.,.624,.036)*exp(-abs(r-pupil-.052)*17.)*fiber;
      base*=1.-smoothstep(.52,.625,r)*.951;
      vec3 eye=mix(vec3(.002,.004,.028),base,smoothstep(pupil-.005,pupil+.01,d));
      vec3 sclera=vec3(.872,.893,.931)*(.77+.13*noise(p.xy*3.)+.12*cos(d*6.));
      sclera*=1.-.61*smoothstep(.67,1.69,d);
      eye=mix(eye,sclera,smoothstep(.627,.667,d));
      float star=distance(q,vec2(-.16,.201));
      eye+=vec3(1.7,2.,2.9)*(1.-smoothstep(.04,.078,star)+.43*exp(-star*8.));
      eye+=vec3(1.9)*(1.-smoothstep(.021,.034,distance(q,vec2(-.076,.113))));
      float blink=smoothstep(.0,.19,abs(45.63-time+80.*floor(time/80.)));
      float cover=smoothstep(1.13*blink-.04,1.13*blink+.031,abs(p.y)+.28*p.x*p.x);
      return mix(eye,vec3(.012,.022,.091),cover);
    }
    void main(){
      vec3 p=normalize(N),v=normalize(cameraPosition-P);
      float moment=mod(time,80.);
      float t=moment*.31;
      float rim=1.-max(0.,dot(p,v));
      float u=atan(p.x,p.z),a=asin(p.y);
      float ang=u+t*.41;
      vec2 uv=vec2(ang,a);
      float f=sin(ang*3.+2.*sin(a*4.-t))+sin(ang*6.+a*3.+t*.72)*.47;
      // Reset the silk layer while it is entirely hidden by the solar
      // layer. This also closes the film's last-to-first-frame transition.
      float ts=t-step(71.,moment)*24.8;
      float angle=u+ts*.41;
      float folds=sin(angle*3.+2.*sin(a*4.-ts))+sin(angle*6.+a*3.+ts*.72)*.47;
      float s=sin(a*10.+3.2*folds+ts*1.43);
      vec3 silk=mix(vec3(.022,.025,.27),vec3(.05,.56,1.42),smoothstep(-1.,1.,s));
      silk=mix(silk,vec3(1.38,.065,.49),.5+.5*sin(3.*a-folds+ts));
      silk+=vec3(.48,.58,1.2)*pow(.5+.5*cos(a*48.+folds*14.+ts*6.),9.);
      vec3 axis=normalize(vec3(sin(t*.54-.42),.31+.13*sin(t*1.4),cos(t*.54-.42)));
      float d=acos(clamp(dot(axis,p),-1.,1.));
      float c=atan(dot(p,cross(axis,vec3(0.,1.,0.))),dot(p,cross(axis,cross(axis,vec3(0.,1.,0.)))));
      float bands=d*19.+cos(c*9.+t)*.91-t*4.;
      vec3 radial=palette(d*.44+.25*t+.05*cos(c*4.+t*2.))*(.15+1.44*pow(.5+.5*cos(bands),4.));
      radial+=vec3(.07,.32,.68)*pow(.5+.5*cos(c*37.+d*26.-t*4.),8.);
      vec3 sun=mix(vec3(1.,.065,.008),vec3(1.63,.85,.067),.5+.5*sin(7.*a-t+f));
      sun*=.33+fbm(uv*18.+t)*1.27;
      sun+=vec3(1.,.13,.053)*pow(.5+.5*sin(a*37.+f*3.),6.);
      float cycle=mod(time,40.);
      vec3 col=mix(silk,radial,smoothstep(9.,11.,cycle)*(1.-smoothstep(24.,26.,cycle)));
      col=mix(col,sun,smoothstep(24.,26.,cycle)*(1.-smoothstep(34.,37.,cycle)));
      float eye=smoothstep(38.32,40.27,moment)*(1.-smoothstep(49.64,51.26,moment));
      if(eye>.001){
        float face=smoothstep(-.346,.47,dot(p,vec3(-.434,.238,.869)));
        col=mix(col,iris(p),eye*face);
      }
      vec2 led=U*vec2(690.,345.);
      float cells=1.-.66*smoothstep(.28,.53,length(fract(led)-.5));
      col*=mix(cells,.86,smoothstep(.21,1.,fwidth(led.y)));
      col*=1.-rim*.43;
      gl_FragColor=vec4(col,.99);
    }`
    )
  )
  m.position.set(-40.25, 8.37, -24.02)
  local(-40.25, 0.36, -24.02, 0, () => {
    cyl(0, 0.73, 0, 6.13, 1.36, slate, -1, 'round')
    for (let y of [0.21, 0.52, 1.05, 1.36]) cyl(0, y, 0, 6.27, 0.065, 0x755cff, 2, 'round')
    for (let i = 0; i < 40; i++)
      local(0, 0, 0, (TAU * i) / 40, () => {
        box(0, 0.77, 6.12, 0.083, 1.41, 0.11, stone, -1)
        if (i % 4 === 0) glow(0, 0.65, 6.37, 5.1, 0x6557ff, 0.52)
      })
    glow(0, 8, 0, 31, 0x665bff, 0.55)
    glow(0, 6, 3, 27, 0x993af9, 0.31)
  })
}
const leg = [
  [0, 5.1, 1.09],
  [1.4, 4.62, 1.01],
  [2.8, 4.02, 0.94],
  [4.35, 3.48, 0.88],
  [5.77, 3.02, 0.79],
  [7, 2.7, 0.7],
  [8.44, 2.32, 0.61],
  [10.1, 1.98, 0.54],
  [11.7, 1.68, 0.5],
  [13.49, 1.4, 0.45],
  [15.4, 1.16, 0.39],
  [17.61, 1.02, 0.35],
  [20, 0.89, 0.32],
  [22.5, 0.78, 0.29],
  [25, 0.67, 0.27],
  [27.5, 0.54, 0.21],
  [29.7, 0.5, 0.19]
]
function truss() {
  for (let s of [-1, 1]) {
    for (let j = 0; j < leg.length - 1; j++) {
      const [y, w, r] = leg[j],
        [Y, W, R] = leg[j + 1]
      const point = (v, b, t = 0) => [
        s * (w + (W - w) * t + v * (r + (R - r) * t)),
        y + (Y - y) * t,
        w + (W - w) * t + b * (r + (R - r) * t)
      ]
      for (let b of [-1, 1]) {
        for (let v of [-1, 1]) {
          let rad = b === 1 ? 0.087 : 0.051
          if (y > 14) rad *= 0.63
          line(point(v, b), point(v, b, 1), rad, iron, 0.46)
          if (b === 1 && v === 1) {
            for (let i = 0; i < 6; i++) {
              let p = point(v, b, i / 6)
              ball(...p, 0.064, bright, -11)
            }
          }
          for (let i = 0; i < (y > 14 ? 2 : 1); i++) {
            const n = y > 14 ? 2 : 1
            line(point(v, b, i / n), point(-v, b, (i + 1) / n), 0.029, b > 0 ? bright : brass, b > 0 ? 0.72 : 0.17)
          }
        }
        line(point(-1, b), point(1, b), 0.053, brass, 0.67)
      }
      if (y < 11.7) line(point(-1, -1), point(-1, 1, 1), 0.053, brass, 0.65)
      if (j % 2 === 0) glow(...point(1, 1), 2.69, bright, 0.41, 1, 0.13)
    }
    box(s * 5.1, 0.45, 5.1, 2.45, 0.9, 2.44, stone, -8)
    box(s * 5.1, 0.92, 5.1, 2.61, 0.14, 2.58, bone, 0.64)
  }
  for (let j = 8; j < leg.length - 1; j++) {
    const [y, w, r] = leg[j],
      [Y, W, R] = leg[j + 1]
    const n = j > 11 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const point = (s, t) => [s * (w + (W - w) * t), y + (Y - y) * t, w + r + (W + R - w - r) * t]
      for (let s of [-1, 1]) line(point(s, i / n), point(-s, (i + 1) / n), 0.032, bright, 0.92)
      line(point(-1, i / n), point(1, i / n), 0.041, brass, 0.91)
    }
  }
  // The first gallery rests on four open, riveted arches.
  for (let [radius, h, z] of [
    [4.6, 3.83, 4.65],
    [4.35, 3.6, 4.77],
    [4.21, 3.49, 4.64]
  ]) {
    let pts = []
    for (let j = 0; j <= 36; j++) {
      let t = (j * PI) / 36,
        x = radius * cos(t),
        y = h * sin(t) + 1.24
      pts.push([x, y, z - 0.246 * (y - 1.24)])
      if (radius === 4.6 && j % 2 === 0) {
        line(pts.at(-1), [x, 5.56, 3.72], 0.032, brass, 0.58)
        ball(...pts.at(-1), 0.069, bone, 2.1)
      }
    }
    cable(pts, 0.07, bright, 1.28)
  }
  for (let [y, w] of [
    [5.84, 8.44],
    [11.71, 5.3],
    [29.8, 2.64]
  ]) {
    const z = w * 0.5
    box(0, y, z, w, 0.64, 0.19, iron, -1)
    for (let b of [-1, 1]) box(0, y + b * 0.35, z, w + 0.16, 0.072, 0.26, bright, 2.3)
    for (let j = -w * 0.47; j < w * 0.48; j += 0.326) {
      box(j, y, z + 0.116, 0.176, 0.31, 0.074, bone, 1.72)
      box(j, y + 0.57, z, 0.029, 0.48, 0.032, brass, 0.51)
    }
    box(0, y + 0.78, z, w, 0.042, 0.047, bright, 1.13)
    glow(0, y, z + 0.25, w * 1.8, bright, 0.41, 0.36)
  }
}
export function eiffel() {
  local(40.1, 0.39, 23.9, 0.04, () => {
    for (let i = 0; i < 4; i++) local(0, 0, 0, (i * PI) / 2, truss)
    for (let [y, w] of [
      [5.84, 8.44],
      [11.71, 5.3],
      [29.8, 2.64]
    ])
      box(0, y, 0, w, 0.6, w, brass, 0.22)
    for (let y = 12; y < 30; y += 0.35) box(0, y, 0, 0.42, 0.1, 0.59, iron, -1)
    for (let s of [-1, 1]) box(s * 0.27, 20.69, 0, 0.07, 17.65, 0.52, brass, 0.79)
    cyl(0, 30.62, 0, 0.91, 0.97, 0xffd293, 1.51, 'round')
    cyl(0, 31.4, 0, 1.04, 0.84, 0xb46418, 0.64, 'cone')
    cyl(0, 32.67, 0, 0.114, 2.9, bone, 1.65)
    ball(0, 34.1, 0, 0.122, 0xff3631, 5)
    glow(0, 34.1, 0, 4.62, 0xff5631, 0.98, 1, 0.54)
    for (let h of [5, 9, 14, 20, 24, 30]) glow(0, h, 0, 12, bright, 0.22)
  })
  // Mansard pavilions at Paris
  for (let [x, z, w, d, h] of [
    [41, 4, 12, 13, 5.55],
    [42, -7, 10, 9, 8.4],
    [30.2, 30.57, 7.9, 4, 4.27],
    [18, 30.57, 14, 4, 3.56]
  ]) {
    local(x, 0.36, z, 0, () => {
      box(0, h / 2, 0, w, h, d, stone, -7)
      for (let i = 0; i < 4; i++)
        local(0, 0, 0, (i * PI) / 2, () => {
          const b = i % 2 ? d : w,
            f = (i % 2 ? w : d) * 0.5
          for (let j = -b * 0.5 + 0.53; j < b * 0.5; j += 1.06) {
            for (let y = 0.93; y < h - 0.45; y += 1.38) {
              box(j, y, f + 0.028, 0.59, 1, 0.076, 0x402c29)
              box(j, y, f + 0.076, 0.446, 0.84, 0.043, pick([0xffad6c, 0xffd19a, 0x587197]), range(0.12, 1.3))
              box(j, y, f + 0.1, 0.047, 0.87, 0.055, iron)
              box(j, y - 0.52, f + 0.11, 0.73, 0.078, 0.19, stone, 0.36)
            }
            if (j < 0.5 * b - 0.58) box(j + 0.54, h * 0.5, f + 0.09, 0.134, h, 0.21, stone, -8)
          }
          box(0, h - 0.19, f + 0.1, b + 0.27, 0.09, 0.32, bright, 0.67)
        })
      box(0, h, 0, w + 0.4, 0.26, d + 0.4, bone, -8)
      for (let i = 0; i < 11; i++) box(0, h + 0.16 + i * 0.13, 0, w - 0.15 * i, 0.14, d - 0.15 * i, slate, -1)
      box(0, h + 1.55, 0, w - 1.49, 0.093, d - 1.49, 0x635169, -1)
      for (let i = 0; i < 4; i++)
        local(0, 0, 0, (i * PI) / 2, () => {
          const b = i % 2 ? d : w,
            f = (i % 2 ? w : d) * 0.5
          const count = Math.floor(b / 1.85)
          for (let j = 0; j < count; j++) {
            const u = ((j + 0.5 - count * 0.5) * (b - 0.86)) / count
            box(u, h + 0.59, f - 0.15, 0.743, 0.899, 0.562, stone, -8)
            box(u, h + 0.56, f + 0.14, 0.529, 0.649, 0.066, 0x392936)
            box(u, h + 0.57, f + 0.185, 0.401, 0.532, 0.042, 0xffd285, j % 3 === 1 ? 0.186 : 1.04)
            box(u, h + 0.57, f + 0.22, 0.038, 0.56, 0.033, brass, -1)
            box(u, h + 0.238, f + 0.145, 0.763, 0.075, 0.25, bone, 0.597)
            arc(u, h + 0.97, f + 0.114, 0.331, 0.251, 0, PI, 9, 0.047, stone, 0.562)
            for (let side of [-1, 1])
              line([u + 0.483 * side, h + 0.974, f + 0.098], [u, h + 1.273, f + 0.098], 0.047, stone, 0.51)
          }
          box(0, h + 1.57, f - 0.779, b - 1.44, 0.053, 0.101, stone, 0.38)
          box(0, h + 1.779, f - 0.786, b - 1.44, 0.046, 0.055, brass, 0.72)
          for (let j = 0; j < b - 1.48; j += 0.191)
            box(j - b / 2 + 0.736, h + 1.664, f - 0.786, 0.022, 0.224, 0.026, iron, -1)
        })
      if (d > 5) {
        box(0, h + 1.688, 0, w * 0.65, 0.281, d * 0.634, 0x25273d)
        for (let s of [-1, 1])
          for (let q of [-1, 1]) {
            box(s * w * 0.312, h + 1.951, q * d * 0.321, 0.81, 0.832, 0.851, stone, -7)
            box(s * w * 0.312, h + 2.398, q * d * 0.321, 0.94, 0.114, 0.96, brass, -1)
            for (let j = 0; j < 3; j++)
              cyl(s * w * 0.312 + (j - 1) * 0.21, h + 2.612, q * d * 0.321, 0.098, 0.346, 0x946048, -3)
          }
        for (let j = 0; j < 8; j++) box((j - 3.5) * 0.718, h + 1.921, 0, 0.636, 0.185, 3.769, 0x517087, -4)
      }
    })
  }
  label('PARIS', 18, 2.98, 32.885, 5.9, 1.35, '#ff5560', '#302037', 1.98)
}
