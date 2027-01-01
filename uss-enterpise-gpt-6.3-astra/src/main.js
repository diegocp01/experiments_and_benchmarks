import { deckMirror } from './mirror.js';
import { motionReady, hotAir } from './motion.js';
import { windLoad } from './detail.js';
import epoxyMap from '../assets/materials/epoxy.jpg';
import touchdownMap from '../assets/materials/touchdown.jpg';
import cottonMap from '../assets/materials/cotton.jpg';
import strakeMap from '../assets/materials/strake.jpg';
import lacquerMap from '../assets/materials/lacquer.jpg';
import { epoxy, touchdown, cotton, strakeWear, lacquer } from './detail.js';
import faceMap from '../assets/light/faces.jpg';
import { resolveChart, engineStations } from './aircraft.js';
import coatingMap from '../assets/light/topcoat.jpg';
import skinMap from '../assets/light/dermis.jpg';
import waterMap from '../assets/light/pressure.bin';
import { coat, pressureAtlas, visage, dermis, wear, rollers, bubbles, watchClock, readField } from './detail.js';
import foamStrands from '../assets/light/rollers.jpg';
import foamCells from '../assets/materials/spume.jpg';
import wornPaint from '../assets/light/weathering.jpg';
const surfacesReady = Promise.all([
  motionReady,
  pressureAtlas(waterMap),
  readField(epoxy, epoxyMap),
  readField(touchdown, touchdownMap),
  readField(cotton, cottonMap),
  readField(strakeWear, strakeMap),
  readField(lacquer, lacquerMap),
  readField(visage, faceMap),
  readField(coat, coatingMap),
  readField(dermis, skinMap),
  readField(wear, wornPaint),
  readField(rollers, foamStrands),
  readField(bubbles, foamCells),
]);
import { lightShip, loadLighting, trackContact } from './skylight.js';
import { survey } from './survey.js';
import { submersible } from './dive.js';
import { planeGuard } from './guard.js';
import { rotorData } from './rotorcraft.js';
import { displayOnly } from './aircraft.js';
import { gritReady } from './nonskid.js';
import './style.css';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { optics } from './optics.js';
import { makeSea } from './sea.js';
import { hangarWatch } from './hangar-watch.js';
import { addHangars } from './hangars.js';
import { hull } from './hull.js';
import { deck } from './deck.js';
import { makeIsland } from './island.js';
import { roster, years } from './roster.js';
import { H, limits, stationScale, bridgeX, bridgeZ, lifts } from './plan.js';
import { V, clamp, mix, rad } from './kit.js';
import { buildUI, $, icon, views } from './ui.js';
import { crewArchive } from './voices.js';
import { Sound } from './sound.js';
import { effects } from './effects.js';
import { simulate, newOp, release, smooth } from './operations.js';
buildUI();
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const reflectDeck = deckMirror(renderer, H);
const canvas = renderer.domElement;
canvas.setAttribute('aria-label', 'Orbit the USS Enterprise. Drag to rotate and scroll to zoom.');
document.body.append(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.17, 40000);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.115;
orbit.minDistance = 0.34;
orbit.maxDistance = 1550;
orbit.zoomToCursor = true;
orbit.zoomSpeed = 1.14;
orbit.rotateSpeed = 0.68;
orbit.screenSpacePanning = true;
// Offset the projection so the orbit pivot remains on the ship while the
// crew recordings list is visible. The 3D scene keeps rendering underneath the panel.
function frameArchive(panel) {
  const w = innerWidth,
    h = innerHeight;
  if (!panel) {
    camera.zoom = 1;
    camera.clearViewOffset();
    frameFlag();
    return;
  }
  const box = panel.getBoundingClientRect();
  if (w >= 760) {
    const margin = w - box.left + 12;
    camera.zoom = (w - margin) / w;
    camera.setViewOffset(w, h, margin / 2, 0, w, h);
  } else {
    const top = box.bottom + 8,
      bottom = h - (w <= 540 ? 150 : 170) - (!$('localCredit').hidden ? 54 : 0);
    camera.zoom = clamp((bottom - top) / (0.68 * h), 0.27, 0.95);
    camera.setViewOffset(w, h, 0, (h - top - bottom) / 2, w, h);
  }
}
// Keep both dates and the ends of the ship clear of the activity card.
// The unobstructed, full-frame composition is restored by the H shortcut.
let adjustedForFlag = false;
function frameFlag() {
  if (archive.open) return;
  if (adjustedForFlag) {
    camera.zoom = 1;
    camera.clearViewOffset();
    adjustedForFlag = false;
  }
  if (op.mode !== 'flag' || $('event').hidden) return;
  $('alt').textContent = view === 13 ? 'Whole ship' : 'Inspect flag';
  if (view < 12 || $('ui').hidden) return;
  const w = innerWidth,
    h = innerHeight;
  const top = w <= 540 ? 113 : w < 851 ? 86 : 89;
  const bottom = $('event').getBoundingClientRect().top - 16;
  const factor =
    view === 13
      ? camera.aspect < 1.23
        ? (0.79 * camera.aspect) / 1.23
        : 0.795
      : camera.aspect < 0.91
        ? 0.824
        : w <= 850
          ? 0.665
          : 0.774;
  const zoom = clamp((bottom - top) / (h * factor), 0.36, 1.15);
  camera.zoom = zoom;
  const centre = (top + bottom) * 0.5;
  camera.setViewOffset(
    w,
    h,
    0,
    h / 2 - centre + (view === 13 ? 0.025 * h * zoom : camera.aspect < 0.91 ? 0.016 * h * zoom : 0),
    w,
    h,
  );
  adjustedForFlag = true;
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  // Use native 2× pixels for laptop Retina and allow a full 4K image. Bound
  // the multisampled half-float surfaces on small, high-density phones.
  const pixels = innerWidth * innerHeight;
  const budget = innerWidth < 780 ? 3600000 : 8500000;
  renderer.setDrawingBufferSize(
    innerWidth,
    innerHeight,
    Math.max(1, Math.min(devicePixelRatio, 2.25, Math.sqrt(budget / pixels))),
  );
}
resize();
const lens = optics(renderer),
  sea = makeSea(scene, renderer),
  dive = submersible(scene, sea),
  sound = new Sound(),
  archive = crewArchive(sound, frameArchive, enableSound),
  fx = effects(scene);
const hulls = {},
  islands = {},
  wings = {};
const bayTeams = hangarWatch();
const ruler = survey(canvas, camera, () =>
  [ship, fx.bomb, fx.other, fx.mountsGroup, air.guard?.group].filter(Boolean),
);
let year = 2012,
  ship,
  landing,
  island,
  air,
  time = 0,
  last = 0,
  op = newOp('idle'),
  night = 0,
  dark = false,
  golden = false,
  priorDark = false,
  paused = false;
let view = 0,
  crewSpot = 'team',
  hullSpot = 'shaft',
  transition = null,
  tracking = false,
  priorTarget = null,
  priorAnchor = null,
  previousStage = '',
  custom = false,
  flagMono = false,
  priorYear = 2012;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Preserve full-resolution canvas art for fast revisits. Only the selected
// deployment needs its large mip chains resident on the graphics device.
function releaseBuffers(root) {
  const maps = new Set();
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) o.geometry.dispose();
    const tex = o.material?.map;
    if (tex?.isCanvasTexture && tex.image.width * tex.image.height >= 1e6) maps.add(tex);
  });
  for (const tex of maps) tex.dispose();
}
function setup(y, flag = false) {
  if (ship) {
    if (air !== wings[flag ? 'salute' : y]) air.animate.release?.();
    if (y !== year) releaseBuffers(ship);
    else if (air !== wings[flag ? 'salute' : y]) releaseBuffers(air.group);
    if (air.guard) {
      scene.remove(air.guard.group);
      if (y !== year || flag) releaseBuffers(air.guard.group);
    }
    scene.remove(ship);
    ship.remove(island, air.group);
  }
  year = y;
  const early = year === 1963;
  const key = y;
  if (!hulls[key]) {
    const root = hull(y),
      deckGear = deck(y);
    root.add(deckGear.group);
    root.userData.flightDeck = deckGear.surface;
    addHangars(root, early);
    root.scale.z = stationScale;
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root, true);
    const width = new T.Box3().setFromObject(deckGear.surface, true);
    const waterline = new T.Box3(),
      point = new V();
    for (const panel of root.children.filter((o) => o.name.endsWith(' shell'))) {
      const xyz = panel.geometry.attributes.position;
      for (let i = 0; i < xyz.count; i++)
        if (xyz.getY(i) === 0)
          waterline.expandByPoint(point.fromBufferAttribute(xyz, i).applyMatrix4(panel.matrixWorld));
    }
    root.userData.measures = {
      overall: bounds.max.z - bounds.min.z,
      waterline: waterline.max.z - waterline.min.z,
      deckWidth: width.max.x - width.min.x,
      beam: waterline.max.x - waterline.min.x,
      draft: -bounds.min.y,
    };
    root.userData.length = root.userData.measures.overall;
    hulls[key] = { ship: root, landing: deckGear };
  }
  ({ ship, landing } = hulls[key]);
  island = islands[y] ??= makeIsland(early, y === 2012);
  island.position.set(bridgeX, H, bridgeZ);
  air = wings[flag ? 'salute' : y] ??= roster(y, flag);
  island.scale.z = 1 / ship.scale.z;
  air.group.scale.z = 1 / ship.scale.z;
  ship.add(island, air.group);
  lightShip(ship, island, air, year, flag);
  scene.add(ship);
  if (!flag) {
    air.guard ??= planeGuard(y, air.types);
    scene.add(air.guard.group);
    air.guard.update(time, night, op.speed, true);
  }
  const dims = ship.userData.measures;
  const feet = (value) => Math.round(value / 0.3048).toLocaleString('en-US') + ' ft';
  $('loa').textContent = feet(dims.overall);
  $('beam').textContent = feet(dims.beam);
  $('deckwidth').textContent = feet(dims.deckWidth);
  $('draft').textContent = feet(dims.draft);
  $('dimensions').textContent = [
    ['Overall', dims.overall],
    ['Waterline', dims.waterline],
    ['Beam', dims.beam],
    ['Deck', dims.deckWidth],
    ['Draft', dims.draft],
  ]
    .map(([name, value]) => name + ' ' + value.toFixed(2) + ' m')
    .join('  ·  ');
  for (const n of Object.keys(years)) $('year' + n).setAttribute('aria-pressed', String(Number(n) === year));
  $('wing').textContent = years[y].wing;
  $('hullid').textContent = early ? 'CVAN-65' : 'CVN-65';
  $('chapter').textContent = year + '  /  ' + years[y].water;
  $('story').textContent = {
    1963: 'The original beehive tower rises above Air Group Six. Compare the three Skyhawk squadrons under Aircraft. Open 1963 salute to see the flag the crew formed on 30 May.',
    1986: 'A new radar mast replaced the beehive in the 1979–82 overhaul. Look for VF-114 and VF-213 Tomcats, high-wing Corsairs and four-blade Hawkeyes. This refit uses the later hull dimensions.',
    2012: 'On her final deployment, Enterprise sailed with Air Wing One. Compare the Marine Hornet’s round intakes with the Super Hornets’ angular ones. Look for eight blades on each Hawkeye propeller.',
  }[y];
  renderer.shadowMap.needsUpdate = true;
}
const points = limits(1963).flatMap(([x, z]) => [new V(x, H + 4, z), new V(x * 0.68, 0, z)]);
points.push(new V(bridgeX, 66, bridgeZ), new V(0, H, -179.1), new V(0, 7, 165), new V(-26, H, -49));
function fit(direction, padding = 1) {
  // Fit the projected deck outline, including the island mast, inside the unobscured viewport.
  const forward = direction.clone().normalize(),
    right = new V(0, 1, 0).cross(forward).normalize(),
    up = forward.clone().cross(right);
  const at = new V(0, 21, 0);
  const tan = Math.tan(camera.fov * 0.5 * rad);
  const portrait = camera.aspect < 0.91,
    compact = innerWidth <= 850;
  const w = ((portrait ? 0.91 : 0.884) * camera.aspect * tan) / padding;
  const h = ((portrait ? 0.61 : compact ? 0.57 : 0.667) * tan) / padding;
  let dist = 365;
  for (let i = 0; i < 10; i++) {
    let left = Infinity,
      bottom = Infinity,
      top = -Infinity,
      rgt = -Infinity;
    for (const p of points) {
      const v = p.clone().sub(at),
        distance = dist - v.dot(forward);
      const x = v.dot(right) / distance,
        y = v.dot(up) / distance;
      left = Math.min(left, x);
      rgt = Math.max(rgt, x);
      top = Math.max(top, y);
      bottom = Math.min(bottom, y);
    }
    at.addScaledVector(right, (dist * (left + rgt)) / 2).addScaledVector(up, (dist * (top + bottom)) / 2);
    dist *= Math.pow(Math.max((rgt - left) / 2 / w, (top - bottom) / 2 / h), 0.69);
  }
  // Pick the orbit pivot on the flight deck along the same sight line.
  const along = (H - at.y) / forward.y;
  at.addScaledVector(forward, along);
  dist -= along;
  if (portrait) at.addScaledVector(up, -0.032 * dist * tan);
  return [at.clone().addScaledVector(forward, dist), at];
}
function inspection(n) {
  const { size, centre } = air;
  const t = op.inspect.clone().add(centre);
  const span = size.x,
    len = size.z;
  const tan = Math.tan(camera.fov * rad * 0.5);
  const height = innerWidth <= 850 ? 0.41 : 0.69;
  const margin = camera.aspect * tan * 0.85;
  if (n === 8) {
    const focus = fx.bomb.position.clone();
    const small = year !== 2012;
    const dir = new V(1, year === 1986 ? -0.53 : -0.33, -0.37);
    const distance = small ? Math.max(year === 1986 ? 1.47 : 1.16, 0.41 / margin) : Math.max(3.4, 1.33 / margin);
    return [focus.clone().addScaledVector(dir.normalize(), distance), focus];
  }
  let direction = new V(0.86, op.parked ? 0.37 : 0.245, -0.64),
    distance = Math.max(23, (0.62 * Math.max(span, len)) / margin, (span * 0.32) / (tan * height));
  if (op.angle === 'side') {
    direction.set(1, 0.018, 0);
    distance = Math.max(19, (len * 0.59) / margin, 3.8 / (tan * height));
  } else if (op.angle === 'top' || op.angle === 'belly') {
    direction.set(0, op.angle === 'top' ? 1 : -1, op.angle === 'top' ? 0.0001 : 0.012);
    distance = Math.max((span * 0.53) / margin, (len * 0.51) / (tan * height));
  }
  return [t.clone().addScaledVector(direction.normalize(), distance), t];
}
function inspectAngle(angle) {
  if (!op.inspect) return;
  op.angle = angle;
  cameraView(7);
}
$('model').onchange = (e) => {
  op.index = Number(e.target.value);
  cameraView(7);
};
$('angles').onclick = (e) => {
  if (e.target.id === 'parked') {
    op.parked = !op.parked;
    if (op.angle === 'belly') op.angle = null;
    cameraView(7);
  }
  if (e.target.dataset.angle) inspectAngle(e.target.dataset.angle);
  if (e.target.id === 'gear') {
    op.showGear = !op.showGear;
    $('gear').setAttribute('aria-pressed', String(op.showGear));
    renderer.shadowMap.needsUpdate = true;
  }
};
// Follow the green shirt at the forward tractor. Using the hips' deck
// position avoids pitching the camera with each footfall or head turn.
function crewAnchor() {
  if (crewSpot === 'driver') return air.group.userData.dutyTug?.moving.position;
  if (crewSpot !== 'watch') return null;
  const worker = air.group.userData.deckTeams?.[5];
  if (!worker) return null;
  const { x, z } = worker.motion ?? worker.watch(time);
  return new V(x, H, z);
}
function preset(n) {
  const portrait = camera.aspect < 0.91;
  if (n === 16) {
    const target = new V(0, 17.55, -7.95),
      fov = Math.tan(camera.fov * rad * 0.5);
    const distance = Math.max(108 / fov, 175 / (fov * 0.918 * camera.aspect)) + 20;
    return [new V(distance, 1, 0), target];
  }
  if (n === 15) {
    const d = ship.userData.measures.draft;
    if (hullSpot === 'bow') return [new V(10.7, -13, -179), new V(0, -5.6, -155.6)];
    const p = ship.userData.runningGear.screws[1].position.clone();
    if (hullSpot === 'shaft')
      return [p.clone().add(new V(5.8, -2.43, -11.93).multiplyScalar(portrait ? 1.32 : 1)), p];
    const stern = new V(2.3, 4.1 - d, 133.9);
    return [stern.clone().add(new V(39.2, -11.4, 28.7).multiplyScalar(portrait ? 1.36 : 1)), stern];
  }
  if (n === 14) {
    const mid = air.guard.position.clone().add(new V(0, 1.67, -0.96));
    const v = new V(1, 0.252, -0.613)
      .normalize()
      .multiplyScalar((year === 1986 ? 31.5 : 28.3) * Math.max(1, 1.626 / camera.aspect));
    return [mid.clone().add(v), mid];
  }
  if (n === 7 || n === 8) return inspection(n);
  if (n === 9 && op.mode === 'flag') return [new V(4.78, H + 1.77, -20.57), new V(2.53, H + 1.36, -17.42)];
  if (n === 9) {
    if (crewSpot === 'driver') {
      const p = air.group.userData.dutyTug.moving.position;
      const mid = p.clone().add(new V(-0.23, 0.609, -0.133));
      const offset = portrait ? new V(-4.01, 1.33, -3.4) : new V(-3.21, 1.08, -2.674);
      return [mid.clone().add(offset), mid];
    }
    if (crewSpot === 'watch') {
      const target = crewAnchor()
        .clone()
        .add(new V(0, 0.88, 0));
      const offset = new V(-1.23, 0.79, -4.82).multiplyScalar(portrait ? 1.1 : 1);
      return [target.clone().add(offset), target];
    }
    if (crewSpot === 'maintenance')
      return [
        portrait ? new V(6.18, 21.47, -23.9) : new V(9.85, 21.4, -20.23),
        portrait ? new V(11.63, 20.71, -26.22) : new V(11.03, 20.55, -25.84),
      ];
    if (crewSpot === 'officer')
      return [portrait ? new V(24.92, 21.33, -68.6) : new V(23.29, 21.39, -68.52), new V(18.7, 20.445, -68.21)];
    const target = new V(18.49, 20.53, -56.55);
    const from = portrait ? new V(20.18, 21.41, -62.5) : new V(20.08, 21.47, -61.22);
    return [from, target];
  }
  if (n === 10 || n === 11) {
    const bow = n === 10,
      z = (bow ? -158 : 159) * ship.scale.z;
    const target = bow ? new V(1.8, 2.56, z + 4.6) : new V(0, 3.45, z + 2.3);
    const offset = bow ? new V(19.7, 5.1, -29.4) : new V(32, 12, 44);
    return [offset.multiplyScalar(portrait ? 1.24 : 1).add(target), target];
  }
  if (n === 0 && golden && !dark && !portrait) return fit(new V(1, 0.169, -0.91), 1.02);
  if (n === 0) return fit(portrait ? new V(0.235, 0.665, -1) : new V(1, 0.538, -0.82));
  if (n === 1) return fit(portrait ? new V(-0.33, 0.67, 1) : new V(-0.86, 0.48, 0.94));
  if (n === 2) return fit(portrait ? new V(0.002, 1, -0.001) : new V(1, 7.9, -0.01));
  if (n === 12) {
    // Aerial portrait from just off the starboard bow. Set the pitch
    // from the apparent fore-and-aft rank spacing of the bow Skyhawks.
    return fit(new V(0.106, 0.641, -1), portrait ? 0.739 : 0.862);
  }
  const [from, target] = [
    [
      [26, 26.5, -85],
      [7, H + 1.9, -65],
    ],
    [
      [64, 47, bridgeZ - 42],
      [bridgeX, 38, bridgeZ],
    ],
    [
      [39, 11.32, lifts[0][1] - 2],
      [11, 10.23, lifts[0][1]],
    ],
    [
      [92, 8, -201],
      [4, 18, -77],
    ],
    [
      [0, 92, -72],
      [-5.1, H, -18.5],
    ],
  ][n === 13 ? 4 : n - 3];
  const focus = new V(...target),
    dir = new V(...from).sub(focus);
  return [dir.multiplyScalar(Math.max(1, 1.23 / camera.aspect)).add(focus), focus];
}
function move(pair, immediate = false) {
  transition = {
    from: camera.position.clone(),
    aim: orbit.target.clone(),
    to: pair[0],
    target: pair[1],
    age: 0,
    duration: reduce || immediate ? 0 : 1.05,
  };
  if (!transition.duration) {
    camera.position.copy(pair[0]);
    orbit.target.copy(pair[1]);
    transition = null;
    orbit.update();
  }
}
function closeViews() {
  $('views').hidden = true;
  $('choose').setAttribute('aria-expanded', 'false');
}
// Short-distance presets use the same controls and scale as free orbit.
const detailShots = ['cranial', 'canopy', 'nozzle', 'breaker', 'landing', 'tread', 'cloth', 'plates'];
let nextShot = 0;
function closeLook(index = nextShot) {
  if (op.mode !== 'idle') return;
  const portrait = camera.aspect < 0.91;
  let eye, target;
  if (index === 0) {
    crewSpot = 'officer';
    cameraView(9, true);
    target = new V(18.68, 21.17, -68.235);
    eye = target.clone().addScaledVector(new V(-0.328, 0.076, -0.769), portrait ? 1.47 : 1);
  } else if (index >= 4) {
    const [viewId, px, py, pz, tx, ty, tz] = [
      [3, -2.11, 25.41, 133.42, -10.2, 19.6, 83.26],
      [3, -5.87, 20.39, 98.88, -7.42, 19.6, 96.91],
      [9, 18.48, 21.011, -68.875, 18.67, 20.91, -68.261],
      [10, 12.47, 5.85, -151.25, 2.63, 5.44, -151.75],
    ][index - 4];
    if (viewId === 9) crewSpot = 'officer';
    cameraView(viewId, true);
    target = new V(tx, ty, tz);
    eye = target.clone().addScaledVector(new V(px - tx, py - ty, pz - tz), portrait ? 1.47 : 1);
  } else if (index === 3) {
    cameraView(10, true);
    target = new V(1.7, 1.82, -156);
    eye = target.clone().addScaledVector(new V(5.1, 1.85, -11.3), portrait ? 1.4 : 1);
  } else {
    op.angle = null;
    op.index = 0;
    op.parked = false;
    cameraView(index === 1 ? 3 : 7, true);
    if (index === 1) simulate(op, air, fx, year, time, night);
    const jet = air.jet;
    jet.updateWorldMatrix(true, true);
    if (index === 1) {
      const hood = jet.getObjectByName('Canopy');
      const bounds = new T.Box3().setFromObject(hood, true);
      const span = bounds.max.z - bounds.min.z;
      target = bounds.getCenter(new V());
      target.z -= span * 0.063;
      target.y -= 0.2;
      eye = target
        .clone()
        .addScaledVector(new V(1.02, 0.239, -0.435), Math.max(2.76, span * 0.86) * (portrait ? 1.52 : 1));
    } else {
      const [x, y, z, r] = engineStations[op.type];
      target = jet.localToWorld(new V(x, y, z - 0.37 * r));
      eye = target.clone().addScaledVector(new V(1.81, 0.978, 2.63), r * (portrait ? 1.64 : 1));
    }
  }
  nextShot = (index + 1) % detailShots.length;
  custom = true;
  move([eye, target], true);
  $('viewname').textContent = [
    'Catapult officer',
    'Cockpit',
    'Exhaust',
    'Bow spray',
    'Landing area',
    'Arresting wire',
    'Flight gear',
    'Hull plating',
  ][index];
}
function cameraView(index, now = false) {
  if (index === 17) return closeLook();
  if (index >= 15 && op.mode !== 'idle') return;
  if (view !== index) ruler.toggle(false);
  if (view >= 15 || index >= 15) {
    // Cross the air/water boundary with a cut so the lens never clips a swell.
    now = true;
    orbit.maxPolarAngle = Math.PI;
  }
  $('subViews').hidden = index < 15;
  if (index >= 15) {
    const active = index === 16 ? 'profile' : hullSpot;
    for (const b of $('subViews').querySelectorAll('[data-hull]'))
      b.setAttribute('aria-pressed', String(active === b.dataset.hull));
  }
  if (index === 14 && op.mode === 'flag') return;
  if (index === 9 && op.mode === 'flag') crewSpot = 'team';
  if (index === 7 && view === 14 && air.guard && op.mode === 'idle') op.index = air.guard.index;
  // Long lens for the measurement elevation minimizes foreshortening.
  camera.fov = index === 16 ? 10 : index === 12 ? 25 : 34;
  orbit.maxDistance = index === 16 ? 10500 : 1550;
  camera.updateProjectionMatrix();
  const inspecting = index === 7 || index === 8;
  if (inspecting && op.mode !== 'idle') return;
  op.officerIntro = false;
  $('crewViews').hidden = index !== 9 || op.mode === 'flag';
  if (index === 9)
    for (const btn of $('crewViews').children)
      btn.setAttribute('aria-pressed', String(btn.dataset.crew === crewSpot));
  $('waterControls').hidden = op.mode !== 'idle' || ![6, 10, 11, 15, 16].includes(index);
  $('throttle').value = String(op.order ?? 24);
  $('order').textContent = $('throttle').value + ' kn';
  orbit.minDistance =
    index >= 15 || inspecting || index === 14 || (index === 9 && crewSpot === 'driver') ? 0.18 : 0.34;
  if (inspecting) {
    if (index === 8) {
      op.parked = false;
      op.index = air.practiceIndex;
      op.angle = null;
    }
    op.index ??= 0;
    op.inspect = op.parked ? new V(7.1, H + 0.0005, -65) : new V(107, 107, -54);
    op.type = air.types[op.index].type;
    air.select(op.index, !!op.parked);
    // Keep the selected aircraft, its stores and the camera in the same
    // frame, including the first paint after switching eras or pausing.
    simulate(op, air, fx, year, time, night);
    const { size } = air;
    $('model').replaceChildren(...air.types.map(({ label }, i) => new Option(label, i, false, op.index === i)));
    const rotor = rotorData(op.type);
    $('measure').textContent =
      index === 8
        ? years[year].load
        : rotor && !op.parked
          ? size.z.toFixed(2) + ' m turning  ·  ' + size.x.toFixed(2) + ' m rotor'
          : size.z.toFixed(2) + ' m long  ·  ' + size.x.toFixed(2) + (op.parked ? ' m wide' : ' m span');
    $('parked').setAttribute('aria-pressed', String(!!op.parked));
    $('belly').disabled = !!op.parked;
    $('gear').disabled = !!op.parked || !!rotor?.fixed;
    $('gear').title = rotor?.fixed ? 'Fixed landing gear' : 'Toggle landing gear';
    $('gear').setAttribute('aria-pressed', String(!!op.showGear));
    for (const e of $('angles').querySelectorAll('[data-angle]'))
      e.setAttribute('aria-pressed', String(e.dataset.angle === op.angle && index === 7));
  } else if (op.mode === 'idle') {
    op.inspect = null;
    op.angle = null;
    op.index = 0;
    op.type = air.types[0].type;
    op.parked = false;
    air.select();
  }
  // Keep the activity buttons in sync with the inspected aircraft.
  if (op.mode === 'idle') {
    const i = flightIndex();
    const label = air.types[i].label.split(' ')[0];
    for (const id of ['launch', 'trap']) {
      const button = $(id);
      button.title =
        (id === 'launch' ? 'Launch ' : 'Night trap · ') +
        label +
        (i === air.practiceIndex && id === 'launch' ? ' · practice drop' : '');
      button.setAttribute('aria-label', button.title);
      if (id === 'launch') button.lastChild.nodeValue = inspecting ? 'Launch ' + label : 'Launch';
    }
  }
  $('airframe').hidden = !inspecting;
  renderer.shadowMap.needsUpdate = true;
  tracking = false;
  orbit.zoomToCursor = true;
  view = index;
  priorAnchor = null;
  if (view === 14) {
    air.guard.update(time, night, op.speed, true);
    priorAnchor = air.guard.position.clone();
  }
  if (view === 9 && crewSpot === 'driver') {
    const truck = air.group.userData.dutyTug;
    truck.update(time);
    priorAnchor = truck.moving.position.clone();
  }
  if (view === 9 && crewSpot === 'watch') priorAnchor = crewAnchor();
  custom = false;
  priorTarget = null;
  closeViews();
  $('viewname').textContent =
    index === 15
      ? 'Underwater'
      : index === 16
        ? 'Hull profile'
        : index === 14
          ? 'Plane guard · ' + air.guard.label
          : index === 9 && op.mode === 'flag'
            ? 'Ship’s company'
            : views[index] || (index === 12 ? '1963 salute' : 'Ensign detail');
  Array.from($('views').children).forEach((e, i) => e.classList.toggle('sel', Number(e.dataset.view) === index));
  frameFlag();
  move(preset(index), now);
  if (!now && op.mode === 'idle' && [3, 4, 5, 6, 7, 9, 10, 11, 14].includes(index))
    archive.scene(story(), 'camera');
}
window.addEventListener('resize', () => {
  resize();
  if (archive.open) frameArchive($('voices'));
  else frameFlag();
  if (!custom && !tracking && !op.officerIntro) cameraView(view, true);
});
function pause(value) {
  paused = value;
  $('pause').innerHTML = icon(paused ? 'play' : 'pause');
  $('pause').title = paused ? 'Resume · Space' : 'Pause · Space';
  $('speed').textContent = paused ? 'Ⅱ' : Math.round(op.speed * 1.94384);
}
function light(value) {
  dark = !!value;
  $('sunset').classList.toggle('on', golden && !dark);
  $('sunset').setAttribute('aria-pressed', String(golden && !dark));
  $('day').innerHTML = icon(dark ? 'sun' : 'moon');
  $('day').title = dark ? (golden ? 'Sunset · N' : 'Daylight · N') : 'Night lighting · N';
  $('day').setAttribute('aria-label', $('day').title);
}
function updateText(copy) {
  if (!copy) {
    $('event').hidden = true;
    return;
  }
  $('event').hidden = false;
  const [title, desc, action, cmd, alt, second] = copy;
  $('readout').innerHTML = '<strong>' + title + '</strong>' + desc;
  $('reactors').hidden = op.mode !== 'scram';
  $('guidance').hidden = op.stage !== 'manual';
  for (const [id, label, key] of [
    ['act', action, cmd],
    ['alt', alt, second],
  ]) {
    $(id).hidden = !label;
    $(id).textContent = label || '';
    $(id).dataset.action = key || '';
  }
  $('pause').hidden = op.mode === 'flag';
  frameFlag();
}
function flightIndex() {
  // Stationary display aircraft remain in the deck park for these sorties.
  return displayOnly(air.types[op.index]?.type) ? 0 : op.index || 0;
}
function start(mode, y = year) {
  ruler.toggle(false);
  const exercise = mode === 'exercise';
  if (exercise) mode = 'launch';
  const chosen =
    y === year && op.mode !== 'flag' && (mode === 'trap' || (mode === 'launch' && op.inspect)) ? flightIndex() : 0;
  if (op.mode === 'trap') light(priorDark);
  if (op.mode === 'flag' && mode !== 'flag' && mode !== 'era') y = priorYear;
  if (mode === 'flag') {
    priorYear = year;
    priorDark = dark;
    light(false);
  } else if (op.mode === 'flag') light(priorDark);
  if (mode === 'trap') {
    priorDark = dark;
    light(true);
  }
  if (mode === 'era') mode = 'idle';
  if (mode !== 'idle') archive.close();
  if (mode === 'flag') y = 1963;
  if (!ship || y !== year || mode === 'flag' || op.mode === 'flag') setup(y, mode === 'flag');
  const index = exercise ? air.practiceIndex : chosen;
  air.select(index);
  document.body.classList.toggle('busy', mode !== 'idle');
  $('airframe').hidden = true;
  $('waterControls').hidden = true;
  $('crewViews').hidden = true;
  for (const i of [14]) $('views').querySelector('[data-view="' + i + '"]').hidden = mode === 'flag';
  flagMono = mode === 'flag';
  canvas.classList.toggle('mono', flagMono && !lens.ready);
  if (mode === 'idle' && op.mode !== 'idle') sound.stopVoice();
  camera.fov = 34;
  camera.updateProjectionMatrix();
  op = newOp(mode);
  frameFlag();
  op.index = index;
  op.type = air.types[index].type;
  pause(false);
  previousStage = '';
  priorTarget = null;
  transition = null;
  custom = false;
  closeViews();
  renderer.shadowMap.needsUpdate = true;
  if (view >= 15 && (mode === 'launch' || mode === 'trap')) {
    view = 0;
    orbit.maxDistance = 1550;
    orbit.maxPolarAngle = Math.PI;
  }
  if (mode === 'launch' && view === 9 && crewSpot === 'officer') {
    cameraView(9, true);
    op.officerIntro = true;
    $('crewViews').hidden = true;
  } else if (mode === 'launch' || mode === 'trap') {
    tracking = true;
    $('viewname').textContent = air.types[op.index].label.split(' ')[0] + ' chase';
    orbit.zoomToCursor = false;
  } else {
    orbit.zoomToCursor = true;
    if (mode === 'scram') {
      cameraView(4);
      sound.bell();
    } else cameraView(mode === 'flag' ? 12 : 0);
  }
  if (mode !== 'idle') archive.scene(story());
}
function act(cmd) {
  if (cmd === 'exit') {
    start('idle');
    return;
  }
  pause(false);
  if (cmd === 'exercise') return start('exercise');
  if (cmd === 'release' && !op.drop && op.stage === 'ready' && op.index === air.practiceIndex && fx.bomb.visible) {
    transition = null;
    orbit.zoomToCursor = false;
    $('crewViews').hidden = true;
    release(op, fx, sea.surfaceAt);
    tracking = true;
    custom = false;
    priorTarget = null;
  }
  if (cmd === 'hook') op.hookAt = op.elapsed;
  if (cmd === 'manual') {
    $('crewViews').hidden = true;
    const index = op.index;
    op = newOp('trap');
    op.index = index;
    op.type = air.types[index].type;
    op.manual = true;
    op.hookAt = 0;
    tracking = true;
    custom = false;
    priorTarget = null;
    transition = null;
  }
  if (cmd === 'trap') start('trap');
  if (cmd === 'hold') op.step = 1;
  if (cmd === 'slow') {
    op.step = 2;
    op.at = op.elapsed;
  }
  if (cmd === 'color') {
    flagMono = !flagMono;
    canvas.classList.toggle('mono', flagMono && !lens.ready);
    $('act').textContent = flagMono ? 'View in color' : 'Black & white';
  }
  if (cmd === 'inspect') cameraView(view === 13 ? 12 : 13);
}
function toggleLog() {
  archive.close();
  $('journal').open ? $('journal').close() : $('journal').showModal();
}
let pendingPaint, paintSince;
function prepareDetail() {
  // Don't re-rasterize several large charts just flying past a row of parked aircraft.
  const direct = op.inspect || view === 3 || tracking;
  const paint = direct ? air.paint : orbit.getDistance() < 23 ? air.paintAt(orbit.target) : null;
  if (pendingPaint !== paint) {
    pendingPaint = paint;
    paintSince = performance.now();
  }
  if (paint && (direct || performance.now() - paintSince > 145))
    resolveChart(paint, renderer.capabilities.maxTextureSize);
  air.detail(camera);
  bayTeams.update(ship, camera, time, year);
}
function snapshot() {
  landing.focusSockets(camera);
  prepareDetail();
  lens.render(scene, camera, time, night, flagMono, view === 15 ? sea.ocean.material.uniforms : null);
  const src = document.createElement('canvas');
  src.width = canvas.width;
  src.height = canvas.height;
  const ctx = src.getContext('2d');
  if (flagMono && !lens.ready) ctx.filter = 'grayscale(1) contrast(1.12)';
  ctx.drawImage(canvas, 0, 0);
  src.toBlob(
    (blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'Enterprise-' + year + '-' + Math.round(time) + '.jpg';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    },
    'image/jpeg',
    0.97,
  );
}
async function wide() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('ui').hidden = true;
  }
}
function story() {
  if (op.mode === 'trap') return 'recovery';
  if (op.mode === 'launch') return 'gear';
  if (op.mode === 'flag') return 'service';
  if (op.mode === 'scram') return 'aboard';
  if (view === 4) return 'voyage';
  if (view === 5 || (view === 9 && crewSpot === 'team')) return 'aboard';
  if ([3, 7, 8, 9].includes(view)) return 'gear';
  return 'sea';
}
function audio() {
  if (sound.enabled) toggleSound();
  else {
    enableSound();
    archive.scene(story(), op.mode === 'idle' ? 'opening' : 'action');
  }
}
function enableSound() {
  if (paused) pause(false);
  if (!sound.enabled) toggleSound();
}
function toggleSound() {
  const enabled = sound.toggle();
  $('sound').classList.toggle('on', enabled);
  $('sound').innerHTML = icon(enabled ? 'sound' : 'mute');
  $('sound').title = enabled ? 'Mute · M' : 'Hear crew and ship sounds · M';
  $('sound').setAttribute('aria-label', $('sound').title);
}
for (const n of Object.keys(years))
  $('year' + n).onclick = () => {
    const { inspect, angle, showGear, parked, type, index } = op;
    const oldYear = year;
    const previous = view;
    const compare = op.mode === 'idle' && [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 14, 15, 16].includes(previous);
    const { speed, order } = op;
    // A manually framed hull detail should stay in view, even on a
    // paused scene. Do not glide back to a preset when comparing years.
    const fixed = compare && custom ? [camera.position.clone(), orbit.target.clone()] : null;
    const oldTug = previous === 9 ? crewAnchor()?.clone() : null;
    const still = paused && op.mode === 'idle';
    start('era', Number(n));
    if (compare) {
      op.speed = speed;
      op.order = order;
      cameraView(previous, !!fixed);
      if (fixed) {
        if (oldTug && priorAnchor) {
          const delta = priorAnchor.clone().sub(oldTug);
          fixed.forEach((v) => v.add(delta));
        }
        free();
        move(fixed, true);
      }
    }
    if (inspect) {
      // Keep like aircraft in the frame through the three deployments.
      if (oldYear === year) op.index = index;
      else if (rotorData(type)) op.index = air.guard.index;
      else if (['E1', 'E2'].includes(type)) op.index = air.types.findIndex((t) => ['E1', 'E2'].includes(t.type));
      else if (type === 'EA6')
        op.index = Math.max(
          0,
          air.types.findIndex((t) => t.type === 'EA6'),
        );
      op.angle = angle;
      op.showGear = showGear;
      op.gearProgress = +!!showGear;
      op.parked = parked;
      cameraView(previous);
    }
    if (still) pause(true);
  };
for (const id of ['launch', 'trap', 'scram', 'flag']) $(id).onclick = () => start(id);
for (const id of ['act', 'alt']) $(id).onclick = () => act($(id).dataset.action);
function sunset(enabled) {
  golden = enabled;
  light(false);
  if (op.mode === 'idle' && view === 0 && !custom) cameraView(0);
}
$('sunset').onclick = () => sunset(!golden || dark);
$('day').onclick = () => light(!dark);
$('wide').onclick = wide;
$('pause').onclick = () => pause(!paused);
$('exit').onclick = () => start('idle');
$('home').onclick = () => start('idle');
$('sound').onclick = audio;
$('log').onclick = $('back').onclick = toggleLog;
$('journal').onclick = (e) => {
  if (e.target === $('journal') && Math.abs(e.clientX - innerWidth / 2) > $('journal').offsetWidth * 0.5)
    toggleLog();
};
$('choose').onclick = () => {
  $('views').hidden = !$('views').hidden;
  $('choose').setAttribute('aria-expanded', String(!$('views').hidden));
};
$('views').onclick = (e) => {
  const b = e.target.closest('[data-view]');
  if (b) {
    op.angle = null;
    cameraView(Number(b.dataset.view));
  }
};
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#camera')) closeViews();
});
function free() {
  op.officerIntro = false;
  transition = null;
  custom = true;
  closeViews();
  if (!tracking) {
    $('viewname').textContent = 'Free orbit';
    orbit.zoomToCursor = true;
  }
}
orbit.addEventListener('start', free);
// An inspection starts with the pivot *inside* the airframe. On approach
// use the actual surface under the pointer, preserving the current bearing.
// Otherwise the next dolly can punch straight through a canopy or pylon.
const cursorRay = new T.Raycaster();
let lastWheelPick = -Infinity;
canvas.addEventListener(
  'wheel',
  (e) => {
    const guard = view === 14 && op.guard;
    const sub = view >= 15;
    const truck = view === 9 && crewSpot === 'driver' && air.group.userData.dutyTug?.moving;
    if (e.deltaY >= 0 || tracking || (!op.inspect && !guard && !truck && !sub) || !orbit.zoomToCursor) return;
    const now = performance.now();
    if (now - lastWheelPick < 105 && Math.abs(e.deltaY) < 140) return;
    lastWheelPick = now;
    cursorRay.setFromCamera({ x: (e.clientX * 2) / innerWidth - 1, y: 1 - (e.clientY * 2) / innerHeight }, camera);
    const hit = cursorRay
      .intersectObjects(
        sub
          ? [
              ship.userData.runningGear.group,
              ...ship.children.filter((c) => c.name.endsWith(' shell') || c.name === 'Transom'),
            ]
          : truck
            ? [truck]
            : guard
              ? [air.guard.group]
              : [air.jet, fx.bomb, fx.other, fx.mountsGroup],
        true,
      )
      .find(({ object }) => {
        if (!object.isMesh || object.material.isShaderMaterial) return false;
        for (let part = object; part; part = part.parent) if (!part.visible) return false;
        return true;
      });
    if (!hit || hit.distance > orbit.getDistance() * 1.9) return;
    const forward = camera.getWorldDirection(new V());
    const distance = cursorRay.ray.direction.dot(forward) * hit.distance;
    orbit.target.copy(camera.position).addScaledVector(forward, Math.max(orbit.minDistance, distance));
  },
  { capture: true, passive: true },
);
canvas.addEventListener('dblclick', (ev) => {
  if (ruler.active) return;
  const ray = new T.Raycaster();
  ray.setFromCamera({ x: (ev.clientX / innerWidth) * 2 - 1, y: 1 - (ev.clientY / innerHeight) * 2 }, camera);
  const objects = [ship, fx.bomb, fx.other, fx.mountsGroup];
  if (op.guard) objects.push(air.guard.group);
  const pick = ray.intersectObjects(objects, true).find((h) => {
    if (!h.object.isMesh) return false;
    for (let obj = h.object; obj; obj = obj.parent) if (!obj.visible) return false;
    return true;
  });
  if (!pick) {
    cameraView(0);
    return;
  }
  if (view === 9 && crewSpot === 'driver') {
    let aboard = false;
    for (let o = pick.object; o; o = o.parent) if (o === air.group.userData.dutyTug?.moving) aboard = true;
    if (!aboard) {
      view = 0;
      priorAnchor = null;
      $('crewViews').hidden = true;
    }
  }
  let onGuard = false;
  for (let o = pick.object; o; o = o.parent) if (o === air.guard?.group) onGuard = true;
  if (onGuard) {
    view = 14;
    priorAnchor = air.guard.position.clone();
  } else if (view === 14) {
    view = 0;
    priorAnchor = null;
  }
  const distance = clamp(pick.distance * 0.228, op.inspect || onGuard ? 0.26 : 0.48, 46);
  tracking = false;
  free();
  const next = pick.point.clone().addScaledVector(ray.ray.direction, -distance);
  move([next, pick.point]);
});
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || $('journal').open) return;
  if (e.target.matches?.('#localCredit input')) return;
  if (e.target === $('model') && [' ', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
  const key = e.key.toLowerCase();
  if (key === 'v') {
    closeViews();
    archive.toggle();
    return;
  }
  if (key === 'escape' && archive.open) {
    archive.close();
    return;
  }
  if (e.target.closest?.('#voices') && (key === ' ' || e.target.tagName === 'AUDIO')) return;
  if (key === 'd' && op.mode === 'idle') ruler.toggle();
  if (key === 'escape') {
    if (ruler.active) {
      ruler.toggle(false);
      return;
    }
    if ($('ui').hidden) {
      $('ui').hidden = false;
      frameFlag();
    } else if (!$('views').hidden) closeViews();
    else start('idle');
  }
  if (key === ' ') {
    e.preventDefault();
    pause(!paused);
  }
  if (key === 'h') {
    archive.close();
    $('ui').hidden = !$('ui').hidden;
    frameFlag();
  }
  if (key === 'j') closeLook();
  if (key === 'k') cameraView(16);
  if (key === 'u') {
    hullSpot = 'shaft';
    cameraView(15);
  }
  if (key === 'g') cameraView(14);
  if (key === 'n') light(!dark);
  if (key === 'l') sunset(!golden || dark);
  if (key === 'f') wide();
  if (key === 'm') audio();
  if (key === 'i') toggleLog();
  if (key === 'p') snapshot();
  if (key === 'r') start('idle');
  if (['c', 'b', 'w'].includes(key)) cameraView(9 + 'cbw'.indexOf(key));
  if ('123456789'.includes(key)) {
    op.angle = null;
    cameraView(Number(key) - 1);
  }
});
for (const btn of $('subViews').querySelectorAll('[data-hull]'))
  btn.onclick = () => {
    const next = btn.dataset.hull;
    if (next !== 'profile') hullSpot = next;
    cameraView(next === 'profile' ? 16 : 15);
  };
for (const btn of $('crewViews').children)
  btn.onclick = () => {
    crewSpot = btn.dataset.crew;
    cameraView(9);
  };
$('throttle').oninput = () => {
  op.order = Number($('throttle').value);
  $('order').textContent = op.order + ' kn';
  if (paused) pause(false);
};
const held = new Set();
for (const [id, sign] of [
  ['port', -1],
  ['starboard', 1],
]) {
  const btn = $(id);
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    held.add(sign);
  };
  btn.onlostpointercapture = () => held.delete(sign);
}
window.addEventListener('blur', () => held.clear());
for (const event of ['keydown', 'keyup'])
  window.addEventListener(event, (e) => {
    const sign = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (!sign || e.target.matches?.('#localCredit input')) return;
    if (event === 'keyup') held.delete(sign);
    else if (op.manual && !$('journal').open) {
      held.add(sign);
      e.preventDefault();
    }
  });
function pilot(dt) {
  if (!op.manual || op.lock) return;
  const input = Number(held.has(1)) - Number(held.has(-1));
  const gust = 0.83 + 0.48 * Math.sin(op.elapsed * 1.41);
  op.stick = mix(op.stick, input, 1 - Math.exp(-dt * 5.6));
  op.error = clamp(op.error + (op.stick * 5.4 + gust) * dt, -12, 12);
  $('error').style.left = 50 + op.error * 3.9 + '%';
  if (op.elapsed >= 8.48) {
    op.lock = true;
    op.waveoff = Math.abs(op.error) > 2.4;
  }
}
function updateCamera(dt) {
  // Stay with the officer until the exhaust clears his station, then cut
  // to the airborne camera. A manual orbit cancels this automatic cut.
  if (op.officerIntro && op.elapsed >= 3.66) {
    op.officerIntro = false;
    tracking = true;
    priorTarget = null;
    $('viewname').textContent = air.types[op.index].label.split(' ')[0] + ' chase';
    orbit.zoomToCursor = false;
  }
  const anchor = view === 14 && op.guard ? air.guard.position : view === 9 ? crewAnchor() : null;
  if (!tracking && anchor) {
    const p = anchor;
    if (priorAnchor) {
      const delta = p.clone().sub(priorAnchor);
      if (transition) {
        transition.to.add(delta);
        transition.target.add(delta);
      } else {
        camera.position.add(delta);
        orbit.target.add(delta);
      }
    }
    priorAnchor = p.clone();
  }
  if (tracking && op.follow) {
    const p = op.focus;
    if (custom && priorTarget) {
      const delta = p.clone().sub(priorTarget);
      camera.position.add(delta);
      orbit.target.add(delta);
    } else {
      orbit.target.copy(p);
      camera.position.copy(p).addScaledVector(op.camera, Math.max(1, 1.16 / camera.aspect));
    }
    priorTarget = p.clone();
  } else if (transition) {
    let a = transition;
    a.age += dt;
    const progress = smooth(a.age / a.duration);
    orbit.target.lerpVectors(a.aim, a.target, progress);
    if (op.inspect && a.aim.distanceTo(a.target) < 15) {
      // Orbit around the subject when moving between opposite views.
      const from = new T.Spherical().setFromVector3(a.from.clone().sub(a.aim));
      const to = new T.Spherical().setFromVector3(a.to.clone().sub(a.target));
      const turn = to.theta - from.theta;
      const yaw = from.theta + progress * Math.atan2(Math.sin(turn), Math.cos(turn));
      const distance = Math.exp(mix(Math.log(from.radius), Math.log(to.radius), progress));
      camera.position.setFromSphericalCoords(distance, mix(from.phi, to.phi, progress), yaw).add(orbit.target);
    } else {
      camera.position.lerpVectors(a.from, a.to, progress);
      camera.position.y += Math.sin(progress * Math.PI) * Math.min(74, a.from.distanceTo(a.to) * 0.21);
    }
    if (progress === 1) transition = null;
  }
  const floor = (op.inspect && op.parked) || (view === 9 && !tracking) ? H + 0.13 : 3.8;
  orbit.maxPolarAngle =
    view >= 15
      ? Math.PI
      : Math.acos(
          clamp(
            (floor - orbit.target.y) / Math.max(orbit.getDistance(), 0.1),
            op.inspect ? -0.99999999 : -0.92,
            0.96,
          ),
        );
  orbit.update();
  if (view === 15) {
    orbit.target.y = Math.min(-1.82, orbit.target.y);
    camera.position.y = Math.min(-1.67, camera.position.y);
    camera.lookAt(orbit.target);
  } else if (view !== 16 && camera.position.y < 3.5) {
    camera.position.y = 3.5;
    camera.lookAt(orbit.target);
  }
  // Retain centimetre depth precision on the deck even in the high photo view.
  const near =
    view === 16 && orbit.getDistance() > 415
      ? orbit.getDistance() - 410
      : clamp(orbit.getDistance() * 0.017, 0.015, 3.5);
  if (Math.abs(camera.near - near) > 0.05 * near) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  const bearing =
    (Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z) * 180) / Math.PI;
  $('bearing').setAttribute('transform', 'rotate(' + bearing + ')');
}
let frames = 0,
  rate = 0,
  since = 0,
  prevShadow = 0,
  prevSurvey = -10,
  previousShot = null;
function run(now) {
  const dt = Math.min(0.08, (now - last) * 0.001);
  last = now;
  if (!paused && !$('journal').open) {
    time += dt;
    if (op.stage !== 'missed' && op.impact < 4.45) op.elapsed += dt;
    if (op.stage === 'ready' && op.elapsed > 25 && !op.drop && !op.held) {
      op.held = true;
      pause(true);
    }
    if (op.inspect) op.gearProgress = clamp((op.gearProgress || 0) + (op.showGear ? 1 : -1) * dt * 1.4);
    if (op.mode === 'idle' && op.order != null) {
      const change = op.order * (1852 / 3600) - op.speed;
      op.speed += clamp(change, -dt * 2.7, dt * 2.7);
    }
    pilot(dt);
  }
  night = mix(night, dark ? 1 : 0, 1 - Math.exp(-dt * 2.7));
  if (Math.abs(night - Number(dark)) < 0.001) night = Number(dark);
  const copy = simulate(op, air, fx, year, time, night);
  watchClock.value = time;
  windLoad.value = Math.min(1.35, 0.19 + op.speed / 16 + op.plates * 0.33);
  hotAir(air.jet, engineStations[op.type === 'F18F' ? 'F18' : op.type], op.power, time, camera);
  trackContact(air, year, op);
  op.guard = op.inspect ? null : air.guard;
  air.guard?.update(time, night, op.speed, !!op.guard);
  if (previousStage !== op.stage) {
    updateText(copy);
    previousStage = op.stage;
    sound.cue(op.stage);
    if (op.stage === 'trapped') archive.scene('wire');
    if (tracking && op.drop) $('viewname').textContent = op.impact < 0 ? 'Practice bomb' : 'Splashdown';
  }
  if (!paused) $('speed').textContent = Math.round(op.speed * 1.94384);
  sea.update(time, night, op.speed, ship, op, golden && !dark);
  if ((op.inspect && !op.parked) || (view === 14 && !tracking)) {
    // Sunlit haze reflected from the ocean lifts detail under the wing.
    sea.fill.groundColor.setHex(0xa7b6c2);
    sea.fill.intensity *= 1.15;
  } else sea.fill.groundColor.setHex(0x647784);
  landing.update(
    night,
    op.plates,
    op.hook ? op.hook.clone().multiply(new V(1, 1, 1 / ship.scale.z)) : null,
    97,
    op,
    air.jet,
    year,
    ship.scale.z,
  );
  updateCamera(dt);
  island.userData.update(time, night, op.mode, camera.position);
  dive.update(view, ship, camera, air, time, night, op.speed, canvas.height);
  air.guard?.detail(camera);
  sound.update(
    time,
    op.power,
    air.jet.position.distanceTo(camera.position),
    op.noise,
    paused || $('journal').open,
    op,
    camera,
    air.jet,
    sea.wake.bowLevel,
    air.group.userData.deckTeams,
    air.group.userData.dutyTug,
    view === 15 ? ship.userData.runningGear : null,
    air.spots,
  );
  archive.update(paused || $('journal').open);
  // Increase shadow texel density for the airframe close-ups.
  const chase = tracking && op.follow && !op.drop && Math.abs(air.jet.position.z) > 185;
  const closeCrew =
    !tracking &&
    !op.inspect &&
    (view === 9 || orbit.getDistance() < 13) &&
    Math.abs(orbit.target.y - (H + 1)) < 2.4 &&
    Math.abs(orbit.target.x) < 43 &&
    Math.abs(orbit.target.z) < 155;
  const followGuard = !tracking && view === 14 && op.guard;
  const target =
    op.inspect || (followGuard ? air.guard.position : chase ? air.jet.position : closeCrew ? orbit.target : null);
  if (
    chase ||
    followGuard ||
    target !== sea.detail ||
    (closeCrew && target.distanceToSquared(sea.sun.target.position) > 0.25)
  ) {
    sea.detail = target;
    const { sun } = sea;
    const tgt = sun.target.position;
    sun.position.sub(tgt);
    tgt.copy(target || new V());
    sun.position.add(tgt);
    sun.target.updateMatrixWorld();
    sun.shadow.camera.zoom = closeCrew ? 17 : target ? 7 : 1;
    sun.shadow.normalBias = closeCrew ? 0.003 : target ? 0.012 : 0.092;
    sun.shadow.bias = closeCrew ? -0.000008 : target ? -0.000025 : -0.00019;
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }
  const moving =
    (op.inspect && op.gearProgress > 0 && op.gearProgress < 1) ||
    (op.mode === 'launch' && op.elapsed < 5.55) ||
    (op.mode === 'trap' && op.elapsed > 7.4 && op.elapsed < 12);
  if (moving || time - prevShadow > (closeCrew ? 0.045 : 0.2)) {
    renderer.shadowMap.needsUpdate = true;
    prevShadow = time;
  }
  // Keep the wide light in step with flight operations. Retain it through
  // each close shadow update while the work parties move in the foreground.
  if (previousShot !== op || time - prevSurvey > (moving ? 0.047 : target ? 0.145 : 0.79)) {
    prevSurvey = time;
    previousShot = op;
    sea.survey.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
  }
  landing.focusSockets(camera);
  prepareDetail();
  reflectDeck(scene, sea, air.jet, camera, orbit.target, time, view === 9);
  lens.render(scene, camera, time, night, flagMono, view === 15 ? sea.ocean.material.uniforms : null);
  ruler.draw(view === 16 && !custom && !archive.open, ship.userData.measures, night);
  if (!frames) $('loading')?.remove();
  frames++;
  if (now - since >= 1300) {
    rate = Math.round((1000 * frames) / (now - since));
    since = now;
    frames = 0;
  }
  requestAnimationFrame(run);
}
function openScene() {
  archive.close();
  const raw = location.hash.slice(1);
  const parts = raw.match(/^(1963|1986|2012)\/(.+)$/);
  const name = parts ? parts[2] : raw;
  if (name === 'sunset') {
    golden = true;
    priorDark = false;
    light(false);
  }
  if (name === 'voices') {
    start('era', 2012);
    cameraView(1, true);
    if (sound.enabled) archive.scene('sea', 'opening');
    return;
  }
  const formation = name === 'salute' || name === 'ranks';
  if (!ship && formation) priorYear = 2012;
  if (formation) {
    start('flag');
    cameraView(name === 'ranks' ? 9 : 12, true);
  } else {
    start('era', parts ? Number(parts[1]) : [1963, 1986, 2012].includes(Number(name)) ? Number(name) : 2012);
    if (parts && /^\d+$/.test(name)) {
      const i = air.types.findIndex((t) => t.id === Number(name));
      if (i !== -1) {
        op.index = i;
        cameraView(7, true);
        return;
      }
    }
    crewSpot = ['maintenance', 'driver', 'officer', 'watch'].includes(name) ? name : 'team';
    hullSpot = name === 'forefoot' ? 'bow' : name === 'screws' ? 'screws' : 'shaft';
    const cameras = new Map([
      ['screws', 15],
      ['underwater', 15],
      ['shaft', 15],
      ['forefoot', 15],
      ['keel', 16],
      ['hull', 16],
      ['aircraft', 7],
      ['practice', 8],
      ['crew', 9],
      ['maintenance', 9],
      ['driver', 9],
      ['watch', 9],
      ['officer', 9],
      ['bow', 10],
      ['wake', 11],
      ['guard', 14],
    ]);
    if (detailShots.includes(name)) closeLook(detailShots.indexOf(name));
    else cameraView(cameras.get(name) ?? 0, true);
  }
}

window.enterprise = () => ({
  error: op.error,
  manual: op.manual,
  year,
  kitLighting: !!air.group.getObjectByName('Catapult officer')?.getObjectByName('Cranial & hardware')?.geometry
    .userData.cavities,
  paintResolution: air.jet.getObjectByName('Airframe')?.material?.map?.image.width,
  lighting: [
    landing.surface.material.userData.skylight?.value.name,
    air.jet.getObjectByName('Airframe')?.geometry.userData.skyKey,
  ],
  model: air.jet.name,
  tractor: air.group.userData.dutyTug
    ? {
        position: air.group.userData.dutyTug.moving.position.toArray(),
        speed: air.group.userData.dutyTug.speed,
        following: view === 9 && crewSpot === 'driver' && !tracking,
      }
    : null,
  guard: op.guard
    ? { type: air.guard.type, position: air.guard.position.toArray(), following: view === 14 && !tracking }
    : null,
  parked: !!op.parked,
  airframeM: air.size.toArray(),
  inspection: !!op.inspect,
  angle: op.angle,
  storeCount: (fx.other.visible ? (op.type === 'A7' ? 5 : 1) : 0) + (fx.bomb.visible ? 1 : 0),
  practice: [fx.bomb, fx.other].map((b) => (b.visible ? b.position.toArray() : null)),
  lengthM: ship.userData.length,
  shipM: ship.userData.measures,
  stage: op.stage,
  elapsed: op.elapsed,
  paused,
  night,
  sunset: golden && !dark,
  fps: rate,
  mode: op.mode,
  ...lens.stats,
  position: camera.position.toArray(),
  aim: orbit.target.toArray(),
  jet: air.jet.position.toArray(),
  gear: op.gear,
  hook: op.hookDown,
  caught: !!op.hook,
  aircraft: air.spots.length + (air.jet.visible ? 1 : 0),
  sailors: air.group.userData.personnel,
  stars: air.group.userData.stars,
  approachAid: [landing.optical.aid.name, landing.optical.aid.userData.aspect],
  closeSailors: air.group.userData.inspectingRanks,
  tieDowns: air.lashings.length,
  wands: ['Flight deck director', 'Catapult officer'].map(
    (name) => air.group.getObjectByName(name)?.getObjectByName('Signal wand')?.visible ?? false,
  ),
  hangar: bayTeams.group.visible
    ? bayTeams.visible
        .flat()
        .filter((p) => p.motion)
        .map((p) => [p.motion.x, p.motion.z, p.motion.yaw, p.motion.action, p.neckTurn, p.lean])
    : [],
  crewTrack: view === 9 && crewSpot === 'watch' && !tracking ? crewAnchor()?.toArray() : null,
  movingCrew: air.group.userData.deckTeams?.filter((p) => p.motion?.moving).length || 0,
  knots: Math.round(op.speed * 1.94384),
  gearView: view === 15 ? 'underwater' : view === 16 ? 'profile' : null,
  screwTurns: ship.userData.runningGear.screws.map((s) => s.rotation.z),
  sea: {
    speed: op.speed,
    travel: sea.wake.params.travel.value,
    response: sea.wake.params.response.value.toArray(),
    scale: ship.scale.z,
  },
});
loadLighting(renderer.capabilities)
  .catch((e) => console.warn('Skylight unavailable', e))
  .then(() => {
    openScene();
    window.addEventListener('hashchange', openScene);
    return Promise.all([sea.ready, gritReady, surfacesReady]);
  })
  .then(() => requestAnimationFrame(run));
