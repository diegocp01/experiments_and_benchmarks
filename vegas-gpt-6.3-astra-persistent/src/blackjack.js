import { T, PI, mesh, shader, canvasTexture, panel, box, cyl } from './world.js'

// One atlas for a whole hand, including the patterned back used while the
// dealer is still holding the hole card. Each table runs on its own phase.
let deck,
  tableNumber = 0
function cards() {
  return canvasTexture(13 * 128, 5 * 192, (ctx) => {
    const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
    const suits = ['♠', '♥', '♣', '♦']
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff8e7'
    ctx.fillRect(0, 0, 13 * 128, 5 * 192)
    for (let i = 0; i < 52; i++) {
      const rank = ranks[i % 13],
        suit = Math.floor(i / 13)
      ctx.save()
      ctx.translate(128 * (i % 13) + 64, 192 * suit + 96)
      ctx.fillStyle = suit % 2 ? '#c00d25' : '#0b0f1d'
      ctx.font = '90px Georgia'
      ctx.fillText(suits[suit], 0, 3)
      for (let k = 0; k < 2; k++) {
        ctx.font = 'bold 36px Georgia'
        ctx.fillText(rank, -39, -70, 36)
        ctx.font = '27px Georgia'
        ctx.fillText(suits[suit], -39, -42)
        ctx.rotate(PI)
      }
      ctx.restore()
    }
    ctx.fillStyle = '#83102a'
    ctx.fillRect(6, 774, 116, 180)
    ctx.strokeStyle = '#f1b18e'
    for (let y = 782; y < 950; y += 12)
      for (let x = 16; x < 119; x += 12) {
        ctx.beginPath()
        ctx.moveTo(x, y - 6)
        ctx.lineTo(x + 6, y)
        ctx.lineTo(x, y + 6)
        ctx.lineTo(x - 6, y)
        ctx.closePath()
        ctx.stroke()
      }
  })
}
function felt(shade) {
  return canvasTexture(1024, 592, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2)
    const tone = ctx.createRadialGradient(-45, -50, 30, 0, 0, 510)
    tone.addColorStop(0, '#219360')
    tone.addColorStop(0.72, '#' + shade.toString(16).padStart(6, '0'))
    tone.addColorStop(1, '#053d2b')
    ctx.fillStyle = tone
    ctx.beginPath()
    ctx.ellipse(0, 0, 486, 265, 0, 0, 2 * PI)
    ctx.fill()
    ctx.strokeStyle = '#e8d191'
    for (const r of [445, 457]) {
      ctx.lineWidth = r === 445 ? 1.6 : 3
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r * 0.536, 0, 0, 2 * PI)
      ctx.stroke()
    }
    for (let i = 0; i < 5; i++) {
      let a = i * 0.711 + 0.139
      ctx.beginPath()
      ctx.arc(333 * Math.cos(a), 176 * Math.sin(a) - 15, 48, 0, 2 * PI)
      ctx.stroke()
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffebbf'
    ctx.font = 'bold 39px Georgia'
    ctx.fillText('B E L L A G I O', 0, 62)
    ctx.font = 'bold 18px Georgia'
    ctx.fillText('BLACKJACK  PAYS  3  TO  2', 0, 87)
  })
}
export function deal(x, z, shade) {
  deck ??= cards()
  panel(felt(shade), x, 0.945, z, 1.917, 1.108, 0.68, [-PI / 2, 0, 0], true)
  // Shoe, discard holder and inset tray.
  for (const sign of [-1, 1]) {
    box(x + 0.382 * sign, 0.961, z - 0.232, 0.133, 0.046, 0.159, 0x21181b, -1)
    box(x + 0.382 * sign, 0.988, z - 0.232, 0.097, 0.041, 0.127, 0xfff9e8, -6)
    box(x + 0.382 * sign, 1.011, z - 0.232, 0.084, 0.007, 0.116, 0x872b35, -6)
  }
  box(x, 0.951, z - 0.329, 0.417, 0.016, 0.105, 0x1a1920, -6)
  for (let i = 0; i < 10; i++) {
    const c = [0xd8303e, 0x1c53b7, 0xd29939, 0x171320, 0xddc7ad][i >> 1]
    cyl(x - 0.17 + i * 0.038, 0.97, z - 0.33, 0.019, 0.083, c, 0.46, 'cyl', [PI / 2, 0, 0])
  }
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  g.setAttribute('seq', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: 12 }, (_, i) => i)), 1))
  g.instanceCount = 12
  const hands = mesh(
    g,
    shader(
      `
    uniform float time,tableIndex;
    attribute float seq;
    varying vec2 UV;
    varying float card;
    void main(){
      float phase=mod(time+tableIndex*5.31,80.);
      float t=mod(phase,16.);
      float seat=mod(seq,6.);
      float second=floor(seq/6.);
      float start=.386+seq*.56;
      float fly=smoothstep(start,start+.509,t);
      float sweep=smoothstep(13.94+.076*seq,14.78+.076*seq,t);
      float hand=seat*.711+.139;
      float angle=seat==5.?0.:1.570796-hand;
      float stack=second-.5;
      vec2 target=seat==5.?vec2(.111*stack,-.198):
        vec2(.623*cos(hand),.33*sin(hand)-.027)+vec2(sin(hand),-cos(hand))*stack*.079;
      vec2 p=mix(mix(vec2(.382,-.232),target,fly),vec2(-.382,-.232),sweep);
      float y=mix(1.014+(.001*(12.-seq)),.952+second*.005,fly)+.099*sin(fly*3.14159);
      y=mix(y,1.015+seq*.001,sweep)+.09*sin(sweep*3.14159);
      float flip=seq==11.?smoothstep(8.23,8.81,t):smoothstep(.33,.81,fly);
      float angleFlip=3.141593*(1.-flip+sweep);
      y+=.062*sin(flip*3.14159);
      float a=(angle+stack*.264)*fly*(1.-sweep);
      vec2 corner=position.xy*vec2(.086,-.132);
      y+=corner.x*sin(angleFlip);
      corner.x*=cos(angleFlip);
      p+=mat2(cos(a),-sin(a),sin(a),cos(a))*corner;
      UV=uv;
      card=mod(17.*seq+floor(phase/16.)*7.+tableIndex*8.,52.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,y,p.y,1.);
    }`,
      `
    uniform sampler2D atlas;
    varying vec2 UV;
    varying float card;
    void main(){
      vec2 edge=max(abs(UV-.5)-vec2(.448,.466),0.)*vec2(1.,1.5);
      if(length(edge)>.052)discard;
      float index=gl_FrontFacing?floor(card+.5):52.;
      vec2 tile=vec2(mod(index,13.),4.-floor(index/13.));
      vec2 uv=(tile+.007+.986*UV)/vec2(13.,5.);
      gl_FragColor=vec4(texture2D(atlas,uv).rgb*vec3(1.09,.994,.91),1.);
    }`,
      { atlas: { value: deck }, tableIndex: { value: tableNumber++ } },
      { side: T.DoubleSide }
    )
  )
  hands.position.set(x, 0, z)
  hands.frustumCulled = false
}
