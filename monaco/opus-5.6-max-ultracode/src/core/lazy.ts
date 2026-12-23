// @ts-nocheck
import { Object3D } from 'three/webgpu';
/** Hidden groups keep their old matrices and are brought up to date when they are shown again. */
export function lazyMatrices(o) {
  let stale = false; const f = Object3D.prototype.updateMatrixWorld;
  o.updateMatrixWorld = function (force) { if (!this.visible) { stale = true; return; } f.call(this, force || stale); stale = false; }; return o;
}
/** For groups that never move: matrices are computed once, then skipped. */
export function frozenMatrices(o) { o.updateMatrixWorld(true); o.updateMatrixWorld = () => {}; return o; }
