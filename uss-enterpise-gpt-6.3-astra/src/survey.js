import * as T from 'three';
import { V } from './kit.js';
import { lipFore, stationScale, H } from './plan.js';

const meters = (d) => d.toFixed(2) + ' m';
const feet = (d) => Math.round(d / 0.3048).toLocaleString('en-US') + ' ft';
function plot(v, eye) {
  const p = v.clone().project(eye);
  return {
    x: Math.round(((p.x + 1) * innerWidth) / 2) + 0.5,
    y: Math.round(((1 - p.y) * innerHeight) / 2) + 0.5,
    visible: p.z >= -1 && p.z <= 1,
  };
}
// The ends of the stern platform, bridle catcher and load waterline
// project to different screen points. Preserve the difference even at
// a shallow viewing angle or on a narrow screen.
function sideElevation(eye, dims) {
  const aft = plot(new V(0, 7, 163.205 * stationScale), eye),
    bow = plot(new V(6.1, H - 0.21, lipFore * stationScale), eye),
    stern = plot(new V(11, 0, 159 * stationScale), eye),
    stem = plot(new V(0, 0, -158 * stationScale), eye),
    keel = plot(new V(0, -dims.draft, 0), eye);
  const compact = innerWidth < 740 || innerHeight < 640;
  const gap = compact ? 27 : 34;
  const base = keel.y + (compact ? 28 : 46);
  const dimension = (tag, p, q, y, d) => {
    const label = tag + '   ' + feet(d) + (innerWidth > 420 ? '   /   ' + meters(d) : '');
    const m = (p.x + q.x) * 0.5;
    const width = Math.min((q.x - p.x) * 0.42, label.length * (compact ? 3.07 : 3.57) + 14);
    return `<g>
      <path class="projection" d="M${p.x},${p.y + 4}V${y + 7}M${q.x},${q.y + 4}V${y + 7}"/>
      <path d="M${p.x},${y}H${m - width}M${m + width},${y}H${q.x}"/>
      <path class="arrows" d="M${p.x},${y}l8,-2.3v4.6z M${q.x},${y}l-8,-2.3v4.6z"/>
      <text x="${m}" y="${y + 4}">${label}</text></g>`;
  };
  if (base + gap > innerHeight - 82) return '';
  return (
    dimension('WATERLINE', stern, stem, base, dims.waterline) +
    dimension('OVERALL', aft, bow, base + gap, dims.overall)
  );
}
export function survey(canvas, eye, targets) {
  const container = document.getElementById('survey'),
    path = container.querySelector('svg'),
    label = document.getElementById('distanceLabel'),
    close = label.querySelector('button'),
    value = label.querySelector('output'),
    btn = document.getElementById('ruler');
  const ray = new T.Raycaster(),
    pins = [];
  let active = false,
    down,
    stamp = '',
    missed = false;
  function toggle(on = !active) {
    active = on;
    pins.length = 0;
    missed = false;
    down = null;
    stamp = '';
    btn.setAttribute('aria-pressed', String(active));
    canvas.style.cursor = active ? 'crosshair' : '';
    label.hidden = !active;
  }
  close.onclick = () => toggle(false);
  btn.onclick = () => toggle();
  canvas.addEventListener('pointerdown', (ev) => {
    if (active && ev.isPrimary && ev.button === 0) down = [ev.clientX, ev.clientY];
  });
  canvas.addEventListener('pointercancel', () => (down = null));
  canvas.addEventListener('pointerup', (ev) => {
    if (!active || !down || !ev.isPrimary) return;
    const [x, y] = down;
    down = null;
    if (Math.hypot(ev.clientX - x, ev.clientY - y) > 4) return;
    eye.updateMatrixWorld(true);
    ray.setFromCamera({ x: (x * 2) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, eye);
    const hit = ray.intersectObjects(targets(), true).find(({ object }) => {
      if (!object.isMesh || object.material?.opacity < 0.5 || object.material?.isShaderMaterial) return false;
      for (let n = object; n; n = n.parent) if (!n.visible) return false;
      return true;
    });
    missed = !hit;
    if (!hit) return;
    if (pins.length === 2) pins.length = 0;
    const { object, instanceId } = hit;
    const p = object.worldToLocal(hit.point.clone()),
      m = new T.Matrix4();
    if (instanceId != null) {
      object.getMatrixAt(instanceId, m);
      p.applyMatrix4(m.invert());
    }
    pins.push(() => {
      const q = p.clone();
      if (instanceId != null) {
        object.getMatrixAt(instanceId, m);
        q.applyMatrix4(m);
      }
      return q.applyMatrix4(object.matrixWorld);
    });
  });
  function draw(side, dimensions, night) {
    if (!active && !side) {
      if (!container.hidden) {
        container.hidden = true;
        stamp = '';
      }
      return;
    }
    container.hidden = false;
    if (!active) {
      const key = [innerWidth, innerHeight, dimensions.draft, night > 0.49].join('/');
      if (key !== stamp) {
        path.innerHTML = sideElevation(eye, dimensions);
        path.classList.toggle('chalk', night > 0.49);
        stamp = key;
      }
      return;
    }
    const a = pins.map((fn) => fn()),
      q = a.map((v) => plot(v, eye));
    let art = q
      .map((p, i) => (p.visible ? `<circle class="mark-point" cx="${p.x}" cy="${p.y}" r="4.8"/>` : ''))
      .join('');
    let caption = missed ? 'Choose a solid surface' : q.length ? 'Select the second point' : 'Select two points';
    if (a.length === 2) {
      const d = a[0].distanceTo(a[1]);
      caption =
        (d < 1 ? (d * 1000).toFixed(1) + ' mm' : d.toFixed(3) + ' m') + '  /  ' + (d / 0.3048).toFixed(2) + ' ft';
      if (q.every((p) => p.visible))
        art = `<line class="link" x1="${q[0].x}" y1="${q[0].y}" x2="${q[1].x}" y2="${q[1].y}"/>` + art;
    }
    if (value.textContent !== caption) value.textContent = caption;
    if (art !== stamp) {
      path.innerHTML = art;
      stamp = art;
    }
    if (!art && path.firstChild) path.replaceChildren();
  }
  return {
    toggle,
    draw,
    get active() {
      return active;
    },
  };
}
