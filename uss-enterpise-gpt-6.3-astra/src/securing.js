// Parked flight-deck aircraft. Coordinates are in metres from the axle
// projection. The curved tread rests between two mirror-image stop faces.
// Each chain terminates on the same recessed casting as the deck shader.
import * as T from 'three';
import { Batch, V, instanced } from './kit.js';
import { H, stationScale } from './plan.js';
import { anchors } from './tie-points.js';
const up = new V(0, 1, 0),
  both = [-1, 1];
const bronze = 0x8b6342,
  steel = 0x797973,
  steelDark = 0x514c46,
  yellow = 0xda941d,
  grey = 0x343636;
const shaped = new Map(),
  link = new T.TorusGeometry(0.0121, 0.00467, 6, 16);
const hardware = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.646,
  metalness: 0.36,
  side: T.DoubleSide,
});
// Flecks concentrated on the painted stops and rails.
hardware.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 fittingP;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n fittingP=position;');
  shader.fragmentShader =
    'varying vec3 fittingP;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec3 millimetres=fittingP*1000.;
    float close=1.-smoothstep(.6,2.7,length(fwidth(millimetres)));
    float grain=fract(dot(fract(millimetres*vec3(.1031,.1030,.0973)),vec3(27.31,49.33,30.43)));
    vec3 id=floor(millimetres*vec3(.33,.83,.61));
    id=fract(id*vec3(.0792,.135,.2101));
    id+=dot(id,id.yzx+33.33);
    float spots=fract((id.x+id.y)*id.z);
    float chips=step(.987,spots+.034*(grain-.5));
    float oxidise=clamp(.113-fittingP.y,0.,.113);
    float edge=1.-smoothstep(.0,.09,fittingP.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.204,.132,.082),chips*close*.72);
    diffuseColor.rgb*=1.+.144*(grain-.5)*close-oxidise*1.3-.08*edge;
  `,
    );
};
const iron = new T.MeshStandardMaterial({ color: 0x70513d, roughness: 0.61, metalness: 0.63 });
const flat = new T.CylinderGeometry(0.011, 0.011, 1, 5);
for (let i = 0, a = link.attributes.position; i < a.count; i++) {
  a.setY(i, a.getY(i) + Math.sign(a.getY(i)) * 0.0123);
}
function finish(key, b) {
  b.flush();
  shaped.set(key, b.chunks[0]);
  return shaped.get(key);
}
function blocks(r, early) {
  const key = 'stops' + r + early;
  if (shaped.has(key)) return shaped.get(key);
  const b = new Batch();
  const shade = early ? 0xb3802d : 0xe9a516,
    width = r * 0.64 + 0.071;
  const angle = 0.6435,
    height = Math.min(0.153, r * 0.383);
  const tangent = (y) => r * Math.tan(angle * 0.5) + y / Math.tan(angle);
  const front = tangent(0.006) + 0.0011,
    top = tangent(height) + 0.0011,
    far = top + 0.064;
  // Face runs tangent to the actual tire, including the bottom pad.
  const shape = new T.Shape();
  shape.moveTo(front, 0.006);
  shape.lineTo(top, height);
  shape.lineTo(far - 0.024, height);
  shape.lineTo(far, height - 0.026);
  shape.lineTo(far, 0.006);
  shape.closePath();
  const block = new T.ExtrudeGeometry(shape, {
    depth: width - 0.005,
    steps: 1,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 3,
  });
  block.translate(0, 0, -(width - 0.005) / 2);
  const rail = width / 2 + 0.017;
  for (const s of both) {
    b.part(block, shade, 0, 0, 0, 1, 1, 1, 0, (-s * Math.PI) / 2);
    b.box(grey, 0, 0.0025, s * (front + far) * 0.5, width, 0.005, far - front + 0.008);
    b.box(0xbf8218, 0, height * 0.49, s * (far + 0.002), width * 0.89, height * 0.65, 0.007);
    for (let i = 0; i < 8; i++)
      b.box(shade, (i / 7 - 0.5) * width * 0.76, height * 0.47, s * (far + 0.007), 0.012, height * 0.57, 0.005);
    for (const side of both) {
      b.cyl(steelDark, side * width * 0.5, 0.051, s * (far - 0.066), 0.024, 0.009, 0, Math.PI / 2);
      b.cyl(steel, side * (width * 0.5 + 0.006), 0.051, s * (far - 0.066), 0.012, 0.013, 0, Math.PI / 2);
    }
    b.box(shade, rail, 0.047, s * (far - 0.061), 0.052, 0.071, 0.115);
  }
  b.box(shade, rail, 0.04, 0, 0.037, 0.042, 2 * far - 0.035);
  b.box(0xab7119, rail + 0.001, 0.063, -0.13 * far, 0.022, 0.004, 1.12 * far);
  for (let i = 0; i < 11; i++) b.cyl(steelDark, rail, 0.065, far * (0.09 * i - 0.61), 0.0045, 0.0026);
  b.rod(steel, 0.008, [rail, 0.049, far - 0.05], [rail + 0.013, 0.101, far + 0.018]);
  b.rod(grey, 0.014, [rail + 0.013, 0.101, far + 0.018], [rail + 0.013, 0.118, far + 0.094], true);
  return finish(key, b);
}
function tensioner() {
  const key = 'dog';
  if (shaped.has(key)) return shaped.get(key);
  const b = new Batch();
  for (const [y, l, r, c] of [
    [0, 0.35, 0.0112, steel],
    [-0.081, 0.155, 0.024, steelDark],
    [-0.064, 0.13, 0.0232, yellow],
    [0.022, 0.048, 0.017, steel],
    [0.091, 0.028, 0.017, steelDark],
  ]) {
    b.cyl(c, 0, y, 0, r, l);
  }
  for (const s of both) {
    b.box(bronze, 0, -0.011, s * 0.022, 0.062, 0.081, 0.009);
    b.cyl(0xa6a598, 0, -0.025, s * 0.028, 0.012, 0.011, Math.PI / 2);
    b.rod(yellow, 0.007, [0, -0.018, s * 0.029], [0.051, 0.091, s * 0.014]);
    b.rod(yellow, 0.008, [0.051, 0.091, s * 0.014], [0.035, 0.154, 0]);
    b.part(link, bronze, 0, s * 0.181, 0, 1, 1, 1);
  }
  b.rod(grey, 0.012, [0.046, 0.111, 0], [0.031, 0.165, 0], true);
  for (let i = 0; i < 10; i++) b.cyl(0x635549, 0, 0.044 + i * 0.008, 0, 0.0126, 0.003);
  return finish(key, b);
}
function hook() {
  const key = 'hook';
  if (shaped.has(key)) return shaped.get(key);
  const b = new Batch();
  const spine = new T.CatmullRomCurve3(
    [
      [0, 0.058, 0],
      [0.003, 0.026, 0],
      [-0.019, 0.005, 0],
      [-0.012, -0.018, 0],
      [0.013, -0.02, 0],
      [0.027, 0.003, 0],
    ].map((p) => new V(...p)),
  );
  b.add(new T.TubeGeometry(spine, 18, 0.008, 9), steel, new T.Matrix4());
  b.rod(0xa0967c, 0.003, [0.025, 0.003, 0], [0.004, 0.029, 0]);
  b.part(link, bronze, 0, 0.061, 0, 1, 1, 1, 0, Math.PI / 2);
  return finish(key, b);
}
function yawAt(origin, angle) {
  return new T.Matrix4().makeRotationY(angle).setPosition(origin);
}
function along(center, direction, twist = 0) {
  const q = new T.Quaternion().setFromUnitVectors(up, direction);
  if (twist) q.multiply(new T.Quaternion().setFromAxisAngle(up, twist));
  return new T.Matrix4().makeRotationFromQuaternion(q).setPosition(center);
}
function coords(p, v) {
  return new V(...v).applyMatrix4(p);
}
export function parkingKit(year) {
  const jobs = [],
    used = new Set(),
    casts = new Map(),
    ropes = [],
    reports = [];
  const padeyes = anchors.map(([x, z]) => new V(x, H - 0.007, z * stationScale));
  function submit(geo, mat) {
    if (!casts.has(geo)) casts.set(geo, []);
    casts.get(geo).push(mat);
  }
  function wheels(model, pose, id, deck) {
    const gear = (model.userData.raked ? model.children[0] : model).children.filter((o) =>
      o.name.startsWith('gear'),
    );
    for (const g of gear) {
      const { hinge: s, radius: r } = g.userData;
      const axle = g.children[0].position.clone().applyMatrix4(g.matrixWorld).applyMatrix4(pose);
      const base = pose.clone().setPosition(axle.x, axle.y - r, axle.z);
      if (s !== 0)
        submit(
          blocks(r, year === 1963),
          s > 0 ? base : base.clone().multiply(new T.Matrix4().makeRotationY(Math.PI)),
        );
      if (!deck) continue;
      const dual = g.children[0].userData.dual;
      for (const side of s === 0 ? both : [s]) {
        const ext = r * (dual ? 0.628 : 0.301);
        const point = coords(base, [side * (ext + 0.038), r + 0.016, 0]);
        jobs.push({ axle, point, s, side, base, id, r, ext });
      }
    }
  }
  function cable({ point, end, status }) {
    const d = point.clone().sub(end),
      length = d.length(),
      dir = d.normalize();
    const at = (u) => end.clone().addScaledVector(dir, u);
    const control = at(length * 0.5);
    submit(hook(), along(end, dir));
    submit(hook(), along(point, dir.clone().negate(), Math.PI * 0.5));
    const center = 0.289;
    submit(tensioner(), along(at(center), dir));
    const first = center + 0.192,
      last = length - 0.067;
    const low = at(first),
      top = at(last);
    const n = Math.max(2, Math.round((last - first) / 0.0388));
    const dirPitch = (last - first) / n;
    const bar = along(at((first + last) / 2), dir).scale(new V(1, last - first, 1));
    ropes.push({ n, first: low, top, bar, pitch: dirPitch, dir, control, status });
  }
  function plan(group) {
    // Keep the wire routes clear of the walking lanes. Mark positions in a
    // sparse grid so nearby sockets can be evaluated once per parked group.
    const exclude = new Set();
    const key = (x, z) => Math.round(x * 8) + Math.round(z * 8) * 1024;
    for (const { watch } of group.userData.deckTeams ?? []) {
      for (let t = 0; t < 50; t += 0.125) {
        const { x, z } = watch(t);
        const a = key(x, z);
        if (exclude.has(a + 1e8)) continue;
        exclude.add(a + 1e8);
        for (let u = -5; u <= 5; u++)
          for (let v = -5; v <= 5; v++) if (u * u + v * v <= 29) exclude.add(a + u + 1024 * v);
      }
    }
    for (const job of jobs) {
      const { point, s, side, base, r, ext } = job;
      const axis = new V(side, 0, 0).transformDirection(base);
      const aim = new V(side * 0.76, 0, s === 0 ? -0.65 : 0.65).transformDirection(base);
      const off = new V();
      let cost = Infinity,
        end;
      for (const trial of padeyes) {
        if (Math.abs(trial.x - point.x) > 4.82 || Math.abs(trial.z - point.z) > 4.82 || used.has(trial)) continue;
        off.subVectors(trial, point);
        const d = off.length();
        if (d < 0.86 || d > 4.91 || off.dot(axis) < 0.143) continue;
        const align = off.dot(aim) / d;
        const score = 2 * (1 - align) + Math.abs(d - 2.16) * 0.724;
        if (score >= cost) continue;
        let clear = true;
        for (let k = 0; k <= 1.001; k += 0.034) {
          if (exclude.has(key(point.x + off.x * k, point.z + off.z * k))) {
            clear = false;
            break;
          }
        }
        if (clear) {
          cost = score;
          end = trial;
        }
      }
      if (!end) continue;
      used.add(end);
      const b = new Batch();
      b.cyl(steel, side * (ext + 0.005), r, 0, 0.032, 0.067, 0, Math.PI / 2);
      b.box(steelDark, side * (ext + 0.026), r + 0.009, 0, 0.046, 0.044, 0.026);
      b.part(link, steel, side * (ext + 0.035), r + 0.013, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      const lug = 'bridle' + ext + ':' + side;
      submit(shaped.get(lug) ?? finish(lug, b), base);
      const status = { id: job.id, point, end };
      reports.push(status);
      cable(status);
    }
  }
  function build(group) {
    plan(group);
    for (const [geo, poses] of casts) {
      const obj = instanced(group, geo, hardware, poses);
      obj.name = 'Parked fittings';
    }
    if (!ropes.length) return () => {};
    // At carrier scale a link is smaller than a pixel. Draw a slender strand
    // there and switch to round interleaved links where they resolve.
    const fine = [],
      simple = [],
      entries = [];
    for (const { n, first, bar, pitch, dir, control } of ropes) {
      const start = fine.length;
      for (let i = 0; i < n; i++) {
        const mid = first.clone().addScaledVector(dir, (i + 0.5) * pitch);
        fine.push(along(mid, dir, Math.PI * (0.114 + (i % 2) * 0.5)).scale(new V(1, pitch / 0.0388, 1)));
      }
      simple.push(bar);
      entries.push({ control, start, n });
    }
    const links = instanced(group, link, iron, fine);
    const strands = instanced(group, flat, iron, simple);
    links.name = 'Tie-down links';
    strands.name = 'Tie-down spans';
    for (const m of [links, strands]) {
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
    }
    links.count = 0;
    const v = new V(),
      prev = new V(1e5, 1e5, 1e5);
    return (camera) => {
      if (!camera) return;
      v.copy(camera.position);
      if (v.distanceToSquared(prev) < 0.044) return;
      prev.copy(v);
      let a = 0,
        b = 0;
      for (const [j, { control, start, n }] of entries.entries()) {
        if (control.distanceToSquared(v) < 42 * 42) {
          for (let i = start; i < start + n; i++) links.setMatrixAt(a++, fine[i]);
        } else strands.setMatrixAt(b++, simple[j]);
      }
      links.count = a;
      strands.count = b;
      if (a) links.instanceMatrix.needsUpdate = true;
      if (b) strands.instanceMatrix.needsUpdate = true;
    };
  }
  return { build, wheels, reports };
}
