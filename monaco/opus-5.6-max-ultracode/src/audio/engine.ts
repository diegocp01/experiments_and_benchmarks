// AudioEngine: the only entry point the game needs. The wasm DSP (dsp/*.cpp) synthesises and propagates every car, helicopter and impact; this file
// feeds it with simulation snapshots, runs the convolution reverbs, sample ambience and speech, and hands everything to the wasm master stage.
import type { AudioState, AudioEvent } from './types.ts';
import { vx, vy, vz } from './types.ts';
import { StatePacker, INLEN } from './pack.ts';
import { Reverbs } from './reverb.ts';
import { Bank, Rand } from './bank.ts';
import { VER } from '../core/version.ts';
import { RadioChannel } from './radio.ts';
import { Ambience } from './ambience.ts';
import { Impacts } from './impacts.ts';
import { Commentary, Announcer, Conversations } from './voices.ts';

/** synthesised one-shots; collisions, debris and breaking carbon are recordings (impacts.ts) */
const DSP_EVENTS: Record<string, number> = { puncture: 3 };
/** large reflecting surfaces around Port Hercule in world metres: the Rock, La Condamine, the Beau Rivage slope, the Casino plateau, the outer mole */
const DEFAULT_ECHOES: [number, number, number, number, number][] = [[-330, 45, 420, 1, 2300], [-420, 45, 60, 0.95, 2500], [-120, 55, -190, 0.9, 2600], [230, 60, -330, 0.8, 2100], [250, 15, 300, 0.5, 1800]];
export interface EngineOptions { /** folder with the audio assets, default <base>assets/audio/ */ assets?: string; seed?: number; /** let conversations, commentary and announcer run by themselves (default true) */ autoVoices?: boolean; echoes?: [number, number, number, number, number][] }

export class AudioEngine {
  readonly radio: RadioChannel; readonly commentary: Commentary; readonly announcer: Announcer; readonly conversations: Conversations; readonly ambience: Ambience; readonly impacts: Impacts; readonly bank: Bank;
  ready = false; /** latest meter values when enableMeters() was called: linear mean squares per bus, output peak, limiter gain, adaptation gain */ meters: number[] = []; dspStats: number[] = [];
  private race!: AudioWorkletNode; private master!: AudioWorkletNode; private rev!: Reverbs; private packer = new StatePacker(); private pool: Float32Array[] = []; private evSeed = 1; private offline: boolean; private last: number[] = new Array(8).fill(NaN); private mix = [1, 1, 1, 1, 1, 1]; private vol = 1; private muted = false; private acks = new Map<number, () => void>(); private ack = 0; private assets: string; private rng: Rand;
  readonly buses: { world: GainNode; ambience: GainNode; voices: GainNode; radio: GainNode; onboard: GainNode };
  constructor(readonly ctx: BaseAudioContext, private opt: EngineOptions = {}) {
    this.offline = 'startRendering' in ctx; const env: any = (import.meta as any).env; this.assets = opt.assets ?? (env?.BASE_URL ?? '/') + 'assets/audio/'; this.rng = new Rand(opt.seed ?? 20260524);
    const g = () => ctx.createGain(); this.buses = { world: g(), ambience: g(), voices: g(), radio: g(), onboard: g() }; this.bank = new Bank(ctx, this.assets); if (this.offline) this.bank.keepSeconds = 1e9;
    this.radio = new RadioChannel(ctx, this.bank, this.buses.radio, new Rand(this.rng.s + 1)); this.ambience = new Ambience(ctx, this.bank, this.buses.ambience, this.buses.voices, new Rand(this.rng.s + 2)); this.impacts = new Impacts(ctx, this.bank, this.buses.world, this.buses.onboard, this.ambience.sends, new Rand(this.rng.s + 6));
    this.commentary = new Commentary(ctx, this.bank, this.buses.ambience, this.buses.radio, new Rand(this.rng.s + 3)); this.announcer = new Announcer(ctx, this.bank, this.buses.ambience, new Rand(this.rng.s + 4)); this.conversations = new Conversations(ctx, this.bank, this.buses.voices, new Rand(this.rng.s + 5));
  }
  /** compiles the DSP, fetches manifests and impulse responses, decodes what the opening needs. Works while the context is still suspended. */
  async load(onProgress?: (p: number) => void): Promise<void> {
    const dsp = this.assets + 'dsp/'; const [bytes, hr] = await Promise.all([fetch(dsp + 'race-dsp.wasm' + VER).then(r => r.arrayBuffer()), fetch(dsp + 'hrir48.bin' + VER).then(r => r.arrayBuffer()), this.ctx.audioWorklet.addModule(dsp + 'worklet.js' + VER)]); const module = await WebAssembly.compile(bytes); onProgress?.(0.2);
    let hrir = new Float32Array(hr); if (Math.abs(this.ctx.sampleRate - 48000) > 1) hrir = resampleTaps(hrir, 64, 48000 / this.ctx.sampleRate);
    this.race = new AudioWorkletNode(this.ctx, 'race-dsp', { numberOfInputs: 0, numberOfOutputs: 6, outputChannelCount: [2, 1, 1, 1, 1, 2], processorOptions: { module, hrir } });
    this.master = new AudioWorkletNode(this.ctx, 'race-master', { numberOfInputs: 5, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { module } });
    const onMsg = (e: MessageEvent) => { const m = e.data; if (m.k === 'b') { if (this.pool.length < 6) this.pool.push(m.buf); if (m.a) this.done(m.a); } else if (m.k === 'pong') this.done(m.a); else if (m.k === 'm') this.dspStats = m.s; }; this.race.port.onmessage = onMsg; this.master.port.onmessage = e => { if (e.data.k === 'm') this.meters = e.data.s; else onMsg(e); };
    this.packer.onSlot = (slot, team, car) => this.race.port.postMessage({ k: 'car', slot, team, car }); this.setEchoes(this.opt.echoes ?? DEFAULT_ECHOES);
    const b = this.buses; this.race.connect(this.impacts.duckWorld, 0); this.impacts.duckWorld.connect(b.world); this.race.connect(this.impacts.duckOnboard, 5); this.impacts.duckOnboard.connect(b.onboard); this.rev = new Reverbs(this.ctx, this.race, b.world); [b.world, b.ambience, b.voices, b.radio, b.onboard].forEach((n, i) => n.connect(this.master, 0, i)); this.master.connect(this.ctx.destination);
    for (let i = 0; i < 4; i++) { const s = this.ambience.sends[i]; s.connect(this.rev.conv[i]); }
    await this.bank.loadManifests(); onProgress?.(0.4); await Promise.all([this.rev.load(p => this.bank.load(p, true)), this.ambience.load(), ...(this.offline ? [...this.bank.lines.values()] : [...this.bank.lines.values()].filter(l => l.tags.includes('preload'))).map(l => this.bank.load(l.file, !this.offline))]); onProgress?.(1); this.pushMaster(0); this.ready = true;
  }
  /** call once per rendered frame with the interpolated simulation state */
  update(st: AudioState, dt: number): void {
    if (!this.ready) return; const now = this.ctx.currentTime; if (!this.offline && this.ctx.state !== 'running') { this.radio.update(now); return; } // nothing is consumed while the browser keeps the context suspended
    const buf = this.pool.pop() ?? new Float32Array(INLEN); this.packer.pack(st, buf); const evs = st.events ?? []; let ev: any[] | undefined; const player = st.cars.find(c => c.isPlayer);
    for (const e of evs) { const ty = DSP_EVENTS[e.type]; if (ty === undefined) continue; (ev ??= []).push({ t: st.time, type: ty, x: vx(e.pos), y: vy(e.pos), z: vz(e.pos), s: e.strength, seed: this.evSeed++, own: player && e.car === player.id ? 1 : 0 }); }
    this.race.port.postMessage({ k: 's', t: st.time, buf, ev }, [buf.buffer]); const e = st.env; this.rev.update([e.street, e.open, e.tunnel, e.interior], dt); this.pushMaster(st.inside);
    const L = this.ctx.listener, f = st.listener.forward, u = st.listener.up, p = st.listener.pos, T = now + Math.max(dt, 0.005); if (L.positionX) { ramp(L.positionX, vx(p), T); ramp(L.positionY, vy(p), T); ramp(L.positionZ, vz(p), T); ramp(L.forwardX, vx(f), T); ramp(L.forwardY, vy(f), T); ramp(L.forwardZ, vz(f), T); ramp(L.upX, vx(u), T); ramp(L.upY, vy(u), T); ramp(L.upZ, vz(u), T); } else { (L as any).setPosition(vx(p), vy(p), vz(p)); (L as any).setOrientation(vx(f), vy(f), vz(f), vx(u), vy(u), vz(u)); }
    this.ambience.update(st, dt, now); this.impacts.update(st, dt, now); this.radio.update(now); const auto = this.opt.autoVoices !== false; this.commentary.tick(st, dt, now, auto); this.announcer.tick(st, dt, now, auto); this.conversations.tick(st, dt, now, auto);
  }
  private pushMaster(inside: number) { const v = [inside, this.muted ? 0 : this.vol, ...this.mix]; const c: [number, number][] = []; for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - this.last[i]) > 1e-4 || Number.isNaN(this.last[i])) { this.last[i] = v[i]; c.push([i, v[i]]); } if (c.length) this.master?.port.postMessage({ k: 'set', v: c }); }
  setMasterVolume(v: number) { this.vol = Math.max(0, v); if (this.ready) this.pushMaster(this.last[0] || 0); }
  setMuted(m: boolean) { this.muted = m; if (this.ready) this.pushMaster(this.last[0] || 0); }
  get isMuted() { return this.muted; }
  /** relative bus gains, 1 = designed mix. adapt: strength of the slow ear adaptation (0 off) */
  setMix(m: { ambience?: number; voices?: number; radio?: number; world?: number; onboard?: number; adapt?: number }) { const k = ['ambience', 'voices', 'radio', 'world', 'onboard', 'adapt']; k.forEach((n, i) => { const v = (m as any)[n]; if (v !== undefined) this.mix[i] = v; }); if (this.ready) this.pushMaster(this.last[0] || 0); }
  /** reflecting surfaces for discrete city echoes: [x, y, z, strength 0..1, low-pass Hz], at most 6 */
  setEchoes(e: [number, number, number, number, number][]) { for (let i = 0; i < 6; i++) { const [x, y, z, g, fc] = e[i] ?? [0, 0, 0, 0, 1000]; this.race?.port.postMessage({ k: 'echo', i, x, y, z, g, fc }); } }
  enableMeters(everyBlocks = 8) { this.master.port.postMessage({ k: 'meter', every: everyBlocks }); this.race.port.postMessage({ k: 'meter', every: everyBlocks }); }
  /** restart: silence speech, forget cooldowns */
  reset() { this.radio.clear(); this.commentary.clear(); this.announcer.clear(); this.conversations.clear(); this.ambience.reset(); this.impacts.reset(); }
  private done(id: number) { this.acks.get(id)?.(); this.acks.delete(id); }
  /** resolves when both worklets have consumed everything posted so far (needed between suspend and resume of an OfflineAudioContext) */
  async flush() { const w = (n: AudioWorkletNode) => new Promise<void>(r => { const id = ++this.ack; this.acks.set(id, r); n.port.postMessage({ k: 'ping', a: id }); }); await Promise.all([w(this.race), w(this.master)]); }
  dispose() { this.race?.disconnect(); this.master?.disconnect(); }
}
export const ramp = (p: AudioParam, v: number, t: number) => { p.linearRampToValueAtTime(v, t); };
function resampleTaps(h: Float32Array, T: number, r: number) { const o = new Float32Array(h.length); for (let b = 0; b < h.length; b += T) for (let i = 0; i < T; i++) { const x = i * r, k = Math.floor(x), f = x - k; o[b + i] = ((h[b + Math.min(k, T - 1)] ?? 0) * (1 - f) + (k + 1 < T ? h[b + k + 1] : 0) * f) * r; } return o; }
export type { AudioState, AudioEvent };
