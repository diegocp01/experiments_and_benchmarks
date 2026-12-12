// All gallery frames come directly from the running WebGL scene.
import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const poses = [
  ['01-Bellagio', 7.66],
  ['02-Garlands', 17.43, -0.106, 0.282, 85, [0, 6.913, 6.6]],
  ['03-The-Strip', 6.22, -0.392, 0.665, 15.54, [-23.626, 1.48, 24.61]],
  ['04-Lobby', 32, 0.016, 0.094, 10.9, [0.61, 2.465, -8.425]],
  ['05-Casino', 24, -0.338, 0.123, 12.24, [-16.84, 2.221, -8.74]],
  ['06-Conservatory', 57, 0.124, 0.183, 13.6, [13.541, 2.291, -8.41]],
  ['07-Kitchen', 28, -0.243, 0.143, 12.4, [-29.768, 2.224, -5.61]],
  ['08-Suites', 7.938, -0.164, 0.109, 13.28, [-27.012, 9.939, -8.68]],
  ['09-Distribution', 12, -0.201, 0.719, 56, [-5.47, -1.37, 20.53], 1],
  ['10-Pump-room', 7.132, -0.361, 0.106, 12.8, [-6.913, -3.085, 29.487], 1],
  ['11-Terraces', 39, 3.44, 0.39, 153, [0, 7, 0]],
  ['12-Finale', 76.799, -0.259, 0.306, 135, [0, 9.169, 1.653]],
  ['13-Blackjack', 24.927, -0.28, 0.57, 3.966, [-18.658, 1.117, -7.419]],
  ['14-The-lift', 31.84, 0.043, 0.076, 3.823, [-23.189, 2.57, -7.255]],
  ['15-Gallery', 17.5, -0.225, 0.115, 8.701, [-8.1, 2.245, -7.548]],
  ['16-Sphere', 45.24, -0.631, 0.35, 40.125, [-39.514, 8.17, -23.512]]
]
mkdirSync('gallery', { recursive: true })
const child = spawnSync(process.execPath, ['qa/view.mjs', JSON.stringify(poses)], {
  stdio: 'inherit',
  env: { ...process.env, OUT_DIR: 'gallery', W: '2304', H: '1440' }
})
process.exitCode = child.status ?? 1
