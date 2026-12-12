import { uniforms, clock, flush, animate } from './world.js'
import { resize, render, size, camera } from './render.js'
import { tower } from './tower.js'
import { details } from './details.js'
import { grounds } from './grounds.js'
import { playback } from './music.js'
import { podium } from './podium.js'
import { suites, escalator } from './suites.js'
import { machinery } from './plant.js'
import { plantings, foliage } from './garden.js'
import { crowd } from './people.js'
import { streets } from './street.js'
import { eiffel, sphere } from './landmarks.js'
import { fountains } from './fountains.js'
import { base, water } from './lake.js'
import { update, home, pose, info, performanceView, reframe } from './control.js'
import { FrameBudget } from './quality.js'
const query = new URLSearchParams(location.search)
const manual = query.has('qa')
base()
let lake = water()
sphere()
eiffel()
tower()
const { wash, banks } = fountains()
grounds()
podium()
suites()
escalator()
machinery(banks)
streets()
plantings()
details()
foliage()
crowd()
flush()
resize()
home(true)
let start = performance.now(),
  prev = start,
  lastInfo
const budget = new FrameBudget(start)
const sound = playback(
  wash,
  () => (performance.now() - start) * 0.001,
  (tour) => performanceView(sound, tour)
)
function frame(t) {
  clock.value = t
  for (let fn of animate) fn(t)
  lastInfo = { ...render(lake) }
}
function loop(now) {
  const scale = !document.hidden && budget.sample(now, (now - prev) * 0.001)
  if (scale) resize(scale)
  const dt = Math.min(0.08, (now - prev) * 0.001)
  prev = now
  const time = sound.time()
  update(dt, time)
  frame(time)
  requestAnimationFrame(loop)
}
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase()
  if ((key === 'p' || key === 't') && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey)
    performanceView(sound, key === 't')
})
frame(0)
document.querySelector('#loading').style.opacity = '0'
if (!manual) {
  requestAnimationFrame(loop)
  setTimeout(() => sound.prepare().catch(console.error), 360)
}
window.show = {
  home,
  section: (v) => (uniforms.section.value = v),
  sound,
  frame,
  pose,
  resize,
  info,
  stats: () => ({ ...lastInfo, ...size })
}
window.addEventListener('resize', () => {
  budget.reset(performance.now())
  const previousAspect = camera.aspect
  resize()
  reframe(previousAspect)
})
