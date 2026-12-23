// Synthetic but physically consistent test scenes. Pure functions of time, shared by the browser lab page and the Node harness.
import type { AudioState, CarAudio, AudioEvent } from '../types.ts';

const VMAX = [0, 26.5, 36, 46, 56, 65, 74, 83, 93]; // m/s at 12000 rpm per gear
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export interface Trace { t: number[]; v: number[]; s: number[]; rpm: number[]; gear: number[]; thr: number[]; brk: number[]; load: number[]; dep: number[]; ax: number[]; lat: number[] }
/** integrates a simple longitudinal model through phases [duration, throttle, brake, lateral g] with an automatic seamless gearbox */
export function drive(v0: number, phases: [number, number, number, number][], dt = 1 / 240): Trace {
  const o: Trace = { t: [], v: [], s: [], rpm: [], gear: [], thr: [], brk: [], load: [], dep: [], ax: [], lat: [] }; let v = v0, s = 0, t = 0, g = 1; while (g < 8 && v / VMAX[g] * 12000 > 11000) g++;
  let rpm = v / VMAX[g] * 12000, hold = 0, thr = 0, brk = 0, lat = 0;
  for (const [dur, th, br, la] of phases) for (let k = 0; k < Math.round(dur / dt); k++) {
    thr += clamp(th - thr, -dt / 0.06, dt / 0.12); brk += clamp(br - brk, -dt / 0.1, dt / 0.05); lat += (la - lat) * dt / 0.15; hold -= dt; const wr = v / VMAX[g] * 12000;
    if (hold <= 0) { if (wr > 11650 && g < 8 && thr > 0.3) { g++; hold = 0.12; } else if (g > 1 && brk > 0.1 && v / VMAX[g - 1] * 12000 < 11300) { g--; hold = 0.13; } else if (g > 1 && wr < 6200) { g--; hold = 0.2; } }
    const tgt = Math.max(4600, v / VMAX[g] * 12000); rpm += clamp(tgt - rpm, -62000 * dt, 80000 * dt); const cut = hold > 0.085 && thr > 0.3 ? 0.1 : 1;
    const drag = 0.00115 * v * v, a = thr * Math.min(13, 760 / Math.max(v, 12)) * cut - brk * (18 + 0.0052 * v * v) - drag * 1.0 - 0.3; v = Math.max(8, v + a * dt); s += v * dt; t += dt;
    o.t.push(t); o.v.push(v); o.s.push(s); o.rpm.push(rpm); o.gear.push(g); o.thr.push(thr); o.brk.push(brk); o.load.push(thr > 0.02 ? thr * cut : -0.15); o.dep.push(brk > 0.1 ? -1 : thr > 0.9 && v > 25 ? clamp(1.35 - v / 85, 0, 1) : 0); o.ax.push(a); o.lat.push(lat * 9.81);
  }
  return o;
}
const at = (tr: Trace, a: number[], t: number) => { const x = clamp(t * 240 - 1, 0, a.length - 1.001), i = Math.floor(x), f = x - i; return a[i] + (a[i + 1] - a[i]) * f; };
const gearAt = (tr: Trace, t: number) => tr.gear[Math.round(clamp(t * 240 - 1, 0, tr.gear.length - 1))];
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const Z4 = [0, 0, 0, 0];
const mk = (id: number, x: number, z: number, v: number, extra: Partial<CarAudio> = {}): CarAudio => ({ id, pos: [x, 0, z], vel: [v, 0, 0], rpm: 11000, throttle: 1, gear: 7, load: 1, speed: Math.abs(v), deploy: 0.5, slip: Z4, locked: Z4, onKerb: 0, isPlayer: false, scrape: 0, ...extra });

/** cars lapping elsewhere in the city: closed 3.3 km loop around the listener, hidden behind buildings */
function pack(t: number, ids: number[], off = 0): CarAudio[] {
  return ids.map((id, i) => { const L = 3337, s = ((t * 62 + off + i * 140) % L + L) % L, a = s / L * Math.PI * 2 + Math.PI / 2, R = L / (2 * Math.PI), sp = 48 + 24 * Math.sin(s / 170), x = Math.cos(a) * R, z = -R - 60 + Math.sin(a) * R; const thr = Math.sin(s / 170) > -0.2 ? 1 : 0; const g = clamp(Math.ceil(sp / 11), 2, 8); return mk(id, x, z, 0, { vel: [-Math.sin(a) * 62, 0, Math.cos(a) * 62], speed: sp, rpm: 7000 + 5000 * ((sp / 11) % 1), gear: g, throttle: thr, load: thr ? 1 : -0.1, occlusion: 1 }); });
}
export interface Scene { dur: number; state(t: number, dt: number): AudioState; note?: string; radio?: { t: number; id: string }[] }
const list = (t: number, dt: number, l: [number, AudioEvent][]) => l.filter(([te]) => te > t - dt && te <= t).map(([, e]) => e);

export const scenes: Record<string, Scene> = {
  /** 18 s on the balcony 25 m above the straight; two cars at 75 m/s, 0.4 s apart, pass at t = 9 s */
  balcony: { dur: 18, state(t, dt) {
    const V = 75, cars: CarAudio[] = [0.0, 0.4].map((d, i) => { const x = V * (t - 9 - d); const sh = -40 + i * 26, rp = x < sh ? 11000 + (x - sh) * 1.4 : 9750 + (x - sh) * 3.1; return mk(i, x, -9, V, { rpm: clamp(rp, 8800, 11700), gear: x < sh ? 6 : 7, occlusion: Math.max(1 - smooth(-190, -120, x), smooth(150, 230, x)) }); });
    return { time: t, listener: { pos: [0, 25, 0], vel: [0, 0, 0], forward: [clamp((V * (t - 9)) / 60, -0.9, 0.9) * smooth(6.5, 8, t) * (1 - smooth(13, 15, t)), -0.35, -0.8], up: [0, 1, 0] }, inside: 0, env: { street: 0.65, open: 0.35, tunnel: 0, interior: 0 }, cars: [...cars, ...pack(t, [2, 3, 4, 5, 6, 7, 8, 9], 700)],
      crowd: [{ pos: [-60, 2, -30], size: 1, excitement: 0.25 + 0.75 * smooth(7, 9, t) * (1 - smooth(10.5, 15, t)) }, { pos: [70, 2, -30], size: 1, excitement: 0.25 + 0.75 * smooth(7.6, 9.4, t) * (1 - smooth(11, 15.5, t)) }], helicopters: [{ pos: [Math.cos(t * 0.12 + 1) * 320, 190, -220 + Math.sin(t * 0.12 + 1) * 260], vel: [-Math.sin(t * 0.12 + 1) * 38, 0, Math.cos(t * 0.12 + 1) * 31] }], tvs: [{ pos: [2, 24.6, 5] }], sea: { pos: [40, 0, -160] }, events: [] };
  } },
  /** onboard: acceleration through the gears, heavy braking with downshifts, slow corner with a slide, kerb strike, flat out again */
  onboard: (() => { const tr = drive(17, [[0.6, 0.5, 0, 1.2], [9.0, 1, 0, 0.1], [2.3, 0, 1, 0.1], [1.4, 0.15, 0.1, 2.4], [1.2, 0.6, 0, 1.6], [7.0, 1, 0, 0], [1.6, 0, 0.9, 0], [1.6, 0.3, 0, 3.2], [6, 1, 0, 0.3]]); return { dur: 30, state(t: number, dt: number): AudioState {
    const v = at(tr, tr.v, t), s = at(tr, tr.s, t), brk = at(tr, tr.brk, t), slide = smooth(13.4, 13.7, t) * (1 - smooth(14.2, 14.6, t)), lock = smooth(10.6, 10.7, t) * (1 - smooth(11.2, 11.35, t)), kerb = t > 12.9 && t < 13.35 ? 0.9 : 0, scr = t > 7.2 && t < 7.5 || t > 18.5 && t < 18.75 ? 0.8 : 0; const lat = at(tr, tr.lat, t);
    const me = mk(3, s, 0, v, { rpm: at(tr, tr.rpm, t) + slide * 900, gear: gearAt(tr, t), throttle: at(tr, tr.thr, t), load: at(tr, tr.load, t), deploy: at(tr, tr.dep, t), brake: brk, isPlayer: true, slip: [0.3 + Math.abs(lat) / 40, 0.3 + Math.abs(lat) / 40, 0.3 + slide * 1.5, 0.3 + slide * 1.6], locked: [lock, 0, 0, 0], onKerb: kerb, scrape: scr });
    const bump = Math.sin(t * 41) * 1.5 + (t > 7.2 && t < 7.23 ? 45 : 0);
    return { time: t, listener: { pos: [s - 0.25, 0.75, 0], vel: [v, 0, 0], forward: [1, 0, 0], up: [0, 1, 0] }, inside: 1, env: { street: 0.8, open: 0.2, tunnel: 0, interior: 0, wallL: 5 + 2 * Math.sin(s / 23), wallR: 4 + 1.5 * Math.sin(s / 31) }, cars: [me], player: { accel: [lat, bump, at(tr, tr.ax, t)], brake: brk, damage: 0, exertion: 0.7 }, crowd: [], helicopters: [], tvs: [], sea: null, events: list(t, dt, [[21.4, { type: 'thump', pos: [s, 0, 0], strength: 0.5, car: 3 }]]) };
  }, radio: [{ t: 1.2, id: 'eng_open' }] }; })(),
  /** street -> tunnel at 4 s -> open harbour at 13 s, 240 to 285 km/h */
  tunnel: (() => { const tr = drive(48, [[14, 1, 0, 0.6], [2.6, 0, 1, 0], [3, 0.5, 0, 1.5]]); return { dur: 18, state(t: number, dt: number): AudioState {
    const v = at(tr, tr.v, t), s = at(tr, tr.s, t), k = smooth(3.9, 4.25, t) * (1 - smooth(12.9, 13.15, t)), out = smooth(12.9, 13.2, t); const me = mk(3, s, 0, v, { rpm: at(tr, tr.rpm, t), gear: gearAt(tr, t), throttle: at(tr, tr.thr, t), load: at(tr, tr.load, t), deploy: at(tr, tr.dep, t), brake: at(tr, tr.brk, t), isPlayer: true });
    const lead = mk(2, s + 22 + t * 0.4, 1.5, v, { rpm: at(tr, tr.rpm, t + 0.3), gear: gearAt(tr, t + 0.3), throttle: at(tr, tr.thr, t + 0.3), load: at(tr, tr.load, t + 0.3) });
    return { time: t, listener: { pos: [s - 0.25, 0.75, 0], vel: [v, 0, 0], forward: [1, 0, 0], up: [0, 1, 0] }, inside: 1, env: { street: (1 - k) * (1 - out) * 0.6, open: (1 - k) * (out + (1 - out) * 0.4), tunnel: k, interior: 0, wallL: 4.5, wallR: 5 }, cars: [me, lead], player: { accel: [2, Math.sin(t * 37) * 1.3, at(tr, tr.ax, t)], brake: at(tr, tr.brk, t), damage: 0, exertion: 0.6, dirtyAir: 0.4 }, crowd: [], helicopters: [], tvs: [], sea: null, events: [] };
  } }; })(),
  /** a rival comes from 28 m behind to 25 m ahead, 2.3 m to the LEFT */
  overtake: { dur: 9, state(t) {
    const v = 68, s = v * t, rel = -28 + 53 * smooth(1.2, 7.2, t), rv = (53 * (smooth(1.2, 7.2, t + 0.004) - smooth(1.2, 7.2, t - 0.004))) / 0.008;
    const me = mk(3, s, 0, v, { rpm: 9800, gear: 7, throttle: 0.75, load: 0.7, isPlayer: true, deploy: 0 }), r = mk(4, s + rel, -2.3, v + rv, { rpm: 11100, gear: 6, throttle: 1, load: 1, deploy: 1 });
    return { time: t, listener: { pos: [s - 0.25, 0.75, 0], vel: [v, 0, 0], forward: [1, 0, 0], up: [0, 1, 0] }, inside: 1, env: { street: 0.4, open: 0.6, tunnel: 0, interior: 0, wallL: 7, wallR: 4 }, cars: [me, r], player: { accel: [0, Math.sin(t * 40) * 1.2, 0], brake: 0, damage: 0, exertion: 0.5 }, crowd: [], helicopters: [], tvs: [], sea: null, events: [] };
  } },
  /** lock-up into the barrier at 3 s, scraping along it, hissing puncture, silence */
  crash: { dur: 10, state(t, dt) {
    const v = t < 2.2 ? 62 : t < 3 ? 62 - 26 * (t - 2.2) / 0.8 : Math.max(0, 27 * Math.exp(-(t - 3) / 1.1) - 1.2), s = t < 3 ? 62 * t : 186 + 30 * (1 - Math.exp(-(t - 3) / 1.1)); const dead = t > 3; const me = mk(3, s, 0, v, { rpm: dead ? Math.max(4600, 9000 - 5000 * (t - 3)) : 10500, gear: dead ? 2 : 6, throttle: dead ? 0 : t < 2.2 ? 1 : 0, load: dead ? 0 : t < 2.2 ? 1 : -0.15, deploy: 0, isPlayer: true, locked: t > 2.3 && t < 3 ? [1, 0.7, 0, 0] : Z4, slip: t > 3 && v > 3 ? [2, 2, 2, 2] : [0.4, 0.4, 0.4, 0.4], scrape: dead ? clamp(v / 20, 0, 1) : 0, puncture: dead ? 1 : 0 });
    return { time: t, listener: { pos: [s - 0.25, 0.75, 0], vel: [v, 0, 0], forward: [1, 0, 0], up: [0, 1, 0] }, inside: 1, env: { street: 0.7, open: 0.3, tunnel: 0, interior: 0, wallL: 5, wallR: dead ? 1.2 : 4 }, cars: [me], player: { accel: [0, t > 3 && t < 3.03 ? 90 : Math.sin(t * 40), t < 2.2 ? 3 : -30], brake: t > 2.2 ? 1 : 0, damage: dead ? 0.8 : 0, exertion: dead ? 1 : 0.7 }, crowd: [{ pos: [s, 3, 14], size: 0.6, excitement: 0.4 }], helicopters: [], tvs: [], sea: null,
      events: list(t, dt, [[3, { type: 'impact', pos: [s, 0.5, 2], strength: 0.95, car: 3 }], [3.02, { type: 'crack', pos: [s, 0.5, 2], strength: 0.8, car: 3 }], [3.1, { type: 'debris', pos: [s, 0.3, 2], strength: 0.9, car: 3 }], [3.35, { type: 'impact', pos: [s, 0.5, 2], strength: 0.35, car: 3 }], [3.6, { type: 'puncture', pos: [s, 0.3, 1], strength: 0.8, car: 3 }]]) };
  } },
  /** flat out over the line at 3 s, then lifts; crowd roars, engineer shouts */
  win: (() => { const tr = drive(60, [[3.6, 1, 0, 0], [5, 0.12, 0.05, 0], [12, 0.25, 0, 0]]); return { dur: 16, state(t: number, dt: number): AudioState {
    const v = at(tr, tr.v, t), s = at(tr, tr.s, t); const me = mk(3, s, 0, v, { rpm: at(tr, tr.rpm, t), gear: gearAt(tr, t), throttle: at(tr, tr.thr, t), load: at(tr, tr.load, t), deploy: at(tr, tr.dep, t), isPlayer: true }); const e = smooth(1, 3, t);
    const ins = 1 - smooth(10, 11.5, t), h = smooth(10, 15, t);
    return { time: t, listener: { pos: [s - 0.25 - 6 * h, 0.75 + 30 * h, 8 * h], vel: [v, 0, 0], forward: [1, -0.4 * h, 0], up: [0, 1, 0] }, inside: ins, env: { street: 0.5, open: 0.5, tunnel: 0, interior: 0, wallL: 6, wallR: 5 }, cars: [me, mk(1, s - 14, 1, v, { rpm: at(tr, tr.rpm, t) * 0.99, gear: gearAt(tr, t), throttle: at(tr, tr.thr, t), load: at(tr, tr.load, t) })], player: { accel: [0, Math.sin(t * 33), at(tr, tr.ax, t)], brake: 0, damage: 0, exertion: 0.9 }, crowd: [{ pos: [s + 20, 4, 16], size: 1, excitement: e }, { pos: [s - 30, 4, 16], size: 1, excitement: e }, { pos: [s + 10, 6, -18], size: 1, excitement: e }], helicopters: [{ pos: [s, 90, 60], vel: [v, 0, 0] }], tvs: [], sea: null, events: list(t, dt, [[3.1, { type: 'crowdCheer', pos: [s, 4, 16], strength: 1 }], [3.9, { type: 'airhorn', pos: [s + 20, 4, 16], strength: 1 }], [5.2, { type: 'airhorn', pos: [s - 20, 4, -18], strength: 0.8 }]]) };
  }, radio: [{ t: 3.15, id: 'eng_win' }] }; })(),
};
