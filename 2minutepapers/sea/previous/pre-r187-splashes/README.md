# Coastal Ruins

![The restored WebGL coastal ruins baseline before the r187 splash pass](readme-preview.jpg)

The previous WebGL scene is restored as the default after the 3D experiment visibly reduced realism. Open [the main scene](http://127.0.0.1:8012/). This restores the earlier r182 renderer and its water materials; it does not claim a successful 3D physics upgrade.

## Separate 3D experiment

The separate [3D experiment](http://127.0.0.1:8012/prototype-3d/) uses a **volumetric MLS-MPM liquid solver on WebGPU**, rendered with **Three.js r187**. It is retained for development and is not the approved visual baseline. The liquid is not a heightfield or a cosmetic spray layer: the same 18,669 fixed-mass material particles carry the bulk water, leave the surface, collide and return. A density isosurface renders the connected liquid; low-density material particles render detached droplets. The redesigned ruins remain.

This is an experimental, coarse-resolution liquid simulation. It is not a reproduction of the paper's SPH solver, a Blender animation, or a validated reconstruction of its curling breakers. See [measured results and remaining limitations](review/fluid-3d/RESULTS.md).

![3D liquid preview](review/fluid-3d/preview.png)

## Open

Run `python3 -m http.server 8012 --bind 127.0.0.1` in this directory, then open [the experiment](http://127.0.0.1:8012/prototype-3d/). The controls and requirements below apply to that experiment. Chrome with working WebGPU is the tested destination. The in-app browser ran earlier measurements but subsequently lost its WebGPU device and stopped returning an adapter; the app reports that failure instead of silently substituting another simulation. No API key or external asset request is needed.

Drag to orbit, scroll to zoom, Space to pause, R to restore the camera. **Send wave** applies an external momentum impulse to the liquid; **Reset** restores its initial state. A prescribed moving offshore boundary also drives repeated waves. **Fluid particles** shows the actual material points. **Diagnostics** samples the GPU; **Check physics** runs a fixed-duration check and reports its source hashes. `?paused=1` starts paused; `?seconds=30` selects a 30-second numerical check (the maximum). The default is 10 seconds; Stop check cancels at the next completed GPU batch. Reduced-motion preferences start playback paused.

The prior r182 shallow-water implementation is preserved at [Previous version](http://127.0.0.1:8012/?legacy=1). Its [second-review report](review/second-pro-response/IMPLEMENTATION_RESULTS.md), source observations and submitted ZIP remain historical evidence, not measurements of this new solver. The pre-upgrade entry point, README and preview are under `previous/pre-3d/`.

## Implementation

- `prototype-3d/fluid.js`: MLS-MPM particle/grid transfers, equation-of-state pressure, viscosity, gravity, boundary contacts, fixed-particle reset, impulse control and GPU readback diagnostics.
- `prototype-3d/surface.js`: GPU density volume and ray-marched isosurface with hit-position depth. It does not bend a plane into a wave. Detached material particles remain visible and can be inspected without the surface.
- `prototype-3d/app.js`: r187 WebGPURenderer, retained ruins geometry, node-based masonry materials, one explicitly owned GPU device, clock/backlog, controls and checks.
- `prototype-3d/evidence.js`: current source hashes and browser provenance.
- `vendor/three-r187/`: official pinned r187 builds and the required addons, with MIT license. The historical r182 vendor directory is unchanged for the fallback.

The implementation adapts the MIT-licensed [official r187 fluid example](https://github.com/mrdoob/three.js/blob/r187/examples/webgpu_compute_particles_fluid.html), whose particle/grid method follows WebGPU-Ocean. Its source is preserved in `review/fluid-3d/upstream-r187.html`. The [official release API](https://api.github.com/repos/mrdoob/three.js/releases/latest) identified r187 as the latest stable release when checked on October 31, 2026.

The simulation grid is 64 × 32 × 32, particle spacing is 0.24 scene units, timestep is 1/720 second, gravity is 7.2 scene units/s², pressure stiffness is 4000 and viscosity parameter is 0.025. The scene has no meter-scale calibration. Atomic transfers use fixed-point integers at scale 100,000, with measured rounding error. The clock retains backlog while playing; frame work is bounded to 33.3 ms of simulated time per frame, and no unmeasured real-time guarantee is made. Hidden tabs pause elapsed-time accumulation. The water renderer caps its drawing buffer at approximately 1.2 million pixels to bound ray-marching cost. Diagnostics/readbacks are user-triggered or test-only, not a per-frame GPU-to-CPU fluid bridge.

## Limits

This is a weakly compressible equation-of-state fluid, not an incompressibility solve. Density error, pressure stiffness and timestep tradeoffs are recorded; the review's 1% density target and rigorous sustained curling-lip gate are not yet satisfied. Sparse particle-column gaps are only a diagnostic proxy, not evidence of a connected curling crest. The rendered density threshold can hide sub-grid sheets, so particle inspection is essential.

Solids are a coarse triangle-derived vertical envelope of the visible terrain and masonry. This approximates grounded obstructions but cannot represent an underwater passage beneath an overhang. Contacts project particles and remove inward normal velocity; their impulse/energy error is not yet fully accounted. The boundary and manual impulse do external work. The solver does not spawn or delete liquid; it is not coupled to the old shallow-water solver.

The water surface shading is a simplified reflective model, not the old screen-space transmission model. Wet-stone history and decorative foam from the previous renderer have not been ported. Broader density convergence, dam-break, overflow bounds, wall-work accounting, per-pass GPU timers and the full original review roadmap remain unfinished.
