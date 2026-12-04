# Coastal ruins: implementation and verification

The user explicitly requested **different ruins**, superseding preservation of the original architecture. The separate design critique and exact clarification are retained in [BRIEF.md](BRIEF.md). The pending technical-review ZIP remains unchanged.

## Changes

- `ruins.js` builds a new coastal terrace and colonnade: three broken fluted columns, a stump, a fallen drum, stone bases, rubble, worn tread stones, interrupted masonry walls, and an upper landing. Static masonry is merged into two meshes; those exact meshes feed the collision envelope.
- `shore.js` uses warm limestone against quieter, cooler rocks. Wet materials gain a restrained sheen as well as darkening. Their height mask follows recent water contact rather than a fixed world-height cutoff.
- `water-transport.js` creates impact foam from velocity directed into a terrain/obstacle slope. Parallel and retreating flows do not produce that impact source. Contact height and wetness history stay at their world location and dry with time. The contact model samples a small neighbourhood; it does not simulate vertical spray wetting.
- `water.js` starts the foam pattern from isotropic texture samples, letting the flow deform it. `water-optics.js` reduces absorption and the broad reflected highlight so submerged sand and stone are readable. Reflection is still an analytic environment, and refraction is still a screen-space approximation.
- The camera includes the taller ruins. The cutaway shadow is lighter. The core solver, simulation clock and collision rasterizer are byte-for-byte unchanged from the snapshot in `previous/pre-ruins-redesign/`.

## Checks run on the final geometry

| Check | Result |
| --- | --- |
| Actual WebGL contact shader | All 7 checks pass: incoming impact, no retreat/parallel/stationary impact, water-height contact, drying, adjacent wall contact |
| Lake at rest, 512 × 256, 60 simulated seconds | Speed 0; foam 0; spray 0; elevation RMS 1.156e-07 |
| Frame cadence, 30 / 60 / 120 fps | State, all foam/contact channels, and spray bit-identical after 2 simulated seconds |
| Mesh collision | 419 samples, including 355 selected from masonry; maximum error 4.749e-07 scene units |
| Forced beach, 512 × 256, 120 simulated seconds | No nonfinite state or depth corrections; maximum cell-centre CFL 0.4237; accounted mass residual 2.727e-06 |
| Late 30-second mean volumes | Change 0.0338% between seconds 60–90 and 90–120 |
| Smaller grid, 360 × 180, 10 simulated seconds | No nonfinite state or depth corrections; maximum cell-centre CFL 0.4026 |
| JavaScript syntax and existing Node clock suite | Pass |
| UI | Orbit, R camera reset, Space pause/hold/resume, 390 × 640 narrow view; no application error shown |

The expanded collision check initially caught a 5.303e-04-unit mismatch. Strong damage on thin blocks could fold the bevel/corner faces. Bounding displacement by bevel size and limiting corner removal to 32% of block thickness corrected the geometry; the original failure is retained in `collision-before-corner-fix.json`. The test threshold was not relaxed.

## Playback and screenshots

At 1280 × 720 physical pixels, with the simulation playing and the test tab closed, the last 240 browser frame intervals measured **16.7 ms median / 17.6 ms p95**, with **1.122 ms** backlog. Capture: 2026-10-31T02:56:43.920Z. These are local browser frame intervals, not per-pass GPU timings or a cross-device guarantee.

`view-7.5.jpg` and the project's `preview.png` show the final design at simulation time 7.5. `orbit.jpg` shows another angle. `narrow.jpg` is a real 390 × 640 browser viewport. `controls.json`, `live-gpu.json` and `console.json` record the playback checks; the final-load console warning/error list is empty. Raw numerical reports are adjacent JSON files. Reduced-motion startup logic is unchanged; a new OS reduced-motion toggle was not exercised.

## Remaining limits

The fluid is still a shallow-water heightfield. Foam/spray do not provide genuine overturning, detached bulk liquid, underwater tunnels or conservative 3D coupling. Fixed timesteps, the depth clamp, approximate open boundary, and the limitations described in the prior technical report remain. Architecture and appearance have changed; this is not a claim of an exact video reconstruction or completion of the pending 3D solver work.

To reproduce, serve `sea/` on port 8012, open `/tests/contact.html` and `/tests/verify.html`, and run the listed checks. Reload the physics harness before changing grid/bed. `node tests/clock.test.mjs` runs the clock suite. The server used for the preview was already running and remains available.
