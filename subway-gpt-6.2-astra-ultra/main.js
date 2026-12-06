import * as T from 'three'
import { kit, batch } from './kit.js'
import { lens } from './lens.js'
import { illuminate } from './lighting.js'
import { buildStation } from './station.js'
import { buildCity } from './city.js'
import { buildCrowds } from './crowds.js'
import { buildStreet } from './street.js'
import { buildTrains } from './trains.js'
import { buildTracks } from './tracks.js'
import { buildTicket } from './ticket.js'
import { buildStrata } from './strata.js'

const canvas = document.querySelector('#scene')
const status = document.querySelector('#status')
const controls = document.querySelector('#controls')
const playButton = document.querySelector('#play')
const fullButton = document.querySelector('#full')
const clamp = T.MathUtils.clamp

// Retain a sparse sample of the outer silhouette for framing at any angle.
function silhouette(scene) {
  scene.updateMatrixWorld()
  const cells = new Map()
  const p = new T.Vector3()
  for (const o of scene.children) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.dynamic) continue
    const a = o.geometry.getAttribute('position')
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld)
      const key = Math.round(p.x) * 1000 + Math.round(p.z)
      const cell = cells.get(key)
      if (!cell) cells.set(key, [p.clone(), p.clone()])
      else if (p.y < cell[0].y) cell[0].copy(p)
      else if (p.y > cell[1].y) cell[1].copy(p)
    }
  }
  return [...cells.values()].flat()
}

function start() {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false })
  renderer.localClippingEnabled = true
  renderer.setClearColor(0, 0)
  renderer.info.autoReset = false
  const post = lens(renderer)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 30, 220)
  const ctx = kit(scene)
  buildCity(ctx)
  buildStreet(ctx)
  buildStation(ctx)
  buildTicket(ctx)
  buildStrata(ctx)
  buildTracks(ctx)
  buildTrains(ctx)
  buildCrowds(ctx)
  batch(scene)
  illuminate(ctx)
  const outline = silhouette(scene)
  const home = { yaw: 0.59, tilt: 0.345, zoom: 1, x: 0, y: 0 }
  const target = { ...home },
    orbit = { ...home }
  let time = 4.65,
    paused = false,
    idle = 6,
    hintTime = 5,
    lastFrame,
    dirty = true
  const pointers = new Map()
  function wake() {
    hintTime = 3.2
    controls.classList.add('show')
  }
  function touch() {
    idle = 0
    dirty = true
    wake()
  }
  function zoom(factor, x = innerWidth / 2, y = innerHeight / 2) {
    const old = target.zoom
    const next = clamp(old * factor, 0.67, 7)
    const change = 1 / old - 1 / next
    const limit = Math.max(0, 1 - 1 / next)
    target.x = clamp(target.x + change * ((2 * x) / innerWidth - 1), -limit, limit)
    target.y = clamp(target.y + change * (1 - (2 * y) / innerHeight), -limit, limit)
    target.zoom = next
    touch()
  }
  function pause() {
    paused = !paused
    const label = paused ? 'Play' : 'Pause'
    playButton.setAttribute('aria-label', label)
    playButton.title = label + ' (Space)'
    playButton.querySelector('path').setAttribute('d', paused ? 'M6 4L15 10L6 16Z' : 'M7 4v12M13 4v12')
    playButton.blur()
    wake()
  }
  function reset() {
    const turns = Math.round((orbit.yaw - home.yaw) / (Math.PI * 2))
    Object.assign(target, home)
    target.yaw += turns * Math.PI * 2
    touch()
  }
  function fullscreen() {
    const op = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    op?.catch(() => {})
    fullButton.blur()
  }
  if (!document.fullscreenEnabled) fullButton.hidden = true
  fullButton.onclick = fullscreen
  playButton.onclick = pause
  document.querySelector('#reset').onclick = (e) => {
    reset()
    e.currentTarget.blur()
  }
  canvas.ondblclick = reset
  if (matchMedia('(pointer:coarse)').matches)
    document.querySelector('#hint').textContent = 'Drag to orbit · Pinch to zoom'
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      if (!e.repeat) pause()
    }
    if (e.key.toLowerCase() === 'r') reset()
    if (e.key.toLowerCase() === 'f') fullscreen()
    if (e.key === '+' || e.key === '=') zoom(1.18)
    if (e.key === '-') zoom(1 / 1.18)
  })
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    touch()
  }
  function release(e) {
    if (pointers.delete(e.pointerId)) touch()
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
  canvas.onpointermove = (e) => {
    const point = pointers.get(e.pointerId)
    if (!point) {
      wake()
      return
    }
    const [x, y] = point
    point[0] = e.clientX
    point[1] = e.clientY
    if (pointers.size === 1) {
      const speed = 4.5 / (Math.min(innerWidth, innerHeight) * Math.sqrt(target.zoom))
      target.yaw -= (point[0] - x) * speed
      target.tilt = clamp(target.tilt + (point[1] - y) * speed * 0.65, -0.13, 1.42)
    } else {
      const other = [...pointers.values()].find((value) => value !== point)
      const distance = (a, b) => Math.max(10, Math.hypot(a - other[0], b - other[1]))
      zoom(distance(...point) / distance(x, y), (other[0] + x) / 2, (other[1] + y) / 2)
    }
    touch()
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const delta = e.deltaY * (e.deltaMode ? 16 : 1)
      zoom(Math.exp(-clamp(delta * (e.ctrlKey ? 0.009 : 0.0016), -0.35, 0.35)), e.clientX, e.clientY)
    },
    { passive: false }
  )

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3650000 / (innerWidth * innerHeight)))
    const w = Math.round(innerWidth * dpr),
      h = Math.round(innerHeight * dpr)
    renderer.setSize(w, h, false)
    post.resize(w, h)
    camera.aspect = w / h
    dirty = true
  }
  addEventListener('resize', resize)
  resize()
  const p = new T.Vector3()
  function frame() {
    const { tilt, yaw, zoom, x, y } = orbit
    camera.position.setFromSphericalCoords(115, Math.PI / 2 - tilt, yaw)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    let left = 1,
      right = -1,
      top = -1,
      bottom = 1
    for (const point of outline) {
      p.copy(point).applyMatrix4(camera.matrixWorldInverse)
      const u = -p.x / p.z,
        v = -p.y / p.z
      left = Math.min(u, left)
      right = Math.max(u, right)
      bottom = Math.min(v, bottom)
      top = Math.max(v, top)
    }
    const size = 0.542 * Math.max(top - bottom, (right - left) / camera.aspect)
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(size / zoom))
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = zoom * ((left + right) / (2 * size * camera.aspect) + x)
    camera.projectionMatrix.elements[9] = zoom * ((bottom + top) / (2 * size) + y)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    for (const update of ctx.updates) update(time)
    renderer.info.reset()
    post.render(scene, camera)
  }
  function render(now) {
    const dt = lastFrame ? Math.min((now - lastFrame) * 0.001, 0.16) : 0
    lastFrame = now
    if (hintTime > 0 && (hintTime -= dt) <= 0) controls.classList.remove('show')
    if (!paused) {
      time = (time + dt) % 120
      if (!pointers.size) idle += dt
      const speed = T.MathUtils.smoothstep(idle, 4, 6) / Math.sqrt(Math.max(1, target.zoom))
      const previous = target.yaw
      target.yaw -= ((dt * Math.PI) / 120) * speed
      // Dip beneath the rear overhang, then rise on the shopfront side.
      target.tilt = clamp(target.tilt + 0.07 * (Math.cos(target.yaw) - Math.cos(previous)), -0.13, 1.42)
    }
    const damp = 1 - Math.exp(-12 * dt)
    for (const k in target) {
      const diff = target[k] - orbit[k]
      if (Math.abs(diff) > 0.00001) dirty = true
      orbit[k] += diff * damp
    }
    if (dirty || !paused) frame()
    dirty = false
    requestAnimationFrame(render)
  }
  if (location.hash === '#inspect') {
    window.inspectScene = (t, view = {}) => {
      paused = true
      time = t
      Object.assign(target, home, view)
      Object.assign(orbit, target)
      controls.classList.remove('show')
      frame()
      return { ...renderer.info.render }
    }
    window.readScene = () => ({ time, orbit, idle, paused })
  }
  frame()
  status.hidden = true
  controls.classList.add('show')
  document.addEventListener('visibilitychange', () => {
    lastFrame = undefined
  })
  requestAnimationFrame(render)
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      start()
    } catch (error) {
      status.textContent =
        'Could not start Mercer Street. This scene needs a WebGL 2 browser with graphics acceleration.'
      console.error(error)
    }
  })
)
