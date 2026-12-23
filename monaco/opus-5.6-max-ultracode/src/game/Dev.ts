// @ts-nocheck
/** Developer tools. The key left of 1 (or ?dev) opens them, ?scene=<name> starts in a repeatable test scene. Loaded only when asked for. */
import * as THREE from 'three/webgpu';
import { CS, NC } from '../sim/Sim.ts';
const RATES = [.1, .25, .5, 1, 2, 4], RAD = Math.PI / 180;
export class Dev {
  private root = new THREE.Group(); private el: HTMLElement; private line = null; private walls = null; private boxes = null; private back = 'cockpit'; open = false;
  /** every scene starts from the same saved state, so it looks and behaves the same each time */
  scenes: Record<string, () => void> = {
    balcony: () => this.g.begin(true),
    interior: () => { this.g.begin(true); this.g.opening.yaw = 168 * RAD; this.g.opening.pitch = -6 * RAD; },
    passing_cars: () => { this.g.begin(true); this.skip(() => this.S.t >= 12.4); this.g.opening.yaw = -58 * RAD; this.g.opening.pitch = -26 * RAD; },
    transition: () => { this.g.begin(true); this.skip(() => this.S.t >= 16.6); },
    sainte_devote_braking: () => this.place(3190, 66), casino: () => this.place(690, 52), hairpin: () => this.place(1128, 36), tunnel_entry: () => this.place(1396, 30), tunnel_exit: () => this.place(1690, 70),
    wheel_to_wheel: () => { this.place(1540, 63, { n: -2 }); this.car(2, 1542, 63, { n: 2 }); }, overtaking: () => { this.place(1490, 58); this.car(2, 1506, 58); },
    lockup: () => { this.place(3225, 71); this.g.replay.call('sim_assist', [1, 0, 1, 1, 0, .25]); this.g.hud.toast('BRAKE HARD: THE WHEELS WILL LOCK', 3); },
    barrier_hit: () => { this.place(470, 62, { n: this.g.ctx.track.at('bl', 470) - 1.5 }); }, suspension_damage: () => { this.place(560, 50); this.g.replay.call('sim_hit', [this.me, 4, 7]); },
    final_lap: () => this.place(3170, 63, { lap: 76 }), photo_finish: () => { this.place(3110, 64, { lap: 77, n: -2.4 }); this.car(0, 3112, 64, { lap: 77, n: 2.2 }); this.far([0]); },
    podium: () => { this.place(3120, 64, { lap: 77 }); this.far([]); }, replay: () => { this.place(3190, 66); this.S.phase = 'race'; this.g.control = false; this.g.replay.call('sim_control', [0]); this.skip(() => this.S.t > 24 + 14); this.g.replay.open(); }, retry: () => this.g.begin(false),
  };
  constructor(private g) {
    g.ctx.scene.add(this.root); this.root.renderOrder = 50; const el = (this.el = document.createElement('div')); el.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:60;display:none;padding:12px 14px;background:rgba(10,12,16,.82);color:#e8eaee;font:12px/1.65 ui-monospace,Menlo,monospace;border-radius:6px;pointer-events:auto;white-space:pre'; document.body.append(el);
    addEventListener('keydown', (e) => { if (e.code === 'Backquote') return this.toggle(); if (!this.open || (e.target as any)?.tagName === 'SELECT') return; const r = RATES.indexOf(this.S.rate); if (e.code === 'BracketLeft') this.S.rate = RATES[Math.max(0, r - 1)]; else if (e.code === 'BracketRight') this.S.rate = RATES[Math.min(RATES.length - 1, r + 1)]; else if (e.code === 'KeyN') this.frame(); else if (e.code === 'KeyF') this.free(); else if (e.code === 'KeyL') this.showLine(); else if (e.code === 'KeyK') this.showWalls(); else return; this.draw(); });
  }
  get S() { return this.g.ctx.state; } get me() { return this.g.ctx.sim.player; }
  toggle(on = !this.open) { this.open = on; this.el.style.display = on ? 'block' : 'none'; if (on) this.draw(); }
  /** runs ahead without drawing */
  skip(until, max = 3600) { const g = this.g, p = g.post, r = p.render, u = g.sound.update, keep = ['mirrors', 'probe', 'broadcast']; p.render = () => {}; g.sound.update = () => {}; for (const k of keep) g[k] = () => {}; let n = 0; while (!until() && n++ < max) g.tick(1 / 60); p.render = r; g.sound.update = u; for (const k of keep) delete g[k]; g.sound.hasPrev = false; g.post.cut(); g.rig.hardCut(); }
  car(i, s, v, o: any = {}) { const T = this.g.ctx.track; this.g.replay.call('sim_place_n', [i, s, o.n ?? T.at('rn', s), o.lap ?? 76, v]); }
  place(s, v, o: any = {}) { const g = this.g; g.begin(false); this.skip(() => this.S.phase === 'race', 400); this.car(this.me, s, v, o); /* nobody else stands in the way */ const T = g.ctx.track, out = g.ctx.sim.out; for (let i = 0; i < NC; i++) if (i !== this.me && Math.abs(T.delta(out[i * CS + 23], s)) < 60) this.car(i, T.wrap(s - 160 - i * 14), 40); g.post.cut(); g.rig.hardCut(); }
  far(except) { for (let i = 0; i < NC; i++) if (i !== this.me && !except.includes(i)) this.car(i, 2560 - i * 60, 45, { lap: 77 }); }
  frame() { const S = this.S; S.paused = false; const r = S.rate; S.rate = 1; this.g.tick(1 / 60); S.rate = r; S.paused = true; }
  free() { const g = this.g, on = g.rig.mode !== 'free'; if (on) this.back = g.rig.mode; g.rig.set(on ? 'free' : this.back); if (this.S.phase === 'race') { g.control = !on; g.replay.call('sim_control', [on ? 0 : 1]); } }
  private poly(f, color, colors = null) { const T = this.g.ctx.track, P = []; for (let s = 0; s <= T.L; s += 2) { const p = f(T, s % T.L); P.push(p.x, p.y, p.z); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (colors) q.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); const l = new THREE.Line(q, new THREE.LineBasicNodeMaterial({ color, vertexColors: !!colors, depthTest: false, transparent: true, opacity: .95 })); l.frustumCulled = false; l.renderOrder = 50; return l; }
  /** racing line: green full throttle, yellow balance, red braking */
  showLine() { if (this.line) { this.line.visible = !this.line.visible; return; } const T = this.g.ctx.track, n = Math.floor(T.L / 2) + 1, v = new Float32Array(n), c = []; for (let i = 0; i < n; i++) v[i] = Math.min(82, Math.sqrt(16 / Math.max(1e-4, Math.abs(T.at('rk', i * 2)) - .0074))) || 82; for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * 26 * 2)); for (let i = 0; i < n; i++) { const d = v[(i + 1) % n] - v[i]; c.push(...(d < -.12 ? [1, .08, .04] : v[i] > 60 || d > .12 ? [.05, .9, .2] : [1, .75, .05])); } this.line = this.poly((T, s) => T.pos(s, T.at('rn', s), .07, new THREE.Vector3()), 0xffffff, c); this.root.add(this.line); }
  /** what the physics collides with: the two barriers and a box per car */
  showWalls() { if (this.walls) { this.walls.visible = this.boxes.visible = !this.walls.visible; return; } this.walls = new THREE.Group(); for (const [k, q] of [['bl', 1], ['br', -1]] as const) for (const h of [.05, .5, .95]) this.walls.add(this.poly((T, s) => T.pos(s, q * T.at(k, s), h, new THREE.Vector3()), 0x18d8ff)); this.boxes = new THREE.Group(); const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, .95, 5.3)); for (let i = 0; i < NC; i++) { const l = new THREE.LineSegments(e, new THREE.LineBasicNodeMaterial({ color: i === this.me ? 0xffe14a : 0xff5ad0, depthTest: false, transparent: true })); l.matrixAutoUpdate = false; l.frustumCulled = false; l.renderOrder = 51; this.boxes.add(l); } this.root.add(this.walls, this.boxes); }
  update() { if (this.boxes?.visible) for (let i = 0; i < NC; i++) { const u = this.g.cars.units[i]; this.boxes.children[i].matrix.copy(u.root.matrixWorld).multiply(UP); this.boxes.children[i].visible = u.root.visible !== false; this.boxes.children[i].matrixWorldNeedsUpdate = true; } if (this.open && this.g.ctx.frame % 15 === 0) this.stats(); }
  private out: HTMLElement | null = null;
  private stats() { const s = this.g.ctx.sim, c = this.g.ctx.camera.position, me = this.me; if (this.out) this.out.textContent = `s ${s.car(me, 23).toFixed(0)}  n ${s.car(me, 24).toFixed(2)}  ${(s.car(me, 13) * 3.6).toFixed(0)} km/h  P${s.car(me, 27)}\ncamera ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.z.toFixed(1)}\nsim ${s.time.toFixed(2)} s   frame ${(this.g.ctx.dt * 1000).toFixed(1)} ms`; }
  private draw() { const on = (x) => (x ? 'on' : 'off'); this.el.innerHTML = ''; const t = document.createElement('div'); t.textContent = `[ ] speed        ${this.S.rate}x\nP   pause   N   next frame\nF   free camera  ${on(this.g.rig.mode === 'free')}\nL   racing line  ${on(this.line?.visible)}\nK   collision    ${on(this.walls?.visible)}`; const q = document.createElement('select'); q.style.cssText = 'margin:8px 0;font:inherit;background:#1b1f27;color:inherit;border:1px solid #444;border-radius:4px;padding:3px'; q.append(new Option('go to a test scene', '')); for (const k in this.scenes) q.append(new Option(k.replace(/_/g, ' '), k)); q.onchange = () => { const k = q.value; q.blur(); this.run(k); }; this.out = document.createElement('div'); this.el.append(t, q, this.out); this.stats(); }
  run(k: string) { if (!this.scenes[k]) { console.warn('unknown scene ' + k + ': ' + Object.keys(this.scenes).join(', ')); return false; } if (this.g.replay.on) this.g.replay.close(); this.S.rate = 1; this.S.paused = false; this.scenes[k](); if (this.open) this.draw(); return true; }
}
const UP = new THREE.Matrix4().makeTranslation(0, .475, 0);
