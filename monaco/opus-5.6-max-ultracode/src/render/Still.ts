// @ts-nocheck
/**
 * three.js brings every value of every object up to date for every picture it draws: position, colours, textures, light. Most of Monaco never moves.
 * An object whose place, shape, textures and numbers are the same as in the last pictures keeps what the graphics chip already has and is only drawn.
 * Nothing has to be marked by hand: as soon as something changes, the object is updated in full again.
 */
import * as THREE from 'three/webgpu'; import { modelNormalMatrix, materialEnvIntensity, materialEnvRotation } from 'three/tsl';
let epoch = 0; for (const C of [THREE.RenderTarget, THREE.Texture, THREE.BufferGeometry, THREE.Material]) { const d = C.prototype.dispose; C.prototype.dispose = function (...a) { epoch++; return d.apply(this, a); }; }
const NONE = 0, FULL = 2, CALM = 3;
/** one number or list of numbers in a shader; looked at once per picture, however many objects use it */
class Watch {
  rid = -1; ver = 0; old = null; moved = -1; constructor(public node) {}
  look(rid) {
    if (this.rid === rid) return this.ver; this.rid = rid; const v = this.node.value; let a; if (typeof v === 'number' || typeof v === 'boolean') { if (v !== this.old) { this.old = v; this.ver++; this.moved = rid; } return this.ver; }
    if (v?.isColor) a = [v.r, v.g, v.b]; else if (v?.elements) a = v.elements; else if (ArrayBuffer.isView(v)) a = v; else if (v && 'x' in v) a = [v.x, v.y, v.z, v.w]; else { this.ver++; return this.ver; }
    const o = this.old; let same = !!o && o.length === a.length; if (same) for (let i = 0; i < a.length; i++) if (o[i] !== a[i]) { same = false; break; } if (!same) { this.old = Array.from(a); this.ver++; this.moved = rid; } return this.ver;
  }
}
export function still(renderer, log = null) {
  const N = renderer._nodes, B = renderer._bindings, full = N.needsRefresh.bind(N), D = new WeakMap(), W = new WeakMap(), S = { on: true, skipped: 0, full: 0, why: {} };
  const watch = (n) => { let w = W.get(n); if (!w) W.set(n, (w = new Watch(n))); return w; };
  const learn = (ro) => {
    const o = ro.object, st = ro.getNodeBuilderState(), d = { m: null, calm: 0, live: '', nodes: null, tex: [], att: [], sum: -1, epoch, geo: o.geometry }; if (o.isSkinnedMesh || o.isBatchedMesh || o.morphTargetInfluences) d.live = 'skin'; if (ro.material.userData.live) d.live = 'marked'; if (d.live || (d.live = st.__live ?? '')) return d;
    /* objects drawn with the same shader watch the same numbers */ const known = st.__watch; d.nodes = known ?? (st.__watch = []); const own = new Set(); if (!known) for (const n of st.updateNodes) if ((n.getUpdateType?.() ?? n.updateType) === 'object') { if (n === materialEnvIntensity || n === materialEnvRotation) continue; own.add(n); /* numbers read from the object itself, such as the damage of a car, cannot be watched */ if (n.isUniformNode && n !== modelNormalMatrix) d.live = st.__live = 'own value'; for (const k of ['uniformNode', 'node', 'previousModelWorldMatrix']) if (n[k]) own.add(n[k]); }
    for (const g of ro.getBindings()) for (const b of g.bindings) {
      if (b.groupNode?.shared) continue;
      if (known && !b.isSampledTexture) continue; if (b.isNodeUniformsGroup) { for (const u of b.uniforms) { const n = u.nodeUniform?.node; if (n && !own.has(n)) d.nodes.push(watch(n)); } }
      else if (b.isNodeUniformBuffer) { /* lists of numbers; places of instances are covered by their version below */ const n = b.nodeUniform.node ?? b.nodeUniform; if (n.isArrayBufferNode) d.nodes.push(watch(n)); }
      else if (b.isSampledTexture) d.tex.push(b); else if (b.isStorageBuffer) d.live = st.__live = 'storage';
    }
    if (d.live) { d.nodes = null; d.tex.length = 0; return d; } d.m = new Array(16).fill(0); for (const a of ro.getAttributes()) d.att.push(a.isInterleavedBufferAttribute ? a.data : a); const ix = ro.getIndex?.(); if (ix) d.att.push(ix); if (o.instanceMatrix) d.att.push(o.instanceMatrix); if (o.instanceColor) d.att.push(o.instanceColor); return d;
  };
  const calm = (ro, frame) => {
    const o = ro.object; let d = D.get(ro); if (!d) { D.set(ro, (d = learn(ro))); return false; } if (d.live) { const k = log ? d.live + ' ' + (ro.material.name || ro.material.type) : d.live; S.why[k] = (S.why[k] ?? 0) + 1; return false; }
    const e = o.matrixWorld.elements, m = d.m, rid = frame.renderId; let same = d.epoch === epoch && d.geo === o.geometry; for (let i = 0; i < 16; i++) if (m[i] !== e[i]) { m[i] = e[i]; same = false; }
    /* the first of its kind in this picture brings the shared values (camera, light) up to date */ const mon = ro.getMonitor(); let first = false; if (mon.__rid !== rid) { mon.__rid = rid; first = true; N.updateBefore(ro); N.updateForRender(ro); }
    let sum = ro.material.version; for (const w of d.nodes) sum += w.look(rid); for (const a of d.att) sum += a.version; for (const b of d.tex) { const t = b.textureNode ? b.textureNode.value : b.texture; if (t !== b.texture) same = false; sum += t.version; }
    if (sum !== d.sum) { if (log && same) { const k = 'values: ' + (ro.material.name || ro.material.type) + ' ' + d.nodes.filter((w) => w.moved === rid).map((w) => w.node.name || w.node.uuid?.slice(0, 4) || w.node.id).join(','); S.why[k] = (S.why[k] ?? 0) + 1; } d.sum = sum; same = false; } else if (log && !same) { const k = 'place: ' + (ro.material.name || ro.material.type); S.why[k] = (S.why[k] ?? 0) + 1; } d.epoch = epoch; d.geo = o.geometry; if (!same) { d.calm = 0; return false; } if (++d.calm < CALM) return false; if (first) B.updateSharedForRender(ro); return true;
  };
  N.needsRefresh = (ro) => { if (!S.on) return full(ro); if (log) log.now = null; const f = N.getNodeFrameForRender(ro); const c = calm(ro, f); if (log) log.now = c ? ro : null; if (c && !log) { S.skipped++; return NONE; } if (c) S.skipped++; else S.full++; return FULL; };
  if (log) { /* test: do the full update anyway and report everything it would have changed */ const bk = renderer.backend, note = (what, x) => { const r = log.now; if (!r) return; const k = `${what} ${r.material.name || r.material.type} / ${r.object.name || r.object.parent?.name} ${x}`; log.seen.set(k, (log.seen.get(k) ?? 0) + 1); }; const w = (k, f) => { const o = bk[k].bind(bk); bk[k] = (...a) => { note(k, f?.(...a) ?? ''); return o(...a); }; }; log.seen = new Map(); const sent = new WeakMap(), same = (b) => { /* lists of numbers are always sent again by three.js, changed or not */ const a = b.buffer, o = sent.get(b); if (o && o.length === a.length && o.every((v, i) => v === a[i])) return true; sent.set(b, Array.from(a)); return false; }; { const o = bk.updateBinding.bind(bk); bk.updateBinding = (b) => { if (b.isNodeUniformBuffer ? !same(b) : true) note('updateBinding', b.name); return o(b); }; } w('updateBindings', (b) => b.name); w('updateAttribute', (a) => a.name ?? ''); w('updateTexture', (t) => t.name ?? ''); }
  return S;
}
