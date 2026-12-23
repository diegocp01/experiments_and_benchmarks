import * as THREE from 'three/webgpu';
import type { CockpitState } from './types';
/** The 4.3 inch steering wheel display, drawn with Canvas2D at about 30 Hz. 95.0 x 53.9 mm active area. */
const W = 1024, H = 580, F = "'CockpitInter','Inter',system-ui,sans-serif";
const C = { bg: '#030305', fg: '#f6f4ee', dim: '#8d919c', line: '#2b2d36', green: '#35c878', red: '#f0383c', yellow: '#f2c93c', blue: '#4a86ee', purple: '#b571ee', cyan: '#5fc3d2', coral: '#f0705c', amber: '#f09c34' };
const num = (x: any, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d);
const FLAGS: Record<string, { bg: string; fg: string; t: string; blink?: number }> = {
  red: { bg: '#ff1c24', fg: '#fff', t: 'RED FLAG', blink: 3 }, doubleYellow: { bg: '#ffd600', fg: '#000', t: 'DOUBLE YELLOW', blink: 4 }, yellow: { bg: '#ffd600', fg: '#000', t: 'YELLOW', blink: 2.5 }, sc: { bg: '#ffb000', fg: '#000', t: 'SAFETY CAR', blink: 1.5 }, vsc: { bg: '#ffb000', fg: '#000', t: 'VSC' },
  blue: { bg: '#1454ff', fg: '#fff', t: 'BLUE FLAG', blink: 3 }, white: { bg: '#f4f4f4', fg: '#000', t: 'SLOW CAR' }, green: { bg: '#00c853', fg: '#001a08', t: 'GREEN' }, chequered: { bg: '#f4f4f4', fg: '#000', t: 'FINISH' },
};
export function activeFlag(f: any): string | null { const l = Array.isArray(f) ? f : [f]; for (const k of ['red', 'chequered', 'sc', 'vsc', 'doubleYellow', 'yellow', 'blue', 'white', 'green']) if (l.includes(k)) return k; return null; }
/** temperature to colour: cold blue, working range green, hot amber then red */
const tempCol = (t: number) => t < 70 ? '#4a86ee' : t < 84 ? '#4db4d6' : t < 106 ? '#35c878' : t < 116 ? '#e0b42c' : t < 126 ? '#f07c2a' : '#f0383c';
export class DashDisplay {
  canvas: any; texture: THREE.CanvasTexture; private g: CanvasRenderingContext2D; private acc = 1; rate = 30; private msg: { t: string; c: string; until: number } | null = null; private lastGear = 0; private gearFlash = 0; private pos = 0; private posFlash = 0; private last: any = {}; page = 0; private n = 0;
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d', { alpha: false }); const t = this.texture = new THREE.CanvasTexture(this.canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; this.draw({ rpm: 0, gear: 0, speed: 0 } as any);
  }
  static async loadFont(base: string) { if (typeof FontFace === 'undefined') return; try { const f = new FontFace('CockpitInter', `url(${base}fonts/Inter.woff2)`, { weight: '100 900' }); (document as any).fonts.add(await f.load()); } catch { /* system font fallback */ } }
  /** short message across the lower part, e.g. message('BOX THIS LAP', 3) */
  message(t: string, seconds = 3, colour = C.cyan) { this.msg = { t, c: colour, until: num(this.last.time) + seconds }; }
  update(s: CockpitState, dt: number) {
    if (num(s.gear) !== this.lastGear) { this.lastGear = num(s.gear); this.gearFlash = .12; } if (num(s.position) !== this.pos) { if (this.pos) this.posFlash = 2.2; this.pos = num(s.position); } this.gearFlash -= dt; this.posFlash -= dt;
    this.acc += dt; if (this.acc < 1 / this.rate) return false; this.acc = Math.min(this.acc - 1 / this.rate, 1 / this.rate); this.draw(s); this.texture.needsUpdate = true; return true;
  }
  private txt(t: string, x: number, y: number, px: number, col: string, al: CanvasTextAlign = 'left', wt = 800, sx = .9) { const g = this.g; g.save(); g.translate(x, y); g.scale(sx, 1); g.font = `${wt} ${px}px ${F}`; (g as any).fontVariantNumeric = 'tabular-nums'; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); }
  private box(x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 3) { const g = this.g; g.beginPath(); (g as any).roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
  private draw(s: CockpitState) {
    const g = this.g, t = num(s.time), rl = num(s.redline, 12600), rpm = num(s.rpm), rf = Math.max(0, Math.min(1, (rpm - rl * .55) / (rl * .45))), lim = rpm > rl * .985, bl = (hz: number) => Math.floor(t * hz * 2) % 2 === 0; this.last = s; this.n++;
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    // rpm bar
    const n = 40, bw = (W - 24) / n; for (let i = 0; i < n; i++) { const on = i / n < rf, c = i < 20 ? C.green : i < 31 ? C.red : C.blue; g.fillStyle = on ? (lim ? C.purple : c) : '#17181e'; g.fillRect(12 + i * bw, 10, bw - 4, 30); }
    // gear
    const gx = 392, gy = 54, gw = 240, gh = 268, gr = num(s.gear), hot = rf > .93; this.box(gx, gy, gw, gh, 18, lim && bl(9) ? '#2747ff' : hot ? '#8c0d14' : this.gearFlash > 0 ? '#1d2230' : '#0b0c11', hot ? '#ff5a5e' : '#343743', 4); this.txt(gr > 0 ? String(gr) : gr === 0 ? 'N' : 'R', gx + gw / 2, gy + gh - 34, 278, gr === 0 ? C.green : C.fg, 'center', 800, .92);
    // left: speed, lap, position
    this.txt(String(Math.round(num(s.speed) * 3.6)), 372, 160, 132, C.fg, 'right', 800, .88); this.txt('KM/H', 372, 196, 28, C.dim, 'right', 700);
    const pf = this.posFlash > 0 && bl(4); this.box(14, 216, 146, 106, 14, pf ? C.green : '#101116', '#343743'); this.txt('P' + num(s.position), 87, 298, 84, pf ? '#02120a' : C.fg, 'center', 800, .88);
    this.txt('LAP', 180, 246, 28, C.dim, 'left', 700); this.txt(num(s.lap) + '', 180, 312, 66, num(s.lap) >= num(s.totalLaps, 1e9) ? C.yellow : C.fg, 'left', 800, .88); const lw = (g.font = `800 66px ${F}`, g.measureText(num(s.lap) + '').width * .88); this.txt('/' + num(s.totalLaps), 186 + lw, 312, 40, C.dim, 'left', 700, .88);
    // right: delta and gaps
    const d = num(s.lapDelta), dc = d < -.0005 ? (d < -.25 ? C.purple : C.green) : d > .0005 ? C.yellow : C.fg; this.box(652, 54, 358, 104, 14, '#0b0c11', dc, 5); this.txt((d < 0 ? '\u2212' : '+') + Math.abs(Math.max(-99, Math.min(99, d))).toFixed(3), 831, 140, 92, dc, 'center', 800, .86);
    const gap = (v: any, y: number, up: boolean) => { const ok = typeof v === 'number' && isFinite(v) && v < 99, close = ok && v < 1; this.box(652, y, 358, 74, 12, '#101116', close ? (up ? C.green : C.amber) : '#343743'); g.fillStyle = close ? (up ? C.green : C.amber) : C.dim; g.beginPath(); const cx = 684, cy = y + 37; if (up) { g.moveTo(cx - 15, cy + 12); g.lineTo(cx + 15, cy + 12); g.lineTo(cx, cy - 15); } else { g.moveTo(cx - 15, cy - 12); g.lineTo(cx + 15, cy - 12); g.lineTo(cx, cy + 15); } g.fill(); this.txt(ok ? v.toFixed(v < 9.95 ? 3 : 1) : '--.-', 994, y + 59, 62, close ? (up ? C.green : C.amber) : C.fg, 'right', 800, .88); };
    gap(s.gapAhead, 168, true); gap(s.gapBehind, 250, false);
    // tyres: 2 x 2 tiles in car layout, temperature and remaining life
    const T = s.tyreTemps || [], Wr = s.tyreWear || []; for (let i = 0; i < 4; i++) { const x = 14 + (i % 2) * 142, y = 338 + (i >> 1) * 116, tt = num(T[i]), w = Math.max(0, Math.min(1, num(Wr[i], 1))); const tc = tempCol(tt); this.box(x, y, 134, 108, 12, '#0b0c11', tc, 5); this.txt(String(Math.round(tt)), x + 67, y + 66, 64, tc, 'center', 800, .88); g.fillStyle = '#23252e'; g.fillRect(x + 12, y + 80, 110, 15); g.fillStyle = w < .3 ? '#ff1c24' : '#fff'; g.fillRect(x + 12, y + 80, 110 * w, 15); }
    // energy: state of charge and flow
    const soc = Math.max(0, Math.min(1, num(s.battery))), dp = Math.max(-1, Math.min(1, num(s.deploy))), ex = 312, ew = 400; this.txt('ERS', ex, 370, 30, C.dim, 'left', 700); this.txt(Math.round(soc * 100) + '%', ex + ew, 372, 44, soc < .15 ? C.red : C.fg, 'right', 800, .88); this.box(ex, 384, ew, 44, 8, '#15161c', '#3a3d49'); g.fillStyle = soc < .15 ? C.red : soc < .35 ? C.amber : C.green; g.fillRect(ex + 5, 389, (ew - 10) * soc, 34);
    this.box(ex, 438, ew, 28, 6, '#15161c', '#3a3d49'); g.fillStyle = dp > 0 ? C.coral : C.cyan; const hw = (ew - 10) / 2; if (dp > 0) g.fillRect(ex + 5 + hw, 442, hw * dp, 20); else g.fillRect(ex + 5 + hw * (1 + dp), 442, -hw * dp, 20); g.fillStyle = '#c9ccd4'; g.fillRect(ex + 3 + hw, 436, 4, 32);
    const bb = num(s.brakeBias) > 1.5 ? num(s.brakeBias) : num(s.brakeBias) * 100; this.box(ex, 478, 194, 84, 12, '#101116', '#343743'); this.txt('BB', ex + 14, 534, 34, C.dim, 'left', 700); this.txt(bb.toFixed(1), ex + 182, 541, 58, C.fg, 'right', 800, .86);
    const am = String(s.aeroMode === true ? 'X' : s.aeroMode === false ? 'Z' : s.aeroMode ?? 'Z').toUpperCase(), low = am === 'X' || am === '1' || am === 'STRAIGHT' || am === 'LOW'; this.box(ex + 206, 478, 194, 84, 12, '#101116', low ? C.cyan : '#343743', low ? 5 : 3); this.txt(low ? 'AERO X' : 'AERO Z', ex + 303, 535, 42, low ? C.cyan : C.fg, 'center', 800, .88);
    // right column: overtake, brake temperatures
    const ov = !!s.overtakeAvailable; this.box(730, 338, 280, 108, 14, ov && bl(2.5) ? '#10502f' : '#101116', ov ? C.green : '#343743', ov ? 5 : 3); this.txt('OVERTAKE', 870, 409, 48, ov ? C.green : '#555964', 'center', 800, .9);
    const Bt = s.brakeTemps || []; this.txt('BRK', 732, 482, 26, C.dim, 'left', 700); for (let i = 0; i < 4; i++) { const v = num(Bt[i]), k = Math.min(1, v / 1100), x = 732 + i * 70; this.box(x, 492, 62, 70, 8, '#15161c'); g.fillStyle = v > 950 ? C.red : v > 780 ? C.amber : v < 250 ? C.blue : C.green; g.fillRect(x + 5, 557 - 60 * k, 52, 60 * k); }
    // warnings, messages, flags
    const w = this.warning(s); const m = this.msg && t < this.msg.until ? this.msg : null; if (w || m) { const c = w ? w.c : m!.c, on = !w || bl(2); this.box(300, 336, 424, 232, 16, on ? c : '#0b0c11', c, 6); this.txt(w ? 'WARNING' : 'MESSAGE', 512, 402, 40, on ? '#07080c' : c, 'center', 800); const q = (w ? w.t : m!.t).split('|'); q.forEach((l, i) => this.txt(l, 512, 482 + (i - (q.length - 1) / 2) * 62 + 14, Math.min(66, 760 / Math.max(6, l.length) * 1.25), on ? '#07080c' : C.fg, 'center', 800, .9)); }
    const fk = activeFlag(s.flags); if (fk) { const f = FLAGS[fk], on = !f.blink || bl(f.blink); if (fk === 'chequered') { const q = 58; for (let i = 0; i * q < W; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#000'; g.fillRect(i * q, j * q, q, q); } } else if (fk !== 'green' || on) { this.box(0, 0, W, 116, 0, on ? f.bg : '#0a0a0c'); this.txt(f.t, W / 2, 90, 88, on ? f.fg : f.bg, 'center', 900, 1); if (on && fk !== 'green') { g.strokeStyle = f.bg; g.lineWidth = 20; g.strokeRect(10, 10, W - 20, H - 20); } } }
  }
  private warning(s: CockpitState): { t: string; c: string } | null {
    const d: any = s.damage || {}; if (typeof d.puncture === 'number' && d.puncture >= 0 && d.puncture < 4 && d.puncture !== false) return { t: 'PUNCTURE|' + ['FRONT LEFT', 'FRONT RIGHT', 'REAR LEFT', 'REAR RIGHT'][d.puncture | 0], c: C.red };
    if (num(d.suspension) > .35) return { t: 'SUSPENSION', c: C.red }; if (num(d.frontWing) > .3) return { t: 'FRONT WING|DAMAGE', c: C.amber }; if (num(d.rearWing) > .3) return { t: 'REAR WING|DAMAGE', c: C.red }; if (num(d.floor) > .5) return { t: 'FLOOR|DAMAGE', c: C.amber }; return null;
  }
  dispose() { this.texture.dispose(); }
}
/** 15 shift lights: 5 green, 5 red, 5 blue, all flashing at the limiter. Writes linear rgb into out[i*3]. */
export function shiftLights(rpm: number, redline: number, time: number, out: Float32Array, pit = false) {
  const f = (rpm / redline - .80) / .175, lit = Math.floor(f * 15 + .001), lim = rpm > redline * .985, bl = Math.floor(time * 22) % 2 === 0; for (let i = 0; i < 15; i++) { const on = pit ? (i % 2 === Math.floor(time * 5) % 2) : lim ? bl : i < lit, c = lim ? 2 : i < 5 ? 0 : i < 10 ? 1 : 2; out[i * 3] = on ? (c === 1 ? 1 : c === 2 ? .10 : .02) : 0; out[i * 3 + 1] = on ? (c === 0 ? 1 : c === 2 ? .12 : .012) : 0; out[i * 3 + 2] = on ? (c === 2 ? 1 : c === 0 ? .10 : .01) : 0; }
}
