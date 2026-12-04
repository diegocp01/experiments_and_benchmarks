# Peer review of combined first-aid patch

Reviewed `output/beach-review/first-aid.patch` and `review-work/first-aid-candidate/project/water.js`. No blocking issue found in the clock, warm-up, transport schedule, forcing-rate change, or spray uniform wiring.

The source-extracted, no-op-draw JavaScript harness is `peer-clock-probe.mjs`; results are `peer-clock-results.json`. This is a scheduler check, not WebGL execution or a solver run.

- Prewarm now lands exactly on7.5s /2475 solver steps. Auxiliary transport has run412 times, most recently at7.490909s. It is normal that the auxiliary tick trails the solver by3 steps at this startup endpoint.
- After60 further wall-clock seconds, ideal30/60/120fps all land on67.5s /22275 solver steps, with exactly3300 added transport ticks and3300 added particle ticks. No backlog remains in these cases.
- A synthetic0.5s stall is preserved as backlog rather than discarded. Subsequent60fps calls drain it in the tested no-op workload. This establishes accounting only, not ability of a real GPU to catch up.
- The integer-index-derived simTime prevents repetitive-addition drift, and the epsilon in the accumulated-step floor resolves the original one-step boundary lag. `MAX_STEPS=24` supports30fps when compute capacity permits, but persistent throughput below13.75 rendered updates/s cannot consume330 solver steps/s and will grow backlog. The diagnostics expose that state. A production overload policy remains necessary.
- First-order left-endpoint forcing is unchanged: step N reads simTime at N−1, then increments before auxiliary work. Prewarm retains particle suppression until approximately5s and uses the same fixed6-step phase during subsequent playback.
- The forcing alpha conversion exactly preserves the330Hz reference coefficient and gives timestep-independent relaxation toward a constant target; it does not solve reflection, wave dispersion, positivity, or all nonautonomous forcing-integration error.
- Spray uG is declared, uploaded, and used consistently. Hazard-normalized births and fixed55Hz transport make render-frame grouping irrelevant; particle dynamics remain a cosmetic one-way system.
- Foam at zero velocity now has zero crest/impact/swash/convergence source, dry-neighbor height samples are masked, and renderer-only slope foam is removed. The changed decay interpolates rates rather than per-step multipliers for partially wet cells; it preserves the advertised fully dry0.86-at60Hz endpoint, not every intermediate wetness multiplier exactly. This is acceptable and worth recognizing if comparing appearance.
- GLSL integer texture reads are consistent with the supplied WebGL2 pipeline (already using texelFetch in the solver). This peer review did not compile shaders; runtime validation remains the root reviewer's responsibility.
