import * as THREE from 'three'
import {REVEAL} from './game.js'

// Reused at several frequencies by the surface shader. The red channel stores
// distance from a broken plate edge. The other three are independent periodic
// turbulence fields. Mips keep the smaller fissures stable up at the roof.
function rockTexture(random) {
  const size = 256
  const bytes = new Uint8Array(size * size * 4)
  const ease = n => n * n * (3 - 2 * n)
  const table = Float32Array.from({ length: size * size }, random)
  const field = new Float32Array(size * size)
  for (let c = 1; c <= 3; c++) {
    field.fill(0)
    for (let grid = 4, weight = .46; grid <= 128; grid *= 2, weight *= .61) {
      const start = (random() * 40000) | 0
      const mask = grid - 1
      for (let y = 0; y < size; y++) {
        const gy = y * grid / size, iy = gy | 0, fy = ease(gy - iy)
        const row = start + iy * grid, below = start + ((iy + 1) & mask) * grid
        for (let x = 0; x < size; x++) {
          const gx = x * grid / size, ix = gx | 0, fx = ease(gx - ix)
          const right = (ix + 1) & mask
          const a = table[row + ix] * (1 - fx) + table[row + right] * fx
          const b = table[below + ix] * (1 - fx) + table[below + right] * fx
          field[x + y * size] += ((a + (b - a) * fy) - .5) * weight
        }
      }
    }
    for (let i = 0; i < field.length; i++)
      bytes[4 * i + c] = Math.min(255, Math.max(0, 128 + 310 * field[i]))
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x * 8 / size, py = y * 8 / size
      let closest = 4, next = 4
      for (let j = (py | 0) - 1; j <= (py | 0) + 1; j++) {
        for (let i = (px | 0) - 1; i <= (px | 0) + 1; i++) {
          const k = ((i & 7) + (j & 7) * 8) * 2
          const dx = i + table[k] - px, dy = j + table[k + 1] - py
          const d = dx * dx + dy * dy
          if (d < closest) { next = closest; closest = d }
          else if (d < next) next = d
        }
      }
      bytes[(x + y * size) * 4] = Math.min(255, 304 * (Math.sqrt(next) - Math.sqrt(closest)))
    }
  }
  const map = new THREE.DataTexture(bytes, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Independent values for adjoining crust fragments keep their boundaries
// angular even when they are stretched by the circulating molten rock.
// R = edge distance, G = age, BA = position relative to the nearest seed.
function basaltTexture(random) {
  const n=512, cells=16
  const sites=Float32Array.from({length:cells*cells*3},random)
  const bytes=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*cells/n,v=y*cells/n
    let d=10, second=10, age=0, a=0, b=0
    for(let j=(v|0)-1;j<=(v|0)+1;j++)for(let i=(u|0)-1;i<=(u|0)+1;i++){
      const k=((i&15)+(j&15)*cells)*3
      const dx=u-i-sites[k],dz=v-j-sites[k+1], r=dx*dx+dz*dz
      if(r<d){
        second=d;d=r;age=sites[k+2];a=dx;b=dz
      }else if(r<second)second=r
    }
    const i=(x+y*n)*4
    bytes[i]=Math.min(255,319*(Math.sqrt(second)-Math.sqrt(d)))
    bytes[i+1]=255*age
    bytes[i+2]=128+90*a
    bytes[i+3]=128+90*b
  }
  const map=new THREE.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function street() {
  // Tessellate the block finely, stretching just the perimeter out of sight.
  const geometry = new THREE.PlaneGeometry(2, 2, 100, 364).rotateX(-Math.PI / 2)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    p.setXYZ(i, 25 * x + Math.sign(x) * Math.max(0, Math.abs(x) - .8) * 475, 0,
      -80 + 114 * z + Math.sign(z) * Math.max(0, Math.abs(z) - .85) * 306.667)
  }
  return geometry
}

// Clip jittered sites against their neighbours. The asphalt pieces share
// edges to the millimetre, so even at eye level there's no visible tiling
// before the foundations fail. One indexed batch carries every piece.
export function fracturedRoad(random) {
  const positions=[], pivots=[], edges=[], motions=[], indices=[]
  const sites = new Map()
  const key = (i,j)=>i+j*64
  for(let j=-24;j<=14;j++) for(let i=-10;i<=10;i++) {
    const x=2*i+(random()-.5)*1.81,z=2*j+(random()-.5)*1.81
    // A few short, closely spaced breaks interrupt the longer slabs.
    const patch=[[x,z]]
    if(Math.abs(x)<13 && z>-29 && z<15 && Math.cos(8.15*x+3.51*z)>.12){
      const angle=x*42.82+z*13.18,dx=Math.cos(angle),dz=Math.sin(angle)
      patch.push([x+.57*dx,z+.57*dz])
      if(dz>.05)patch.push([x-.63*dz,z+.63*dx])
    }
    sites.set(key(i,j),patch)
  }
  // Limit each face to the half-plane containing the current site.
  function clip(poly,x,z,dx,dz) {
    const d=(dx*dx+dz*dz)*.5
    const distance=([u,v])=>(u-x)*dx+(v-z)*dz-d
    const out=[]
    let a=poly[poly.length-1], da=distance(a)
    for(const b of poly) {
      const db=distance(b)
      if((da>0)!==(db>0)) {
        const t=da/(da-db)
        out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
      }
      if(db<=0)out.push(b)
      a=b;da=db
    }
    return out
  }
  const round=v=>Math.round(v*1000)*.001
  for(let j=-24;j<=14;j++) for(let i=-10;i<=10;i++) for(const [x,z] of sites.get(key(i,j))) {
    let poly=[[-21,-49],[-21,29],[21,29],[21,-49]]
    for(let u=i-3;u<=i+3;u++) for(let v=j-3;v<=j+3;v++) {
      const patch=sites.get(key(u,v))
      if(!patch)continue
      for(const near of patch){
        const dx=near[0]-x, dz=near[1]-z
        const d=dx*dx+dz*dz
        if(d>0&&d<26)poly=clip(poly,x,z,dx,dz)
      }
    }
    const ring=[]
    // Adjacent cells must agree about every chip in a broken edge.
    for(let k=0;k<poly.length;k++) {
      const [ax,az]=poly[k].map(round),[bx,bz]=poly[(k+1)%poly.length].map(round)
      ring.push([ax,az])
      const len=Math.hypot(bx-ax,bz-az)
      const mx=(ax+bx)*.5,mz=(az+bz)*.5
      if(len<.38 || Math.abs(mx)>16 || mz< -37 || mz>20)continue
      // Generate the same chipped edge from either end of a shared seam.
      const n=Math.ceil(len/.19)
      const forward=ax<bx||(ax===bx&&az<bz)
      const shift=Math.min(.041,len*.059)
      for(let t=1;t<n;t++){
        // Canonical order avoids rounding half-millimetres in opposite
        // directions and perturbing the noise input on the other slab.
        const q=(forward?t:n-t)/n
        const cx=forward?ax+(bx-ax)*q:bx+(ax-bx)*q
        const cz=forward?az+(bz-az)*q:bz+(az-bz)*q
        const s=shift*Math.sin(Math.PI*q)
        ring.push([cx+(Math.sin(cx*7+cz*53)+.81*Math.sin(mx*21+mz*6))*s,
                   cz+(Math.cos(cx*33-cz*8)+.81*Math.cos(mx*12+mz*17))*s])
      }
    }
    // Extra fragments must not change the seed of the gameplay vents.
    const extra=sites.get(key(i,j))[0][0]!==x
    const a=extra?.5+.5*Math.sin(x*31+z*64):random()
    const b=extra?.5+.5*Math.cos(z*17-x*32):random()
    const thickness=.28+(extra?.46:random())*.24
    const {cx,cz,angle,release,kick,contact,spin}=slabMotion(x,z,ring,thickness,a,b)
    function vertex(u,v,h,edge,side) {
      // Stretch only the outermost rows beyond the last buildings.
      if(Math.abs(u)>=20.999)u=Math.sign(u)*120
      if(v<=-48.999)v=-240
      if(v>=28.999)v=188
      const index=positions.length/3
      positions.push(u,h,v)
      pivots.push(cx,cz,angle,thickness)
      motions.push(release,kick,contact,spin)
      edges.push(edge,side)
      return index
    }
    const center=vertex(x,z,0,1,0)
    for(const [u,v] of ring) {
      vertex(u,v,0,0,0)
      vertex(u,v,0,0,1)
      vertex(u,v,-thickness,0,1)
    }
    const base=vertex(x,z,-thickness,0,1)
    for(let k=0;k<ring.length;k++) {
      const l=center+1+k*3,r=center+1+((k+1)%ring.length)*3
      indices.push(center,l,r, l+1,l+2,r+2, l+1,r+2,r+1, base,r+2,l+2)
    }
  }
  const geo=new THREE.BufferGeometry()
  // The intact pavement has exactly the same world-coordinate shading on
  // one continuous quad. Upload both ranges together so the first shake
  // only changes the index range, without a buffer upload or shader swap.
  geo.userData.brokenCount=indices.length
  // The shop foundations and sidewalks survive the road cavity.
  // Rest these just beneath the intact road and reuse its material.
  for(const x of [-32,11.04]){
    const i=positions.length/3
    for(const [u,v] of [[x,-82],[x,59],[x+20.96,59],[x+20.96,-82]]){
      positions.push(u,-.012,v)
      pivots.push(0,0,0,0)
      motions.push(3,0,0,0)
      edges.push(1,0)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  const start=positions.length/3
  for(const [x,z] of [[-120,-240],[-120,188],[120,188],[120,-240]]){
    positions.push(x,0,z)
    pivots.push(0,0,0,0)
    motions.push(0,0,0,0)
    edges.push(1,0)
  }
  indices.push(start,start+1,start+2,start,start+2,start+3)
  geo.setDrawRange(geo.userData.brokenCount+12,6)
  geo.setIndex(indices)
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('pivot',new THREE.Float32BufferAttribute(pivots,4))
  geo.setAttribute('motion',new THREE.Float32BufferAttribute(motions,4))
  geo.setAttribute('edge',new THREE.Float32BufferAttribute(edges,2))
  return geo
}

// The atlas covers the first 128 metres of roadway. Red is white paint,
// green is yellow paint, and blue is accumulated wear, tar and repairs.
// Keep it in linear data space so the shader can wet the layers separately.
function atlas(scale) {
  const canvas = document.createElement('canvas')
  canvas.width = scale * 32
  canvas.height = scale * 128
  const c = canvas.getContext('2d')
  c.fillStyle = '#000'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.setTransform(scale, 0, 0, scale, scale * 16, scale * 96)
  const map = new THREE.CanvasTexture(canvas)
  map.flipY = false
  map.anisotropy = 4
  return {c, map}
}

function roadPaint(random) {
  const {c, map} = atlas(24)
  const white = '#f00000'
  const line = (x,z,w,d,color=white) => {
    c.fillStyle = color
    c.fillRect(x-w/2,z-d/2,w,d)
  }
  const disc = (x,z,r,color) => {
    c.beginPath()
    c.arc(x,z,r,0,Math.PI*2)
    c.fillStyle = color
    c.fill()
  }
  // Seventh Avenue looking south. The breaks align with the cross
  // streets in city.js. The east curb tracks the Broadway pedestrian plaza.
  const curb=z=>-10.12+Math.max(0,-z-29)*.096
  for (const [a,b] of [[-81,-30],[-12,26]]) {
    for (let z=a+2;z<b-1;z+=7.6) {
      for (const x of [-6,-2,2,6]) if(x>curb(z)+1.35)line(x,z,.135,3.05)
    }
    for (const side of [-1,1]) {
      c.beginPath()
      c.moveTo(side<0?curb(a):10.1,a);c.lineTo(side<0?curb(b):10.1,b)
      c.strokeStyle=white;c.lineWidth=.122;c.stroke()
    }
    line((10.1+curb(a))/2,a,10.1-curb(a),.39)
  }
  // Ladder crossings and transverse walks, then a single westbound
  // turn arrow on the right approaching West 45th Street.
  for (const z of [-94,-83.9,-28.1,-14.62,27.94]) {
    for (let j=-9;j<=9;j++) if(j*1.08>curb(z)-.08)line(j*1.08,z,.545,2.84)
  }
  for (const x of [-11.3,11.3]) {
    for(let j=-4;j<=4;j++)line(x,-21.3+j*1.09,2.49,.55)
  }
  c.save()
  c.translate(7.92,-2.43)
  c.fillStyle=white;c.beginPath();c.moveTo(-.16,2.24);c.lineTo(-.16,.12)
  c.quadraticCurveTo(-.16,-.88,.36,-.88)
  for (const [u,v] of [[.57,-.88],[.57,-1.33],[1.36,-.66],[.57,.04],[.57,-.45],[.42,-.45]]) c.lineTo(u,v)
  c.quadraticCurveTo(.16,-.45,.16,.17);c.lineTo(.16,2.24);c.fill();c.restore()
  // Drainage grates, splice lines and irregular patches cut through the
  // paint and tarmac. Leave the two crossing streets clear of grates.
  for (const side of [-1,1]) {
    for (const z of [-63,-39,-12,-.25,14,24]) {
      const x=side<0?curb(z)-.34:10.5
      line(x,z,.61,1.05,'#0000e7')
      for (let i=-4;i<=4;i++) line(x,z+.104*i,.53,.049,'#000055')
    }
  }
  for (let j=0; j<100; j++) {
    let x=random()*23-11.5, z=random()*91-69
    const heading=random()*Math.PI*2, width=.012+random()*.057
    c.beginPath()
    c.moveTo(x,z)
    for (let i=0; i<18; i++) {
      const angle=heading+(random()-.5)*2.25
      x+=Math.cos(angle)*.18
      z+=Math.sin(angle)*.18
      c.lineTo(x,z)
    }
    c.strokeStyle='#0000f3a0'
    c.lineWidth=width
    c.stroke()
  }
  for (const [x,z] of [[3.1,-2.12],[-3.22,3.86],[-5.59,-11.03],[7.8,-21],[7.27,13],[-1.6,-25]]) {
    line(x,z,1.22,1.3,'#00007143')
    disc(x,z,.506,'#0000eb')
    disc(x,z,.445,'#00002f')
    disc(x,z,.4,'#0000f9')
    for (let i=-3; i<=3; i++) {
      const w=2*Math.sqrt(.36*.36-i*i*.01)
      line(x,z+i*.1,w,.044,'#000051')
      line(x+i*.1,z,.041,w,'#000061')
    }
    disc(x,z,.16,'#0000c5')
  }
  // Rubber tracks erode the paint and change how water beads.
  for (let i=-3; i<=3; i++) {
    for (const side of [-1,1]) {
      for (let n=0; n<6; n++) {
        const x=i*4+side*(.85+random()*.24)
        c.strokeStyle='#0000c610'
        c.lineWidth=.37+random()*.36
        c.beginPath()
        c.moveTo(x,-36)
        c.bezierCurveTo(x+.3,-10,x-.22,4,x,31)
        c.stroke()
      }
    }
  }
  return map
}

function gravel(random) {
  const pixels=Uint8Array.from({length:256*256*4},()=>random()*256)
  const tex=new THREE.DataTexture(pixels,256,256)
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.magFilter=THREE.LinearFilter
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.anisotropy=4
  tex.needsUpdate=true
  return tex
}

// Composite small cached footprints instead of baking stationary shadows
// beneath moving cars. Each stamp includes tires and head/taillight spill.
function carLights(scene) {
  const {c,map}=atlas(9),cars=[],stamps=new Map()
  map.generateMipmaps=false
  map.minFilter=THREE.LinearFilter
  map.anisotropy=1
  scene.traverse(obj=>{if(/^(cab|bus|van) /.test(obj.name))cars.push(obj)})
  function footprint(data){
    const {width,length,front,rear,braking}=data
    const key=length+':'+width+':'+braking
    if(stamps.has(key))return stamps.get(key)
    const stamp=document.createElement('canvas')
    stamp.width=96;stamp.height=240
    const p=stamp.getContext('2d')
    p.setTransform(12,0,0,12,48,132)
    p.globalCompositeOperation='lighter'
    function pool(x,z,w,d,color){
      p.save();p.translate(x,z);p.scale(w,d)
      const gr=p.createRadialGradient(0,0,.045,0,0,1)
      gr.addColorStop(0,color);gr.addColorStop(1,'#000')
      p.fillStyle=gr;p.fillRect(-1,-1,2,2);p.restore()
    }
    pool(0,(front+rear)/2,width*.85,length*.78,'#dd0000')
    pool(0,(front+rear)/2,width*.67,length*.61,'#fe0000')
    for(const side of [-1,1]){
      const x=side*(width*.5-.44)
      pool(x,front-2.15,1.35,3.56,'#009500')
      pool(x,front-1.52,.39,2.17,'#00c500')
      pool(x,rear+.35,.99,1.94,braking?'#0000ef':'#00005b')
      pool(x,rear+1.46,.35,1.81,braking?'#0000be':'#000046')
      for(const z of [rear-.91,front+.91])pool(side*(width*.5-.13),z,.43,.61,'#fe0000')
    }
    stamps.set(key,stamp)
    return stamp
  }
  return ()=>{
    c.globalCompositeOperation='source-over'
    c.fillStyle='#000';c.fillRect(-16,-96,32,128)
    c.globalCompositeOperation='lighter'
    for(const obj of cars){
      const {x,y,z}=obj.position
      if(!obj.visible||y<.15||z< -100||z>39||Math.abs(x)>22)continue
      c.save();c.translate(x,z);c.rotate(-obj.rotation.y)
      c.drawImage(footprint(obj.userData),-4,-11,8,20)
      c.restore()
    }
    map.needsUpdate=true
    return map
  }
}

function smooth(start,end,value) {
  const t=Math.min(1,Math.max(0,(value-start)/(end-start)))
  return t*t*(3-2*t)
}

function faultDistance(x,z) {
  const trench=Math.abs(Math.abs(x+.53*Math.sin(z*.71)+.36*Math.sin(z*2.24+.3))-3.74-.83*Math.sin(z*.33+x*.23))
  const crossing=Math.abs(z+7.35+.46*x+Math.sin(x*1.75)*.47)
  return Math.min(trench,crossing)
}

// Normalized time when a point loses support. Traffic and street furniture
// sample the same front as the two surface shaders below.
export function ruptureAt(x,z) {
  const band=1-smooth(0,3.25,faultDistance(x,z))
  const shift=.032*Math.sin(.48*x+.63*z)+.014*Math.cos(x*1.82-.53*z)
  return .165+.292*(1-band)+.197*smooth(5,11,Math.abs(x))
    +.107*Math.exp(-Math.abs(z+2)*.092)+shift
}

// Metres lost since support failed. Integrate gravity during the fall and
// approach a terminal speed after entering the liquid, matching position
// and velocity at contact. Terminal speed is a tunable cinematic estimate.
export function sinkingDepth(seconds,terminal=1.65,contact=.225,kick=0) {
  const free=Math.min(Math.max(seconds,0),contact)
  const wet=Math.max(0,seconds-contact)
  return 4.905*free*free-kick*free+terminal*wet+(9.81*free-kick-terminal)*.19*(-Math.expm1(-wet/.19))
}

// Mean height from waveVertex, ignoring small turbulent waves and wakes.
export function meltLevel(x,z,seconds){
  const ridge=1-smooth(0,1.78,faultDistance(x,z))
  return meltHeight(Math.min(1,seconds/REVEAL)-ruptureAt(x,z),ridge)
}

function meltHeight(age,ridge) {
  return -1.46*(1-smooth(-.084,.154,age))-.045*smooth(-.07,.06,age)
         +(.08+.49*ridge)*(1-smooth(0,.14,Math.abs(age-.121)))
}

// Resolve the centre of mass and first contact once per rigid slab. During
// the collapse the GPU can then sample the motion at any time, even if
// frames are dropped. Release is normalized to the reveal duration.
function slabMotion(x,z,ring,thickness,a,b) {
  let cx=0,cz=0,area=0
  for(let k=0;k<ring.length;k++){
    const [u,v]=ring[k],[w,h]=ring[(k+1)%ring.length]
    const wedge=u*h-v*w
    cx+=(u+w)*wedge
    cz+=(v+h)*wedge
    area+=3*wedge
  }
  cx=area?cx/area:x
  cz=area?cz/area:z
  // The edge furthest behind the advancing front drops first. Limit tip
  // speed on long fragments, and leave the extended horizon horizontal.
  const dx=ruptureAt(cx+.5,cz)-ruptureAt(cx-.5,cz)
  const dz=ruptureAt(cx,cz+.5)-ruptureAt(cx,cz-.5)
  const angle=Math.atan2(dz,dx)+(b-.5)*1.63
  const span=Math.max(.62,...ring.map(([u,v])=>Math.abs((u-cx)*Math.cos(angle)+(v-cz)*Math.sin(angle))))
  const far=Math.max(Math.abs(cx)/18,-cz/45,cz/24)
  const spin=(.28+1.01*a)*(1-smooth(.86,1,far))/span
  const fault=faultDistance(cx,cz)
  const front=ruptureAt(cx,cz)
  const release=Math.min(.684,Math.max(.03,front-.047-(a-.5)*.12))
  // A pressure impulse per unit area gives thinner fragments more lift.
  const kick=.1+(1-smooth(0,2.7,fault))*(.13+.41*b)/thickness
  const ridge=1-smooth(0,1.78,fault)
  let lower=0,contact=.8
  for(let step=0;step<10;step++){
    const t=(lower+contact)*.5,age=release+t/REVEAL-front
    const bottom=t*(kick-4.905*t)-thickness*.5*(1+Math.cos(t*spin))
    if(bottom>meltHeight(age,ridge))lower=t
    else contact=t
  }
  return {cx,cz,angle,release,kick,contact,spin}
}

// The subgrade gives way first along two fault lines. Use
// the same clock for displacement, fissures and the first wave of spray.
const ignition = /* glsl */ `
  uniform float conversion;
  const float revealDuration=${REVEAL.toFixed(3)};
  float arrival(vec2 p) {
    return .165+.197*smoothstep(5.,11.,abs(p.x))+.107*exp(-abs(p.y+2.)*.092);
  }
  // Two longitudinal stress lines plus transverse fractures. The shared
  // field drives both the loss of support and the first molten upwelling.
  float fault(vec2 p){
    float x=p.x+.53*sin(p.y*.71)+.36*sin(p.y*2.24+.3);
    float trench=abs(abs(x)-3.74-.83*sin(p.y*.33+p.x*.23));
    float crossway=abs(p.y+7.35+.46*p.x+sin(p.x*1.75)*.47);
    return min(trench,crossway);
  }
  float rupture(vec2 p){
    float band=1.-smoothstep(.0,3.25,fault(p));
    float shift=.032*sin(.48*p.x+.63*p.y)+.014*cos(p.x*1.82-.53*p.y);
    return arrival(p)+shift+.292*(1.-band);
  }
`

const roadVertex = /* glsl */ `
  ${ignition}
  attribute vec4 pivot;
  attribute vec4 motion;
  attribute vec2 edge;
  varying vec3 point, rest;
  varying vec4 fracture;
  #include <fog_pars_vertex>
  void main() {
    rest = position;
    point = position;
    float age = conversion - motion.x;
    float weight = clamp((pivot.w-.28)/.24,.0,1.);
    fracture = vec4(edge,conversion>.0 ? age : -1.,weight);
    if (conversion > .0 && age > .0) {
      // Same ballistic and immersed integrals as sinkingDepth(). Drag also
      // damps angular and lateral velocity once the slab enters the melt.
      float air = min(revealDuration*age,motion.z), wet = revealDuration*age-air;
      float glide = .19*(1.-exp(-wet/.19));
      float terminal = 1.44+.41*weight;
      float depth = air*(4.905*air-motion.y)+terminal*wet
                  + (9.81*air-motion.y-terminal)*glide;
      vec3 centerOfMass = vec3(pivot.x,-.5*pivot.w,pivot.y);
      vec3 v = position - centerOfMass;
      vec2 dir = vec2(cos(pivot.z),sin(pivot.z));
      float angle = (air+glide)*motion.w;
      float s = sin(angle), c = cos(angle);
      float along = dot(v.xz,dir);
      v.xz += dir * (along*(c-1.)-v.y*s);
      v.y = along*s+v.y*c;
      v.xz += dir*(air+glide)*.21*motion.y;
      v.y -= depth;
      point = centerOfMass+v;
    }
    vec4 mvPosition = viewMatrix * vec4(point, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`

// Two axle strikes for each of the four nearby traffic lanes.
const IMPACT_SLOTS=8
const waveVertex = /* glsl */ `
  ${ignition}
  uniform float t;
  uniform vec4 impact[${IMPACT_SLOTS}];
  uniform sampler2D rock;
  varying vec3 point;
  varying vec2 tilt;
  varying vec3 wake;
  #include <fog_pars_vertex>
  void main() {
    point = position;
    vec3 phase = vec3(
      point.z * 1.25 + point.x * .50 - t * 1.0,
      point.z * .74  - point.x * 1.6  - t * 1.2,
      point.z * 2.33 + point.x * .22 - t * 1.7
    );
    float age = conversion - rupture(point.xz);
    vec4 folds=textureLod(rock,point.xz*.073-vec2(.003,.022)*t,1.);
    float pulse=(1.-smoothstep(.0,.14,abs(age-.121)))*(1.-smoothstep(.89,1.,conversion));
    float ridge=1.-smoothstep(.0,1.78,fault(point.xz));
    point.y = -1.46*(1.-smoothstep(-.084,.154,age))
            + (dot(sin(phase), vec3(.063, .055, .033)) + (folds.g-.5)*.27 - .045)
            * smoothstep(-.07, .06, age)
            + (.08+(.36+folds.b*.26)*ridge+.25*(folds.a-.5))*pulse;
    // Each landing displaces a ring of hotter material through the crust.
    wake=vec3(0.);
    for(int i=0;i<${IMPACT_SLOTS};i++) {
      vec4 hit=impact[i];
      if(hit.w<=.0)continue;
      vec2 d=point.xz-hit.xy;
      float r=length(d), diff=r-(1.05+hit.z*2.63);
      float crest=hit.w*smoothstep(.0,.075,hit.z)*(1.-smoothstep(.26,1.66,hit.z))
                 *exp(-diff*diff*1.24);
      wake+=vec3(d/max(.01,r),1.)*crest;
      point.y+=.19*crest*cos(diff*3.45);
    }
    point.y-=.72*smoothstep(10.36,11.38,abs(point.x));
    vec3 slope = cos(phase);
    tilt = vec2(dot(slope, vec3(.0285, -.069, .0064)),
                dot(slope, vec3(.071, .032, .068)));
    vec4 mvPosition = viewMatrix * vec4(point, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`

const roadFragment = /* glsl */ `
  ${ignition}
  uniform sampler2D rock;
  uniform sampler2D road, lamp, pebbles, mirrorMap;

  uniform mat4 mirror;
  uniform bool reflecting;
  uniform float t;
  varying vec3 point, rest;
  varying vec4 fracture;
  #include <fog_pars_fragment>

  // Each cell receives a drop at a different time. A pair of outward
  // moving rings perturbs the reflection only in standing water nearby.
  vec2 droplets(vec2 p) {
    vec2 cell = p * 1.51;
    vec4 seed = texture2DLodEXT(pebbles, (floor(cell) + .5)/256.,0.);
    float age = fract(t*(.86+.77*seed.w)+seed.x);
    vec2 delta = fract(cell) - (.23+seed.yz*.54);
    float d = length(delta);
    float phase = (d-age*.254)*96.;
    float wave = exp(-phase*phase*.29)-.68*exp(-pow(abs(phase+2.5),2.)*.44);
    return (delta/max(.001,d))*wave*(1.-smoothstep(.08,.8,age));
  }

  // Aggregate and shallow ruts break up reflected light into streaks.
  vec3 asphalt(vec2 p) {
    vec4 macro = texture2D(rock, p * vec2(.119,.071));
    vec4 contour = texture2D(rock, p * vec2(.43,.72));
    vec4 stone = texture2D(pebbles,p*.362);
    vec4 grain = texture2D(pebbles,p.yx*.827);
    vec2 uv = (p+vec2(16.,96.))/vec2(32.,128.);
    vec3 paint = texture2D(road,uv+((contour.gb-.5)*.077+(grain.rg-.5)*.057)/vec2(32.,128.)).rgb;
    vec3 lighting = texture2D(lamp,clamp(uv,vec2(0.),vec2(1.))).rgb;
    lighting *= float(abs(p.x)<16. && p.y<32. && p.y> -96.);
    // Lower pedestrian curbs into the intersecting road. Cut back
    // around the corners so the gutter wraps onto the cross street.
    float broadway=clamp((-p.y-29.)*.096,0.,12.);
    float edge=max(abs(p.x),-p.x+broadway);
    float center45=mix(19.6,21.95,smoothstep(-13.,13.,p.x));
    float inset=min(min(abs(p.y+center45)-3.16,abs(p.y+89.)-4.5),abs(p.y-31.3)-2.53);
    vec2 corner=vec2(edge-11.,inset);
    edge=12.37-length(min(corner-1.37,vec2(0.)));
    edge=max(edge,min(11.+p.x-.19,11.+p.y-33.7));
    if(p.y>33.7)edge=max(edge,abs(p.x));
    if(p.y>50.)edge=max(edge,-p.x-2.4);
    paint*=float(p.y>-95.9&&p.y<31.9&&abs(p.x)<15.99);
    float gutter = smoothstep(10.63,10.69,edge);
    float slabs = smoothstep(10.9,10.93,edge);
    float walkway = smoothstep(11.,11.065,edge);
    vec2 block = abs(fract(vec2(p.x-11.,p.y)*vec2(.75,.55))-.5);
    float seam = smoothstep(.478,.5,max(block.x,block.y));
    float water = smoothstep(.416,.612,macro.g*.65+macro.a*.35+(contour.g-.5)*.32+(stone.r-.5)*.08);
    float pit = smoothstep(.26,.78,grain.a*.62+stone.b*.38);
    float erosion = smoothstep(.26,.59,stone.a*.24+contour.a*.47+grain.g*.29+.073);
    float stripe = max(paint.r,paint.g)*erosion*(1.-walkway);
    if(p.y>34.&&p.y<165.){
      vec2 spacing=abs(fract(vec2((p.x+6.)*.25,p.y*.125))-.5);
      stripe=max(stripe,erosion*(1.-smoothstep(.01,.025,spacing.x))*(1.-smoothstep(.16,.21,spacing.y))*(1.-walkway));
    }
    float wet = water * (1.-stripe*.32) * (1.-walkway*.63);
    float view = max(.0, normalize(cameraPosition-point).y);
    float fresnel = pow(1.-view,3.2);
    float grainMask = mix(.63+pit*.78,1.,wet);
    float rough = 1. - wet*.93;
    vec2 grit = (stone.rg-.5)*.65+(grain.ba-.5)*.72+(contour.ba-.5)*.33;
    vec2 bump = grit*rough+(macro.gb-.5)*.088;
    vec2 ripple = droplets(p)*wet*(1.-smoothstep(6.,18.,length(point-cameraPosition)));
    bump += ripple*.36;
    vec3 image;
    if (reflecting) {
      vec4 projected = mirror*vec4(p.x,0.,p.y,1.);
      vec2 tex = projected.xy / projected.w;
      vec2 distortion = bump * vec2(.023,.081);
      vec2 smear = vec2(.002,.023) * rough;
      vec2 st = tex + distortion;
      image = texture2D(mirrorMap,st).rgb*.46 +
              (texture2D(mirrorMap,st+smear).rgb+texture2D(mirrorMap,st-smear).rgb)*.19 +
              (texture2D(mirrorMap,st+smear*2.11).rgb+texture2D(mirrorMap,st-smear*2.11).rgb)*.08;
    } else {
      image = mix(vec3(.55,.041,.123),vec3(.01,.33,.69),
              smoothstep(-3.,3.,p.x+grit.x)) * (.2+contour.b*.49);
    }
    vec3 signLight = mix(vec3(.056,.018,.025),vec3(.009,.033,.072),smoothstep(-8.,7.,p.x));
    vec3 sky = vec3(.016,.022,.037)+signLight*.34;
    vec3 illumination = lighting.g*vec3(.103,.112,.124) + lighting.b*vec3(.22,.009,.003);
    vec3 albedo = vec3(.57+walkway*.79-.38*(gutter-slabs)-.61*walkway*seam);
    albedo *= (.93+.35*(macro.b-.5)+.38*(contour.g-.5)) * (1.-paint.b*.75);
    vec3 marking = mix(vec3(5.5,5.65,5.98),vec3(7.8,3.4,.36),paint.g);
    albedo = mix(albedo,marking,stripe);
    vec3 color = albedo * sky * (1.-wet*.56) * grainMask;
    // Beyond diffuse light, narrow wet patches carry streaks of the
    // lamps nearest them. Preserve crosswalk texture under the highlights.
    float streak=smoothstep(.34,.71,contour.a*.6+stone.g*.4);
    color += illumination * (.41+stripe*.31+streak*(.51+wet*.79));
    color += vec3(.087,.099,.12) * dot(ripple,ripple);
    float specular = (.127+fresnel*.58+wet*.28) * (.78+.35*water) * (1.-stripe*.32);
    color += image * specular * grainMask;
    color *= (1.-lighting.r*.91)*(1.-smoothstep(15.,29.,abs(p.x))*.65);
    return color;
  }

  void main() {
    float age=fracture.z;
    float side=fracture.y;
    float breaking=smoothstep(-.103,.058,age);
    vec3 color;
    if (side>.5) {
      // Fractured edge of the asphalt cap, granular bed and hot rock.
      // Project along the dominant direction of each little broken face.
      vec3 normal=normalize(cross(dFdx(rest),dFdy(rest)));
      vec2 p=vec2(abs(normal.x)>abs(normal.z)?rest.z:rest.x,rest.y);
      vec4 grit=texture2D(pebbles,p*.31);
      vec4 chip=texture2D(rock,p*vec2(1.38,2.92));
      float cut=-rest.y+.16*(chip.g-.5)+.064*(grit.b-.5);
      float rim=smoothstep(.07,.42,cut);
      float bed=smoothstep(.065,.11,cut);
      float chipLight=.46+.48*normal.x+.37*normal.z;
      color=vec3(.019,.014,.013)*(.34+grit.r+bed)*(.77+chipLight);
      color+=vec3(.127,.025,.005)*breaking*(.15+chip.b)*(.68+grit.r);
      color+=vec3(1.56,.31,.013)*rim*breaking*(.11+chip.g+grit.a*.41);
    } else {
      color=asphalt(rest.xz);
      if (age>-.45) {
        vec4 grain=texture2D(rock,rest.xz*.79);
        vec4 noise=texture2D(rock,rest.xz*.138);
        vec4 grit=texture2D(pebbles,rest.xz*.31);
        float rough=grain.g-.5;
        float chip=.63*rough+.28*(noise.b-.5)+.19*(grit.g-.5);
        float edge=max(.0,fracture.x+chip*.27);
        float path=fault(rest.xz+(noise.ba-.5)*.91+(grain.bg-.5)*.18);
        float pressure=1.-smoothstep(.0,1.82,path);
        // Crack tips race ahead of the collapse, starting in the distance
        // and racing up the avenue. Only a few seams vent light at first.
        float tip=conversion-.026-.205*exp(-length(rest.xz)*.059)
                 +rough*.052+.046*(noise.a-.5);
        float pulse=smoothstep(-.013,.053,tip);
        float branch=(1.-smoothstep(.0,.049,noise.r+chip*.084))
                    *smoothstep(.16,.65,grain.a)*pressure;
        float split=1.-smoothstep(.0,.024+.113*max(.0,tip),path+.031*chip);
        float vein=(1.-smoothstep(.0,.052,edge))*smoothstep(-.129,.041,
                     age+.18*(noise.g-.5)+.13*rough+.086*pressure);
        float ember=smoothstep(.24,.73,.62*grain.b+.24*noise.g+.14*grit.r);
        float core=max(vein*(.12+.74*ember),pulse*max(split,branch*.58));
        float pool=(1.-smoothstep(.0,.32,edge))*breaking*(.25+.86*ember);
        float scatter=pressure*pulse*(.014+exp(-path*6.2)*.37);
        // Water boils off in irregular patches. On a tipping slab the
        // aggregate and surviving road paint replace the mirror image.
        float dry=smoothstep(-.075,.031,age+chip*.086+pressure*.024);
        vec2 paint=texture2D(road,(rest.xz+vec2(16.,96.))/vec2(32.,128.)).rg;
        float stripe=max(paint.r,paint.g)*smoothstep(.22,.69,grain.b+chip);
        float gritLight=.31+grain.a*.45+grit.r*.46+grit.b*.26+chip;
        vec3 stone=vec3(.018,.015,.021)+vec3(.067,.012,.004)
                  *(.13+.46*fracture.w+noise.g);
        stone+=vec3(.21,.127,.072)*stripe*(1.-.69*breaking);
        color=mix(color,stone*gritLight*gritLight,dry);
        color+=vec3(2.78,.52,.031)*core+vec3(.85,.64,.189)*core*core;
        color+=vec3(.83,.096,.004)*(pool+scatter)*(.27+grain.a+.26*grit.a);
      }
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`

const waveFragment = /* glsl */ `
  ${ignition}
  uniform sampler2D rock, basalt;
  uniform float t;
  varying vec3 point;
  varying vec2 tilt;
  varying vec3 wake;
  #include <fog_pars_fragment>
  vec3 molten(float age) {
    // Advect cracked plates with a slow cross-current. Finer clumps shear
    // away from the larger plates as the current pulls through them.
    vec2 p=(point.xz-wake.xy*.27)*vec2(.079,.069)-vec2(.002,.019)*t;
    vec4 flow=texture2D(rock,p*.62+vec2(-.003,.008)*t);
    vec4 ripples=texture2D(rock,p*vec2(2.41,3.19)+vec2(.008,-.016)*t);
    vec2 q=p+(flow.gb-.5)*.147+(ripples.ba-.5)*.023;
    vec4 channels=texture2D(rock,q+vec2(.005,-.017)*t);
    vec4 grit=texture2D(rock,q*8.7);
    vec2 strain=q+(grit.gb-.5)*.005;
    vec4 plates=texture2D(basalt,strain*.601);
    vec4 chunks=texture2D(basalt,strain.yx*vec2(-2.31,2.04)+vec2(-.003,.001)*t);
    vec4 rind=texture2D(basalt,strain*7.3);
    vec4 dust=texture2D(rock,strain*28.);
    // Cold rafts split under strain. A thin orange rim outlines each
    // break, with a white-hot core in new fractures. Ripples are advected
    // faster in an open channel than in the attached shell.
    float erode=(grit.a-.5)*.098+(dust.g-.5)*.052;
    float seam=1.-smoothstep(.007,.129,plates.r+erode);
    float crack=1.-smoothstep(.008,.114,chunks.r+erode);
    float fine=1.-smoothstep(.0,.105,rind.r+erode);
    float melt=.248+(flow.a-.5)*.54+(channels.g-.5)*.83+(ripples.g-.5)*.44;
    melt+=(1.-smoothstep(.0,.22,age))*(.33+.42*(flow.g-.5))+wake.z*.24;
    float heat=melt+(plates.g-.5)*.52+(chunks.g-.5)*.44+(rind.g-.5)*.215;
    heat+=.22*(grit.g-.5)+.162*(dust.b-.5);
    float edge=seam*(.33+.53*grit.g)+crack*(.134+.28*channels.b);
    heat=clamp(heat+edge+fine*.14,.0,1.);
    // Fine ridges catch light where the thin outer skin buckles and
    // wrinkles. Cut through these ridges with sharp secondary fractures.
    float wrinkle=sin(28.*(grit.g+.34*dust.b)+13.*q.x-3.*t);
    float pits=smoothstep(.34,.73,rind.g*.46+dust.g*.54+.14*wrinkle);
    float line=(1.-smoothstep(.005,.072,grit.r+erode))*smoothstep(.23,.66,plates.g);
    float core=smoothstep(.16,.98,heat);
    float hot=heat*heat,solid=1.-smoothstep(.125,.38,heat);
    vec3 shell=vec3(.004,.004,.007)+vec3(.074,.039,.035)*pits*(.25+dust.b);
    vec3 color=shell*solid+vec3(
       .058*smoothstep(.016,.24,heat)+1.12*smoothstep(.147,.548,heat)+.53*hot,
       .002+.105*core+.627*hot*hot,
       .002+.009*core+.166*smoothstep(.832,1.,heat));
    color+=vec3(.95,.152,.014)*(fine*.24+crack*.42+seam)*smoothstep(.08,.81,melt);
    color+=vec3(.36,.032,.004)*line*(.46+.54*dust.b);

    // Broken streaks from signs on both sides of the avenue. Distort the
    // reflected ray across the wake so the glints travel with the camera.
    vec2 bump=tilt+(ripples.gb-.5)*.35+(grit.ba-.5)*.195+
              (rind.ba-.5)*.13+(chunks.ba-.5)*solid*.28+wake.xy*.17;
    vec3 r = reflect(normalize(point - cameraPosition), normalize(vec3(-bump.x, 1., -bump.y)));
    // Intersect the ray with the two facade planes. Match the palette of
    // the billboards along each side without another scene render.
    float reach = (15. - sign(r.x) * point.x) / max(.08, abs(r.x));
    float z = -point.z - reach * r.z;
    float y = reach * r.y;
    vec3 pink = vec3(.91, .013, .29);
    vec3 cyan = vec3(.013, .48, .92);
    vec3 gold = vec3(.93, .37, .055);
    vec3 west = mix(pink, gold, smoothstep(26., 33., z));
    west = mix(west, pink, smoothstep(39., 49., z));
    west = mix(west, cyan, smoothstep(70., 78., z));
    west = mix(west, pink, smoothstep(118., 129., z));
    vec3 east = mix(cyan, vec3(.61, .04, .86), smoothstep(29., 34., z));
    east = mix(east, cyan, smoothstep(40., 51., z));
    east = mix(east, pink, smoothstep(56., 64., z));
    east = mix(east, gold, smoothstep(71., 80., z));
    vec3 neon = mix(west, east, step(0., r.x));
    float panel = smoothstep(3., 9., y) * (1. - smoothstep(20., 27., y))
                * smoothstep(10., 17., z) * (1. - smoothstep(130., 140., z));
    float shine = panel * smoothstep(.41, .73, ripples.a) * (1. - hot);
    color+=neon*shine*(.092+.057*dust.b);
    color+=vec3(.095,.069,.065)*solid*smoothstep(.57,.91,dust.a)*pits;
    return color;
  }
  void main() {
    vec3 color = molten(conversion<1. ? conversion-rupture(point.xz) : 1.);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`

// [x, z, period, first eruption, vertical launch speed in m/s]. Keep
// the vents outside the route, including both branches and the final run.
function vents(random) {
  const sites=[
    [-4.96,-7.29,5.8,1.115,7.6],
    [5.58,-10.17,5.4,1.545,7.05],
    [6.53,-2.57,6.17,3.64,6.25],
    [-5.91,-1.74,7.45,3.22,6.55],
    [-4.82,6.18,6.36,1.52,6.5],
    [6.18,9.12,6.81,1.39,7.42]
  ]
  for(let j=0;j<26;j++){
    const z=-16-5.45*j+random()*2.4
    const side=j%2?1:-1
    const lane=side<0&&z< -42&&z> -74 ? 10.9 :
               side>0&&z< -77 ? 2.87 : 7.96
    sites.push([side*(lane+random()*1.41),z,4.8+random()*3.2,
      1.02+random()*3.72,5.45+3.01*random()])
  }
  return sites
}

// These three batches use the same launch times. One continuous strand
// is made of successive sections of fluid leaving the vent over 0.36 s.
// At its crest the strand folds over and falls beside the next one.
function geysers(random,uniforms,sites,parent) {
  const jets=[], rocks=[], steam=[]
  for(const [x,z,period,start,speed] of sites) {
    for(let i=0;i<7;i++){
      const angle=random()*Math.PI*2,spread=.55+random()*1.62
      jets.push([x,z,period,start+random()*.19,
        Math.cos(angle)*spread,speed*(i?.56+.424*random():1),Math.sin(angle)*spread,
        i?.064+random()*.122:.205])
    }
    for(let i=0;i<29;i++){
      const angle=random()*Math.PI*2,spread=.61+random()*2.84
      rocks.push([x,z,period,start+random()*.43,
        Math.cos(angle)*spread,speed*(.4+.85*random()),Math.sin(angle)*spread,
        .03+(random()**2)*.174])
    }
    for(let i=0;i<6;i++){
      steam.push([x,z,period,start+random()*.66,
        random()-.52,1.08+random()*.87,random()-.52,.53+random()*.74])
    }
  }
  // Moisture in the broken road flashes to steam; angular fragments land
  // first, leaving a small illuminated drift over the freshly exposed seam.
  // Negative periods fire only once, independent of the recurring vents.
  for(const side of [-1,1])for(let j=0;j<29;j++){
    const z=6.5-j*1.36+random()*.95
    const x=side*(3.74+.83*Math.sin(z*.33+side*.86))-.53*Math.sin(z*.71)-.36*Math.sin(z*2.24+.3)
    const when=REVEAL*ruptureAt(x,z)-.09
    for(let n=0;n<7;n++){
      const a=random()*Math.PI*2, v=.72+random()*2.7
      rocks.push([x,z,-1,when+.11*random(),v*Math.cos(a),
        1.9+random()*3.94,v*Math.sin(a),.024+.123*random()**2])
    }
    // Keep the camera's path and the central landing visible.
    if(z<2.7&&j%2===0){
      for(let k=0;k<3;k++){
        steam.push([x+.34*side,z,-1,when+.19*random(),
          side*(.6+random()*1.26),1.45+random()*2.72,random()-.6,.75+random()*.91])
      }
    }
  }
  // Emit steam at the moving axle contact point, even when the car
  // has coasted several metres from its position at first fracture.
  for(let i=0;i<IMPACT_SLOTS;i++)for(const side of [-1,1]){
    steam.push([side,.07*Math.sin(i),-2-i,0,side*1.37,2.72+.62*Math.cos(i),-.69,1.19])
  }
  function batch(name,shape,list,vs,fs,haze=false){
    const geo=new THREE.InstancedBufferGeometry()
    geo.index=shape.index
    geo.setAttribute('position',shape.attributes.position)
    const data=new THREE.InstancedInterleavedBuffer(new Float32Array(list.flat()),8)
    geo.setAttribute('vent',new THREE.InterleavedBufferAttribute(data,4,0))
    geo.setAttribute('velocity',new THREE.InterleavedBufferAttribute(data,4,4))
    geo.instanceCount=list.length
    const material=new THREE.ShaderMaterial({
      uniforms,side:haze?THREE.FrontSide:THREE.DoubleSide,
      transparent:haze,depthWrite:!haze,
      vertexShader:/* glsl */`
        attribute vec4 vent,velocity;
        uniform float eruptionClock,runnerZ;
        uniform vec4 impact[${IMPACT_SLOTS}];
        varying vec3 detail;
        ${haze?'varying vec2 seed;':''}
        void main(){
          float age=eruptionClock-vent.w;
          if(vent.z>0.)age=mod(age,vent.z);
          vec3 p=vec3(vent.x,0.,vent.y);
          if(vent.z<=-2.){
            vec4 hit=impact[int(-vent.z-2.)];
            p.xz+=hit.xy;
            age=hit.w>.55?hit.z:3.;
          }
          if (age>2.65||abs(p.z-runnerZ)>51.||age<0.||eruptionClock<vent.w) {
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
          ${vs}
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:/* glsl */`
        uniform sampler2D rock;
        varying vec3 detail;
        ${haze?'varying vec2 seed;':''}
        void main(){
          ${fs}
          #include <colorspace_fragment>
        }`
    })
    const mesh=new THREE.Mesh(geo,material)
    mesh.frustumCulled=false
    mesh.name=name
    parent.add(mesh)
  }
  batch('Molten jets',new THREE.CylinderGeometry(1,1,1,7,11,true),jets,/* glsl */`
    float u=position.y+.5;
    float seconds=max(0.,age-.36*u);
    vec3 v=velocity.xyz;
    vec3 tangent=normalize(v-vec3(0.,seconds*9.81,0.));
    vec3 axis=normalize(vec3(-v.z,0.,v.x));
    vec3 span=cross(axis,tangent);
    float ripple=sin(u*21.+vent.x*1.48)+.36*sin(u*41.+vent.y*1.73);
    float r=velocity.w*(.79+.32*ripple+.28*position.x*position.z)
           *(.12+smoothstep(.0,.22,u)*(1.-smoothstep(.84,1.,u)));
    p+=seconds*v;
    p.y-=.17+4.905*seconds*seconds;
    p+=(axis*position.x+span*position.z)*r;
    p+=axis*ripple*.039;
    detail=vec3(position.x*.17+vent.x,u*.85+vent.y,seconds);
  `,/* glsl */`
    vec4 f=texture2D(rock,detail.xy);
    float heat=clamp(.85-.25*detail.z+.99*(f.g-.5)+.67*(f.a-.5),.0,1.);
    float core=heat*heat;
    gl_FragColor=vec4(.057+core*2.07,.011+.79*core*core,.004+.193*core*core,1.);
  `)
  batch('Cooling ejecta',new THREE.IcosahedronGeometry(1,0),rocks,/* glsl */`
    if(vent.z<0.&&age>1.25){gl_Position=vec4(2.,2.,2.,1.);return;}
    float spin=age*(5.+velocity.w*36.);
    mat2 rot=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
    vec3 chip=position*velocity.w*vec3(.92,.52,1.31);
    chip.xy=rot*chip.xy;
    chip.yz=rot*chip.yz;
    p+=chip+age*velocity.xyz;
    p.y-=.13+4.905*age*age;
    detail=vec3(position.xz*.19+velocity.xz,age+.62*chip.y/velocity.w+(vent.z<0.?.45:0.));
  `,/* glsl */`
    vec4 f=texture2D(rock,detail.xy);
    float fracture=1.-smoothstep(.01,.15,f.r);
    float visibleHeat=smoothstep(.0,.68,.39+f.g-.73*detail.z-.37*f.a);
    gl_FragColor=vec4(vec3(.019,.014,.018)+vec3(1.16,.172,.008)
                    *(fracture+.28)*visibleHeat,1.);
  `)
  batch('Flash steam',new THREE.PlaneGeometry(2,2),steam,/* glsl */`
    if(vent.z<0.&&age>1.32){gl_Position=vec4(2.,2.,2.,1.);return;}
    // Expand rapidly as pressure drops. Air drag damps the initial jet,
    // then buoyancy carries the plume upward into the wind.
    float impulse=.53*(1.-exp(-age/.53));
    vec3 drift=vec3(.37,1.28,-.57);
    p+=impulse*velocity.xyz+(age-impulse)*drift;
    float radius=velocity.w*(.27+impulse*1.02+age*.62);
    vec4 eye=viewMatrix*vec4(p,1.);
    eye.xy+=position.xy*radius*vec2(.94,1.16);
    seed=(vent.z<=-2.?impact[int(-vent.z-2.)].xy:vent.xy)*.72+velocity.xz;
    detail=vec3(position.xy,age*(vent.z<0.?2.:1.));
    gl_Position=projectionMatrix*eye;
    return;
  `,/* glsl */`
    vec2 uv=detail.xy*.38+seed-vec2(.05,.12)*detail.z;
    vec4 layer=texture2D(rock,uv);
    vec4 curl=texture2D(rock,uv*2.41+(layer.gb-.5)*.75);
    vec4 eddy=texture2D(rock,uv*6.84+(curl.ba-.5)*.33);
    float edge=length(detail.xy)+.48*(curl.a-.5)+.24*(eddy.g-.5);
    float density=smoothstep(.17,.74,layer.g*.42+curl.b*.36+eddy.a*.22);
    float alpha=(1.-smoothstep(.16,.93,edge))*smoothstep(.02,.39,detail.z)
                *(1.-smoothstep(.75,1.,length(detail.xy)))
                *(1.-smoothstep(.65,2.6,detail.z));
    vec3 mist=mix(vec3(1.,.42,.17),vec3(.26,.24,.29),
                  smoothstep(.09,1.61,detail.z+detail.y*.55));
    gl_FragColor=vec4(mist*(.61+layer.b*.92),alpha*(.13+.34*density));
  `,true)
}

// View-aligned drops stretch along their velocity and shrink at the crest.
function spatter(random, uniforms, sites) {
  const geometry = new THREE.InstancedBufferGeometry()
  const quad = new THREE.PlaneGeometry(2, 2)
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  const vents = [], drops = []
  for (let jet = 0; jet < 40; jet++) {
    const z = jet === 0 ? -4.5 : 1 - jet * 3.75 + random() * 2
    const x = jet === 0 ? -3.5 : (jet % 2 ? 1 : -1) * (5 + random() * 6)
    const period = 3.4 + random() * 3.5
    const phase = jet === 0 ? .31 : random() * period
    const speed = 3.93 + random() * 2.35
    for (let i = 0; i < 15; i++) {
      const angle = random() * Math.PI * 2
      const spread = .36 + random() * 1.64
      vents.push(x, z, period, phase - random() * .17)
      drops.push(spread * Math.sin(angle), speed * (.43 + random() * .6),
        spread * Math.cos(angle), .022 + random() ** 2 * .075)
    }
  }
  // A single thrown curtain of droplets follows the impacts, then the
  // small, slower recurring vents take over. Negative period = one burst.
  for (let jet=0;jet<65;jet++) {
    const x=(jet%2?1:-1)*(2.16+random()*9.4),z=10-random()*44
    const speed=3.52+random()*3.56
    for(let i=0;i<15;i++) {
      const a=random()*Math.PI*2, spread=.68+random()*2.09
      vents.push(x,z,-1,.041+random()*.144)
      drops.push(spread*Math.sin(a), speed*(.63+.37*random()),
        spread*Math.cos(a), .009+random()**2*.039)
    }
  }
  for(const [x,z,period,start,speed] of sites) {
    for(let i=0;i<78;i++){
      const a=random()*Math.PI*2, spread=.31+random()*2.99
      vents.push(x,z,period,-start-random()*.55)
      drops.push(spread*Math.sin(a),speed*(.49+random()*.91),
        spread*Math.cos(a), .008+random()**3*.053)
    }
  }
  for(let i=0;i<IMPACT_SLOTS;i++)for(let j=0;j<38;j++){
    const a=random()*Math.PI*2, spread=.41+random()*2.35
    vents.push(0,0,-2-i,random()*.175)
    drops.push(spread*Math.sin(a),1.93+random()*2.82,spread*Math.cos(a),.012+random()**2*.04)
  }
  geometry.setAttribute('vent', new THREE.InstancedBufferAttribute(new Float32Array(vents), 4))
  geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(new Float32Array(drops), 4))
  geometry.instanceCount = drops.length / 4
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${ignition}
      attribute vec4 vent, drop;
      uniform float t, runnerZ, eruptionClock;
      uniform vec4 impact[${IMPACT_SLOTS}];
      varying vec2 coord;
      varying float intensity;
      void main(){
        float when = rupture(vent.xy);
        bool burst = vent.z<0.;
        float age = burst ? eruptionClock - when*revealDuration - vent.w : mod(eruptionClock + vent.w, vent.z);
        vec3 v=drop.xyz;
        vec3 source=vec3(vent.x,burst?-.64:.01,vent.y);
        if(vent.z<=-2.) {
          vec4 hit=impact[int(-vent.z-2.)];
          age=hit.z-vent.w;
          source.xz=hit.xy+normalize(v.xz)*1.26;
          source.y=.0;
          v.y*=hit.w;
          when=.0;
        }
        vec3 p = source + age * v;
        p.y -= 4.905 * age * age;
        float distanceZ = abs(runnerZ - p.z);
        if (age<.0 || p.y < -.1 || distanceZ > 56. || conversion < when || v.y<=0.
            || (!burst && eruptionClock-age<when*revealDuration)) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
        vec4 mvPosition = viewMatrix * vec4(p, 1.);
        vec2 velocity = (viewMatrix * vec4(v.x, v.y - age * 9.81, v.z, 0.)).xy;
        vec2 up = normalize(velocity + vec2(.0001, 0.));
        coord = position.xy;
        mvPosition.xy += (vec2(up.y, -up.x) * coord.x + up * coord.y
                       * (1. + length(velocity) * .35)) * drop.w * 2.;
        intensity = (1. - smoothstep(34., 56., distanceZ)) * max(.0,1. - age * .41);
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 coord;
      varying float intensity;
      void main(){
        float r2 = dot(coord, coord);
        float core = 1. - smoothstep(.08, .24, r2);
        float halo = 1. - smoothstep(.05, 1., r2);
        gl_FragColor = vec4(1., .09 + .62 * core, .12 * core, intensity * (core + .42 * halo));
        #include <colorspace_fragment>
      }`
  })
  const spray = new THREE.Mesh(geometry, material)
  spray.frustumCulled = false
  spray.name = 'Lava spatter'
  return spray
}

export function lava(scene) {
  let state = 1988445
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const time = { value: 0 }
  const conversion = {value: 0}
  const eruptionClock = {value:0}
  const impact = {value:Array.from({length:IMPACT_SLOTS},()=>new THREE.Vector4(0,0,0,0))}
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      rock: {value: rockTexture(random)}, t: time, conversion,
      road: {value: roadPaint(random)}, lamp: {value:null},
      pebbles: {value:gravel(random)}, mirrorMap: {value:null},
      basalt: {value:basaltTexture(random)}, impact,
      mirror: {value:new THREE.Matrix4()}, reflecting: {value:false}
    },
    fog: true,
    vertexShader: waveVertex, fragmentShader: waveFragment
  })
  const surface = new THREE.Mesh(street(), material)
  surface.name = 'Molten Broadway'
  const asphalt = new THREE.Mesh(fracturedRoad(random),new THREE.ShaderMaterial({
    uniforms: material.uniforms, fog:true, vertexShader:roadVertex, fragmentShader:roadFragment
  }))
  asphalt.name='Broadway pavement'
  surface.add(asphalt)
  surface.renderOrder=1
  const runnerZ = { value: 0 }
  const sites=vents(random)
  const uniforms={t:time,runnerZ,conversion,eruptionClock,impact,rock:material.uniforms.rock}
  const spray = spatter(random, uniforms, sites)
  geysers(random,uniforms,sites,spray)
  scene.add(surface, spray)
  const u = material.uniforms
  const axles=[],probe=new THREE.Vector3()
  function registerVehicle(obj){
    if(!/^(cab|bus|van) /.test(obj.name))return
    const {wheelbase,front,rear}=obj.userData
    const offset=(front+rear)*.5
    for(const side of [-1,1]){
      axles.push({obj,offset:offset+side*wheelbase*.5,wet:false,lastY:0,gap:.27})
    }
  }
  let lighting;
  let next=0,lastLand=0,lastDeath=false
  function impulse(x,z,strength,age=0){
    impact.value[next].set(x,z,age,strength)
    next=(next+1)%IMPACT_SLOTS
  }
  function wakes(dt,g,heat,playerZ){
    if(heat<=0){
      if(conversion.value<=0)return
      next=0
      for(const wave of impact.value)wave.set(0,0,0,0)
      for(const axle of axles){
        axle.wet=false
        axle.lastY=0
        axle.gap=.27
      }
      lastLand=0;lastDeath=false
      return
    }
    for(const wave of impact.value)if((wave.z+=dt)>1.66)wave.w=0
    // Each axle displaces its own crest when the underside strikes the
    // rising melt. A nose-down car splashes at the front first.
    for(const axle of axles){
      const {obj,offset}=axle,{base}=obj.userData
      if(axle.wet||obj.position.y>=base-.025)continue
      const {x,y,z}=probe.set(0,-base,offset).applyQuaternion(obj.quaternion).add(obj.position)
      const speed=dt>0?(axle.lastY-y)/dt:0
      axle.lastY=y
      const ridge=1-smooth(0,1.78,faultDistance(x,z))
      const gap=y+.27-meltHeight(heat-ruptureAt(x,z),ridge)
      if(gap>0){axle.gap=gap;continue}
      axle.wet=true
      // During the reveal prioritize the lanes ahead of the camera
      // over traffic behind it. Interpolate the contact within this tick.
      if(z-playerZ< -17||z-playerZ>(heat<1?6:17)||Math.abs(x)>13)continue
      const age=dt*(-gap)/(axle.gap-gap)
      const strength=Math.max(.44,Math.min(1.12,.55+.16*speed))
      impulse(x,z,strength,age)
      if(g&&offset<0)g.emit('axle',{pan:x/14,level:strength/(1+Math.abs(z-playerZ)*.14)})
    }
    if(!g)return
    if(g.land>lastLand && g.standing>=0 && g.standing<15)impulse(g.x,g.z,.51)
    lastLand=g.land
    if(g.mode==='dead'&&!lastDeath&&g.y<.4)impulse(g.x,g.z,1.32)
    lastDeath=g.mode==='dead'
  }
  function update(t, playerZ = 0, heat = 1, reflection = null, intro=3, g=null) {

    if(!axles.length)scene.traverse(registerVehicle)
    const dt=Math.max(0,t-time.value)
    wakes(dt,g,heat,playerZ)
    eruptionClock.value=heat<1?heat*REVEAL:Math.max(REVEAL,eruptionClock.value+dt)
    time.value = t
    runnerZ.value = playerZ
    conversion.value = heat
    const broken=asphalt.geometry.userData.brokenCount
    if(heat>=1)asphalt.geometry.setDrawRange(broken,12)
    else asphalt.geometry.setDrawRange(heat>0?0:broken+12,heat>0?broken+12:6)
    spray.visible = heat > .1
    if(heat<1)u.lamp.value=(lighting??=carLights(scene))()
    u.reflecting.value = !!reflection && heat < 1
    u.mirrorMap.value = u.reflecting.value ? reflection.map : null
    if (u.reflecting.value) u.mirror.value.copy(reflection.matrix)
  }
  return Object.assign(update,{surface,spray,pavement:asphalt.geometry})
}
