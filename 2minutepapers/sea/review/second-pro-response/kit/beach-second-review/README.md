# Second-review repair kit

![The coastal ruins simulation shown in the second review evidence](readme-preview.jpg)

Read `SECOND_REVIEW.md` for the audit and `CODEX_NEXT_MILESTONE.md` for execution priorities.

## Contents

- `patches/`: three applicable patches against the updated `sea/` package.
- `patched-source/`: only changed/new candidate files, after all three patches. This is not a standalone scene; overlay them on a copy of the supplied package or apply the patches.
- `probes/`: independent CPU checks and raw results. They are not WebGL executions or browser benchmarks.
- `evidence/SUPPLIED-*`: selected observations supplied with the project, clearly separated from independent results.
- `evidence/SUBMITTED_MANIFEST.json`: unchanged original updated-package manifest.
- `VALIDATION.json`: patch/syntax/probe verification performed for this kit.

## Apply

From a copy of the updated `sea/`, apply in this order, using the appropriate path to this kit:

```sh
git apply /path/to/beach-second-review/patches/pressure-deadband.patch
git apply /path/to/beach-second-review/patches/render-fixes.patch
git apply /path/to/beach-second-review/patches/review-harness.patch
```

The patches do not add a 3D solver. The numerical patch removes the small-gradient deadband and improves pressure arithmetic; it does not implement positivity or compensated depth. The optical patch repairs camera/local-path bugs, not general refraction. The harness patch strengthens measurement and may expose failing tests; it does not change physics to make them pass.

`tests/package_review.py` intentionally refuses old-schema or source-mismatched simulation records. Rerun all required browser cases from a freshly loaded page on an immutable source tree before regenerating project results. Do not relabel the supplied raw records as patched results.

## Reproduce CPU checks

The collision probe uses Node's `registerHooks`; use a Node version that provides it. Other probes use ordinary ES modules. If your Node version lacks `registerHooks`, use a supported newer Node or an equivalent import-map loader; do not download different Three.js code. The exact review runtime version is recorded in `VALIDATION.json`.

```sh
node /path/to/sea/tests/clock.test.mjs
node probes/clock-stress.mjs /absolute/path/to/sea
node probes/collision-audit.mjs /absolute/path/to/sea
node probes/render-probes.mjs /absolute/path/to/sea
node probes/deadband-probe.mjs
node probes/algebra-cfl-probe.mjs
node probes/measurement-counterexamples.mjs
```

The deadband and algebra probes reproduce equations/branches disclosed in their source, rather than compiling GLSL. They deliberately test the submitted method even after candidate source is patched. The camera/collision probes import the supplied r182 math and meshes, without creating WebGL.

## Browser work still required

Serve the patched scene locally, run `tests/verify.html`, compile every shader, inspect normal/depth/foam views, and execute the stronger cases in the review. No current WebGL rendering or GPU timings were independently produced in this environment. Do not treat Node parsing of shader-containing JavaScript as GLSL compilation.
