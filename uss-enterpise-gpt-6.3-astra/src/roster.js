import { formationDetail } from './muster.js';
import { rotorData } from './rotorcraft.js';
import { parkingKit } from './securing.js';
import { operationalCrew, contacts } from './deck-teams.js';
import * as T from 'three';
import { makePlane, configureFlight } from './aircraft.js';
import { Batch, V, rand, mesh, instanced, map, canvas } from './kit.js';
import { H, lifts, slope } from './plan.js';
export const years = {
  1963: {
    name: 'Phantom II',
    practice: 'A4',
    load: '2 × Mk 76 · 25 lb practice',
    prefix: 'F-4B',
    type: 'F4',
    wing: 'CVG-6',
    water: 'Mediterranean Sea',
    id: 114,
  },
  1986: {
    name: 'Tomcat',
    practice: 'A7',
    load: '6 × Mk 76 · 25 lb practice',
    prefix: 'F-14A',
    type: 'F14',
    wing: 'CVW-11',
    water: 'Indian Ocean',
    id: 112,
  },
  2012: {
    name: 'Super Hornet',
    practice: 'F18',
    load: '2 × BDU-45/B · 500 lb class',
    prefix: 'F/A-18E',
    type: 'F18',
    wing: 'CVW-1',
    water: 'Arabian Sea',
    id: 302,
  },
};
const pose = (x, y, z, a = 0, sz = 1) =>
  new T.Matrix4().compose(
    new V(x, y, z),
    new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), a),
    new V(sz, sz, sz),
  );
function ceremony(group) {
  const r = rand(1352),
    uniform = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  // Thin cotton and white caps pick up light even in the formation's
  // own shadow. Preserve contrast with the darker shirts of the canton.
  uniform.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight+=diffuseColor.rgb * (.06+.26*smoothstep(.54,.89,diffuseColor.g));
      #include <opaque_fragment>`,
    );
  };
  const levels = [];
  const sailors = [[], [], [], []];
  // Nine staggered rows of white covers among the dark jerseys.
  const rows = [0, 2, 3, 5, 7, 8, 10, 11, 13];
  const add = (x, z, i) => sailors[i].push(pose(x, H + 0.0002, z, (r() - 0.5) * 0.19, 0.95 + r() * 0.09));
  // 42 files × 26 ranks with a separate 52-man staff.
  for (let j = 0; j < 26; j++)
    for (let i = 0; i < 42; i++) {
      const rank = rows.indexOf(j);
      const star = rank >= 0 && (rank % 2 === 0 ? i % 3 === 1 : i % 3 === 2);
      const tone = j < 14 && i < 17 ? (star ? 3 : 1) : Math.floor(j / 2) % 2 === 0 ? 2 : 0;
      add(6.34 - i * 0.613, -6.85 - j * 0.551 + 3.45 * Math.cos(i * 0.086), tone);
    }
  for (let k = 0; k < 52; k++) add(7.06, -2.71 - k * 0.548, 0);
  const paths = {
    1: [
      [0.14, 0.78],
      [0.48, 1],
      [0.48, 0],
    ],
    7: [
      [0, 0.98],
      [1, 0.98],
      [0.4, 0],
    ],
    6: [
      [0.91, 1],
      [0.23, 0.78],
      [0.02, 0.37],
      [0.11, 0.06],
      [0.78, 0],
      [1, 0.32],
      [0.78, 0.5],
      [0.12, 0.42],
    ],
    9: [
      [0.03, 0],
      [0.8, 0.23],
      [1, 0.63],
      [0.81, 0.95],
      [0.22, 1],
      [0.02, 0.66],
      [0.28, 0.5],
      [0.89, 0.58],
    ],
    3: [
      [0.11, 1],
      [0.83, 1],
      [1, 0.68],
      [0.56, 0.5],
      [0.17, 0.5],
      [0.87, 0.45],
      [1, 0.13],
      [0.73, 0],
      [0.03, 0],
    ],
  };
  for (const [text, z] of [
    ['1776', 1.85],
    ['1963', -36.61],
  ]) {
    [...text].forEach((letter, d) => {
      const spline = new T.CurvePath();
      let last;
      for (let [x, y] of paths[letter]) {
        const pt = new V(x * 3.25, y * 6.4, 0);
        if (last) spline.add(new T.LineCurve3(last, pt));
        last = pt;
      }
      for (let i = 0; i < 13; i++)
        for (const s of [-1, 1]) {
          let v = spline.getPoint(i / 12),
            dir = spline.getTangent(i / 12);
          const bow = text === '1963';
          add(
            (bow ? 3.1 : 2.75) - d * (bow ? 5.48 : 5.03) - v.x + 0.301 * dir.y * s,
            z + v.y + 0.301 * dir.x * s + (bow ? -2.08 : 1.03) * d,
            0,
          );
        }
    });
  }
  // Push apart tightly curved strokes of the dates without disturbing
  // the rectangular ranks of the flag. Each pair keeps shoulder clearance.
  const dates = sailors[0].slice(-208);
  for (let pass = 0; pass < 18; pass++)
    for (let i = 0; i < dates.length; i++) {
      const a = dates[i].elements;
      for (let k = i + 1; k < dates.length; k++) {
        const b = dates[k].elements;
        const dx = a[12] - b[12],
          dz = a[14] - b[14];
        if (Math.abs(dx) > 0.62 || Math.abs(dz) > 0.52) continue;
        const d = Math.hypot(dx / 0.62, dz / 0.52);
        if (d >= 1 || d === 0) continue;
        const push = (1 / d - 1) * 0.5;
        a[12] += dx * push;
        a[14] += dz * push;
        b[12] -= dx * push;
        b[14] -= dz * push;
      }
    }
  const footprints = [];
  const head = new T.SphereGeometry(1, 10, 7),
    small = new T.SphereGeometry(1, 6, 4);
  // Tapered uniform layers, with a blouse overhang at the waist and
  // a broken trouser crease at the instep, shared by all reviewing ranks.
  const seam = (cross, steps = 9) =>
    new T.LatheGeometry(
      cross.map(([r, h]) => new T.Vector2(r, h)),
      steps,
    );
  const blouse = seam(
    [
      [0.15, 0.875],
      [0.18, 0.875],
      [0.175, 0.92],
      [0.187, 0.951],
      [0.163, 0.967],
      [0.168, 1.013],
      [0.199, 1.298],
      [0.185, 1.403],
      [0.091, 1.48],
    ],
    10,
  );
  const leg = seam(
      [
        [0.082, 0.056],
        [0.086, 0.113],
        [0.068, 0.153],
        [0.079, 0.17],
        [0.068, 0.461],
        [0.078, 0.522],
        [0.091, 0.808],
        [0.091, 0.917],
      ],
      7,
    ),
    sleeve = new T.CylinderGeometry(0.069, 0.053, 1, 7);
  const cap = new T.LatheGeometry(
    [
      [0.103, -0.048],
      [0.126, 0.029],
      [0.119, 0.033],
      [0.108, 0.008],
      [0.09, 0.027],
      [0.045, 0.048],
      [0, 0.051],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  );
  for (const [i, list] of sailors.entries()) {
    const c = [0xf7f6e8, 0x101c2c, 0xbc302b, 0x101c2c][i];
    const pants = i === 0 ? 0xe9e8df : c;
    for (const matrix of list) footprints.push(matrix.clone().multiply(new T.Matrix4().makeScale(0.72, 1, 0.65)));
    for (const [j, skin] of [0xb67953, 0x704838, 0xd49e7c, 0xbd815e].entries()) {
      const body = new Batch();
      for (const s of [-1, 1]) {
        body.part(small, 0x1c2228, s * 0.091, 0.062, -0.053, 0.071, 0.062, 0.15, 0, -s * 0.083);
        body.part(leg, pants, s * 0.091, 0, 0, 1, 1, 1.17);
        body.part(sleeve, c, s * 0.196, 1.243, 0, 1, 0.373, 1, 0, 0, s * 0.142);
        body.part(small, c, s * 0.176, 1.393, 0, 0.078, 0.078, 0.098);
        body.part(sleeve, skin, s * 0.224, 0.976, -0.024, 0.77, 0.253, 0.79, 0.19);
        body.part(small, skin, s * 0.225, 0.848, -0.048, 0.039, 0.098, 0.057);

        body.part(small, 0x392825, s * 0.036, 1.615, -0.104, 0.017, 0.005, 0.009);
        body.part(small, skin, s * 0.091, 1.595, 0.003, 0.019, 0.03, 0.021);
        body.part(small, 0x463124, s * 0.038, 1.63, -0.102, 0.026, 0.006, 0.009, 0, s * 0.26, s * 0.045);
      }
      body.part(blouse, c, 0, 0, 0, 1, 1, 0.71);
      body.part(small, 0x783a32, 0, 1.552, -0.104, 0.026, 0.006, 0.009);
      body.part(small, 0x41312b, 0, 1.625, 0.031, 0.101, 0.091, 0.093);
      body.part(head, c, 0, 1.414, 0, 0.221, 0.077, 0.134);
      body.part(small, skin, 0, 1.493, 0, 0.07, 0.105, 0.069);
      body.part(head, skin, 0, 1.596, 0, 0.098, 0.134, 0.112);
      body.part(small, skin, 0, 1.592, -0.109, 0.016, 0.031, 0.026);

      body.part(cap, i === 1 ? 0x101c2c : i === 2 ? 0xdb342d : 0xf7f5ec, 0, 1.711, -0.005, 1, 1, 1);
      body.flush();
      const subset = list.filter((_, k) => (k + (k % 7)) % 4 === j);
      if (subset.length)
        levels.push({ i, j, list: subset, far: instanced(group, body.chunks[0], uniform, subset) });
    }
  }
  contacts(group, footprints);
  group.userData.personnel = sailors.flat().length;
  group.userData.stars = sailors[3].length;
  return formationDetail(group, levels);
}
// Each hundred block is a different squadron. Preserve the photographed
// aircraft for the inspection and launch station, including when folded.
export const lineups = {
  1963: [
    ['F4', 114, 'F-4B Phantom II'],
    ['A4', 504, 'A-4C Skyhawk · VA-66'],
    ['F8', 211, 'F-8E Crusader'],
    ['A5', 709, 'A-5A Vigilante'],
    ['A4', 307, 'A-4C Skyhawk · VA-64'],
    ['A4', 606, 'A-4C Skyhawk · VA-76'],
    ['A1', 405, 'A-1H Skyraider · VA-65'],
    ['RF8', 904, 'RF-8A Photo Crusader · VFP-62'],
    ['E1', 733, 'E-1B Tracer · VAW-12'],
    ['HUP', 58, 'UH-25B Retriever · HU-2'],
  ],
  1986: [
    ['F14', 112, 'F-14A Tomcat · VF-114'],
    ['E2', 602, 'E-2C Hawkeye'],
    ['A7', 303, 'A-7E Corsair II · VA-22'],
    ['A6', 507, 'A-6E Intruder'],
    ['EA6', 605, 'EA-6B Prowler'],
    ['F14', 202, 'F-14A Tomcat · VF-213'],
    ['A7', 404, 'A-7E Corsair II · VA-94'],
    ['S3', 702, 'S-3A Viking · VS-21'],
    ['SH3', 614, 'SH-3H Sea King · HS-6'],
  ],
  2012: [
    ['F18', 302, 'F/A-18E Super Hornet'],
    ['F18F', 206, 'F/A-18F · VFA-211'],
    ['E2', 602, 'E-2C Hawkeye'],
    ['EA6', 500, 'EA-6B Prowler'],
    ['F18C', 402, 'F/A-18C Hornet'],
    ['F18F', 110, 'F/A-18F · VFA-11'],
    ['SH60', 612, 'SH-60F Seahawk · HS-11'],
    ['HH60', 614, 'HH-60H Rescue Hawk · HS-11'],
    ['SH60', 611, 'SH-60F · HS-11 Double One'],
  ],
};
const edgePark = {
  1963: ['A4', 'F4', 'F8', 'A4', 'A1', 'RF8', 'F4', 'A4', 'F8', 'E1', 'A1', 'F4'],
  1986: ['A7', 'E2', 'F14', 'A6', 'F14', 'A7', 'F14', 'E2', 'EA6', 'S3', 'S3', 'EA6'],
  2012: ['F18', 'E2', 'F18F', 'F18C', 'F18', 'F18C', 'F18F', 'E2', 'EA6', 'F18C', 'F18F', 'EA6'],
};
export function roster(year, parade = false) {
  const group = new T.Group(),
    { type } = years[year],
    early = year === 1963;
  const lashings = parkingKit(year);
  const models = new Map(),
    parkedPaint = [],
    spots = [],
    shades = [];
  const types = lineups[year].map(([type, id, label]) => ({ type, id, label }));
  const reserved = new Set(types.map((row) => row.id));
  const first = {
    F4: [101],
    F8: [201],
    RF8: [903],
    E1: [766],
    A4: [501, 301, 601],
    A5: [701],
    A1: [401],
    S3: [705, 707],
    F14: [101, 201],
    A7: [301, 401],
    A6: [501],
    EA6: [year === 1986 ? 605 : 500],
    E2: [600],
    F18: [301],
    F18F: [201, 101],
    F18C: [401],
  };
  const counters = {};
  const park = (kind, x, z, angle = 0, folded = true, y = H) => {
    const blocks = first[kind];
    const index = (counters[kind] ??= 0) % blocks.length;
    counters[kind]++;
    let num = blocks[index]++;
    while (reserved.has(num)) num = blocks[index]++;
    reserved.add(num);
    const model = makePlane(kind, { number: num, folded, year });
    configureFlight(model, 1, 0);
    model.updateMatrixWorld(true);
    const matrix = pose(x, y + 0.0005, z, angle);
    const mat = model.getObjectByName('Airframe')?.material;
    if (mat?.chart) parkedPaint.push({ centre: new V(x, y + 2, z), mat });
    if (!parade) lashings.wheels(model, matrix, num, y === H);
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (!models.has(o.geometry)) models.set(o.geometry, { m: o.material, poses: [], shadow: o.castShadow });
      models.get(o.geometry).poses.push(matrix.clone().multiply(o.matrixWorld));
    });
    if (y === H) spots.push({ x, z, angle, kind, num, folded });
    shades.push(
      matrix.clone().multiply(new T.Matrix4().makeScale(kind === 'A4' ? 9 : 13, 1, kind === 'A4' ? 13 : 20)),
    );
  };
  for (const [i, [s, z]] of lifts.entries())
    park(
      year === 2012 ? ['F18', 'F18F', 'F18C', 'F18F'][i] : type,
      s * 10.74,
      z,
      s < 0 ? 1.57 : -1.57,
      true,
      8.007,
    );
  let animate = () => {};
  if (parade) {
    animate = ceremony(group);
    // Station estimates at the wing centres, read from the frontal
    // photograph. Rank spacing alternates so forebodies nest between
    // the previous row's stabilizers. The 1:1 airframes are never scaled.
    const forward = [-63.45, -71.26, -79.07, -87.81, -96.54, -105.28, -114.03, -122.79, -131.56, -146.77, -162.02];
    [3, 4, 5, 4, 5, 4, 3, 2, 1, 1, 1].forEach((n, j) => {
      for (let i = 0; i < n; i++) park('A4', (i - (n - 1) / 2) * 8.52, forward[j]);
    });
    // Mixed aft formation. The silhouettes and larger stations are
    // interpreted from KN-5074 and the accompanying bow view.
    for (const [kind, n, z, pitch, x] of [
      ['F8', 1, 32.8, 9.45, -2.6],
      ['F8', 2, 41.63, 9.45, -2.6],
      ['F8', 3, 50.46, 9.45, -2.6],
      ['F8', 4, 59.29, 9.45, -2.6],
      ['F8', 3, 68.12, 9.45, -2.6],
      ['F4', 4, 85.65, 10.35, -4.6],
      ['A5', 3, 106.89, 16.3, -3.35],
      ['A5', 2, 124.81, 16.3, -3.35],
    ])
      for (let i = 0; i < n; i++) park(kind, x + (i - (n - 1) / 2) * pitch, z);
  } else {
    const rear = [-47, -34.7, -22.4, -10.1, 2.2, 16.5, 28.9, 71.2, 83.8, 96.4, 109, 121.6];
    rear.forEach((z, i) =>
      park(edgePark[year][i], z > 117 ? 18.26 : z > 8 && z < 32 ? 24.18 : i === 0 ? 23.18 : 21.81, z, 1.38),
    );
    for (let j = 0; j < 4; j++)
      park(early ? 'A4' : year === 2012 && j % 2 ? 'F18F' : type, -9.37, -130 + j * 19.95, -0.094);
    for (let j = 0; j < 4; j++)
      park(early ? 'A4' : year === 1986 && j % 2 === 0 ? 'A7' : type, 4.22, -36.28 + j * 19.95, 0.032);
    for (let j = 0; j < 2; j++)
      park(
        early ? (j ? 'A5' : 'F8') : year === 2012 ? 'F18F' : type,
        (early ? -31.32 : -28.39) + j * 21.45 * slope,
        80.6 + j * 21.45,
        Math.atan(slope),
      );
    park(type, 2.35, 44.1, 0.04);
    animate = operationalCrew(group, year);
  }
  const detail = lashings.build(group);
  for (const [geo, o] of models) instanced(group, geo, o.m, o.poses, o.shadow);
  const ctx = canvas(128, 128),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#080c10a4');
  g.addColorStop(0.57, '#0b0f1137');
  g.addColorStop(1, '#0d0e1000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const blobMat = new T.MeshBasicMaterial({
    map: map(ctx),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const blob = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const parkShadow = instanced(group, blob, blobMat, shades, false);
  const contact = mesh(blob, blobMat);
  contact.scale.set(14, 1, 21);
  group.add(contact);
  const cache = new Map();
  const wing = {
    group,
    contact,
    parkShadow,
    spots,
    // Instances of the same type share the paint atlas. Pick the airframe
    // nearest the orbit focus, including parked aircraft below deck.
    paintAt(target) {
      let nearest = wing.jet.visible ? wing.jet.position.distanceToSquared(target) : Infinity;
      let material = nearest < 144 ? wing.paint : null;
      for (const { centre, mat } of parkedPaint) {
        const distance = centre.distanceToSquared(target);
        if (distance < 144 && distance < nearest) {
          nearest = distance;
          material = mat;
        }
      }
      return material;
    },
    animate,
    detail(camera) {
      detail(camera);
      animate.focus?.(camera);
    },
    lashings: lashings.reports,
    types,
    select,
    practiceIndex: types.findIndex((t) => t.type === years[year].practice),
  };
  // Avoid keeping every inspection aircraft resident on the GPU. Parked
  // aircraft share some of their parts with the flight deck instances.
  const deckGeometry = new Set();
  group.traverse((o) => {
    if (o.geometry) deckGeometry.add(o.geometry);
  });
  function detach(object) {
    if (!object) return;
    group.remove(object);
    object.traverse((o) => {
      if (o.geometry && !deckGeometry.has(o.geometry)) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      const tex = o.material?.map;
      if (tex?.isCanvasTexture && tex.image.width >= 1024 && !deckTextures.has(tex)) tex.dispose();
    });
  }
  const deckTextures = new Set();
  group.traverse((o) => {
    if (o.material?.map) deckTextures.add(o.material.map);
  });
  // Measure actual geometry in aircraft coordinates, excluding light sprites and exhaust.
  function select(index = 0, folded = false) {
    const key = index + '-' + folded;
    if (wing.key === key) return;
    detach(wing.jet);
    detach(wing.stops);
    const spec = types[index];
    if (!cache.has(key)) {
      const options = { year, number: spec.id, folded };
      const reference = makePlane(spec.type, options);
      configureFlight(reference, 1, 0);
      const bounds = new T.Box3().setFromObject(reference, true);
      const jet = folded ? reference : makePlane(spec.type, { ...options, hero: true });
      jet.visible = !parade;
      let stops = null;
      if (folded) {
        const equipment = parkingKit(year);
        stops = new T.Group();
        equipment.wheels(jet, pose(7.1, H + 0.0005, -65), spec.id, false);
        equipment.build(stops);
      }
      const size = bounds.getSize(new V()),
        centre = bounds.getCenter(new V());
      const rotor = rotorData(spec.type);
      // Rotors occupy an envelope over one revolution. A bounding box
      // measured at a single azimuth understates operating length and beam.
      if (rotor && !folded) {
        size.z = rotor.length;
        size.x = rotor.diameter;
        centre.z = rotor.centre ?? 0;
      }
      const paint = jet.getObjectByName('Airframe')?.material;
      cache.set(key, { jet, stops, centre, size, key, paint });
    }
    Object.assign(wing, cache.get(key));
    group.add(wing.jet);
    if (wing.stops) group.add(wing.stops);
  }
  select();
  return wing;
}
