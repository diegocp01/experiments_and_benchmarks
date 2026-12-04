# Ready-to-execute Codex brief

## Goal and chosen architecture

Retain the repaired r182 WebGL shallow-water beach as the fallback and eventual offshore component. Build a separate bounded, density-solved 3D liquid prototype on a single WebGPU device before integrating the surf zone. The next milestone is real foam-free overturning, impact and reconnection, not another heightfield or decorative particle overlay.

No video, screenshot, image-generated water or cosmetic ribbon substitution. No nine-million-particle browser target. Original scene meshes and liquid cache are unavailable; the reconstructed assets are approximations.

## P0: establish a trustworthy baseline

1. Create a branch/copy of the updated `sea/`. Apply, in order, `pressure-deadband.patch`, `render-fixes.patch`, then `review-harness.patch`. Preserve the submitted source and raw observations. Patches were checked for applicability, JS syntax and disclosed CPU algebra/math, not WebGL execution.
2. `swe.js`: retain hydrostatic reconstruction and the correct pressure-residual source algebra. Remove the arbitrary near-elevation deadband. Use bed-difference reconstruction and factored pressure differences inside HLL. Do not add a duplicate centered bed force.
3. `water.js`, `swe.js`, `water-transport.js`: establish a conserved depth perturbation around a fixed reference or a compensated depth representation if direct FP32 accumulation fails small-wave tests. Make all readers use the same decoding helper. Diagnostics must include every conserved component and the actual stored initial state. The supplied pressure patch alone does not solve sub-ulp accumulation.
4. `swe.js` and new `swe-fluxes.js`: compute each oriented face flux once, including ghost-state HLL speed bounds; implement conservative donor draining/positivity with a compatible bed-pressure source. Choose deterministic substeps using actual face bounds. Keep the integer clock and 60 Hz auxiliary schedule. If fixed bounds remain temporarily, enforce and report the supported input envelope.
5. `water.js`, `tests/verify.js`, `tests/review-metrics.js`: retain bulk and disturbance-relative volume ledgers, add horizontal momentum/external-force accounting, true wave gauges, min pre-clamp depth, limiter activity and boundary characteristic classification. The current subcritical signs are correct. Do not blindly double the return-current coefficient.
6. `tests/package_review.py`: source-bound records only; preserve historical observations as historical. Never generate current-build visual, zero-current or performance claims from stale screenshots or hardcoded report text.

### Baseline gates

- Resting lake across flat/slope/step/island/post fixtures for 60 simulated seconds: wet elevation RMS <1e-4, speed <1e-3, bulk mass residual <1e-5, no foam or spray. Report thin and boundary bands separately. Exact zero velocity is not required.
- Small-wave tests: speed error <=2%, perturbation mass residual <1%, measured peak/width/energy and convergence. For the existing Gaussian, peak >=90% and energy >=80% after 2 s, or explicitly repair documented numerical diffusion. Test amplitudes 1e-2 to 1e-6, several wavelengths, datum shifts and grid refinement; report the precision floor.
- Actual face CFL target initially <=.45; no material clipping, hidden speed cap or nonfinites. Dam breaks, diagonal fronts, strong allowed forcing, wet/dry obstacles and multiple grids must pass.
- Reflection: incident/reflected gauges or matched extended-domain reference, R <=.1 over declared periods and angles. Final-domain residual peak is only a proxy.
- 30/60/120 fps, jitter/stalls, pause/resume and prewarm: compare all solver/ledger/foam/flow/particle-position/particle-velocity state at equal ticks. Report backlog rather than discarding time.

## P1: correct optics and contacts

7. `water-optics.js`: update camera world matrices before publishing uniforms. Correct parallel slab handling and the local refracted path estimate. `water.js`: pass remaining distance above the bed for cut-face fragments. Reuse the same computed shadow factor.
8. `water.js`: extend wet heights/normals over the full derivative/interpolation stencil; use wet-aware one-sided differences at contacts. Provide actual-triangle, cached and detail-normal debug views.
9. `water-optics.js`: add water-entry/exit depth and a bounded refracted-ray/scene-depth consistency check. Do not classify foreground by comparing depths at unrelated UVs. Keep the offscreen fallback explicit.
10. Keep current r182 WebGL behavior valid: its shadow comparison texture and MSAA depth resolve are already supported. Do not change these into incompatible packed-depth sampling or double output conversion.

### Rendering gates

- Paused checkerboard orbit: current depth/reconstruction transforms agree; point reprojection <=1 pixel.
- Analytic tank/cut face: refracted hit and Beer-Lambert path within 2%.
- Foreground rods and silhouettes: no foreground color leaking into water outside a 1-pixel AA band; no NaN at axis-parallel rays.
- Flat water beside a dry high wall remains flat in geometry and normal diagnostics.
- Compare foam-free geometry, source/coverage, and beauty separately at identical ticks.

## P2: isolated genuine 3D milestone

Create these files:

- `prototype-3d/index.html`, `app.js`: standalone test page, orbit/pause/reset, fixed seed/ticks, diagnostics and recorded snapshots.
- `prototype-3d/device.js`: one native WebGPU device, capability/limit checks and honest unsupported behavior. Do not share live data with WebGL through per-frame CPU readback.
- `prototype-3d/fluid.js`: bounded particle allocation, fixed-volume seeding, step scheduling, density metrics, capacity errors.
- `prototype-3d/gpu/neighbors.wgsl`: uniform grid with explicit occupancy/neighbor overflow detection. Rebuild or pad support when corrections invalidate neighbors.
- `prototype-3d/gpu/fluid.wgsl`: predicted positions, gravity, PBF density constraints, boundary density support, collision response and velocity recovery. Begin without vorticity confinement or decorative forces.
- `prototype-3d/solids.js`: sloped tank, piston and obstacle from one geometry definition; boundary support and volume collision use that definition.
- `prototype-3d/gpu/surface.wgsl`, `renderer.js`: diagnostic particles, 3D density surface and orthographic density slice. A filter must not manufacture an apparent connection.
- `prototype-3d/tests.js`: fixed-volume piston shoaling pulse; collapsing column striking pool/obstacle; rest, density, collision, momentum/energy and timestep convergence.

Use measured initial liquid volume V, target about 32k particles, hard cap 64k, spacing d=(V/N)^(1/3). Keep at least several particle spacings through any claimed resolved sheet. Start at 120 Hz with displacement-based substeps and 4 density iterations, then adapt to error. These are starting parameters, not a stability or frame-time guarantee.

Use the same declared gravity/unit convention as the fallback. Piston work is external momentum/energy; particle count remains fixed. At this stage there is no SWE coupling, no particle spawning as bulk inflow, and no conservative hybrid claim. PBF gives an approximate density-solved liquid; artificial cohesion, projection damping and any later vorticity forcing must be measured and labeled.

### 3D acceptance gates

- With foam/spray/ribbons disabled, a liquid lip extends over an air gap >=3 spacings, persists for >=2 ticks, impacts and reconnects. Confirm the gap/connectivity in particle/density diagnostics and an orbit, not only a shaded surface.
- Constant particle mass/count; no unrecorded deletion, spawn or reset.
- Interior density RMS <=1%, p99 <=3%, excluding and separately reporting the free-surface estimator-deficient band.
- No persistent solid penetration >.25 spacing; zero capacity/neighbor overflow.
- Record wall/piston impulse and energy changes; demonstrate convergence with smaller dt and more iterations. Do not claim exact momentum/energy conservation from position projection.
- On a named device at 1280x720 physical pixels, initial target p95 <=33.3 ms, no growing backlog, memory within an explicit ceiling such as 256 MiB. Record per-pass GPU times and five minutes of raw frame intervals. A planning split of 20 ms simulation, 8 ms rendering and 5 ms CPU/other is a target, not a benchmark. Do not advertise 60 fps before measuring it.

## P3: coupling only after both components pass

Choose one GPU backend for the integrated hybrid. Native WGSL compute/render in the isolated prototype adds no JS dependency. If moving the integrated scene to Three WebGPURenderer, vendor official pinned r182 WebGPU/TSL builds and required addons/licenses and port ShaderMaterial/onBeforeCompile materials. Do not assume a renderer import swap works.

`coupling.js` must give each liquid volume one owner, transfer signed face volume and horizontal momentum in both directions, preserve fractional particle volume in an explicit reservoir, apply donor limits, count crossings once, and separately account pressure traction and bed/wall forces. Put the seam in nonbreaking water. Test returning waves and seam reflections before combining the full rock beach.

If the bounded prototype cannot meet physical and runtime gates, evaluate a newly baked 3D geometry/particle/volume cache explicitly. Camera, light and time remain interactive; changing forcing or colliders requires rebake. Never silently replace live interaction with playback or call a one-way particle layer a conservative liquid solution.
