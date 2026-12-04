# Beach scene: independent technical review and implementation plan

## Verdict

**The reconstruction is failing for two different reasons: real implementation defects, and a fluid representation that cannot produce the target's defining motion.** Fixing the defects will make this a better shallow-water simulation. It will not make its surface overturn, form a hollow crest, or produce a coherent plunging sheet.

**Salvage the offshore solver, scene scaffold, camera controls and some assets. Replace the breaking/run-up region with actual 3D liquid.** The current whitewater is principally a color layer plus uncoupled ballistic sprites. More foam, a larger grid, or different exposure will not supply the missing liquid volume.

The selected route in this review is **live offshore shallow water coupled to a bounded nearshore 3D particle fluid, with a coherent liquid-rendering pipeline**. An offline 3D cache is a legitimate alternative if camera/time interaction alone is sufficient; its limitations and delivery cost are described below. Neither route uses video playback.

## Scope and evidence limits

I read REVIEW_BRIEF.md, all five submitted live files, the matching SOURCE_BUNDLE.txt, and relevant portions of the supplied Three.js r182 implementation. All 19 manifest hashes match. The separately attached comparison and current-frame PNGs are byte-identical to those in the archive. The stale README was not used as a description of current behavior.

I inspected the top reference and bottom earlier reconstruction in evidence/reference-comparison.png, and both 1280x720 current frames. I downloaded and inspected the research paper, particularly Section 4, Figure 6 and Tables 2-3. Its beach uses nine million particles, DFSPH pressure solving and an additional turbulence model. The paper's contribution is neighborhood search; it is not a ready-to-port browser beach solver. Its reported approximately 0.262 seconds for the beach's optimized neighborhood-search stage is a CPU research measurement, not a rendering frame time or a browser result. [R1]

**I could not execute the submitted scene in WebGL.** The loopback server started, but the available browser is on a different host and returned connection refused. The research YouTube player reached the Beach Scene at 2:45 but remained buffering without visible moving frames. I therefore did not watch or measure the reference motion. No FPS, GPU frame-time, shader-compilation, or target-motion benchmark is claimed.

The numerical evidence below comes from a disclosed float32 CPU port of the equations, plus JavaScript scheduler replay. CPU math, expression grouping, shader optimization and time rounding differ from GLSL; these are not bit-exact GPU reproductions. The kit includes scripts and raw results. The two supplied current images are unsynchronized wall-clock captures, not a motion experiment.

All file:line references below refer to the **unchanged submitted source**, before the proposed patch.

## 1. What the equations actually do

### State, dimensions and equilibrium

`water.js:19-21,27-38` evolves U=(h,qx,qy)=(h,hu,hv). With scene lengths interpreted as meters, h is in m, velocity is in m/s, and depth-integrated momentum q is in m^2/s. The normal flux is (hu,hu^2+g h^2/2,huv). The y-direction swaps the normal and transverse components correctly. Simulation y increases toward world -z; the corresponding world-normal z sign is correct.

The bed force is not missing. At each face, the code reconstructs nonnegative water depths above max(bL,bR), then adds the local pressure correction g(h_cell^2-h_reconstructed^2)/2. For a stationary wet lake with eta=h+b constant, reconstructed depths on each side coincide. The corrected normal momentum flux becomes g h_cell^2/2 at both faces of the cell, so the update cancels. This is the hydrostatic-reconstruction principle. Do not add another centered -g h grad(b) source on top of it. [R2]

There is a small near-dry qualification: `water.js:12` drops the complete flux if both reconstructed depths are below EPS=.002. That suppresses their small hydrostatic pressures. It is not evidence that the main equilibrium discretization is fundamentally wrong.

`water.js:42` resembles semi-implicit Manning friction with n^2=.0011 and depth exponent 1.333. It is dimensionally defensible with a dimensional Manning coefficient. Its strength is uncalibrated, not an obvious unit error. The later 8.5 speed cap is an artificial momentum sink. Because it uses the speed measured before friction, it can over-reduce already damped velocity when activated; recompute speed after drag and record cap events. It did not activate in the default-size CPU probes.

### Scale and missing physics

`shore.js:5,30` defines L=24, W=12.13, mean elevation 3.35, and offshore rest depth roughly 2.37-2.71. With g=7.2, the shallow-water speed sqrt(g h) is about 4.13-4.42 scene units/s. The nominal 5.3 s forcing period implies a shallow-water wavelength around 21.9-23.4 units. Thus k h is approximately .68-.73 even for the fundamental; the second and third harmonics are less shallow. These are code-derived scale estimates, not measurements of the research scene.

The solver is hydrostatic, depth averaged and nondispersive. It omits independent vertical acceleration and vertical velocity structure. It can represent a bore, horizontal deflection, run-up and wetting/drying. It cannot represent multiple liquid/air interfaces above one horizontal point, an overturning crest, a detached thick sheet, entrained air pockets, or under-rock flow. Better numerics cannot change that topology. Published heightfield/particle work makes the same representation distinction. [R3]

Do not label g=7.2 intrinsically wrong without a length/time convention. If adopting one unit = one meter and ordinary seconds, choose one gravity, preferably 9.81, throughout the new simulation. The present spray's g=4.6 is inconsistent with bulk water's 7.2. Changing gravity requires revisiting timestep and wave generation; it is not a safe standalone visual-speed fix.

## 2. Numerical checks actually performed

The exporter invokes the submitted deterministic buildShore/buildBed through the supplied Three.js, yielding 94 placed rocks and five posts. The equation port uses float32 state/flux arithmetic and float64 volume accumulation. It does not run the foam, flow, spray or rendering kernels. C below is the diagnostic dt[(|u|+sqrt(g h))/dx+(|v|+sqrt(g h))/dy], not a formal bound for every reconstructed HLL interface.

| CPU equation-port case | Simulated duration | Maximum C | Negative-depth correction | Speed-cap events |
|---|---:|---:|---:|---:|
| 128x64, forcing off | 10 s | .143224 | 0 | 0 |
| 360x180, forcing on | 10 s | .583348 | 0 | 0 |
| 512x256, forcing on | 10 s | .859975 | 0 | 0 |
| 1024x512, unchanged timestep stress | 1 s | Became unbounded | Activated | Activated |

The still-water run's maximum speed was about 6.13e-6, with volume change about -4.19e-9 scene-volume units. This supports the equilibrium analysis in that bounded test.

For the 512x256 forced run:

- Initial volume: 286.395408491.
- Volume after 10 simulated seconds: 303.315571415.
- Integrated relaxation-source contribution: 16.9201615626.
- Unexplained mass residual: 1.36e-6 volume units.
- Maximum speed: 6.61410; no negative-depth or speed-cap corrections.

The volume change was accounted for by forcing. It is not evidence of an unaccounted mass leak. Volume was below its initial value at 9 seconds, so the endpoint increase also does not establish secular accumulation.

At 1024x512 with the same DT, the port first produced pre-clamp h=-.430131912 at step 42, about .127272725 s, and later overflowed. This narrowly demonstrates that blindly reusing the timestep at higher resolution is unsafe. It does not establish that the submitted default GPU run explodes.

A separate stationary-foam source evaluation, at solver-cell centers rather than the differently sized foam target's pixel centers, found 277 wet cells with positive source, 249 above .1/s, and a maximum .6890625/s despite q=0 everywhere. This is a direct test of the false-foam mechanism below.

## 3. Ranked findings

Severity: **Blocker** prevents the requested result; **High** materially corrupts behavior or interpretation; **Medium** affects quality, portability or cost. **Confirmed** means derived from code or the named probe; **limitation** means structural; **hypothesis** needs a motion or GPU test.

### F1. Blocker: one height per location cannot form the target crest

**Status:** confirmed model limitation. **References:** `water.js:19-21,184-200,262-264`; `shore.js:57-70`; spray `water.js:94-120`.

The liquid geometry is y=b+h. Every column is solid below its bed and liquid up to one surface. No shader can create the missing overturned liquid volume. Spray has no density/pressure interaction and no liquid mass or momentum exchange with the sheet.

**Visible consequence:** a steep front or rounded ridge can advance, but a lip cannot travel over the lower water and reconnect. White color and mist conceal that absence only from limited views.

**Fix:** retain offshore SWE and replace the complete breaking/run-up region with a bounded 3D liquid domain; render its actual reconstructed volume/surface. **Verify:** a foam-disabled, flat-gray side view must show a liquid lip crossing above the lower surface, subsequent impact and reconnection, including under an orbiting camera. A side-face skirt is not an overturned free surface.

### F2. High: rendered frame rate changes physical time and auxiliary behavior

**Status:** confirmed, scheduler replay. **References:** `water.js:4,310-345`; `app.js:103`.

The whole accumulator is clamped to 8/330=.0242424 s. At 30 fps it can advance only 240/330=.727273 simulated seconds per wall second. Over 60 ideal wall seconds, the original scheduler advances 43.636363636 s at 30 fps versus 59.996969697 s at 60/120 fps. A nominal 5.3 s wave period becomes approximately 7.2875 wall seconds at 30 fps, before phase modulation. The app separately discards intervals beyond .05 s.

Foam/flow/spray are then updated once per rendered update. Dry foam multiplies by .86 per call (`:78`), spray birth probability lacks dt (`:106`), and semi-Lagrangian diffusion varies with the time partition. Merely fixing bulk time does not make auxiliary state reproducible.

**Fix:** preserve backlog, allow enough catch-up steps, run auxiliary transport on fixed simulation ticks, time-normalize source/decay probabilities, and use simulation ticks for random seeds. **Verify:** replay 30/60/120 fps and stalls; compare physical time, tick counts, foam and particle states at equal ticks. Persistent overload needs an explicit quality/slowdown policy.

### F3. High: stationary dry obstacles generate fake breaking foam

**Status:** confirmed by equations and stationary-source probe. **References:** `water.js:60,66,69-81,204,217-219,251-255`.

eta=h+b is a free surface only in wet cells. A dry rock/post contributes its solid top to centered gradients. At v=0, the crest direction factor is smoothstep(0,.4,.35)=.95703125, not zero. A steep stationary contact therefore produces foam. Independently, the fragment shader adds slope-driven coverage even when transported foam is zero.

**Visible consequence:** broad white contact skirts and streaks can be pinned to obstacles independently of a dissipating wave. Both current images are consistent with this mechanism; their appearance alone does not quantify its temporal contribution.

**Fix:** calculate source gradients from discrete wet source cells, replace dry-neighbor eta with the central wet eta, require real motion/compression/impact, and remove both fragment-only slope-foam terms. Keep foam source, amount and display pattern separate. **Verify:** a foam-free stationary lake beside tall posts must remain foam-free for 60 simulated seconds, including shader coverage.

### F4. High: fixed DT has no resolution/state-aware stability guarantee

**Status:** confirmed missing safeguard; higher-grid CPU failure, not default GPU failure. **References:** `water.js:4,11-17,27-44,158`; `app.js:59`.

There is no CFL evaluation using depth, velocity or cell size. The HLL wave-speed estimate is not accompanied by a general positivity proof for all states. max(h,0) adds water equal to the removed negative depth; it does not repair an unstable conservative update. Velocity capping removes momentum/energy and can conceal a bad timestep.

**Fix:** compute interface wave-speed bounds, subcycle under a conservative initial multidimensional CFL target such as .45, and add shared-face draining/positivity limiting. Record pre-clamp minima and correction volume. Use one limiter value per shared face so adjacent cells cannot disagree about mass transfer. Do not enlarge the grid until this works.

**Verify:** multi-grid still water, dry-bed dam break, forced beach and stronger waves; zero nonfinite values, no material negative depth, negligible or zero emergency correction. A lower solver resolution is preferable to silently dropping simulation time.

### F5. High: wave generation is a relaxation source inside a reflecting basin

**Status:** confirmed implementation; magnitude of unwanted reflections unmeasured. **References:** `water.js:19-22,46-53,312-315`.

All four outer edges reflect normal velocity. The first two units then relax toward a spatially constant-in-x imposed elevation and momentum. There is no incoming/outgoing characteristic separation, and the .09 coefficient is per timestep. Changing DT changes forcing strength per second. The phase/amplitude-modulated waveform does not have one exact fixed period.

Writing A=eta-HMEAN and h0=HMEAN-b, the target momentum is (h0+A) A sqrt(g/h0). Even if A has zero mean, its average includes sqrt(g/h0) mean(A^2)>0. Wave mass transport can be legitimate, but a closed basin needs an explicit source/return-flow ledger.

**Fix:** immediately replace per-step relaxation with 1-exp(-sigma dt). Subsequently use a characteristic offshore boundary: prescribe the incoming invariant and obtain the outgoing one from the interior; supply compatible wave phase/velocity, plus a measured absorbing region. Choose reflective side walls deliberately if reproducing a bounded wave tank. Do not assume that a visually cut edge is physically open or that the research scene used a particular side condition.

**Verify:** separate incident/reflected signals with gauges. In a designated open-boundary test target reflected/incident amplitude <=.1 over the selected frequency band, and report its limits. Account for all forcing and boundary volume; test 20 cycles before claiming no drift.

### F6. High: visible rocks and collision geometry disagree

**Status:** confirmed. **References:** `shore.js:57-70,73-87,171-175,192-211`.

Rendered rocks are irregular meshes with random 3D rotations. The solver sees unrotated ellipsoidal caps with different radii and heights. The staircase is not stamped at all. Posts are more consistent but still behave as solid vertical columns. At desktop resolution a .58-diameter post already spans roughly 12 cells, so this is not primarily a lack-of-resolution problem.

**Fix:** maintain one collider asset set. Rasterize its actual top envelope for retained SWE; derive the 3D region's solid boundaries/SDF from the same meshes. Keep actual terrain separate from obstacle tops for the 3D domain. The heightfield remains unable to represent undercuts.

**Verify:** overlay collision surfaces and rendered meshes, measure height/SDF errors, and test a wave against one post and one rotated rock. Target envelope error <=one simulation cell, and no persistent fluid visibly passing through a solid.

### F7. High: the geometry and normals describe different surfaces

**Status:** confirmed. **References:** `water.js:184-200,204,217-229`.

Geometry uses wet-aware 3x3 smoothing with offsets 1.6 cells. Normals use unsmoothed eta differences at +/-2.2 cells, including dry obstacle heights. Microdetail is differentiated in advected material coordinates without the corresponding deformation Jacobian. Dry vertices also rise to bed tops; together with fragment masking and mismatched colliders, triangulation can create visible contact tents.

**Fix:** first use geometric derivatives as a diagnostic macro normal. Then produce one wet-aware displayed-height field, extend it only for safe boundary interpolation, and derive both displacement and normals from it. Reuse it on cut faces. Keep microdetail subordinate and footprint-filtered. Do not feed a visually smoothed height field back into conserved solver state.

**Verify:** render normals, wireframe, wet mask and specular-only views; on a plane and manufactured sine height field, compare normals with analytic derivatives. At a dry wall, no false slope or visible raised water tent should remain. Geometric derivative normals can reveal facets; the first-aid patch is a baseline, not the final smooth-surface solution.

### F8. High: the water has no consistent scene transmission or lighting model

**Status:** confirmed shader behavior; visual contributions supported by stills. **References:** `water.js:205-209,215-244,257-260,271-288`; `app.js:66-85`.

Alpha is one for h>=.055. Opaque compositing is not inherently wrong, but this shader never samples actual transmitted scene color/depth: it invents a bed color. Absorption uses vertical water depth rather than a refracted optical path. At h=2.37 its transmittance is approximately (.0021,.0322,.0655), explaining strong extinction. The reference also has dark deep water, so simply brightening it is not a physical diagnosis.

Fresnel is multiplied by .52, so grazing reflection cannot approach one. Reflection comes from an analytic sky plus a power-90 highlight, with no actual rocks/stairs reflected. Surface, cut faces and foam have no actual scene-shadow sampling. The custom floor-water shadow does not solve those omissions. The cut faces use a separate opaque color effect.

**Fix:** render opaque shore color/depth in linear HDR; evaluate documented approximate or traced refraction and optical thickness; use consistent absorption/scattering and environment reflection; light foam with actual shadows; apply one output transform. Use the same optical conventions on cut faces. Details are in Section 6.

**Verify:** view a submerged checkerboard and rocks while orbiting; inspect optical thickness, foreground rejection, grazing reflection and shadow continuity. The surface and cut face must agree at their join. Screen-space refraction/reflection must disclose and handle offscreen information loss.

### F9. Medium: spray is oversized by empirical rules, uncoupled and inconsistent in time

**Status:** confirmed implementation; target-relative size/lifetime unmeasured. **References:** `water.js:94-120,172-179,291-308`.

Spray uses gravity 4.6 versus 7.2 for bulk liquid; per-attempt birth probability depends on render cadence. A whole-domain random sample wastes many attempts on non-emitting regions. Point size uses an empirical factor 42 without camera focal length, and the same particle set is drawn as both droplets and large mist discs. This can create a persistent haze without a corresponding liquid impact.

**Fix:** use one gravity and a fixed clock; represent point size in world units through projectionMatrix[1][1] and viewport height; sample emitting tiles; reduce cosmetic capacity based on measurements. Bulk-liquid particles must be a separate physical system with accounted volume and density constraints.

**Verify:** ballistic drop/rise trajectories with drag disabled, FOV/resize scaling, births per simulated second, live counts and lifetime distributions at 30/60/120 fps. Profile droplet and mist fill separately.

### F10. Medium: nearest filtering changes transport behavior on supported devices

**Status:** confirmed conditional path. **References:** `water.js:124-129,64,89`.

When float linear filtering is absent, the global fallback is nearest sampling. Solver texelFetch is unaffected. Semi-Lagrangian foam/flow advection is not: subtexel backtraces can stick or jump.

**Fix:** explicit bilinear interpolation for transported textures, or a validated filterable format. Use FP16 for bounded foam/wetness when supported, not automatically for absolute world flow coordinates: their FP16 spacing around 16 units is .015625, enough to quantize small motion. Retain FP32 hydrodynamic state.

**Verify:** translate a dye/coordinate field at subtexel speed through both sampling paths and compare displacement, error and decay.

### F11. Medium: wetness is attached to moving water instead of the ground

**Status:** confirmed. **References:** `water.js:64,79`; `shore.js:110-112`.

The wetness channel is sampled from the foam backtrace. Its history moves with the liquid. Rock wetness also uses a fixed global altitude fade rather than the actual contact height.

**Fix:** keep ground wetness Eulerian with a per-second drying rate; track recent local contact height for vertical rocks/posts, eventually from 3D contacts. **Verify:** one run-up/recession leaves a stable wet footprint that dries where it was wetted, with no advected wet stripe.

### F12. Medium: work and precision are allocated poorly

**Status:** confirmed operation/allocation counts; GPU bottleneck ordering unmeasured. **References:** `water.js:127-149,184-200,214-258,292-307,339`; `app.js:59,111-114`; `shore.js:97-116`.

High-resolution foam/flow and many texture calls do not create missing 3D dynamics. All targets use FP32 RGBA, even scalar bed and bounded coverage. Each wet water vertex can perform 21 texture reads. There are 147,456 particle slots and two point draws, even though many slots may be dead. Prewarm submits thousands of offscreen passes before the first visible frame.

**Fix:** resolve render height once, start transport at solver resolution, choose formats per field, reduce cosmetic spray and sample actual emitters, and profile transparent fill. Render a useful initial state promptly or load a versioned deterministic state checkpoint. Keep backend-specific format/filter checks.

**Verify:** instrument CPU construction/compile/prewarm and GPU passes, report distributions at fixed physical pixels, and reject disjoint timer-query samples. Estimates below are not measurements.

## 4. Visual evidence and claims that should not be made

Both current stills support the hypothesis of a broad, relatively smooth dark upper surface, large soft highlights, an opaque dark cut face, and broad white streaks around obstacles. The reference still contains dark deep water too; what differentiates it is localized volumetric whitewater, a more irregular crest silhouette, and finer breakup that follows an actual liquid surface.

The first-order HLL/Euler update is numerically diffusive; the separate display smoothing further suppresses resolved sharp structure. That is a plausible contributor to the broad wave, but its share of the appearance cannot be separated from the material without a uniform-material motion comparison.

High-frequency procedural sand/rock noise is not footprint-filtered (`shore.js:97-116`). Granular surface detail is visible in the stills. Temporal shimmer remains a hypothesis until an orbit/motion test. Foam thresholding likewise needs derivative-aware antialiasing. The water noise tile already has mipmaps and anisotropy (`water.js:144`).

The camera-fit claim in `shore.js:4` is an assertion without supplied landmarks/residuals. The fresh renders put the upper scene extremely close to the image boundary; frame B clips the topmost rock, and staircase headroom is minimal. Preserve the recognizable block/stair/post layout, but independently fit and test framing across reference frames and aspect ratios. Do not tune water physics to compensate for a camera mismatch.

Do not report these false or unproven findings:

- A missing bed-slope source: hydrostatic reconstruction already supplies it.
- A demonstrated default-grid blow-up or unexplained mass leak: the bounded CPU probes found neither.
- A blanket double-gamma bug: S() uses an approximate pow(2.2) decode followed by an output color transform. Exact sRGB decoding would be more consistent, especially for near-black colors, but this is not double encoding.
- Proven hard clipping from strong lights: sampled dry-sand crops peak at channel 250/245 in A/B, and rock crops at 230, with no 255 values there. These sample crops are not a full-image HDR audit.
- Two water surface passes due to DoubleSide plus transparency: supplied r182 ShaderMaterial sets forceSinglePass=true (`vendor/three/three.core.js:21369`).
- A 4096-square shadow redraw every frame: `app.js:90` disables automatic shadow updates.
- Exponentially huge rock subdivision: this r182 IcosahedronGeometry detail=5 creates 20*(5+1)^2=720 triangles per variant.
- An ineffective PCF radius: the supplied shadow shader uses it.

## 5. Ordered implementation plan

### P0: apply the bounded first-aid patch, then establish observability

Apply `first-aid.patch` to a new branch/copy. It changes only app.js and water.js; it is compatible with the supplied r182 APIs. It preserves the existing solver and grid. It fixes time loss, fixed auxiliary cadence, forcing-rate scaling, stationary foam, ground wetness, normal consistency as a diagnostic baseline, spray gravity and birth-rate scaling. It moves alpha discard below derivative evaluation.

The patch passed Node syntax checks and git apply --check. An extracted scheduler harness, replacing GPU draws with no-ops, advances exactly 60 simulated seconds at 30/60/120 fps after prewarm: 19,800 added fluid steps and 3,300 auxiliary steps, no backlog. A synthetic .5 s stall is retained and drained. This does not validate GLSL or fluid/rendering output. The source originals were not modified.

Add a debug-only metrics/API surface: simulation tick/time, wall time, pending backlog, min pre-clamp h, nonfinite count, maximum interface/CFL bound, total water volume, integrated forcing/boundary volume, correction volume, capped momentum, live particle count, and per-pass GPU times. Add frozen-time captures and disable-foam/spray/micro-normal switches. These are diagnostics, not decorative product UI.

### P1: make the retained numerical model defensible

Split solver and scheduling into `swe.js` and `simulation-clock.js`, keeping a clean r182/WebGL reference path for regression tests. Use a fixed macro tick, initially 1/120 s, and subcycle SWE so each macro tick is fully consumed without violating a conservative CFL condition. Transport cosmetic fields at a fixed 60 Hz on that clock. The first-aid patch's 330 Hz/55 Hz cadence is an interim correction, not a requirement for the final architecture.

Initially favor a conservative verified fixed bound derived from allowed h/velocity limits or actual reductions. An occasional asynchronous readback of yesterday's maximum is not itself a safe bound: retain a justified margin and a reject/rollback or conservative upper-bound policy. Avoid a synchronous GPU readback at every substep.

Implement shared-face mass flux/draining limits and separately account for source volume. Preserve hydrostatic balance. Replace offshore forcing with incoming/outgoing characteristic handling; at a subcritical left boundary, prescribe J+=u+2sqrt(g h), take J-=u-2sqrt(g h) from the interior, then recover u=(J++J-)/2 and h=((J+-J-)/4)^2/g. Handle dry/supercritical cases explicitly. Calibrate the forcing and absorption zone using gauges rather than assuming a narrow 2-unit strip is sufficient.

Establish units and one gravity after timestep changes. Add MUSCL reconstruction/SSP-RK2 only if the offshore propagation/convergence test shows unacceptable attenuation. Such an upgrade must include compatible hydrostatic reconstruction, positivity and source integration. It is not the route to an overturned crest.

### P2: repair geometry and optical cues before adding detail

Return actual collider meshes from `shore.js`. Create `collision.js` to produce a matching height envelope for SWE and a static 3D collision representation. Include stairs if the water can reach them. Keep visual bed, physical bed, and collision-debug views comparable.

Create `water-renderer.js`: a shared displayed-height/normal field, actual opaque scene color/depth, a consistent environment, optical path length, foam shadowing and coherent cut faces. Remove the need to hide contact defects with excess foam. Keep temporal diagnostics and microdetail-off views until the macro surface is accepted.

### P3: prove a small 3D surf-zone prototype before porting the whole scene

Use shore distance s=worldX+L/2. Place the offshore/3D interface initially around s=5-7, ahead of the steep ramp around s=8-10 (`shore.js:30`). Let the 3D collider domain extend to s=24, so run-up is not stopped by an invisible short patch. Actual wet volume, not the entire box, determines the particle population.

Prototype a PBF-style density-projection liquid with a uniform-grid neighbor structure, static solid boundary support and explicit collision. This is an approximate real-time liquid solver, not a promise of the reference's DFSPH/turbulence fidelity. PBF is a published option for trading density convergence against runtime, and its artificial pressure/vorticity corrections must be documented rather than presented as resolved turbulence. [R4]

Start with a measured target of about 40,000 liquid particles and an initial hard cap of 80,000. Compute wet volume first and derive spacing d=(V/N)^(1/3). A provisional 100-150 volume units with d=.14-.16 suggests tens of thousands of particles, but that volume has not been measured here. Features below two or three spacings cannot be claimed as physically resolved. A .58-diameter post at .15 spacing is only about four spacings wide.

Implement these explicit stages in `gpu/nearshore.wgsl` and supporting modules:

1. Integrate gravity and predict positions at an initial 120 Hz macro rate; substep further when particle travel/collision constraints demand it.
2. Build a bounded uniform-grid count/scan/scatter or sorted-cell neighbor structure. Detect capacity/overflow; never silently discard neighbors or particles.
3. Run an initial 3-4 density-projection iterations, with iteration count governed by a measured interior-density error. Include boundary density support; pushing particles outside an SDF alone does not correctly support density beside a wall.
4. Project against the same solid surfaces/SDF used for rendering, with radius-aware collision and sufficient checks for fast particles.
5. Update velocities from corrected positions. Introduce minimal dissipation and only documented, budgeted vorticity/surface corrections. Measure their energy effects.
6. Export actual liquid depth/thickness or a reconstructed surface. Keep liquid particles separate from cosmetic droplets, bubbles and surface foam.

The prototype must show overturning without foam, acceptable density error, collision fidelity and timing before all shore materials are ported. It is a real engineering gate, not an implied completed feature.

### P4: couple domains without inventing or duplicating liquid

Create `coupling.js` and a signed interface ledger per lateral strip. There must be exactly one owner of each liquid volume. Do not simulate a full SWE sheet under a second full 3D water body and count/render both.

At the nonbreaking interface, reconstruct depth and depth-averaged momentum from the 3D side; exchange incoming/outgoing characteristic information. Agree one signed volume and horizontal-momentum transfer per coupling tick. Debit the donor and credit the receiver exactly once. Store sub-particle transfer remainders in a volume/momentum reservoir rather than rounding them away. Reservoir volume is part of total mass. Apply donor availability limits before transfer, and count each crossing particle once. Boundary support/ghost particles must not be counted as extra physical mass.

This coupling needs its own flat-water, passing-wave and returning-wave tests. A one-way forced 3D patch can be an intermediate prototype, but cannot be labeled two-way conservative coupling. A rendering overlap may hide a seam only after ownership and transferred mass are correct.

### P5: use one GPU backend for the final live hybrid

WebGPU compute is the practical choice for neighbor search, density projection and parallel reductions. A separate WebGPU simulation cannot cheaply share storage buffers with the existing WebGLRenderer; avoid per-frame CPU readback to bridge them.

Vendor the required official r182 WebGPU/TSL distribution and licenses, keeping the version pinned, and migrate custom GLSL and onBeforeCompile materials to NodeMaterial/TSL or explicit WGSL. These existing materials are not drop-in compatible with WebGPURenderer. The backend change is justified by compute requirements, not by a cosmetic preference. [R5]

Keep the P0/P1 WebGL path as a tested fallback with a candid capability description. Do not silently call that fallback a matching breaking-wave simulation. No forced dependency upgrade beyond the justified additional r182 distribution is necessary for the first-aid patch.

## 6. Rendering specification

1. Render opaque shore into linear color and depth, with cached static obstacle shadows. Update camera and target dimensions together.
2. Render offshore and 3D liquid into consistent front-depth/normal/thickness representations. Particle screen-space reconstruction is a candidate, but smoothing must preserve silhouettes, thin sheets and separated components. A single front-depth image cannot faithfully handle every multilayer refractive view; test orbit limits and use a real surface reconstruction or extra layers if that limitation is visible.
3. Reconstruct scene positions. Use a depth-aware approximate refracted lookup initially; reject foreground hits, disocclusions and out-of-bounds samples. Short refracted-ray tracing can improve it. A normal-offset UV lookup alone is not exact refraction.
4. Evaluate T=exp(-sigmaA*ell), where ell is a traced or explicitly approximated optical path. Composite in linear light: F*reflectedRadiance + (1-F)*(T*actualBackgroundColor + (1-T)*inScatter). Use one air/water IOR convention, about 1.333, with F0 about .0204, and let grazing Fresnel approach one. Validate material coefficients in a calibrated test tank rather than by darkening a random bed color.
5. Use a coherent environment for background and reflection, with optional local screen-space reflection plus environment fallback. No automatic claim of multiple scattering, exact caustics or path-traced fidelity.
6. Shade surface foam as a rough, shadow-receiving layer with contact depth; derive its source from resolved impact/compression/dissipation. Fine lace can remain cosmetic. Spray, mist and entrained bubbles need separate size, lifetime and opacity budgets.
7. Give cut faces the same optical conventions. A display cut plane is a rendering device, not necessarily a physical wall. Decide the simulation boundary independently and document it. If using the 3D surface, construct or ray-integrate the clipped volume at the presentation cut; do not retain an unrelated dark skirt.
8. Tone-map/expose/sRGB-encode exactly once. Custom materials must participate consistently. Use exact sRGB decoding for color literals or linear values, with retuning where the old approximation was baked into appearance. Provide offscreen antialiasing; renderer antialias:true alone does not multisample newly created render targets.

## 7. Performance accounting and proposed budget

All counts below are derived from code. None is a measured GPU bandwidth or frame time.

| Desktop simulation allocation | Format and count | MiB |
|---|---|---:|
| State | two 512x256 RGBA32F | 4.000 |
| Bed | one 512x256 RGBA32F | 2.000 |
| Foam | two 717x358 RGBA32F | 7.833 |
| Flow coordinates | two 717x358 RGBA32F | 7.833 |
| Spray | two targets, two 384x384 RGBA32F attachments each | 9.000 |
| **Subtotal** | excludes scene geometry/shadows/framebuffers/driver | **30.667** |

The scalar bed can use R32F, reducing its 2 MiB to .5 MiB. Bounded foam can use validated FP16; keep absolute flow coordinates and conserved state at appropriate precision.

- The solver's intended 330 Hz produces 43.254 million state fragments/s. Up to 11 reads plus one RGBA32F store imply about 7.73 GiB/s of logical access volume before caching/compiler optimization. This is not DRAM traffic measured on a device.
- Foam/flow targets have 1.958 times the state-cell count. Their sources do not contain a correspondingly finer physical solution.
- The surface has 131,072 vertices and 260,610 triangles; wet vertices can make 21 reads each, up to about 2.75 million texture instructions per surface draw. Fragment code has roughly 40 texture calls. Dry early returns and compiler optimization affect actual work.
- Spray integrates 147,456 slots and draws two point passes. Large transparent mist can be fill-bound; particle count alone does not predict its cost.
- Original prewarm advances about 7.50303 s: 2,476 SWE +412 foam +412 flow +137 spray =3,437 offscreen draws, plus eight initialization draws. Each 480-step callback submits hundreds of passes. No startup duration was measured.
- autoClear remains enabled for fully overwritten simulation targets. Disable it locally and measure; drivers may already optimize the clear, so do not promise a gain.

The proposed 3D prototype is not cheap by assumption: 40,000 particles x35 neighbors x4 iterations x120 steps/s is 672 million neighbor visits/s for **one** neighbor traversal. Density and correction stages can roughly double that, before neighbor construction and rendering. These are work estimates, not achievable-FPS claims.

**Initial acceptance budget on a declared desktop device:** 1280x720 physical rendering pixels, p95 total frame <=33.3 ms, with provisional allocations of 8-12 ms simulation, 8-12 ms rendering and the remainder for CPU/browser/headroom. Target p95 <=16.7 ms only after measurements support it. Record hardware, OS, browser, backend, DPR, warm/cold state, particle count and settings. A test that advances slower than wall time does not pass the performance gate.

Reduce microdetail and transparent fill before reducing physical time. Keep solver resolution independent from output pixels. Test foam at state resolution before keeping 1.4x scaling. Profile shader compilation and CPU procedural texture/bed construction as well as GPU work. Avoid synchronous readback/gl.finish in the ordinary frame loop.

## 8. Alternatives and limits of reproduction

| Route | Capability | Main tradeoff | Decision |
|---|---|---|---|
| Repair SWE only | Better bores, run-up and current interaction | Still cannot overturn or create thick detached sheets | Useful interim baseline, inadequate final target |
| SWE plus ballistic spray or animated crest ribbons | Cheap visual breakup, some multivalued-looking geometry | Uncoupled or kinematic motion does not supply a coherent pressure-driven liquid | Do not present as a physical reconstruction |
| Offshore SWE plus bounded 3D liquid | Live breaking, collision and changing flow within resolution limits | Backend migration, collision and coupling engineering; performance gate required | **Chosen live route** |
| New offline 3D liquid cache | Highest fidelity per runtime cost; arbitrary camera/time rendering | Forces, obstacles and wave changes require rebake; cache delivery can be large | Explicit alternative if live dynamics are not required |

A cache is genuine interactive 3D when the browser renders changing geometry/particles/volume with live camera, lights, pause and scrubbing. It does not make simulation forces or obstacles interactive. No original cache or mesh assets are supplied, so a new offline simulation must be built and cannot recover the reference trajectory exactly.

If selecting that route, first bake a short representative cycle with matching colliders and test its delivery. Changing liquid topology generally prevents using a single fixed-topology vertex-animation texture. Use independently encoded mesh chunks, stable-ID particles plus reconstruction, or a sparse-volume representation with an explicit loader. Do not crossfade incompatible meshes and call it liquid continuity.

For scale, an uncompressed 300,000-vertex mesh with 12-byte positions plus 4-byte normals already uses 4.8 MB per frame before indices: 144 MB/s at 30 fps. That is an estimate explaining the need for compression/chunking, not a recommended asset budget. Define first-use download, decoded-memory and streaming gates before choosing the encoding. Keep the camera interactive; never replace the scene with video.

Even the live hybrid cannot exactly reproduce the nine-million-particle reference's fine turbulence, droplets, air entrainment or offline rendering from these assets. A convincing reconstruction can match the composition, crest progression, collision, whitewater localization and optical cues. Exact motion matching requires original geometry, initial/boundary conditions, solver parameters and ideally original cache data.

## 9. Validation and acceptance matrix

These are proposed acceptance criteria, not tests already passed. Use manufactured/canonical cases before the scenic beach, and retain raw fields and diagnostic logs. Numerical tolerances can be justified for device precision, but cannot be loosened merely to make a clipped run pass.

| Test | Setup and measurements | Proposed pass |
|---|---|---|
| Stationary water | Flat/ramp/stepped bed and dry posts, forcing off, q=0, no initial foam, 60 simulated s. Track eta on genuinely wet cells, speed, mass, foam and births. | Wet-interior eta RMS <1e-4 units; max speed <1e-3 outside the dry-epsilon band; relative mass drift <1e-5; foam/source <1e-6 and no spray births. |
| Closed mass | Reflecting basin, unforced wave/run-up; double-precision reduction of h dx dy plus particle/reservoir volumes. | Relative drift <1e-5 over 60 s; no unreported clip/source correction. |
| Forced mass | Log every boundary face flux, relaxation source, particle transfer and emergency correction; include fractional reservoirs. | Residual abs(M-M0-integrated net sources)/M0 <1e-4. Corrections reported separately; sustained clipping is failure even if included in ledger. |
| Linear propagation | Flat bed, amplitude <=1% of depth, gauges at known distances, periodic/no-reflection test. | Crest/phase speed within 2% of sqrt(g h) for the SWE test; amplitude error decreases with refinement. Also report attenuation over one wavelength, initially target <10%. Do not confuse this with the full dispersive water-wave relation. |
| Boundary reflection | Send a packet toward the intended open boundary, use multiple gauges to separate incident/reflected waves. | Reflected/incident amplitude <=.1 in the specified band; no unexplained mean-level trend over 20 cycles. Reflective tank edges are tested separately. |
| Wet/dry front | Dry-bed dam break and slope run-up, track front position, pre-clamp depth, volume, rewetting and recession. | No nonfinite values or material negative h; front converges under refinement toward analytical/high-resolution benchmark, initially <5% position error in valid comparison interval. No foam generation in static dry-contact case. |
| Obstacles | Symmetric post test, rotated rock and reachable staircase; compare collider overlay and flux/penetration. | Symmetric response to a symmetric setup within discretization; no impermeable-face mass flux, no persistent penetration beyond collision tolerance, geometry mismatch <=one local cell. |
| Frame-rate invariance | Identical seed/initial state and scripted forcing at 30/60/120 fps, plus a .5 s stall and visibility pause. | At equal integer ticks: identical WebGL fixed-clock schedule, fluid-field relative L2 difference <=1e-5 on same device/reference path; particle backend may need a justified parallel-order tolerance. Wall/sim time differs by <one tick after backlog recovery; auxiliary tick/birth sequence agrees. |
| Grid and CFL | 360x180,512x256,1024x512 with appropriately reduced/adaptive dt; benign and strong forcing. | Bounded CFL under chosen verified limit, zero NaNs, no meaningful negative-depth correction, improving propagation/front convergence. Fixed old DT at higher grid is intentionally not acceptable. |
| 3D liquid | Flat pool, dam break, forced crest with foam disabled, vertical/overhanging collision. | Interior-density RMS error initially <=1%, p99 <=3% (exclude deficient free-surface samples appropriately); no persistent collider penetration; actual overturning and impact in side/orbit views. |
| Domain coupling | Flat-water seam, pulse crossing both ways, reflected return from a post, fixed and variable particle counts. | Mass/reservoir ledger closes to <1e-4; no duplicated water; seam eta discontinuity initially <.02 units and reflected amplitude <5% of incident in the interface-only test. |
| Optics | Submerged checker/rock, multiple camera elevations, shallows/deep column, reflection/shadow debug modes. | Actual underlying geometry is visible where optical path permits; no foreground leaks; continuous cut-face/surface conventions; grazing Fresnel approaches1; one output transform. |
| Reference framing | Independently annotate block corners, post centers/tops, staircase anchors; same crop/aspect. | Proposed landmark RMS <=5 pixels at1280x720 on selected unoccluded landmarks; no unintended top clipping. Archive correspondences; do not quote the code comment as validation. |
| Reference motion | When decodable footage is available, annotate at least two full crests, first rock/post impacts, max run-up and recession; compare phase-aligned sequences plus a separate equal-wall-time replay. | Proposed period/arrival timing within15%, breaking position within5% of domain length, correct ordering of impact/run-up/recession. Record uncertainty from perspective and unknown playback speed. These comparisons were not possible here. |
| Performance/startup | Named device, fixed physical pixels,60 s warm run plus cold reloads; separate CPU/GPU pass timing. | Initial live-hybrid gate p95<=33.3 ms with real-time clock;60 fps only if p95<=16.7 ms. Report startup time and memory, no context loss or growing backlog. |

The final visual acceptance should include at least: foam-free flat-gray motion, normal/depth debug, final shaded motion at the reference view, and a substantial camera orbit. A single attractive still does not pass.

## Primary references

- **R1:** Fernandez-Fernandez et al. (2022), Fast Octree Neighborhood Search for SPH Simulations. [Project](https://www.animation.rwth-aachen.de/publication/0579/), [paper](https://animation.rwth-aachen.de/media/papers/79/2022-SA-NeighborhoodSearch.pdf), Section4, Figure6, Tables2-3. Research method/scene facts only; no original beach asset/cache is in the submitted package.
- **R2:** Audusse et al. (2004), A Fast and Stable Well-Balanced Scheme with Hydrostatic Reconstruction for Shallow Water Flows. [Author-institution record](https://publications.imp.fu-berlin.de/478/), [DOI](https://doi.org/10.1137/S1064827503431090).
- **R3:** Chentanez and Mueller (2010), Real-time Simulation of Large Bodies of Water with Small Scale Details. [Author-hosted paper](https://matthias-research.github.io/pages/publications/hfFluid.pdf). Supports the heightfield limitation and the idea of converting unresolved liquid to a separate representation; the proposed nearshore pressure solver is additional design work.
- **R4:** Macklin and Mueller (2013), Position Based Fluids. [Author project](https://blog.mmacklin.com/project/pbf/), [paper](https://matthias-research.github.io/pages/publications/pbf_sig_preprint.pdf). A candidate algorithm, not a benchmark for this browser or scene.
- **R5:** [Three.js WebGPURenderer manual](https://threejs.org/manual/pages/webgpurenderer). Backend/custom-material constraints. Version-specific current-project findings were checked against the supplied r182 source itself.

## Appendix A: complete first-aid diff

The proposed diff passed JavaScript parsing and patch applicability checks. It has not executed in WebGL and is not the final architecture.

```diff
--- a/project/app.js
+++ b/project/app.js
@@ -100,7 +100,7 @@
 function frame(now){
  requestAnimationFrame(frame);
  if(!warmed)return;
- const dt=last?Math.min((now-last)/1000,.05):0;last=now;
+ const dt=last?Math.max((now-last)/1000,0):0;last=now;
  if(document.hidden)return;
  if(playing)water.update(dt);
  water.setPixel(renderer.domElement.height/720);
--- a/project/water.js
+++ b/project/water.js
@@ -1,7 +1,7 @@
 import * as THREE from 'three';
 import {L,W,HMEAN,SUN,NOISE_GLSL,random} from './shore.js';
 
-const G=7.2,DT=1/330,MAX_STEPS=8;
+const G=7.2,DT=1/330,MAX_STEPS=24,TRANSPORT_STEPS=6;
 
 // Depth-averaged shallow water: HLL fluxes with hydrostatic reconstruction, so waves steepen into
 // real bores, wet and dry the beach, and reflect off the rocks and posts stamped into the bed.
@@ -49,25 +49,36 @@
   float eta=uEta+.05*sin(y*.7+uTime*.43)+.035*sin(y*1.9-uTime*.7);
   float h=max(eta-bC,0.),amp=eta-${HMEAN.toFixed(2)};
   vec3 target=vec3(h,h*amp*sqrt(uG/max(${HMEAN.toFixed(2)}-bC,.5)),0.);
-  s.xyz=mix(s.xyz,target,.09*(1.-x/2.)*(1.-x/2.));
+  float a0=.09*(1.-x/2.)*(1.-x/2.);
+  // Preserve the old forcing at 1/330 s, but express relaxation in physical time.
+  float a=1.-pow(1.-a0,330.*uDt);
+  s.xyz=mix(s.xyz,target,a);
  }
  gl_FragColor=s;
 }`;
 
-// Foam is transported semi-Lagrangian once per frame: R foam, G wetness, B spray energy.
+// Fixed-clock transport: R foam, G stationary ground wetness, B cosmetic spray source.
 const FOAM=`
 uniform sampler2D uState,uBed,uPrev;uniform vec2 uTexel,uWorld;uniform float uDt;varying vec2 vUv;
-float etaAt(vec2 p){vec4 s=texture2D(uState,p);return s.x+texture2D(uBed,p).x;}
-vec2 velAt(vec2 p){vec4 s=texture2D(uState,p);return s.yz/max(s.x,.06);}
+ivec2 clampCell(ivec2 c){return clamp(c,ivec2(0),textureSize(uState,0)-ivec2(1));}
+vec4 stateAt(ivec2 c){return texelFetch(uState,clampCell(c),0);}
+float bedAt(ivec2 c){return texelFetch(uBed,clampCell(c),0).x;}
+float wetEtaAt(ivec2 c,float etaC){vec4 s=stateAt(c);return s.x>.012?s.x+bedAt(c):etaC;}
+vec2 velAt(ivec2 c){vec4 s=stateAt(c);return s.x>.012?s.yz/max(s.x,.06):vec2(0.);}
 void main(){
- vec4 st=texture2D(uState,vUv);float h=st.x;vec2 v=st.yz/max(h,.06);
+ ivec2 size=textureSize(uState,0),c=clampCell(ivec2(vUv*vec2(size)));
+ vec4 st=stateAt(c);float h=st.x,etaC=h+bedAt(c);vec2 v=st.yz/max(h,.06);
  vec4 prev=texture2D(uPrev,vUv-v*uDt/uWorld);
- vec2 d=uTexel;vec2 dx=vec2(d.x,0.),dy=vec2(0.,d.y);vec2 cell=uWorld*d;
- float ex=(etaAt(vUv+dx)-etaAt(vUv-dx))/(2.*cell.x),ey=(etaAt(vUv+dy)-etaAt(vUv-dy))/(2.*cell.y);
- float div=(velAt(vUv+dx).x-velAt(vUv-dx).x)/(2.*cell.x)+(velAt(vUv+dy).y-velAt(vUv-dy).y)/(2.*cell.y);
- float bx=(texture2D(uBed,vUv+dx*2.).x-texture2D(uBed,vUv-dx*2.).x)/(4.*cell.x),by=(texture2D(uBed,vUv+dy*2.).x-texture2D(uBed,vUv-dy*2.).x)/(4.*cell.y);
+ vec2 cell=uWorld/vec2(size);ivec2 dx=ivec2(1,0),dy=ivec2(0,1);
+ // Dry solid tops are not a free surface. Read cell values, not a linear mix of wet and dry eta.
+ float ex=(wetEtaAt(c+dx,etaC)-wetEtaAt(c-dx,etaC))/(2.*cell.x);
+ float ey=(wetEtaAt(c+dy,etaC)-wetEtaAt(c-dy,etaC))/(2.*cell.y);
+ float div=(velAt(c+dx).x-velAt(c-dx).x)/(2.*cell.x)+(velAt(c+dy).y-velAt(c-dy).y)/(2.*cell.y);
+ float bx=(bedAt(c+dx*2)-bedAt(c-dx*2))/(4.*cell.x),by=(bedAt(c+dy*2)-bedAt(c-dy*2))/(4.*cell.y);
  float wetNow=smoothstep(.015,.05,h),speed=length(v),steep=length(vec2(ex,ey)),bedSlope=length(vec2(bx,by));
- float crest=smoothstep(.13,.42,steep)*smoothstep(0.,.4,-(ex*v.x+ey*v.y)/max(steep*speed,.15)+.35);
+ float downSlope=-(ex*v.x+ey*v.y)/max(steep*speed,.0001);
+ // This is a cosmetic breaking proxy; its zero-flow source is exactly zero.
+ float crest=smoothstep(.13,.42,steep)*smoothstep(.05,.65,downSlope)*smoothstep(.2,.8,speed);
  float converge=smoothstep(.25,1.1,-div);
  float impact=smoothstep(1.1,3.,speed)*smoothstep(.55,2.4,bedSlope);
  float swash=smoothstep(.8,3.4,speed)*(1.-smoothstep(.1,.75,h));
@@ -75,8 +86,10 @@
  float src=(crest*.72+converge*.16+impact*1.7+swash*.1)*wetNow*maker*(1.-min(prev.r,1.)*.7);
  float foam=prev.r+uDt*src;
  foam*=exp(-uDt*mix(.5,.62,smoothstep(.5,2.2,h)));
- foam*=mix(.86,1.,wetNow);
- float wet=max(prev.g*exp(-uDt*.11),wetNow);
+ // Equivalent to the old 0.86 multiplier at 60 Hz, now a rate per simulated second.
+ foam*=exp(-uDt*9.049373*(1.-wetNow));
+ // Wet ground stays at its world location while surface foam is transported.
+ float wet=max(texture2D(uPrev,vUv).g*exp(-uDt*.11),wetNow);
  float energy=clamp(impact*.9+crest*.08,0.,1.)*wetNow*maker;
  gl_FragColor=vec4(min(foam,1.25),wet,energy,1.);
 }`;
@@ -93,7 +106,7 @@
 
 const SPRAY_SIM=`
 precision highp float;precision highp sampler2D;
-uniform sampler2D uPos,uVel,uState,uBed,uFoamTex;uniform float uDt,uTime;
+uniform sampler2D uPos,uVel,uState,uBed,uFoamTex;uniform float uDt,uTime,uG;
 in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec2 uvOf(vec3 p){return vec2((p.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-p.z)/${W.toFixed(3)});}
@@ -103,14 +116,16 @@
   vec2 r=vUv*vec2(913.,717.)+fract(uTime*vec2(1.37,2.91))*411.;
   vec2 at=vec2(hash(r),hash(r+17.3));
   float e=texture(uFoamTex,at).b;
-  if(hash(r+41.7)<e*e*.32+e*.03){
+  float p60=clamp(e*e*.32+e*.03,0.,.999);
+  float pBirth=1.-pow(1.-p60,60.*uDt);
+  if(hash(r+41.7)<pBirth){
    vec4 st=texture(uState,at);float b=texture(uBed,at).x;vec2 fl=st.yz/max(st.x,.1);
    float a=hash(r+3.1)*6.2832,sp=hash(r+7.7),up=(.4+pow(hash(r+9.3),2.)*3.9)*(.35+e);
    p=vec4(at.x*${L.toFixed(2)}-${(L/2).toFixed(2)},b+st.x+.03,${(W/2).toFixed(3)}-at.y*${W.toFixed(3)},.45+hash(r+5.2)*1.5);
    v=vec4(fl.x*.62+cos(a)*sp*.95,up,-fl.y*.62+sin(a)*sp*.95,seed);
   }else{p=vec4(0.,-50.,0.,0.);}
  }else{
-  v.y-=4.6*uDt;v.xyz*=exp(-uDt*(.45+seed*.9));
+  v.y-=uG*uDt;v.xyz*=exp(-uDt*(.45+seed*.9));
   p.xyz+=v.xyz*uDt;p.w-=uDt;
   vec2 at=uvOf(p.xyz);
   if(at.x<0.||at.x>1.||at.y<0.||at.y>1.)p.w=0.;
@@ -175,7 +190,7 @@
  let particles=[pRT(),pRT()];
  const sprayInit=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`precision highp float;in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){oPos=vec4(0.,-50.,0.,0.);oVel=vec4(0.,0.,0.,h(vUv*937.));}`,depthTest:false,depthWrite:false});
  run(sprayInit,particles[0]);run(sprayInit,particles[1]);
- const sprayUniforms={uPos:{value:null},uVel:{value:null},uState:{value:null},uBed:{value:bedTex},uFoamTex:{value:null},uDt:{value:1/60},uTime:{value:0}};
+ const sprayUniforms={uPos:{value:null},uVel:{value:null},uState:{value:null},uBed:{value:bedTex},uFoamTex:{value:null},uDt:{value:1/60},uTime:{value:0},uG:{value:G}};
  const spraySim=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:SPRAY_SIM,uniforms:sprayUniforms,depthTest:false,depthWrite:false});
 
  Object.assign(shared,{uState:{value:state[0].texture},uBedTex:{value:bedTex},uFlow:{value:flowRT[0].texture},uTile:{value:tile},uWeights:{value:new THREE.Vector2(1,0)},uTime:{value:0},uSimTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uSun:{value:SUN.clone()}});
@@ -213,20 +228,17 @@
   }
   void main(){
    vec4 st=texture2D(uState,vTexUv);float h=st.x;
-   float alpha=smoothstep(.006,.055,h);if(alpha<.01)discard;
-   vec2 d=uSimTexel*2.2,cell=uWorld*d;
-   float ex=(etaAt(vTexUv+vec2(d.x,0.))-etaAt(vTexUv-vec2(d.x,0.)))/(2.*cell.x);
-   float ey=(etaAt(vTexUv+vec2(0.,d.y))-etaAt(vTexUv-vec2(0.,d.y)))/(2.*cell.y);
+   float alpha=smoothstep(.006,.055,h);
+   // Diagnostic macro normal from the geometry actually drawn; no dry bed gradient.
+   vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
+   vec3 macroN=normalize(cross(sx,sy));if(macroN.y<0.)macroN=-macroN;
    vec4 flow=texture2D(uFlow,vTexUv);vec2 q1=flow.xy,q2=flow.zw;
    float wa=uWeights.x,wb=uWeights.y;
-   vec2 ee=vec2(.012,0.);
-   float rip(vec2 q){return 0.;}
-   float r0=wa*lace(q1*1.7)+wb*lace(q2*1.7);
-   float rx=wa*lace(q1*1.7+ee.xy)+wb*lace(q2*1.7+ee.xy);
-   float ry=wa*lace(q1*1.7+ee.yx)+wb*lace(q2*1.7+ee.yx);
-   vec2 micro=vec2(rx-r0,ry-r0)/.012*.006*smoothstep(1.,4.,vWorld.x+12.);
    float dryness=smoothstep(.0,.05,h);
-   vec3 n=normalize(vec3(-(ex*dryness+micro.x),1.,ey*dryness+micro.y));
+   float detailHeight=.006*(wa*lace(q1*1.7)+wb*lace(q2*1.7))*smoothstep(1.,4.,vWorld.x+12.)*dryness;
+   // Screen derivatives include the deformation of the advected coordinate fields.
+   vec3 r1=cross(sy,macroN),r2=cross(macroN,sx);float det=dot(sx,r1);
+   vec3 n=normalize(max(abs(det),1e-10)*macroN-sign(det)*(dFdx(detailHeight)*r1+dFdy(detailHeight)*r2));
    vec3 view=normalize(cameraPosition-vWorld);
    if(!gl_FrontFacing)n=-n;
    float nv=max(dot(view,n),0.);
@@ -248,14 +260,15 @@
    float sp1=wa*texture2D(uTile,q1*vec2(.12,.9)).g+wb*texture2D(uTile,q2*vec2(.12,.9)).g;
    float sp2=wa*texture2D(uTile,q1*vec2(.31,1.7)+.3).g+wb*texture2D(uTile,q2*vec2(.31,1.7)+.3).g;
    float pattern=clamp((l1-.5)*1.9+.5,0.,1.)*.55+(1.-min(sp1,sp2))*.45;
-   float faceSlope=length(vec2(ex,ey))*smoothstep(1.5,4.5,vWorld.x+12.);
-   float cover=fm.r*.62+smoothstep(.05,.3,faceSlope)*.4;
-   float thresh=1.02-cover*.8;
-   float foam=smoothstep(thresh,thresh+.1,pattern)*smoothstep(.02,.12,cover);
-   foam=max(foam,smoothstep(.6,1.4,length(vec2(ex,ey)))*smoothstep(.42,.62,pattern)*dryness*.85);
+   // Coverage comes only from transported foam, never from a dry obstacle's apparent slope.
+   float cover=clamp(fm.r*.62,0.,1.);
+   float thresh=1.02-cover*.8,aa=max(.05,fwidth(pattern));
+   float foam=smoothstep(thresh+.05-aa,thresh+.05+aa,pattern)*smoothstep(.02,.12,cover);
    foam*=.72+.28*smoothstep(.3,.62,pattern);
    float lit=.82+.18*clamp(dot(n,normalize(vec3(.05,1.,-.5))),0.,1.);
    col=mix(col,S(.8,.8,.77)*lit,clamp(foam,0.,.95));
+   // Keep screen derivatives above this nonuniform discard.
+   if(alpha<.01)discard;
    gl_FragColor=vec4(col,alpha);
    #include <colorspace_fragment>
   }`.replace('float rip(vec2 q){return 0.;}','')});
@@ -307,16 +320,17 @@
  for(const m of [droplets,mist]){m.frustumCulled=false;scene.add(m);}
  droplets.renderOrder=3;mist.renderOrder=4;
 
- let simTime=0,accum=0,warmSteps=0,prevFrac=[0,0];
+ let simTime=0,accum=0,simSteps=0,prevFrac=[0,0];
  const PERIOD=5.3;
  function swellHeight(t){
   const th=2*Math.PI*t/PERIOD+.55*Math.sin(t*.19);
   const amp=.95+.24*Math.sin(t*.37+1.)+.13*Math.sin(t*.83);
   return HMEAN+amp*(Math.cos(th)+.3*Math.cos(2*th+.25)+.08*Math.cos(3*th+.5))/1.2;
  }
- function stepSim(){
+ function stepSim(withParticles=true){
   simMat.uniforms.uState.value=state[0].texture;simMat.uniforms.uEta.value=swellHeight(simTime);simMat.uniforms.uTime.value=simTime;
-  run(simMat,state[1]);state.reverse();simTime+=DT;
+  run(simMat,state[1]);state.reverse();simTime=(++simSteps)*DT;
+  if(simSteps%TRANSPORT_STEPS===0)stepTransport(DT*TRANSPORT_STEPS,simTime,withParticles);
  }
  function stepTransport(dt,time,withParticles){
   foamMat.uniforms.uState.value=state[0].texture;foamMat.uniforms.uPrev.value=foamRT[0].texture;foamMat.uniforms.uDt.value=dt;run(foamMat,foamRT[1]);foamRT.reverse();
@@ -336,13 +350,17 @@
  }
  return {
   // Run the sea forward before the first frame so the view opens mid-wave.
-  prewarm(seconds,count){for(let i=0;i<count&&simTime<seconds;i++){stepSim();if(++warmSteps%6===0)stepTransport(DT*6,simTime,simTime>seconds-2.5);}publish();return simTime>=seconds;},
+  prewarm(seconds,count){for(let i=0;i<count&&simTime<seconds;i++)stepSim(simTime+DT>seconds-2.5);publish();return simTime>=seconds;},
   update(dt){
-   accum=Math.min(accum+dt,MAX_STEPS*DT);let steps=0;
-   while(accum>=DT&&steps<MAX_STEPS){stepSim();accum-=DT;steps++;}
-   if(steps)stepTransport(steps*DT,simTime,true);
+   if(!Number.isFinite(dt)||dt<0)throw new RangeError("Invalid elapsed time");
+   accum+=dt;
+   const steps=Math.min(Math.floor((accum+DT*1e-9)/DT),MAX_STEPS);
+   for(let i=0;i<steps;i++)stepSim();
+   // Preserve backlog under load. The max only removes tiny negative roundoff.
+   accum=Math.max(0,accum-steps*DT);
    publish();
   },
+  getDiagnostics(){return {simTime,simSteps,backlogSeconds:accum,transportHz:1/(DT*TRANSPORT_STEPS)};},
   setPixel(v){dropletsU.uPixel.value=v;mistU.uPixel.value=v;},
  };
 }
```

## Appendix B: ready-to-paste Codex brief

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
