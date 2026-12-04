# Codex implementation brief

Rebuild this as a live interactive 3D beach with **corrected offshore shallow water plus a bounded, pressure/density-solved 3D liquid surf zone**. The existing heightfield cannot produce an overturning crest. Keep camera orbit/pause/reset and focus on water motion and readability. No video, screenshot or image-generated substitute.

## P0: surgical repair and diagnostics

1. Work on a branch/copy of the submitted files. Apply `first-aid.patch` against the original `project/app.js` and `project/water.js`. It fixes dropped time, fixed transport cadence, stationary dry-obstacle foam, false render-only slope foam, stationary ground wetness, diagnostic geometry-consistent normals, time-scaled forcing/emission and common spray gravity. Keep all original source line references in the review meaningful by retaining the baseline.
2. Compile every shader and execute the scene on the target browser. The review only verified JavaScript parsing, patch applicability, CPU equation probes and extracted scheduling. Do not claim the patch is visually validated.
3. Add deterministic tick/seed, `reset`, `stepTicks`, `snapshot`, `diagnostics` APIs and debug views for h/eta/q, wet mask, foam source/coverage, normals, depth and collision. Record time backlog, volume/source/correction ledger, pre-clamp depth, nonfinite count, CFL bounds, particle count and per-pass CPU/GPU timings.

## P1: numerical correctness

4. Split `water.js` into `swe.js`, `simulation-clock.js`, `water-transport.js` and rendering responsibility. Adopt a fixed macro tick initially 1/120 s with CFL-safe SWE subcycling; fixed auxiliary cadence independent of display FPS. Never silently discard elapsed time. Report overload and reduce optional rendering/detail before changing physical time.
5. Preserve hydrostatic reconstruction. Implement verified multidimensional CFL control and shared-face positivity/draining limitation, with explicit correction accounting. Set one unit/gravity convention after revisiting stability. Replace per-step forcing with physical-time relaxation, then implement incoming-characteristic wave generation/outgoing absorption and source/return-flow accounting. Validate before adding second-order reconstruction.

## P2: geometry and rendering

6. `shore.js` must return the actual collider meshes. `collision.js` must derive the SWE height envelope and 3D collision/SDF from those same meshes, including reachable stairs. Separate terrain from rock top envelopes in the 3D domain.
7. `water-renderer.js`: share one displayed-height field between displacement and normals; preserve wet/dry contacts. Render opaque scene color/depth, then coherent water front depth/thickness/refraction/environment reflection and shadowed foam in linear HDR, with one exposure/tone/output conversion. Use common optical conventions on cut faces. Include offscreen antialiasing and foreground/disocclusion rejection. Restore microdetail only after macro geometry passes.

## P3: smallest viable 3D breaking prototype

8. Add `gpu/nearshore.wgsl`, `gpu/neighbors.wgsl` and `nearshore-fluid.js`. Put the interface in nonbreaking water around shore-distance s=5-7; extend possible run-up/colliders to s=24. Start around 40k real liquid particles, hard initial cap 80k, and derive spacing from measured wet volume. Prototype 120 Hz and 3-4 density iterations, adapting based on density and collision errors. Detect all neighbor/particle capacity overflows. Include wall density support, not just SDF push-out.
9. Require an actual overturning lip and impact in a foam-free side view before porting decorative materials. Fine foam/spray may be cosmetic, but bulk liquid must have density/pressure interaction and reconstructed volume/surface. Clearly label unresolved sub-particle detail and artificial vorticity/surface effects.
10. `coupling.js`: one owner per liquid volume; shared signed volume and horizontal-momentum transfers; fractional particle-volume reservoir included in mass; donor limits; count crossings once; return outgoing characteristics. Test two-way transfer and reflection. A one-way forced visual patch is an intermediate prototype, not a completed conservative hybrid.

## P4: backend and performance

11. Vendor the required official pinned r182 WebGPU/TSL distribution and licenses; migrate `ShaderMaterial`/`onBeforeCompile` code to a compatible unified backend. Do not bridge live WebGPU compute to WebGL through per-frame CPU readback. Keep the corrected WebGL baseline as an explicitly limited fallback.
12. Cache displayed height/normal fields; start foam/flow at solver resolution; keep conserved state FP32; use suitable scalar/bounded formats; avoid nearest-filtered advection; cap cosmetic spray and profile mist overdraw. Replace blocking prewarm with a useful initial frame or validated versioned state checkpoint. Do not increase every resolution.

## Acceptance gates

- Stationary water for 60 simulated seconds: wet-interior eta RMS<1e-4, max speed<1e-3 outside dry-epsilon band, relative mass drift<1e-5, no generated foam/spray.
- Forced/hybrid mass residual<1e-4 including boundary flux, source, particles and fractional reservoir; report corrections separately and reject persistent clipping.
- Small-wave speed within2% of sqrt(g h) in the SWE canonical case; wet/dry/front error converges with refinement; open-boundary reflected amplitude<=.1 in the specified band.
- 30/60/120fps and stalls: same ticks/forcing/auxiliary schedule at equal physical times, no silently lost time, states within documented floating-point tolerance.
- 360x180/512x256/1024x512 with safe dt: no NaNs/material negative depths, valid CFL, no hidden mass creation or speed-cap crutch.
- 3D interior density RMS initially<=1%, p99<=3%, collision fidelity, real overturning without foam; conservative seam and returning waves verified.
- Actual scene transmission, coherent cut faces, grazing Fresnel, shadowed foam, no foreground depth leaks or double output conversion; compare normal/depth views and an orbit.
- Reference landmark target RMS<=5px at 1280x720; multi-crest timing/run-up comparison when footage can be decoded. Do not optimize solely to one still or cite the old 2.3 px code comment as evidence.
- On a named target desktop at 1280x720 physical pixels: initial p95<=33.3 ms while simulation stays in real time, no growing backlog; 60 fps is a later measured gate. Report shader compile/startup, CPU/GPU times and memory honestly.

If the bounded 3D prototype cannot meet the measured quality/runtime gate, explicitly evaluate a newly baked **3D geometry/particle/volume cache**. Camera, lighting and time remain interactive; forcing and obstacle changes require rebake. Prove cache size, topology handling, memory and streaming before selecting it. Never silently replace the scene with footage or advertise a cosmetic heightfield as physically matching the nine-million-particle reference.
