// @ts-nocheck
import * as THREE from 'three/webgpu';
import type { Ctx, GameModule } from '../core/types.ts';
import { Water } from './water.ts';
import { Fleet } from './fleet.ts';

/** Port Hercule: the sea, the boats and everything that floats. */
export class Harbor implements GameModule {
  name = 'harbor'; root = new THREE.Group(); water = new Water(); fleet: Fleet | null = null; stats: Record<string, number> = {};
  async init(ctx: Ctx) {
    const T0 = performance.now(); this.root.name = 'harbor'; await this.water.load(ctx); this.root.add(this.water.mesh); ctx.scene.add(this.root); this.stats.water = performance.now() - T0;
    try { const f = new Fleet(); await f.load(ctx, this.water); this.root.add(f.root); f.shadowRoot.traverse((o) => { if (o.isMesh) o.layers.disableAll(); }); ctx.scene.add(f.shadowRoot); this.fleet = f; this.stats.guests = f.people; } catch (e) { console.error('harbor fleet', e); }
    this.stats.build = performance.now() - T0; console.log('harbor', JSON.stringify(this.stats));
  }
  /** sea level at a point, metres (small swell inside the port) */
  waterHeight(x: number, z: number, t = this.water.uTime.value) { return .035 * Math.sin(x * .11 + t * .9) + .03 * Math.sin(z * .13 - t * .75) + .015 * Math.sin((x + z) * .31 + t * 1.7); }
  update(ctx: Ctx, dt: number) { this.water.update(ctx.time); this.fleet?.update(ctx); }
}
