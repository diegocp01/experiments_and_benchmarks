// Speech channels: a priority queue with expiry, least-recently-used variant choice and clean interruption. Used for the race engineer (radio),
// the television commentary and the trackside announcer. Time base is AudioContext time only.
import type { LineInfo } from './types.ts';
import { Bank, Rand } from './bank.ts';

export interface SayOptions { /** overrides the priority stored with the line (0 filler .. 10 critical) */ priority?: number; /** cut whatever is being said */ interrupt?: boolean; /** seconds from now */ delay?: number; /** drop the line if it could not start within this many seconds */ maxAge?: number; /** ignore the per-group repeat protection */ force?: boolean; tags?: string[] }
export interface Speaking { line: LineInfo; start: number; end: number }
interface Item { line: LineInfo; pr: number; at: number; until: number; seq: number }

export class RadioChannel {
  /** fired when a line really starts (context time); use it for subtitles and lip sync */ onLine: ((s: Speaking) => void) | null = null;
  onEnd: ((s: Speaking) => void) | null = null;
  current: Speaking | null = null; gap = 0.35; /** seconds before the same group may be used again */ groupCooldown = 9; gain = 1;
  protected q: Item[] = []; protected src: AudioBufferSourceNode | null = null; protected g: GainNode | null = null; protected lastEnd = -9; protected used = new Map<string, number>(); protected groupUsed = new Map<string, number>(); protected seq = 0; protected loading: Item | null = null; protected now = 0; history: string[] = [];
  constructor(protected ctx: BaseAudioContext, protected bank: Bank, protected out: AudioNode, protected rng: Rand, protected name = 'engineer') {}

  /** ref: line id, group name or tag. Returns the chosen line, or null when nothing suitable exists or the group is cooling down. */
  say(ref: string | string[], o: SayOptions = {}): LineInfo | null {
    const refs = Array.isArray(ref) ? ref : [ref]; let c = refs.length === 1 && this.bank.lines.has(refs[0]) ? [this.bank.lines.get(refs[0])!] : this.bank.byTag(...refs, ...(o.tags ?? [])).filter(l => this.speaks(l)); if (!c.length) return null;
    const grp = c[0].group ?? c[0].id; const lg = this.groupUsed.get(grp) ?? -999; if (!o.force && !o.interrupt && this.now - lg < this.groupCooldown && (o.priority ?? c[0].priority) < 7) return null;
    let best = c[0], bs = Infinity; for (const l of c) { const s = (this.used.get(l.id) ?? -1e4) + this.rng.next() * 0.5; if (s < bs) { bs = s; best = l; } }
    const pr = o.priority ?? best.priority, at = this.now + (o.delay ?? 0); this.used.set(best.id, this.now); this.groupUsed.set(grp, this.now); void this.bank.load(best.file);
    if (o.interrupt || (this.current && pr >= 8 && this.current.line.priority <= pr - 3)) { this.q = this.q.filter(i => i.pr > pr); this.cut(); }
    this.q.push({ line: best, pr, at, until: at + (o.maxAge ?? (pr >= 7 ? 8 : pr >= 4 ? 4 : 2.2)), seq: this.seq++ }); this.q.sort((a, b) => b.pr - a.pr || a.seq - b.seq); return best;
  }
  protected speaks(l: LineInfo) { return l.speaker === this.name; }
  get speaking() { return !!this.current; }
  get queued() { return this.q.length; }
  /** stop the current line with a short fade (radio squelch) */
  cut() { if (this.src && this.g) { const t = this.ctx.currentTime; this.g.gain.cancelScheduledValues(t); this.g.gain.setValueAtTime(this.g.gain.value, t); this.g.gain.linearRampToValueAtTime(0, t + 0.04); try { this.src.stop(t + 0.05); } catch { /* not started */ } } if (this.current) this.finish(this.ctx.currentTime); }
  clear() { this.q.length = 0; this.cut(); this.groupUsed.clear(); }
  protected finish(t: number) { const c = this.current; this.current = null; this.src = null; this.g = null; this.lastEnd = t; if (c) this.onEnd?.(c); }
  /** builds the signal path for one line; overridden for positional channels */
  protected route(src: AudioBufferSourceNode, _line: LineInfo): GainNode { const g = this.ctx.createGain(); g.gain.value = this.gain; src.connect(g).connect(this.out); return g; }
  update(now: number) {
    this.now = now; if (this.current && now >= this.current.end) this.finish(this.current.end); if (this.current) return; this.q = this.q.filter(i => i.until >= now); if (now - this.lastEnd < this.gap) return;
    const i = this.q.findIndex(x => x.at <= now + 1e-3 && this.bank.get(x.line.file)); if (i < 0) return; const it = this.q.splice(i, 1)[0], b = this.bank.get(it.line.file)!;
    const s = this.ctx.createBufferSource(); s.buffer = b; const g = this.route(s, it.line); const t = Math.max(now, it.at); s.start(t); this.src = s; this.g = g; this.current = { line: { ...it.line, priority: it.pr }, start: t, end: t + b.duration }; this.history.push(it.line.id); this.onLine?.(this.current);
  }
}
