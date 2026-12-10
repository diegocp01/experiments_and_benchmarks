# Beach Scene — real-time reconstruction

![The beach reconstruction before the first review, with a wave approaching the rocky shore](preview.png)

Real-time reconstruction of the sea shot that follows the apple example at about 0:26 in [Two Minute Papers](https://www.youtube.com/watch?v=CWdTBLsbaQs&t=26s). The shot comes from Fernández-Fernández et al. (2022), **Fast Octree Neighborhood Search for SPH Simulations**. This version was matched to the Beach Scene chapter (2:38–3:03) of the [authors' own video](https://www.animation.rwth-aachen.de/publication/0579/).

## Run

```sh
cd /Users/diego/Downloads/code_projects_m5/2minutepapers/sea
python3 -m http.server 8012 --bind 127.0.0.1
```

Open http://127.0.0.1:8012. All dependencies are vendored; the scene makes no external requests. Use HTTP, not the HTML file directly.

Drag to orbit and scroll to zoom. **Space** pauses and **R** returns to the reference camera. There is no on-screen text, matching the shot.

## What was matched to the footage

- **Camera and block:** solved from the block's corners in a reference frame (2.3 px RMS): 24 × 12.13 × 6.54 units, 23.5° vertical field of view. The framing stays intact at any window shape.
- **Layout:** seabed profile, boulders, five posts and staircase are positioned by projecting their reference-frame pixels through that camera.
- **Light:** low sun from behind the block, derived from the post shadows on the floor; backdrop and shadow colors sampled from the frame.
- **Motion:** a GPU shallow-water solver (HLL fluxes, hydrostatic reconstruction, wetting and drying) drives everything. Swells steepen over the ramp into breaking bores, wrap around rocks and posts, run up the beach and draw back. Foam is carried by the flow, sand and rock stay wet after the water recedes, spray is ballistic, and light through the water's cut face moves the pale patch on the floor.

## Limitations

This is a reconstruction, **not the original scene or solver**. The source uses about nine million SPH particles and its meshes and simulation cache aren't public, so:

- Waves follow the same behavior and timing range but are not frame-identical to the source.
- A height field cannot overturn, so curling lips are approximated with foam and spray.
- Rock shapes and sand texture are procedural approximations of the originals.
- Steep water against rocks can show small sheet-like artifacts.

`reference/compare.png` shows a source frame above a render. `shore.js` owns calibration, geometry and materials; `water.js` owns the solver, foam, spray and water shading; `app.js` owns the renderer, camera and floor. Earlier versions are kept as source backups in `previous/`.

Three.js is included under the MIT license in `vendor/three/LICENSE`.
