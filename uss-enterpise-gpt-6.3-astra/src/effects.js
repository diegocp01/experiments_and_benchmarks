import { entryPlume } from './plume.js';
import { practicePair } from './practice.js';
import * as T from 'three';
import { canvas, map, rand, clamp } from './kit.js';
import { catX, H } from './plan.js';
export function effects(scene) {
  const pair = practicePair(scene);
  const c = canvas(64, 64),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fffffffc');
  g.addColorStop(0.52, '#f3f6f693');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const tex = map(c),
    r = rand(987);
  function mist(count, col) {
    const data = new Float32Array(count * 3),
      geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(data, 3));
    const pts = new T.Points(
      geo,
      new T.PointsMaterial({
        color: col,
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.22,
        size: 1.6,
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 6;
    scene.add(pts);
    const seeds = Array.from({ length: count }, () => [r(), r(), r(), r()]);
    return (active, callback, opacity = 0.2, size = 1.6) => {
      pts.visible = active;
      if (!active) return;
      pts.material.opacity = opacity;
      pts.material.size = size;
      for (let i = 0; i < count; i++) callback(...seeds[i], i * 3, data);
      geo.attributes.position.needsUpdate = true;
    };
  }
  const steam = mist(3650, 0xe2eded),
    entry = entryPlume(scene),
    smoke = mist(365, 0x9cabb8);
  function update({ mode, elapsed, jet, drop, hit, impact, night, waveoff, clean, touch: mark, small }) {
    const launch = mode === 'launch';
    pair.update(jet, clean ? 'flag' : mode, drop, elapsed, impact);
    const travel = clamp((-jet.position.z - 65) / 94);
    steam(
      launch && elapsed > 2.45 && elapsed < 8.8,
      (a, b, c, d, k, array) => {
        const h = Math.max(0, elapsed - 2.58 - Math.sqrt(a) * 2.61);
        let z = -65 - a * 92 + 0.8 * h * h;
        array[k] = catX(z) + (b - 0.5) * (0.4 + 2.1 * h);
        array[k + 1] = h > 0 ? H + 0.07 + h * (0.33 + c * 1.37) : H - 6;
        array[k + 2] = z;
      },
      (0.17 - night * 0.076) * clamp((8.8 - elapsed) / 3.5),
      1.38 + 1.92 * travel,
    );
    entry(drop, hit, impact, night);
    const trap = mode === 'trap' && !waveoff,
      touch = elapsed - 9.56;
    const wheel = jet.getObjectByName('gear1').position;
    smoke(
      trap && touch > 0 && touch < 2.6,
      (a, b, c, d, k, array) => {
        const dx = a > 0.5 ? wheel.x : -wheel.x,
          dz = -b * 9;
        array[k] = mark.wheelX + dx * Math.cos(mark.yaw) + dz * Math.sin(mark.yaw) + (c - 0.5) * touch * 1.57;
        array[k + 1] = H + 0.19 + d * touch;
        array[k + 2] = mark.wheelZ + dz * Math.cos(mark.yaw) - dx * Math.sin(mark.yaw) + touch * 2;
      },
      0.25 * clamp(1 - touch / 2.6),
      1.4 + touch * 0.8,
    );
  }
  return { ...pair, update };
}
