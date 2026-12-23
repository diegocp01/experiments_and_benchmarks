// Collisions from recordings: ElevenLabs SFX v3 takes, cut to the first touch and layered by assets-src/audio/ambience/crash.py. The simulation reports how many m/s a car lost
// in the hit; that picks the set (touch, crunch, accident) and the level. A hit on the car we sit in goes to the onboard bus, past the helmet filter: it reaches the driver through
// carbon, seat and helmet, and a low-passed crash is exactly what a bumping balloon sounds like. Everything else happens out in the world and is heard from there.
import type { AudioState, Vec3Like } from './types.ts';
import { vx, vy, vz } from './types.ts';
import { Bank, Rand } from './bank.ts';

const db = (d: number) => Math.pow(10, d / 20), sat = (x: number) => Math.min(1, Math.max(0, x)), ss = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** our own hits have to stand above an engine at full throttle: about 8 dB into the limiter, which squeezes the rest of the mix for a tenth of a second as an ear would */ const LOUD = 8;
/** what: car, tyre (wheel against wheel), wall, wing (cracked), wingoff, suspension, floor; dv: change of speed in m/s; car / other: ids of the cars involved */
export interface Hit { what: 'car' | 'tyre' | 'wall' | 'wing' | 'wingoff' | 'suspension' | 'floor'; pos: Vec3Like; dv: number; car: number; other: number }
/** two surfaces grinding along each other right now */
export interface Rub { id: number; wall: boolean; /** 0..1 */ level: number; pos: Vec3Like; /** m/s along each other */ speed: number }
interface Play { db: number; pos?: Vec3Like; near: number; send?: number; lp?: number; delay?: number; rate?: number }

export class Impacts {
  /** the engines step back for a moment when our own car is hit */ readonly duckWorld: GainNode; readonly duckOnboard: GainNode;
  private sets = new Map<string, string[]>(); private lastOf = new Map<string, string>(); private recent = new Map<string, { t: number; dv: number }>(); private loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode; lp: BiquadFilterNode; p: PannerNode; near: GainNode; far: GainNode; level: number; quiet: number }>();
  onPlay: ((id: string, t: number, gain: number) => void) | null = null;
  constructor(private ctx: BaseAudioContext, private bank: Bank, private world: AudioNode, private onboard: AudioNode, private sends: GainNode[], private rng: Rand) { this.duckWorld = ctx.createGain(); this.duckOnboard = ctx.createGain(); }
  reset() { this.recent.clear(); for (const l of this.loops.values()) { try { l.src.stop(); } catch { /* */ } l.g.disconnect(); } this.loops.clear(); }
  private pick(set: string) { let v = this.sets.get(set); if (!v) { v = [...this.bank.samples.keys()].filter(k => k.startsWith(set + '_')); this.sets.set(set, v); } if (!v.length) return ''; const last = this.lastOf.get(set), c = v.length > 1 ? v.filter(k => k !== last) : v, id = this.rng.pick(c); this.lastOf.set(set, id); return id; }
  /** near: how much of it goes straight to the ear (1 = through the car we sit in, 0 = out in the world) */
  private play(set: string, o: Play) {
    if (o.db < -42) return; const id = this.pick(set), b = id && this.bank.get(this.bank.samples.get(id)!.file); if (!b) return; const c = this.ctx, t = c.currentTime + (o.delay ?? 0), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * this.rng.range(.96, 1.045); g.gain.value = db(o.db); let n: AudioNode = s.connect(g);
    if (o.lp && o.lp < 17000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = .4; n = n.connect(f); }
    if (o.send) for (const x of this.sends) { const q = c.createGain(); q.gain.value = o.send; n.connect(q).connect(x); }
    if (o.pos) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; p.positionX.value = vx(o.pos); p.positionY.value = vy(o.pos); p.positionZ.value = vz(o.pos); n = n.connect(p); }
    for (const [bus, k] of [[this.onboard, o.near], [this.world, 1 - o.near]] as [AudioNode, number][]) if (k > .01) { const q = c.createGain(); q.gain.value = k; n.connect(q).connect(bus); } s.start(t); this.onPlay?.(id, t, o.db);
  }
  private hit(e: Hit, st: AudioState, now: number, me: number) {
    const L = st.listener.pos, d = Math.hypot(vx(e.pos) - vx(L), vy(e.pos) - vy(L), vz(e.pos) - vz(L)), ours = me >= 0 && (e.car === me || e.other === me), k = st.inside, dv = Math.max(.05, e.dv);
    // one collision may report again while it is still going on: only a clearly harder blow is heard as another one
    if (e.what === 'car' || e.what === 'tyre' || e.what === 'wall') { const key = e.what === 'wall' ? 'w' + e.car : Math.min(e.car, e.other) + '-' + Math.max(e.car, e.other), r = this.recent.get(key); if (r && now - r.t < .30 && dv < r.dv * 1.3 + .1) return; if (r && now - r.t < .16) this.recent.set(key, { t: r.t, dv }); else this.recent.set(key, { t: now, dv }); }
    const near = ours ? k : k * .3, far = ours ? mix(Math.min(1.1, 8 / Math.max(d, 4)), 1, k) : Math.min(1, 15 / Math.max(d, 5)), G = 20 * Math.log10(far) + (ours ? LOUD : 4), air = 17000 * Math.pow(30 / Math.max(d, 30), .7), delay = ours && k > .5 ? 0 : Math.min(1.6, d / 344), base: Play = { db: 0, pos: e.pos, near, send: ours ? mix(.3, .10, k) : .35, lp: ours ? mix(air, 9500, k) : air, delay };
    const P = (set: string, level: number, o: Partial<Play> = {}) => this.play(set, { ...base, ...o, db: level + G }), jolt = (level: number) => { if (ours && k > .05) this.play('jolt', { db: level + LOUD - 1 + 20 * Math.log10(k), near: 1, send: 0 }); };
    if (e.what === 'car' || e.what === 'tyre') {
      const rub = e.what === 'tyre'; if (rub) P('tyre_hit', mix(-11, 0, ss(.07, 2.2, dv)));
      if (dv < .75) P('car_light', mix(-13, -2, ss(.07, .75, dv)) - (rub ? 5 : 0)); else if (dv < 3.1) P('car_mid', mix(-6, 1, ss(.75, 3.1, dv)) - (rub ? 3 : 0)); else P('car_heavy', mix(-1, 3.5, ss(3.1, 9, dv)));
      jolt(mix(-20, -1, ss(.15, 4, dv))); if (dv > 2.2 && k < .5) P('debris', mix(-16, -7, ss(2.2, 7, dv)), { delay: delay + .22 });
    } else if (e.what === 'wall') {
      if (dv < .9) P('wall_light', mix(-12, -2, ss(.25, .9, dv))); else if (dv < 3.2) P('wall_mid', mix(-5, 1.5, ss(.9, 3.2, dv))); else P('wall_heavy', mix(0, 4, ss(3.2, 11, dv)));
      jolt(mix(-18, 0, ss(.3, 5, dv))); if (dv > 2.5 && k < .5) P('debris', mix(-15, -6, ss(2.5, 8, dv)), { delay: delay + .25 });
    } else if (e.what === 'wing') P('wing_break', -8); else if (e.what === 'wingoff') { P('wing_break', -1); P('debris', -8, { delay: delay + .12 }); } else if (e.what === 'suspension') { P('wing_break', -5); P('car_mid', -6, { delay: delay + .03 }); jolt(-6); } else if (e.what === 'floor') { if (ours && k > .3) this.play('thump', { db: mix(-20, -9, sat(e.dv)), near: 1 }); else P('thump', mix(-22, -12, sat(e.dv))); }
    if (ours && (k > .5 || d < 12) && e.what !== 'floor' && e.what !== 'wing') { const a = ss(.2, 3.5, dv), dip = db(-mix(2, 10, a)); for (const n of [this.duckWorld, this.duckOnboard]) { n.gain.cancelScheduledValues(now); n.gain.setTargetAtTime(dip, now, .008); n.gain.setTargetAtTime(1, now + mix(.05, .22, a), mix(.08, .22, a)); } }
  }
  /** loops for bodywork and steel grinding along each other, the two loudest */
  private grind(st: AudioState, dt: number, now: number, me: number) {
    const L = st.listener.pos, k = st.inside, R = ((st.rubs ?? []) as Rub[]).map(r => { const d = Math.hypot(vx(r.pos) - vx(L), vy(r.pos) - vy(L), vz(r.pos) - vz(L)), ours = r.id === me; return { r, d, ours, w: r.level * (ours ? mix(Math.min(1, 8 / Math.max(d, 4)), 1, k) : Math.min(1, 12 / Math.max(d, 5))) }; }).filter(x => x.w > .02).sort((a, b) => b.w - a.w).slice(0, 2), T = now + Math.max(dt, .008);
    for (const x of R) {
      const key = x.r.id + (x.r.wall ? 'w' : 'c'); let l = this.loops.get(key); if (!l) { const id = this.pick(x.r.wall ? 'grind_wall' : 'grind_car'), info = id ? this.bank.samples.get(id)! : null, b = info && this.bank.get(info.file); if (!b) continue; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(), p = c.createPanner(), n = c.createGain(), f = c.createGain(); src.buffer = b; src.loop = true; src.loopStart = info!.loop![0]; src.loopEnd = info!.loop![1]; g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = .4; p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; src.connect(g).connect(lp).connect(p); p.connect(n).connect(this.onboard); p.connect(f).connect(this.world); src.start(now, src.loopStart + this.rng.next() * 1.5); l = { src, g, lp, p, near: n, far: f, level: 0, quiet: 0 }; this.loops.set(key, l); }
      l.quiet = 0; const v = x.w * db(x.r.wall ? -4 : -6), to = (a: AudioParam, y: number) => a.linearRampToValueAtTime(y, T); l.level += (v - l.level) * Math.min(1, dt / .03); to(l.g.gain, l.level); to(l.src.playbackRate, mix(.82, 1.16, sat(x.r.speed / 75))); to(l.lp.frequency, x.ours ? mix(12000, 8000, k) : 14000 * Math.pow(30 / Math.max(x.d, 30), .7)); to(l.p.positionX, vx(x.r.pos)); to(l.p.positionY, vy(x.r.pos)); to(l.p.positionZ, vz(x.r.pos)); const near = x.ours ? k : k * .3; to(l.near.gain, near); to(l.far.gain, 1 - near);
    }
    for (const [key, l] of this.loops) if (!R.some(x => x.r.id + (x.r.wall ? 'w' : 'c') === key)) { l.level *= Math.exp(-dt / .05); l.g.gain.linearRampToValueAtTime(l.level, T); l.quiet += dt; if (l.quiet > .6) { try { l.src.stop(); } catch { /* */ } l.near.disconnect(); l.far.disconnect(); this.loops.delete(key); } }
  }
  update(st: AudioState, dt: number, now: number) { const me = st.cars.find(c => c.isPlayer)?.id ?? st.focus ?? -1; for (const e of (st.hits ?? []) as Hit[]) this.hit(e, st, now, me); this.grind(st, dt, now, me); }
}
