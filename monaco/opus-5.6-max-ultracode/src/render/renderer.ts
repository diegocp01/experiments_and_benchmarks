// @ts-nocheck
import * as THREE from 'three/webgpu';
import { uniform, renderGroup } from 'three/tsl';
/** how much finer than usual surface textures are read, in mip levels. The scene is drawn with fewer pixels than the screen has and the temporal filter puts the detail back; without this there would be no detail to put back */
export const FINE = uniform(0).setGroup(renderGroup);
function fineTextures(r) {
  const make = r.backend.createNodeBuilder.bind(r.backend); let done = false; r.backend.createNodeBuilder = (o, x) => {
    const b = make(o, x); if (done) return b; done = true; const P = Object.getPrototypeOf(b), plain = P.generateTexture;
    P.generateTexture = function (t, name, uv, depth, off, stage = this.shaderStage) { const mips = (t.generateMipmaps && !t.isRenderTargetTexture) || t.mipmaps?.length > 1; if (stage !== 'fragment' || !mips || t.isDepthTexture || t.isCubeTexture || this.isUnfilterable(t)) return plain.call(this, t, name, uv, depth, off, stage); return this.generateTextureBias(t, name, uv, FINE.build(this, 'float'), depth, off, stage); }; return b;
  };
}
/** WebGPU renderer with the limits this world needs (large shadow map, many sampled textures). */
export async function createRenderer(canvas?: HTMLCanvasElement) {
  const want = { maxTextureDimension2D: 8192, maxSampledTexturesPerShaderStage: 32, maxStorageBuffersPerShaderStage: 10, maxBufferSize: 512 << 20, maxStorageBufferBindingSize: 512 << 20, maxColorAttachmentBytesPerSample: 64 }; const requiredLimits: any = {};
  try { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (a) for (const k in want) requiredLimits[k] = Math.min(want[k], a.limits[k]); } catch {}
  const r = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', requiredLimits, reversedDepthBuffer: true }); await r.init();
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); r.info.autoReset = true; fineTextures(r); return r;
}
