## Verdict

**The update is materially better, but the numerical validation is stronger on appearances than on wave accuracy. Retain this baseline offshore, with corrections before conservative 3D coupling.**

Several first-review defects were actually repaired: elapsed time is retained, auxiliary transport has a fixed cadence, stationary obstacles no longer manufacture foam through the old mechanism, collision geometry is substantially more faithful, and submerged objects are now visible through the water.

There are also two confirmed regressions:

1. **The equilibrium “equalization” can freeze physically nonflat water**, with behavior that changes under grid refinement and a vertical change of coordinate origin.
2. **Refraction can reconstruct depth using a stale camera orientation during orbit.**

The existing tests do not adequately expose either problem. They also permit substantial errors relative to the small waves being tested.

### Deliverables

- [SECOND_REVIEW.md](https://chatgpt.com/library?file_id=libfile_6922c13556088191887f2be7c051eae4&account_id=personal) — complete review, derivations, findings, validation cases and implementation plan.
- [beach-second-review-kit.zip](https://chatgpt.com/library?file_id=libfile_2cce6e91473c8191879af6d42f3e5ca7&account_id=personal) — three applicable patches, combined candidate source files, reproducible CPU probes and results, validation record, and a file-level Codex brief.

**Execution limits:** I verified all **65 manifest entries**, read the live source and tests, inspected the current images, and independently ran the CPU checks described below. I **could not execute WebGL**: the connected browser context was unavailable, and the cloud browser could not reach the local server. I did not observe updated animation or obtain playable reference motion. Your supplied WebGL measurements remain your observations, not my independently reproduced results.

All source references below refer to the **unchanged updated `sea/` package**.

---

## 1. What improved, and what did not

| First-review issue | Status | Assessment |
|---|---|---|
| Lost simulation time at lower display rates | **Resolved for ordinary stepping** | Integer ticks retain backlog. Independent irregular/stalled clock replay passes after catch-up. |
| Display-dependent foam/flow/spray updates | **Resolved for ordinary stepping** | Auxiliary transport runs at 60 simulated Hz. Prewarm still abbreviates spray history. |
| Stationary dry-obstacle foam; shader-only slope foam | **Resolved mechanism** | Source gradients are wet-aware and motion-gated; rendering uses transported coverage. |
| Fixed timestep, depth clipping, arbitrary velocity cap | **Partially resolved** | Grid-dependent steps and diagnostics help; cap removed. Actual interface CFL and positivity control remain absent. |
| Offshore reflecting wall and interior forcing strip | **Partially resolved** | Correct subcritical characteristic signs and boundary-volume accounting. Reflection and mean-flow validation remain inadequate. |
| Approximate obstacle collision envelopes | **Mostly resolved** | Actual transformed triangles include stairs. A small terrain-versus-rendered-mesh discrepancy remains. |
| Normal/displacement mismatch | **Partially resolved** | Shared display cache helps, but dry obstacle heights still contaminate cached normals near contacts. |
| Fake transmission and inconsistent cut faces | **Partially resolved; new regression** | Scene color/depth and foam shadows improve the image. Camera reconstruction and optical-path errors remain. |
| Spray gravity and scale | **Partially resolved** | Gravity and cadence agree; projected size is still empirical and spray remains cosmetic. |
| Nearest-filtered advection fallback | **Resolved for transport** | Explicit bilinear transport is implemented. Other display sampling still falls back to nearest filtering. |
| Advected ground wetness | **Partially resolved** | Wetness stays in place; the material’s vertical wetness mask still uses fixed world height. |
| Startup and GPU cost | **Partially resolved** | Caching, smaller auxiliary textures and reduced particles help. Substantial prewarm and diagnostic bandwidth remain. |
| Equilibrium handling | **Regressed in generality** | Exact rest is partly obtained by erasing sufficiently small physical gradients. |
| Real 3D breaking and conservative coupling | **Unresolved, correctly acknowledged** | The next milestone should establish this independently of beach rendering. |

The current reference and orbit images show **better underwater visibility and a more coherent cut face**. They also still show broad glossy surface bands and strongly stretched white coverage. Those are visible still-image findings. Claims about temporal sticking, flicker, impact timing or reference wave cadence require animation evidence.

---

## 2. Numerical method: what is correct

The pressure-residual formulation is **not missing the bed source**.

The state is

\[
U=(h,q_x,q_y)=(h,hu,hv),
\]

and the normal momentum flux contains \(hu^2+\tfrac12gh^2\). Hydrostatic reconstruction normally adds the cell-side correction

\[
\tfrac12g(h_C^2-h_*^2).
\]

The common cell pressure \(\tfrac12gh_C^2\) cancels between opposite faces. Therefore using the residual

\[
F_{\mathrm{HLL}}-\tfrac12gh_*^2
\]

in `swe.js:55–69` is algebraically valid. **Do not add another centered bed-slope source.** The underlying construction is consistent with hydrostatic reconstruction; the separate elevation-threshold modification is the problem. [fu_mi_publications](https://publications.imp.fu-berlin.de/478/?utm_source=chatgpt.com)

Internal mass fluxes also remain algebraically conservative: adjacent cells evaluate the same oriented face mass flux. Symmetric elevation equalization does not itself insert an explicit mass source. Floating-point accumulation can nevertheless produce measurable mass residuals.

### Boundary signs and return current

At the left boundary under subcritical flow,

\[
R_+=u+2c \quad\text{enters},\qquad R_-=u-2c \quad\text{leaves}.
\]

The signs in `swe.js:34–37` are correct.

For the intended simple wave, \(u=2(c-c_0)\), expansion gives

\[
\langle hu\rangle
=\frac34\frac{c_0}{h_0}\operatorname{Var}(\eta)+O(\eta^3).
\]

Thus the `.75` coefficient in `returnSpeed` has a defensible second-order derivation. **It does not guarantee zero mean boundary discharge.**

Only the incoming invariant is prescribed. While the outgoing invariant remains \(-2c_0\), the ghost state becomes

\[
u=2(c_T-c_0)-U_r/2,\qquad c=c_T-U_r/4.
\]

Initially, only half the intended return velocity appears, together with a mean-depth change. The full background current can develop as outgoing information changes. **Do not blindly double the coefficient.** Measure the actual long-time discharge and water-level response.

The implementation also always prescribes one invariant. That becomes inappropriate for supercritical inflow or outflow, where the characteristic count changes. Either enforce a documented subcritical operating range or implement the appropriate switching.

---

## 3. Ranked new and remaining findings

### 1. High — confirmed regression: the equilibrium fix freezes real waves

**References:** `swe.js:13`, `swe.js:41–49`.

The equalization condition is based on neighboring elevation differences:

```glsl
abs(e0-e1) <= 2e-7 * max(1., max(abs(e0),abs(e1)))
```

It does not establish that the state is an equilibrium. It simply removes sufficiently small gradients.

I tested the source branches using FP32 depths, flat bed, zero momentum and

\[
h_i=\operatorname{float32}
\left(3.35+2\times10^{-5}\cos\frac{2\pi(i+1/2)}{N}\right).
\]

| Grid width | Surviving reconstructed face differences | Source-implied behavior |
|---:|---:|---|
| 128 | 76 | Pressure forces exist |
| 360 | 0 | Exactly frozen |
| 512 | 0 | Exactly frozen |
| 1024 | 0 | Exactly frozen |

The stored peak-to-peak variation is approximately \(3.9816\times10^{-5}\). This is a representable nonconstant profile. Once all faces are equalized, the zero-flux branch keeps it frozen indefinitely.

A second counterexample is more revealing: at 512 cells, amplitude `.001` produces forces with bed elevation zero, but freezes after raising both bed and free-surface datum by 100 while retaining the same water depths.

**Consequence:** behavior depends on amplitude, resolution and arbitrary vertical origin. Exact zero velocity in the rest test is therefore not unqualified evidence of better physics.

**Fix:** remove the deadband and improve arithmetic without deleting gradients. The supplied numerical patch uses:

```glsl
void reconstruct(
    float h0, float b0, float h1, float b1,
    out float hl, out float hr
){
    hl = max(0., h0 - max(b1-b0, 0.));
    hr = max(0., h1 - max(b0-b1, 0.));
}
```

Inside `flux()`, form pressure differences before the HLL combination:

```glsl
float pl = .5*uG*(hl-hSelf)*(hl+hSelf);
float pr = .5*uG*(hr-hSelf)*(hr+hSelf);

vec2 fl = vec2(hl*ul, hl*ul*ul + pl);
vec2 fr = vec2(hr*ur, hr*ur*ur + pr);
```

Then return `f.y` directly, rather than subtracting self-pressure afterward. The complete applicable replacement is in `pressure-deadband.patch`.

The equivalent flux algebra passed **100,096 CPU comparisons**, with maximum scaled discrepancy \(3.55\times10^{-13}\).

**Important limit:** removing the deadband does not solve every precision problem. At depth 3.35, FP32 spacing is about \(2.38\times10^{-7}\). Small per-tick depth increments can be below half that spacing. Accurate small-wave propagation may require a conserved depth perturbation around a fixed reference, or compensated accumulation.

**Verification:** amplitude, wavelength, datum and grid sweeps; measure phase, amplitude and disturbance mass. This small-amplitude defect does **not** explain the entire large visible wave failure.

---

### 2. High — confirmed measurement problem: wave-scale mass errors are hidden by tank-scale normalization

**References:** `water.js:263–274`; `tests/verify.js:71–94`; supplied wave and reflection JSON records.

Recalculating your supplied records gives:

| Supplied case | Unexplained volume residual | Initial pulse excess volume | Residual relative to pulse |
|---|---:|---:|---:|
| Small-wave propagation | +0.00592412 | ≈0.12162144 | **4.87%** |
| Outgoing-pulse case | +0.01817894 after boundary accounting | ≈0.12160330 | **14.95%** |

These are calculations from your observations, not GPU reproductions.

The wave test checks speed and nonfinite values, **but no mass criterion**. The outgoing-pulse test divides its mass error by the roughly 975-unit reservoir. That makes a substantial disturbance-scale error look insignificant.

The source does not justify blaming a missing mass flux. Repeated FP32 depth updates and cumulative boundary-ledger rounding are plausible contributors. Establish the cause with controlled arithmetic variants.

**Fix:** report all three:

- Absolute residual.
- Residual divided by total water volume.
- Residual divided by initial disturbance L1 volume or relevant exchanged volume.

Use the actual stored initial state, and include any compensation component in physical volume.

**Verification:** for the named small-wave tests, require disturbance-relative mass residual below 1%, together with waveform accuracy. The supplied observations would fail that new gate.

---

### 3. High — confirmed remaining gap: the reported CFL does not bound the actual solver interfaces

**References:** `swe.js:15–16`, `24–37`, `65`, `70–72`; `water.js:12–15`.

The diagnostic uses interior cell velocities and celerities. It omits the actual reconstructed HLL signal speeds and incoming ghost states.

A source-derived example at 512×256, 720 Hz, flat depth 3.35, \(t=0\), with accepted `waveScale:5` gives:

- Reported cell-centre CFL: **0.289475**.
- Ghost depth: **7.605675**.
- Ghost velocity: **4.977693**.
- HLL right-going speed: **12.377751**.
- Conservative interface estimate: **0.510706**.

At a dry dam front, \(h_L=2,h_R=0,u=0\), the HLL front speed is **7.589466**, twice the wet-cell celerity used by the simple diagnostic.

These are counterexamples to the diagnostic’s sufficiency, **not reproduced instability results**.

**Fix before coupling:**

1. Compute one oriented flux per face.
2. Evaluate speed bounds from those same reconstructed and ghost states.
3. Subdivide nominal ticks deterministically using those bounds.
4. Add a shared donor draining/positivity mechanism with a compatible bed-pressure treatment.
5. Retain correction accounting and reject unsupported states.

A per-cell `max(h,0)` is not a substitute. Nor is multiplying each cell’s outflow independently, which would break shared-face conservation.

**Verification:** dry dam breaks, diagonal fronts, strong permitted forcing, wet/dry obstacles and multiple grids. Require no material clipping, no hidden velocity cap, and recorded interface bounds.

---

### 4. High — confirmed rendering regression: stale camera orientation during orbit

**References:** `water-optics.js:89–94`; `app.js:122–123`; pinned `OrbitControls.js:697`, `three.core.js:13978,13992`, `three.module.js:17137`.

The sequence is:

1. OrbitControls changes position and calls `lookAt()`.
2. In this Three.js version, `lookAt()` updates the world matrix **before** changing the quaternion.
3. The optics code copies that matrix.
4. The renderer subsequently updates the camera and renders depth with the new orientation.

Depth and its reconstruction can therefore use different camera transforms.

A deliberate CPU camera-move test with the vendored library produces a **6.8526-unit difference** in a reconstructed point. That is a counterexample under a substantial test move, not a claimed typical per-frame visual error.

**Exact fix:** before publishing the optics matrices:

```js
camera.updateWorldMatrix(true, false);
shared.uProjection.value.copy(camera.projectionMatrix);
shared.uInvProjection.value.copy(camera.projectionMatrixInverse);
shared.uCameraWorld.value.copy(camera.matrixWorld);
```

Included in `render-fixes.patch`.

**Verification:** pause the simulation and orbit a submerged checkerboard. Compare a moving-camera frame with a fresh render at the identical final pose. Settled screenshots do not test this defect.

---

### 5. High/medium — confirmed optical-path errors; general foreground rejection remains unproven

**References:** `water.js:185–192`; `water-optics.js:29–50`.

Two errors interact:

- Every cut-face fragment passes the **full column height**, instead of its remaining height above the bed.
- The refracted path is capped by a distance measured along the **unrefracted camera ray**.

Changing only the first can leave the old result unchanged because the second cap still dominates.

For a disclosed flat-floor fixture, the current calculation misses the correct refracted bed hit by **0.198970 scene units**, and uses thickness **3.60482 instead of 3.79639**. The paired correction matches the analytic CPU fixture to floating-point precision.

The patch changes the cut-face argument to:

```glsl
max(vWorld.y - vBed, 0.)
```

and calculates the local bottom estimate along the refracted ray, bounded by the block exit. It also fixes axis-parallel slab division: `sign(0.) * epsilon` is still zero.

**Remaining problem:** this condition is only a heuristic:

```glsl
shiftedDepth > gl_FragCoord.z
```

It compares depths from different camera rays. A positive dot product merely places the candidate in a forward half-space; it does not establish ray membership or the first submerged hit.

**Concrete follow-up:** render water entry/exit information and test a bounded refracted segment against scene depth using consistent projected-ray depth. Reject foreground, invalid-depth and disoccluded samples. Keep the offscreen fallback explicit.

**Verification:** analytical tank and cut faces, submerged checkerboard, foreground rods, shallow slopes, viewport edges and silhouette orbits. The supplied patch repairs the local estimate; it does not claim general refraction correctness.

---

### 6. Medium — confirmed: dry obstacle heights still contaminate cached normals

**References:** `water.js:96–110`, `119`, `137`, `175–176`.

Wet elevation extends one cell into dry geometry. The next dry cell reverts to its high bed. The central-difference normal can therefore sample a solid-height jump, and interpolation carries that normal back into wet fragments.

An included stationary high-wall fixture produces a **33.26° difference** between cached shading normal and rendered triangle normal at a fragment with interpolated water depth 1. This is a constructed source-level counterexample, not an angular measurement from the beauty render.

**Fix:** use a validity-aware height extension wide enough for both derivative and interpolation stencils, wet-aware one-sided derivatives at contacts, and valid-normal extension into the interpolation band.

Add a separate actual-geometry normal view using fragment derivatives. That is a diagnostic; adopting it everywhere introduces mesh faceting and is not a complete smooth-normal solution.

**Verification:** foam and detail disabled, flat water beside a high wall and cylinder, with grid alignment and camera angle varied.

---

## 4. The current tests need stronger adversarial cases

### The speed test can pass almost no wave

The existing centroid calculation ignores amplitude fidelity. I constructed a translated Gaussian retaining only **1% of its amplitude**. It still passes the current speed gate with **0.0287% speed error**.

That is a counterexample to the measurement, not a claim that your solver lost 99%.

Measure peak, width, phase, energy and disturbance mass. A correct centroid is only one property of a useful wave.

### The “reflection” result is a residual-wave proxy

`tests/verify.js:87–90` measures the maximum disturbance left in the domain after four seconds. It does not separate reflected energy from:

- Numerical damping before the pulse reaches the boundary.
- Transient tails.
- Roundoff background.
- Actual reflected waves.

Your implementation report acknowledges this, but `reflectedAmplitudeRatio` is still an overstrong raw field name.

Use elevation and discharge gauges, directional-wave decomposition, and a matched propagation control. The harness patch renames the result to `residualToInputAmplitudeRatio`.

### Bit-identical cadence is useful, but narrowly tested

The current GPU test lasts two seconds and omits flow coordinates, spray velocity and the ledger. It ends before the first flow-coordinate reset.

I independently verified that the clock preserves ordered solver/transport events under irregular intervals and stalls after backlog catch-up. That is a real improvement. It does not establish that rendering keeps up in real time.

The patch extends the test to ten seconds, compares all relevant fields as actual 32-bit words, rejects nonfinite values, and reports explicit catch-up work.

### Two adjacent volume means are not a drift proof

Your reported late-window change is **0.0635%**. Moving the comparison windows five seconds earlier gives **1.927%**; ten seconds earlier gives **1.368%**.

The modulated forcing is not phase-locked to those 30-second windows. This does not prove accumulation, but it also does not prove zero mean inflow. Record signed boundary discharge, mean level and trends over many cycles, with window sensitivity.

### Collision results are accurate for a limited sample

I reproduced the 64 raycasts and the reported maximum error, approximately **\(2.16\times10^{-7}\)**.

However, those samples cover **38 of 127 colliders**, only one post cap, and no terrain-only cells. The envelope starts from analytic terrain and only raises it to triangles, effectively taking the maximum of two slightly different surfaces. I measured a worst terrain discrepancy of approximately **0.002121 scene units**.

This is a small consistency issue, not the main visual failure. Test each collider, footprint edges and terrain strata. If rendered triangles are authoritative, initialize from them rather than retaining an unreported analytic maximum.

### One record is not bound to the current harness schema

`gpu-wave-speed-512.json` contains `sourceVolume`; current `water.js:272` emits `boundaryVolume`, and the harness spreads that object unchanged.

This does not establish that the measurement is false. It establishes a provenance gap. The patch adds source hashes and capture metadata and prevents the packaging script from silently reusing old-schema observations as current results.

---

## 5. Why the current water still looks glossy and stretched

The updated stills do not support calling the entire water body an opaque black sheet: submerged rocks are visibly clearer, especially in the orbit view.

They do support several remaining mechanisms:

- **Broad analytic reflections:** `water-optics.js:24–27,58` supplies a studio gradient and lobe, without scene reflections. That produces broad bands that can dominate shape perception.
- **Strong absorption in arbitrary scene units:** the green coefficient is 1.5, giving transmission \(e^{-3}\approx0.05\) over two units. Dark water is not intrinsically wrong, but optical scale is uncalibrated.
- **Anisotropic foam before advection:** `water.js:155–156` includes frequency ratios of 7.5 and approximately 5.5. The pattern is already elongated before flow stretches its coordinates.
- **First-order numerical diffusion and display smoothing:** both suppress structure. Increasing procedural detail cannot restore missing bulk wave dynamics.
- **Contact-normal contamination:** the confirmed wet/dry normal error can create reflective streaks unrelated to actual surface shape.

Evaluate neutral, foam-free geometry first. Then add scene/environment reflection, controlled roughness and properly scaled absorption. Foam should have separately inspectable source, amount, age and rendered coverage. It remains cosmetic.

### Three.js checks that should not be “fixed”

I checked the pinned implementation:

- `sampler2DShadow` is compatible with the directional shadow depth texture in this r182 build.
- Multisample depth **is resolved**.
- The ordinary intermediate target uses linear output, followed by screen conversion.
- The shadow map is static after initialization.

There is no supported finding of a packed-depth mismatch, missing depth resolve or double sRGB conversion in that path.

There is a remaining edge limitation: copying one resolved depth into the canvas loses original per-sample coverage. That needs a dedicated silhouette test; it is not an independently observed leak here.

---

## 6. Performance: the evidence does not establish headroom for 3D

Your supplied desktop result is **16.7 ms median / 17.5 ms p95 over the last 240 RAF intervals** on the named M5 device. At 60 Hz, that represents roughly four seconds.

It lacks raw intervals, per-pass GPU timing, long-run thermal behavior and phase coverage. Paused intervals can enter the same window. It is a valid short playback observation, not a hybrid performance budget.

The numerical harness renders to **32×32** and uses a **32×32 particle texture**. Its 1024-grid run is not a representative beach-rendering benchmark.

**Code-derived workload estimates:**

| Grid | Solver rate | Cell updates/second |
|---|---:|---:|
| 360×180 | 480 Hz | 31.10 million |
| 512×256 | 720 Hz | 94.37 million |
| 1024×512 | 1320 Hz | 692.06 million |

Doubling both grid dimensions raises this solver workload by **7.33×**, because the timestep also shrinks.

The default prewarm submits approximately **6,540 offscreen passes before the first visible frame**. Chunking preserves event-loop responsiveness but does not remove that cost.

Priorities:

1. Show a useful first frame immediately.
2. If mid-wave startup is necessary, use a versioned complete checkpoint or optional background prewarm.
3. Measure solver, transport, display preparation, opaque pass, resolve/copy, water and spray separately.
4. Reduce unnecessary diagnostic bandwidth and duplicated work before increasing resolution.
5. Preserve adequate precision in conserved state; do not convert absolute flow coordinates indiscriminately to half float.

For the first bounded 3D prototype, use **p95 ≤33.3 ms at 1280×720** with no growing backlog as an initial gate. A planning split of 20 ms simulation, 8 ms rendering and 5 ms other work is a **target, not an estimate of achieved performance**.

---

## 7. Chosen next milestone

**Build an isolated 3D liquid tank before coupling it to this beach.**

I recommend a bounded position-based liquid prototype with a genuine density-constraint solve. PBF is a practical prototype route, but its projection damping, artificial cohesion and timestep dependence must be measured and disclosed. Published PBF results are not browser benchmarks. [matthias-research.github.io](https://matthias-research.github.io/pages/publications/pbf_sig_preprint.pdf?utm_source=chatgpt.com)

Use one native WebGPU device for compute and diagnostic rendering. Keep the current r182 WebGL fallback operational. This isolated prototype can add no JavaScript dependency; it still requires a WebGPU-capable browser and secure origin.

Do not transfer live particle data through CPU readback into WebGL every frame. For eventual Three.js integration, vendor the appropriate pinned WebGPU/TSL distribution and port the materials. The current `ShaderMaterial` and `onBeforeCompile` code cannot simply follow a renderer import change. [threejs.org](https://threejs.org/manual/pages/webgpurenderer?utm_source=chatgpt.com)

Start around **32,000 particles**, with a **64,000 hard cap**, deriving spacing from actual seeded volume. Include:

- Gravity and predicted positions.
- Bounded neighbor search with overflow detection.
- Density constraints.
- Solid boundary density support, not only collision push-out.
- Collision response and velocity recovery.
- Particle and reconstructed-volume diagnostics.

Use a fixed-volume piston-generated shoaling pulse and a separate column/obstacle impact test. No SWE coupling yet; no bulk particle injection; no foam or spray overlay.

**The gate:** an actual liquid lip extends over an air gap at least three particle spacings high, persists for at least two ticks, impacts and reconnects. Confirm the gap and connection in particle/density diagnostics so surface filtering cannot fabricate them.

Require constant particle mass, interior density RMS ≤1%, p99 ≤3%, no persistent penetration beyond 0.25 spacing, no neighbor overflow, and convergence under smaller timesteps/more iterations.

This demonstrates approximate 3D liquid behavior. It does **not** demonstrate conservative hybrid coupling. That later requires one owner per volume, signed two-way mass and horizontal-momentum transfer, a fractional-volume reservoir, donor limits and explicit pressure/wall-force accounting.

---

## Ready-to-paste Codex implementation brief

> **Architecture:** retain the corrected r182 WebGL SWE fallback; build a separate bounded WebGPU density-solved 3D tank. Couple only after both components pass their own physical tests.
>
> **P0 — baseline correctness**
>
> 1. Apply `pressure-deadband.patch`, `render-fixes.patch`, then `review-harness.patch` on a copy/branch. Compile all shaders and rerun browser tests. These patches were not WebGL-validated by the reviewer.
> 2. In `swe.js`, retain the correct hydrostatic pressure-residual formulation; remove gradient equalization. Improve depth/ledger accumulation precision without deleting physical disturbances.
> 3. Add `swe-fluxes.js`: shared oriented face fluxes, actual reconstructed/ghost speed bounds, deterministic substeps and compatible donor draining/positivity.
> 4. Extend `water.js` and tests with disturbance-relative mass, momentum/external-force accounting, true wave gauges and complete auxiliary snapshots. Preserve source hashes in every result.
>
> **P1 — rendering**
>
> 5. In `water-optics.js`, refresh camera matrices before uniform publication, correct local refracted distances, and add water-entry/exit-based foreground rejection. In `water.js`, repair wet-contact normal extension. Test paused orbit, analytic thickness, foreground rods and cut faces before appearance tuning.
>
> **P2 — genuine 3D proof**
>
> 6. Create `prototype-3d/{index.html,app.js,device.js,fluid.js,solids.js,renderer.js,tests.js}` and `gpu/{neighbors,fluid,surface}.wgsl`.
> 7. Use one WebGPU device, roughly 32k particles with a 64k cap, fixed-volume seeding, density constraints, solid boundary support and explicit capacity checks. Start at 120 Hz with error-driven substeps/iterations. Keep foam, cosmetic spray and vorticity forcing disabled initially.
> 8. Demonstrate a resolved air gap, overturning lip, impact and reconnection in side view, orbit and density diagnostics. Require constant particle mass, interior density RMS ≤1%/p99 ≤3%, bounded penetration and timestep convergence.
>
> **Acceptance**
>
> - Rest: eta RMS <1e-4, speed <1e-3, bulk mass residual <1e-5, no generated foam/spray.
> - Waves: speed error ≤2%, disturbance-mass residual <1%, measured amplitude/width/energy and refinement convergence; no artificial pinning.
> - Stability: actual face bounds, no material clipping or hidden velocity cap.
> - Cadence: complete state agreement at equal ticks under 30/60/120 fps, jitter and stalls; explicit backlog.
> - Initial 3D runtime target: p95 ≤33.3 ms at 1280×720 on a named device, no growing backlog, raw CPU/GPU timings and explicit memory/capacity limits.
> - Do not label a one-way particle layer a conservative liquid solution. Conservative SWE/3D coupling is a subsequent, separately tested milestone.