# Second Pro review: implementation and measured results

The confirmed precision, camera and normal issues are repaired in the WebGL heightfield while preserving the redesigned ruins. This is **not completion of every review gate or of the proposed 3D fluid solver**. Raw browser observations are in `runs/`; the supplied review and patch kit are retained alongside this report. Earlier reports and the sent ZIP describe historical code.

## Changes and scope

| Review finding | Current response |
| --- | --- |
| N1: small-wave deadband | Removed. Face reconstruction and pressure/mass terms retain the free-surface difference. Depth changes accumulate relative to initial depth; reference depth has FP32 high/low components and a relative initial surface level. No equilibrium threshold erases a resolved gradient. |
| N2: wave mass hidden by tank normalization | Reports now normalize residual to the initial L1 disturbance. Reference storage retains tiny per-tick updates instead of adding them into the full depth each step. |
| N3: cell-centre CFL is inadequate | Ledger now uses actual reconstructed HLL face signal speeds, including ghost states. **Adaptive stepping, shared precomputed face fluxes and a donor-volume positivity limiter are still unimplemented.** |
| N4: camera lag | Optical matrices update after OrbitControls changes the camera and before capture. The moved-camera and settled-pose fixture images match. |
| N5: cut-face/refraction path | Uses local height above bed, bounds the refracted ray by the block exit, handles axis-parallel rays, and avoids repeating the shadow sample. **General foreground/disocclusion classification and true water entry/exit thickness remain approximate.** |
| N6: dry-wall normals | Production height extension tracks validity; normal derivatives use valid wet neighbours. A flat water/high-wall GPU fixture returns vertical normals. |
| N7: incomplete evidence | Complete state cadence comparisons; source-hashed schema-2 records; peak, energy, width and disturbance mass; outgoing residual explicitly labelled a proxy. Broad gauges, spectra, dam-break and moving-equilibrium cases remain future validation. |
| N8: appearance and startup | Earlier new ruins/contact/clarity changes are preserved. The scene renders during chunked prewarm. Frame timing excludes pauses and records 1,800 raw intervals. Decorative spray, foam stretching and heightfield impact shapes remain approximations. |

The review pressure patch alone left about 4.87% pulse-relative mass error (`wave-pressure-only.json`), so applying it verbatim was insufficient. Reference-depth accumulation and retaining the small face difference in the HLL terms were added and tested. An intermediate implementation preserved mass but introduced shoreline drift; the final reference surface representation fixes it without restoring the deadband. Historical intermediate files are outside `runs/` and are not current-build evidence.

Internal `reference-v2` layout is documented in the root README. `snapshot().state` uses Float64 only to sum the actual stored FP32 reference high/low/offset components for diagnostics; it is not a separate simulated volume. `stateRaw` exposes the actual GPU offset/momentum/ledger texture. Rendering and transport use a resolved FP32 depth texture.

## Actual GPU results

All 15 numerical cases and the optics fixture contain the same 23 current source hashes. The contact fixture is separately bound by this folder's manifest and uses the same production shader source. Runtime tests are WebGL executions in the Codex in-app browser, not a CPU port. The test canvas is 32 × 32 with 32 × 32 spray textures; their execution times are **not** representative full-scene performance. Gravity is 7.2 in uncalibrated scene units.

| Case | Measured result |
| --- | --- |
| Still beach, 512 × 256, 60 simulated seconds | Wet elevation RMS 1.040e-15; maximum wet speed 0; mass residual 0; no foam or spray. |
| Gaussian pulse, depth 2, 2 seconds, default grid | Speed error 0.1161%; disturbance-relative mass residual **0.000950%**. |
| Tiny standing waves | Amplitudes 0.00002 and 0.001 evolve with fitted amplitude ratios 0.279327 and 0.279327; linear prediction 0.281200. Raw states are bit-identical after shifting the flat bed by 100 units. Also pass at 360 and 1024 grids. This is not an exhaustive amplitude/wavelength sweep. |
| Outgoing pulse after 4 seconds | Residual/input peak 0.02760%; disturbance-relative mass residual 0.002166%. **This is not a reflection coefficient.** |
| 10 seconds at 30 / 60 / 120 fps and jitter/stalls | All conserved and auxiliary fields bit-identical after explicit backlog catchup, with zero nonfinites. The jitter/stall case needs two catchup updates. |
| Ruins/rocks collision envelope | 419 triangle-ray samples, including 355 masonry samples; maximum height error 4.749e-07. |
| Forced beach, 120 simulated seconds | Maximum face CFL 0.442924; zero negative-depth corrections; relative bulk mass residual 4.85302e-05%. |
| Late 30-second mean volumes | Relative change 0.03383%. This remains a phase-dependent descriptive comparison, **not** a modulation-independent return-flow/trend validation. |
| Paused camera orbit fixture | Matrix error 0; 0 different image channels between the moved and settled camera. It exercises a checkerboard tank and foreground rod, but does not certify all foreground refraction. |
| High-wall normal/contact fixture | Normal deviation 0; all eight directional-foam/wet-history checks pass. |

### Resolution evidence

Forced-beach figures are after 10 seconds; wave metrics are after 2 seconds on a flat tank.

| Grid | Solver Hz | Max face CFL | Relative bulk mass residual | Wave peak retained | Wave width ratio | Wave energy retained |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 360 × 180 | 480 | 0.425260 | 2.59224e-07% | 76.719% | 1.3367 | 76.749% |
| 512 × 256 | 720 | 0.409092 | 8.2531e-06% | 81.729% | 1.2600 | 81.812% |
| 1024 × 512 | 1320 | 0.462627 | 8.09045e-06% | 89.564% | 1.1589 | 89.650% |

All three forced cases have zero nonfinites and zero recorded negative-depth correction. Wave peak and width improve monotonically with refinement, but the default grid loses **18.27% of peak amplitude**. The proposed 90% peak-retention gate is **not met**, even at the finest tested grid. Passing speed and mass gates must not be described as full waveform accuracy. The first-order solver remains diffusive.

## Actual rendered scene and interactions

The final scene was inspected at 1280 × 720 physical pixels with benchmark pixel ratio 1, then at a 390 × 640 viewport. The new columns, fallen drum, stairs, terrace and broken upper wall remain. `preview.jpg` and the root `preview.png` show the final code at the reproducible 7.5-second paused view. Orbit changes the view; R restores the camera; Space pauses and resumes; solver tick counts remained exactly 60,780 during a paused orbit/reset check. The final console check returned no warnings or errors. Reduced-motion handling was not newly emulated in this pass.

With other numerical test tabs closed, **1800 playing-only frame intervals over 29.9999 seconds** measured p50 **16.70 ms**, p95 **17.50 ms**, p99 **17.70 ms**, max **17.70 ms**. Backlog at the sample was 0.5333 ms; overloaded was false. Raw intervals are retained. This is one local playback sample: no per-pass GPU timers, five-minute thermal run, memory budget or 3D headroom claim.

Node clock tests pass at all four configured solver rates, including frame grouping, stalls, reset and invalid inputs. All application/test JS in the source manifest passes `node --check`.

## Remaining work and preserved evidence

The next numerical work is shared conservative face fluxes, donor-volume positivity and adaptive signal-speed control, followed by broader rest/wet-dry/boundary and moving-flow validation. The next real 3D milestone is the isolated density-solved tank described in `kit/beach-second-review/CODEX_NEXT_MILESTONE.md`; it has not been built or coupled. The existing surface cannot curl over, detach bulk water, or flow underneath masonry. Foam and spray remain visual particles.

The original `review/sea-reviewed-update.zip` is unchanged: CRC check passed and all 65 archived entries match `review/UPDATED_MANIFEST.json`. Its SHA256 is `2fbaeca83af54098adf73c21352e7cf81cacdd889ae0516fbf84258165f47211`. The guarded legacy `tests/package_review.py` targets the earlier review bundle and rejects stale source/schema records; it was not used to overwrite that archive. The source before this pass remains in `previous/pre-second-review/`.

The pre-existing local server on port 8012 remains running for the user. This report records a bounded repair of the heightfield, not every acceptance gate in Pro's proposed roadmap.
