// Commentary (from the televisions, or full range in replays), French trackside announcer and the multilingual conversations on the terrace.
import type { AudioState, LineInfo, Vec3Like } from './types.ts';
import { vx, vy, vz } from './types.ts';
import { Bank, Rand } from './bank.ts';
import { RadioChannel } from './radio.ts';
import type { Speaking } from './radio.ts';
import { dbg } from './ambience.ts';

const dist = (a: Vec3Like, b: Vec3Like) => Math.hypot(vx(a) - vx(b), vy(a) - vy(b), vz(a) - vz(b));
/** seconds until the next car is closest to the listener, and how close; ignores cars that move away */
export function nextPass(st: AudioState): { t: number; d: number } {
  let bt = 99, bd = 999; const L = st.listener.pos, V = st.listener.vel; for (const c of st.cars) { const rx = vx(c.pos) - vx(L), ry = vy(c.pos) - vy(L), rz = vz(c.pos) - vz(L), ux = vx(c.vel) - vx(V), uy = vy(c.vel) - vy(V), uz = vz(c.vel) - vz(V), v2 = ux * ux + uy * uy + uz * uz; if (v2 < 25) continue; const t = -(rx * ux + ry * uy + rz * uz) / v2; if (t < -0.2 || t > 12) continue; const d = Math.hypot(rx + ux * t, ry + uy * t, rz + uz * t); if (d < 60 && t < bt) { bt = t; bd = d; } } return { t: bt, d: bd };
}

export class Commentary extends RadioChannel {
  /** false: from the nearest television with its small speaker; true: broadcast mix for replays and results */ broadcast = false; private tv: { hp: BiquadFilterNode; pk: BiquadFilterNode; g: GainNode; p: PannerNode }; private clean: GainNode; private idle = 0.6; private lang = 'en'; private opening = 0;
  constructor(ctx: BaseAudioContext, bank: Bank, out: AudioNode, full: AudioNode, rng: Rand) {
    super(ctx, bank, out, rng, 'commentary'); this.gap = 0.15; this.groupCooldown = 40; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 230; const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1500; pk.Q.value = 0.8; pk.gain.value = 5; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500; const g = ctx.createGain(); g.gain.value = 0; const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; hp.connect(pk).connect(lp).connect(g).connect(p).connect(out); this.tv = { hp, pk, g, p }; this.clean = ctx.createGain(); this.clean.gain.value = 0; this.clean.connect(full);
  }
  protected speaks(l: LineInfo) { return l.speaker.startsWith('tv_') && (this.broadcast ? l.language === 'en' : l.language === this.lang); }
  protected route(src: AudioBufferSourceNode): GainNode { const g = this.ctx.createGain(); g.gain.value = this.gain; src.connect(g); g.connect(this.tv.hp); g.connect(this.clean); return g; }
  /** race events for the commentary team, e.g. react('overtake'), react('crash'), react('lap_final') */
  react(tag: string, priority = 6) { return this.say(tag, { priority, maxAge: 3 }); }
  tick(st: AudioState, dt: number, now: number, auto: boolean) {
    const T = now + Math.max(dt, 0.01), tvs = st.tvs ?? []; let lvl = 0; if (tvs.length) { let b = tvs[0], d = 1e9; for (const t of tvs) { const q = dist(t.pos, st.listener.pos); if (q < d) { d = q; b = t; } } lvl = this.broadcast ? 0 : dbg(-8) * 2.5 / Math.max(d, 2.5) * (1 - st.inside); this.tv.p.positionX.linearRampToValueAtTime(vx(b.pos), T); this.tv.p.positionY.linearRampToValueAtTime(vy(b.pos), T); this.tv.p.positionZ.linearRampToValueAtTime(vz(b.pos), T); }
    this.tv.g.gain.linearRampToValueAtTime(lvl, T); this.clean.gain.linearRampToValueAtTime(this.broadcast ? dbg(-5) : 0, T);
    if (auto && lvl > 0.003 && !this.broadcast && !this.current && !this.q.length) { this.idle -= dt; if (this.idle <= 0) { const o = this.bank.byTag('tv_opening').filter(l => l.language === this.lang).sort((a, b) => (a.id < b.id ? -1 : 1)); if (this.opening < o.length) this.say(o[this.opening++].id, { priority: 3, force: true }); else this.say('tv_colour', { priority: 2, force: true }); this.idle = this.rng.range(0.3, 1.6); } } this.update(now);
  }
  clear() { super.clear(); this.opening = 0; this.idle = 0.6; }
}

export class Announcer extends RadioChannel { // horn loudspeakers along the circuit, heard with the delays of several masts
  private horn: GainNode; private pan: PannerNode; private idle: number; private masts: DelayNode[] = [];
  constructor(ctx: BaseAudioContext, bank: Bank, out: AudioNode, rng: Rand) { super(ctx, bank, out, rng, 'announcer'); this.gap = 2; this.horn = ctx.createGain(); this.horn.gain.value = 0; this.pan = ctx.createPanner(); this.pan.panningModel = 'equalpower'; this.pan.distanceModel = 'linear'; this.pan.rolloffFactor = 0; [[0.11, 1], [0.27, 0.6], [0.52, 0.38]].forEach(([d, a]) => { const n = ctx.createDelay(1), k = ctx.createGain(); n.delayTime.value = d; k.gain.value = a; n.connect(k).connect(this.horn); this.masts.push(n); }); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; this.horn.connect(lp).connect(this.pan).connect(out); this.idle = rng.range(2.5, 4); }
  protected route(src: AudioBufferSourceNode): GainNode { const g = this.ctx.createGain(); g.gain.value = this.gain; src.connect(g); for (const m of this.masts) g.connect(m); return g; }
  tick(st: AudioState, dt: number, now: number, auto: boolean) { const c = (st.crowd ?? []).reduce<null | { pos: Vec3Like; d: number }>((b, x) => { const d = dist(x.pos, st.listener.pos); return !b || d < b.d ? { pos: x.pos, d } : b; }, null), T = now + Math.max(dt, 0.01); if (c) { this.pan.positionX.linearRampToValueAtTime(vx(c.pos), T); this.pan.positionY.linearRampToValueAtTime(vy(c.pos) + 6, T); this.pan.positionZ.linearRampToValueAtTime(vz(c.pos), T); } this.horn.gain.linearRampToValueAtTime(c ? dbg(-14) * Math.min(1, 40 / Math.max(c.d, 20)) * (1 - st.env.tunnel) : 0, T); if (auto && c && !this.current && !this.q.length) { this.idle -= dt; if (this.idle <= 0) { this.say('pa_idle', { priority: 2, force: true }); this.idle = this.rng.range(9, 18); } } this.update(now); }
}

interface Talker { id: string; pos: Vec3Like; lang: string; speaker: string; busy: number }
export class Conversations { // several people talk at once, each from his own place; approaching cars make them turn to the track
  onSpeech: ((e: { line: LineInfo; pos: Vec3Like; start: number; end: number }) => void) | null = null; gain = 1; private people: Talker[] = []; private wait = 0.4; private used = new Map<string, number>(); private turn = 0; private lastPassT = 99; private reactT = -99; private live: { end: number; g: GainNode }[] = [];
  constructor(private ctx: BaseAudioContext, private bank: Bank, private out: AudioNode, private rng: Rand) {}
  clear() { for (const l of this.live) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); this.live = []; this.people = []; this.wait = 0.4; this.lastPassT = 99; this.turn = 0; }
  /** speak a line at a place; returns its duration or 0 */
  sayAt(line: LineInfo, pos: Vec3Like, gain = 1, delay = 0): number { const b = this.bank.get(line.file); if (!b) { void this.bank.load(line.file); return 0; } const s = this.ctx.createBufferSource(); s.buffer = b; const g = this.ctx.createGain(); g.gain.value = gain * this.gain; const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 0.9; p.positionX.value = vx(pos); p.positionY.value = vy(pos); p.positionZ.value = vz(pos); s.connect(g).connect(p).connect(this.out); const t = this.ctx.currentTime + delay; s.start(t); this.live.push({ end: t + b.duration, g }); this.used.set(line.id, t); this.onSpeech?.({ line, pos, start: t, end: t + b.duration }); return b.duration; }
  private place(st: AudioState) { // default seats beside and behind the first listening position; the game can pass state.talkers instead
    const f = st.listener.forward, L = st.listener.pos, a = Math.atan2(vz(f), vx(f)), voices = [...new Map(this.bank.byTag('balcony').map(l => [l.speaker, l])).values()]; const ext = (st as any).talkers as { pos: Vec3Like; lang?: string; female?: boolean }[] | undefined; this.people = voices.map((l, i) => { const e = ext?.length ? ext[i % ext.length] : null; const side = i % 2 ? 1 : -1, an = a + side * (0.75 + 0.42 * Math.floor(i / 2)), r = 1.5 + 0.55 * Math.floor(i / 2); return { id: l.speaker, speaker: l.speaker, lang: l.language, busy: 0, pos: e ? e.pos : [vx(L) + Math.cos(an) * r, vy(L) - 0.05, vz(L) + Math.sin(an) * r] }; });
  }
  private choose(p: Talker, tag: string, now: number): LineInfo | null { let best: LineInfo | null = null, bs = Infinity; for (const l of this.bank.byTag('balcony', tag)) { if (l.speaker !== p.speaker) continue; const u = this.used.get(l.id) ?? -1e3; if (now - u < 45) continue; const s = u + this.rng.next(); if (s < bs) { bs = s; best = l; } } return best; }
  tick(st: AudioState, dt: number, now: number, auto: boolean) {
    this.live = this.live.filter(l => l.end > now); if (!auto || st.inside > 0.3) return; if (!this.people.length) this.place(st); if (!this.people.length) return; const np = nextPass(st);
    // reactions: called about three seconds before the cars arrive, shouted just after they passed
    if (np.t < 3.1 && np.t > 1.2 && this.lastPassT >= 3.1 && now - this.reactT > 6) { this.reactT = now; let n = 0; for (const p of shuffle(this.people, this.rng)) { const l = this.choose(p, 'approach', now); if (l && n < 2) { this.sayAt(l, p.pos, dbg(1), n * 0.55); p.busy = now + l.duration + n * 0.55; n++; } } this.wait = np.t + 1.6; }
    if (this.lastPassT < 0.6 && np.t > 0.6) { let n = 0; for (const p of shuffle(this.people, this.rng)) { const l = this.choose(p, 'wow', now); if (l && n < 3) { this.sayAt(l, p.pos, dbg(3), 0.45 + n * 0.38); p.busy = now + l.duration + 1; n++; } } this.wait = 2.4; } this.lastPassT = np.t;
    this.wait -= dt; if (this.wait <= 0 && np.t > 2.5) { const c = this.people.filter(p => p.busy <= now); if (c.length && this.live.length < 2) { const p = c[(this.turn += 1 + Math.floor(this.rng.next() * 2)) % c.length], l = this.choose(p, 'chat', now); if (l) { const d = this.sayAt(l, p.pos); p.busy = now + d + 0.8; this.wait = Math.max(0.25, d * this.rng.range(0.45, 1.05)); } else this.wait = 0.2; } else this.wait = 0.25; }
  }
}
function shuffle<T>(a: T[], r: Rand): T[] { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export type { Speaking };
