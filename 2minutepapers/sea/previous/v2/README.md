# Beach scene — interactive reconstruction

![Early interactive beach reconstruction with dark water and a rocky shoreline](preview.png)

Reconstruction of the sea shot at approximately 0:28–0:33 in [Two Minute Papers](https://www.youtube.com/watch?v=CWdTBLsbaQs&t=29s).

The shot is credited to Fernández-Fernández et al. (2022), **Fast Octree Neighborhood Search for SPH Simulations**. The [original paper](https://animation.rwth-aachen.de/media/papers/79/2022-SA-NeighborhoodSearch.pdf), Figure 6, describes a nine-million-particle Beach Scene. [Research project and original video](https://www.animation.rwth-aachen.de/publication/0579/).

## Run

```sh
cd /Users/diego/Downloads/code_projects_m5/2minutepapers/sea
python3 -m http.server 8012 --bind 127.0.0.1
```

Open http://127.0.0.1:8012. All runtime dependencies are vendored; the scene makes no external requests. Use HTTP instead of opening the HTML file directly.

## Scene and controls

- Elongated sloping sand cutaway, individually placed irregular rocks, solid S-shaped stair parapets, and five cylindrical concrete posts.
- Dark water with shared surface/edge displacement, actual coastline environment reflections, fine surface ripples, shoreline/obstacle foam, ballistic droplets, and a soft spray layer.
- Drag to orbit; scroll or pinch to zoom. Change swell and speed; toggle foam/spray and auto orbit. Reference view restores all defaults.
- Reduced-motion preferences start the water paused. Animation time stops while the page is hidden.

## Scope and limitations

This is a visual reconstruction, **not the original scene or solver**. The original beach meshes, material textures, simulation cache, and exact camera were not found in the research page or public SPlisHSPlasH and TreeNSearch repositories inspected. Rocks, terrain, camera, and materials are manually reconstructed from the shot. Water uses a procedural heightfield with approximate obstacle ripples and spray; it cannot reproduce the original SPH fluid's exact breaking crests, splashes, or frame sequence.

`app.js` owns the renderer/camera and controls, `shore.js` owns deterministic geometry/materials, and `water.js` owns wave/foam/spray shaders. The earlier stylized files are retained in `previous/` as source backups (not a standalone runnable copy).

Three.js is included under the MIT license in `vendor/three/LICENSE`.
