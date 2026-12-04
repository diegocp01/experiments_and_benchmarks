# Beach Scene: second independent review

## Verdict

**This is a materially improved shallow-water fallback, but it is not yet a trustworthy offshore component for conservative 3D coupling.** Keep the scene, clock, modular structure, corrected foam transport, collision meshes and the basic hydrostatic finite-volume formulation. Correct the new small-gradient deadband, camera-matrix regression, optical path errors and measurement blind spots before treating the baseline as validated.

The updated images show a real improvement in submerged-object visibility and the cutaway water body. The surface still reads as broad glossy lobes with strongly stretched white material around obstacles. Some of this is the remaining heightfield approximation and first-order numerical diffusion; some is rendering and foam design. The tiny-wave deadband is a real numerical regression, but its default amplitude scale is much too small to explain the entire visible sheet.

**Next milestone:** an isolated, bounded, pressure/density-solved 3D tank that demonstrates a foam-free overturning lip, impact and reconnection. Do not begin with a particle overlay on the beach. Do not claim conservative hybrid liquid until volume ownership and signed two-way mass/momentum transfers are separately implemented and tested.

## Evidence and limits

I read the updated README, IMPLEMENTATION_RESULTS, all ten live source files, browser harness, supplied raw records, original review/patch and relevant pinned Three.js r182 code. All **65 listed manifest entries** match their byte counts and SHA-256 hashes; the manifest itself is the only unlisted file. This verifies archive integrity, not the provenance of a browser run.

I inspected preview.png, updated-reference-view.png, updated-orbit-view.png and narrow-layout.png. The first two are identical. The bottom of reference/compare.png is historical and was not treated as current.

Independently executed here: the supplied Node clock tests; irregular/stalled clock replay; the 64 collision raycasts through vendored Three.js; additional terrain/collision comparisons; FP32 reconstruction branch counterexamples; 100,096 pressure-flux algebra comparisons; characteristic/CFL calculations; camera/refraction/normal math probes; and synthetic counterexamples to the supplied wave metrics. Scripts and outputs are included. CPU probes are not bit-exact shader execution.

**I could not run the current WebGL scene or harness.** The connected browser context was unavailable; the cloud browser could not reach the local server and returned connection refused. I did not observe updated animation, shader compilation, GPU timings or actual moving refraction. I also could not obtain playable reference motion in this environment. Every WebGL result below is explicitly attributed to your supplied records, not an independent reproduction. The attached patches are applicable and syntax/algebra checked, but still require browser validation.

All file:line references refer to the unchanged updated package, with the `sea/` prefix omitted. Historical first-review line numbers are not reused.

## 1. Status against the first review

| First-review finding | Status | Assessment of the updated code |
|---|---|---|
| Heightfield cannot form the target breaking topology | Unresolved, explicitly acknowledged | Correctly documented. No 3D bulk liquid or conservative coupling exists. |
| Lost time and display-dependent transport | Resolved for ordinary stepping | Integer ticks retain backlog; auxiliary transport runs at 60 simulated Hz. Independent clock stress passes. Prewarm spray history remains a separate reproducibility exception. |
| Stationary dry-obstacle foam and shader-only slope foam | Resolved mechanism | Wet-only gradients and motion gates replace the old false source; display coverage now comes from transported foam. Supplied still-water record supports this case. Foam appearance/lifetime are not thereby physically validated. |
| Uncontrolled fixed timestep, depth clamp, speed cap | Partially resolved | Grid-dependent steps, diagnostics and removal of the velocity cap are improvements. Interface CFL and a positivity/draining mechanism are still absent. |
| Offshore reflecting wall/interior forcing | Partially resolved | Incoming/outgoing characteristic signs are correct for subcritical flow; west-boundary mass is metered. Return-current balance and reflection are incompletely tested. |
| Approximate obstacle ellipsoids and absent stairs | Mostly resolved | Transformed triangles now supply the envelope. Terrain-only cells retain a small analytic-versus-mesh discrepancy. Undercuts remain outside SWE. |
| Inconsistent displaced geometry and normals | Partially resolved | Display cache and improved detail derivatives help. Dry-cell normal contamination remains; finite-difference normals are still not exactly the derivative of the rendered triangles. |
| Fake transmission, unrelated cut-face optics, missing foam shadows | Partially resolved; new regression | Actual scene color/depth and real shadows are substantial changes. Camera reconstruction can use stale orientation; refraction/thickness and edge rejection remain approximate. |
| Spray gravity, birth timing and scale | Partially resolved | Gravity and update cadence now agree. Point-size projection and startup history remain empirical. Spray remains cosmetic and uncoupled. |
| Nearest-filtered advection fallback | Resolved for transport | Explicit bilinear transport is present. Float display/state sampling still becomes nearest-filtered without the extension. |
| Advected ground wetness | Partially resolved | Wetness remains spatially fixed, but rock wetting still uses a fixed world-height mask. |
| Excess work, bandwidth and startup | Partially resolved | Caching, smaller foam targets and fewer particles help. Always-on RGBA32F diagnostics, prewarm, resolved-depth composition and absent GPU pass timings remain concerns. |
| Equilibrium preservation | Regressed in generality | Exact zero rest velocities were obtained partly by deleting sufficiently small physical gradients. Pressure-residual algebra itself is valid. |

## 2. Re-derivation of the numerical method

The evolved state is $U=(h,q_x,q_y)=(h,hu,hv)$. With length unit $L$ and seconds, $h,b$ have units $L$, $q$ has units $L^2/T$, and $g$ has units $L/T^2$. The normal flux is

\[
F(U)=(hu,hu^2+\tfrac12gh^2,huv).
\]

The second horizontal solver axis points toward world negative z. The normal/transverse swaps in swe.js:60-69 and the corresponding world-normal sign are consistent.

At each face, hydrostatic reconstruction uses depths above the higher bed. In the original formulation, the local momentum correction is $g(h_C^2-h_*^2)/2$. The same cell pressure $gh_C^2/2$ occurs on opposite faces and cancels in the divergence. Thus swe.js:55-69 may validly use $F_{HLL}-gh_*^2/2$ in its place. **The bed source is not missing; adding a separate centered bed-slope force would double count it.** This is the well-balanced hydrostatic-reconstruction construction [R2].

However, the current flux still forms large pressures and subtracts the self-pressure afterward (swe.js:17-19). Factoring the pressure difference before HLL improves conditioning without changing the real-arithmetic method. Separately, swe.js:46-47 modifies the reconstructed states themselves. That modification is not an algebraic rearrangement and is the source of the new deadband.

Mass is algebraically conservative across internal faces: each side evaluates the same mass flux in the same face orientation. The symmetric elevation equalization does not create an explicit mass source. West-boundary exchange is accumulated in state.w (swe.js:79); the other three boundaries reflect (38-39). The negative-depth clamp adds mass and that addition is separately metered (70-71). Direct FP32 updates and cumulative FP32 ledgers can still produce an unexplained residual.

Momentum is changed by bed pressure, boundary/wall forces, the semi-implicit drag and the dry-cell reset. The drag at swe.js:74 has a Manning-like $g n^2 |u|/h^{4/3}$ form with $n^2=.0011$; it is dimensionally plausible given a declared scene-unit convention. The .002 depth cutoff is an explicit thin-film model: subthreshold mass can remain while momentum is discarded. Neither choice is a positivity theorem. Gravity remains 7.2 in uncalibrated scene units, consistently used by spray. Changing it without changing forcing and timestep is not a standalone improvement.

### Characteristic boundary and return flow

For subcritical flow at the left boundary, $R_+=u+2c$ enters and $R_-=u-2c$ leaves. The signs and inversion at swe.js:34-37 are correct. They do not apply unchanged to supercritical inflow/outflow, where the number of incoming characteristics changes.

For the simple-wave target $u=2(c-c_0)$, expansion with $h=h_0+\eta$ gives

\[
u=c_0\eta/h_0-\tfrac14c_0\eta^2/h_0^2+O(\eta^3),\qquad
\langle hu\rangle=\tfrac34c_0\operatorname{Var}(\eta)/h_0+O(\eta^3).
\]

The coefficient in `returnSpeed=.75*c0*variance/(h0*h0)` is therefore reasonable for a second-order uniform return-current target. It is **not a zero-discharge guarantee**. Only $R_+$ is changed. While $R_-=-2c_0$, the ghost state becomes $u=2(c_T-c_0)-U_r/2$, $c=c_T-U_r/4$: initially half the intended current, plus a mean-depth shift. Once the outgoing background includes the return flow, the full current can emerge. Do not blindly double the coefficient. Measure actual mean discharge and mean level, including modulation and reflected waves, before changing it.

The offshore fundamental remains only moderately shallow, and its higher harmonics are less so. First-order HLL adds numerical diffusion; depth-averaged hydrostatic SWE is nondispersive. Those approximation errors remain even after implementation bugs are repaired. Their exact contribution to the submitted animation has not been measured.

## 3. Ranked new and remaining findings

Severity **High** means material correctness, interpretation or integration risk; **Medium** means a bounded quality/portability/cost problem. A source-derived counterexample is distinguished from a measured GPU or visible artifact.

### N1. High, confirmed regression: equilibrium equalization pins real waves

**References:** swe.js:13,41-49.

The condition uses arbitrary neighboring elevation differences, not a known equilibrium state. A nonflat surface can therefore be classified as rest. The included FP32 face probe uses flat bed, zero momentum and

\[
h_i=\operatorname{float32}\{3.35+2\times10^{-5}\cos[2\pi(i+1/2)/N]\}.
\]

At N=360,512,1024, every face is equalized; line13 then returns zero flux everywhere. The nonflat profile, with stored peak-to-peak range $3.9816\times10^{-5}$, is frozen indefinitely by the source branches. At N=128, 76 face differences survive. Refinement can therefore change a moving solution into a frozen one. At N=512, an amplitude .001 profile has forces with bed 0, but freezes when bed and free-surface datum are both raised by 100 with the same stored depths.

**Consequence:** amplitude-, grid- and datum-dependent suppression of small waves and an overly flattering rest result. This small-amplitude defect does not explain the entire visible wave failure.

**Fix:** apply pressure-deadband.patch: remove threshold equalization, use bed-difference reconstruction and factor pressure differences inside HLL. Then implement a fixed-reference perturbation or compensated depth representation if small-wave tests still lose increments. At depth 3.35, FP32 ulp is about 2.38e-7; a 2e-5-amplitude long wave changes depth by only about 3.5e-8 per 720 Hz step. Deleting the deadband alone cannot fix that accumulation problem.

**Verify:** amplitude and wavelength sweeps, vertical-datum shifts, refinement, Fourier phase/amplitude and perturbation mass. Rest should satisfy a finite numerical tolerance; bit-zero velocity is not a superior physical criterion.

### N2. High, confirmed evidence defect: bulk normalization hides wave-scale mass errors

**References:** water.js:263-274; tests/verify.js:71-94; supplied gpu-wave-speed-512.json and gpu-reflection-512.json.

The supplied wave record gains **.00592411685** volume without boundary inflow or clipping. Its initial Gaussian excess is approximately **.12162144**, so the residual is **4.87% of the signal**. The reflection record has an unexplained **.0181789384** after boundary accounting, approximately **14.95% of the initial pulse excess**. Dividing by tank volumes of582 or975 conceals this scale. These are calculations from supplied observations, not rerun GPU results.

The wave pass condition checks speed and nonfinites only. The reflection pass checks bulk-normalized mass. The internal flux algebra remains conservative; FP32 state accumulation and boundary-ledger rounding are plausible causes, not a uniquely established diagnosis.

**Fix:** report absolute, bulk-relative and perturbation-relative residuals, using the actual stored initial state. Compare FP64 reference arithmetic with compensated/reference-state variants. Include any compensation channel in physical volume. Keep a separate signed boundary ledger. Do not hide a known signal-scale residual by loosening the rest tolerance or adjusting forcing.

**Verify:** perturbation residual below1% of initial L1 disturbance volume for the named small-wave test, with phase/amplitude convergence. A claim of conservative coupling additionally needs horizontal momentum and external-force ledgers.

### N3. High, confirmed remaining safeguard gap: measured CFL is not a safe face bound

**References:** swe.js:15-16,24-37,65,70-72; water.js:12-15; tests/verify.js:69,109.

The diagnostic omits actual reconstructed HLL speeds and ghost states. A source-derived flat-depth 3.35 example at 512x256/720Hz, t0, accepted `waveScale:5` reports centre CFL .289475, while the boundary ghost has depth 7.605675, velocity 4.977693 and right-going HLL speed 12.377751. The conservative interface estimate is .510706. At a dry dam front hL=2, hR=0, u=0, the HLL front speed is 7.589466 although the largest cell celerity is 3.794733. These demonstrate a blind spot, not a reproduced crash.

**Fix:** store one oriented flux per face; compute speed bounds from the same reconstruction and ghost state; choose dt using those bounds, conservatively targeting .45 initially. Subdivide nominal integer ticks deterministically. Add a shared donor draining/positivity limiter. For each cell, compute available volume divided by proposed positive outward volume over dt; a face uses its donor's factor, consistently in both cells. Integrate the momentum/pressure source treatment with the chosen well-balanced positivity scheme; independently clipping cell momentum or height is not an equivalent fix. Keep corrections visible and fail unsupported states.

WebGL global reduction/readback can be expensive at 720 Hz. Measure that cost. An interim fixed-step mode must explicitly enforce an admissible state/forcing envelope; it cannot claim arbitrary input stability. WebGPU later permits a more natural GPU scheduler, but it does not supply the numerical proof.

**Verify:** dry dam breaks, diagonal fronts, strong allowed forcing, wetting/drying around stairs/posts, multiple resolutions and forced ghost extremes. No material negative-depth correction; record actual interface bound and limiter activity before accepting coupling work.

### N4. High, confirmed rendering regression: stale camera matrix during orbit

**References:** water-optics.js:89-94; app.js:122-123; vendor/three/addons/controls/OrbitControls.js:697; vendor/three/three.core.js:13978,13992; vendor/three/three.module.js:17137.

`lookAt()` updates the world matrix before changing the quaternion. In the ordinary orbit path, the optics code copies matrixWorld before the renderer refreshes it. Opaque depth is rendered with the new orientation, but reconstruction can use the preceding orientation.

An independent vendored-r182 CPU example produces a matrix coefficient discrepancy 0.19618 and a 6.85261-unit reconstructed-point error after a camera move. This is a code-path counterexample, not a measured visual glitch of that magnitude in normal playback.

**Consequence:** refraction/absorption can swim or jump while orbiting even with paused simulation. Still captures cannot exclude it.

**Fix:** call `camera.updateWorldMatrix(true,false)` before copying the optics matrices. Included in render-fixes.patch.

**Verify:** paused-water orbit with a submerged checkerboard; matrices used to reconstruct depth must match those used to generate it. Reproject known points within one pixel over the complete orbit and zoom range.

### N5. High, confirmed limited optical path: cut-face distance and foreground classification

**References:** water.js:185-192; water-optics.js:29-50.

The cut face passes the full water-column depth at every fragment, while the local bottom-intersection estimate needs the remaining vertical distance from that fragment. The path is additionally capped by an unrefracted camera-ray distance, which can be shorter than the refracted path. Fixing only the cut-face argument can therefore leave the wrong result unchanged.

For a disclosed flat-floor/cut-face fixture, the old sample misses the true refracted bed hit by .198970 scene units and uses thickness3.60482 instead of3.79639. The paired correction reaches the analytic hit to double precision in this CPU fixture. The patch also replaces `sign(0)*epsilon` slab divisions, which still divide by zero, and rejects projected points behind the camera.

**Remaining limitation:** comparing shifted scene depth with the original fragment depth compares different camera rays. Positive dot product is not proof that the candidate lies on the refracted ray or behind the water entry at the shifted pixel. A depth-field counterexample is original water.80, shifted water.90, shifted opaque.85: the current test can accept geometry in front of the shifted water. General foreground leakage is a confirmed insufficiency of the test; an actual visible leak in supplied stills is unverified.

**Fix:** the supplied patch corrects the local flat-bed estimate only. For the full path, render water entry/exit information and march the bounded refracted segment against scene depth with consistent projected-ray depth and thickness tolerance. Require the sample to belong to the submerged segment; reject foreground, invalid depth and disocclusion. Use an explicit offscreen fallback. A single shifted lookup and another epsilon will not establish this.

**Verify:** analytic flat tank and cut-face grid, shallow sloped floor, submerged and foreground rods, near-silhouette orbit, viewport-edge rays, side/bottom exits, and deep/clear-water parameter sweeps. Match analytic thickness within 2% in the flat fixture; reject visible foreground contamination beyond a 1-pixel antialiasing band.

### N6. Medium, confirmed: cached normals still inherit dry obstacle tops

**References:** water.js:96-110,119,137,175-176.

Displayed wet height extends one cell into dry obstacles. The following dry cell reverts to its high bed; central-difference normals can sample that jump, and interpolated dry-cell normals contaminate adjacent wet fragments. In an included flat-water/high-wall analogue, the cached shading normal differs from the rendered triangle normal by 33.26 degrees at a fragment with depth1.

**Fix:** create a validity-aware height extension wide enough for both derivative and interpolation stencils, compute one-sided wet derivatives at contacts, and extend valid wet normals into the interpolation band. In diagnostics, compare against `normalize(cross(dFdx(vWorld),dFdy(vWorld)))`; orient it upward. This derivative normal is a useful correctness view, but using it everywhere gives faceted shading rather than a completed smooth-normal solution.

**Verify:** foam/detail disabled, stationary flat water beside a tall vertical wall and cylinder. Interior/contact water normals remain flat except where rendered geometry actually bends. Sweep grid alignment and orbit. Do not let a high dry vertex supply a fictitious free-surface gradient.

### N7. Medium, confirmed test limitations: plausible passes are not broad validation

**References:** tests/verify.js:24-32,45-58,59-69,77-94,97-106; tests/package_review.py; app.js:119,125-128.

Rest metrics skip two boundary layers and depths below.05. Exact rest does not test linear response, moving equilibria or thin-front behavior. The2-second cadence run checks state, foam and particle positions/life, but omits flow, particle velocity and ledger; it ends before the first 4.6-second flow-map cycle completes. It compares numeric equality, not actual Uint32 patterns. My independent irregular clock replay passes once retained backlog is explicitly drained; this is genuine progress, not evidence of real-time headroom.

A synthetic Gaussian retaining only 1% amplitude passes the existing centroid-speed gate with only .0287% speed error. The residual-pulse test measures maximum disturbance remaining in the domain, not an incident/reflected wave decomposition. Strong damping can improve this proxy. The current report text acknowledges this, while the raw key `reflectedAmplitudeRatio` invites overinterpretation.

The long-run mean change .0635% uses two arbitrary 30-second windows. Shifting the comparison windows five seconds earlier gives 1.927%; shifting ten seconds gives 1.368%. Modulated 5.3-second forcing is not phase-locked to those windows. This neither establishes secular accumulation nor proves zero mean inflow. Record mean boundary discharge and robust long-window trends with uncertainty.

The 64 collision samples reproduce their reported 2.15975e-7 maximum error, but cover 38 of 127 colliders, sample only one post cap, and exclude terrain-only cells. Terrain is initialized analytically then only raised to triangles (collision.js:10,34), so it is the max of two surfaces. At 512x256,43,569 of 88,872 terrain-only cells stand more than1e-7 above rendered triangles; worst sampled discrepancy .00212136. Small, but outside the stated collision-test coverage.

One provenance mismatch also needs repair: gpu-wave-speed-512.json has `sourceVolume`, while current water.js:272 emits `boundaryVolume` and tests/verify.js:93 spreads it unchanged. The record is not verbatim output of the packaged harness schema. This does not prove its numerical result is false; it requires a fresh source-hashed run.

**Fix/test:** review-harness.patch adds source hashes/environment metadata, complete bitwise auxiliary comparison with NaN rejection,10-second jitter/stall cadence, perturbation metrics and gates, and a correctly named residual proxy. It strengthens measurement without altering physics. Its packaging guard prevents old observations being silently described as results of changed source. Genuine reflection, convergence and stratified geometry cases remain additional work.

### N8. Medium, confirmed remaining visual mechanisms; motion attribution unverified

**References:** water-optics.js:24-27,54-59; water.js:124-130,141,155-165,211; water-transport.js:25-42; shore.js:101.

The current stills support improved underwater visibility and reduced mist. They also show broad specular bands and stretched white coverage. Reflection remains an analytic studio gradient/lobe, not scene reflection; absorption coefficients2.4/1.5/1.2 give green transmission exp(-3)≈.05 after two scene units. That is deliberately dark water, with no calibrated physical length convention. Foam noise is strongly anisotropic before advection, including scale ratios7.5 and5.5; deforming its coordinates stretches it further. A capped white coverage field is not resolved aerated liquid.

**Fix:** evaluate geometry in neutral lighting with foam/detail off. Add a static scene/environment reflection source and a meaningful roughness model before more microdetail. Use isotropic world-scale foam at birth, advect it with a documented age/renewal process, and tie production to measured breaking/impact dissipation rather than using pattern anisotropy to imply turbulence. Keep foam cosmetic. Retain local wetness, but replace fixed-height rock masks with actual contact-history information; apply physical world-space droplet sizing using viewport height and projectionMatrix[1][1]. Current pixel sizing omits the focal factor, so narrow-layout FOV changes alter apparent world scale.

**Verify:** debug foam source, transported amount, age and rendered coverage separately; inspect dark and bright backgrounds and full orbits. Compare more than one simulated phase. No conclusion about temporal foam sticking, flicker or reference cadence can be drawn from these stills alone.

## 4. Rendering checks that are not bugs

The audit does **not** support a packed-depth-shadow mismatch, missing MSAA depth resolve or double sRGB conversion in the current opaque/water path:

- Pinned r182 creates the directional-light depth texture with LessEqualCompare and linear filtering for PCF (three.module.js:9040-9054), compatible with sampler2DShadow.
- Multisample depth resolves with the default resolveDepthBuffer=true (three.module.js:12916-12935,17262-17266).
- The non-XR intermediate render target uses linear output; the final shader conversion occurs at the screen (three.module.js:7379; water-optics.js:64-80).

The resolved-depth full-screen copy does collapse opaque per-sample coverage before water composition. That can create silhouette artifacts, but a dedicated moving-edge fixture is needed to demonstrate them. Shared shadow sampling is duplicated three times in the surface source; the patch hoists it, but compiler optimization means this is not a measured 27-tap saving. NoToneMapping and gamma2.2 hand-authored swatches remain approximations, not proof of double encoding.

## 5. Performance and startup

The supplied desktop result is a **last 240 RAF interval sample**, median 16.7 ms / p95 17.5 ms at 1280x720 on the named M5 device. At 60 Hz this covers roughly four seconds. It has no raw intervals, p99/max, GPU timers, thermal duration or scene-phase stratification; paused frames can also enter app.js's window. It supports one successful playback sample, not a performance budget for the hybrid.

The harness uses a 32x32 canvas and 32x32 spray texture (tests/verify.js:6,14). Its executionWallMs includes initialization, scheduling, transport and readbacks while rendering no representative beach image. The 1024 forced test is a numerical exercise, not evidence of real-time 1024 beach rendering.

**Code-derived work estimates, not measured timings:**

| Solver grid | Steps/s | Cell updates/s | Relative to512 |
|---|---:|---:|---:|
|360x180|480|31.104 million|.33|
|512x256|720|94.372 million|1|
|1024x512|1320|692.060 million|7.33|

At 512x256, each RGBA32F full-grid texture is 2 MiB. State plus per-cell ledger ping-pong is 8 MiB; foam, flow, display/normal and bed add 14 MiB; spray targets add 2.25 MiB. These figures exclude noise, meshes, opaque buffers, shadow maps and driver storage. At1280x720, a 4x RGBA16F/depth target plus resolved color/depth is roughly 55 MB assuming 4-byte depth, before the default framebuffer. Memory implementation varies.

The default 7.5-second prewarm submits about 6,540 offscreen passes before a visible frame:5,400 solver,900 foam/flow,140 spray,90 display/normal and10 initialization. Chunking keeps the event loop responsive, but does not eliminate the work. The normal first render should appear immediately; use a versioned complete checkpoint or optional background prewarm if a mid-wave opening is essential. A checkpoint must include solver, ledger, flow, foam, particles, tick and phase state.

Keep conserved arithmetic FP32 or compensated. Consider bounded half-float display/foam formats only after precision tests; absolute flow coordinates can lose useful precision if blindly converted. Make expensive per-cell historical diagnostics optional outside validation, while preserving lightweight safety and signed boundary accounting. Profile solver, transport, display preparation, opaque rendering, copy/resolve, water and spray with disjoint timer queries. At a fixed pixel budget, remove duplicated work before raising resolution.

For the first 3D prototype, target **p95 total≤33.3ms at 1280x720**, no growing simulation backlog, and an explicit memory ceiling such as256MiB. A planning allocation is≤20ms simulation,≤8ms rendering and≤5ms CPU/other; these are targets to measure, not predictions or guarantees.60fps is a later measured gate. Do not infer available GPU headroom from a 16.7 ms display interval.

## 6. Ordered implementation plan

1. Apply the three review patches on a branch/copy. Compile every shader and rerun fresh browser cases. Preserve historical raw records as historical. Do not claim the patches passed WebGL here.
2. Fix measurement trust first: complete state capture, perturbation mass, true wave gauges, source/environment records, minimum pre-clamp depth and actual interface speeds. Make failures informative rather than changing the solver to satisfy a weak metric.
3. Remove the gradient deadband, improve pressure arithmetic, and solve depth/ledger accumulation precision. Then implement shared face fluxes, admissibility and positivity. Retain first-order hydrostatic reconstruction until these gates pass; second-order reconstruction later needs limiting and new well-balance/positivity tests.
4. Complete the small renderer fixes and validity-aware wet-contact normals. Add water entry/exit depth and consistent bounded refraction. Verify the flat-tank, foreground-rod and paused-orbit fixtures before tuning absorption or foam.
5. In parallel with offshore correctness, build the isolated 3D prototype below. Do not port the entire decorative shore pipeline first. Do not increase SWE everywhere to imitate missing volumetric behavior.
6. Only after both components pass their own gates, move them onto a common GPU backend and implement two-way coupling. If the bounded 3D runtime cannot meet quality and performance gates, evaluate a newly baked 3D mesh/particle/volume cache with orbit, lighting and time controls. That keeps3D viewing interactive, but changing waves or colliders requires a rebake. No original cache is provided, and it is not a live fluid interaction substitute.

## 7. Stronger validation and acceptance criteria

These are proposed gates, not claims that the submitted or patched code passes them.

| Case | Measurement | Initial acceptance gate |
|---|---|---|
|Lake at rest: flat, slope, step, dry island, posts; all four boundaries|eta error, velocity, thin-band and bulk mass, foam/spray|60s: wet eta RMS<1e-4, speed<1e-3, bulk mass residual<1e-5; no foam/spray. Include boundary and .002-.05-depth bands separately.|
|Small perturbations on rest|Fourier amplitude/phase, pulse width/energy, L1 perturbation mass; A from1e-2 to1e-6; datum0 and100|For resolved signals above a documented precision floor: speed≤2% error, disturbance-mass residual<1%, no exact artificial pinning; errors decrease under refinement. For the named Gaussian, also require final peak≥90% and energy≥80% after 2 s or document/reduce numerical diffusion.|
|Steady moving flow over bed|Discharge, momentum/source balance and steady free surface|Converge toward a high-accuracy reference; no grid-dependent resting-state shortcut.|
|Boundary packets and monochromatic waves|At least three gauges; incident/reflected characteristics or fitted wave components; independent propagation/damping control|R≤.1 for specified small-wave periods2.65,5.3,10.6s at normal incidence and30degrees, tested before recirculation; report higher-angle limitations. Do not use final-domain residual as R.|
|Forced volume and return current|Cumulative signed face discharge, instantaneous/averaged level, variance, robust trend across many periods|Residual<1e-4 of bulk and<1% of exchanged/disturbance volume as appropriate; mean-level trend<.1% initial volume per10 nominal periods after transients, stable under window shifts and dt refinement. Report confidence and modulation envelope.|
|Dry dam break and wet/dry obstacles|Front location vs analytic/high-resolution solution, interface bound, pre-clamp h, limiter activity|No nonfinites or material negative-depth correction; front error decreases across grids. Thin-film momentum removal separately reported.|
|Cadence|Complete conserved/auxiliary state including flow/velocity/ledger at equal ticks;30/60/120Hz, jitter, stalls, pause/resume, visibility and prewarm|Exact equality on same backend where schedule is identical; never hide backlog. Separately measure wall-time catchup. Prewarm must declare or remove abbreviated cosmetic history.|
|Collision|Every collider identity, footprint edge and terrain cell strata; transforms; dry/wet contacts|Float tolerance within 5e-5 for the intended triangle envelope; no skipped object, unreported analytic max surface or leakage.3D test uses real volume collision, not the envelope.|
|Optical fixtures|Known intersections/thickness, checkerboard, foreground rods, cut faces, orbit, zoom, silhouette|Flat analytical thickness error<2%; no foreground color leakage beyond1pixel AA band; camera reprojection≤1pixel; no NaN/Inf at axis-parallel rays.|
|Multi-grid|128/256/360/512/1024 with declared safe dt, several amplitudes/bed scales|Convergence of phase/amplitude/front/run-up; no hidden clipping; compare conservation on the disturbance scale.|
|Performance|Raw RAF+CPU+GPU pass samples, cold start,5minutes across wave phases; named GPU/browser/physical pixels|First3D target p95≤33.3ms, no rising backlog or capacity overflow, memory within chosen cap. Exclude paused intervals and report compile/startup separately.|
|Reference|Fixed landmarks and matching event times across several target frames, then orbit|Initial landmark RMS≤5px at 1280x720; compare crest speed, rise/impact timing, run-up and retreat over multiple cycles. If target footage cannot be decoded, mark this gate unmeasured.|

## 8. Smallest executable real3D milestone

Choose **a bounded GPU position-based liquid prototype**, not nine-million-particle browser SPH. PBF provides a density-constraint solve, but its damping, artificial-pressure/cohesion and timestep dependence must be measured and labeled; its published demonstrations are not browser benchmarks [R3]. The reference uses a different, much larger simulation and cannot be reproduced exactly from missing assets [R1].

Create a separate `prototype-3d/` page using a single native WebGPU device for WGSL compute and diagnostic rendering. Keep the supplied r182 WebGL fallback unchanged. This isolated milestone can use no additional JavaScript dependency. It requires WebGPU on a secure origin and explicit unsupported-device behavior. Do not transfer live particle buffers from WebGPU through CPU readback into WebGL every frame. A later unified Three.js backend requires the pinned WebGPU/TSL distribution and material ports: current ShaderMaterial/onBeforeCompile code is not automatically compatible [R4].

Start with a small 3D tank, sloped bed and one solid obstacle. Use an initial particle volume measured from the seeded region, target roughly 32k particles, hard cap 64k, and spacing $d=(V/N)^{1/3}$. Keep several particles through the thinnest claimed resolved liquid sheet. Gravity uses the same declared scene-unit convention as the fallback. Use 120 Hz nominal simulation, displacement-based substeps, and start with 4 density iterations; increase/substep according to measured density/collision error, not a claim that four always suffices.

The solver must have a bounded uniform-grid neighbor structure, deterministic capacity/overflow diagnostics, gravity, predicted positions, particle density constraints, solid boundary density support, collision response, and velocity recovery. Rebuild or conservatively enlarge neighbor support when corrections invalidate it. SDF push-out without wall density support is insufficient. Disable vorticity confinement and decorative forces for the first validation; document any later energy injection or artificial cohesion.

Use a fixed-volume piston-generated shoaling pulse and a separate collapsing-column/obstacle-impact fixture. The piston changes boundary work, not particle count. There is no SWE inflow/outflow and no coupling claim at this stage. Render particles and a reconstructed 3D density surface, with an orthographic side view and density slice available. Foam, spray overlays and wave ribbons remain off.

**Physical/visual proof:** a lip must extend over an air gap at least3 particle spacings high over several cells, remain visibly separated for at least two simulation ticks, then hit and reconnect with the bulk. Confirm the air gap/connectivity in particle or 3D density diagnostics so a surface filter cannot fake it. Measure count/mass exactly, bulk density RMS ≤1% and p99 ≤3% away from the free-surface estimator deficiency, no persistent solid penetration beyond.25 spacing, no neighbor overflow, and convergence under smaller dt/more iterations. Report wall/piston impulse and energy changes. These are approximate3D liquid gates, not a proof of fully conservative hybrid Navier-Stokes.

Once this passes, design the coupling seam in nonbreaking water. Each physical volume has one owner. Signed face volume and horizontal momentum leaving SWE enter a 3D buffer/reservoir; fractional particle volume is retained explicitly.3D outflow returns the same conserved quantities. Apply donor limits and count crossings once. Keep pressure traction and bed/solid forces separate. A force-driven particle overlay with no feedback does not satisfy this milestone or its later conservative seam gate.

## Patch contents and verification

- `pressure-deadband.patch`: removes the arbitrary gradient deadband and improves equivalent pressure arithmetic. Does not implement positivity, compensated accumulation or a new wave solver.
- `render-fixes.patch`: refreshes camera matrices; repairs the local flat-bed/cut-face path estimate and parallel slab handling; hoists repeated shadow evaluation. Does not provide general ray tracing, water-entry rejection or 3D surface reconstruction.
- `review-harness.patch`: strengthens capture/provenance, cadence and wave accounting; renames the residual proxy. Does not change physics to make tests pass. The supplied wave observations would fail the new1% perturbation-mass gate.

All apply to the updated package in the stated order. JavaScript syntax, patch applicability, metric helper logic and disclosed CPU probes are checked. Shader compilation and post-patch image/motion/performance acceptance remain unexecuted here. No working3D solver is claimed or included; the deliverable is an auditable repair kit and an executable next-milestone specification.

## Primary references

[R1] Fernández-Fernández et al., Fast Octree Neighborhood Search for SPH Simulations (2022), authors' publication and paper: https://animation.rwth-aachen.de/publication/0579/ and https://animation.rwth-aachen.de/media/papers/79/2022-SA-NeighborhoodSearch.pdf .

[R2] Audusse et al., A Fast and Stable Well-Balanced Scheme with Hydrostatic Reconstruction for Shallow Water Flows: https://publications.imp.fu-berlin.de/478/ . The algebra in this review is independently derived from the submitted code.

[R3] Macklin and Müller, Position Based Fluids, authors' paper: https://matthias-research.github.io/pages/publications/pbf_sig_preprint.pdf .

[R4] Three.js official WebGPURenderer migration guidance: https://threejs.org/manual/pages/webgpurenderer . All current WebGL depth/shadow/color checks use the package's pinned r182 implementation, not current online defaults.
