# Coastal Ruins

![The coastal ruins and shallow waves submitted for the second review](preview.png)

Interactive coastal ruins inspired by the sea scene following the apple example in [Two Minute Papers](https://www.youtube.com/watch?v=CWdTBLsbaQs&t=26s). The starting reference is the Beach Scene section of Fernández-Fernández et al., **Fast Octree Neighborhood Search for SPH Simulations** ([authors' video and paper](https://www.animation.rwth-aachen.de/publication/0579/)). At the user's request, the architecture now deliberately departs from that reference.

This remains a shallow-water heightfield, not the reference SPH simulation. The GPT-6 Pro review prompted repairs to the numerical solver, timing, collisions and rendering. A real overturning crest still requires the proposed 3D fluid surf zone; that part is **not implemented**.

## New ruins and water clarity

The new setting has a broken colonnade, a fallen column drum, worn limestone steps, individual masonry courses with collapsed sections, and an upper terrace with a ruined wall. Visible masonry and fluid collisions use the same triangles. Static stonework is batched into two meshes to keep rendering overhead down.

Shallow water transmits more of the sand and submerged stone. Foam starts with isotropic patches and is deformed by flow; its impact source uses velocity into the obstacle slope. Stone darkening and roughness follow a stationary history of nearby water contact height, then dry gradually. These are visual improvements to the heightfield fallback, not a new 3D liquid solver.

See the [design brief](review/ruins-redesign/BRIEF.md), [verification](review/ruins-redesign/RESULTS.md), and [contact-shader checks](http://127.0.0.1:8012/tests/contact.html). The source submitted for the pending second technical review remains preserved in `review/sea-reviewed-update.zip`; its earlier measurements in `review/IMPLEMENTATION_RESULTS.md` describe that earlier baseline.

## Run

```sh
cd /Users/diego/Downloads/code_projects_m5/2minutepapers/sea
python3 -m http.server 8012 --bind 127.0.0.1
```

Open [the scene](http://127.0.0.1:8012/). Dependencies are vendored; no API keys, external requests or build step are required. Drag to orbit, scroll to zoom, **Space** to pause/resume and **R** to restore the starting camera. Reduced-motion preferences start playback paused.

## What changed after review

- Integer simulation ticks retain elapsed time and expose backlog. Foam, wetness, flow coordinates and spray update at 60 simulation Hz independently of display FPS.
- Hydrostatic reconstruction preserves a resting lake despite FP32 roundoff. A pressure-residual formulation replaces cancellation of large nearly equal pressures. The arbitrary velocity cap is removed.
- The offshore boundary specifies the incoming characteristic while preserving the outgoing characteristic. It includes an approximate second-order return current. Water enters and leaves through a measured boundary flux instead of being inserted throughout a forcing strip.
- Smaller solver cells use smaller fixed timesteps: 480 Hz at 360×180, 720 Hz at 512×256, and 1320 Hz at 1024×512. These rates are tested for this scene; they are not a general adaptive-CFL guarantee for arbitrary inputs.
- A GPU ledger records signed boundary volume, negative-depth corrections, maximum cell-centre CFL, pre-clamp depth and maximum speed. Readback is used by diagnostics/tests, not the normal animation loop.
- The collision height envelope uses transformed triangles from the actual rocks, posts and stairs. Terrain shares the same height function. Height envelopes still cannot represent undercuts.
- Displacement, normals and cut faces share a cached displayed-height field. Dry obstacle tops no longer pull the visible water up into artificial sheets.
- Opaque scene color/depth feed approximate screen-space transmission. Surface and cut faces use the same absorption, scattering and Fresnel model; foam receives the real scene shadows. Rendering uses a linear HDR intermediate and one screen color conversion.
- Foam requires fluid motion, wetness remains attached to the ground, spray shares the fluid gravity, and explicit bilinear transport works without float-linear filtering. Reduced mist and filtered surface detail make the scene easier to read.

## Verification and diagnostics

Run the clock tests:

```sh
node tests/clock.test.mjs
```

Open [GPU verification](http://127.0.0.1:8012/tests/verify.html) for lake-at-rest, wave speed, boundary reflection, mass balance, frame-cadence, long-run and collision checks. These run the actual WebGL shaders. Reload before changing grid or switching between the beach and flat-bed cases to release the previous allocations.

Open `/?debug=1` for timing/backlog. **D** samples the GPU ledger into the diagnostic element's `data-sample` attribute; this readback can stall rendering. The test API is `window.sea.water`: `reset({forcing, waveScale, stateData})`, `stepTicks(n)`, `snapshot()` and `getDiagnostics(sample=false)`. `stateData` is an RGBA Float32Array of depth, horizontal x/y momentum and a zero initial boundary ledger. World coordinates use x/y-height/z; the solver's second horizontal axis points toward negative world z.

Reproducible views: `/?paused=1&time=7.5`, with optional `&view=normals`, `&view=depth`, `&view=foam` or `&view=collision`. `&still=1` disables the wavemaker. Simulation gravity is 7.2 scene units/s²; no meter-scale calibration is claimed.

See [validation results and remaining work](review/IMPLEMENTATION_RESULTS.md), the [original review](review/pro-response/beach-review/BEACH_SCENE_REVIEW.md), and the [proposed 3D implementation brief](review/pro-response/beach-review/CODEX_IMPLEMENTATION_BRIEF.md). Original source snapshots remain in `previous/` and the submitted review ZIP remains in `review/`.

## Limits

The heightfield cannot overturn, detach bulk liquid, flow beneath rocks, or simulate true 3D splash impact. Foam and spray are cosmetic. Fixed timesteps and depth correction remain a limited fallback, not a complete positivity-preserving adaptive solver. The return current is approximate; open-boundary tests cover a small pulse, not every wave spectrum. Screen-space refraction lacks offscreen information and reflection uses an analytic studio environment. Camera/layout derive from an earlier still-frame fit; frame-identical timing and a fresh landmark-error score have not been established.

`swe.js` contains the solver, `simulation-clock.js` the clock, `water-transport.js` the auxiliary transport, `collision.js` the mesh envelope, `water-optics.js` the optical passes, `water.js` the GPU resources/display geometry, `shore.js` the terrain/rocks, `ruins.js` the architecture and `app.js` the viewer. Three.js r182 is included under its [MIT license](vendor/three/LICENSE).
