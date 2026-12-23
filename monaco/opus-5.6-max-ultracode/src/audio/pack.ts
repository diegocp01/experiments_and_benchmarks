// Packs an AudioState into the flat float layout read by dsp/race_dsp.cpp (keep both in step).
import type { AudioState, CarAudio } from './types.ts';
import { vx, vy, vz } from './types.ts';
export const HDR = 64, MAXC = 24, CS = 40, MAXH = 4, HS = 8, INLEN = HDR + MAXC * CS + MAXH * HS;

export class StatePacker {
  slots = new Map<number, number>(); free: number[] = Array.from({ length: MAXC }, (_, i) => i); onSlot?: (slot: number, team: number, car: number) => void;
  slotOf(c: CarAudio): number {
    let s = this.slots.get(c.id); if (s !== undefined) return s;
    s = c.id >= 0 && c.id < MAXC && this.free.includes(c.id) ? c.id : this.free[0]; if (s === undefined) return -1;
    this.free.splice(this.free.indexOf(s), 1); this.slots.set(c.id, s); this.onSlot?.(s, c.team ?? (c.id * 7 + 3) % 5, c.id); return s;
  }
  pack(st: AudioState, o: Float32Array): void {
    o.fill(0); const L = st.listener, e = st.env, p = st.player; o[0] = st.cars.length; o[3] = st.timeScale ?? 1;
    o[4] = vx(L.pos); o[5] = vy(L.pos); o[6] = vz(L.pos); o[7] = vx(L.vel); o[8] = vy(L.vel); o[9] = vz(L.vel); o[10] = vx(L.forward); o[11] = vy(L.forward); o[12] = vz(L.forward); o[13] = vx(L.up); o[14] = vy(L.up); o[15] = vz(L.up); o[16] = st.inside;
    o[17] = e.street; o[18] = e.open; o[19] = e.tunnel; o[20] = e.interior; o[21] = e.wallL ?? 0; o[22] = e.wallR ?? 0;
    if (p) { o[24] = vx(p.accel); o[25] = vy(p.accel); o[26] = vz(p.accel); o[27] = p.brake; o[28] = p.damage; o[29] = p.exertion ?? 0.5; o[30] = p.dirtyAir ?? 0; o[31] = p.flatSpot ?? 0; }
    for (const c of st.cars) {
      const s = this.slotOf(c); if (s < 0) continue; const b = HDR + s * CS; o[b] = c.id; o[b + 1] = 4 | (c.isPlayer ? 1 : 0);
      o[b + 2] = vx(c.pos); o[b + 3] = vy(c.pos); o[b + 4] = vz(c.pos); const ux = vx(c.vel), uy = vy(c.vel), uz = vz(c.vel); o[b + 5] = ux; o[b + 6] = uy; o[b + 7] = uz;
      o[b + 8] = c.rpm; o[b + 9] = c.throttle; o[b + 10] = c.gear; o[b + 11] = c.load; o[b + 12] = Math.abs(c.speed); o[b + 13] = c.deploy;
      for (let i = 0; i < 4; i++) { o[b + 14 + i] = Math.abs(c.slip?.[i] ?? 0); o[b + 18 + i] = +(c.locked?.[i] ?? 0); }
      o[b + 22] = c.scrape; o[b + 23] = c.occlusion ?? 0; let fx = 0, fy = 0, fz = 1; if (c.forward) { fx = vx(c.forward); fy = vy(c.forward); fz = vz(c.forward); } else { const l = Math.hypot(ux, uy, uz); if (l > 0.5) { fx = ux / l; fy = uy / l; fz = uz / l; } }
      o[b + 24] = fx; o[b + 25] = fy; o[b + 26] = fz; o[b + 27] = c.brake ?? 0; o[b + 28] = +c.onKerb; o[b + 29] = c.puncture ?? 0; o[b + 30] = c.damage ?? 0;
    }
    const hs = st.helicopters ?? []; for (let i = 0; i < Math.min(MAXH, hs.length); i++) { const b = HDR + MAXC * CS + i * HS, h = hs[i]; o[b] = vx(h.pos); o[b + 1] = vy(h.pos); o[b + 2] = vz(h.pos); o[b + 3] = vx(h.vel); o[b + 4] = vy(h.vel); o[b + 5] = vz(h.vel); o[b + 6] = 1; }
  }
}
