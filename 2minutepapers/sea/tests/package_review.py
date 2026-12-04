"""Package the reviewed local scene and its measured evidence, without caches or secrets."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'review/pro-response'
FINAL_RESULTS = [
    'gpu-rest-512.json', 'gpu-cadence-512.json', 'gpu-forced-360.json',
    'gpu-forced-512.json', 'gpu-forced-1024.json', 'gpu-long-512.json',
    'gpu-reflection-512.json', 'gpu-wave-speed-512.json', 'collision-512.json',
]
results = {name: json.loads((EVIDENCE / name).read_text()) for name in FINAL_RESULTS}
assert all(result['pass'] for result in results.values()), 'A required recorded check failed'
# Repack only observations from this exact immutable source snapshot.
SOURCE_PATHS = [
    'app.js', 'shore.js', 'ruins.js', 'swe.js', 'simulation-clock.js', 'water-transport.js',
    'collision.js', 'water-display.js', 'water-optics.js', 'water.js', 'index.html', 'style.css',
    'tests/verify.js', 'tests/verify.html', 'tests/review-metrics.js', 'tests/contact.js', 'tests/contact.html', 'tests/optics.js', 'tests/optics.html',
    'vendor/three/three.module.js', 'vendor/three/three.core.js',
    'vendor/three/addons/utils/BufferGeometryUtils.js',
    'vendor/three/addons/controls/OrbitControls.js',
]
source_hashes = {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in SOURCE_PATHS}
for name, result in results.items():
    capture = result.get('capture', {})
    assert capture.get('schemaVersion') == 2, f'Rerun {name}: missing current capture schema'
    assert capture.get('sourceHashes') == source_hashes, f'Rerun {name}: source hashes differ'
for n in (360, 512, 1024):
    assert 'boundaryVolume' in results[f'gpu-forced-{n}.json'], 'Outdated forcing-strip results'

rest = results['gpu-rest-512.json']
long_run = results['gpu-long-512.json']
reflection = results['gpu-reflection-512.json']
wave = results['gpu-wave-speed-512.json']
collision = results['collision-512.json']
cadence = results['gpu-cadence-512.json']['cases'][0]
perf = json.loads((EVIDENCE / 'desktop-playback.json').read_text())
assert (perf['width'], perf['height'], perf['solverHz']) == (1280, 720, 720)
assert perf['playing'] and not perf['overloaded']
perf_provenance = ('Playback source hashes match this snapshot.' if perf.get('capture', {}).get('sourceHashes') == source_hashes else 'Playback source hashes were not captured for this snapshot. The following is a retained device observation; recollect it before claiming current-build performance.')

grid_rows = []
for n in (360, 512, 1024):
    r = results[f'gpu-forced-{n}.json']
    grid_rows.append(f"| {n} × {n//2} | {r['solverHz']} | {r['maxCfl']:.4f} | {r['relativeMassResidual']:.3e} | {r['negativeDepthCorrectionVolume']:g} |")

report = f"""# Review implementation and validation

This is a repaired WebGL shallow-water fallback. It is **not a completed 3D liquid reconstruction** of the reference. The original GPT-6 Pro review and implementation brief are retained in `pro-response/beach-review/`; the initial source is retained in `../previous/pre-pro-review/`.

## Implemented

The first-aid patch was applied, then extended with a modular integer simulation clock, 60 Hz auxiliary transport, grid-dependent timesteps, a hydrostatic pressure-residual formulation, explicit volume/correction accounting, and removal of the velocity cap. The offshore forcing strip and reflecting wall were replaced with an incoming-characteristic/outgoing-characteristic boundary and an approximate second-order return current.

Rocks, posts and stairs now supply their actual transformed collision triangles. Display height is cached and shared by geometry/normals/cut faces. Water samples actual opaque scene color/depth, uses common linear-light optical conventions on the surface and cut faces, and receives real shadows on foam. Mist, procedural relief and microdetail were reduced/filtered. Ground wetness is stationary; foam cannot arise from stationary dry-obstacle slopes; advection uses explicit bilinear sampling.

## Actual WebGL measurements

These execute the browser shaders, not just a CPU port. Each simulation record is schema version 2 and includes the checked source hashes. Wave amplitude, energy and width are reported in the raw records; centroid speed alone is not a waveform-accuracy gate. The scene uses gravity 7.2 in uncalibrated scene units. Rendering tests used a MacBook Air with Apple M5 and 16 GB RAM in the Codex in-app browser.

| Check | Result |
| --- | --- |
| Lake at rest, 512 × 256, 60 simulated seconds | Maximum speed **{rest['maxSpeed']:g}**; foam **{rest['foamMax']:g}**; active spray **{rest['sprayCount']}**; wet-interior elevation RMS **{rest['wetEtaRms']:.3e}** |
| Resting relative mass residual | **{rest['relativeMassResidual']:.3e}**; includes initial CPU/GPU FP32 quantization |
| 30 / 60 / 120 fps grouping plus jitter/stalls, {cadence['simTime']:g} simulated seconds each after backlog catchup | State, ledger, foam, flow, spray positions and spray velocities **bit-identical**, {cadence['simSteps']} solver ticks and {cadence['transportTicks']} auxiliary ticks; this is not a realtime performance result |
| Small Gaussian-wave propagation, flat bed, depth 2, 2 seconds | **{wave['measuredSpeed']:.6f}** versus sqrt(g h) **{wave['expectedSpeed']:.6f}**; error **{wave['relativeSpeedError']*100:.2f}%** |
| Outgoing small Gaussian pulse, flat bed, 4 seconds | Residual peak **{reflection['residualToInputAmplitudeRatio']*100:.2f}%** of input amplitude (target <10%); not a broadband reflection proof |
| Small-wave / exit-pulse perturbation-relative mass residual | **{wave['relativePerturbationMassResidual']*100:.3f}% / {reflection['relativePerturbationMassResidual']*100:.3f}%**; normalized to the initial pulse rather than the full tank |
| Mesh collision envelope, 64 obstacle-cell samples | Raycast comparison maximum height error **{collision['maxHeightError']:.3e}** |
| Beach, 120 simulated seconds | No nonfinite values or negative-depth corrections; maximum cell-centre CFL **{long_run['maxCfl']:.4f}**; relative accounted mass residual **{long_run['relativeMassResidual']:.3e}** |
| Average volume over seconds 60–90 / 90–120 | **{long_run['meanVolumes'][1]:.6f} / {long_run['meanVolumes'][2]:.6f}**; change **{long_run['lateMeanChange']*100:.4f}%** |

### Forced beach, 10 simulated seconds

| Solver grid | Solver Hz | Maximum cell-centre CFL | Relative mass residual | Negative-depth correction volume |
| --- | ---: | ---: | ---: | ---: |
{chr(10).join(grid_rows)}

All three runs have zero nonfinite values and zero negative-depth corrections. Mass residual is `(volume - initialVolume - signedBoundaryVolume - correctionVolume) / initialVolume`. Instantaneous total volume oscillates as waves cross the open boundary; that exchange is not a leak. The long-run comparison uses 30-second means rather than unrelated single frames.

The Node clock tests also pass at 240/480/720/1320 solver Hz, including 30/60/120 fps for a minute, a half-second stall, backlog recovery, reset and invalid input. This scheduler check is separate from GPU simulation. All application/test JavaScript parses.

## Rendering and playback

{perf_provenance}

At **1280 × 720 physical pixels**, the retained playback record reports **{perf['frameP50Ms']:.1f} ms median / {perf['frameP95Ms']:.1f} ms p95** over its last 240 animation-frame intervals, while playing with **{perf['backlogSeconds']*1000:.3f} ms** simulation backlog. These are browser frame intervals, **not per-pass GPU timer measurements**. Capture timestamp: {perf['capturedAtUTC']}. This is one local-device sample, not a cross-device performance guarantee.

Rendering, interaction and screenshot validation require separate captures bound to the current source hashes. The simulation-only harness does not validate those operations. Retained screenshots and earlier console/control observations must not be described as current-build validation without a new capture.

`../preview.png` and the PNG files in `pro-response/` are retained images unless independently rebound to the current source. Resting-state accuracy is given by the numeric metrics above; exact zero velocity is not assumed.

## Still required for the requested exact reconstruction

- A pressure/density-solved 3D nearshore liquid domain, real overturning/impact, reconstructed volume/surface, and conservative two-way coupling. None of the current foam/spray is a substitute for that liquid.
- General adaptive interface-CFL control and a verified shared-face positivity/draining limiter. Fixed substeps are validated for the tested scene only; the depth clamp still exists and is accounted for.
- Broader wave-spectrum reflection/convergence tests, 3D density/collision gates, per-pass GPU timings, and overload quality adaptation.
- Scene/environment reflections beyond the analytic studio approximation, robust offscreen refraction, and multi-frame comparison against the reference. No exact landmark error or frame-identical timing is claimed.

The existing [3D implementation brief](pro-response/beach-review/CODEX_IMPLEMENTATION_BRIEF.md) remains the continuation plan. This repair does not claim completion of its P3/P4 work.

## Reproduce

Run `python3 -m http.server 8012 --bind 127.0.0.1` in the scene directory, open `/tests/verify.html`, and run the named cases. Reload when changing grid or bed. Run `node tests/clock.test.mjs` for the clock. Use `/?debug=1&benchmark=1` at 1280 × 720 CSS pixels for one physical pixel per CSS pixel. Raw records are in `pro-response/`; hashes of the packaged source are in `UPDATED_MANIFEST.json`.
"""
(ROOT / 'review/IMPLEMENTATION_RESULTS.md').write_text(report)

# Explicit allowlist: no .env, credentials, caches, repositories or unrelated work.
files = set(ROOT.glob('*.js'))
files.update(ROOT / name for name in ['index.html', 'style.css', 'README.md', 'preview.png'])
for directory in ['vendor', 'tests', 'previous/pre-pro-review']:
    files.update(p for p in (ROOT / directory).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
files.add(ROOT / 'reference/compare.png')
for name in ['gpt-6-pro-review-prompt.md', 'REVIEW_BRIEF.md', 'IMPLEMENTATION_RESULTS.md']:
    files.add(ROOT / 'review' / name)
files.update(p for p in (EVIDENCE / 'beach-review').rglob('*') if p.is_file())
files.update(EVIDENCE / name for name in FINAL_RESULTS)
files.update(EVIDENCE / name for name in ['desktop-playback.json', 'narrow-playback.json', 'updated-reference-view.png', 'updated-orbit-view.png', 'narrow-layout.png'])
manifest = {
    'createdAtUTC': datetime.now(timezone.utc).isoformat(),
    'scope': 'Corrected WebGL heightfield baseline; volumetric nearshore solver is not implemented',
    'files': [{'path': str(p.relative_to(ROOT)), 'bytes': p.stat().st_size, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(files)],
}
manifest_path = ROOT / 'review/UPDATED_MANIFEST.json'
manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
files.add(manifest_path)
archive = ROOT / 'review/sea-reviewed-update.zip'
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(files):
        z.write(p, Path('sea') / p.relative_to(ROOT))
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert 'sea/swe.js' in z.namelist() and 'sea/vendor/three/LICENSE' in z.namelist()
print(f'{archive}: {len(files)} files, {archive.stat().st_size:,} bytes, CRC verified')
