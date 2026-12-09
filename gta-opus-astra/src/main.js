// Scene assembly and playback. Load the cast while building the street, batch static geometry,
// then animate the individual rigs, vehicle wheels, suspension and foliage.
import * as THREE from 'three';
import { CAST } from './cast.js';
import { loadCast } from './load-cast.js';
import { createCore, FOG, fullQuality } from './core.js';
import { loadMuralPaint } from './murals.js';
import { loadPavement } from './textures.js';
import { createPost } from './post.js';
import { CAM, CAM_TARGET, heroFov, L, LOT, PARKING_BAY, bikeSurfaceHeight, placeBikeShadow, roadRise, GUIDE, GX, GR, buildGround, buildStructures, buildPuddle } from './city.js';
import { buildBlocks } from './buildings.js';
import { buildUtilities, buildSignal, updateWirePx } from './utility.js';
import { buildProps, FOLIAGE } from './props.js';
import { makeCar, makeUTV, vehicleMats, spinBlur } from './vehicles.js';
import { makeDirtBike, makeStreetBike } from './dirtbike.js';
import { bikeDynamics, stepBike } from './bike-physics.js';
import { createSceneSound } from './sound.js';
import { sculpt, assemble, Person, personMaterials, pose, phoneProp, makeDog, disposeWorkers } from './people.js';
import { clouds, birds, dust, tireSmoke } from './fx.js';
import { bakeStatic, dedupeMaterials, trimShadows, makeProxies, packShadingAttributes, nextFrame, V, clamp, sstep } from './util.js';

const OPENING_HOLD_MS = 2000;
const $ = id => document.getElementById(id);
function progress(f, msg) {
  const b = $('bar'), s = $('status');
  if (b) b.style.width = `${Math.round(f * 100)}%`;
  if (s && msg) s.textContent = msg;
}
function fail(err) {
  console.error(err);
  const s = $('status');
  if (s) { s.textContent = `Something went wrong: ${err?.message || err}`; s.style.color = '#ff8f80'; }
}

// ------------------------------------------------------------------ cast
// bake a posed skinned person into a plain mesh (no per-frame skinning for people who don't move)
function freeze(p) {
  const sm = p.mesh;
  (p.root.parent || p.root).updateMatrixWorld(true);
  const geo = sm.geometry, bones = sm.skeleton.bones, inv = sm.skeleton.boneInverses;
  const M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(sm.bindMatrixInverse, new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]).multiply(sm.bindMatrix)).elements);
  const pa = geo.attributes.position.array, na = geo.attributes.normal.array, si = geo.attributes.skinIndex.array, sw = geo.attributes.skinWeight.array;
  const n = geo.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), e = new Float32Array(16);
  for (let i = 0; i < n; i++) {
    e.fill(0);
    for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (!w) continue; const m = M[si[i * 4 + k]]; for (let j = 0; j < 16; j++) e[j] += m[j] * w; }
    const i3 = i * 3, x = pa[i3], y = pa[i3 + 1], z = pa[i3 + 2], a = na[i3], b = na[i3 + 1], c = na[i3 + 2];
    P[i3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const nx = e[0] * a + e[4] * b + e[8] * c, ny = e[1] * a + e[5] * b + e[9] * c, nz = e[2] * a + e[6] * b + e[10] * c, l = Math.hypot(nx, ny, nz) || 1;
    N[i3] = nx / l; N[i3 + 1] = ny / l; N[i3 + 2] = nz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', geo.attributes.uv);
  g.setIndex(geo.index); for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, sm.material); mesh.castShadow = mesh.receiveShadow = true;
  sm.parent.add(mesh); sm.removeFromParent();
  p.mesh = mesh; p.frozen = true;
  return p;
}

// world-space ride anchors for a bike body (seat, pegs, grips, frame axes)
function anchors(root, body) {
  root.updateMatrixWorld(true);
  const u = root.userData, w = v => body.localToWorld(v.clone());
  return { seat: w(u.seat), pegL: w(u.pegL), pegR: w(u.pegR), gripL: w(u.gripL), gripR: w(u.gripR),
    fwd: V(1, 0, 0).transformDirection(body.matrixWorld), up: V(0, 1, 0).transformDirection(body.matrixWorld) };
}
// where a bone's tip points now (bones are identity-oriented in the bind pose)
function boneTip(p, n, along) {
  const q = p.B[n].getWorldQuaternion(new THREE.Quaternion());
  return p.wpos(n, V()).addScaledVector(p.dir[n].clone().applyQuaternion(q), along);
}

// ------------------------------------------------------------------ bike loop: two legs joined by U-turns (stadium)
// seg 0 runs down x = xa from z0 to z1 (+z, south), seg 1 is the U-turn at z1 over to x = xb (either side), seg 2 runs
// back up xb (-z) and seg 3 is the U-turn at z0. y: ground height under the loop, a number or a function of (x, z) (the
// loop may hop a curb). Returns the point, unit tangent and the unit normal toward the turn centre (zero on the legs).
function stadium(xa, xb, z0, z1, vS = 8.5, vT = 4.4, { y = 0, ramp = 10 } = {}) {
  const sg = Math.sign(xb - xa), R = Math.abs(xb - xa) / 2, cx = (xa + xb) / 2, Ls = z1 - z0, arc = Math.PI * R, len = 2 * Ls + 2 * arc;
  const ground = typeof y === 'function' ? y : () => y;
  const at = (s, p, t, n) => {
    s = ((s % len) + len) % len; let info;
    if (s < Ls) { p.set(xa, 0, z0 + s); t.set(0, 0, 1); n.set(0, 0, 0); info = { seg: 0, local: s, k: 0 }; }
    else if ((s -= Ls) < arc) { const a = s / R, c = Math.cos(a), si = Math.sin(a); p.set(cx - sg * R * c, 0, z1 + R * si); t.set(sg * si, 0, c); n.set(sg * c, 0, -si); info = { seg: 1, local: s, k: 1 / R }; }
    else if ((s -= arc) < Ls) { p.set(xb, 0, z1 - s); t.set(0, 0, -1); n.set(0, 0, 0); info = { seg: 2, local: s, k: 0 }; }
    else { s -= Ls; const a = s / R, c = Math.cos(a), si = Math.sin(a); p.set(cx + sg * R * c, 0, z0 - R * si); t.set(-sg * si, 0, -c); n.set(-sg * c, 0, si); info = { seg: 3, local: s, k: 1 / R }; }
    p.y = ground(p.x, p.z); return info;
  };
  const speed = info => info.k ? vT : vT + (vS - vT) * sstep(0, ramp, Math.min(info.local, Ls - info.local));
  return { len, Ls, at, speed, ground };
}

// ------------------------------------------------------------------ contact shadows
// soft dark blobs where tyres and bodies meet the ground: the sun's shadow maps are too coarse to pin a wheel to the
// pavement at this distance (that is what makes a bike look like it hovers); these darken the contact itself
let blobMap = null;
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function blob(parent, x, y, z, len, wid, ry = 0, opacity = 0.6) {
  if (!blobMap) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const ctx = c.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 10; i++) { const u = i / 10; g.addColorStop(u, `rgba(0,0,0,${(Math.exp(-u * u * 3.2) * (1 - u * u)).toFixed(3)})`); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); blobMap = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.scale.set(len, 1, wid); m.position.set(x, y + 0.006, z); m.rotation.y = ry; m.userData.noAO = true; m.userData.base = opacity; m.renderOrder = 1;
  parent.add(m); return m;
}
// under each wheel of a vehicle (in its own frame, so they ride along) plus a broad one under the body
function groundVehicle(root, { tyre = [0.62, 0.36], body = 0.42, pad = 0.55 } = {}) {
  const ws = root.userData.contacts || [];
  if (!ws.length) return;
  let x0 = Infinity, x1 = -Infinity, zw = 0;
  for (const w of ws) { blob(root, w.x, 0, w.z, tyre[0], tyre[1], 0, 0.75); x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); zw = Math.max(zw, Math.abs(w.z)); }
  if (body) blob(root, (x0 + x1) / 2, 0, 0, x1 - x0 + 2 * pad, Math.max(0.5, 2 * zw + 0.25), 0, body);
}

// Consume pending orbit deltas before assigning an absolute shot. Otherwise damping
// carries part of the last drag into a reset, even with the camera already at its mark.
function clearOrbitMomentum(controls) {
  const damping = controls.enableDamping;
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = damping;
}

// ------------------------------------------------------------------ main
async function main() {
  progress(0.03, 'Starting the renderer');
  const core = createCore(document.body);
  const { renderer, viewport, scene, camera, controls, csm } = core;
  controls.enabled = false;
  controls.target.copy(CAM_TARGET); camera.fov = heroFov(camera.aspect); camera.updateProjectionMatrix(); controls.update();
  updateWirePx(camera, viewport.y * renderer.getPixelRatio());

  // Load the prepared cast alongside the street. Full-detail captures request the original sculpts.
  let sculpted = 0;
  const total = Object.keys(CAST).length + 1, jobs = {};
  const track = pr => pr.then(d => { sculpted++; return d; });
  const loadActor = (name, spec) => {
    const generate = () => sculpt(name === 'dog' ? 'dog' : 'person', spec);
    return track(fullQuality ? generate() : loadCast(name, spec).catch(generate));
  };
  for (const [name, spec] of Object.entries(CAST)) jobs[name] = loadActor(name, spec);
  jobs.dog = loadActor('dog', {});
  await Promise.all([loadMuralPaint(), loadPavement()]);

  const world = new THREE.Group(); world.name = 'world'; scene.add(world);
  let blocks = null, props = null;
  const steps = [
    ['Paving the street', () => buildGround(world)],
    ['Raising the overpass and the guideway', () => buildStructures(world)],
    ['Building the blocks', () => { blocks = buildBlocks(world); }],
    ['Stringing power and telecom lines', () => buildUtilities(world, blocks.attach)],
    ['Signals, palms and street furniture', () => { buildSignal(world); props = buildProps(world); }],
  ];
  for (let i = 0; i < steps.length; i++) { progress(0.05 + i * 0.09, steps[i][0]); await nextFrame(); steps[i][1](); }
  const reflectionScale = fullQuality ? 0.6 : 0.28;
  const puddle = buildPuddle(scene, -4.88, 1.05, 4.8, 1.36, Math.PI / 2 + 0.03, 5, renderer.getPixelRatio() * reflectionScale, viewport.x, viewport.y);   // standing water in the gutter beside the man and his dog: reaches far enough out that the hero view sees the bikes in it over the curb
  { // the reflection only needs the near street: cull with a short far plane while it renders
    // Keep the previous reflection between updates so it does not require another scene draw every frame.
    const draw = puddle.onBeforeRender; let n = 0;
    puddle.onBeforeRender = function (r, s, cam) {
      if ((n++ % (fullQuality ? 3 : 6)) && !puddle.userData.force) return;
      puddle.userData.force = false;
      const f = cam.far; cam.far = fullQuality ? 70 : 40; cam.updateProjectionMatrix(); draw.call(this, r, s, cam); cam.far = f; cam.updateProjectionMatrix();
    };
  }

  // ---- vehicles
  progress(0.5, 'Detailing the cars and bikes'); await nextFrame();
  const veh = new THREE.Group(); veh.name = 'vehicles'; scene.add(veh);
  // per vehicle: merge parts by material (wheels separately when they turn), plus one depth stand-in
  const prepVehicle = (root, body = root, parkedCar = false) => {
    root.updateMatrixWorld(true);   // tyre contacts in the vehicle's frame, read before baking moves the wheel meshes
    root.userData.contacts = (root.userData.wheels || []).map(w => root.worldToLocal(w.getWorldPosition(V())));
    if (!parkedCar) for (const w of root.userData.wheels || []) { bakeStatic(w, true); w.userData.dynamic = true; }
    for (const group of root.userData.suspensionGroups || []) {
      bakeStatic(group, true); makeProxies(group, { local: true });
    }
    bakeStatic(body, true);
    if (root.userData.shadowShape) {
      root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.userData.noAO = true; } });
      const shape = root.userData.shadowShape;
      makeProxies(shape, { local: true, parent: root });
      shape.traverse(o => o.geometry?.dispose());
      delete root.userData.shadowShape;
    } else {
      makeProxies(body, { local: true, skipDynamic: !!root.userData.suspensionGroups });
    }
    return root;
  };
  const donk = makeCar({ type: 'sedan70', color: '#168bad', metallic: 0.59, gloss: 0.075, flake: 0.035, rim: 'donk', tireR: 0.47, rimR: 0.34, tireW: 0.31, lift: 0.285, archTrim: true, seed: 3, plate: 'DNK 305', dualExhaust: true, caliper: true, bumper: 'satin',
    shape: { cab: [-1.6, -0.8, 0.52, 1.2], windows: [[-0.76, -0.08], [0.02, 2]], roof: 1.375, belt: 0.92, trunkX: -1.66, rearFrame: 0.02, rearInset: 0.015, tumble: 0.07 },   // late-70s B-body, lifted on 26s: a low roof, a wide rear glass laid back over a short deck between slim C-pillars, brushed-silver bumpers
    occupants: [[0.06, -0.37, 0x4a2e20, 0x161618, 0x1a1a1a], [0.06, 0.38, 0x7a4e32, 0xe8e8e8]] });
  donk.position.set(-2.11, 0, 0.48); donk.rotation.y = Math.PI / 2 + 0.035; veh.add(donk); prepVehicle(donk);   // just ahead of the hero camera, rolling north up the left lane
  const parked = makeCar({ type: 'modern', color: '#565b62', rim: 'alloy', seed: 14, plate: 'JKW 204' });
  parked.position.set(-4.85, 0, -66); parked.rotation.y = Math.PI / 2; veh.add(parked); prepVehicle(parked, parked, true);   // at the west curb beyond the bus stop
  const utv = makeUTV({ accent: '#1fb5a3', panel: '#8fe0cf', cage: 0xe9e9e4, rims: 'chrome', camo: ['#f1f2ee', '#9fe3d3', '#2bb5a0', '#3b3448'] }); utv.position.set(-14.7, L.curb, -6.15); utv.rotation.y = -1.66; veh.add(utv);   // white cage, mint panels; parked along the grill's front, nose toward the camera, 1.2 m clear of the outer lane
  // Passing traffic on the two northbound roadways.
  const traffic = [
    { root: makeCar({ type: 'coupe', color: '#b3121b', rim: 'alloy', seed: 11, plate: 'RDX 771', dynamic: true }), x: 13.25, z: -6, v: 12.5 },
    { root: makeCar({ type: 'modern', color: '#eef1f3', rim: 'alloy', seed: 12, plate: 'BLW 553', dynamic: true }), x: 1.92, z: -14.2, v: 7.8 },
    { root: makeCar({ type: 'modern', color: '#1d3e75', rim: 'alloy', seed: 13, plate: 'NVY 118', dynamic: true }), x: 13.25, z: -140, v: 12.5 },
    { root: makeStreetBike({ color: 0x1d3fbf }), x: 15.5, z: -30, v: 15, R: 0.32, rider: 'rider4' },
  ];
  for (const c of traffic) { c.root.rotation.y = Math.PI / 2; c.root.position.set(c.x, 0, c.z); c.R = c.R || c.root.userData.R; veh.add(c.root); }
  // A red sedan leads the near lane. Across the planted island a blue-gray coupe
  // faces the camera from the recessed parking bay beside the arcade.
  const held = [];
  for (const [o, x, z, ry, y = 0] of [[{ type: 'modern', color: '#760b15', metallic: 0.6, rim: 'alloy', seed: 21, plate: 'CRZ 512', tailBar: true, tireR: 0.36, rimR: 0.25, tireW: 0.26,
    shape: { L: 5.05, W: 1.92, fx: 1.52, rx: -1.5, belt: 1.08, roof: 1.65, cab: [-1.42, -0.72, 0.4, 1.3], cornerF: 0.24, cornerR: 0.16, crown: 0.06, tumble: 0.22, hoodDrop: 0.05, deckDrop: 0.0,
      trunkX: -1.46, fuelX: -1.8, windows: [[-0.95, -0.1], [0.0, 2]], doors: [1.0, -0.02, -0.08, -1.02], handles: [0.08, -0.88], shoulder: 0.64, tuck: 0.05, round: 1.8, rearFrame: 0.05, rearInset: 0.05, glassIn: 0.1 } }, -2.24, -17.65, Math.PI / 2, roadRise(-2.24, -17.65)], [{ type: 'coupe', color: '#34445e', sportIntake: true, metallic: 0.68, gloss: 0.14, shape: { roof: 1.49 }, rim: 'alloy', seed: 22, plate: 'LMN 830' }, -8.11, -33.05, -Math.PI / 2 + 0.055, PARKING_BAY.padY]]) {
    const c = makeCar(o); c.position.set(x, y, z); c.rotation.y = ry; veh.add(c); prepVehicle(c, c, x < -6); held.push(c);
  }
  // dirt bikes lapping in two nested lanes on the sunlit sidewalk in front of the grill and the lot. The west legs carry
  // the crew south down the sidewalk, front wheels up, at the hero camera (against the northbound donk); the U-turns hop
  // the curb into the roadway, and the northbound legs run up the left lane behind the donk (only heads show over it).
  // Ground: sidewalk height west of the curb line (x = -6), roadway east of it, with a short ramp where the tyres climb.
  const lanes = [stadium(-9.12, -5.4, -13.7, -3.25, 4.4, 2.8, { y: bikeSurfaceHeight, ramp: 2 }),
    stadium(-12.88, -3.8, -13.7, -3.2, 4.8, 3.1, { y: bikeSurfaceHeight, ramp: 2 })];
  // On the outside lap the riders sweep past the parked UTV before turning back into
  // the street. The offset and its first two derivatives vanish at both ends.
  const outside = lanes[1], ovalPoint = outside.at;
  outside.at = (s, point, tangent, inward) => {
    const info = ovalPoint(s, point, tangent, inward);
    const phase = ((s % outside.len) + outside.len) % outside.len;
    const length = 8.50, u = (phase - 4.32) / length;
    if (u <= 0 || u >= 1) return info;
    const angle = Math.PI*u, sn = Math.sin(angle), cs = Math.cos(angle), omega = Math.PI/length, width = 0.26;
    const slope = -3*width*omega*sn*sn*cs;
    const second = -3*width*omega*omega*sn*(2*cs*cs - sn*sn);
    const dx = tangent.x+slope, dz = tangent.z, metric = Math.hypot(dx,dz);
    const signedK = (dx*info.k*inward.z - dz*(info.k*inward.x+second))/metric**3;
    point.x -= width*sn**3; point.y = outside.ground(point.x,point.z);
    tangent.set(dx/metric,0,dz/metric);
    inward.set(-dz/metric,0,dx/metric).multiplyScalar(Math.sign(signedK));
    info.bend = Math.abs(signedK); info.metric = metric;
    return info;
  };
  const ovalSpeed = outside.speed;
  outside.speed = info => Math.min(ovalSpeed(info), Math.sqrt(4.2 / Math.max(0.001, info.bend ?? info.k)));
  const DIR = 1;
  // seg 0 is the southbound sidewalk leg. wz gives the section of the lap with the front wheel up.
  // The white-shirted rider approaches the camera on the pegs; the purple bike crosses the UTV
  // broadside with both tires down. The others are staggered on the two approaches.
  const BIKES = [
    { o: { seed: 1, color: 0x9141b4, accent: 0xf4c8ef, number: 17, rimColor: 0x733f72 }, rider: 'rider1', lane: 1, s: 6.91, wz: [-3.3, 2.7], amp: 0.5, lean: 0.57 },
    { o: { seed: 2, color: 0xff6a13, accent: 0x111111, number: 4 }, rider: 'rider2', lane: 1, s: -4.2, wz: [-0.8, 5.7], amp: 0.4, lean: 0.18 },
    { o: { seed: 3, color: 0xf5a623, accent: 0x111111, number: 31, goldRims: true }, rider: 'rider3', lane: 0, s: 5, wz: [-1.2, 4.8], amp: 0.36, lean: 0.25 },
    { o: { seed: 4, color: 0x252623, accent: 0x4e5132, number: 8, rimColor: 0xc7cb45 }, rider: 'rider5', lane: 0, s: 9.64, wz: [0.6, 11.4], amp: 0.59, lean: 0.52, smoke: true },
    { o: { seed: 5, color: 0x5fd13a, accent: 0x111111, number: 22 }, rider: 'rider6', lane: 1, s: 0.65, wz: [-0.8, 5.8], amp: 0.45, lean: 0.16, smoke: true },
  ];
  const wrap = (v, n) => ((v % n) + n) % n;
  const wheelieWant = (b, s) => {
    const n = b.loop.len, Z = wrap(b.wz[1] - b.wz[0], n), u = wrap(s - b.wz[0], n);
    return u < Z ? b.amp * sstep(0, 0.9, u) * (1 - sstep(Z - 1.3, Z - 0.2, u)) : 0;
  };
  // contact shadows ride with each bike: rear tyre, front tyre (fades as the wheel lifts) and the shade under the frame
  const contact = new THREE.Group(); contact.name = 'contact'; veh.add(contact);
  const bikes = BIKES.map(B => {
    const root = makeDirtBike(B.o); veh.add(root);
    const sh = { rear: blob(contact, 0, 0, 0, 0.56, 0.3, 0, 0.74), front: blob(contact, 0, 0, 0, 0.5, 0.28, 0, 0.74), body: blob(contact, 0, 0, 0, 2.1, 0.62, 0, 0.34) };
    return { ...B, s0: B.s, loop: lanes[B.lane], root, body: root.userData.body, th: 0, roll: 0, ph: B.o.seed * 1.7, sh, dynamics: bikeDynamics(root) };
  });

  const sky = { clouds: clouds(scene, core.sunDir), birds: birds(scene), dust: dust(scene) }, smoke = tireSmoke(scene);

  // ---- cast
  progress(0.6, 'Loading people');
  const tick = setInterval(() => progress(0.6 + 0.25 * sculpted / total, `Loading people (${sculpted}/${total})`), 120);


  const cast = new THREE.Group(); cast.name = 'cast'; scene.add(cast);
  scene.updateMatrixWorld(true);
  const P = {}; let seed = 1;
  for (const [name, spec] of Object.entries(CAST)) {
    const model = await jobs[name];
    P[name] = new Person(assemble(model.regions), model.joints, personMaterials(spec, seed++), spec);
    delete jobs[name];
  }
  const dog = makeDog(await jobs.dog, 0x3c3329); delete jobs.dog;
  clearInterval(tick); disposeWorkers();
  progress(0.86, 'Posing the cast'); await nextFrame();
  const put = (p, parent, x, y, z, ry) => { p.root.position.set(x, y, z); p.root.rotation.y = ry; parent.add(p.root); parent.updateMatrixWorld(true); return p; };

  // the hangout at the foot of the V pillar: two on the curb, one in a folding chair, one leaning, a dog
  put(P.sit1, cast, -5.49, 0, 3.73, 1.99);   // back against the V column
  pose.sit(P.sit1, {
    seat: [0, .15, 0], feet: { L: [.16, .234, .81], R: [-.13, .234, .77] },
    hands: { L: [.15, .32, .43], R: [-.13, .186, -.20] }, brace: 'R',
    recline: .61, slouch: .10, twist: -.12, look: .35, nod: .23, tilt: -.07,
  });
  put(P.sit2, cast, -6.15, 0, 6.6, Math.PI / 2 - 0.12);
  pose.sit(P.sit2, { seat: [0, 0.16, 0], footZ: 0.5, footY: 0.085, hands: 'knees', look: -0.35, spread: 0.1 });
  put(P.chair, cast, -7.9, L.curb, 7.4, 1.1);
  pose.sit(P.chair, { seat: [0, 0.44, 0.02], footZ: 0.5, footY: 0.085, hands: 'knees', recline: 0.12, slouch: 0.05, look: 0.3 });
  put(P.stand, cast, -13.7, L.curb, -15.6, 0.45);   // watching the crew from the front of the lot
  pose.stand(P.stand, { weight: 0.65, hip: true, look: 0.15 });
  dog.position.set(-5.55, L.curb - .002, 3.33); dog.rotation.y = 2.0; dog.scale.set(1.17,1.115,1.10); cast.add(dog);
  blob(cast,-5.46,L.curb,3.73,.72,.49,-.42,.55);
  blob(cast,-5.55,L.curb,3.33,.64,.40,-.42,.55);
  // phone by the bodega, someone waiting at the bus stop
  put(P.phone, cast, -13.4, L.curb, -19.6, 2.3);
  pose.stand(P.phone, { weight: 0.35, phone: true });
  { const ph = phoneProp(); ph.position.copy(boneTip(P.phone, 'handR', 0.06)); ph.lookAt(P.phone.wpos('head', V()).add(V(0, 0.08, 0))); cast.add(ph); }
  put(P.bus, cast, -8.0, L.curb, -39.3, Math.PI / 2 + 0.2);
  pose.stand(P.bus, { crossed: true, weight: 0.4, look: 0.5 });
  const watchers = [P.sit1, P.sit2, P.chair, P.stand, P.bus];
  const resting = watchers.map(p => ({ neck: p.B.neck.rotation.clone(), head: p.B.head.rotation.clone(), forearm: p.B.foreArmL.rotation.clone() }));
  freeze(P.phone);

  // UTV crew: driver on the wheel, passenger watching the bikes
  const wl = (x, y, z) => utv.localToWorld(V(x, y, z));
  put(P.utv1, utv, -0.2, 0, -0.36, Math.PI / 2); put(P.utv2, utv, -0.2, 0, 0.36, Math.PI / 2);
  pose.sit(P.utv1, { seat: [0, 0.8, 0], footZ: 0.58, footY: 0.5, hands: { L: wl(0.38, 1.13, -0.52), R: wl(0.38, 1.13, -0.2) }, look: -0.2 });
  pose.sit(P.utv2, { seat: [0, 0.8, 0], footZ: 0.58, footY: 0.5, hands: 'knees', look: 0.6 });
  freeze(P.utv1); freeze(P.utv2);
  prepVehicle(utv, utv, true);

  // dirt-bike riders stay skinned and ride along with the bike body; they are re-posed as the front wheel rises and
  // falls, standing up on the pegs into each wheelie with the torso kept upright
  for (const b of bikes) {
    const p = P[b.rider]; b.body.add(p.root); p.root.rotation.y = Math.PI / 2; b.p = p; b.posed = -1;
    p.mesh.castShadow = p.mesh.receiveShadow = true;
    pose.ride(p, anchors(b.root, b.body), { lean: b.lean, stand: b.stand });
    prepVehicle(b.root, b.body);
  }
  for (const c of traffic) {
    if (c.rider) { const body = c.root.userData.body, p = P[c.rider]; body.add(p.root); p.root.rotation.y = Math.PI / 2; pose.ride(p, anchors(c.root, body), { lean: 0.55 }); freeze(p); prepVehicle(c.root, body); }
    else prepVehicle(c.root);
  }
  // a rider easing away up the left roadway, cut by the right edge of the hero frame
  const streetRider = makeStreetBike({ color: 0x26272b });
  { const sb = streetRider; sb.rotation.y = Math.PI / 2 + 0.42; sb.position.set(0.97, 0, -5.67); veh.add(sb);
    const body = sb.userData.body, p = P.rider7; body.add(p.root); p.root.rotation.y = Math.PI / 2; pose.ride(p, anchors(sb, body), { lean: 1.37, nod: 0.16 }); freeze(p); prepVehicle(sb, body);
    groundVehicle(sb, { tyre: [0.5, 0.26], body: 0.3, pad: 0.3 }); }
  // contact shadows under every parked and passing vehicle (they ride in each vehicle's frame)
  for (const c of [donk, parked, ...held]) groundVehicle(c);
  groundVehicle(utv, { tyre: [0.78, 0.44], body: 0.5, pad: 0.45 });
  for (const c of traffic) groundVehicle(c.root, c.rider ? { tyre: [0.5, 0.26], body: 0.3, pad: 0.3 } : {});

  // Pedestrians pace the shop frontage and the sidewalk on the other side of the street.
  const walkers = [
    { p: P.walk1, x: -14.75, zA: -19.4, zB: -10.1, z: -16.7, d: 1, v: 1.25 },   // shop frontage behind the bike loop
    { p: P.walk2, x: -12.6, zA: -32.4, zB: -23.0, z: -25.1, d: -1, v: 1.35 },              // arcade beside the parked coupe
    { p: P.walk3, x: 24.9, zA: -90, zB: 24, z: -12, d: 1, v: 1.2 },
  ];
  for (const w of walkers) { put(w.p, cast, w.x, L.curb, w.z, w.d > 0 ? 0 : Math.PI); w.startZ = w.z; w.startDirection = w.d; w.ph = w.x; w.cycle = 1.45 * w.p.s; w.mode = 'walk'; w.t = 0; }
  // sidewalk line at z: swerve to the building side of each fat guideway column (the V column's hangout is never reached)
  const laneX = (w, z) => {
    if (w.x > 0 || w.x < GX - GR - 0.72) return w.x;
    let x = w.x;
    for (const pz of GUIDE) if (pz < -10) { const k = sstep(pz - 6, pz - 2.7, z) * (1 - sstep(pz + 2.7, pz + 6, z)); x += (GX - GR - 0.72 - x) * k; }
    return x;
  };

  // ---- batching, shadows, probe, post
  progress(0.9, 'Batching static geometry'); await nextFrame();
  const before = countMeshes(world);
  const shared = dedupeMaterials(world, vehicleMats), noShadow = trimShadows(world);
  bakeStatic(world, false, 48);
  const proxies = makeProxies(world, { chunk: 72, castersOnly: !fullQuality, skipDynamic: !fullQuality }).length + makeProxies(cast).length;
  // Batching empties the groups used to assemble shop windows, fittings and signs.
  // Remove those empty nodes and stop recomputing local transforms on fixed scenery.
  function freezeScenery(node) {
    if (node.userData.dynamic) return;
    for (const child of [...node.children]) {
      freezeScenery(child);
      if (child.isGroup && !child.children.length && !child.userData.dynamic) node.remove(child);
    }
    node.updateMatrix(); node.matrixAutoUpdate = false;
  }
  freezeScenery(world);
  if (!fullQuality) for (const root of [world, veh, cast]) packShadingAttributes(root);
  // Cull by apparent radius. A one-metre wayfinding sign down the block still
  // occupies a dozen pixels through the opening lens, even behind the third pier.
  const lods = [];
  world.traverse(o => {
    if (!o.isMesh || o.userData.proxy || o.userData.keep || o.isInstancedMesh) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r > 6) return;
    lods.push({ o, c: g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), radius: r });
  });
  console.info(`materials shared: ${shared}, shadow casters trimmed: ${noShadow}, depth proxies: ${proxies}`);
  scene.traverse(o => { const m = o.material; if (!m) return; if ((Array.isArray(m) ? m : [m]).some(x => x.alphaTest > 0 || x.transparent)) o.userData.noAO = true; });
  core.prepareProbe(vehicleMats);
  core.prepare(scene);
  progress(0.94, 'Compiling shaders'); await nextFrame();
  scene.updateMatrixWorld(true); csm.update();
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
  progress(0.97, 'Capturing street reflections'); await nextFrame();
  const probeHidden = [donk, held[0], streetRider, puddle, ...bikes.map(b => b.root), ...traffic.map(c => c.root), ...walkers.map(w => w.p.root)];
  const recapture = () => core.captureProbe(vehicleMats, probeHidden, donk.position);
  recapture();
  const post = createPost(renderer, scene, camera, fullQuality);
  console.info(`meshes ${before} -> ${countMeshes(world)} after batching`);

  // ---- HUD + resize
  const state = { drift: true };
  controls.addEventListener('start', () => { state.drift = false; const d = $('t-drift'); if (d) d.checked = false; });
  let holdRemaining = OPENING_HOLD_MS, lastHoldFrame = null;
  wireHud(core, post, puddle, state, recapture, startOpening);
  let liveScale = 1;
  function resizeScene() {
    core.resizeRenderer(liveScale);
    const pr = renderer.getPixelRatio();
    camera.aspect = viewport.x / viewport.y; camera.fov = heroFov(camera.aspect); camera.updateProjectionMatrix();
    post.resize(); csm.updateFrustums(); core.updateSunSize();
    updateWirePx(camera, viewport.y * pr);
    puddle.getRenderTarget().setSize(Math.round(viewport.x * pr * reflectionScale), Math.round(viewport.y * pr * reflectionScale));
    if (holdRemaining > 0) render(0, true);
  }
  addEventListener('resize', resizeScene);

  // ---- frame loop
  const clock = new THREE.Clock(), p0 = V(), t0 = V(), n0 = V(), tmp = V(), sunP = V(), qs = new THREE.Quaternion(), es = new THREE.Euler();
  const crowns = props.crowns, grade = post.grade.uniforms;
  let t = 0, frames = 0, acc = 0;
  const queue = [
    { root: held[0], speed: 7.2, delay: 0, response: 3.3, radius: held[0].userData.R },
    { root: donk, speed: 7.2, delay: 0.75, response: 3.6, radius: donk.userData.R },
    { root: streetRider, speed: 9, delay: 0.1, response: 2.4, radius: 0.32 }
  ];
  for (const car of queue) {
    car.start = car.root.position.clone(); car.heading = car.root.rotation.y - Math.PI / 2;
  }
  for (const c of traffic) c.startZ = c.z;
  function moveQueue(time) {
    for (const car of queue) {
      const elapsed = Math.max(0, time - car.delay);
      const pickup = -Math.expm1(-elapsed / car.response);
      const speed = car.speed * pickup, travel = car.speed * (elapsed - car.response * pickup);
      const root = car.root;
      const z = 178 - ((178 - car.start.z + travel) % 410);
      // Straighten out of the initial steering angle over the first three metres.
      const heading = car.heading * Math.exp(-travel / 3);
      const x = car.start.x + 3 * car.heading * Math.expm1(-travel / 3);
      const front = roadRise(x, z - 1.4), back = roadRise(x, z + 1.4);
      root.position.set(x, (front + back) * 0.5, z);
      root.rotation.set(0, Math.PI / 2 + heading, Math.atan2(front - back, 2.8), 'YXZ');
      for (const [i, wheel] of root.userData.wheels.entries()) {
        const radius = root === streetRider && i === 1 ? 0.31 : car.radius;
        const sign = wheel.parent.rotation.y ? 1 : -1;
        wheel.rotation.z = sign * travel / radius; spinBlur(wheel, sign * speed / radius);
      }
      if (root.userData.brakeLamp) root.userData.brakeLamp.emissiveIntensity = 1.12 - 0.94 * sstep(0, 0.65, speed);
    }
  }
  function animateOnlookers(time, dt) {
    const rider = bikes[3].root.position;
    for (let i = 0; i < watchers.length; i++) {
      const p = watchers[i], base = resting[i], phase = time * 0.85 + 1.6 * i;
      const pos = p.root.position;
      const bearing = Math.atan2(rider.x - pos.x, rider.z - pos.z) - p.root.rotation.y;
      const yaw = clamp(Math.atan2(Math.sin(bearing), Math.cos(bearing)), -0.9, 0.9);
      const attention = sstep(0, 1.1, time) * (0.45 + 0.48 * sstep(-0.6, 0.7, Math.sin(phase * 0.47)));
      const blend = -Math.expm1(-4.2 * dt);
      p.B.neck.rotation.y += (base.neck.y + attention * yaw - p.B.neck.rotation.y) * blend;
      p.B.head.rotation.x = base.head.x + attention * (0.08 * Math.sin(phase) + 0.13 * Math.sin(0.37 * phase));
      p.B.head.rotation.z = base.head.z + attention * 0.095 * Math.sin(phase * 0.63);
      if (p === P.stand || p === P.sit1) {
        const gesture = sstep(0.35, 0.94, Math.sin(phase * 0.76)) * attention;
        p.B.foreArmL.rotation.x = base.forearm.x - 0.66 * gesture;
      }
    }
    const sniff = sstep(0.35, 0.92, Math.sin(time * 0.89));
    dog.userData.neck.rotation.set(0.36 * sniff, 0.55 * Math.sin(time * 0.83) - 0.17 * sniff, 0.13 * Math.sin(time * 1.24));
  }
  const sound = createSceneSound(bikes, camera);
  function ride(b, dt, snap = false) {
    const d = b.dynamics, u = b.root.userData;
    if (snap) {
      b.rideTime = 0; d.pitch = 0; d.front.travel = d.rear.travel = 0;
      u.setSuspension();
    }
    // Bound only the mechanical integration; skinning and decals update once per pose.
    const steps = Math.max(1, Math.ceil(dt * 120 - 1e-8)), h = dt / steps;
    let yaw = 0, lift = 0;
    for (let i = 0; i < steps; i++) {
      const previous = b.loop.at(b.s, p0, t0, n0), speed = b.loop.speed(previous);
      b.s += DIR * speed * h / (previous.metric || 1);
      b.rideTime += h;
      const info = b.loop.at(b.s, p0, t0, n0);
      yaw = Math.atan2(-DIR*t0.z, DIR*t0.x);
      const inward = n0.x*Math.sin(yaw) + n0.z*Math.cos(yaw);
      const bank = Math.sign(inward)*Math.atan(speed*speed*(info.bend ?? info.k)/9.81);
      const desiredLift = wheelieWant(b, b.s), blend = -Math.expm1(-4*h);
      b.roll = snap ? bank : b.roll + (bank-b.roll)*blend;
      b.th = snap ? desiredLift : b.th + (desiredLift-b.th)*blend;
      lift = Math.max(0, b.th + .035*Math.sin(b.rideTime*2.3+b.ph)*sstep(.12,.23,b.th));
      stepBike(b,p0,yaw,lift,speed,h,snap);
      if (h > 0) sound.observeContacts(b,h);
    }
    for (const [i,w] of [d.rear,d.front].entries()) {
      u.wheels[i].rotation.z = w.spin; spinBlur(u.wheels[i], -w.angularSpeed);
    }
    const poseDue = fullQuality || b.rideTime - (b.lastPoseTime || 0) >= 1 / 40;
    if (b.p && (snap || (poseDue && (Math.abs(d.pitch-b.posed) > .004 || Math.abs(b.roll-(b.poseRoll || 0)) > .025)))) {
      b.lastPoseTime = b.rideTime;
      b.posed = d.pitch; b.poseRoll = b.roll;
      pose.ride(b.p, anchors(b.root,b.body), { lean: b.lean, stand: b.stand, look: -.16*b.roll, nod: .016*Math.sin(b.rideTime*2.3+b.ph)*lift });
    }
    for (const end of ['rear','front']) {
      const w = d[end], shadow = b.sh[end];
      placeBikeShadow(shadow,w.contactX,w.contactZ,yaw);
      shadow.material.opacity = shadow.userData.base*(1-sstep(.008,.27,w.y-w.floor));
    }
    placeBikeShadow(b.sh.body,(d.rear.x+d.front.x)/2,(d.rear.z+d.front.z)/2,yaw);
    b.sh.body.material.opacity = b.sh.body.userData.base*(1-.4*sstep(.08,.65,d.front.y-d.front.floor));
  }
  for (const b of bikes) ride(b, 0, true);
  // smoke already hanging behind the smoking bikes: replay the last few seconds of their emission along the lane
  const warmSmoke = () => {
    smoke.clear(); const h = 1 / 20, q = V(), tq = V(), nq = V();
    for (let k = 70; k > 0; k--) {
      const em = [];
      for (const b of bikes) if (b.smoke) {
        const v = b.loop.speed(b.loop.at(b.s, q, tq, nq)), s = b.s - DIR * v * k * h;
        b.loop.at(s, q, tq, nq); em.push({ p: q.clone().addScaledVector(tq, -DIR * 0.2).add(V(0, 0.06, 0)), w: 0.3 + 1.4 * Math.min(1, wheelieWant(b, s)) });
      }
      smoke(h, em, 8);
    }
  };
  warmSmoke();
  renderer.info.autoReset = false;
  renderer.shadowMap.autoUpdate = false; // cascades render once per frame, not again inside the AO / reflection passes
  let paused = false;
  const view = {
    err: null,
    get paused() { return paused; },
    set paused(value) {
      if (paused === Boolean(value)) return;
      paused = Boolean(value);
      lastHoldFrame = null;
      syncSoundVisibility();
    },
  };
  const refreshSoundButton = wireSoundButton(sound, renderer.domElement);
  function syncSoundVisibility() {
    Promise.resolve(sound.setVisible(!paused && !document.hidden && holdRemaining === 0)).then(refreshSoundButton);
  }
  document.addEventListener('visibilitychange', () => {
    lastHoldFrame = null; clock.getDelta(); lastDraw = 0; nextDraw = 0; frameMs = 0; frameSamples = 0;
    syncSoundVisibility();
  });
  window.addEventListener('pagehide', () => sound.setVisible(false));
  window.addEventListener('pageshow', syncSoundVisibility);
  syncSoundVisibility();
  const updateLods = () => {
    const focalPixels = renderer.domElement.height * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    for (const l of lods) {
      const distance = clamp(l.radius * focalPixels / 3, 40, 340);
      l.o.visible = l.c.distanceToSquared(camera.position) < distance * distance;
    }
  };
  const loading = $('loading');
  let lastDraw = 0, nextDraw = 0, frameMs = 0, frameSamples = 0, nextAdjustment = 0;
  const frame = now => {
    if (view.paused || document.hidden || loading?.isConnected) return;
    if (holdRemaining > 0) {
      if (lastHoldFrame !== null) holdRemaining = Math.max(0, holdRemaining - (now - lastHoldFrame));
      lastHoldFrame = now;
      if (holdRemaining > 0) return;
      controls.enabled = true;
      clock.start(); last = 0; frames = 0; acc = 0;
      lastDraw = now; nextDraw = now; frameMs = 0; frameSamples = 0;
      syncSoundVisibility();
    }
    const interval = now - lastDraw;
    if (!fullQuality) {
      const period = 1000 / 60;
      if (now + 1.5 < nextDraw) return;
      // Keep the display cadence when callbacks arrive a millisecond early or late.
      nextDraw = Math.max(nextDraw + period, now + period * 0.5);
    }
    lastDraw = now;
    if (!fullQuality && interval < 1000) {
      frameMs += Math.min(interval, 200); frameSamples++;
      if (now > nextAdjustment && frameSamples >= 60) {
        const mean = frameMs / frameSamples;
        const next = mean > 23 ? Math.max(0.72, liveScale - 0.1)
          : mean < 17 ? Math.min(1, liveScale + 0.05) : liveScale;
        if (next !== liveScale) { liveScale = next; resizeScene(); }
        frameMs = 0; frameSamples = 0; nextAdjustment = now + 4500;
      }
    }
    try { step(); } catch (e) { if (!view.err) { view.err = e; console.error(e); } }
  };
  // advance the world by dt (no rendering): sway, bikes, traffic, walkers, sky, grade inputs
  FOLIAGE.sunDir.value = core.sunDir;   // leaf translucency follows the live sun
  const simulate = dt => {
    t += dt;
    FOLIAGE.sunCol.value.copy(core.csm.lights[0].color).multiplyScalar(core.csm.lights[0].intensity);
    for (const c of crowns) { const s = c.userData.sway; es.set(Math.sin(t * 0.8 + s.ph) * s.amp, 0, Math.sin(t * 0.63 + s.ph * 1.7) * s.amp); c.quaternion.copy(c.userData.baseQ).multiply(qs.setFromEuler(es)); }
    dog.userData.tail.rotation.y = Math.sin(t * 7.1) * (.09 + .28 * Math.max(0, Math.sin(t * .71)));

    // dirt bikes
    const em = [];
    for (const b of bikes) { ride(b, dt); if (b.smoke) em.push({ p: b.root.localToWorld(V(-0.2, 0.06, 0)), w: 0.3 + 1.4 * Math.min(1, b.th) }); }
    smoke(dt, em, 8);

    moveQueue(t);
    animateOnlookers(t, dt);
    // traffic
    for (const c of traffic) {
      c.z -= c.v * dt; if (c.z < -232) c.z += 410;
      c.root.position.set(c.x, roadRise(c.x, c.z), c.z);
      for (const w of c.root.userData.wheels) { const rate = -(w.parent.rotation.y ? -1 : 1) * c.v / c.R; w.rotation.z += rate * dt; spinBlur(w, rate); }
    }
    // walkers
    for (const w of walkers) {
      if (w.mode === 'walk') {
        w.z += w.d * w.v * dt; w.ph += dt * 2 * Math.PI * w.v / w.cycle;
        if ((w.d > 0 && w.z > w.zB) || (w.d < 0 && w.z < w.zA)) { w.mode = 'turn'; w.t = 0; w.from = w.p.root.rotation.y; w.d = -w.d; pose.stand(w.p, { weight: 0.5 }); }
        else pose.walk(w.p, w.ph, 1);
      } else {
        w.t += dt / 1.1; w.p.root.rotation.y = w.from + Math.PI * sstep(0, 1, w.t);
        if (w.t >= 1) { w.mode = 'walk'; w.p.root.rotation.y = w.d > 0 ? 0 : Math.PI; }
      }
      const x = laneX(w, w.z);
      w.p.root.position.set(x, L.curb, w.z);
      if (w.mode === 'walk') w.p.root.rotation.y = Math.atan2((laneX(w, w.z + w.d * 0.1) - x) / 0.1, w.d);   // face along the swerve
    }

    sky.clouds(t); sky.birds(t); sky.dust(t);
    puddle.material.uniforms.uTime.value = t;
    grade.uTime.value = t;
  };
  // per-view inputs (sun flare position) + the frame itself
  let lastShadow = -Infinity;
  const render = (dt, force = false) => {
    sunP.copy(core.sunDir).multiplyScalar(1000).add(camera.position).project(camera);
    const facing = camera.getWorldDirection(tmp).dot(core.sunDir);
    grade.uSun.value.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5);
    grade.uSunVis.value = facing > 0 ? clamp(1.5 - Math.max(Math.abs(sunP.x), Math.abs(sunP.y)), 0, 1) * sstep(2, 12, core.state.elev) : 0;
    if (fullQuality || force || t < lastShadow || t - lastShadow >= 1 / 20) {
      csm.update(); renderer.shadowMap.needsUpdate = true; lastShadow = t;
    }
    post.composer.render(dt);
  };
  const step = () => {
    const dt = Math.min(clock.getDelta(), 0.15);
    renderer.info.reset();
    if (state.drift) camera.position.set(CAM.x + Math.sin(t * 0.14) * 0.12, CAM.y + Math.sin(t * 0.18) * 0.027, CAM.z + Math.sin(t * 0.12) * 0.075);
    // keep the orbiting camera above the street at any zoom: the lowest it may swing depends on its distance to the target
    if (controls.target.y < 0.3) controls.target.y = 0.3;
    controls.maxPolarAngle = Math.PI / 2 + Math.asin(clamp((controls.target.y - 0.45) / Math.max(camera.position.distanceTo(controls.target), 0.01), -1, 1));
    controls.update();
    if ((frames & 15) === 0) updateLods();
    // Preserve road speed on slower displays and keep each IK/physics step bounded.
    const substeps = Math.max(1, Math.ceil(dt * 24));
    for (let i = 0; i < substeps; i++) simulate(dt / substeps);
    sound.update(dt);
    render(dt);
    frames++; acc += clock.elapsedTime - last; last = clock.elapsedTime;
    if (acc > 0.5) { const s = $('stats'); if (s) s.textContent = `${Math.round(frames / acc)} fps · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1e6).toFixed(2)}M tris`; frames = 0; acc = 0; }
  };
  let last = 0;
  // debugging: freeze the loop and frame a shot (position, target, fov), then render it once
  view.shot = (pos, target, fov = heroFov(camera.aspect)) => {
    view.paused = true; state.drift = false;
    if (pos || target) clearOrbitMomentum(controls);
    if (pos) camera.position.set(...pos); if (target) controls.target.set(...target);
    camera.fov = fov; camera.updateProjectionMatrix(); controls.update(); csm.updateFrustums(); core.updateSunSize(); updateLods();
    renderer.info.reset(); render(0.016, true);
    return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  };
  view.advance = (sec, h = 1 / 30) => {
    if (!Number.isFinite(sec) || !Number.isFinite(h) || h <= 0) return;
    for (let left = sec; left > 1e-8; left -= h) simulate(Math.min(left, h));
  };
  view.reset = () => {
    t = 0; moveQueue(0);
    for (const c of traffic) {
      c.z = c.startZ; c.root.position.set(c.x, roadRise(c.x, c.z), c.z);
      for (const wheel of c.root.userData.wheels) wheel.rotation.z = 0;
    }
    for (const w of walkers) {
      w.z = w.startZ; w.d = w.startDirection; w.ph = w.x; w.t = 0; w.mode = 'walk';
      w.p.root.rotation.y = w.d > 0 ? 0 : Math.PI;
    }
    watchers.forEach((p, i) => p.B.neck.rotation.copy(resting[i].neck));
    for (const bike of bikes) { bike.s = bike.s0; ride(bike, 0, true); }
    sound.reset();
    warmSmoke(); simulate(0); puddle.userData.force = true;
  };
  view.resume = () => { camera.fov = heroFov(camera.aspect); camera.updateProjectionMatrix(); csm.updateFrustums(); view.paused = false; };

  function startOpening() {
    holdRemaining = OPENING_HOLD_MS; lastHoldFrame = null;
    controls.enabled = false; syncSoundVisibility();
    clearOrbitMomentum(controls);
    camera.position.copy(CAM); controls.target.copy(CAM_TARGET);
    camera.fov = heroFov(camera.aspect); camera.updateProjectionMatrix(); controls.update();
    csm.updateFrustums(); core.updateSunSize();
    state.drift = true; $('t-drift').checked = true;
    view.reset(); updateLods(); render(0, true);
  }
  startOpening();
  if (loading) {
    loading.style.opacity = '0';
    loading.addEventListener('transitionend', event => {
      if (event.target === loading && event.propertyName === 'opacity') loading.remove();
    });
    setTimeout(() => loading.remove(), 900);
  }
  renderer.setAnimationLoop(frame);
  window.dbg = { core, post, scene, camera, controls, P, dog, queue, bikes, traffic, walkers, donk, utv, puddle, world, cast, veh, recapture, state, view, sound };
}

function countMeshes(root) { let n = 0; root.traverse(o => { if (o.isMesh) n++; }); return n; }

function wireSoundButton(sound, canvas) {
  const button = $('sound-toggle');
  const refresh = () => {
    if (button.disabled) return;
    button.textContent = sound.enabled ? 'Mute sound' : sound.error ? 'Retry sound' : 'Enable sound';
    button.title = sound.error ? 'Sound could not start. Select to retry.' : button.textContent;
    button.setAttribute('aria-pressed', String(sound.enabled));
  };
  button.hidden = false;
  const toggleSound = async () => {
    canvas.removeEventListener('pointerup', startOnInteraction);
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = sound.enabled ? 'Muting…' : 'Starting sound…';
    try {
      await sound.setEnabled(!sound.enabled);
    } finally {
      button.removeAttribute('aria-busy');
      button.disabled = false;
      refresh();
    }
  };
  function startOnInteraction(event) {
    if (event.isPrimary && event.button === 0 && !sound.enabled) toggleSound();
  }
  canvas.addEventListener('pointerup', startOnInteraction);
  button.addEventListener('click', toggleSound);
  return refresh;
}

function wireHud(core, post, puddle, state, recapture, resetTraffic) {
  const hud = $('hud'); if (!hud) return;
  // The opening shot fills the frame. H opens the lighting and camera controls.
  hud.hidden = true;
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('change', e => fn(e.target.checked)); };
  $('t-ao').checked = $('t-bloom').checked = fullQuality;
  on('t-ao', post.setAO); on('t-bloom', post.setBloom);
  on('t-grade', v => (post.grade.uniforms.uOn.value = v ? 1 : 0));
  on('t-fog', v => (core.scene.fog.density = v ? FOG.density : 0));
  on('t-refl', v => (puddle.visible = v));
  on('t-drift', v => (state.drift = v));
  const sun = () => core.setSun(+$('elev').value, +$('azim').value);
  for (const id of ['elev', 'azim']) { $(id).addEventListener('input', sun); $(id).addEventListener('change', recapture); }
  $('expo').addEventListener('input', e => (core.renderer.toneMappingExposure = +e.target.value));
  $('reset').addEventListener('click', resetTraffic);
  const toggle = $('show-controls');
  const togglePanel = () => { hud.hidden = !hud.hidden; toggle.setAttribute('aria-expanded', String(!hud.hidden)); };
  toggle.hidden = false;
  toggle.addEventListener('click', togglePanel);
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'h') togglePanel(); });
}

main().catch(fail);
