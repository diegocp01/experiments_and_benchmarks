// Sample and voice-line library: compressed files are fetched once and decoded on demand (everything up front for offline renders).
import type { LineInfo } from './types.ts';
import { VER } from '../core/version.ts';
export interface SampleInfo { id: string; file: string; duration: number; loop?: [number, number]; gain?: number; tags?: string[] }
export class Bank {
  lines = new Map<string, LineInfo>(); samples = new Map<string, SampleInfo>(); private raw = new Map<string, Promise<ArrayBuffer | null>>(); private buf = new Map<string, AudioBuffer>(); private pending = new Map<string, Promise<AudioBuffer | null>>(); private order: string[] = []; bytes = 0; keepSeconds = 420; private held = 0;
  constructor(private ctx: BaseAudioContext, public base: string) {}
  private fetchRaw(file: string) { let p = this.raw.get(file); if (!p) { p = fetch(this.base + file + VER).then(r => (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html') ? r.arrayBuffer() : null)).then(b => { this.bytes += b?.byteLength ?? 0; return b; }).catch(() => null); this.raw.set(file, p); } return p; }
  /** decoded buffer if it is already in memory */
  get(file: string): AudioBuffer | undefined { return this.buf.get(file); }
  load(file: string, keep = false): Promise<AudioBuffer | null> {
    const b = this.buf.get(file); if (b) return Promise.resolve(b); let p = this.pending.get(file); if (p) return p;
    p = this.fetchRaw(file).then(async a => { if (!a || !a.byteLength) return null; const d = await this.ctx.decodeAudioData(a.slice(0)); this.buf.set(file, d); if (!keep) { this.order.push(file); this.held += d.duration * d.numberOfChannels; while (this.held > this.keepSeconds && this.order.length > 8) { const o = this.order.shift()!; const x = this.buf.get(o); if (x) { this.held -= x.duration * x.numberOfChannels; this.buf.delete(o); } } } return d; }).catch(() => null).finally(() => this.pending.delete(file)); this.pending.set(file, p); return p;
  }
  async loadManifests() { const j = async (f: string) => { const a = await this.fetchRaw(f); return a ? JSON.parse(new TextDecoder().decode(a)) : null; }; const [l, s] = await Promise.all([j('lines.json'), j('ambience.json')]); for (const x of l?.lines ?? l ?? []) this.lines.set(x.id, x); for (const x of s?.samples ?? s ?? []) this.samples.set(x.id, x); }
  byTag(...tags: string[]): LineInfo[] { return [...this.lines.values()].filter(l => tags.every(t => l.tags.includes(t) || l.id === t || l.group === t || l.speaker === t)); }
}
export class Rand { constructor(public s = 12345) {} next() { this.s = Math.imul(this.s ^ (this.s >>> 15), 2246822519) + 1013904223 >>> 0; let x = this.s; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; } range(a: number, b: number) { return a + (b - a) * this.next(); } pick<T>(a: T[]): T { return a[Math.min(a.length - 1, Math.floor(this.next() * a.length))]; } }
