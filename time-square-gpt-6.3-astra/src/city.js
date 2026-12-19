import {skyline,rig} from './landmark.js'
import {crossing} from './crossing.js'
import * as THREE from 'three'

// Local screen coordinates: right is increasing U, the front points to +Z.
// We batch the architecture by surface instead of submitting each trim,
// window, and sign as a separate mesh.
const PI = Math.PI
const white = 0xffffff
const colors = new Map()
function rgb(c) {
  if (!colors.has(c)) colors.set(c, new THREE.Color(c))
  return colors.get(c)
}
function sheet(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}
function texture(ctx, repeat = false) {
  const t = new THREE.CanvasTexture(ctx.canvas)
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}
class Batch {
  constructor() {
    this.xyz = []
    this.colors = []
    this.uvs = []
    this.tris = []
  }
  quad(a, b, c, d, bottom = white, top = bottom, u = 0, v = 0, U = 1, V = 1) {
    const i = this.xyz.length / 3
    this.xyz.push(...a, ...b, ...c, ...d)
    const lo = rgb(bottom), hi = rgb(top)
    this.colors.push(lo.r,lo.g,lo.b, lo.r,lo.g,lo.b, hi.r,hi.g,hi.b, hi.r,hi.g,hi.b)
    this.uvs.push(u, v, U, v, U, V, u, V)
    this.tris.push(i, i+1, i+2, i+2, i+3, i)
  }
  face(x, y, z, w, h, theta, ...args) {
    const dx = w * Math.cos(theta) / 2, dz = -w * Math.sin(theta) / 2
    this.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],...args)
  }
  box(x, y, z, w, h, d, bottom, top = bottom) {
    const l=x-w/2, r=x+w/2, a=z+d/2, b=z-d/2, Y=y+h
    this.face(x, y, a, w, h, 0, bottom, top)
    this.face(x, y, b, w, h, PI, bottom, top)
    this.face(l, y, z, d, h, -PI/2, bottom, top)
    this.face(r, y, z, d, h, PI/2, bottom, top)
    this.quad([l,Y,a],[r,Y,a],[r,Y,b],[l,Y,b],top)
    this.quad([l,y,b],[r,y,b],[r,y,a],[l,y,a],bottom)
  }
  mesh(scene, params = {}) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs, 2))
    g.setIndex(this.tris)
    const m = new THREE.Mesh(g,new THREE.MeshBasicMaterial({ vertexColors:true, ...params }))
    m.matrixAutoUpdate = false
    scene.add(m)
    this.xyz = this.colors = this.uvs = this.tris = null
    return m
  }
}

function halo() {
  const g = sheet(128,128)
  const v = g.createRadialGradient(64,64,0,64,64,64)
  for (const [t,c] of [[0,'#ffffffff'],[.26,'#ffffffa0'],[.65,'#ffffff26'],[1,'#ffffff00']]) v.addColorStop(t,c)
  g.fillStyle = v
  g.fillRect(0,0,128,128)
  return texture(g)
}

export function city(scene,images) {
  let seed = 80185
  function random() {
    seed = (Math.imul(seed, 1664525)+1013904223) >>> 0
    return seed / 4294967296
  }
  const solid = new Batch(), glass = [new Batch(),new Batch(),new Batch()]
  const neon = new Batch(), signs = new Batch(), crawl = new Batch(), glow = new Batch()
  const wall = 0x15162a, trim = 0x394263, concrete = 0x535974
  const cyan = 0x40e7ff, pink = 0xff236e, gold = 0xffc345
  // Setbacks of the two curved displays on the far side of W 45th.
  const eastFront=-28.8, westFront=-31

  function building(x,y,z,w,h,d,kind,details) {
    const tile = glass[kind], tx = random(), ty = random()
    const W = w/39.6, D = d/39.6, H = h/45.5
    const base = y>6 ? 0x8f97ba : 0x977a81
    const top = [0xd4e0ff,0xf9d3ca,0xa1c8ff][kind]
    tile.face(x,y,z+d/2,w,h,0,base,top,tx,ty,tx+W,ty+H)
    tile.face(x,y,z-d/2,w,h,PI,base,top,tx,ty,tx+W,ty+H)
    tile.face(x-w/2,y,z,d,h,-PI/2,base,0x999ac0,tx,ty,tx+D,ty+H)
    tile.face(x+w/2,y,z,d,h,PI/2,base,0x999ac0,tx,ty,tx+D,ty+H)
    solid.box(x, y+h-.25, z, w+.22, .36, d+.22, wall, trim)
    if (details) {
      for (const i of [-1,1]) for (const j of [-1,1]) {
        solid.box(x+i*w/2,y,z+j*d/2,.34,h,.34,wall,trim)
      }
      for (let dy=9;dy<h-2;dy+=15.5) solid.box(x,y+dy,z,w+.4,.42,d+.4,wall,trim)
      const sx = x - Math.sign(x)*w/2
      for (let dz=-d/2+4.4; dz<d/2; dz+=4.4) {
        solid.box(sx,y,z+dz,.42,h,.3,wall,trim)
      }
      if (kind===2) {
        for (let dx=-w/2+2;dx<w/2;dx+=4) {
          solid.box(x+dx,y,z+d/2,.25,h,.36,wall,trim)
          neon.face(x+dx, y+h*.6, z+d/2+.2, .09,h*.4,0,0x265ed5,0x7cb5ff)
        }
      }
    }
  }
  function skyscraper(x,z,w,h,d,detail=false) {
    const kind = Math.floor(random()*3)
    building(x, -2, z, w, h+2, d, kind, detail)
    const steps = detail ? Math.floor(random()*3)+1 : Math.floor(random()*3)
    for (let s=0;s<steps;s++) {
      w*=.74
      d*=.82
      const dy = 5.5 + random()*9
      building(x,h,z,w,dy,d,kind,false)
      h+=dy
    }
    solid.box(x,h,z,w*.54,1.5,d*.46,wall,trim)
    if (random()>.36) {
      const pole = 4+random()*10
      solid.box(x,h+1,z,.22,pole,.22,wall)
      neon.box(x,h+1+pole,z,.32,.4,.32,0xff143c)
    } else neon.box(x,h,z,w+.16,.22,d+.16,kind===2 ? cyan : pink)
  }

  // Towers flank the junctions of Seventh Avenue and Broadway.
  for (const side of [-1,1]) {
    for (let j=0;j<13;j++) {
      // Leave the view through W 45th open between blocks.
      skyscraper(side*(51+random()*16),j===3?-47:42-j*20,17+random()*12,32+random()*79,16+random()*13)
      if (j%2===0) skyscraper(side*(77+random()*14),42-j*20,26+random()*20,86+random()*42,26)
    }
    skyscraper(side*30,15,21,38,27,true)
    skyscraper(side*29,-6.5,20,26,17,true)
    const front = side < 0 ? eastFront : westFront
    skyscraper(side*28,front-8,21,31,16,true)
    skyscraper(side*24,front-14,18,26,8,true)
    skyscraper(side*26,-66,21,31+random()*15,20,true)
    const end = side<0 ? -93 : -86
    skyscraper(side*25,(end-76)/2,19,23,Math.abs(end+76),true)
    if (side===-1) {
      skyscraper(-28,-115,22,54,16,true)
      skyscraper(-25,-134,20,34,22,true)
    }
    building(side*33,-2,-168,17,44,20,1,true)
    for (let j=1;j<4;j++) skyscraper(side*(33+15*j),-168-j*15,17,43+random()*45,20,true)
    // Leave breathing room behind the ball, then step out to lit spires.
    const sx = side<0 ? -22 : 34, sz = side<0 ? -214 : -205
    let sy = side<0 ? 31 : 43
    building(sx,-2,sz,14,sy+2,14,1,true)
    for (let s=0;s<4;s++) {
      const w=11-s*2.3
      building(sx,sy,sz,w,3.5,w,2,false)
      sy+=3.5
      neon.box(sx,sy,sz,w+.5,.37,w+.5,s%2===0?cyan:pink)
    }
    solid.box(sx,sy,sz,1.7,3,1.7,trim,concrete)
    neon.box(sx,sy+2,sz,.43,9,.43,0xfff2cb)
    neon.box(sx,sy+11,sz,.7,1,.7,pink)
  }
  // Off-axis setbacks leave the ball silhouetted against a sliver of sky.
  for(let i=0;i<10;i++){
    const side=(i%2===0?1:-1)
    skyscraper(side*((side>0?25:32)+random()*17),-150+random()*44,12,47+random()*48,13,true)
  }
  skyline(scene,images[10])
  skyscraper(-11,-228,23,71,22,true)
  skyscraper(13,-231,22,54,19,true)
  skyscraper(-33,-246,25,129,28,true)
  skyscraper(35,-236,31,102,23,true)
  // Looking north, keep Seventh open to the east of the triangular
  // building behind the stairs. The next few blocks converge in haze.
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const z=82+i*26;
      const x=side<0?-25.8:12.4+i*1.46;
      skyscraper(x,z,22,46+random()*48,23,i<3);
    }
  }
  skyscraper(-6,248,27,73,22,true)

  // The tapering One Times Square tower.
  const hero = glass[1]
  hero.face(0,-2,-158,14,59.2,0,0xd7b7b3,white,0,0,.64,.88)
  for (const side of [-1,1]) {
    const front = [side*7,-2,-158], back=[side*11,-2,-186]
    const [a,b] = side===1 ? [front,back] : [back,front]
    hero.quad(a,b,[b[0],57.2,b[2]],[a[0],57.2,a[2]],0x897783,0xbbaec9,0,0,1.25,.88)
    solid.box(side*7,0,-157.8,.64,57.2,.8,wall,trim)
    neon.box(side*7,3,-157.34,.08,54,.16,0xd9eaff)
  }
  const light=halo()
  const updateBall=rig(scene,solid,neon,light)
  const posters = adTexture(random)
  // Photo atlases are sampled directly on flat and cylindrical surfaces.
  // Use the full-resolution bottle artwork on the curved corner display.
  const maps = [images[0],images[1],images[5],images[8],images[9],images[11]]
  const photos = maps.map(()=>new Batch())
  const ad = {
    bottle:[3,0,0,maps[3].width,maps[3].height],
    chicago:[2,6,126,434,506], ck:[2,1115,55,1513,795], airpods:[2,534,527,1078,690],
    denim:[0,923,846,1194,1017], hm:[1,387,808,708,1016], eagle:[1,1208,807,1532,1016], gifts:[2,482,829,1084,1019], aqua:[2,553,203,1066,448],
    perfume:[0,2,195,485,650], watch:[0,562,138,933,315],
    broadway:[0,507,369,981,633], soda:[0,1007,73,1530,767],
    shoe:[0,27,675,480,809], town:[0,628,669,991,794],
    samsung:[4,339,394,1176,663],
    ny:[1,1120,96,1192,640], rose:[1,1217,69,1524,751],
    time:[1,417,671,715,779], beauty:[1,16,670,365,779],
    theatre:[1,725,770,1199,1017], lobby:[0,15,847,890,1017],
    shop:[1,33,807,357,1016], boxoffice:[0,915,843,1535,1016]
  }
  function litQuad(bounds,p,q,r,s,a=0,b=1,bottom=white,top=bottom) {
    const [n,x,y,X,Y]=bounds
    const {width,height}=maps[n]
    photos[n].quad(p,q,r,s,bottom,top,(x+(X-x)*a)/width,1-Y/height,(x+(X-x)*b)/width,1-y/height)
  }
  function retail(side,z0,z1,x,h,bounds,base=-.08){
    const l=[x*side,base,side<0?z1:z0],r=[x*side,base,side<0?z0:z1]
    litQuad(bounds,l,r,[r[0],h,r[2]],[l[0],h,l[2]])
  }
  // The street is seen from every angle. Wrap shops around the cross
  // streets and articulate the facades with projecting glass and awnings.
  for (const side of [-1,1]) {
    const left=side<0
    const z0=left?-15.3:-17.9,z1=28.55,x=14.77
    const sill=left?5.35:5.94
    retail(side,z0,z1,x,27.9,[left?2:1,0,0,1535,1023*(27.9-sill)/27.98],sill)
    solid.box(side*(x+3.99),-.18,(z0+z1)/2,.84,28.3,z1-z0,wall)
    const awning=left?5.39:5.96
    solid.box(side*(x-.52),awning-.16,(z0+z1)/2,1.12,.2,z1-z0,0x161821,0x454656)
    neon.box(side*(x-1.1),awning-.13,(z0+z1)/2,.05,.031,z1-z0,left?0xffcc82:0xe0f7ff)
    for(let k=0;k<82;k++)neon.box(side*(x-.93),awning-.2,z0+(k+.5)*(z1-z0)/82,.075,.06,.084,0xffe5a1)
    for(const y of [awning+.16,27.93])solid.box(side*(x-.09),y,(z0+z1)/2,.31,.14,z1-z0,wall,trim)
    for(const z of [z0+.07,z1-.07])solid.box(side*(x-.06),0,z,.19,28,.2,wall,trim)
    const l=left?-37:14.73,r=left?-14.73:37
    litQuad(left?[0,0,0,998,838]:[1,144,0,1201,776],[r,sill,z0-.03],[l,sill,z0-.03],[l,27.93,z0-.03],[r,27.93,z0-.03])
    crossing({side,front:left?eastFront:westFront,z0,sill,solid,glass,neon,glow,litQuad})
  }
  // North of W 46th, Seventh Avenue runs past the east side of Duffy Square.
  // Leave a cross street and an open plaza before the next retail block.
  for (const side of [-1,1]){
    const x=side<0?15:18
    building(side*(x+9.5),-1,50,18,52,32,1,true)
    retail(side,34,65,x,5.34,side<0?ad.gifts:ad.eagle)
    retail(side,34,65,x,32,side<0?ad.chicago:ad.broadway,5.42)
    litQuad(side<0?ad.rose:ad.perfume,[side*(x+7)-7,0,33.94],[side*(x+7)+7,0,33.94],[side*(x+7)+7,25,33.94],[side*(x+7)-7,25,33.94])
    solid.box(side*(x+7),0,34.26,14.07,25,.48,trim)
    for(let n=0;n<11;n++)solid.box(side*(x-.05),0,34+n*3,.13,5.4,.15,trim,wall)
  }
  // The north end of Duffy Square. Stagger the faces and recess the
  // lobby below two independent screens. Leave the southbound lanes open.
  const northFace=(rect,x,z,w,y,h)=>litQuad(rect,
    [x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z])
  const northX=8.21
  solid.box(northX,0,67.86,18.1,33.2,3.5,wall,trim)
  northFace([4,413,830,1189,1022],northX,66,18.15,0,5.8)
  northFace([4,340,395,1176,662],northX,65.65,18.1,7.25,7.21)
  northFace([4,340,82,1176,373],northX,65.3,18.1,14.85,8.02)
  northFace(ad.shoe,northX,65.65,18.1,23.39,6.68)
  for(const y of [5.76,7.04,14.5,23.05,30.17]){
    solid.box(northX,y,65.67,18.24,.23,1.05,wall,trim)
    neon.box(northX,y+.08,65.099,18.12,.039,.058,y===23.05?gold:cyan)
  }
  for(const side of [-1,1]){
    solid.box(northX+9.15*side,0,65.78,.23,33.19,1.56,wall,trim)
    neon.box(northX+9.14*side,.22,64.91,.069,30,.068,gold)
  }
  for(let i=0;i<8;i++)solid.box(.28+i*2.25,0,65.89,.149,5.76,.23,trim,wall)
  crawl.quad([17.21,6.04,65.43],[-.81,6.04,65.43],[-.81,6.97,65.43],[17.21,6.97,65.43],
    white,white,0,0.03/4,.37,.97/4)
  northFace(ad.ny,-16.99,69.87,4.73,5,30.16)
  northFace(ad.perfume,-28.08,69.74,16.57,5,23.33)
  northFace(ad.lobby,-25.65,69.88,22.24,0,4.88)
  for(let j=0;j<5;j++){
    const z=77+26*j
    for(const side of [-1,1]){
      const x=side<0?-14.45:1.17+j*1.45
      retail(side,z-6,z+16,Math.abs(x)-.15,5.1,j%2?ad.shop:ad.lobby)
      solid.box(x,5.15,z+5,.71,.38,22,trim,wall)
      neon.box(x-side*.37,5.16,z+5,.064,.073,21.98,j%2?gold:cyan)
      for(let n=0;n<5;n++){
        const d=z-6+4.4*n
        solid.box(x,0,d,.69,5.16,.24,wall)
        neon.box(x-side*.431,1.31,d,.065,2.73,.08,0xffc98b)
      }
    }
  }
  for(let n=0;n<12;n++){
    const x=-3.54-(n%3)*3.51,z=86+6.4*n
    for(const dx of [-.77,.77]){
      neon.face(x+dx,.68,z,.29,.13,Math.PI,0xfff3d2)
      glow.face(x+dx,-.39,z-.1,2.66,2.17,Math.PI,0xffecd0)
    }
  }
  const ticker = tickerTexture(false), celebration = tickerTexture(true)
  // A turn can be flat or wrap around a corner. Surface segments share UVs
  // continuously, including the moving news strip below each marquee.
  function screen(side, x, z, y, w, h, id, angle, turn=0, accent=cyan, tickerH=0) {
    const n = turn ? 20 : 1, r = turn ? w / turn : 0
    const origin = -side * angle
    function point(u, dy, offset) {
      const angle = origin+turn*(u-.5)
      const dx = turn ? r*(Math.sin(angle)-Math.sin(origin)) : w*(u-.5)*Math.cos(origin)
      const dz = turn ? r*(Math.cos(angle)-Math.cos(origin)) : -w*(u-.5)*Math.sin(origin)
      return [x+dx+offset*Math.sin(angle),y+dy,z+dz+offset*Math.cos(angle)]
    }
    const photo=Array.isArray(id)
    const dx=photo?0:id%4,dy=photo?0:3-Math.floor(id/4)
    const channel=turn?(side<0?0:1):Math.abs(Math.round(z*.27+side*1.2))%4
    for (let s=0; s<n;s++) {
      const a=s/n, b=(s+1)/n
      function strip(batch, low, high, offset, color, u=0,v=0,U=1,V=1) {
        batch.quad(point(a,low,offset),point(b,low,offset),point(b,high,offset),point(a,high,offset),color,color,u,v,U,V)
      }
      strip(solid,-.35-tickerH,h+.32,-.10,wall)
      if(photo)litQuad(id,point(a,0,0),point(b,0,0),point(b,h,0),point(a,h,0),a,b)
      else strip(signs,0,h,0,white,(dx+a*.99+.005)/4,(dy+.005)/4,(dx+b*.99+.005)/4,(dy+.995)/4)
      strip(neon,h+.12,h+.24,.01,accent)
      strip(neon,-.22,-.12,.01,accent)
      if (tickerH) {
        const repeat = w/tickerH/51.2
        strip(crawl,-.26-tickerH,-.26,0,white,a*repeat+z*.031,(3-channel+.03)/4,b*repeat+z*.031,(4-channel-.03)/4)
        strip(neon,-.36-tickerH,-.29-tickerH,0,accent)
      }
      solid.quad(point(a,h+.3,0),point(b,h+.3,0),point(b,h+.3,-1),point(a,h+.3,-1),trim)
      solid.quad(point(a,-.35-tickerH,-2),point(b,-.35-tickerH,-2),point(b,-.35-tickerH,0),point(a,-.35-tickerH,0),wall)
    }
    for (const u of [0,1]) {
      const [px,py,pz] = point(u,-.35-tickerH,0)
      solid.box(px,py,pz,.28,h+.64+tickerH,.28,trim,wall)
      const [qx,qy,qz] = point(u,0,.18)
      neon.box(qx,qy,qz,.06,h,.06,accent)
    }
    const [gx,gy,gz] = point(.5,-h*.55,.6)
    glow.face(gx,gy,gz,w*1.6,h*2.1,origin,accent)
  }
  litQuad([5,0,0,images[11].width,images[11].height],
    [-7.32,13.28,-157],[7.32,13.28,-157],[7.32,57.2,-157],[-7.32,57.2,-157])
  // Separate lower LED, then the new north-facing cantilever above it.
  litQuad(ad.town,[-7.32,2.68,-157],[7.32,2.68,-157],[7.32,8.39,-157],[-7.32,8.39,-157])
  for(let i=-7;i<=7;i++){
    solid.box(i,8.42,-156.9,.066,4.28,.16,trim,concrete)
    neon.box(i,11.76,-156.8,.034,.34,.12,0xffda99)
  }
  solid.box(0,12.03,-155.22,14.97,.83,4.63,wall,trim)
  neon.box(0,12.71,-152.86,14.94,.064,.11,0xffdeb8)
  crawl.quad([-7,1.1,-157],[7,1.1,-157],[7,2.45,-157],[-7,2.45,-157],white,white,0,.01,.202,.24)
  for (const side of [-1,1]) {
    const left = side<0, front=left ? eastFront : westFront
    const cx=22.6, radius=9, angle=.87
    const cx0 = side*(cx-radius*Math.sin(angle)), cz=front-6+radius*Math.cos(angle)
    if(left){
      screen(side,cx0,cz,5.27,14.2,17.9,ad.bottle,angle,1.48,0xff4e32,1.02)
      screen(side,cx0,cz,23.9,14.2,6.78,ad.watch,angle,1.48,0xcce8ff)
    }else{
      screen(side,cx0,cz,5.35,15.3,3.56,ad.shoe,angle,1.55,0xf21453,.91)
      screen(side,cx0,cz,9.66,15.3,5.78,ad.samsung,angle,1.55,cyan)
      screen(side,cx0,cz,16.19,15.3,7.53,ad.aqua,angle,1.55,gold)
      screen(side,cx0,cz,24.47,15.3,5.07,ad.airpods,angle,1.55,0xe7eaff)
    }
    // Lights at the corners scatter in the drizzle.
    for(let i=0;i<11;i++) {
      const a=.18+i*.138
      const X=side*(cx-9.38*Math.sin(a)),Z=front-6+9.38*Math.cos(a)
      const y=3.88
      solid.box(X,y-.17,Z,.19,.29,.19,0x27272f)
      neon.box(X,y-.22,Z+.03,.23,.079,.23,left?0xffe1ae:0xfdfeff)
      glow.face(X,y-1,Z+.14,1.72,1.58,-a*side,left?0xffc87b:0xcce7ff)
    }
    const primary=left?ad.chicago:ad.perfume
    screen(side,side*14,front-12.8,4.32,10,19,left?3:ad.rose,1.56,0,left?gold:pink,.85)
    screen(side,side*19.35,-53.5,5.2,12,12.36,primary,.35,0,left?gold:cyan,.79)
    screen(side,side*19.35,-53.5,18.3,12,4.3,left?ad.town:ad.beauty,.35,0,0xe7eaff)
    screen(side,side*14.4,-65,4.5,18.8,12,left?ad.aqua:ad.broadway,PI/2,0,left?cyan:gold,.86)
    screen(side,side*14.4,-65,17.29,18.8,12,left?ad.broadway:7,PI/2,0,cyan)
    screen(side,side*14.5,-81,4.9,9.6,16,left?ad.rose:3,PI/2,0,pink,1)
    screen(side,side*31.8,-157,6,12,18,left?ad.soda:ad.rose,.03,0,pink,1)
    screen(side,side*31.8,-157,25.2,12,16,left?3:ad.perfume,.03,0,cyan)
    // Wrapped storefronts line the drum beneath each curved LED display.
    const storefront=left?ad.boxoffice:ad.theatre
    for(let i=0;i<24;i++) {
      const a=i/24,b=(i+1)/24
      const edge=(u,y)=>[side*cx+9.06*Math.sin(-side*angle+1.6*(u-.5)),y,front-6+9.06*Math.cos(-side*angle+1.6*(u-.5))]
      litQuad(storefront,edge(a,0),edge(b,0),edge(b,4.07),edge(a,4.07),a,b)
      const [X,Y,Z]=edge(a,0)
      if(i%4===0)solid.box(X,Y,Z,.14,left?2.9:2.33,.1,trim,wall)
    }
    retail(side,front-18.1,front-7.1,13.83,3.55,left?ad.gifts:ad.lobby)
    retail(side,-86,-56,14.07,3.68,left?ad.lobby:ad.denim)
    retail(side,-56,front-18.1,14.07,3.68,left?ad.boxoffice:ad.shop)
    if(left){
      retail(-1,-135,-98,14.33,4.7,ad.gifts)
      retail(-1,-158,-135,14.33,6.4,ad.hm)
      litQuad(ad.hm,[-24,0,-154],[-10,0,-154],[-10,7,-154],[-24,7,-154])
    }

    // Deep arcade under the displays. Long horizontal bands catch the
    // reflection of the lava at the foot of each storefront.
    for (const [z,len,x] of [[front-11.6,12.7,15.0],[-66,18.6,15.5],[-81,9.6,15.5]]) {
      solid.box(side*(x-.63),2.07,z,2.3,.36,len,0xd34c32,wall)
      neon.box(side*(x-1.81),2.15,z,.05,.08,len,left?gold:cyan)
      solid.box(side*(x-.16),-.3,z,.21,2.36,len,0x252032,0x101124)
      const bays = Math.round(len/2.3)
      for (let j=0;j<bays;j++) {
        const dz=z-len/2+len*(j+.5)/bays
        solid.box(side*(x-.66),0,dz,.46,2.07,.24,0x393846,0x202142)
        neon.box(side*(x-.91),.52,dz,.06,1.36,.07,left?0xff8c39:0x48adc9)
      }
    }
    const anchorY=left?2.15:3.05
    for (const dx of [14.7,17.4,20.4]) {
      const dz = front-6+Math.sqrt(radius*radius-(cx-dx)**2)
      solid.box(side*dx,-1,dz-.5,.5,anchorY+1,.52,0x42414a,wall)
      solid.box(side*dx,anchorY-.18,dz-.5,.64,.18,.78,trim,wall)
    }
  }
  screen(-1,-22.3,-106,5,14,19,7,.32,0,cyan,1.2)
  screen(-1,-15.3,-115,6,14,21,ad.ck,PI/2,0,pink,1)
  screen(-1,-14,-134,8,19,15,ad.broadway,PI/2,0,pink,1.2)

  const heat = {value:0},clock={value:0}
  const displays=maps.map(image=>{
    const map=new THREE.Texture(image)
    map.colorSpace=THREE.SRGBColorSpace
    map.needsUpdate=true;map.anisotropy=8
    return map
  })
  for(let i=0;i<photos.length;i++){
    const facade=photos[i].mesh(scene,{map:displays[i]})
    facade.material.onBeforeCompile=shader=>{
      shader.uniforms.uCan={value:displays[0]}
      shader.uniforms.uMusic={value:displays[4]}
      shader.uniforms.uHeat=heat
      shader.uniforms.uClock=clock
      shader.vertexShader='varying vec3 blockP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n blockP=position;')
      shader.fragmentShader='uniform sampler2D uCan,uMusic; uniform float uHeat,uClock; varying vec3 blockP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float y=max(blockP.y,0.);
        float side=sign(blockP.x);
        float cycle=.5+.5*cos(uClock*.9+side*1.6+blockP.z*.03);
        float diode=1.-.11*(1.-smoothstep(.18,.65,fwidth(y)*21.))*sin(y*128.);
        float intensity=mix(.48,1.02+.20*cycle,smoothstep(1.,5.2,y));
        // A rolling brownout runs down the avenue as the asphalt fails.
        float wave=uHeat*(1.+clamp(-blockP.z/212.,0.,.48)*.53)-.055*clamp(blockP.x/12.,-1.,1.);
        float outage=smoothstep(.16,.28,wave)*(1.-smoothstep(.41,.70,wave));
        float bank=floor(y*1.8);
        float relight=step(.92,fract(sin(bank*123.34+floor(wave*18.))*346.31));
        intensity*=1.-outage*(.94-.31*relight);
        float sheen=abs(fract((blockP.x*side+blockP.z*.82-y*.36)*.032+uClock*.244)-.5);
        float beam=pow(max(0.,1.-sheen*7.),3.);
        intensity+=.38*beam*smoothstep(5.9,9.,y)*(1.-outage);
        // Illuminated lettering and strips of colour catch on shop glazing.
        float edge=abs(fract(blockP.z*.81+blockP.x*.36+.18)-.5);
        vec3 reflection=mix(vec3(.12,.26,.47),vec3(.6,.085,.03),.5+.5*sin(blockP.z+.13*uClock));
        diffuseColor.rgb+=reflection*.22*(beam+smoothstep(.46,.49,edge))*(1.-smoothstep(3.,5.,y));
        // Motion graphics stay registered to the two cylindrical ad faces.
        // Moving specular bubbles above the ice and a travelling audio meter.
        if(side<0. && blockP.x>-22. && blockP.z< ${(eastFront+4).toFixed(2)} && blockP.z> ${(eastFront-7).toFixed(2)} && y>5.27 && y<23.17){
          // A diagonal LED wipe alternates the bottle and can on the same drum.
          float phase=mod(uClock,14.)-.4*vMapUv.x-.16*vMapUv.y;
          float can=smoothstep(6.,6.15,phase)-smoothstep(12.8,12.95,phase);
          vec2 canUv=(vec2(1007.,257.)+vec2(523.,694.)*vMapUv)/vec2(1536.,1024.);
          diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uCan,canUv).rgb,can);
          vec2 tile=vMapUv*vec2(8.,11.);
          for(int layer=0;layer<2;layer++){
            vec2 grid=tile*(2.1+float(layer)*1.74);
            grid.y-=uClock*(1.41+.75*float(layer));
            grid.x+=.16*sin(grid.y*1.49+uClock*2.48);
            float a=fract(sin(dot(floor(grid),vec2(41.71,117.2)))*13856.1);
            vec2 q=fract(grid)-vec2(.29+.42*a,.45+.22*sin(a*44.));
            float r=.03+.11*fract(a*5.5);
            float spec=1.-smoothstep(.013,.066,abs(length(q)-r));
            diffuseColor.rgb+=vec3(.47,.39,.36)*step(.69,a)*spec*max(.12,4.9*(q.y-q.x));
          }
        }
        if(side>0. && blockP.x<22. && blockP.z< ${(westFront+4).toFixed(2)} && blockP.z> ${(westFront-7).toFixed(2)} && y>9.66 && y<15.44){
          vec2 local=(vMapUv*vec2(1536.,1024.)-vec2(339.,361.))/vec2(837.,269.);
          vec2 musicUv=(vec2(339.,650.)+vec2(837.,292.)*local)/vec2(1536.,1024.);
          float phase=mod(uClock,16.)-.42*local.x;
          float music=smoothstep(4.8,4.96,phase)-smoothstep(12.,12.16,phase);
          diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uMusic,musicUv).rgb,music);
          float band=local.x*69.;
          float meter=sin(.41*floor(band)+uClock*7.)*.22+sin(.63*floor(band)-uClock*4.5)*.19+.53;
          float strip=smoothstep(.15,.27,fract(band))*(1.-smoothstep(.72,.83,fract(band)));
          float beats=(1.-smoothstep(meter*.63,meter*.63+.065,y-9.78))*step(9.78,y);
          diffuseColor.rgb+=vec3(.12,.8,.25)*beats*strip*music;
          float circle=length((vMapUv-vec2(.635,.485))*vec2(1.5,1.));
          float ring=fract(circle*3.43-uClock*.79);
          diffuseColor.rgb+=vec3(.05,.42,.61)*(1.-music)*pow(max(0.,1.-ring),7.)*smoothstep(.035,.18,circle);
        }
        diffuseColor.rgb*=intensity*diode;
        diffuseColor.rgb+=vec3(.97,.105,.006)*uHeat*exp(-y*.52);
      `)
    }
  }
  solid.mesh(scene)
  neon.mesh(scene,{fog:false})
  const windows=new THREE.Texture(images[2])
  windows.wrapS=windows.wrapT=THREE.RepeatWrapping
  windows.colorSpace=THREE.SRGBColorSpace
  windows.anisotropy=8;windows.needsUpdate=true
  glass.forEach((tile,i) => {
    const facade = tile.mesh(scene,{map:windows,color:[0xe6e9ff,0xfff2de,0xc5e4ff][i]})
    facade.material.onBeforeCompile = function(shader) {
      shader.uniforms.uHeat=heat
      shader.vertexShader = 'varying vec3 blockP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n blockP=position;')
      shader.fragmentShader = 'uniform float uHeat; varying vec3 blockP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float h = max(0.,blockP.y);
        float pool = sin(blockP.x*.17+blockP.z*.09);
        float level=floor(vMapUv.y*14.);
        float block=floor(vMapUv.x*5.);
        float occupancy=fract(sin(dot(vec2(level,block),vec2(8.16,44.11)))*4356.7);
        diffuseColor.rgb*=vec3(.96,.95,.98)*mix(.14,1.24,smoothstep(.2,.92,occupancy));
        diffuseColor.rgb += vec3(.94,.10,.009) * uHeat * exp(-h*.37)
           + mix(vec3(.008,.09,.33),vec3(.33,.009,.09),.5+.5*pool)*.15*exp(-abs(h-8.)*.124);
      `)
    }
  })
  const panels = signs.mesh(scene,{map:posters,fog:false})

  panels.material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.fragmentShader = 'uniform float clock;\n' + shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 face = fract(vMapUv*4.);
      float shift = fract(clock*.15+vMapUv.y*2.);
      float scan = .95+.05*sin(vMapUv.y*2910.+clock*2.);
      diffuseColor.rgb *= scan * (1. + .4*pow(max(1.-abs(face.x-.4*face.y-1.6*shift+.55),0.), 14.));
    `)
  }
  const ribbon = crawl.mesh(scene,{map:ticker,fog:false})
  ribbon.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 led=vMapUv*vec2(1160.,88.);
      float damp=1.-smoothstep(.22,.9,fwidth(led.y));
      diffuseColor.rgb*=1.28-.48*damp*smoothstep(.15,.32,length(fract(led)-.5));
    `)
  }
  glow.mesh(scene,{map:light,transparent:true,blending:THREE.AdditiveBlending,opacity:.19,depthWrite:false})
  const uv = panels.geometry.attributes.uv, original = uv.array.slice()
  let lit=false
  return (t,winTime,playerZ,conversion) => {
    heat.value=conversion
    clock.value=t
    const celebrate = winTime>=0
    if (lit!==celebrate) {
      lit=celebrate
      ribbon.material.map=lit?celebration:ticker
      if (!lit) uv.array.set(original)
      else for (let i=0;i<uv.array.length;i++) uv.array[i]=(i%2===0?.75:0)+original[i]%.25
      uv.needsUpdate = true
    }
    const rise = lit ? 1-Math.exp(-winTime*1.2) : 0
    updateBall(t,rise)
    ribbon.material.map.offset.x = (t*.048)%1
  }
}

function tickerTexture(win) {
  // Four independent loops share one atlas and one draw. Keep each loop
  // contiguous at the repeat boundary when the strip turns around a corner.
  const w=4096,h=80,g=sheet(w,h*4)
  const shows=[
    [['BROADWAY','#fff3bc'],['CHICAGO','#ff3636'],['AMBASSADOR THEATRE','#ffe5b6'],['219 W 49TH ST','#ff8056'],['TICKETS  •  TELECHARGE','#ffeec9']],
    [['NYC','#8aefff'],['MIDTOWN MANHATTAN','#fff'],['TIMES SQUARE','#a4ffff'],['BROADWAY','#b5cfee'],['7 AVENUE','#fff'],['NEXT  •  43 ST','#75e9ff']],
    [['Nasdaq','#65d9ff'],['MARKETSITE','#fff'],['4 TIMES SQUARE','#65d9ff'],['BROADWAY  •  W 43 ST','#fff'],['NEW YORK CITY','#fff']],
    [['NEW YORK','#fff8f3'],['★','#ff435a'],['LIVE  FROM  TIMES  SQUARE','#faf7ea'],['★','#ff435a'],['MANHATTAN','#ffcb94']]
  ]
  g.textBaseline='middle';g.font='700 54px Arial,sans-serif'
  for(let row=0;row<4;row++){
    const entries=win?[['★  I ♥ NEW YORK   ★   YOU MADE IT!','#ff7b9d']]:shows[row]
    g.fillStyle='#040812';g.fillRect(0,row*h,w,h)
    const length=entries.reduce((a,[b])=>a+g.measureText(b).width+85,0)
    const copies=Math.max(1,Math.round(w/length))
    g.save();g.translate(0,row*h+42);g.scale(w/(length*copies),1)
    let x=0
    for(let i=0;i<copies;i++)for(const [label,color] of entries){
      g.fillStyle=color;g.fillText(label,x,0);x+=g.measureText(label).width
      g.fillStyle='#607087';g.fillRect(x+39,-6,7,7);x+=85
    }
    g.restore()
  }
  return texture(g,true)
}

// LED poster atlas. Each illustration starts on a separate clipped tile.
// Drawing the product art here keeps the build portable and self-contained.
function adTexture(random) {
  const g = sheet(2048,2048)
  function panel(i) {
    g.save()
    g.translate(i%4*512, Math.floor(i/4)*512)
    g.beginPath()
    g.rect(0,0,512,512)
    g.clip()
  }
  function gradient(x,y,X,Y,...colors) {
    const gr = g.createLinearGradient(x,y,X,Y)
    colors.forEach((c,i)=>gr.addColorStop(i/(colors.length-1),c))
    return gr
  }
  function rect(x,y,w,h,c) {
    g.fillStyle = c
    g.fillRect(x,y,w,h)
  }
  function path(svg,c,pen=0) {
    const p = new Path2D(svg)
    if (pen) {
      g.strokeStyle = c
      g.lineWidth = pen
      g.stroke(p)
    } else {
      g.fillStyle = c
      g.fill(p)
    }
  }
  function oval(x,y,rx,ry,c,pen=0) {
    g.beginPath()
    g.ellipse(x,y,rx,ry,0,0,2*PI)
    if (pen) {
      g.strokeStyle=c
      g.lineWidth=pen
      g.stroke()
    } else {
      g.fillStyle=c
      g.fill()
    }
  }
  function word(s,x,y,w,h,c,font='900 100px Arial, sans-serif') {
    g.save()
    g.textAlign='center'
    g.font = font
    g.fillStyle=c
    g.translate(x,y)
    g.scale(w/g.measureText(s).width,h/72)
    g.fillText(s,0,0)
    g.restore()
  }
  function star(x,y,r,c,p=5) {
    g.save()
    g.translate(x,y)
    g.beginPath()
    for (let i=0;i<2*p;i++) {
      const a=PI*i/p, len=i%2===0?r:r*.44
      g.lineTo(Math.sin(a)*len,-Math.cos(a)*len)
    }
    g.fillStyle=c
    g.fill()
    g.restore()
  }
  function finish() {
    // Turn a small amount of local contrast into the diodes' line pitch.
    for (let y=0; y<512; y+=3) rect(0,y,512,.65,'#10002b36')
    g.restore()
  }

  // Broadway theatre sign.
  panel(3)
  rect(0,0,512,512,gradient(0,0,512,0,'#870c39','#f97714','#ffab02','#f97714','#870c39'))
  rect(40,7,432,498,'#ffc220')
  rect(50,10,412,492,'#620e2b')
  rect(70,17,372,478,'#310927')
  for (let i=0;i<19;i++) {
    for (const x of [28,484]) {
      oval(x,20+i*26.2,18,8,'#fff287')
      oval(x,20+i*26.2,11,6,'white')
    }
  }
  for (const [i,letter] of [...'BROADWAY'].entries()) {
    word(letter,256,73+i*58,223,46,'#e62b16')
    word(letter,256,71+i*58,210,45,'#fffddd')
  }
  finish()

  panel(7)
  rect(0,0,512,512,'#0b1c43')
  g.save()
  g.transform(1,-.17,0,1,0,44)
  for (let i=0;i<13;i++) rect(0,i*35.5,512,35.5,i%2===0?'#ee1943':'#ffe7de')
  rect(0,0,238,248,'#1139ab')
  for (let i=0;i<9;i++) {
    for (let j=0;j<(i%2===0?6:5);j++) star(19+j*40+(i%2)*20,17+i*27,11,'white')
  }
  g.restore()
  finish()

  // All screens share the same final frame when the runner reaches the roof.
  panel(15)
  rect(0,0,512,512,gradient(0,32,290,480,'#180745','#1d23b3','#de0057'))
  for (let i=0;i<36;i++) star(random()*512,random()*512,2+random()*10,'#97edff')
  word('I',122,226,115,174,'#f9ffea')
  const love = 'M334 243 C173 146 173 42 266 42 Q315 41 334 89 Q364 30 418 45 C501 72 448 183 334 243Z'
  path(love,'#fff3ef',9)
  path(love,'#ff0849')
  word('NYC',256,458,455,190,'#f5fffd')
  finish()
  return texture(g)
}
