import grid from '../data/grid.json';
import type { Assets } from '../core/assets.ts';
import type { Track } from '../track/Track.ts';

export const NC = 22, CS = 124, GO = NC * CS;
/** indices into one car's 124 exported floats (see sim/src/api.cpp) */
export const F = {
  px: 0, py: 1, pz: 2, qx: 3, qy: 4, qz: 5, qw: 6, vx: 7, vy: 8, vz: 9, wx: 10, wy: 11, wz: 12, speed: 13, rpm: 14, gear: 15, throttle: 16, brake: 17, steer: 18, battery: 19, deploy: 20, regen: 21, aeroX: 22, s: 23, n: 24, psi: 25, laps: 26, pos: 27,
  ax: 28, ay: 29, az: 30, wingL: 31, wingR: 32, nose: 33, floor: 34, sideL: 35, sideR: 36, rear: 37, susp: 38, dead: 42, plank: 43, scrape: 44, wake: 45, mode: 46, gapA: 47, gapB: 48, boost: 49, limiter: 50, dfF: 51, dfR: 52, drag: 53, hF: 54, hR: 55, gone: 56, finished: 57, finT: 58, lastLap: 59, wheel: 60,
} as const;
/** offsets inside one wheel's 16 floats; wheels are FL, FR, RL, RR at F.wheel + 16 k */
export const W = { travel: 0, steer: 1, spin: 2, omega: 3, Fz: 4, Fx: 5, Fy: 6, sa: 7, sr: 8, Ts: 9, Tb: 10, wear: 11, flat: 12, lock: 13, vsl: 14, kerb: 15 } as const;
export const EV = ['', 'wall', 'car', 'wing', 'winglost', 'puncture', 'suspension', 'lock', 'spark', 'pass', 'lap', 'finish', 'sector', 'spin', 'mistake', 'retire', 'shift', 'kerb', 'yellow', 'last', 'flag', 'bottom'];
export interface SimEvent { t: number; kind: string; a: number; b: number; x: number; y: number; z: number; k: number; tyre?: boolean }
export const STEER_MAX = 24 * Math.PI / 180;

/** Wrapper around the C++ simulation (public/assets/sim/sim.wasm). `cars` is a live view: cars[i * CS + F.speed]. */
export class Sim {
  x: any; mem!: WebAssembly.Memory; out!: Float32Array; events: SimEvent[] = []; private evSeen = 0; grid = grid as any; player = 3; stepMs = 0; steps = 0;
  /** previous exported frame, for velocity based effects and replay */ prev = new Float32Array(GO + 256);
  async load(a: Assets, track: Track) {
    const buf = await a.bin('assets/sim/sim.wasm'); const mod = await WebAssembly.compile(buf), imp: any = {}; for (const i of WebAssembly.Module.imports(mod)) (imp[i.module] ||= {})[i.name] = i.kind === 'function' ? () => 0 : undefined;
    const inst = await WebAssembly.instantiate(mod, imp); this.x = inst.exports; this.mem = this.x.memory; this.x._initialize?.(); this.feed(track.d, track); return this;
  }
  private feed(d: Float32Array, t: Track) { new Float32Array(this.mem.buffer, this.x.sim_track_buf(), d.length).set(d); this.x.sim_load_track(t.n, t.ds, t.tunnel[0], t.tunnel[1], t.meta.sectors[1], t.meta.sectors[2]); for (const k of t.kerbs) this.x.sim_kerb(k.s0, k.s1, k.side, k.width, k.height, k.type === 'sausage' ? 1 : 0); this.view(); }
  private view() { const p = this.x.sim_out_ptr(); if (!this.out || this.out.buffer !== this.mem.buffer) this.out = new Float32Array(this.mem.buffer, p, GO + 256); }
  get cars() { return this.out; }
  car(i: number, f: number) { return this.out[i * CS + f]; }
  wheel(i: number, w: number, f: number) { return this.out[i * CS + F.wheel + w * 16 + f]; }
  global(i: number) { return this.out[GO + i]; }
  get time() { return this.out[GO]; }
  order(k: number) { return this.out[GO + 32 + k]; }
  info(i: number) { return this.grid.cars[i]; }
  team(i: number) { return this.grid.teams[this.grid.cars[i].team]; }
  /** advance by real dt (fixed 1 ms steps inside) and refresh `out` and `events` */
  step(dt: number) { this.view(); this.prev.set(this.out); const t = performance.now(); if (dt > 0) this.steps = this.x.sim_step(Math.min(dt, .1)); this.refresh(); this.stepMs += (performance.now() - t - this.stepMs) * .05; }
  refresh() {
    this.x.sim_export(); this.view(); const n = this.x.sim_ev_count() >>> 0, p = new Float32Array(this.mem.buffer, this.x.sim_ev_ptr(), 512 * 8); this.events.length = 0; if (n < this.evSeen) this.evSeen = 0; for (let i = Math.max(this.evSeen, n - 512); i < n; i++) { const o = (i % 512) * 8; const kind = EV[p[o + 1]] || '?', tyre = kind === 'car' && p[o + 7] >= 100; /* wheel against wheel arrives as 100 + dv */ this.events.push({ t: p[o], kind, a: p[o + 2], b: p[o + 3], x: p[o + 4], y: p[o + 5], z: p[o + 6], k: tyre ? p[o + 7] - 100 : p[o + 7], tyre }); } this.evSeen = n;
  }
  /** driver characters from grid.json; difficulty 0 rookie, 1 pro, 2 elite only shifts how close to the limit the rivals drive, before the start */
  /** new luck for everybody: mistakes, lines and decisions differ from race to race */
  seed(n: number) { this.x.sim_seed(n >>> 0); }
  /** the three cars ahead have run the longest stint: a fixed loss of grip, set once at the start */
  drivers(difficulty = 1, seed = 0) { const OLD = [[.014, .022, .034], [.006, .014, .024], [0, .005, .011]]; const h = (i: number, k: number) => { if (!seed) return 0; let z = Math.imul(seed ^ (i * 374761393 + k * 668265263), 1274126177); z = Math.imul(z ^ (z >>> 15), 2246822519); return ((z ^ (z >>> 13)) >>> 0) / 4294967296 - .5; };
    const base = [.905, .94, .965][difficulty]; for (const c of this.grid.cars) { const you = c.id === this.player; this.x.sim_driver(c.id, base + (c.skill - .93) * .55 + h(c.id, 1) * .009 - (OLD[difficulty][c.id] ?? 0), .93 + .04 * c.consistency, c.aggression + h(c.id, 2) * .18, c.defence + h(c.id, 3) * .16, c.risk + h(c.id, 4) * .12, .12 + .25 * (1 - c.reaction), c.consistency, you ? .33 : .5 + .012 * (c.id % 5)); }
  }
  save(k: number) { this.x.sim_save(k); } restore(k: number) { this.x.sim_restore(k); this.evSeen = this.x.sim_ev_count() >>> 0; this.refresh(); this.prev.set(this.out); }
  input(steer: number, thr: number, brk: number, boost: boolean, analog: boolean) { this.x.sim_input(steer, thr, brk, boost ? 1 : 0, analog ? 1 : 0); }
  gear(up: boolean, down: boolean) { this.x.sim_gear(up ? 1 : 0, down ? 1 : 0); }
  control(on: boolean) { this.x.sim_control(on ? 1 : 0); }
  /** full copy of the race state, e.g. for tests */ snapshot() { return new Uint8Array(this.mem.buffer, this.x.sim_state_ptr(), this.x.sim_state_size()).slice(); }
}
