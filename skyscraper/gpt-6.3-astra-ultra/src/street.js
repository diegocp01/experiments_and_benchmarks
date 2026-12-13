import * as THREE from 'three'
import { canvasMap, lampSpriteMap } from './common.js'

const vector = (x, y, z) => new THREE.Vector3(x, y, z)
const top = vector(0, 1, 0)
const circle = 2 * Math.PI
const randomStream = seed => () => {
  seed = Math.imul(seed, 1664525) + 1013904223 >>> 0
  return seed / 4294967296
}
const box = new THREE.BoxGeometry()
const tube = new THREE.CylinderGeometry(1, 1, 1, 10)
const leafCluster = new THREE.IcosahedronGeometry(1, 0)
leafCluster.setAttribute('normal', leafCluster.attributes.position.clone())

// Pack small details into shared meshes. A per-vertex multiplier lets a few
// features (the LEDs, headlights and tail lights) glow independently of paint.
class Builder {
  positions = []
  normals = []
  colors = []
  lights = []
  indices = []

  shape(geometry, color, center, scale, rotation = new THREE.Quaternion(), light = 0) {
    const { position, normal } = geometry.attributes
    const base = this.positions.length / 3
    const p = vector()
    const c = new THREE.Color(color)
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).multiply(scale).applyQuaternion(rotation).add(center)
      this.positions.push(p.x, p.y, p.z)
      p.fromBufferAttribute(normal, i).divide(scale).normalize().applyQuaternion(rotation)
      this.normals.push(p.x, p.y, p.z)
      this.colors.push(c.r, c.g, c.b)
      this.lights.push(light)
    }
    const idx = geometry.index
    for (let i = 0; i < (idx?.count ?? position.count); i++) {
      this.indices.push(base + (idx ? idx.getX(i) : i))
    }
  }

  block(x, y, z, w, h, d, color, light = 0) {
    this.shape(box, color, vector(x, y, z), vector(w, h, d), undefined, light)
  }

  rod(a, b, radius, color, geometry = tube) {
    const delta = b.clone().sub(a)
    const rotation = new THREE.Quaternion().setFromUnitVectors(top, delta.clone().normalize())
    this.shape(geometry, color, a.clone().lerp(b, .5), vector(radius, delta.length(), radius), rotation)
  }

  face(points, color, normal = null) {
    const base = this.positions.length / 3
    const c = new THREE.Color(color)
    const n = normal || new THREE.Triangle(...points).getNormal(vector())
    for (const p of points) {
      this.positions.push(p.x, p.y, p.z)
      this.normals.push(n.x, n.y, n.z)
      this.colors.push(c.r, c.g, c.b)
      this.lights.push(0)
    }
    this.indices.push(base, base + 1, base + 2)
    if (points.length === 4) this.indices.push(base, base + 2, base + 3)
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('brightness', new THREE.Float32BufferAttribute(this.lights, 1))
    g.setIndex(this.indices)
    return g
  }
}

function solid(parent, geometry, material) {
  const obj = new THREE.Mesh(geometry, material)
  obj.castShadow = obj.receiveShadow = true
  parent.add(obj)
  return obj
}

let treeMaterial
function foliage() {
  if (treeMaterial) return treeMaterial
  const rand = randomStream(701)
  // A spray of elliptical leaves on each card produces fine, porous edges.
  // The trunk and denser inner branches sample the opaque centre pixel.
  const map = canvasMap(128, 128, ctx => {
    for (let i = 0; i < 62; i++) {
      const a = rand() * circle, r = Math.sqrt(rand()) * 51
      const value = Math.floor(188 + rand() * 67)
      ctx.fillStyle = 'rgb(' + [value,value,Math.round(value * .91)] + ')'
      ctx.beginPath()
      ctx.ellipse(64 + r * Math.cos(a), 64 + r * Math.sin(a), 7 + 9 * rand(), 3 + 4 * rand(), a, 0, circle)
      ctx.fill()
    }
    ctx.fillStyle = 'white'
    ctx.fillRect(55,55,18,18)
  })
  treeMaterial = new THREE.MeshStandardMaterial({
    map, alphaTest: .37, vertexColors: true, roughness: .92, side: THREE.DoubleSide
  })
  return treeMaterial
}
const branch = new THREE.CylinderGeometry(.55, 1, 1, 6)
const twigs = new THREE.CylinderGeometry(.27, 1, 1, 5)
const spraysPerCluster = 53

// Model a pruned street tree in a five metre reference frame. Cluster interiors
// hold the shadow, while overlapping sprays break up the silhouette.
export function addTree(parent, x, y, z, height = 5, seed = 1) {
  const rand = randomStream((seed + 17) * 193939)
  const b = new Builder()
  const cards = []
  const bark = 0x70604e
  const tone = [0x688344, 0x869644, 0x507941, 0x608445][Math.floor(rand() * 4)]
  const fork = vector(rand() * .17 - .085, 1.85, rand() * .16 - .08)
  b.rod(vector(0, 0, 0), fork, .117, bark, branch)
  const phase = rand() * circle
  for (let i = 0; i < 6; i++) {
    const angle = phase + i * 2.39996
    const radius = i === 5 ? .08 : .49 + rand() * .32
    const tip = vector(radius * Math.cos(angle), 2.57 + i * .16, radius * Math.sin(angle))
    b.rod(fork, tip, i === 5 ? .065 : .045, bark, branch)
    for (let j = -1; j <= 1; j++) {
      const dir = angle + j * .95
      const width = j === 0 ? 0 : .47 + rand() * .15
      const end = tip.clone().add(vector(Math.cos(dir) * width, .3 + rand() * .4 + (j === 0 ? .35 : 0), Math.sin(dir) * width))
      b.rod(tip, end, .028, bark, twigs)
      const radius = .54 + .27 * rand()
      const color = new THREE.Color(tone).multiplyScalar((.74 + rand() * .46) * (end.y - 1.7) / 2.4)
      b.shape(leafCluster, color.clone().multiplyScalar(.63), end, vector(radius * .68, radius * .82, radius * .68))
      cards.push(b.positions.length / 3)
      for (let k = 0; k < spraysPerCluster; k++) {
        const a = rand() * circle, h = rand() * 2 - 1, r = Math.sqrt(1 - h * h)
        const n = vector(r * Math.cos(a), h, r * Math.sin(a))
        const p = end.clone().addScaledVector(n, radius * (.63 + rand() * .18))
        const u = vector(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.16 + .16 * rand())
        const v = vector().crossVectors(n, u)
        const shade = color.clone().multiplyScalar((.82 + rand() * .65) * (1 + .27 * h))
        b.face([
          p.clone().add(u).addScaledVector(n, -.07), p.clone().add(v),
          p.clone().sub(u), p.clone().sub(v).addScaledVector(n, -.11)
        ], shade, n)
      }
    }
  }
  const geometry = b.geometry()
  const uv = new Float32Array(geometry.attributes.position.count * 2).fill(.5)
  for (const start of cards) for (let i = 0; i < spraysPerCluster; i++)
    uv.set([0,0,1,0,1,1,0,1], start * 2 + i * 8)
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  const mesh = solid(parent, geometry, foliage())
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(height / 5)
  return mesh
}

// Both roads share a compact atlas. Each strip runs along u in metres. The
// second strip turns north so its surface meets the first at the T junction.
const trees = [
  [-31.8, 22.7, 4.7], [-5.4, 22.72, 4.1], [17, 22.72, 5.2],
  [-23, 31.25, 4.2], [9.5, 31.25, 4.8],
  [26.96, -23, 5.5], [26.96, -5.5, 4.8], [26.96, 12.7, 5],
  [36, 4.4, 4.6]
]
const lamps = [
  [-30, 30.96, 0, -1], [-10.2, 30.96, 0, -1], [10, 23.04, 0, 1], [25, 30.96, 0, -1],
  [35.48, 16.3, -1, 0], [27.55, -.6, 1, 0], [35.48, -20, -1, 0]
]

function surface(parent, night) {
  const rand = randomStream(913)
  const canvas = document.createElement('canvas')
  const scale = 32
  canvas.width = 74 * scale
  canvas.height = 21 * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#52565c'
  ctx.fillRect(0, 0, 74, 21)

  function line(x, y, x2, y2, w, fill) {
    ctx.strokeStyle = fill
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  function radial(x, y, rx, ry, color, context = ctx) {
    context.save()
    context.translate(x, y)
    context.scale(rx, ry)
    const grad = context.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, color)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    context.fillStyle = grad
    context.fillRect(-1, -1, 2, 2)
    context.restore()
  }

  function manhole(u, v) {
    ctx.save()
    ctx.translate(u, v)
    ctx.rotate(.61)
    ctx.fillStyle = '#393d42'
    ctx.strokeStyle = '#73746f'
    ctx.lineWidth = .05
    ctx.beginPath()
    ctx.arc(0, 0, .42, 0, circle)
    ctx.fill()
    ctx.stroke()
    for (let j = -2; j <= 2; j++)
      line(-.25, j * .105, .25, j * .105, .045, '#5b5e60')
    ctx.restore()
  }

  for (let i = 0; i < 1250; i++) {
    radial(rand() * 74, rand() * 21, .2 + rand() * 2.4, .2 + rand() * .9, rand() > .47 ? '#21273632' : '#a2a1981c')
  }
  for (const [middle, limit] of [[5, 64], [15.5, 54]]) {
    for (const offset of [-2.53, -.95, .95, 2.53]) {
      for (let i = 0; i < 6; i++) {
        const track = middle + offset + .08 * Math.sin(i)
        line(0, track, limit, track, .1 + i * .097, '#10162508')
      }
    }
    for (const side of [-1, 1]) {
      const edge = middle + side * 3.51
      for (let j = 0; j < 8; j++) line(0, edge, limit, edge, .1 + j * .16, '#14192510')
      line(0, edge - .39 * side, limit, edge - .39 * side, .082, '#c9c8bcad')
      // Parallel center stripes and a row of retroreflective pavement markers.
      line(middle === 5 ? 0 : 3, middle + side * .108, middle === 5 ? 60.85 : 54, middle + side * .108, .109, '#dfac4e')
      for (let u = middle === 5 ? 1 : 5; u < limit - 2; u += 4) {
        ctx.fillStyle = '#ffe08d'
        ctx.fillRect(u, middle - .052, .091, .105)
      }
      for (let u = 6.8 + side * 2; u < limit - 2; u += 13.3) {
        const grate = edge - .24 * side
        ctx.fillStyle = '#32373b'
        ctx.fillRect(u - .37, grate - .17, .74, .34)
        for (let k = -3; k <= 3; k++)
          line(u + k * .095, grate - .14, u + k * .095, grate + .14, .043, '#707070')
      }
    }
    for (let u = 5; u < limit - 2; u += 20) manhole(u + 3.1, middle - .68)
  }
  // The crossing reaches the end of each sidewalk. Leave the intersection
  // proper unpainted except for the stop bar on the side street.
  ctx.fillStyle = '#e2e2d9'
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(61.75, 1.77 + .75 * i, 1.63, .39)
    ctx.fillRect(.2, 12.31 + .75 * i, 1.63, .39)
  }
  line(2.49, 12.36, 2.49, 15.48, .25, '#e4e2d8')
  line(65.05, 8.12, 74, 8.12, .082, '#c9c8bcad')
  // Resurfacing joints and worn, speckled paint.
  for (let i = 0; i < 185; i++) {
    let x = rand() * 74, y = rand() * 21
    const a = rand() * circle
    for (let j = 0; j < 6; j++) {
      const x2 = x + .15 * Math.cos(a) + .13 * (rand() - .5)
      const y2 = y + .15 * Math.sin(a) + .13 * (rand() - .5)
      line(x, y, x2, y2, .018 + rand() * .04, '#16172162')
      x = x2
      y = y2
    }
  }
  for (const [x, z] of [...trees, ...lamps]) {
    const u = z >= 22 ? x + 37 : 22 - z
    const v = z >= 22 ? z - 22 : x - 16
    radial(u, v, 1.6, 1.62, '#090e18a8')
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = (rand() + rand() - 1) * 23 - (pixels.data[i] > 150 && rand() < .2 ? 85 : 0)
    for (let j = 0; j < 3; j++) pixels.data[i + j] += value
  }
  ctx.putImageData(pixels, 0, 0)
  const glows = document.createElement('canvas')
  glows.width = 74 * 8
  glows.height = 21 * 8
  const glow = glows.getContext('2d')
  glow.scale(8, 8)
  glow.fillStyle = 'black'
  glow.fillRect(0, 0, 74, 21)
  for (const [x, z, dx, dz] of lamps) {
    const u = z >= 22 ? x + 37 : 22 - z
    const v = z >= 22 ? z - 22 + 2.3 * dz : x - 16 + 2.3 * dx
    glow.save()
    glow.beginPath()
    glow.rect(0, z >= 22 ? 0 : 10, 74, z >= 22 ? 10 : 11)
    glow.clip()
    radial(u, v, 5.8, 4.6, '#c39d6a', glow)
    glow.restore()
  }

  function texture(c) {
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.flipY = false
    tex.anisotropy = 4
    return tex
  }
  const road = new THREE.BufferGeometry()
  road.setAttribute('position', new THREE.Float32BufferAttribute([
    -37,.01,22, 37,.01,22, 37,.01,32, -37,.01,32,
    26,.01,22, 26,.01,-32, 37,.01,-32, 37,.01,22
  ], 3))
  road.setAttribute('uv', new THREE.Float32BufferAttribute([
    0,0, 1,0, 1,10/21, 0,10/21, 0,10/21, 54/74,10/21, 54/74,1, 0,1
  ], 2))
  road.setIndex([0,2,1, 0,3,2, 4,6,5, 4,7,6])
  road.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({
    map: texture(canvas), roughness: .79, emissiveMap: texture(glows), emissive: 0xffffff
  })
  const mesh = solid(parent, road, mat)
  mesh.castShadow = false
  mat.emissiveIntensity = night.value * .32
  return mat
}

// Clip moving traffic on the same vertical planes as the cutaway, including
// their shadows. A vehicle is progressively revealed as it enters the block.
function clipToBlock(shader) {
  shader.vertexShader = 'varying vec2 blockXZ;\n' + shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\nblockXZ = (modelMatrix * vec4(transformed, 1.)).xz;'
  )
  shader.fragmentShader = 'varying vec2 blockXZ;\n' + shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\nif (abs(blockXZ.x) > 37. || abs(blockXZ.y) > 32.) discard;'
  )
}

function litPaint(night, moving) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: moving ? .33 : .71, metalness: moving ? .35 : .15
  })
  material.onBeforeCompile = shader => {
    if (moving) clipToBlock(shader)
    shader.uniforms.night = night
    shader.vertexShader = 'attribute float brightness; varying float lit;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlit = brightness;'
    )
    shader.fragmentShader = 'uniform float night; varying float lit;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * lit * night;'
    )
  }
  material.customProgramCacheKey = () => 'street-lighting-' + moving
  return material
}

function sidewalks(parent, night) {
  const rand = randomStream(82)
  const b = new Builder()
  const graphite = 0x38414a, metal = 0x8b9291
  const glow = new THREE.SpriteMaterial({
    map: lampSpriteMap(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: 0xffcd8e, toneMapped: false
  })
  function walk(start, end, center, width, side, vertical = false) {
    const tile = (x, z, w, d, height, color) => {
      if (vertical) b.block(z, height / 2, x, d, height, w, color)
      else b.block(x, height / 2, z, w, height, d, color)
    }
    tile((start + end) / 2, center, end - start, width, .122, 0x74726b)
    const count = Math.ceil((end - start) / 1.38)
    const size = (end - start) / count
    for (let j = 0; j < count; j++) {
      const x = start + (j + .5) * size
      const color = new THREE.Color(0xb4b3aa).multiplyScalar(.88 + .23 * rand())
      tile(x, center - side * .10, size - .023, width - .22, .15, color)
      tile(x, center + side * (width / 2 - .096), size - .015, .185, .157, 0xcccbc1)
    }
  }
  walk(-37, -20.4, 22.75, 1.5, 1)
  walk(-10.6, 28, 22.75, 1.5, 1)
  walk(35, 37, 22.75, 1.5, 1)
  walk(-37, 37, 31.25, 1.5, -1)
  walk(-32, 22, 27, 2, 1, true)
  walk(-32, 22, 36, 2, -1, true)
  // Concrete delivery apron inset, level with the road.
  for (let i = 0; i < 6; i++) {
    b.block(-20.4 + (i + .5) * 9.8 / 6, .007, 22.75, 9.8 / 6 - .019, .014, 1.5, 0x8b8880)
  }

  for (const [i, [x, z, height]] of trees.entries()) {
    b.block(x, .162, z, 1.16, .038, 1.16, graphite)
    b.block(x, .19, z, 1.02, .034, 1.02, 0x493f2e)
    for (let k = 0; k < 18; k++) {
      const u = x + rand() * .91 - .455, v = z + rand() * .91 - .455
      b.shape(leafCluster, k % 3 ? 0x586c39 : 0x7d8e4b,
        vector(u, .2, v), vector(.11, .045 + rand() * .116, .106))
    }
    addTree(parent, x, .2, z, height, i + 70)
  }

  for (const [x, z, dx, dz] of lamps) {
    const p = (l, h) => vector(x + l * dx, h, z + l * dz)
    b.rod(p(0, .15), p(0, .34), .185, graphite)
    b.rod(p(0, .33), p(0, 1.08), .107, graphite)
    b.rod(p(0, 1.05), p(0, 5.18), .074, graphite)
    b.rod(p(0, 5.11), p(.22, 5.53), .057, graphite)
    b.rod(p(.21, 5.51), p(.54, 5.76), .054, graphite)
    b.rod(p(.52, 5.75), p(1.73, 5.84), .049, graphite)
    const head = p(1.95, 5.827)
    const w = dx ? .88 : .37, d = dz ? .88 : .37
    b.block(head.x, head.y, head.z, w, .125, d, graphite)
    b.block(head.x, 5.737, head.z, w * .85, .075, d * .85, 0xffe4ab, 5)
    const sprite = new THREE.Sprite(glow)
    sprite.scale.setScalar(2.7)
    sprite.position.copy(p(1.95, 5.675))
    parent.add(sprite)
  }

  // Hydrants, litter baskets, a stop sign and steel cycle hoops.
  for (const [x,z] of [[-18.4,31], [22.6,22.96], [35.61,-3.3]]) {
    const red = 0xb9331d
    b.rod(vector(x,.15,z),vector(x,.91,z),.113,red)
    b.rod(vector(x,.84,z),vector(x,.96,z),.135,red)
    b.rod(vector(x,.66,z-.193),vector(x,.66,z+.193),.078,red)
    b.rod(vector(x,.92,z),vector(x,1.02,z),.036,metal)
  }
  for (const [x,z] of [[-34.3,22.75],[19,31.28],[26.6,-12.1]]) {
    b.rod(vector(x,.15,z),vector(x,1.04,z),.246,graphite)
    b.rod(vector(x,1,z),vector(x,1.07,z),.26,metal)
    b.rod(vector(x,1.06,z),vector(x,1.08,z),.214,0x17232a)
  }
  const stop = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, Math.PI / 8)
  b.rod(vector(27.5,.15,18.9),vector(27.5,2.93,18.9),.044,metal)
  b.rod(vector(27.5,2.65,18.8),vector(27.5,2.65,18.847),.405,0xe1e1db,stop)
  b.rod(vector(27.5,2.65,18.78),vector(27.5,2.65,18.81),.36,0xb3281b,stop)
  for (const x of [1.7,2.65,3.6]) {
    b.rod(vector(x,.15,31.6),vector(x,.86,31.6),.033,metal)
    b.rod(vector(x,.15,30.96),vector(x,.86,30.96),.033,metal)
    b.rod(vector(x,.85,31.6),vector(x,.85,30.96),.033,metal)
  }
  solid(parent, b.geometry(), litPaint(night, false))
  return glow
}

function automobile(color, wagon = false, taxi = false) {
  const b = new Builder()
  const glass = 0x223846, chrome = 0xaab3b8, rubber = 0x191d22
  // Each cross-section is perpendicular to local +X (direction of travel).
  function shell(sections, paint) {
    const rings = sections.map(([x, lo, hi, w, roof]) => [
      vector(x,lo,-w*.89), vector(x,lo+.1,-w), vector(x,hi-.106,-w), vector(x,hi,-roof),
      vector(x,hi,roof), vector(x,hi-.106,w), vector(x,lo+.1,w), vector(x,lo,w*.89)
    ])
    const last = rings.length - 1
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      const a = rings[0], z = rings[last]
      b.face([a[j], vector(a[j].x,(a[0].y+a[3].y)/2,0), a[k]], paint)
      b.face([z[k], vector(z[k].x,(z[0].y+z[3].y)/2,0), z[j]], paint)
      for (let i = 1; i <= last; i++) {
        const p = rings[i-1], q = rings[i]
        b.face([p[j], p[k], q[k], q[j]], paint)
      }
    }
  }
  shell([
    [-2.18,.25,.87,.784,.72],[-1.95,.2,1,.908,.829],
    [-.48,.2,.982,.92,.84],[1.4,.2,.929,.906,.82],
    [1.94,.21,.859,.88,.788],[2.17,.26,.724,.786,.716]
  ], color)
  const back = wagon ? -1.7 : -.97, h = wagon ? 1.625 : 1.46
  shell([
    [-1.9,.83,1.045,.802,.786],[back,.84,h,.81,.687],
    [.31,.84,h,.799,.683],[1.18,.78,1.002,.786,.739]
  ], glass)
  b.block((back + .35) / 2,h+.006,0,.35-back,.062,1.39,color)
  for (const sign of [-1, 1]) {
    b.rod(vector(-1.924,1.01,sign*.78),vector(back,h,sign*.687),.057,color)
    b.rod(vector(.3,h,sign*.684),vector(1.184,.969,sign*.784),.052,color)
    b.rod(vector(-.38,.93,sign*.822),vector(-.388,h,sign*.691),.054,rubber)
    b.block(-.334,.953,sign*.836,2.995,.036,.045,chrome)
    b.block(.866,1.054,sign*.904,.19,.108,.241,color)
    for (const x of [-1.368, 1.364]) {
      b.rod(vector(x,.34,sign*.737), vector(x,.34,sign*.949), .328, rubber)
      b.rod(vector(x,.34,sign*.95), vector(x,.34,sign*.961), .211, chrome)
      b.rod(vector(x,.34,sign*.96), vector(x,.34,sign*.969), .117, 0x596470)
    }
    b.block(2.119,.606,.604*sign,.126,.162,.359,0xe6f5ff,4)
    b.block(-2.15,.684,.62*sign,.095,.194,.318,0xe72c12,2)
  }
  b.block(2.153,.489,0,.069,.246,.804,rubber)
  b.block(-2.189,.465,0,.027,.143,.414,0xe5dfc8)
  if (taxi) {
    b.block(-.217,h+.091,0,.568,.146,.592,rubber)
    b.block(-.217,h+.123,0,.454,.168,.518,0xffdf87,1.2)
  }
  return b.geometry()
}

// Timed opposing flows. Vehicles enter the intersection in an order which
// leaves the left turn clear. For a turn, decelerate for the last several
// metres, traverse a quarter circle at constant speed, then accelerate again.
function route(kind, elapsed, speed) {
  if (kind === 'east' || kind === 'west') {
    const sign = kind === 'east' ? 1 : -1
    return [(speed * elapsed - 40) * sign, 27 + 1.65 * sign, sign === 1 ? 0 : Math.PI]
  }
  const north = kind === 'north'
  const radius = north ? 6 : 3.76, initial = north ? 67.15 : 56.59
  const slow = north ? 9.2 : 6.9, brake = .74, acceleration = (speed - slow) / brake
  const begin = (initial - (speed + slow) * brake / 2) / speed
  const turn = begin + brake, end = turn + Math.PI / 2 * radius / slow
  if (elapsed < turn) {
    const d = elapsed * speed - .5 * acceleration * Math.max(0,elapsed - begin)**2
    return north ? [d - 40, 28.65, 0] : [29.85, d - 35, -Math.PI/2]
  }
  if (elapsed < end) {
    const a = (elapsed - turn) * slow / radius
    if (north) return [27.15 + radius*Math.sin(a), 22.65 + radius*Math.cos(a), a]
    return [26.09 + radius*Math.cos(a), 21.59 + radius*Math.sin(a), -Math.PI/2 - a]
  }
  const dt = elapsed - end, d = Math.min(brake, dt)
  const s = d * slow + .5 * acceleration * d*d + Math.max(0,dt-brake) * speed
  return north ? [33.15, 22.65-s, Math.PI/2] : [26.09-s, 25.35, Math.PI]
}

function traffic(parent, night) {
  const paint = litPaint(night, true)
  const depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking})
  depth.onBeforeCompile = clipToBlock
  const styles = [
    automobile(0xc3c7c6), automobile(0xe9ece7,true), automobile(0x202934),
    automobile(0x46617b,true), automobile(0xf3ad11,false,true), automobile(0xa22924)
  ]
  const occlusion = new THREE.MeshBasicMaterial({
    color: 0x060a11, map: lampSpriteMap(), transparent: true, opacity: .91, depthWrite: false
  })
  occlusion.onBeforeCompile = clipToBlock
  const footprint = new THREE.PlaneGeometry(8.5,4.1).rotateX(-Math.PI/2)
  const beams = new THREE.MeshBasicMaterial({
    map: canvasMap(256,128,ctx=>{
      for (const sign of [-1,1]) {
        const y = 64 + sign * 14
        for (const [x,rx,ry,color] of [[31,24,10,'#f84417'],[176,79,23,'#bacede']]) {
          ctx.save()
          ctx.translate(x,y)
          ctx.scale(rx,ry)
          const g = ctx.createRadialGradient(0,0,0,0,0,1)
          g.addColorStop(0,color)
          g.addColorStop(1,'transparent')
          ctx.fillStyle = g
          ctx.fillRect(-1,-1,2,2)
          ctx.restore()
        }
      }
    }),
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
  })
  beams.onBeforeCompile = clipToBlock
  const lightPool = new THREE.PlaneGeometry(12,5.6).rotateX(-Math.PI/2)
  const queue = []
  function start(time, kind, speed, style) {
    const obj = solid(parent, styles[style % styles.length], paint)
    obj.customDepthMaterial = depth
    const contact = new THREE.Mesh(footprint, occlusion)
    contact.position.y = .013
    obj.add(contact)
    const patch = new THREE.Mesh(lightPool,beams)
    patch.position.set(1.97,.014,0)
    obj.add(patch)
    queue.push({obj,patch,time,kind,speed})
  }

  for (let i = 0; i < 6; i++) {
    const t = 12.25 + i * 8
    start(t, 'east', 16 + i % 3, 2 * i + 1)
    start(t + .26, 'west', 18, i + 4)
    if (i < 5) {
      if (i % 2 === 0) start(t + 1.77, 'west', 18, i)
      start(t + .16, 'south', 17, i + 2)
      start(t + 1.73, 'north', 17, i + 5)
      if (i !== 3) start(t + 3.24, 'east', 17.5, i + 4)
    } else {
      start(t + 2.5, 'west', 17, 1)
    }
  }
  return t => {
    beams.opacity = .4 * night.value
    for (const {obj,patch,time,kind,speed} of queue) {
      const elapsed = t - time
      if (elapsed < 0 || elapsed > 10) {
        obj.visible = false
        continue
      }
      const [x,z,a] = route(kind, elapsed, speed)
      obj.visible = Math.abs(x) < 39.6 && Math.abs(z) < 34.6
      if (obj.visible) {
        patch.visible = night.value > .01
        obj.position.set(x,.01,z)
        obj.rotation.y = a
      }
    }
  }
}

export function createStreet(scene) {
  const street = new THREE.Group()
  street.name = 'Streets and traffic'
  scene.add(street)
  const night = {value:0}
  const road = surface(street, night)
  const halos = sidewalks(street, night)
  const drive = traffic(street, night)
  const update = (t, darkness) => {
    night.value = darkness
    road.emissiveIntensity = darkness * .32
    halos.opacity = .63 * darkness
    drive(t)
  }
  update(0,0)
  return update
}
