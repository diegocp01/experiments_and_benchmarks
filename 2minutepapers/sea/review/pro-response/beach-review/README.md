# Beach review kit

![The beach reconstruction shown in the first review evidence](readme-preview.png)

Read BEACH_SCENE_REVIEW.md, then CODEX_IMPLEMENTATION_BRIEF.md.

first-aid.patch is a proposed interim repair against the original submitted project, not a completed rebuild. It passed JavaScript parsing and patch applicability checks. GPU shaders and rendered behavior were not executed here. Original source files were not changed.

## Apply to a copy of the supplied archive

From the extracted sea-review directory containing project/:

```sh
git apply --check /path/to/first-aid.patch
git apply /path/to/first-aid.patch
```

If working inside project/ itself, use git apply -p2 for these patch paths.

## CPU probe reproduction

The attached original project and vendored Three.js are required. From this kit directory:

```sh
node probes/export-bed.mjs /path/to/sea-review/project ./probe-inputs
c++ -O3 -std=c++17 probes/probe.cpp -o ./sea-numerics-probe
./sea-numerics-probe 128 3300 0 ./probe-inputs
./sea-numerics-probe 360 3300 1 ./probe-inputs
./sea-numerics-probe 512 3300 1 ./probe-inputs
./sea-numerics-probe 1024 330 1 ./probe-inputs
node probes/timing_probe.mjs
python probes/stationary_foam.py ./probe-inputs
```

The 1024 stress is expected to fail numerically at the original timestep; process exit zero does not indicate success. It is not an approved configuration.

probe.cpp is a mathematically equivalent float32 CPU equation port, not bit-exact GLSL. Differences include CPU functions, expression grouping, and float indexed time versus JavaScript accumulated time uploaded to shaders. It does not execute GPU foam, flow, spray or rendering. Volume sums use float64. Stationary-foam counts use solver-cell centers, not the original finer foam-target sample positions. The corrected clock harness uses no-op GPU draws and validates scheduling only.

The report includes exact methods, limitations, measured CPU-equation/scheduler results, source-derived operation counts, and proposed acceptance targets. None of these is a browser FPS benchmark.

After applying the patch to a copy, test its extracted scheduler with:

```sh
node probes/peer-clock-probe.mjs /path/to/patched/project/water.js
```
