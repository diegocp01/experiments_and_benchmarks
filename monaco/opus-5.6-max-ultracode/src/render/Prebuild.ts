// @ts-nocheck
/**
 * The graphics driver builds a shader when it is drawn for the first time, and a large one freezes the picture for half a second. Everything is therefore
 * built in parallel behind the loading screen: every surface, also hidden detail levels and cars out of sight, for every kind of picture that is drawn
 * (screen, live reflections, mirrors and television, shadows).
 */
export function showAll(scene) {
  const keep = []; scene.traverse((o) => { if (o.isLight) return; keep.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; });
  return () => { for (let i = 0; i < keep.length; i += 3) { keep[i].visible = keep[i + 1]; keep[i].frustumCulled = keep[i + 2]; } };
}
export async function prebuild(renderer, scene, pass, small: { camera: any; target: any }[], progress = (k: number) => {}) {
  const undo = showAll(scene), old = renderer.getRenderTarget(), errors: string[] = [], build = renderer.compileAsync; let n = 0, last = 0;
  /* report every finished shader: the very first start takes a while, and a bar that stands still looks broken */ renderer.compileAsync = (s, c, t = null) => build.call(renderer, s, c, t, (e) => { const k = (n + e.loaded / Math.max(1, e.total)) / jobs.length; if (k > last + .01) progress((last = k)); });
  const jobs = [() => pass.compileAsync(renderer), ...small.map((s) => () => { const c = s.camera; renderer.setRenderTarget(s.target); try { return renderer.compileAsync(scene, c); } finally { renderer.setRenderTarget(old); } })];
  try {
    for (const j of jobs) { try { await j(); } catch (e) { errors.push(String(e?.message ?? e)); console.error('prebuild', e); } progress(++n / jobs.length); }
  } finally { renderer.compileAsync = build; renderer.setRenderTarget(old); undo(); }
  return errors;
}
