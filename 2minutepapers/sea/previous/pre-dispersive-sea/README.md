# Coastal Ruins — Three.js r187

![Coastal ruins with falling water and secondary spray before the dispersive-wave update](readme-preview.jpg)

The default scene keeps the transparent water, refraction, wet stone and redesigned ruins, now running on **Three.js r187**. Wave impacts throw visible 3D spray above the rocks and columns, and that spray now lands: falling water makes rings on the sea, pushes the bulk water, throws up smaller droplets, adds foam and spots the stone wet.

Open [the scene](http://127.0.0.1:8012/?splash=6). Run `python3 -m http.server 8012 --bind 127.0.0.1` from this folder if the local server is stopped. Everything is local; there are no API calls or remote asset dependencies.

Drag to orbit, scroll to zoom, **Space** to pause/resume and **R** to restore the camera. Reduced-motion preferences start paused. The opening advances to an active wave phase.

## What changed

- The main WebGL import map and shader-check pages now use the pinned official r187 distribution, including its matching addons. Its provenance and MIT license are retained in `vendor/three-r187/` and `review/fluid-3d/vendor-verification.json`.
- Spray candidates sample multiple points in the impact field, so thin shoreline fronts produce visible splashes rather than mostly failed emission attempts.
- Droplets inherit water motion, eject away from obstacle faces, follow gravity and drag, and are removed on solid contact, water reentry or expiry.
- Instanced camera-facing streaks follow each droplet's velocity. Their minimum projected width keeps them visible from the normal scene camera. A restrained second pass renders mist.
- Foam follows incoming impacts and crest motion, persists and advects on the surface, then decays. Stationary, retreating and tangential-flow checks guard against spurious impact sources.
- Diagnostics now count airborne droplets and their clearance above the local surface, in addition to the existing water mass, CFL and finite-state checks.

## What falling water does now

- A droplet that strikes water spreads a ring. Short ripples run on an iWave-style layer (Tessendorf) with the deep-water dispersion the first-order bulk solver would smear out. They ride the current, reflect off solids and die in foam and thin swash.
- Landing spray presses on the bulk solver as a momentum-only pressure impulse, so heavy falls move real water without changing its volume.
- Hard landings throw a smaller droplet back up, for two generations at most. On stone a droplet loses most of its normal speed and skids or shatters, and it leaves a wet spot at the height it hit.
- Ejections come in pulses that share a strength and lean, so spray rises as clumps rather than a steady drizzle. Drag is now quadratic and set by size: fine spray hangs as mist while heavy drops fly nearly ballistic. Previously larger drops had more drag.

## Scope and checks

This is a **hybrid rendering simulation**: shallow-water bulk flow plus ballistic 3D spray. Spray is driven by flow proxies and feeds back through pressure, ripples and foam, but its mass is not exchanged with the bulk water, and strike strengths are tuned for appearance rather than derived from real droplet mass. The main water surface is still a heightfield and cannot form a genuine overturning liquid sheet. No claim of full 3D bulk-fluid physics or an exact video match is made.

Use `?debug=1` for live r187/frame/timing diagnostics, **D** for an explicit GPU snapshot and **H** to hide the diagnostic overlay. `?still=1` disables wave forcing; `?paused=1` starts paused. These readbacks are requested checks, not per-frame CPU transfers.

See [measured results and screenshots](review/secondary-splashes/RESULTS.md). `tests/verify.html` has a **Falling-water impact** check. Earlier review results remain historical. The rejected volumetric MLS-MPM experiment is retained separately at `prototype-3d/`, with its limitations documented in `review/fluid-3d/RESULTS.md`; it is not the default viewer. The exact pre-splash main files are backed up under `previous/pre-r187-splashes/`, and the files before this pass under `previous/pre-secondary-splashes/`.

Official release: [Three.js r187](https://github.com/mrdoob/three.js/releases/tag/r187).
