# r187 splash pass — observed results

Build `r187-splash-5`, checked October 31, 2026 in the in-app browser. Main renderer and matching addons use the official Three.js r187 build. Original transparent water optics and redesigned ruins remain active. The volumetric experiment remains separate.

## Visual verification

The actual page was observed in multiple wave phases at narrow and desktop layouts. Upward and outward spray is visibly above the rocks and columns, with falling droplets and white surface wash. `phase-a.jpg` and `preview.jpg` show different final-build wave phases; `impact-narrow.jpg` is the current narrow layout. This is a visual-effects improvement, not validation of an overturning liquid sheet.

## Captured GPU state and playback

| View | Drawing buffer | Sim time (s) | Active / airborne droplets | Max surface clearance | Frame median / p95 (ms) |
|---|---:|---:|---:|---:|---:|
| Narrow | 975 × 1261 | 76.248 | 8,552 / 6,351 | 3.047 | 32.80 / 34.90 |
| Desktop | 1280 × 720 | 52.532 | 19,885 / 14,527 | 1.690 | 16.80 / 34.10 |

Frame intervals are browser animation timings, not per-pass GPU timestamps. The desktop path uses the app's `benchmark=1` drawing ratio of 1 at 1280 × 720; the narrow path uses the ordinary pixel ratio cap of 1.5 at 650 × 841 CSS pixels. Some measurements were taken with both test pages loaded. These are observed samples, not hardware-independent performance guarantees.

Both captured states have zero nonfinite values and zero negative-depth correction. The maximum recorded CFL remains below 0.5. Narrow and desktop bulk-water mass residuals relative to boundary exchange are -4.33e-08 and 2.15e-07, respectively. Spray is cosmetic and excluded from that mass accounting.

The one-second unforced calm-water control has exactly zero flow, foam and spray. All eight production-shader contact checks pass: incoming flow produces impact foam; retreating, tangential and stationary fields do not; wet-height history and dry-wall normal handling remain correct. No console warnings or errors were captured in either final viewer. The edited JavaScript parses successfully.

## Physical scope

The bulk surface remains a shallow-water heightfield. Spray particles move in three dimensions under gravity and drag and collide with the sampled solid envelope or descending water surface. Their emission is driven by flow-based impact and crest proxies. Foam and spray do not exchange mass with bulk water. The height envelope cannot model arbitrary undercuts, and no true curling-breaker or full 3D bulk-fluid claim is made.

## Reproduce

Open `/` or `/?splash=5`. Add `debug=1` for diagnostics, D to sample GPU state, H to hide the overlay, Space to pause/resume, and R to restore the camera. `/tests/contact.html?splash=5` runs the directional contact checks. `/?splash=5&still=1&time=1&paused=1&debug=1` reproduces the calm control. `source-manifest.json` fingerprints the final runtime and matching vendor files. Earlier 3D and review artifacts remain untouched.
