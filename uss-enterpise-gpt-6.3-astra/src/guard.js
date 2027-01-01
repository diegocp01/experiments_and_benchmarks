// Search and rescue helicopter on the disengaged side. All movement is
// evaluated at scene time, so the aircraft can be paused and orbited.
import * as T from 'three';
import { makePlane } from './aircraft.js';
import { prepare, setRotorPose } from './rotors.js';

const { sin, cos, atan2 } = Math;
const V = T.Vector3;
const roster = { 1963: 'HUP', 1986: 'SH3', 2012: 'HH60' };
const labels = { HUP: 'UH-25B', SH3: 'SH-3H', HH60: 'HH-60H' };

// Rebuild a distant silhouette from the very same production vertices.
// Keep individual rotors, wheels, pilot positions and light pivots.
// Transparent apertures do not get welded to the painted body.
function cluster(geo, step) {
  const {
    index,
    attributes: { position: p, color: c, uv },
  } = geo;
  if (!index || !p || !c || !uv || p.count < 1100) return geo;
  const ids = new Int32Array(p.count),
    map = new Map(),
    vertices = [],
    colors = [],
    coords = [],
    faces = [];
  const q = 1 / step;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    // Ink and lamps have their own scales. Leave the legends to the
    // close-range mesh before they get too small to resolve.
    if (uv.getX(i) > 1.5) {
      ids[i] = -1;
      continue;
    }
    const key = Math.round(x * q) + 4096 * (Math.round(y * q) + 4096 * Math.round(z * q));
    let id = map.get(key);
    if (id === undefined) {
      id = vertices.length / 3;
      map.set(key, id);
      vertices.push(x, y, z);
      colors.push(c.getX(i), c.getY(i), c.getZ(i));
      coords.push(0, 0);
    }
    ids[i] = id;
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = ids[index.getX(i)],
      b = ids[index.getX(i + 1)],
      c = ids[index.getX(i + 2)];
    if (a < 0 || b < 0 || c < 0 || a === b || a === c || b === c) continue;
    faces.push(a, b, c);
  }
  if (!faces.length || faces.length > index.count * 0.84) return geo;
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  out.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  out.setIndex(faces);
  out.computeVertexNormals();
  return out;
}
function distant(near) {
  const low = near.clone(),
    simplified = new Map();
  const omitted = [];
  low.traverse((o) => {
    if (!o.isMesh) return;
    // At ranges where each face occupies a few pixels only the helmet
    // silhouettes are useful. Hidden detail never enters the render list.
    if (['Rescue flight helmet', 'Goggles', 'Face, fabric & padding', 'Cranial & hardware'].includes(o.name)) {
      omitted.push(o);
      return;
    }
    o.castShadow = o.receiveShadow = false;
    if (o.name === 'Rotor exposure') return;
    if (!simplified.has(o.geometry)) {
      const step = ['Airframe', 'Tail surfaces', 'Flight glass'].includes(o.name)
        ? 0.061
        : o.name === 'Rotor blade'
          ? 0.053
          : 0.038;
      simplified.set(o.geometry, cluster(o.geometry, step));
    }
    o.geometry = simplified.get(o.geometry);
  });
  for (const o of omitted) o.removeFromParent();
  return prepare(low);
}

export function planeGuard(year, types) {
  const type = roster[year],
    index = types.findIndex((t) => t.type === type);
  const near = makePlane(type, { year, number: types[index].id, folded: false, hero: true });
  const low = distant(near),
    group = new T.Group();
  group.name = 'Plane guard · ' + labels[type];
  group.add(near, low);
  const position = group.position;
  near.visible = false;
  group.visible = false;
  // Loose station alongside, with slow fore/aft passes and gentle changes
  // in height. The derivative sets crab angle and the second derivative
  // sets the bank. Keep approach, departure and the salute formation clear.
  function update(time, night, speed, visible) {
    group.visible = visible;
    if (!visible) return;
    const sweep = time * 0.093,
      cross = time * 0.119 + 0.68,
      height = time * 0.247 - 0.37;
    const dx = 15 * 0.119 * cos(cross),
      longitudinal = speed + 53 * 0.093 * cos(sweep);
    position.set(123 + 15 * sin(cross), 43 + 2.88 * sin(height) + 0.38 * sin(time * 0.827), -65 - 53 * sin(sweep));
    group.rotation.set(
      -0.027 - 0.0032 * longitudinal + 0.017 * cos(height) + 0.007 * sin(time * 1.31),
      -atan2(dx, Math.max(7.5, longitudinal)) + 0.012 * cos(0.419 * time),
      atan2(15 * 0.119 * 0.119 * sin(cross), 9.81) + 0.016 * sin(0.638 * time),
      'YXZ',
    );
    setRotorPose(near, time, 1, night);
    setRotorPose(low, time, 1, night);
  }
  function detail(camera) {
    if (!group.visible) return;
    const r = camera.position.distanceTo(position);
    const close = r < (near.visible ? 140 : 115) * (34 / camera.fov);
    near.visible = close;
    low.visible = !close;
  }
  return { group, index, type, label: labels[type], position, update, detail };
}
