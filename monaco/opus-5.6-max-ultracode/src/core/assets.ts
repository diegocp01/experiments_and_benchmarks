import { VER } from './version.ts';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Shared loaders with one progress counter. All paths are relative to the site root ("assets/..."). */
export class Assets {
  gltf = new GLTFLoader(); ktx2 = new KTX2Loader(); tex = new THREE.TextureLoader(); base = import.meta.env.BASE_URL;
  done = 0; total = 0; onProgress: (f: number, label: string) => void = () => {}; private cache = new Map<string, Promise<any>>();
  init(renderer: THREE.WebGPURenderer) {
    this.ktx2.setTranscoderPath(this.base + 'libs/basis/').detectSupport(renderer as any); const d = new DRACOLoader(); d.setDecoderPath(this.base + 'libs/draco/');
    this.gltf.setKTX2Loader(this.ktx2); this.gltf.setDRACOLoader(d); this.gltf.setMeshoptDecoder(MeshoptDecoder); return this;
  }
  url(p: string) { return /^(https?:|data:|blob:|\/)/.test(p) ? p : this.base + p + (p.startsWith('assets/sim/') ? VER : ''); }
  /** a file can be incomplete for a moment while it is being rebuilt or on a flaky connection: try a few times */
  private async again<T>(f: () => Promise<T>, n = 3): Promise<T> { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= n) throw e; await new Promise((r) => setTimeout(r, 250 * (i + 1))); } } }
  private once<T>(k: string, f: () => Promise<T>): Promise<T> {
    let p = this.cache.get(k); if (!p) { this.total++; p = this.again(f).finally(() => { this.done++; this.onProgress(this.done / this.total, k); }); this.cache.set(k, p); } return p as Promise<T>;
  }
  model(p: string) { return this.once(p, () => this.gltf.loadAsync(this.url(p))); }
  /** srgb for colour, linear for data. KTX2, JPG, PNG, WebP. */
  texture(p: string, o: { srgb?: boolean; repeat?: number | [number, number]; aniso?: number; flipY?: boolean } = {}): Promise<THREE.Texture> {
    return this.once(p + JSON.stringify(o), async () => {
      const t: THREE.Texture = p.endsWith('.ktx2') ? await this.ktx2.loadAsync(this.url(p)) : await this.tex.loadAsync(this.url(p));
      t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; const r = o.repeat; if (Array.isArray(r)) t.repeat.set(r[0], r[1]); else t.repeat.set(r, r); }
      t.anisotropy = o.aniso ?? 8; if (o.flipY !== undefined) t.flipY = o.flipY; t.needsUpdate = true; return t;
    });
  }
  json<T = any>(p: string): Promise<T> { return this.once(p, () => fetch(this.url(p)).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); })); }
  bin(p: string): Promise<ArrayBuffer> { return this.once(p, () => fetch(this.url(p)).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); })); }
}
