// Convolution reverbs for the four acoustic surroundings. Impulse responses come from the offline acoustic tracer (public/assets/audio/ir/*.wav, see
// assets-src/audio/ir); if one is missing a statistical stand-in with the same decay times is synthesised so the engine never depends on a download.
export type EnvName = 'street' | 'open' | 'tunnel' | 'interior';
export const ENVS: EnvName[] = ['street', 'open', 'tunnel', 'interior'];
const SPEC: Record<EnvName, { t60: [number, number, number]; len: number; pre: number }> = { street: { t60: [1.7, 1.5, 0.7], len: 2.6, pre: 0.012 }, open: { t60: [2.6, 2.0, 0.6], len: 3.0, pre: 0.05 }, tunnel: { t60: [3.6, 2.9, 1.3], len: 4.0, pre: 0.006 }, interior: { t60: [0.7, 0.5, 0.35], len: 0.9, pre: 0.004 } };

export function synthIR(ctx: BaseAudioContext, name: EnvName): AudioBuffer {
  const s = SPEC[name], fs = ctx.sampleRate, n = Math.floor(s.len * fs), b = ctx.createBuffer(2, n, fs);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let r = 1234567 + c * 777 + name.length * 91, lo = 0, mid = 0; const rnd = () => ((r = Math.imul(r, 48271) >>> 0 & 0x7fffffff), r / 0x3fffffff - 1); let e = 0;
    for (let i = 0; i < n; i++) { const t = i / fs - s.pre; if (t < 0) continue; const w = rnd(); lo += 0.05 * (w - lo); mid += 0.35 * (w - lo - mid); const hi = w - lo - mid; const v = lo * 2.2 * 10 ** (-3 * t / s.t60[0]) + mid * 10 ** (-3 * t / s.t60[1]) + hi * 0.7 * 10 ** (-3 * t / s.t60[2]); d[i] = v * Math.min(1, t / 0.004); e += d[i] * d[i]; }
    const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g;
  }
  return b;
}
export class Reverbs {
  gates: GainNode[] = []; conv: ConvolverNode[] = []; quiet = [9, 9, 9, 9];
  constructor(private ctx: BaseAudioContext, race: AudioNode, out: AudioNode) {
    ENVS.forEach((_, i) => { const g = ctx.createGain(); g.gain.value = 0; const c = ctx.createConvolver(); c.normalize = false; race.connect(g, 1 + i); g.connect(c); c.connect(out); this.gates.push(g); this.conv.push(c); });
  }
  async load(fetchBuf: (p: string) => Promise<AudioBuffer | null>) { await Promise.all(ENVS.map(async (n, i) => { this.conv[i].buffer = (await fetchBuf(`ir/${n}.wav`)) ?? synthIR(this.ctx, n); })); }
  /** a gate at exactly zero lets Chrome skip the convolution once its tail has rung out */
  update(w: number[], dt: number) { for (let i = 0; i < 4; i++) { if (w[i] > 0.0005) this.quiet[i] = 0; else this.quiet[i] += dt; const v = this.quiet[i] < 0.5 ? 1 : 0; if (this.gates[i].gain.value !== v) this.gates[i].gain.value = v; } }
}
