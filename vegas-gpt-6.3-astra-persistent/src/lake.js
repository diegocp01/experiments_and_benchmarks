import { T, cutGLSL, PI, cos, V, box, cyl, put, glow, local, shader, mesh, noiseGLSL, color } from './world.js'
import { waterUniforms } from './render.js'
const boundary = [
  [-33, 6],
  [-31, 1],
  [-26, -1],
  [-21, -1.4],
  [-17, -3.9],
  [-10, -4.6],
  [0, -5.25],
  [10, -4.6],
  [17, -3.9],
  [21, -1.4],
  [26, -1],
  [31, 1],
  [33, 6],
  [31, 11],
  [27.8, 14],
  [23, 15],
  [19, 17],
  [13, 18.9],
  [0, 20],
  [-13, 18.9],
  [-19, 17],
  [-23, 15],
  [-27.8, 14],
  [-31, 11]
]
const curve = new T.CatmullRomCurve3(
  boundary.map(([x, z]) => V(x, 0, z)),
  true
)
export const shore = curve.getSpacedPoints(300)
export function point(t, offset = 0) {
  const a = curve.getPointAt((t + 1) % 1),
    b = curve.getTangentAt((t + 1) % 1)
  return [a.x + offset * b.z, a.z - offset * b.x, -Math.atan2(b.z, b.x)]
}
function roundRect(x, z, r, cut = 0) {
  const s = new T.Shape()
  s.moveTo(-x + r, -z)
  s.lineTo(x - r, -z)
  s.quadraticCurveTo(x, -z, x, -z + r)
  s.lineTo(x, z - r)
  s.quadraticCurveTo(x, z, x - r, z)
  if (cut) {
    s.lineTo(10, z)
    s.lineTo(10, cut)
    s.lineTo(-21, cut)
    s.lineTo(-21, z)
  }
  s.lineTo(-x + r, z)
  s.quadraticCurveTo(-x, z, -x, z - r)
  s.lineTo(-x, -z + r)
  s.quadraticCurveTo(-x, -z, -x + r, -z)
  return s
}
function slab(shape, y, h, c, bevel = 0.08) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: !!bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 12
  })
  geo.rotateX(PI / 2)
  const m = mesh(
    geo,
    shader(
      `
    varying vec3 P,N;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }
    `,
      `varying vec3 P,N;uniform vec3 stone;` +
        cutGLSL +
        noiseGLSL +
        `
    void main(){
      if(cut(P))discard;
      if(section>.001&&abs(P.x+5.5)<15.46*section&&P.z>1.9&&P.z<=15.14&&P.y> -1.751)discard;
      vec3 c=stone;
      vec3 n=normalize(N);
      float spot=pow(.5+.5*cos(P.x*1.3+P.z*.4),6.);
      vec3 col=vec3(.128,.17,.26)+vec3(.16,.14,.12)*max(dot(n,vec3(-.6,.65,.47)),0.);
      if(n.y>.9){
        vec2 t=fract(P.xz*1.45);
        float l=min(min(t.x,1.-t.x),min(t.y,1.-t.y));
        col*=.87+.13*smoothstep(.0,.036,l);
        col+=vec3(.18,.106,.074)*spot*.39;
      }
      col*=.78+.3*noise((P.xz+P.y)*12.)+.15*noise(P.xz+P.y);
      gl_FragColor=vec4(c*col,1.);
    }`,
      { stone: { value: color(c) } }
    )
  )
  m.position.y = y
  return m
}
export function base() {
  for (let [x, z, y, h, c] of [
    [47.7, 32.5, -5.86, 0.54, 0x24232d],
    [48.32, 32.94, -5.57, 0.27, 0xac8557],
    [48.44, 33, -5.32, 0.21, 0x46404a],
    [48.38, 32.85, -2.04, 3.25, 0x232633],
    [48.53, 33.02, -1.89, 0.11, 0x806949],
    [48.4, 32.95, -0.24, 1.59, 0x45414a],
    [48.54, 33.07, -0.12, 0.11, 0xc7ab7d]
  ])
    slab(roundRect(x, z, 3, y > -5.3 ? 14.88 : 0), y, h, c, 0.054)
  const ground = roundRect(48.5, 33, 3, 27.63)
  ground.holes.push(new T.Path(shore.map((p) => new T.Vector2(p.x, p.z))))
  slab(ground, 0.34, 0.5, 0x85796c, 0.014)
  for (let i = 0; i < 300; i++) {
    let [x, z, a] = point((i + 0.5) / 300, 0.114)
    local(x, 0, z, a, () => {
      box(0, 0.22, 0, 0.56, 0.58, 0.22, 0xa67c51, -7)
      box(0, 0.52, 0, 0.56, 0.086, 0.32, 0xffe1b1, 0.21)
      box(0, 0.865, 0, 0.56, 0.058, 0.113, 0xf4dbb5, 0.21)
      box(0, 0.806, 0, 0.56, 0.028, 0.09, 0xc1975c)
      if (i % 3 === 0) {
        box(0, 0.695, 0, 0.15, 0.37, 0.155, 0xf6e4be, -8)
        box(0, 0.892, 0, 0.19, 0.069, 0.19, 0xffdfab, -8)
        if (i % 9 === 0) {
          cyl(0, 1.02, 0, 0.082, 0.21, 0x483228, -1)
          put('sphere', 0, 1.143, 0, 0.168, 0.225, 0.168, 0xffdd93, 5)
          glow(0, 1.15, 0, 2.05, 0xffc061, 0.72, 1, 0.17)
        }
      }
      for (let j = -1; j < 2; j++) {
        let xp = j * 0.169
        cyl(xp, 0.682, 0, 0.026, 0.256, 0xf5dbb1, -8, 'pipe')
        put('pebble', xp, 0.672, 0, 0.081, 0.161, 0.081, 0xffe2af, -8)
      }
    })
  }
  for (let i = 0; i < 4; i++) {
    local(0, 0, 0, (i * PI) / 2, () => {
      let d = i % 2 ? 48.5 : 33,
        w = i % 2 ? 59 : 90
      if (i !== 0) box(0, -0.384, d, w, 0.058, 0.12, 0xd69e50, 0.44)
      box(0, -5.15, d, w, 0.04, 0.1, 0x89653c, 0.54)
      for (let x = -w / 2; x <= w / 2; x += 1.5) {
        if (i === 0 && x > -21 && x < 10) continue
        box(x, -1.1, d, 0.043, 1.24, 0.1, 0x302d35)
        box(x, -3.67, d - 0.08, 0.072, 2.67, 0.19, 0x524744, -1)
      }
    })
  }
}
export function water() {
  const geometry = new T.ShapeGeometry(new T.Shape(shore.map((p) => new T.Vector2(p.x, p.z))))
  geometry.rotateX(PI / 2)
  return mesh(
    geometry,
    shader(
      `
    varying vec3 P;
    varying vec4 screen;
    uniform mat4 refVP;
    void main(){
      P=position;
      screen=refVP*vec4(P,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
      `
    uniform float time;
    uniform sampler2D reflection,wakes;
    varying vec3 P;varying vec4 screen;
    ` +
        cutGLSL +
        noiseGLSL +
        `
    // Move the noise coordinates at constant speed on closed circular
    // paths. All ripple scales retain their motion across the score loop.
    vec2 drift(vec2 velocity){
      float phase=time*.07853981634;
      return (velocity*sin(phase)+vec2(-velocity.y,velocity.x)*(1.-cos(phase)))*12.73239545;
    }
    float waves(vec2 p){
      vec2 a=drift(vec2(.77,-.43));
      float w=noise(p*vec2(2.,3.8)+a);
      w+=.5*noise(p*vec2(4.6,9.)-a*1.23);
      w+=.24*noise(p*vec2(11.,18.)+a*2.);
      return w;
    }
    void main(){
      if(cut(P))discard;
      vec2 p=P.xz;
      vec3 v=normalize(cameraPosition-P);
      vec2 uv=screen.xy/screen.w*.5+.5;
      float w=waves(p);
      vec2 slope=vec2(waves(p+vec2(.054,0.)),waves(p+vec2(0.,.054)))-w;
      vec3 wake=texture2D(wakes,(p-vec2(0.,7.))/vec2(68.,28.)+.5).rgb;
      slope+=wake.xy;
      float level=smoothstep(.1,1.,v.y);
      vec2 dist=vec2(.019,.085)*slope*(1.34-.71*level);
      vec3 reflected=texture2D(reflection,clamp(uv+dist,.001,.999)).rgb;
      reflected+=.23*texture2D(reflection,clamp(uv+dist*.45,.001,.999)).rgb;
      float h=fbm(p*1.45+drift(vec2(.53,.3)));
      vec3 pool=mix(vec3(.001,.011,.028),vec3(.001,.057,.113),h*h);
      vec3 n=normalize(vec3(slope.x*.52,1.,slope.y*.42));
      float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
      vec3 c=pool+reflected*mix(vec3(.076,.159,.263),vec3(.66,.74,.84),fres);
      c+=vec3(.068,.232,.32)*pow(clamp(w*.68,0.,1.),6.);
      c+=vec3(.095,.219,.246)*min(wake.b,1.8)*(.39+noise(p*42.+time*6.4));
      float open=smoothstep(0.,1.,section)*smoothstep(1.92,6.33,p.y)*(1.-smoothstep(14.1,15.5,abs(p.x+5.5)));
      gl_FragColor=vec4(c,1.-open*.864);
    }`,
      waterUniforms,
      { side: T.DoubleSide, transparent: true, forceSinglePass: true }
    )
  )
}
