import * as T from 'three'

// Local +X is trackside. Dimensions in metres. The material batches below are
// merged at build time. Reuse the returned groups with Object3D.clone().
const materials = new Map()
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0)
const V = (x,y,z) => new T.Vector3(x,y,z)
const c = hex => new T.Color(hex)
function rng(seed) {
  let n = Math.imul(2654435761,seed | 0)
  return () => ((n = Math.imul(1664525,n) + 1013904223 | 0) >>> 0) / 4294967296
}

function canvasMap(w,h,draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d'),w,h)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function graphicAtlas(g) {
  const rnd = rng(940)
  const inks = ['#161c24','#98172b','#213547','#303842','#116b75']
  for(let k=0;k<16;k++) {
    g.save()
    g.translate(k%2*1024,Math.floor(k/2)*128)
    const accent = inks[k%5]
    g.fillStyle = k<10 ? '#101721' : k===12 ? '#e6e8e7' : k===14 ? '#ba1831' : '#1a212c'
    g.fillRect(0,0,1024,128)
    g.save()
    g.transform(1,0,-.32,1,0,0)
    g.fillStyle = k===12 ? '#c31a2e' : k===14 ? '#fff' : '#df1d39'
    for(let a=0;a<3;a++) g.fillRect(78+a*32,9,23,110)
    g.restore()
    g.fillStyle = k===12 ? '#182128' : '#f1f4f3'
    g.font = 'italic 900 88px Arial, sans-serif'
    g.textBaseline='middle'
    if(k<10) {
      g.fillStyle=accent
      g.fillRect(785,5,232,118)
      g.fillStyle='#edf1f0'
      g.fillText('PIT   LANE',197,70)
      g.font='bold 101px Arial, sans-serif'
      g.fillText(String(k+1).padStart(2,'0'),846,70)
      g.fillStyle='#9faab2'
      for(let i=0;i<24;i++) g.fillRect(670+i*4,22,1+rnd()*1.4,84)
    } else {
      g.font='italic 900 91px Arial, sans-serif'
      const label = ['CODE  ARENA','ARENA.AI','ARENA.AI','GRAND  PRIX','CODE  ARENA','PIT  STRAIGHT'][k-10]
      g.fillText(label,210,70,750)
      g.fillStyle=k===12?'#81919c':'#ffffff6b'
      for(let a=0;a<6;a++) g.fillRect(981,15+a*17,21,5)
    }
    g.restore()
  }
}

// Draw a small cast once, then bend each spectator around a vertical spine.
// Hands, team shirts, caps, exposed legs and highlights break up the rows.
function crowdAtlas(g) {
  const rnd = rng(37)
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const team=['#f6f3ea','#b0bdc9','#c7232c','#eb6740','#274476','#214780',
    '#e4dddd','#222932','#192a40','#101721','#434448','#214845','#313243','#eed47d',
    '#6aa7c2','#c85c58','#ccbcab','#76869f','#304979','#783021','#121622']
  const hair=['#281e18','#634738','#977660','#1e1819','#b8a079','#2e2529','#272629']
  const skin=['#bc8967','#e7b188','#764833','#58302a','#e3ac85','#daa389','#ac775a']
  function ellipse(x,y,a,b,col) {
    g.fillStyle=col
    g.beginPath()
    g.ellipse(x,y,a,b,0,0,Math.PI*2)
    g.fill()
  }
  function stroke(col,w,...p) {
    g.lineWidth=w
    g.strokeStyle=col
    g.beginPath()
    g.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2) g.lineTo(p[i],p[i+1])
    g.stroke()
  }
  g.lineJoin=g.lineCap='round'
  for(let i=0;i<64;i++) {
    g.save()
    g.translate(i%8*128+64,Math.floor(i/8)*256)
    const kit=pick(team), flesh=pick(skin), h=pick(hair), trousers=pick(['#26394a','#212834','#585456','#374553'])
    const standing=i>=48
    const cheering=rnd()<.16
    const y=standing ? 113 : 129
    const head=rnd()*13-6
    const slash=rnd()-.5
    const w=17+rnd()*6
    for(let side of [-1,1]) {
      const kick = rnd()*11
      stroke(trousers,17,10*side,y+32,17*side,y+52,side*(11+kick),236)
      stroke('#00000036',7,14*side,y+44,13*side,y+54,side*(7+kick),232)
      stroke('#ffffff3a',3,20*side,y+48,side*(16+kick),228)
      stroke('#222529',10,side*(11+kick),236,side*(16+kick),238)
      stroke('#dfdfdd',3,side*(11+kick),239,side*(16+kick),240)
    }
    stroke(flesh,14,head,y-42,0,y-24)
    stroke(kit,w*2,0,y-21,slash*8,y+30)
    ellipse(0,y-20,w+5,15,kit)
    const textile=g.createLinearGradient(-w,y-20,w+6,y-8)
    textile.addColorStop(0,'#0000007a')
    textile.addColorStop(.65,'#ffffff15')
    textile.addColorStop(1,'#00000060')
    stroke(textile,w*2,0,y-21,slash*8,y+30)
    stroke('#00000067',3,-10,y-32,0,y-27,10,y-32)
    for(let d=0;d<4;d++)stroke('#0000002d',2,-16,y+11+4*d,3-d*3,y+14+4*d,16,y+9+5*d)
    stroke('#00000030',6,-w+4,y-14,-w+6,y+19,-5,y+29)
    stroke('#ffffff25',4,-w,y-29,0,y-32,w-4,y-25)
    if(rnd()>.55) {
      stroke('#ffffff65',3,-14,y-8,13,y-8)
      stroke('#ffffff50',3,-7,y-2,6,y-2)
    }
    for(let side of [-1,1]) {
      let wave=cheering||(standing&&rnd()<.16)
      const tx=side*(25+15*rnd()), ty=wave ? y-53 : y+6
      const px=wave ? side*(18+25*rnd()) : side*7
      const py=wave ? y-89-rnd()*10 : y+19-rnd()*5
      stroke(flesh,10,side*(w+2),y-18,tx,ty,px,py)
      stroke('#261e2238',4,side*(w+2)-3,y-18,tx-3,ty,px-3,py)
      stroke(kit,14,side*w,y-21,(side*w+tx)/2,(y-21+ty)/2)
      ellipse(px,py,5.6,6.5,flesh)
    }
    if(rnd()<.19) {
      stroke('#12171f',8,-12,y+15,0,y+11,11,y+14)
      ellipse(0,y+12,7,7,'#242831')
    }
    ellipse(head,y-55,13.5,18.3,h)
    ellipse(head+2,y-51,11,14.8,flesh)
    const light=g.createRadialGradient(head+6,y-50,1,head+5,y-52,18)
    light.addColorStop(0,'#ffe3c948')
    light.addColorStop(.75,'#542e2440')
    light.addColorStop(1,'#331606ba')
    ellipse(head+2,y-51,11,14.8,light)
    ellipse(head-2,y-54,3.7,1.5,'#351a1695')
    ellipse(head+7,y-54,3.2,1.5,'#351a1695')
    ellipse(head+3,y-50,1.3,3.2,'#ffeed28c')
    ellipse(head+3,y-45,3.8,1.2,'#6a231fab')
    ellipse(head-8,y-50,2,4,flesh)
    if(rnd()>.47) {
      stroke('#151a21',4,head-8,y-55,head+11,y-54)
      ellipse(head-4,y-53,5,3,'#252a30')
      ellipse(head+7,y-53,4,3,'#252a30')
    }
    if(rnd()>.34) {
      let hat=pick(team)
      ellipse(head,y-65,14,10,hat)
      stroke(hat,5,head-11,y-60,head+17,y-60)
      stroke('#0000004d',4,head-11,y-58,head+15,y-57)
      stroke('#ffffff7a',2,head-8,y-70,head-1,y-73,head+6,y-71)
      ellipse(head,y-57,12,3,'#180c0c5e')
    }
    g.globalCompositeOperation='source-atop'
    const shade=g.createLinearGradient(0,34,0,244)
    shade.addColorStop(0,'#ffdfbd0c')
    shade.addColorStop(.33,'#181c2a18')
    shade.addColorStop(.75,'#171d2880')
    shade.addColorStop(1,'#161e2dd1')
    g.fillStyle=shade
    g.fillRect(-63,0,126,256)
    g.restore()
  }
}

function glassAtlas(g,w,h) {
  const rnd=rng(43)
  const shade=g.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#45555f')
  shade.addColorStop(.22,'#71858f')
  shade.addColorStop(.4,'#bbd1dc')
  shade.addColorStop(.62,'#728994')
  shade.addColorStop(1,'#334049')
  g.fillStyle=shade
  g.fillRect(0,0,w,h)
  for(let i=0;i<8;i++) {
    g.fillStyle='#ffffff0b'
    g.fillRect(i*w/8,0,w/64,h)
    g.fillStyle='#1519181f'
    g.fillRect(i*w/8+12,0,w/256,h)
  }
  g.fillStyle='#d4e2e2'
  for(let i=0;i<3;i++)g.fillRect(.22*w,.23*h+i*16,w*.56,3)
  g.fillStyle='#141b2452'
  for(let i=0;i<56;i++)g.fillRect(rnd()*w, .65*h+rnd()*.21*h, .083*w, h*.32)
}

function material(type) {
  if(materials.has(type))return materials.get(type)
  const settings={
    steel:{roughness:.42,metalness:.45},
    wall:{roughness:.88},
    glass:{roughness:.139,metalness:.78,envMapIntensity:1.2,map:canvasMap.bind(null,256,512,glassAtlas)},
    cloth:{roughness:.87,side:T.DoubleSide},
    ads:{roughness:.51,map:canvasMap.bind(null,2048,1024,graphicAtlas),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},
    people:{map:canvasMap.bind(null,1024,2048,crowdAtlas),alphaTest:.44,side:T.DoubleSide},
    light:{}
  }[type]
  if(settings.map)settings.map=settings.map()
  const Mat=type==='light' || type==='people' ? T.MeshBasicMaterial : T.MeshStandardMaterial
  const m=new Mat({vertexColors:true,...settings})
  m.name='Paddock / '+type
  materials.set(type,m)
  return m
}
const white=0xe2e4e0, alum=0xaeb7bc, dark=0x282e37, iron=0x626d75, red=0xb21d32

class Kit {
  constructor(seed) {
    this.random = rng(seed)
    this.batches = {}
    this.temp=c(white)
  }
  face(mat,col,a,b,d,e,uv=[0,0,1,1]) {
    const batch=this.batches[mat] ??= {p:[],uv:[],i:[],c:[]}
    const k=batch.p.length/3
    const [u,v,s,t]=uv
    batch.uv.push(u,v,s,v,s,t,u,t)
    batch.i.push(k,k+1,k+2,k,k+2,k+3)
    this.temp.set(col)
    for(const p of [a,b,d,e]) {
      batch.p.push(p[0],p[1],p[2])
      this.temp.toArray(batch.c,batch.c.length)
    }
  }
  box(mat,col,x,y,z,dx,dy,dz) {
    const a=x-dx/2, b=x+dx/2, lo=y-dy/2, hi=y+dy/2, l=z-dz/2,r=z+dz/2
    this.face(mat,col,[b,lo,r],[b,lo,l],[b,hi,l],[b,hi,r])
    this.face(mat,col,[a,lo,l],[a,lo,r],[a,hi,r],[a,hi,l])
    this.face(mat,col,[a,lo,r],[b,lo,r],[b,hi,r],[a,hi,r])
    this.face(mat,col,[b,lo,l],[a,lo,l],[a,hi,l],[b,hi,l])
    this.face(mat,col,[a,hi,r],[b,hi,r],[b,hi,l],[a,hi,l])
    this.face(mat,col,[b,lo,r],[a,lo,r],[a,lo,l],[b,lo,l])
  }
  rod(col,a,b,r=.045,sides=4) {
    const start=V(...a),end=V(...b),dir=end.clone().sub(start).normalize()
    const u=dir.clone().cross(Math.abs(dir.y)>.8 ? X : Y).normalize()
    const v=dir.clone().cross(u)
    let p,q
    for(let n=0;n<=sides;n++) {
      const theta=(n+.5)*2*Math.PI/sides
      const offset=u.clone().multiplyScalar(r*Math.cos(theta)).addScaledVector(v,r*Math.sin(theta))
      const h=start.clone().add(offset).toArray(), k=end.clone().add(offset).toArray()
      if(n)this.face('steel',col,p,h,k,q)
      p=h
      q=k
    }
  }
  sign(x,y,z,w,h,n) {
    const s=(n%2)/2,t=1-Math.floor(n/2)/8
    this.face('ads',white,[x,y-h/2,z+w/2],[x,y-h/2,z-w/2],[x,y+h/2,z-w/2],[x,y+h/2,z+w/2],
      [s+.001,t-.124,s+.499,t-.001])
  }
  rail(x,y,span=68,h=1.04,posts=35) {
    for(const a of [.28,.58,h])this.rod(alum,[x,y+a,-span/2],[x,y+a,span/2],a===h?.037:.018)
    for(let k=0;k<=posts;k++) {
      const z=(k/posts-.5)*span
      this.rod(iron,[x,y,z],[x,y+h,z],.034)
    }
  }
  fan(x,y,z,standing=false,tint=1) {
    const rnd=this.random
    const id=Math.floor(rnd()*(standing?16:48))+(standing?48:0)
    const u=(id%8)/8, v=1-Math.floor(id/8)/8
    const h=(standing?2.15:1.76)*(.94+rnd()*.135), w=h*(.223+.05*rnd())
    const lean=(rnd()-.5)*.2
    const height=y+h
    const col=c(0xfff1e8).multiplyScalar(tint*(.79+rnd()*.39))
    for(let side of [1,-1]) {
      const a=[x-.145+lean*side,y,z+side*w], b=[x+.05,y,z]
      const d=[b[0],height,b[2]],e=[a[0],height,a[2]]
      this.face('people',col,a,b,d,e,[u+(side===1?.001:.124),v-.124,u+.0625,v-.001])
    }
  }
  flag(x,y,z,k=0) {
    const rnd=this.random
    this.rod(alum,[x,y,z],[x,y+3.1,z],.04,5)
    const cols=[[0x141c28,red,white],[white,red,0x283142],[red,white,red],[0x67798a,white,0x1c222e]][k%4]
    const phase=6.28*rnd()
    const p=(a,b)=>[x-a*.3+.14*Math.sin(a*10+phase)*a,y+2.98-.95*b-.33*a*a+.098*a*Math.sin(phase+6*a+1.65*b),z+a*1.78]
    for(let i=0;i<9;i++)for(let j=0;j<3;j++) {
      this.face('cloth',cols[j],p(i/9,j/3),p((i+1)/9,j/3),p((i+1)/9,(j+1)/3),p(i/9,(j+1)/3))
    }
  }
  finish(label) {
    const group=new T.Group()
    group.name=label
    for(const [type, {p,c,uv,i}] of Object.entries(this.batches)) {
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setIndex(i)
      if(type!=='light' && type!=='people')geo.computeVertexNormals()
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,material(type))
      mesh.name=label+' | '+type
      mesh.castShadow=type!=='light' && type!=='people'
      mesh.receiveShadow=mesh.castShadow
      group.add(mesh)
    }
    return group
  }
}

export function grandstand(seed=1) {
  const k=new Kit(seed),rnd=k.random
  const rows=16, bays=7, bay=9.8, span=bays*bay
  const rise=.46, tread=.84, start=2.13
  const roof=x=>13.65+.114*x
  k.box('wall',0x848583,-.95,1.07,0,1.87,2.14,span)
  k.box('wall',0x323a41,-.85,1.49,0,1.69,.98,span+.12)
  k.box('steel',white,-.91,2.04,0,1.82,.12,span+.19)
  k.rail(-.1,2.1,span)
  for(let j=0;j<bays;j++)k.sign(.02,1.49,-span/2+bay*(j+.5),bay-.05,.96,[10,11,12,13][(seed+j)%4])
  // Stepped terrace with independent colored risers and slim aisle lights.
  for(let r=0;r<rows;r++) {
    const x=-1.56-tread*r, y=start+rise*r
    const shade=1-.67*r/(rows-1)
    k.box('wall',c(r===0?0x848381:0x646d73).multiplyScalar(shade),x,y-.23,0,tread,.46,span)
    for(let b=0;b<bays;b++) {
      const z=bay*(b+.5)-span/2
      const mainColor=b%3===0?0x563441:0x273747
      k.box('wall',mainColor,x-.21,y+.35,z,.19,.54,8.44)
      k.box('wall',0x465264,x+.02,y+.24,z,.48,.11,8.44)
      if(b>0) {
        const stair=z-bay/2
        k.box('wall',c(0x757e87).multiplyScalar(shade),x+tread*.75,y-.345,stair,tread*.5,.23,1.17)
        k.box('wall',c(0xc1b491).multiplyScalar(shade),x+tread*.98,y-.227,stair,.045,.009,1.17)
        if(r%2===0)k.rod(alum,[x,y,stair],[x,y+.88,stair],.032)
      }
      for(let i=0;i<14;i++) {
        if(rnd()<.056)continue
        const standing=rnd()<(r===15?.57:.084)
        k.fan(x+(rnd()-.5)*.2,y-.08,z+(i-6.5)*.59+(rnd()-.5)*.07,standing,.91*shade)
      }
    }
  }
  // Structure supporting the deck and cantilevered steel roof.
  k.box('wall',0x21262d,-14.84,10.23,0,.2,3.1,span)
  for(let row=0;row<7;row++)k.box('steel',0x363f4a,-14.58,9.64+.31*row,0,.18,.067,span)
  for(let i=0;i<=bays;i++) {
    const z=-span/2+bay*i
    if(i>0 && i<bays) k.rod(white,[-1.57,3.01,z],[-13.96,9.81,z],.044)
    for(const x of [-4.46,-9.07,-14.85]) {
      const h=x===-14.85?11.97:1.23-.545*x
      k.box('wall',0x818888,x,h/2,z,.43,h,.39)
    }
    k.rod(iron,[-1.14,1.55,z],[-14.87,9,z],.36)
    k.rod(iron,[-14.82,.38,z],[-9.17,6.24,z],.2)
    k.rod(alum,[-14.81,7.81,z],[-9.03,11.53,z],.14)
    k.rod(white,[-14.84,11.82,z],[-14.84,15.12,z],.18)
    k.rod(alum,[-14.84,15.06,z],[-3.68,13.38,z],.061)
    k.rod(iron,[-14.84,15.06,z],[-16.23,11.42,z],.061)
    k.rod(white,[-16.03,roof(-16.03)-.12,z],[-.06,roof(-.06)-.12,z],.126)
    k.rod(alum,[-16.03,roof(-16.03)-1.24,z],[-.06,roof(-.06)-.42,z],.083)
    const node=n=>[-16+n*.99,roof(-16+n*.99)-(n%2===0?.12:1.24-.82*n/16),z]
    for(let j=0;j<16;j++)k.rod(alum,node(j),node(j+1),.065)
    if(i<bays)k.flag(-14.83,15,z,seed+i)
  }
  for(const z of [-span/2,span/2]) {
    for(const h of [.53,1.02])k.rod(white,[-1.17,start+h,z],[-14.55,9.47+h,z],.045)
    for(let a=0;a<rows;a++) {
      const sx=-1.22-a*tread,sy=start+a*rise
      k.rod(iron,[sx,sy,z],[sx,sy+1.03,z],.042)
    }
  }
  const a=-16.4, b=-.06, r=span/2+.5
  k.face('steel',0xd7dde1,[a,roof(a),r],[b,roof(b),r],[b,roof(b),-r],[a,roof(a),-r])
  k.face('steel',0x6e767b,[a,roof(a)-.1,-r],[b,roof(b)-.1,-r],[b,roof(b)-.1,r],[a,roof(a)-.1,r])
  for(let i=0;i<22;i++) {
    const x=-.3-.75*i
    k.box('steel',iron,x,roof(x)-.21,0,.075,.22,span+.87)
  }
  for(let i=0;i<65;i++) {
    const z=-r+2*r*i/64
    k.rod(i===0||i===64?white:alum,[a,roof(a),z],[b,roof(b),z],i===0||i===64?.19:.04)
  }
  k.box('steel',white,-.17,13.41,0,.31,.6,span+1.1)
  k.box('steel',red,-.175,13.1,0,.32,.085,span+1.1)
  for(let b=0;b<bays;b++) {
    const z=bay*(b+.5)-span/2
    k.box('steel',iron,-1.28,12.79,z,.29,.23,3.28)
    k.box('light',0xffefcb,-1.28,12.664,z,.19,.041,3.15)
    k.rod(iron,[-.84,12.59,z-4.43],[-.84,13.43,z-4.43],.064)
    k.box('steel',iron,-1.27,13.03,z,.11,.56,.11)
    for(let j=0;j<3;j++)k.box('wall',dark,-.81,12.57-.244*j,z-4.43,.51,.229,.66)
  }
  return k.finish('Tribune')
}

// A garage module uses recessed sliding shutter doors. Operational garages
// have tool carts, work lights, ceiling tracks and dark divisions at the rear.
function garage(k,b,z,seed) {
  const rnd=k.random
  const brand=[0xe5e7e7,0xb43627,0x233f65,0x3c6376,0x202b38][(seed+Math.floor(b/2))%5]
  k.box('wall',0x14181f,-7.52,2.06,z,.16,4.12,6.73)
  for(const side of [-1,1]) {
    k.box('wall',0x282e37,-4.11,2.08,z+side*3.18,6.86,4.16,.082)
    k.box('wall',c(brand).multiplyScalar(.32),-4.07,2.52,z+side*3.115,6.69,.55,.063)
    k.box('steel',0x181d2b,-4.11,1.26,z+side*3.06,6.7,2.42,.11)
  }
  k.box('wall',0x353b43,-4.16,.03,z,6.61,.06,6.56)
  k.box('wall',0x24282e,-4.21,4.12,z,6.74,.18,6.54)
  for(let j=0;j<4;j++)k.box('light',0xfff5e5,-1.92-1.36*j,3.95,z,.085,.076,4.51)
  k.box('steel',dark,-.92,4.11,z,.23,.3,6.25)
  k.box('wall',c(brand).multiplyScalar(.28),-7.24,2.53,z,.15,.8,6.2)
  const shut=rnd()
  const h=shut<.26 ? 3.97 : shut<.42 ? 2.36 : .46
  k.box('steel',0x707781,-1.12,4.06-h/2,z,.14,h,6.21)
  for(let j=0;j<Math.floor(h/.18);j++)k.box('steel',0x424953,-1.039,3.99-.18*j,z,.025,.021,6.19)
  k.box('steel',0x202a34,-1.08,4.09-h,z,.17,.09,6.22)
  if(h<3) {
    for(let j=0;j<3;j++) {
      const x=-3.57-rnd()*2.46, pz=z+1.85*(j-1)
      k.box('steel',0x202833,x,.64,pz,.71,1.05,1.58)
      k.box('steel',brand,x,1.18,pz,.81,.063,1.65)
      for(let i=0;i<5;i++)k.box('steel',iron,x+.4,.28+i*.183,pz,.055,.034,1.42)
      for(const s of [-1,1])k.box('wall',0x1f2225,x+.19,.098,pz+.67*s,.15,.192,.13)
      k.box('steel',dark,x-.15,1.44,pz,.09,.56,.11)
      k.box('wall',0x080d16,x-.18,1.89,pz,.2,.68,1.17)
      for(let n=0;n<6;n++)k.box('light',n===0?0xd99864:0x63768a,x-.072,2.11-.08*n,pz+.06*rnd(),.021,.027,.45+rnd()*.4)
    }
    for(let i=0;i<5;i++)k.fan(-1.79-rnd()*1.18,.038,z+(i-2)*1.14,true,.36)
  }
  for(const s of [-1,1]) {
    k.box('steel',dark,-.81,2.17,z+s*3.14,.18,4.34,.104)
    k.box('steel',iron,-.746,2.28,z+s*3.059,.11,4.09,.044)
    k.box('wall',0xd9ad51,-.632,.52,z+s*3.27,.13,1.01,.14)
    for(let j=0;j<2;j++)k.box('wall',dark,-.625,.33+j*.4,z+s*3.27,.15,.17,.149)
  }
  k.sign(-.285,4.77,z,6.59,.75,(b+(seed-1)*4+100)%10)
  k.box('steel',brand,-.41,4.264,z,.3,.17,6.61)
}

function suite(k,base,x,upper) {
  const rnd=k.random
  const ceiling=base+3.64
  k.box('wall',0x353843,(x-14)/2,base+1.81,0,x+14,3.62,67.95)
  // Blue-grey insulated glass. Vary tint and fins from pane to pane.
  for(let i=0;i<40;i++) {
    const z=(i-19.5)*1.7
    const tint=c(upper?0x839eac:0x7795a5).multiplyScalar(.71+.6*rnd())
    k.box('glass',tint,x+.018,base+1.71,z,.065,3.35,1.66)
    k.box('steel',i%4===0?alum:dark,x+.089,base+1.82,z-.85,.119,3.64,i%4===0?.094:.044)
    if(upper && i%4<2) {
      k.box('steel',alum,x+.23,base+1.91,z-.78,.49,3.48,.102)
    }
  }
  for(let s of [-1,1]) {
    for(let n=0;n<5;n++) {
      const w=(14+x)/5
      k.box('glass',0x687f91,-14+w*(n+.5),base+1.71,s*34,.95*w,3.35,.068)
    }
  }
  k.box('steel',iron,x+.163,base+2.71,0,.12,.055,68.25)
  k.box('steel',dark,x+.192,base+.163,0,.17,.32,68.02)
  for(let i=0;i<=10;i++) {
    const z=(i-5)*6.8
    k.box('steel',white,x+1.87,base+1.84,z,.211,3.68,.23)
    k.rod(alum,[x+1.86,base+2.75,z],[x+2.75,ceiling,z],.068)
    if(i!==10) {
      k.box('light',0xffedc2,x+1.62,ceiling-.16,z+3.39,.126,.045,3.15)
      for(let j=0;j<8;j++) {
        if(rnd()<(upper?.46:.24))continue
        k.fan(x+.56+rnd()*1.21,base,z+.81+.75*j,true,.76)
      }
    }
  }
  const front=x+2.37
  k.rail(front-.12,base,68,1.12,40)
  k.box('steel',white,(front-14.4)/2,base-.19,0,front+14.4,.42,68.75)
  k.box('wall',0x46515a,(front-14.46)/2,base-.405,0,front+14,.037,68.1)
  k.box('steel',dark,front+.021,base-.05,0,.064,.072,68.61)
  for(const z of [-34,34]) {
    k.box('steel',alum,x+1.18,base+1.08,z,2.35,.083,.083)
    k.box('steel',iron,x+1.18,base+.49,z,2.35,.046,.046)
  }
}

export function pitBuilding(seed=1) {
  const k=new Kit(seed),rnd=k.random
  k.box('wall',0x646d73,-11.08,2.67,0,6.98,5.34,68)
  for(let i=0;i<=10;i++) {
    const z=(i-5)*6.8
    k.box('wall',0xaaaaa6,-4.22,2.23,z,6.98,4.46,.39)
    k.box('steel',white,-.718,2.23,z,.194,4.46,.292)
    k.box('steel',dark,-.603,3.51,z,.17,.63,.251)
    for(let j=0;j<3;j++)k.box(j===0?'light':'wall',j===0?0xe02e28:0x282d32,-.508,3.72-j*.2,z,.052,.122,.13)
    if(i!==10) garage(k,i,z+3.4,seed)
  }
  k.box('steel',0x32383d,-7.32,4.69,0,14.04,1.09,68.28)
  k.box('steel',red,-.2,5.18,0,.19,.077,68.68)
  suite(k,5.65,-2.52,false)
  suite(k,9.64,-4.01,true)
  k.box('steel',0xd4d8d7,-7.85,13.39,0,13.08,.52,68.86)
  k.box('steel',dark,-1.289,13.49,0,.084,.14,68.92)
  k.box('steel',red,-1.283,13.29,0,.112,.077,68.93)
  // Vertical cores break up the facade and carry the communications equipment.
  for(const s of [-1,1]) {
    const z=s*32.9
    k.box('steel',0x98a4ac,-10.91,14.53,z,6.62,1.8,2.77)
    for(let j=0;j<9;j++)k.box('steel',iron,-7.606,13.83+j*.177,z,.16,.096,2.59)
    k.rod(iron,[-10.9,15.34,z],[-10.9,18.37,z],.06)
    k.rod(alum,[-10.9,17.43,z-.9],[-10.9,17.43,z+.9],.035)
    k.box('light',0xf33928,-10.9,18.36,z,.12,.11,.12)
    k.box('steel',alum,-13.33,6.88,s*34.17,1.56,13.76,.41)
  }
  k.rail(-1.63,13.65,68,1.11,38)
  for(let i=0;i<10;i++) {
    const z=6.8*(i-4.5)
    if(i%3!==0)k.sign(-1.55,14.12,z,6.46,.805,i%2===0?12:10)
    if(i%2===1)k.flag(-2.62,13.63,z-3.18,seed+i)
    for(let j=0;j<9;j++)if(rnd()>.33)k.fan(-2.29-rnd()*1.91,13.65,z+(j-4)*.71,true,1.05)
    // Mechanical housings on the rear roof.
    if(i>0 && i<9) {
      k.box('steel',0x989fa1,-11.69,14.06,z,2.5,.81,3.75)
      k.box('steel',dark,-11.69,14.475,z,1.93,.04,3.42)
      for(let j=0;j<9;j++)k.box('steel',iron,-11.69,14.515,z+(j-4)*.373,2.11,.037,.09)
    }
  }
  // Tensile hospitality canopies with a scalloped edge and four high points.
  for(let i=-2;i<=2;i++) {
    const z=i*12.86
    const p=(a,b)=>[-9.39+6.59*a,15.66+.69*((2*a-1)**2+(2*b-1)**2)+.11*a,z+11.82*(b-.5)]
    for(let j=0;j<6;j++)for(let n=0;n<9;n++)k.face('cloth',0xe6e5dd,p(j/6,n/9),p((j+1)/6,n/9),p((j+1)/6,(n+1)/9),p(j/6,(n+1)/9))
    for(let a=0;a<=1;a++)for(let b=0;b<=1;b++) {
      const [x,y,t]=p(a,b)
      k.rod(alum,[x,13.63,t],[x,y+.14,t],.063,6)
      k.rod(iron,[x,15.42,t],p(.5,.5),.037)
    }
  }
  const building=k.finish('Pit building')
  for(const m of building.children)m.geometry.translate(-.27,0,0)
  return building
}
