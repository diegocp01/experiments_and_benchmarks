/** Small deterministic random helpers (no Math.random anywhere in this module). */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0; if (this.s === 0) this.s = 0x1234567; for (let i = 0; i < 4; i++) this.next(); }
  next(): number { // mulberry32
    this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(n: number): number { return Math.min(n - 1, Math.floor(this.next() * n)); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let s = 0; for (const [, w] of items) s += w; let r = this.next() * s;
    for (const [v, w] of items) { r -= w; if (r <= 0) return v; } return items[items.length - 1][0];
  }
  gauss(): number { return Math.sqrt(-2 * Math.log(1 - this.next() * 0.999999)) * Math.cos(6.283185307 * this.next()); }
}
export function hash01(n: number): number { let t = Math.imul((n | 0) ^ 0x3c6ef372, 0x9e3779b1); t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); t ^= t >>> 16; return (t >>> 0) / 4294967296; }
/** Smooth 1D value noise in -1..1, C1 continuous. */
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash01(i * 7919 + seed * 104729) * (1 - u) + hash01((i + 1) * 7919 + seed * 104729) * u) * 2 - 1;
}
