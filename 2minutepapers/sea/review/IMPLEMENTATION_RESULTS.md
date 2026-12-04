# Review implementation and validation

This is a repaired WebGL shallow-water fallback. It is **not a completed 3D liquid reconstruction** of the reference. The original GPT-6 Pro review and implementation brief are retained in `pro-response/beach-review/`; the initial source is retained in `../previous/pre-pro-review/`.

## Implemented

The first-aid patch was applied, then extended with a modular integer simulation clock, 60 Hz auxiliary transport, grid-dependent timesteps, an exact resting-equilibrium pressure residual, explicit volume/correction accounting, and removal of the velocity cap. The offshore forcing strip and reflecting wall were replaced with an incoming-characteristic/outgoing-characteristic boundary and an approximate second-order return current.

Rocks, posts and stairs now supply their actual transformed collision triangles. Display height is cached and shared by geometry/normals/cut faces. Water samples actual opaque scene color/depth, uses common linear-light optical conventions on the surface and cut faces, and receives real shadows on foam. Mist, procedural relief and microdetail were reduced/filtered. Ground wetness is stationary; foam cannot arise from stationary dry-obstacle slopes; advection uses explicit bilinear sampling.

## Actual WebGL measurements

These execute the browser shaders, not just a CPU port. The scene uses gravity 7.2 in uncalibrated scene units. Rendering tests used a MacBook Air with Apple M5 and 16 GB RAM in the Codex in-app browser.

| Check | Result |
| --- | --- |
| Lake at rest, 512 × 256, 60 simulated seconds | Maximum speed **0**; foam **0**; active spray **0**; wet-interior elevation RMS **1.154e-07** |
| Resting relative mass residual | **-4.425e-08**; includes initial CPU/GPU FP32 quantization |
| 30 / 60 / 120 rendered updates per second, 2 simulated seconds each | State, foam and spray arrays **bit-identical**, 1440 solver ticks and 120 auxiliary ticks |
| Small Gaussian-wave propagation, flat bed, depth 2, 2 seconds | **3.748996** versus sqrt(g h) **3.794733**; error **1.21%** |
| Outgoing small Gaussian pulse, flat bed, 4 seconds | Residual peak **1.98%** of input amplitude (target <10%); not a broadband reflection proof |
| Mesh collision envelope, 64 obstacle-cell samples | Raycast comparison maximum height error **2.160e-07** |
| Beach, 120 simulated seconds | No nonfinite values or negative-depth corrections; maximum cell-centre CFL **0.4238**; relative accounted mass residual **2.298e-06** |
| Average volume over seconds 60–90 / 90–120 | **297.848794 / 298.037852**; change **0.0635%** |

### Forced beach, 10 simulated seconds

| Solver grid | Solver Hz | Maximum cell-centre CFL | Relative mass residual | Negative-depth correction volume |
| --- | ---: | ---: | ---: | ---: |
| 360 × 180 | 480 | 0.4060 | 1.178e-07 | 0 |
| 512 × 256 | 720 | 0.3921 | 2.195e-07 | 0 |
| 1024 × 512 | 1320 | 0.4433 | 3.358e-07 | 0 |

All three runs have zero nonfinite values and zero negative-depth corrections. Mass residual is `(volume - initialVolume - signedBoundaryVolume - correctionVolume) / initialVolume`. Instantaneous total volume oscillates as waves cross the open boundary; that exchange is not a leak. The long-run comparison uses 30-second means rather than unrelated single frames.

The Node clock tests also pass at 240/480/720/1320 solver Hz, including 30/60/120 fps for a minute, a half-second stall, backlog recovery, reset and invalid input. This scheduler check is separate from GPU simulation. All application/test JavaScript parses.

## Rendering and playback

At **1280 × 720 physical pixels**, the final live scene measured **16.7 ms median / 17.5 ms p95** over its last 240 animation-frame intervals, while playing with **0.333 ms** simulation backlog. These are browser frame intervals, **not per-pass GPU timer measurements**. Capture timestamp: 2026-10-31T02:11:51.151Z. This is one local-device sample, not a cross-device performance guarantee.

The main scene compiled and rendered without console warnings/errors. Orbit, reference-camera reset and pause were exercised. A 390 × 640 CSS-pixel iframe fixture confirmed narrow framing. The browser viewport override did not reliably update the existing page, so the iframe was used instead. Its inspection helper logged a MutationObserver TypeError absent from the application/vendor sources; the scene itself rendered. That tooling event is not counted as a clean iframe-console run.

`../preview.png` and `pro-response/updated-reference-view.png` show the final scene at simulation time 7.5. `pro-response/updated-orbit-view.png` shows another camera angle. `pro-response/narrow-layout.png` shows the narrow iframe fixture. Other captures and the pre-fix failure are historical diagnostics, not claims about the final state. The pre-fix default-grid resting test exposed small spurious currents; the final pressure formulation brings those velocities to zero.

## Still required for the requested exact reconstruction

- A pressure/density-solved 3D nearshore liquid domain, real overturning/impact, reconstructed volume/surface, and conservative two-way coupling. None of the current foam/spray is a substitute for that liquid.
- General adaptive interface-CFL control and a verified shared-face positivity/draining limiter. Fixed substeps are validated for the tested scene only; the depth clamp still exists and is accounted for.
- Broader wave-spectrum reflection/convergence tests, 3D density/collision gates, per-pass GPU timings, and overload quality adaptation.
- Scene/environment reflections beyond the analytic studio approximation, robust offscreen refraction, and multi-frame comparison against the reference. No exact landmark error or frame-identical timing is claimed.

The existing [3D implementation brief](pro-response/beach-review/CODEX_IMPLEMENTATION_BRIEF.md) remains the continuation plan. This repair does not claim completion of its P3/P4 work.

## Reproduce

Run `python3 -m http.server 8012 --bind 127.0.0.1` in the scene directory, open `/tests/verify.html`, and run the named cases. Reload when changing grid or bed. Run `node tests/clock.test.mjs` for the clock. Use `/?debug=1&benchmark=1` at 1280 × 720 CSS pixels for one physical pixel per CSS pixel. Raw records are in `pro-response/`; hashes of the packaged source are in `UPDATED_MANIFEST.json`.
