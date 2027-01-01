# Enterprise lighting

The packed output lives in `assets/light/`. Normal development, builds and offline use need no cloud access. Recompute affected light fields after changing geometry, deck layout or airframe topology.

## Reproducing the fields

Run the preparation commands from the project root with the project dependencies installed. Use fresh staging folders. Transfer only the generated geometry.mjs and Python scripts to each compute environment. Crew also imports trace.py. For flow, copy bake/surface.py directly into a fresh staging folder. The lighting jobs use Node, Python, NumPy and NVIDIA Warp (tested with warp-lang 1.18) on CUDA. The wave and texture job uses CuPy with SciPy and the matching CUDA toolkit. Its only inputs are trial.py and stations.json.

| Prepare locally | Staging folder | Compute in staging folder |
| --- | --- | --- |
| `node bake/prepare.mjs` | .qa/trace | `python3 -u trace.py` |
| `node bake/prepare.mjs --extra` | .qa/extra | `python3 -u trace.py meshes --extra` |
| `node bake/prepare.mjs --aviation` | .qa/refinedGPU | `python3 -u trace.py meshes --aviation` |
| `node bake/prepare.mjs --crew` | .qa/fourthGPU | `python3 -u crew.py` |
| Copy surface.py | .qa/flowGPU | `python3 -u surface.py` |
| `node bake/sea-trial.mjs` | .qa/trialGPU | `python3 -u trial.py` |

Copy each job's out directory back into its matching local folder. From the project root, run the following with Pillow and NumPy installed.

```sh
node bake/pack.mjs
node bake/pack-crew.mjs
python3 bake/pack-surface.py
python3 bake/pack-trial.py
npm run build
```

## What the browser samples

| Receiver | Fields | Representation |
| --- | ---: | --- |
| Deck and parade | 4 | 1024 × 4096, 512 sky rays per texel |
| Hangar floors | 12 | 512 × 512, overhead lamp visibility |
| Island | 3 | 176 × 272 × 176 local volume per era |
| Airframes and components | 146 | Four bits per vertex, smoothed across connected faces |
| Hull sides | 3 | Two 6144 × 384 fields packed vertically per era |
| Aircraft contact | 36 | 384 × 384 per type and pose, rotated and faded in flight |
| Crew | 220 | Vertex visibility in the reference pose |
| Wear and foam | 3 | 2048 × 2048 single-channel textures |

Distances and reach are in model metres. These fields approximate diffuse occlusion. They do not simulate moving geometry bouncing light onto its surroundings. A geometry fingerprint selects the aircraft field. A missing match retains the original vertex colors. If gzip decompression is unavailable, the simulator uses its original contact shading. The separate sky photographs are encoded in logarithmic radiance and remain independent of the geometry bake.

## Free surface and materials

The waterline export uses all 665 sections from the simulator. In ship coordinates the mean flow points along positive Z. A smoothed pressure patch based on the waterplane drives a damped linear gravity-wave response on a padded 8192 × 4096 grid with 0.25 m spacing. Removing the static response gives zero displacement at rest. Depth weighting, damping and the pressure profile are estimates. This is a free-surface approximation, with no submerged body solver or sea-trial calibration.

The packer stores the positive half-plane from −178 to +254 m in 16 tiles at two-knot intervals. Signed square-root encoding preserves detail near zero. The wake shader decodes and interpolates the two adjacent speeds before calculating slope, steepness, foam production and advection. Time-dependent wind waves, hull-relative motion, an empirical breaking ridge and four propeller streams are separate terms. Spray follows an analytical linear-drag trajectory.

The three dermis channels encode fine relief, pigmentation and hair coverage over 80 mm. The coating channels encode grain, salt deposits and pitting. The materials use different scale and flow directions on the aircraft and hull. Both tiles originate on 4096² grids and are filtered to 2048² before encoding.

## Sky encoding

The sunset texture uses the top 1024 rows of the 4096 × 2048 Radiance HDR version of [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky). It was decoded to linear RGB with Three.js HDRLoader. Each channel is stored as an 8-bit value, `clamp(round(20 * (log2(linear + .001) + 6)), 0, 255)`, then JPEG-compressed. Load the texture as data without sRGB conversion. The shader in `src/sea.js` decodes it before filtering for reflections. The measured sun center lies at 0.59985 of the panorama width and about 6.06° elevation.

## Rebuilding close-up faces

The offline build already includes the generated mesh and texture. To regenerate them, use the [MakeHuman MPFB data](https://github.com/makehumancommunity/mpfb2/tree/113dd36d0fc07068651ce4a9b12e9afd437e0f8e/src/mpfb/data) and [CC0 system pack](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip). See the [asset license](https://static.makehumancommunity.org/mpfb/faq/use_in_closed_source.html). MPFB program code is not part of this build.

1. Place `3dobjs/base.obj` in `.qa/mh/` and save the system pack there as `sys.zip`. The pack used here has SHA-256 `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107`.
2. From `targets/macrodetails/`, save `{group}-male-{age}.target.gz` as `.qa/mh/{group}-{age}.gz`. Use `caucasian-young`, `african-young`, `asian-young` and `caucasian-old` for the four group and age combinations.
3. Run `uv run --with pillow --with numpy python bake/heads.py` at the repository root. This clips above the collar, fits the heads at the eye joints, refines the surface and generates `src/head-data.js` and `assets/light/faces.jpg`. Packed points use 0.01 mm increments. This describes storage precision only.
4. If the geometry changed, repeat the crew lighting run above. The GPU job receives the geometry generator and two tracing scripts. Neither the original archive nor the skin maps are required by the ray tracer.

## Spray

A separate runtime pass on floating-point render targets writes each spray launch into one texel of a 512 × 428 RGBA32F buffer. The emission shader overwrites a texel only on a new lifetime or reset. The vertex shader integrates drag analytically from the stored state. This pass runs on the local device.

## Surface maps

Use a clean directory such as `.qa/materialGPU/` and copy only `bake/surfaces.py` into it. Run `python3 -u surfaces.py` there on CUDA with NumPy, SciPy and CuPy. The generator uses fixed seeds and writes six linear fields to `out/`. Keep the original `.qa/flowGPU/out/bubbles.r8` from the surface.py run. From the project root, run `uv run --with numpy --with pillow python bake/pack-surfaces.py`, then `npm run build`. The packed maps in `assets/materials/` are already included, so playing or building requires none of these tools.

| Map | Size in pixels | Local surface data |
| --- | --- | --- |
| epoxy | 2048 × 2048 | Rolled grit, broken binder, scratches |
| touchdown | 1536 × 8192 | Paired tire transfer in a 24 × 160 m zone |
| strake | 2048 × 2048 | Paint roughness, deposits carried by runoff, flakes |
| lacquer | 2048 × 2048 | Polishing lines, patch variation, aft trails |
| cotton | 2048 × 2048 | Thread crossover, compression, uneven dye |
| spume | 2048 × 2048 | Previous bubble density, stretched cell walls, brightness |

The swatches start at 4096 × 4096 and are filtered before packing. The larger touchdown field is computed at its final resolution. Shaders use these scalar channels to modulate color, roughness or normals. They carry no baked sun direction.


## Animated surface fields

These are illustrative periodic fields. The browser samples them against the live jet, garment and wave positions. The deck reflection uses a separate live render of nearby geometry. No GPU rental is required for playback.

- Run `motion.py` with CuPy and SciPy on CUDA in an empty staging directory. Place the returned `out` folder in `.qa/motionGPU/`. This generates the two components of the optical gradient, a damped membrane response and a downhill film-flow field.
- Run `glints.py` with the same dependencies. Place `polish.rgb` in `.qa/glintsGPU/out/` and `caustic.r8` in `.qa/raysGPU/out/`. Passing `--water-only` skips the acrylic coating.
- Run `python3 bake/pack-motion.py` with NumPy and Pillow from the project root. Each 8 × 6 atlas is decoded as 48 slices in the viewer, with trilinear filtering across the loop boundary. Rebuild with `npm run build`.
