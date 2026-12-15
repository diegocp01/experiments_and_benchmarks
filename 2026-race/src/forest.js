import * as T from 'three'
import { pt, path, rng } from './track'

// One atlas for the entire circuit. Small irregular sprays of leaves are painted
// once at each brightness, then layered along the branches from back to front.
const tau = Math.PI * 2
const tileSize = 512
const clamp = x => Math.max(0, Math.min(1, x))
function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function leafBrushes(rand) {
  return Array.from({length: 18}, (_, step) => {
    const c = canvas(88, 88), g = c.getContext('2d')
    const tones = Array.from({length: 24}, (_, i) => {
      const t = i / 23
      return `rgb(${Math.round(14+136*t*t)},${Math.round(29+123*t**1.4)},${Math.round(24+40*t)})`
    })
    for (let i = 0; i < 26; i++) {
      const a = rand()*tau, d = 29*Math.sqrt(rand())
      const x = d*Math.cos(a), y = d*Math.sin(a)
      const light = step/18 - (x*.5+y)*.009 + (rand()-.5)*.24
      for (let j = 0; j < 40; j++) {
        const angle = rand()*tau, radius = rand()*12
        const lum = clamp(light + (rand()-.55)*.44)
        g.fillStyle = tones[Math.round(lum*23)]
        g.beginPath()
        g.ellipse(44+x+radius*Math.cos(angle),44+y+radius*Math.sin(angle),
          1+rand()*2.8,.8+rand()*1.3,angle,0,tau)
        g.fill()
      }
    }
    return c
  })
}

function paintTree(g, id, brushes, rand) {
  const cypress = id>=9, umbrella = id>=6 && id<9
  const lean = (rand()-.5)*46, fork = cypress ? 348 : umbrella ? 233+rand()*54 : 311+rand()*105
  const sprays = []
  // A dark bark core, one rim of sunlight and thin forked limbs.
  function limb(x,y,u,v,w,end) {
    const elbow = x+(u-x)*.4+(rand()-.5)*w*1.1
    const mid = y+(v-y)*(.48+rand()*.2)
    g.fillStyle='#372f21'
    g.beginPath()
    g.moveTo(x-w,y)
    g.quadraticCurveTo(elbow-w*.76,mid,u-end,v)
    g.lineTo(u+end,v)
    g.quadraticCurveTo(elbow+w*.76,mid,x+w,y)
    g.fill()
    g.lineWidth = Math.max(.55,w*.32)
    g.strokeStyle='#876f45'
    g.beginPath()
    g.moveTo(x-w*.77,y)
    g.quadraticCurveTo(elbow-w*.6,mid,u-end*.8,v)
    g.stroke()
  }
  const trunk = cypress ? 26 : 8+rand()*5
  limb(256,513,256+lean,fork,trunk,trunk*.58)
  function crown(x,y,w,h,light,depth) {
    for(let i=0;i<18;i++){
      const angle = rand()*tau, r=Math.sqrt(rand())*.75
      const u = r*Math.cos(angle), v = r*Math.sin(angle)
      const s = (.46+rand()*.53)*(1-r*.14)
      sprays.push({
        x:x+u*w, y:y+v*h, w:w*s, h:h*s,
        l:clamp(light-(u*.14+v*.23)+(rand()-.5)*.24),
        depth:depth+rand()*.34-v*.15
      })
    }
  }
  if (cypress) {
    const base = 420+rand()*61, full = 141+rand()*34
    for (let i=0;i<72;i++) {
      const u = (i+.5)/72, y = base-(base-39)*u
      const spread = Math.pow(Math.sin((u*.84+.16)*Math.PI),.65)*(1-.47*u)
      const side = Math.sin(i*2.4)
      const x = 256+lean*u+spread*full*side+(rand()-.5)*18
      const w = (51+rand()*47)*(.36+spread*.69)
      crown(x,y,w,w*(.44+rand()*.35),.19+u*.18-side*.14,Math.cos(i*2.4)*.56)
    }
  } else {
    const center = umbrella ? 155 : 207+(id%3)*18
    const rx = 143+rand()*22, ry = umbrella ? 56 : 118+rand()*20
    for (let i=0;i<17;i++) {
      const angle=i*2.4, x = Math.sin(angle), depth = Math.cos(angle)
      const w = .38+.62*rand(), v = -.95+1.68*rand()
      const cx = 256+rx*x*w*Math.sqrt(1-v*v), cy = center+ry*v
      const ax = (cx+256+lean)*.5, ay = fork+(cy-fork)*.6
      limb(256+lean,fork+rand()*12,ax,ay,3+rand()*3.2,2)
      for(let j=0;j<4;j++) {
        const a = tau*(j+rand())/4
        const bx = cx + Math.cos(a)*(19+rand()*30)
        const by = cy + Math.sin(a)*(umbrella?18:32)*rand()
        const sx = (bx-256)/205, sy = (by-center)/ry
        limb(ax,ay,bx,by,2.6,.6)
        const size = Math.min(43+rand()*44,(244-Math.abs(bx-256))*.95)
        const h = Math.min(size*(umbrella ? .49 : .87), (by-10)*.87)
        const light = (umbrella ? .37 : .48) - .12*sx - .19*sy + (rand()-.5)*.2
        crown(bx,by,size,h,light,depth*w*.52+rand()*.16)
      }
    }
    // Upward growth closes the center with an irregular sunlit ridge.
    for (let i=0;i<9;i++) {
      const x=(i-4)/4
      const y=80+x*x*(umbrella ? 36 : 88)+rand()*21
      crown(256+x*145+lean,y,60,umbrella ? 39 : 64,.66-x*.11+rand()*.12,-.45+rand()*.45)
    }
  }
  sprays.sort((a,b)=>a.depth-b.depth)
  for(const {x,y,w,h,l} of sprays)
    g.drawImage(brushes[Math.round(l*(brushes.length-1))],x-w/2,y-h/2,w,h)
}

function treeAtlas() {
  const c=canvas(tileSize*4,tileSize*3), g=c.getContext('2d'), rand=rng(89313)
  const brushes=leafBrushes(rand)
  for(let i=0;i<12;i++) {
    g.save()
    g.translate(i%4*tileSize,Math.floor(i/4)*tileSize)
    g.beginPath()
    // Transparent gutters prevent neighboring trunks leaking into distant crowns.
    g.rect(6,6,tileSize-12,tileSize-16)
    g.clip()
    paintTree(g,i,brushes,rand)
    g.restore()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

function groundShade() {
  const c = canvas(128,128), g = c.getContext('2d')
  const falloff = g.createRadialGradient(64,64,0,64,64,63)
  for (const [u,a] of [[0,.68],[.47,.49],[.75,.29],[1,0]])
    falloff.addColorStop(u,`rgba(20,29,33,${a})`)
  g.fillStyle=falloff
  g.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}

function crossedPlanes(count) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.5,0,0, .5,0,0, .5,1,0, -.5,1,0,
    0,0,.5, 0,0,-.5, 0,1,-.5, 0,1,.5
  ],3))
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2))
  geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
  geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(count*2),2))
  return geo
}

export function forest() {
  const group = new T.Group(), rand=rng(9553)
  group.name='Mediterranean woodland'
  const material = new T.MeshBasicMaterial({
    map:treeAtlas(),side:T.DoubleSide,alphaTest:.39
  })
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 cell;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv = (cell + .01 + .98*vMapUv) / vec2(4., 3.);'
    )
  }
  const shade = new T.MeshBasicMaterial({
    map:groundShade(),transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2
  })
  const floorPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  // Four independent sectors keep draw calls low while culling the far end.
  const sectors = [[],[],[],[]]
  for (const side of [-1,1]) {
    let s=-300
    while(s<3820) {
      const end=Math.min(s+65+rand()*174,3820)
      const avenue=rand()<.25, stonePines=rand()<.36
      for(let row=0;row<4;row++) {
        const cypress = row===0 && avenue
        const start=s+rand()*21
        const depth=39+row*13+rand()*3
        const spacing = cypress ? 5+rand()*1.9 : 6+rand()*3.6
        const height = 11+rand()*8
        for(let at=start;at<end;at+=spacing*(cypress?1:.7+rand()*.65)) {
          if (!cypress && rand()<.105) continue
          const pine = !cypress && rand()<(stonePines?.76:.14)
          const id = cypress ? 9+Math.floor(rand()*3) : pine ? 6+Math.floor(rand()*3) : Math.floor(rand()*6)
          const lateral=side*(depth+(rand()-.5)*(cypress?1.2:12))
          const h=Math.max(8,Math.min(23,height+(rand()-.5)*(cypress?4:12)+(pine?2:0)))
          const w=h*(cypress?.18+rand()*.075:pine?.74+rand()*.32:.69+rand()*.44)
          const bucket=Math.floor((at+300)/1030)
          sectors[bucket].push({at,lateral,h,w,id})
        }
      }
      s=end+16+rand()**2*103
    }
  }
  const obj = new T.Object3D(), tint = new T.Color()
  const shadowYaw = Math.atan2(-.51,.83)
  for (const entries of sectors) {
    const n=entries.length, geo=crossedPlanes(n)
    const trees=new T.InstancedMesh(geo,material,n)
    const shadows=new T.InstancedMesh(floorPlane,shade,n)
    entries.forEach(({at,lateral,h,w,id},i)=>{
      const p=path(at)
      obj.position.copy(pt(at,lateral,-1))
      // The left edges of both crossed cards carry the baked leaf highlights.
      // Rotate within their common sun-facing quadrant.
      obj.rotation.set(0,shadowYaw+Math.PI+rand()*Math.PI*.5,0)
      obj.scale.set(w,h,w)
      obj.updateMatrix()
      trees.setMatrixAt(i,obj.matrix)
      geo.attributes.cell.setXY(i,id%4,2-Math.floor(id/4))
      const bright=.65+rand()*.63
      tint.setRGB(bright*(.82+rand()*.42),bright,bright*(.81+rand()*.35))
      trees.setColorAt(i,tint)
      obj.rotation.set(p.pitch,p.yaw,0,'YXZ')
      obj.rotateY(shadowYaw-p.yaw)
      obj.position.y+=.956
      obj.translateZ(h*.29)
      obj.scale.set(w*1.24,1,w*1.18+h*.71)
      obj.updateMatrix()
      shadows.setMatrixAt(i,obj.matrix)
    })
    group.add(trees,shadows)
  }
  return group
}
