// @ts-nocheck
/** People in the world: guests on the balcony (skinned heroes) and everybody else along the circuit (GPU crowd). */
import * as THREE from 'three/webgpu';
import grid from '../data/grid.json';
import { PeopleLibrary } from './library';
import { BalconyPeople } from './balcony';
import { Crowd } from './crowd';
import { Rng } from './rng';
import { SL } from '../render/SunShadow'; import { SEE, see } from '../render/seen';
import { CS, F, NC } from '../sim/Sim';
const Q = new URLSearchParams(location.search);
/** nobody appears twice: every guest gets a face of the hero cast, by role and seed */
const WOMEN = ['ines', 'naomi', 'chiara', 'elise', 'clara', 'sofia', 'margaux'], MEN = ['adrien', 'laurent', 'karim', 'jonas', 'george', 'stefan', 'tomas', 'malik', 'oliver'], ALL = [...WOMEN, ...MEN, 'waiter'];
function cast(slots) { const w = [...WOMEN], m = [...MEN]; const used = new Set(slots.map((s) => s.avatar).filter((a) => ALL.includes(a))); let k = 0; for (const s of slots) { if (s.role === 'waiter') { s.avatar = 'waiter'; continue; } if (ALL.includes(s.avatar)) continue; const want = s.avatar ? /^Female|_Female/.test(s.avatar) : k++ % 2 === 0; const l = (want ? w : m).filter((a) => !used.has(a)), o = (want ? m : w).filter((a) => !used.has(a)); s.avatar = l[0] ?? o[0] ?? ALL[(s.seed * 7) % 16]; used.add(s.avatar); } }
export default class People {
  name = 'people'; root = new THREE.Group(); lib!: PeopleLibrary; guests!: BalconyPeople; crowd!: Crowd; private inv = new THREE.Matrix4(); private cars: any[] = []; private wcars: any[] = []; near = true; hot: any[] = []; private casters: any[] = []; private small: any[] = []; private clear: any[] = []; private at = new THREE.Vector3(); private up = true; private balconyPos = new THREE.Vector3();
  async init(ctx) {
    const A = ctx.assets; this.root.name = 'people'; this.lib = new PeopleLibrary({ renderer: ctx.renderer, ktx2: A.ktx2, baseUrl: A.url('assets/people/'), hair: 'hash' }); await this.lib.loadRig();
    for (let i = 0; i < NC; i++) { this.cars.push({ pos: new THREE.Vector3(), speed: 0, loudness: 1 }); this.wcars.push({ pos: new THREE.Vector3(), speed: 0 }); }
    const jobs = [this.balcony(ctx)]; if (!Q.has('nocrowd')) jobs.push(this.stands(ctx)); await Promise.all(jobs); ctx.scene.add(this.root);
  }
  private async balcony(ctx) {
    const b = ctx.modules.balcony ?? null; const scene0 = (await import('../data/scene.json')).default; const g = (this.guests = new BalconyPeople(this.lib)); g.root.position.fromArray(scene0.balcony.origin); g.root.rotation.y = scene0.balcony.rotationY; g.root.updateMatrixWorld(true); this.balconyPos.copy(g.root.position); this.inv.copy(g.root.matrixWorld).invert(); await g.load();
    const slots = b?.people?.length ? b.people : (await ctx.assets.json('assets/balcony/people.json')).people; cast(slots); await Promise.all(slots.map((s) => g.addPerson(s).catch((e) => console.error('guest', s.role, e)))); g.people.sort((a, c) => a.slot.seed - c.slot.seed);
    g.root.traverse((o) => { if (!o.isMesh) return; see(o, SEE.MAIN); if (o.castShadow) { o.layers.enable(SL.HERO); o.layers.enable(SL.DYNAMIC); this.casters.push(o); } if (/^prop-/.test(o.material.name)) this.small.push(o); if (o.material.transparent && !o.material.depthWrite) this.clear.push(o); }); this.root.add(g.root);
  }
  /** Glasses are see-through and have no depth, so the order of drawing decides what covers what. Behind the curtain (balcony z -4.99) they come before it, on the terrace after curtain, door panes (-4.65), table and railing. */
  private layer() { for (const o of this.clear) { const z = this.at.setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.inv).z; o.renderOrder = (z < -4.99 ? 5 : z < -4.65 ? 15 : 30) + (o.material.name === 'prop-glass' ? 1 : 0); } }
  private async stands(ctx) {
    const teams = Object.values(grid.teams).map((t) => ({ colors: [t.primary, t.secondary, t.accent].filter(Boolean).map((c) => parseInt(String(c).replace('#', ''), 16)) })); const c = (this.crowd = new Crowd(this.lib, { teams, teamShare: .2, castShadow: true, maxDistance: 760 })); await c.load(); const R = new Rng(77), L = [];
    const add = (l, city) => l?.forEach(([x, y, z, yaw, type], i) => { let k = typeof type === 'string' ? type : 'stand'; if (k === 'seat' && R.next() < .05) k = 'flag'; if (!city && k === 'seat' && R.next() < .06) return; L.push({ x: x + R.range(-.04, .04), y, z: z + R.range(-.04, .04), yaw: yaw + R.range(-.12, .12), type: k, seed: i * 2 + (city ? 1 : 0) + 11 }); });
    const [a, b, p] = await Promise.all([ctx.assets.json('assets/trackside/crowd.json').catch(() => []), ctx.assets.json('assets/city/people.json').catch(() => []), ctx.assets.json('assets/people/posts.json').catch(() => [])]); add(Array.isArray(a) ? a : a.people, 0); add(Array.isArray(b) ? b : b.people, 1); add(p, 1); if (!L.length) return; c.addInstances(L); c.finalize(); for (const m of c.meshes) { m.layers.set(9); if (m.castShadow) m.layers.enable(SL.DYNAMIC); } this.root.add(c.root);
  }
  update(ctx, dt) {
    const o = ctx.sim.out, S = ctx.state, cam = ctx.camera; this.lib.setWind(.9, -.35, .42, ctx.time); const d = cam.position.distanceTo(this.balconyPos), on = d < 130 && (S.phase !== 'race' || d < 60); if (this.guests) { this.guests.root.visible = this.near = on; /* from the street nobody sees what they hold or where their shadows fall */ const up = cam.position.y > 15; if (up !== this.up) { this.up = up; for (const o of this.casters) o.castShadow = up; for (const o of this.small) up ? o.layers.enable(9) : o.layers.disable(9); }
      if (on) { for (let i = 0; i < NC; i++) { const b = i * CS, c = this.cars[i]; c.speed = o[b + F.speed]; c.loudness = o[b + F.gone] > .5 ? 0 : .35 + Math.min(1, c.speed / 60); c.pos.set(o[b], o[b + 1] + .5, o[b + 2]).applyMatrix4(this.inv); } this.guests.update(dt, { t: S.phase === 'race' || S.phase === 'finish' ? 30 + ctx.time % 1000 : S.t, cars: this.cars, excitement: S.excitement, party: S.celebrate }); this.layer(); } }
    if (this.crowd?.count) { const p = cam.position; for (let i = 0; i < NC; i++) { const b = i * CS, c = this.wcars[i]; c.pos.set(o[b], o[b + 1], o[b + 2]); c.speed = o[b + F.gone] > .5 ? 0 : o[b + F.speed]; c.d = c.pos.distanceToSquared(p); } const l = this.wcars.slice().sort((a, b) => a.d - b.d).slice(0, 16); this.crowd.update({ time: ctx.time, camera: cam, cars: l, excitement: S.excitement, hotspots: this.hot, height: ctx.lines ?? ctx.renderer.domElement.height }); }
  }
}
