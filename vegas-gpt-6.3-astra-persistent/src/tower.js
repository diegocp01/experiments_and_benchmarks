import {
  T,
  PI,
  TAU,
  sin,
  cos,
  box,
  put,
  ball,
  cyl,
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

const ivory = 0xf7d7a0,
  limestone = 0xdac8ad,
  trim = 0xbfa078,
  bronze = 0x735139,
  tile = 0x975033,
  gold = 0xffba57,
  dark = 0x28232b
export const wing = (x) => -14.8 - 0.39 * Math.abs(x) + 0.0156 * x * x
const mat = shader(
  `
  varying vec2 U;
  varying vec3 P,N;
  void main(){
    U=uv;
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
  `
  varying vec2 U;varying vec3 P,N;
  uniform float time;
  ` +
    noiseGLSL +
    `
  void main(){
    vec2 grid=U;
    vec2 cell=floor(grid);
    vec2 t=fract(grid);
    vec3 v=normalize(cameraPosition-P);
    float side=dot(v,normalize(vec3(N.z,0.,-N.x)));
    vec2 a=abs(t-.5);
    float l=hash21(cell+floor(abs(N.x)*7.)*15.1+sign(N.z)*7.93);
    float floorGlow=.22+.185*cos((P.y-6.)*.28)+.44*pow(abs(cos(P.x*.53)),10.);
    float top=max(0.,P.y-24.)*.20;
    floorGlow+=.24*top*top;
    vec3 stone=vec3(1.,.75,.49)*(.74+.22*floorGlow);
    vec3 wall=stone*(vec3(.081,.099,.153)+vec3(1.,.58,.24)*floorGlow*.57);
    wall*=.92+.16*noise(P.xy*9.);
    wall*=.71+.29*smoothstep(.0,.145,1.-t.y);
    wall+=vec3(.092,.05,.019)*(.68+.32*cos(P.y*.28));
    wall*=.77+.23*smoothstep(.0,.132,t.x);
    if(t.y<.045) wall*=.45;
    if(t.y>.94) wall*=1.37;
    wall+=vec3(.12,.22,.35)*smoothstep(17.,6.,P.y)*max(N.z,0.)*.26;
    float border=max((a.x-.382)*.97,a.y-.367);
    float aa=clamp(fwidth(t.y)*.45,.003,.13);
    if(border<.022)wall*=.6;
    vec3 r=reflect(-v,N);
    vec3 pane=vec3(.008,.026,.054)*(.6+.5*l+max(0.,r.y));
    pane+=vec3(.16,.23,.37)*pow(1.-abs(dot(v,N)),3.);
    vec2 w=t+.16*vec2(side,v.y);
    float curtain=smoothstep(.25,.36,abs(w.x-.5)+.06*sin(l*150.));
    float room=hash21(cell*1.613+sign(N.z)*1.91);
    float on=smoothstep(.57,.63,l);
    // Lamps turn on in scattered rooms and extinguish at different times.
    float useLamp=hash21(cell*3.832+sign(N.z)*4.1);
    if(useLamp>.875){
      float phase=time*.07853981634+room*134.8;
      on=smoothstep(.018,.09,sin(phase));
    }
    vec3 tungsten=mix(vec3(1.,.50,.137),vec3(1.,.807,.495),room);
    if(room<.08)tungsten=vec3(.49,.73,1.);
    float shade=.45+.55*smoothstep(.025,.45,t.y);
    float lamp=max(0.,1.-length((w-vec2(.36+.23*sin(l*92.),.42))*vec2(4.8,3.)));
    vec3 lit=tungsten*(.074+1.27*room*room+1.5*lamp)*shade;
    lit*=mix(1.,.48+.15*sin(w.x*92.),curtain);
    if(room>.82 && w.y<.38 && w.x>.24 && w.x<.76)lit*=.26;
    // Intersect the eye ray with a recessed room behind the mullions.
    float detail=1.-smoothstep(.044,.119,aa);
    if(detail>.001){
      vec2 dir=-vec2(side,v.y*.78)/max(.096,dot(v,N));
      vec2 origin=(t-.5)/vec2(.72,.69);
      vec2 hit=(.5-sign(dir)*origin)/max(abs(dir),vec2(.0001));
      float path=max(.0,min(.96,min(hit.x,hit.y)));
      vec2 back=origin+dir*path;
      vec2 nearCurtain=origin+dir*.089;
      float fabric=smoothstep(.287,.319,abs(nearCurtain.x)+.117*sin(39.*room));
      float fold=.65+.19*cos(nearCurtain.x*78.)+.109*cos(nearCurtain.x*146.);
      vec3 c=vec3(.076+.195*room);
      c+=.47*(1.-smoothstep(.0,.23,abs(back.x+.21)))*max(0.,back.y+.33);
      if(hit.y<min(.96,hit.x))c*=dir.y<0.?.33:1.29;
      if(hit.x<min(.96,hit.y))c*=.57+.3*path;
      if(path>.951){
        if(abs(back.x+.076)<.28&&abs(back.y-.059)<.133)c*=.44;
        if(abs(back.x+.076)<.255&&abs(back.y-.059)<.106)c+=vec3(.05,.06,.084);
      }
      vec2 furn=origin+dir*.43;
      float side=room>.5?1.:-1.;
      float shadeX=furn.x+side*.269;
      float lampBody=max(abs(shadeX)-.069+furn.y*.29,abs(furn.y+.024)-.08);
      c+=vec3(2.28,1.86,1.29)*(1.-smoothstep(-.012,.015,lampBody));
      c+=vec3(.755,.577,.359)*exp(-length(vec2(shadeX,furn.y))*6.42);
      if(abs(shadeX)<.011&&furn.y<=-.1&&furn.y>-.206)c*=.33;
      if(abs(shadeX)<.136&&furn.y<-.201)c*=.136;
      if(abs(furn.x-side*.183)<.31&&furn.y<-.218)c*=.37;
      if(abs(furn.x-side*.183)<.31&&abs(furn.y+.248)<.036)c+=vec3(.24,.23,.225);
      float humanX=origin.x+dir.x*.211-.76*sin(time*.471238898+room*99.);
      if(room>.734&&useLamp<.6){
        float head=length(vec2(humanX,origin.y+dir.y*.211-.083))-.076;
        float body=max(abs(humanX)-.137,origin.y+dir.y*.211-.03);
        c*=.135+.865*smoothstep(-.014,.015,min(head,body));
      }
      c=mix(c,vec3(.49,.454,.409)*fold,fabric);
      c*=.72+.28*smoothstep(.0,.17,.5-abs(origin.x));
      c*=tungsten*(.41+1.8*room);
      lit=mix(lit,c,detail*.89);
      pane+=detail*vec3(.021,.037,.058)*fold*fabric;
    }
    float horizon=exp(-abs(r.y+.159)*8.);
    pane+=horizon*(.034+.041*noise(P.xy*11.))*vec3(.67,.53,.47);
    pane=mix(pane,lit,on);
    pane*=.43+.57*smoothstep(.01,.032+aa*.37,a.x);
    pane*=.48+.52*smoothstep(.0,.058,t.x-.114);
    pane*=.47+.53*smoothstep(.0,.07,.86-t.y);
    vec3 c=mix(pane,wall,smoothstep(-.022-aa,-.022+aa,border));
    gl_FragColor=vec4(c,1.);
  }`
)
function facade(x, y, z, w, h, cols, rows, a = 0) {
  const geo = new T.PlaneGeometry(w, h)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * cols + Math.round(85 + x), uv.getY(i) * rows + Math.round(y))
  const m = mesh(geo, mat)
  m.position.set(x, y + h / 2, z)
  m.rotation.y = a
}

function cornice(x, y, z, w, d, big = false) {
  const u = big ? 1.6 : 1
  for (const [offset, extra, h, c, k] of [
    [-0.18, 0.13, 0.1, trim, 0],
    [-0.08, 0.24, 0.1, limestone, -8],
    [0, 0.36, 0.1, ivory, 0.36],
    [0.085, 0.39, 0.066, bronze, 0],
    [0.166, 0.29, 0.1, ivory, -8]
  ]) {
    box(x, y + offset * u, z, w + extra * u, h * u, d + extra * u, c, k)
  }
}
export function cupola(x, y, z, r, grand = false) {
  local(x, y, z, 0, () => {
    const n = grand ? 16 : 10
    cyl(0, 0.075 * r, 0, 1.08 * r, 0.15 * r, trim, -8, 'round')
    cyl(0, 0.42 * r, 0, 0.86 * r, 0.66 * r, bronze, 0, 'round')
    for (let i = 0; i < n; i++)
      local(0, 0, 0, (TAU * i) / n, () => {
        box(0, 0.43 * r, 0.86 * r, (3.85 * r) / n, 0.45 * r, 0.06 * r, 0xffcc70, 1.9)
        cyl((2.62 * r) / n, 0.44 * r, 0.89 * r, 0.065 * r, 0.65 * r, ivory, -8)
      })
    cyl(0, 0.77 * r, 0, r, 0.105 * r, ivory, 0.36, 'round')
    cyl(0, 0.84 * r, 0, 1.045 * r, 0.045 * r, gold, 1.24, 'round')
    put('cap', 0, 0.86 * r, 0, 1.95 * r, r * 2.15, r * 1.95, tile, -3)
    for (let i = 0; i < n; i++)
      local(0, 0, 0, (TAU * i) / n, () =>
        arc(0, 0.86 * r, 0, 0.98 * r, 1.09 * r, 0, PI / 2, 7, 0.019 * r, 0xe2a361, 0.42)
      )
    cyl(0, 2 * r, 0, r * 0.135, r * 0.34, bronze, -1)
    cyl(0, 2.24 * r, 0, r * 0.17, r * 0.22, gold, 0.62, 'cone')
    cyl(0, 2.54 * r, 0, r * 0.021, r * 0.7, gold, -1)
    ball(0, 2.91 * r, 0, 0.048 * r, 0xff8852, 2)
    glow(0, 2.91 * r, 0, r * 1.36, 0xff8852, 0.46, 1, 0.25)
    glow(0, 0.45 * r, r, r * 3.5, gold, 0.26)
  })
}
function attic(w, d, y = 29) {
  cornice(0, y, 0, w, d, true)
  box(0, y + 0.855, 0, w, 1.43, d, limestone, -8)
  for (const sign of [-1, 1])
    local(0, y, 0, sign < 0 ? PI : 0, () => {
      const n = Math.max(1, Math.round(w / 1.04))
      for (let i = 0; i < n; i++) {
        let x = ((i + 0.5) / n - 0.5) * w
        box(x, 0.82, d / 2 + 0.03, (w * 0.65) / n, 0.85, 0.088, bronze)
        box(x, 0.8, d / 2 + 0.082, (w * 0.49) / n, 0.71, 0.012, pick([0xffc578, 0xffebae, 0x62493c]), range(0.24, 1.75))
        box(x, 0.78, d / 2 + 0.1, 0.048, 0.72, 0.03, trim)
        arc(x, 1.16, d / 2 + 0.09, (w * 0.31) / n, 0.2, 0, PI, 6, 0.043, ivory, 0.37)
      }
      for (let i = 0; i < w * 3; i++) box(-w * 0.5 + 0.13 + i / 3, 1.43, d / 2 + 0.106, 0.124, 0.17, 0.18, ivory, 0.46)
    })
  cornice(0, y + 1.7, 0, w + 0.1, d + 0.15)
  box(0, y + 2.06, 0, w, 0.43, d, bronze)
  box(0, y + 2.29, 0, w + 0.11, 0.08, d + 0.15, ivory, 0.24)
  box(0, y + 2.36, 0, w - 0.26, 0.08, d - 0.24, 0x494759)
}
function pier(x, y, z, w, h) {
  box(x, y + h / 2, z, w, h, 0.27, limestone, -8)
  box(x, y + h / 2, z + 0.143, w * 0.47, h - 0.8, 0.045, trim, -8)
  for (let s of [-1, 1]) box(x + s * w * 0.39, y + h / 2, z + 0.16, 0.052, h, 0.055, ivory, 0.28)
  for (let t of [0.25, h - 0.24]) {
    box(x, y + t, z, w + 0.19, 0.42, 0.48, trim, -8)
    box(x, y + t + 0.24, z, w + 0.28, 0.082, 0.51, ivory, 0.7)
  }
  for (let t of [0.72, h * 0.54, h - 0.43]) glow(x, y + t, z + 0.27, w * 3.8, gold, 0.24, 1.8)
}
function crown(x, z, w, d, base, top, grand = false) {
  const h = top - base
  box(x, base + h * 0.5, z, w, h, d, limestone, -8)
  for (const side of [0, PI]) {
    local(x, base, z, side, () => {
      const f = d / 2 + 0.04
      for (const s of [-1, 1]) {
        pier(s * (w / 2 - 0.38), 0, f, 0.51, h)
        box(s * (w / 2 - 0.82), h * 0.5, f, 0.09, h, 0.2, ivory, 0.62)
      }
      if (grand) {
        box(0, h - 1.58, f, w - 1.63, 2.08, 0.21, 0x35232a)
        for (const u of [-1, 1]) {
          box(0, h - 1.58 + u * 1.04, f + 0.16, w - 1.37, 0.115, 0.19, ivory, 0.66)
          box(0, h - 1.58 + u * 0.94, f + 0.18, w - 1.67, 0.037, 0.12, gold, 1.8)
        }
        label('BELLAGIO', 0, h - 1.575, f + 0.162, w - 1.92, 1.81, '#ffe1a0', null, 3.1)
        glow(0, h - 1.55, f + 0.21, w * 1.08, gold, 0.23, 0.33)
        for (let i = -5; i <= 5; i++) {
          box(i * 0.855, 0.8, f + 0.026, 0.59, 0.88, 0.14, bronze)
          box(i * 0.855, 0.8, f + 0.11, 0.49, 0.78, 0.06, gold, 1.2)
        }
      } else {
        box(0, h * 0.51, f, 0.97, h * 0.59, 0.14, bronze)
        for (let s of [-1, 1]) box(s * 0.22, h * 0.51, f + 0.08, 0.31, h * 0.52, 0.08, 0xffde91, 1.3)
        arc(0, h * 0.78, f + 0.1, 0.58, 0.42, 0, PI, 8, 0.065, ivory, 0.5)
      }
    })
  }
  cornice(x, top, z, w, d, true)
  const tiers = 8
  for (let i = 0; i < tiers; i++)
    box(x, top + 0.34 + i * 0.118, z, w + 0.12 - i * 0.22, 0.15, d + 0.1 - i * 0.24, tile, -3)
  box(x, top + 1.32, z, w - 1.55, 0.12, d - 1.62, trim, -1)
  if (grand) {
    cupola(x, top + 1.38, z, 1.59, true)
    for (let side of [-1, 1]) cupola(x + side * 4.32, top + 1.38, z, 0.71)
  } else cupola(x, top + 1.4, z, 0.69)
}
export function tower() {
  // The gently bowed wings use real bays and shadow lines over recessed glazing.
  for (const sign of [-1, 1]) {
    const pts = [5.8, 10.4, 15, 19.6, 24.2, 28.8, 33.4]
    for (let i = 0; i < pts.length - 1; i++) {
      let a = pts[i] * sign,
        b = pts[i + 1] * sign,
        x = (a + b) / 2,
        z = (wing(a) + wing(b)) / 2
      const ang = -Math.atan((wing(b) - wing(a)) / (b - a))
      const w = Math.hypot(b - a, wing(b) - wing(a)),
        d = 5.1
      const cut = sign === -1 && i >= 4
      const low = cut ? 17.55 : 5.1
      local(x, 0, z, ang, () => {
        if (cut) {
          box(0, 17.05, -1.467, w + 0.17, 24, 1.897, 0x705e50)
          box(0, 23.276, 0.919, w + 0.073, 11.46, 2.941, 0x705e50)
        } else box(0, 17.05, 0, w + 0.14, 24, 4.81, 0x705e50)
        attic(w + 0.25, d, 29)
        for (let s of [-1, 1])
          local(0, 0, 0, s === -1 ? PI : 0, () => {
            let bot = s === 1 ? low : 5.1
            for (let j = 0; j <= 5; j++)
              box((j / 5 - 0.5) * w, (29 + bot) * 0.5, 2.56, 0.062, 29 - bot, 0.098, ivory, -8)
            for (let j = 0; j < 20; j++) {
              let y = 5.1 + j * 1.195
              if (y >= bot - 0.03) box(0, y, 2.58, w + 0.014, 0.056, 0.13, limestone, 0.051)
            }
            for (let y of [5.3, 7.4, 17.1, 26.65, 28.69]) {
              if (y >= bot - 0.55) box(0, y, 2.61, w + 0.1, 0.115, 0.22, ivory, 0.36)
            }
            pier(-w / 2, bot, 2.56, 0.31, 29 - bot)
            pier(w / 2, bot, 2.56, 0.31, 29 - bot)
          })
        for (let j = 0; j < 3; j++) {
          let rx = range(-w * 0.34, w * 0.34),
            rz = range(-1.3, 1.3)
          box(rx, 31.65, rz, 0.85, 0.57, 1.21, 0x777477)
          for (let k of [-0.29, 0.29]) cyl(rx, 31.95, rz + k, 0.2, 0.068, dark)
        }
      })
      for (let s of [-1, 1]) {
        let bot = s === 1 ? low : 5.1
        facade(
          x + s * 2.525 * sin(ang),
          bot,
          z + s * 2.525 * cos(ang),
          w + 0.027,
          29 - bot,
          5,
          s === 1 && cut ? 10 : 20,
          ang + (s < 0 ? PI : 0)
        )
      }
    }
    for (let [u, w, h] of [
      [12.72, 3.38, 31.83],
      [22.1, 3.1, 30.85],
      [33.54, 4.2, 30.42]
    ]) {
      let x = sign * u,
        z = wing(x)
      box(x, 16.96, z, w, 24.32, 6.48, limestone, -8)
      for (let s of [-1, 1]) {
        facade(x, 5.1, z + s * 3.264, w - 1.04, 23.9, 3, 20, s === 1 ? 0 : PI)
        facade(x + s * (w * 0.5 + 0.012), 5.1, z, 4.95, 23.9, 5, 20, (s * PI) / 2)
        for (let a of [-1, 1]) local(x, 0, z, s < 0 ? PI : 0, () => pier(a * (w * 0.5 - 0.26), 5, 3.26, 0.48, 24.38))
      }
      cornice(x, 29, z, w, 6.55, true)
      crown(x, z, w, 6.62, 29.21, h)
    }
  }
  // Central block and hotel's third, rear wing
  box(0, 16.97, -15.51, 11.9, 24.45, 7.21, trim, -8)
  facade(0, 5.1, -11.85, 10.9, 23.9, 12, 20)
  for (let i = -6; i <= 6; i++) {
    if (i % 3 === 0) pier(i * 0.923, 5.1, -11.81, 0.47, 24.17)
    else box(i * 0.911, 17, -11.855, 0.092, 24, 0.14, ivory, 0.27)
  }
  for (let y of [5.5, 7.5, 17.05, 26.6, 29]) cornice(0, y, -15.5, 11.99, 7.5)
  for (let s of [-1, 1]) {
    facade(s * 5.98, 5.1, -15.52, 6.5, 23.9, 7, 20, (s * PI) / 2)
    facade(s * 4.55, 5.1, -19.13, 2.44, 23.9, 3, 20, PI)
    facade(s * 3.04, 5.1, -24.96, 11.68, 23.9, 12, 20, (s * PI) / 2)
    for (let z = -31; z <= -19; z += 3) box(s * 3.09, 17, z, 0.31, 24, 0.36, ivory, -8)
  }
  box(0, 16.9, -25, 6, 24.14, 12, trim)
  facade(0, 5.1, -31.03, 5.5, 23.9, 6, 20, PI)
  local(0, 0, -25, PI / 2, () => attic(12, 6))
  crown(0, -15.55, 12.25, 7.79, 29.27, 33.55, true)
}
