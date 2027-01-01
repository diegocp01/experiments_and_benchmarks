import { seaHawk, hawkOrigin } from './seahawk.js';
import { seaKing, kingOrigin } from './seaking.js';
import * as T from 'three';
import { base, inch, ft } from './rotor-kit.js';
import { retriever } from './retriever.js';
import { prepare } from './rotors.js';
const memo = new Map(),
  lamps = new Map();
const hawk = {
  build: seaHawk,
  length: 778 * inch,
  diameter: 644 * inch,
  centre: hawkOrigin,
  body: 600.75 * inch,
  fixed: true,
  unit: 'HS-11',
};
const aircraft = {
  SH60: hawk,
  HH60: hawk,
  SH3: {
    build: seaKing,
    length: 72.6 * ft,
    diameter: 62 * ft,
    centre: kingOrigin,
    body: 54.75 * ft,
    unit: 'HS-6',
  },
  HUP: {
    build: retriever,
    length: 263 * inch + 35 * ft,
    diameter: 35 * ft,
    fixed: true,
    body: 383 * inch,
    centre: -9.2 * inch,
    unit: 'HU-2',
  },
};
export const rotorData = (type) => aircraft[type];
export function helicopter(type, options, kit) {
  const { number, year, folded: park } = options;
  const key = [type, park, number, year].join('.');
  if (!memo.has(key)) {
    const t = base(type, number, park, year, kit);
    t.lamp = (p, c, flash = false) => {
      t.body.orb(p, 0.041, 0.028, 0.042, c, 16);
      if (park) return;
      if (!lamps.has(c))
        lamps.set(c, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(4.4), toneMapped: false }));
      const m = new T.Mesh(new T.SphereGeometry(0.049, 14, 10), lamps.get(c));
      m.name = 'Position light';
      m.position.fromArray(p);
      m.userData = { lamp: true, flash };
      t.group.add(m);
    };
    aircraft[type].build(t);
    const prototype = t.finish();
    prototype.userData.squadron = aircraft[type].unit;
    memo.set(key, prototype);
  }
  return prepare(memo.get(key).clone());
}
