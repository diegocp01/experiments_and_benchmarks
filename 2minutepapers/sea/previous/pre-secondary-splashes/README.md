# Coastal Ruins — Three.js r187

![The r187 coastal ruins scene with spray above the rocks before the secondary-splash pass](readme-preview.jpg)

The default scene keeps the transparent water, refraction, wet stone and redesigned ruins, now running on **Three.js r187**. Wave impacts throw visible 3D spray above the rocks and columns, with velocity-aligned droplets, a soft mist layer and flow-carried foam.

Open [the scene](http://127.0.0.1:8012/?splash=5). Run `python3 -m http.server 8012 --bind 127.0.0.1` from this folder if the local server is stopped. Everything is local; there are no API calls or remote asset dependencies.

Drag to orbit, scroll to zoom, **Space** to pause/resume and **R** to restore the camera. Reduced-motion preferences start paused. The opening advances to an active wave phase.

## What changed

- The main WebGL import map and shader-check pages now use the pinned official r187 distribution, including its matching addons. Its provenance and MIT license are retained in `vendor/three-r187/` and `review/fluid-3d/vendor-verification.json`.
- Spray candidates sample multiple points in the impact field, so thin shoreline fronts produce visible splashes rather than mostly failed emission attempts.
- Droplets inherit water motion, eject away from obstacle faces, follow gravity and drag, and are removed on solid contact, water reentry or expiry.
- Instanced camera-facing streaks follow each droplet's velocity. Their minimum projected width keeps them visible from the normal scene camera. A restrained second pass renders mist.
- Foam follows incoming impacts and crest motion, persists and advects on the surface, then decays. Stationary, retreating and tangential-flow checks guard against spurious impact sources.
- Diagnostics now count airborne droplets and their clearance above the local surface, in addition to the existing water mass, CFL and finite-state checks.

## Scope and checks

This is a **hybrid rendering simulation**: shallow-water bulk flow plus ballistic 3D spray. Spray and foam are visual effects driven by flow; their mass is not exchanged with the bulk water. The main water surface is still a heightfield and cannot form a genuine overturning liquid sheet. No claim of full 3D bulk-fluid physics or an exact video match is made.

Use `?debug=1` for live r187/frame/timing diagnostics, **D** for an explicit GPU snapshot and **H** to hide the diagnostic overlay. `?still=1` disables wave forcing; `?paused=1` starts paused. These readbacks are requested checks, not per-frame CPU transfers.

See [measured results and screenshots](review/r187-splashes/RESULTS.md). Earlier review results remain historical. The rejected volumetric MLS-MPM experiment is retained separately at `prototype-3d/`, with its limitations documented in `review/fluid-3d/RESULTS.md`; it is not the default viewer. The exact pre-splash main files are backed up under `previous/pre-r187-splashes/`.

Official release: [Three.js r187](https://github.com/mrdoob/three.js/releases/tag/r187).
