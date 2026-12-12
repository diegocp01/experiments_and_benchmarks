import { uniforms, V, cos, sin, clamp, mix, smooth } from './world.js'
import { camera, pickPoint, focusDistance } from './render.js'
import { poseAt } from './path.js'
import { tourAt } from './tour.js'
const canvas = document.querySelector('canvas')
const homeDistance = (aspect = camera.aspect) => Math.max(149, 220 / aspect)
const roomFactor = (aspect = camera.aspect) => Math.max(1, 1.38 / aspect)
const homeAngle = -0.34,
  homeElev = 0.394
const state = { a: homeAngle, e: homeElev, d: 0, p: V(0, 6.5, 0) }
const dest = { ...state, p: state.p.clone() }
const pointers = new Map()
let opening = 0,
  last = 0,
  rate = 0,
  tap = 0,
  initial,
  pinch,
  vel = 0,
  turning = true,
  base = homeAngle,
  zoomAnchor,
  zoomTime = 0
// The silhouette changes substantially on a diagonal or as the tall rear
// wing swings into the foreground. Fit those extrema during the wide orbit.
const silhouette = [
  [0, 39.68, -15.55],
  [40, 35.4, 24],
  [0, 31.4, -31]
]
for (const s of [-1, 1]) {
  for (const u of [-1, 1]) silhouette.push([s * 48.4, -6.4, u * 31.25], [s * 46.9, -6.4, u * 33])
  silhouette.push([s * 33.54, 33.83, -10.32], [s * 21.9, 34.5, -16.3], [s * 12.7, 35.4, -17.18])
}
function framedDistance() {
  const { p, d, e, a } = state
  const home = homeDistance()
  const weight = smooth(home * 0.66, home, d) * (1 - smooth(0, 12, Math.hypot(p.x, p.y - 6.5, p.z)))
  if (weight < 0.001) return d
  const sa = sin(a),
    ca = cos(a),
    se = sin(e),
    ce = cos(e)
  const t = Math.tan((camera.fov * Math.PI) / 360)
  let required = home
  for (let [x, y, z] of silhouette) {
    x -= p.x
    y -= p.y
    z -= p.z
    const f = sa * x + ca * z
    const h = Math.abs(ca * x - sa * z) / (camera.aspect * 0.932)
    const v = Math.abs(ce * y - se * f) / 0.921
    required = Math.max(required, ce * f + se * y + Math.max(h, v) / t)
  }
  return d + weight * (required - home)
}
let follow = false,
  touring = false,
  revision = 0
export const moving = () => {
  last = performance.now()
  rate = 0
  follow = false
  touring = false
  revision++
}
export async function performanceView(sound, tour = false) {
  if (follow && touring === tour) {
    home()
    return
  }
  home()
  const ticket = revision
  const ready = await sound.restart(() => revision === ticket)
  if (!ready || revision !== ticket) return
  follow = true
  touring = tour
}
export function home(now = false) {
  opening = 0
  dest.p.set(0, 6.5, 0)
  dest.a = state.a + Math.atan2(sin(homeAngle - state.a), cos(homeAngle - state.a))
  dest.e = homeElev
  dest.d = homeDistance()
  base = dest.a
  if (now) pose(dest.a, dest.e, dest.d, dest.p.toArray())
  vel = 0
  moving()
}
export function pose(a, e, d, p) {
  for (let s of [state, dest]) {
    s.a = a
    s.d = d
    s.e = e
    s.p.set(...p)
  }
  base = a
  apply()
}
function apply() {
  focusDistance.value = state.d
  uniforms.stage.value = 1 - (1 - smooth(21, 41, state.d)) * (1 - smooth(-4, -1.1, state.p.z))
  const near = state.d > 85 ? Math.max(0.16, state.d * 0.007) : 0.092
  const far = Math.max(290, state.d + 158)
  if (camera.near !== near || camera.far !== far) {
    camera.near = near
    camera.far = far
    camera.updateProjectionMatrix()
  }
  camera.position
    .set(sin(state.a) * cos(state.e), sin(state.e), cos(state.a) * cos(state.e))
    .multiplyScalar(framedDistance())
    .add(state.p)
  camera.lookAt(state.p)
  camera.updateMatrixWorld()
}
// A mobile orientation change or a split view should leave the visitor
// looking at the same subject. Adjust the current and pending zoom together.
export function reframe(previousAspect) {
  if (follow) return
  const wideRatio = homeDistance() / homeDistance(previousAspect)
  const roomRatio = roomFactor() / roomFactor(previousAspect)
  for (const view of [state, dest]) {
    const wide = smooth(0.44, 0.77, view.d / homeDistance(previousAspect))
    view.d = clamp(view.d * mix(roomRatio, wideRatio, wide), 3.2, homeDistance() * 1.37)
  }
  zoomTime = 0
  const landscape = camera.aspect > 1
  if (landscape !== previousAspect > 1) {
    initial = null
    pinch = null
    pointers.clear()
    vel = 0
    tap = 0
  } else if (pinch) startPinch()
  apply()
}
export function update(dt, playhead) {
  if (follow) {
    const path = touring ? tourAt : poseAt
    const [a, e, d, p, section = 0] = path(playhead, camera.aspect)
    opening = Number(section > 0.5)
    uniforms.section.value = section
    pose(a, e, d, p)
    return
  }
  const t = performance.now()
  const f = 1 - Math.exp(-dt * (pointers.size ? 23 : 7.9))
  if (!pointers.size && turning && t - last > 6200) {
    rate = mix(rate, 1, dt * 0.86)
    if (state.d > homeDistance() * 0.62) dest.a += rate * dt * 0.0098
    else dest.a = base + 0.23 * sin((t - last - 6200) * 0.000105) * rate
  }
  if (!pointers.size && Math.abs(vel) > 0.0001) {
    dest.a += vel * dt
    vel *= Math.exp(-dt * 7)
    base = dest.a
  }
  uniforms.section.value = mix(uniforms.section.value, opening, 1 - Math.exp(-dt * 5.8))
  state.p.lerp(dest.p, f)
  for (const key of ['a', 'e', 'd']) state[key] = mix(state[key], dest[key], f)
  apply()
}
function zoom(scale, x, y) {
  moving()
  const now = performance.now()
  if (now - zoomTime > 175) zoomAnchor = pickPoint(x, y)
  zoomTime = now
  adjustZoom(scale, zoomAnchor)
}
function adjustZoom(scale, point, origin = null) {
  const before = dest.d
  dest.d = clamp(before * scale, 3.2, homeDistance() * 1.37)
  if (dest.d < before && point) {
    const dist = origin ? origin.depth : camera.position.distanceTo(point)
    const f = clamp((1 - dest.d / before) * 1.22)
    dest.p.lerp(point, Math.min(1, f * (origin ? 1.085 : 1.91)))
    dest.d = mix(dest.d, clamp(dist * scale, 3.2, homeDistance() * 1.37), f * 0.78)
    dest.e = mix(dest.e, 0.21, f * 0.36)
  }
  if (dest.d > before) {
    if (dest.d > homeDistance() * 0.82) opening = 0
    const factor = smooth(22, homeDistance(), dest.d) * (origin ? smooth(1, 1.62, scale) : 1)
    dest.p.lerp(V(0, 6.5, 0), factor * 0.84)
  }
}
const views = [
  [-0.14, 0.167, 85, [0, 12.68, 4.9]],
  [0.016, 0.094, 10.9, [0.61, 2.465, -8.425]],
  [-0.338, 0.123, 12.24, [-16.84, 2.221, -8.74]],
  [0.124, 0.183, 13.6, [13.541, 2.291, -8.41]],
  [-0.243, 0.143, 12.4, [-29.768, 2.224, -5.61]],
  [-0.167, 0.138, 12.6, [-27.486, 10.323, -8.68]],
  [-0.361, 0.106, 12.8, [-6.913, -3.085, 29.487]],
  [-0.297, 0.132, 9.1, [-7.816, 2.132, -7.632]],
  [3.44, 0.39, homeDistance(), [0, 7, 0]],
  [-0.201, 0.719, 56, [-5.47, -1.37, 20.53]]
]
function travel(a, e, d, point) {
  opening = 0
  dest.a = state.a + Math.atan2(sin(a - state.a), cos(a - state.a))
  base = dest.a
  dest.e = e
  dest.d = d
  dest.p.set(...point)
  vel = 0
  zoomTime = 0
  moving()
}
function view(i) {
  if (i === 6 && !opening) i = 9
  const [a, e, d, p] = views[i]
  travel(a, e, i === 8 ? homeDistance() + 9 : d * roomFactor(), p)
  opening = Number(i === 9 || i === 6)
}
function focus(x, y) {
  moving()
  if (opening && dest.d > 40 * Math.max(1, 1.38 / camera.aspect)) return view(6)
  if (dest.d < homeDistance() * 0.54) return home()
  if (dest.d === views[0][2] * Math.max(1, 1.38 / camera.aspect)) return home()
  const point = pickPoint(x, y)
  if (!point) return home()
  const { x: px, y: py, z: pz } = point
  if (py < -0.3 && px > -21.5 && px < 10.5 && pz > 17) return view(6)
  if (Math.abs(px) < 32.5 && pz < -0.75 && pz > -11.65 && py < 5.12 && cos(dest.a) > 0.15) {
    if (px < -23.65) return view(4)
    if (px < -11) return view(2)
    if (px < -4.85) return view(7)
    if (px < 6.38) return view(1)
    if (px < 21) return view(3)
  }
  if (px > -32 && px < -22 && py > 5 && py < 17.61 && pz < -6 && pz > -12.4) return view(5)
  if (py < 0.31 && Math.abs(px) < 33 && pz > -5.31 && pz < 20.21) return view(0)
  travel(
    dest.a,
    py < 0 ? 0.072 : 0.21,
    (py > 19 ? 25 : py < 0 ? 13 : 16) * Math.max(1, 1.21 / camera.aspect),
    point.toArray()
  )
}
function shift(dx, dy) {
  const scale = (dest.d * 0.58) / innerHeight
  const x = V().setFromMatrixColumn(camera.matrixWorld, 0),
    y = V().setFromMatrixColumn(camera.matrixWorld, 1)
  dest.p.addScaledVector(x, -dx * scale).addScaledVector(y, dy * scale)
  dest.p.clamp(V(-49, -5, -32), V(49, 37, 33))
}
function gesture() {
  const [a, b] = [...pointers.values()]
  if (!b) return a
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
}
// Pointer moves for the two contacts arrive one at a time. Recompute from
// the initial pair so the intermediate, asymmetric move cannot accumulate
// a zoom or a change of focus when both fingers translate together.
function startPinch() {
  const g = gesture()
  const point = pickPoint(g.x, g.y)
  pinch = {
    ...g,
    point,
    depth: point && camera.position.distanceTo(point),
    target: dest.p.clone(),
    distance: dest.d,
    elevation: dest.e,
    opening
  }
  tap = 0
}
canvas.addEventListener('pointerdown', (e) => {
  moving()
  vel = 0
  zoomTime = 0
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 2) startPinch()
  initial = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null
})
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return
  moving()
  const prev = gesture()
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const g = gesture(),
    dx = g.x - prev.x,
    dy = g.y - prev.y
  if (pinch) {
    dest.d = pinch.distance
    dest.e = pinch.elevation
    dest.p.copy(pinch.target)
    opening = pinch.opening
    const ratio = Math.max(1, pinch.d) / Math.max(1, g.d)
    if (Math.abs(g.d - pinch.d) > 0.25) adjustZoom(ratio, pinch.point, pinch)
    shift(g.x - pinch.x, g.y - pinch.y)
  } else if (e.buttons > 1 || e.shiftKey) shift(dx, dy)
  else {
    dest.a -= dx * 0.0053
    dest.e = clamp(dest.e + dy * 0.004, 0.015, 1.51)
    base = dest.a
    vel = clamp(-dx * 0.077, -1, 1)
  }
})
function up(e) {
  pointers.delete(e.pointerId)
  if (pointers.size >= 2) startPinch()
  else pinch = null
  if (
    e.type === 'pointerup' &&
    initial &&
    performance.now() - initial.t < 350 &&
    Math.hypot(e.clientX - initial.x, e.clientY - initial.y) < 6
  ) {
    if (tap && performance.now() - tap.t < 320 && Math.hypot(tap.x - e.clientX, tap.y - e.clientY) < 26) {
      focus(e.clientX, e.clientY)
      tap = 0
    } else tap = { t: performance.now(), x: e.clientX, y: e.clientY }
  }
  initial = null
}
canvas.addEventListener('pointerup', up)
canvas.addEventListener('pointercancel', up)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    zoom(
      Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.011 : e.deltaMode ? 0.045 : 0.00145), -0.48, 0.48)),
      e.clientX,
      e.clientY
    )
  },
  { passive: false }
)
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !/^([0-9xX +\-=]|Home|Escape|Arrow(Left|Right|Up|Down))$/.test(e.key))
    return
  moving()
  if (/^[1-9]$/.test(e.key)) view(+e.key - 1)
  if (e.key.toLowerCase() === 'x') {
    if (opening) home()
    else view(9)
  }
  if (e.key === 'Home' || e.key === 'Escape' || e.key === '0') home()
  if (e.key === 'ArrowLeft') dest.a -= 0.14
  if (e.key === 'ArrowRight') dest.a += 0.14
  if (e.key === 'ArrowUp') dest.e = clamp(dest.e + 0.08, 0.015, 1.51)
  if (e.key === 'ArrowDown') dest.e = clamp(dest.e - 0.08, 0.015, 1.51)
  if (e.key === '+' || e.key === '=') zoom(0.79, innerWidth / 2, innerHeight / 2)
  if (e.key === '-') zoom(1.26, innerWidth / 2, innerHeight / 2)
  if (e.key === ' ' && e.target !== document.querySelector('button')) turning = !turning
  base = dest.a
})
export const info = () => ({
  ...state,
  p: state.p.toArray(),
  auto: rate,
  turning,
  follow,
  touring,
  opening,
  section: uniforms.section.value,
  framed: framedDistance()
})
