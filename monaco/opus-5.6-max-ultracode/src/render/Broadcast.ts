// @ts-nocheck
/** The live world feed of the race: a small render from trackside TV cameras plus graphics. Shown on the televisions of the apartment and on the big screens. */
import * as THREE from 'three/webgpu';
import { helperEyes } from './seen';
import { Fn, texture, uv, vec3, vec4, mix, max, float, uniform, dot, smoothstep } from 'three/tsl';
import { CS, F } from '../sim/Sim';
import grid from '../data/grid.json';
/** the remote cameras stand where tools/stations.mjs found a clear view: [s, side (+ = left of the road), height, distance behind the barrier, seen from, seen to] */
import POSTS from '../data/stations.json';
export class Broadcast {
  feed: THREE.RenderTarget; out: THREE.RenderTarget; cam = new THREE.PerspectiveCamera(20, 16 / 9, .3, 1500); quad: THREE.QuadMesh; canvas = document.createElement('canvas'); over: THREE.CanvasTexture; private g; exposure = uniform(.34); private post = -1; private car = -1; private shot = -1; private look = new THREE.Vector3(); private n = 0; private drawn = -9; names: string[] = [];
  constructor(w = 640, h = 360) {
    this.feed = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 }); this.out = new THREE.RenderTarget(1024, 576, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.out.texture.anisotropy = 8; this.out.texture.name = 'world feed';
    this.canvas.width = 1024; this.canvas.height = 576; this.g = this.canvas.getContext('2d'); this.over = new THREE.CanvasTexture(this.canvas); this.over.colorSpace = THREE.SRGBColorSpace; this.over.generateMipmaps = false; this.over.flipY = false; helperEyes(this.cam);
    const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; const f = texture(this.feed.texture, uv()), o = texture(this.over, uv());
    m.fragmentNode = Fn(() => { const c = f.rgb.mul(this.exposure).max(0).toVar(); c.assign(c.mul(c.mul(2.51).add(.03)).div(c.mul(c.mul(2.43).add(.59)).add(.14)).clamp(0, 1)); const l = dot(c, vec3(.3, .59, .11)); c.assign(mix(vec3(l), c, 1.18).max(0)); return vec4(mix(c, o.rgb, o.a), 1); })();
    this.quad = new THREE.QuadMesh(m); this.names = grid.cars.map((d) => d.code);
  }
  get texture() { return this.out.texture; }
  private graphics(ctx) {
    const g = this.g, s = ctx.sim, o = s.out, W = 1024, order = []; for (let i = 0; i < 20; i++) if (o[i * CS + F.gone] < .5) order.push(i); order.sort((a, b) => o[a * CS + F.pos] - o[b * CS + F.pos]); g.clearRect(0, 0, W, 576);
    g.fillStyle = 'rgba(9,10,16,.82)'; g.fillRect(34, 40, 172, 52 + 10 * 32); g.fillStyle = '#e2352b'; g.fillRect(34, 40, 172, 4); g.fillStyle = '#fff'; g.font = '700 21px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.textBaseline = 'middle'; g.fillText('LAP ' + Math.min(o[order[0] * CS + F.laps] + 1, s.global(2)) + ' / ' + s.global(2), 48, 68);
    order.slice(0, 10).forEach((id, k) => { const y = 108 + k * 32, d = grid.cars[id], team = grid.teams?.[d?.team]; g.fillStyle = team?.primary ?? '#888'; g.fillRect(74, y - 10, 5, 20); g.fillStyle = id === this.car ? '#ffd84a' : '#fff'; g.font = '700 20px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'right'; g.fillText(String(k + 1), 64, y); g.textAlign = 'left'; g.fillText(d?.code ?? '---', 88, y); const gap = s.global(64 + id); g.font = '500 17px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.fillStyle = '#c9ccd6'; g.textAlign = 'right'; g.fillText(k ? '+' + (gap > 0 && gap < 99 ? gap.toFixed(1) : k + ' L') : 'Leader', 196, y); g.textAlign = 'left'; });
    g.fillStyle = '#e2352b'; g.fillRect(W - 98, 40, 62, 26); g.fillStyle = '#fff'; g.font = '800 17px "Avenir Next", Arial, sans-serif'; g.fillText('LIVE', W - 86, 54); const d = grid.cars[this.car]; if (d) { g.fillStyle = 'rgba(9,10,16,.82)'; g.fillRect(34, 484, 330, 52); g.fillStyle = grid.teams?.[d.team]?.primary ?? '#fff'; g.fillRect(34, 484, 7, 52); g.fillStyle = '#fff'; g.font = '700 24px "Avenir Next", Arial, sans-serif'; g.fillText((d.driver === 'Player' ? 'Car ' + d.no : d.driver).toUpperCase(), 54, 503); g.fillStyle = '#c9ccd6'; g.font = '500 16px "Avenir Next", Arial, sans-serif'; g.fillText(grid.teams?.[d.team]?.name ?? '', 54, 525); }
    this.over.needsUpdate = true;
  }
  /** draw one new picture of the feed. Call it after the main render, at a lower rate than the screen */
  render(ctx, dt) {
    const s = ctx.sim, o = s.out, T = ctx.track, t = ctx.state.simTime || ctx.time, k = Math.floor(t / 7); this.n++;
    if (k !== this.shot) { this.shot = k; const want = [0, 3, 1, 9, 0, 2, 5][k % 7]; let best = -1; for (let i = 0; i < 20; i++) if (Math.round(o[i * CS + F.pos]) === want + 1 && o[i * CS + F.gone] < .5) best = i; this.car = best < 0 ? s.player : best; this.post = -1; }
    const b = this.car * CS, cs = o[b + F.s], L = T.length ?? 3287.7, at = new THREE.Vector3(o[b], o[b + 1] + .45, o[b + 2]); let p = 0, bd = 1e9; POSTS.forEach((q, i) => { let d = q[0] - cs; d = ((d + L / 2) % L + L) % L - L / 2; const out = Math.max(0, q[4] + d, -d - q[5]), w = Math.abs(d - 45) * (i === this.post ? .7 : 1) + out * 8; if (w < bd) { bd = w; p = i; } }); const cut = p !== this.post; this.post = p; const q = POSTS[p], tun = T.inTunnel(q[0]), n = (q[1] > 0 ? T.at('bl', q[0]) + q[3] : -T.at('br', q[0]) - q[3]) * (tun ? .9 : 1), c = this.cam; T.pos(q[0], n, tun ? 1.9 : q[2], c.position);
    if (cut) this.look.copy(at); else this.look.lerp(at, Math.min(1, dt * 14)); const d = c.position.distanceTo(at); c.fov = Math.max(9, Math.min(46, 2 * Math.atan(4.4 / d) * 57.3)); c.up.set(0, 1, 0); c.lookAt(this.look); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    if (this.n - this.drawn > 14) { this.drawn = this.n; this.graphics(ctx); } const r = ctx.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.feed); r.render(ctx.scene, c); r.setRenderTarget(this.out); this.quad.render(r); r.setRenderTarget(old);
  }
}
