import { deckCrew } from '../src/crew.js';
import * as T from 'three';
import fs from 'node:fs';
import { roster, lineups } from '../src/roster.js';
import { makePlane, configureFlight } from '../src/aircraft.js';
import { makeIsland } from '../src/island.js';
import { hull } from '../src/hull.js';
import { addHangars } from '../src/hangars.js';
import { H, bridgeX, bridgeZ, lifts } from '../src/plan.js';
import { skyKey } from '../src/sky-key.js';
const ctx = new Proxy(
  {
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 100 }),
    getImageData: () => ({ data: [] }),
  },
  { get: (o, k) => o[k] ?? (() => {}) },
);
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
globalThis.Path2D = class {};
const dir = process.argv[2] || 'meshes';
const extra = process.argv.includes('--extra');
const audit = dir === 'audit';
if (!audit) fs.mkdirSync(dir, { recursive: true });
const jobs = [];
class Model {
  constructor() {
    this.parts = [];
    this.count = 0;
    this.faces = 0;
    this.targets = [];
  }
  add(o, m, key) {
    const g = o.geometry,
      n = g.attributes.position.count;
    if (!n) return;
    this.parts.push({ g, m: m.clone() });
    if (key) this.targets.push([key, this.count, n]);
    this.count += n;
    this.faces += g.index?.count ?? n;
  }
  save(id, kind) {
    if (!this.count) throw Error(id);
    const { count, faces, targets } = this;
    jobs.push({ id, kind, count, faces, targets });
    console.log(id, count, faces / 3, targets.map((t) => t[0]).join(','));
    if (audit) return;
    const fd = fs.openSync(dir + '/' + id, 'w');
    const out = (a) => fs.writeFileSync(fd, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    for (const attr of kind === 'air' ? ['position', 'normal'] : ['position']) {
      for (const { g, m } of this.parts) {
        const buf = g.attributes[attr];
        const x = new T.BufferAttribute(new Float32Array(buf.count * 3), 3);
        for (let j = 0; j < buf.count; j++) x.setXYZ(j, buf.getX(j), buf.getY(j), buf.getZ(j));
        if (attr === 'normal') x.applyNormalMatrix(new T.Matrix3().getNormalMatrix(m));
        else x.applyMatrix4(m);
        out(x.array);
      }
    }
    let offset = 0;
    for (const { g } of this.parts) {
      const n = g.attributes.position.count,
        idx = new Int32Array(g.index?.count ?? n);
      for (let j = 0; j < idx.length; j++) idx[j] = offset + (g.index ? g.index.array[j] : j);
      out(idx);
      offset += n;
    }
    fs.closeSync(fd);
  }
}
const aviation = process.argv.includes('--aviation');
const used = new Set();
for (const year of [2012, 1963, 1986]) {
  if (process.argv.includes('--crew')) {
    const kits = [
      ['CAT', 27],
      ['DIR', 94],
      ['DIR', 117],
      ['BAY', 81],
      ['GSE', 92],
      ['DRIVER', 80],
      ['DRIVER', 81],
      ['DRIVER', 82],
    ];
    ['DIR', 'FLY', 'FUEL', 'ORD', 'V2', 'SAFE', 'PC'].forEach((role, c) => {
      for (let v = 0; v < 4; v++) kits.push([role, 13 + c * 33 + v * 11 + (v === 3 ? 2 : 0)]);
    });
    for (const [billet, seed] of kits) {
      const person = deckCrew(0xd4b821, 0xd4b821, {
        seed,
        billet,
        detail: true,
        year,
        wands: seed === 27 || seed === 94,
      });
      person.group.updateMatrixWorld(true);
      const shape = new Model();
      person.group.traverse((o) => {
        if (!o.isMesh || !o.geometry.attributes.color || o.name === 'Goggles') return;
        const key = skyKey(o.geometry);
        const take = !used.has(key);
        used.add(key);
        shape.add(o, o.matrixWorld, take ? key : null);
      });
      if (shape.targets.length) shape.save('kit' + year + '_' + billet + seed, 'air');
    }
    continue;
  }
  if (aviation) {
    // Only the aircraft are required for a replacement self-shadow library.
  } else if (extra) {
    const carrier = hull(year);
    carrier.updateMatrixWorld(true);
    const ship = new Model(),
      sides = new Model();
    carrier.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent || o.isInstancedMesh) return;
      ship.add(o, o.matrixWorld);
      if (o.name.endsWith(' shell')) sides.add(o, o.matrixWorld);
    });
    sides.save('plate' + year, 'plate');
    ship.save('side' + year, 'side');
  } else {
    const island = makeIsland(year === 1963, year === 2012);
    island.position.set(bridgeX, H, bridgeZ);
    island.updateMatrixWorld(true);
    const tower = new Model();
    island.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent && o.castShadow) tower.add(o, o.matrixWorld);
    });
    tower.save('tower' + year, 'tower');
    for (const parade of year === 1963 ? [false, true] : [false]) {
      const { group } = roster(year, parade);
      const deck = new Model(),
        bays = new T.Group();
      addHangars(bays, year === 1963);
      bays.updateMatrixWorld(true);
      const hangars = bays.children.map((bay) => {
        const local = new Model();
        bay.traverse((o) => {
          if (o.isMesh && !o.material.map) local.add(o, bay.matrixWorld.clone().invert().multiply(o.matrixWorld));
        });
        return local;
      });
      group.updateMatrixWorld(true);
      // Only the stationary instances. The catapult aircraft, tugs, crew
      // and moving rotors get their own contact lighting in the browser.
      for (const o of group.children) {
        if (!o.isInstancedMesh || !o.material.name.startsWith('Naval aviation')) continue;
        for (let i = 0; i < o.count; i++) {
          const m = new T.Matrix4();
          o.getMatrixAt(i, m);
          m.premultiply(o.matrixWorld);
          if (m.elements[13] > 17) deck.add(o, m);
          else if (!parade) {
            const bay = lifts.findIndex(([s, z]) => Math.abs(m.elements[14] - z) < 10 && m.elements[12] * s > 0);
            if (bay >= 0) hangars[bay].add(o, bays.children[bay].matrixWorld.clone().invert().multiply(m));
          }
        }
      }
      if (!parade) hangars.forEach((h, i) => h.save('bay' + year + '_' + i, 'bay'));
      if (deck.count < 1000000) throw Error('Missing deck aircraft');
      for (const { g, m } of tower.parts) deck.add({ geometry: g }, m);
      deck.save('deck' + (parade ? 'salute' : year), 'deck');
    }
  }
  if (!extra && !aviation) continue;
  const seen = new Set();
  for (const [type, number] of lineups[year]) {
    if (extra && seen.has(type)) continue;
    seen.add(type);
    if (!extra && ['HUP', 'SH3', 'HH60', 'SH60'].includes(type)) continue;
    for (const folded of [false, true]) {
      if (extra && !folded && ['HUP', 'SH3', 'HH60', 'SH60', 'E2', 'E1', 'A1'].includes(type)) continue;
      const plane = makePlane(type, { number, year, folded, hero: !folded });
      configureFlight(plane, 1, 0);
      plane.updateMatrixWorld(true);
      const air = new Model();
      plane.traverseVisible((o) => {
        if (!o.isMesh || o.material.transparent || o.name === 'Modex' || !o.geometry.attributes.normal) return;
        const target = o.geometry.attributes.color?.array instanceof Uint16Array;
        const key = target ? skyKey(o.geometry) : null;
        air.add(o, o.matrixWorld, key);
      });
      if (extra) {
        air.save('ground' + year + type + (folded ? 'P' : 'F'), 'ground');
        continue;
      }
      if (!air.targets.length || air.targets.every(([k]) => used.has(k))) continue;
      air.targets.forEach(([k]) => used.add(k));
      air.save('jet' + year + '_' + number + (folded ? 'P' : 'F'), 'air');
    }
  }
}
if (!audit) fs.writeFileSync(dir + '/jobs.json', JSON.stringify(jobs));
