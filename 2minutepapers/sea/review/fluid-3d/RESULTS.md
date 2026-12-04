# 3D liquid implementation and measured limits

Recorded October 31, 2026. This is a genuine 3D MLS-MPM solver and volume surface renderer, not a heightfield plus cosmetic spray. It is an experimental implementation, not a validated match for the reference video.

## Release and source

Three.js **r187** was the latest stable release returned by the official GitHub release API on this date (published October 30). All seven vendored JavaScript files match the official release archive byte for byte; see `vendor-verification.json`. The MIT license and original fluid example are preserved. The earlier r182 implementation and previously submitted review archives are untouched.

The final runtime is `prototype-3d/index.html` loading app v16, fluid v14 and surface v10. Final evidence includes SHA-256 hashes of all 14 relevant runtime source/vendor files. `chrome-bounded-10s.json`, `chrome-playback-bounded.json`, and the interaction captures belong to this runtime. Earlier files are development comparisons, not final acceptance evidence.

## Current numerical evidence

On Chrome 155, Apple / Metal-3 WebGPU, the fixed 10-second run completed 7,200 steps with:

| Measurement | Result |
|---|---:|
| Fixed material particles | 18,669 |
| Nonfinite particle components | 0 |
| Maximum penetration into sampled collision envelope | 0 |
| Negative grid mass cells | 0 |
| Grid-transfer mass error | −0.01304% |
| Interior particle density RMS error | **3.474%** |
| Maximum interior particle density error | 14.094% |
| Interior grid density RMS error | 8.683% |
| Density columns with a thick liquid/air/liquid separation | 4 |

The count/finite/contact/transfer-mass check passes. **The 1% density gate fails.** The four separated density columns do not establish a connected curling lip or sustained breaker. Sparse particle gaps are explicitly only a proxy. The final 10-second state hash matched the preceding run with the same solver and a larger rendering buffer.

A normal-playback sample reached 238.565 simulated seconds with no nonfinite state or envelope penetration; density RMS was 3.047%. That run used the same solver but the previous, larger rendering buffer. It is an end-state sample, not continuous invariant monitoring or a completed five-minute benchmark.

## Rendering and responsiveness

The initial 2,389,166-pixel drawing buffer was costly. At 1,800 sampled frame intervals its mean was 40.57 ms and p95 66.70 ms, with 13.02 seconds accumulated simulation backlog. The renderer now caps its drawing buffer near 1.2 million pixels. At the tested 1710 × 895 CSS viewport, its actual buffer is **1514 × 792** (1,199,088 pixels). A 642-interval sample had mean 34.35 ms, median 33.30 ms and p95 48.10 ms, with 0.685 seconds backlog at 21.333 simulated seconds. These are browser animation-frame intervals, not GPU pass timers or a controlled hardware benchmark. Playback is not guaranteed to keep real time.

The numerical check now waits for completed GPU work, yields a browser task between batches, and can be cancelled. Cancellation was observed at 8.45 simulated seconds; it correctly reports `cancelled: true` and `pass: false`, then restores controls. Earlier attempts at a 120-second browser check became unresponsive and were stopped; they are not reported as completed. Current interactive checks are capped at 30 seconds and default to 10.

Chrome initialized and rendered the current path without captured console warnings or errors. The embedded browser ran earlier measurements but later lost its GPU device and stopped providing a WebGPU adapter. The application displays the error; no browser security setting was altered and no silent replacement simulation was used.

Reset was checked twice while paused: both GPU particle buffers produced the same SHA-256 hash at tick zero. Send wave changed that hash and increased maximum speed while preserving all 18,669 particles. The paired reset and pulse captures are included.

The surface/particle selector, camera drag and R camera restoration were exercised in the actual Chrome page. Screenshots `preview.png`, `particles.jpg` and `particle-orbit.jpg` show the same paused simulation state from the two modes and a changed view; the simulation clock remained at 12.7 seconds while orbiting. The live preview was returned to the surface view and resumed.

## Physical and visual limits

The solver evolves full 3D material positions and velocities with particle/grid transfers, pressure, viscosity, gravity and contacts. Detached visible droplets use those same particles. A moving offshore wall and manual impulse do external work on the existing mass. The rendered surface comes from the GPU density volume, including hit-position depth; it is not a displaced plane.

The 64 × 32 × 32 grid and 0.24 particle spacing are coarse. Contacts use a triangle-derived vertical envelope, so they cannot represent underwater passages or arbitrary undercuts. Contact projection and prescribed wall work do not yet have complete momentum/energy accounting. Density is weakly compressible; convergence, overflow bounds and dam-break validation remain unfinished. Density sampling uses the last transfer grid, one step behind the current particle positions.

The reflective surface is simplified and can look thick at this resolution. Refraction, persistent wet-stone shading and the old decorative foam have not been ported. Connected curling breakers and reference-level splash detail remain unfinished; the new 3D representation makes them possible but does not by itself prove them.
