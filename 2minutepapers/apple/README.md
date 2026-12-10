# Light / Matter

![Split view of the apple optics scene with rendered droplets and animated light paths](reference/preview.png)

A local, interactive reconstruction of the apple-and-water rendering comparison in the supplied Two Minute Papers video. One side looks like a macro photograph; the other shows the same geometry the way modeling software does, with the apple's quad grid and selection outline.

## Run

```sh
npm start
```

Open **http://localhost:5173**. Node.js is the only runtime requirement. No install, API key, CDN or network connection is needed. Three.js 0.187.0 (r187), three-mesh-bvh 0.9.17 and three-gpu-pathtracer 0.0.27 are vendored locally with their MIT licenses. `PORT=8000 npm start` changes the port.

## Controls

The scene preserves the reference's 16:9 composition with letterboxing as needed, without visible text, buttons, labels or panels.

- The thin diagonal divider moves automatically. Drag the line to take manual control.
- Double-click the line or press Enter while it is focused to resume sweeping.
- Arrow keys move the focused divider; Home and End reveal either full view.
- Space pauses/resumes motion. R resets the initial reference composition.
- Reduced-motion preferences start the scene paused with automatic sweeping disabled.
- The camera stays locked to the reference framing. Bright pulses of light travel the technical side, leaving fading trails. They run independently of the divider; dragging it does not pause them.

## Source and scope

Reference video: [Two Minute Papers, OpenAI Claims It Just Did The Impossible](https://www.youtube.com/watch?v=CWdTBLsbaQs&t=20s), opening water/fruit example around 00:20. The supplied still credits **Zsolnai and Szirmay 2013**. Original screenshot: `reference/source.png`. Exact user request: `prompt.md`.

This is newly authored geometry and code based on the visible example, not recovered source code or geometry extracted from the video. Droplet shapes and positions are hand placed from the reference, not a fluid simulation.

## Photographic side

The photo is one frozen instant, path traced in Three.js by three-gpu-pathtracer (`realistic.js`, the `BAKE` branch of `app.js`):

- **Geometry:** every droplet is a real mesh of water (index 1.333). The water is a closed block with rippled geometry, so light enters, bends, reflects and leaves it. The apple and stem use Blender's baked skin maps under a clear coat.
- **Light:** real softbox panels the camera can't see, plus a dim ceiling for bounce. Bright rims and crescents come from the light paths themselves.
- **Lens:** a pinhole, so everything is in focus. There is no depth of field or grain. Developing adds only a faint glow around the brightest highlights, a light sharpen and a mild vignette.

The finished 3840×2160 linear HDR result is stored in `assets/photo.bin`, so the page opens instantly and stays smooth. To render it again (about 20 minutes on an M5; the page must stay open):

```sh
BAKE=1 npm start
```

Then open `http://127.0.0.1:5173/?bake=3840&spp=600&save`. Without `&save` it only displays the render as it clears up. The droplets and water don't move, because each new frame would need its own render. The viewport side's rays stay live.

## Light physics

The rays are photons from one small lamp, followed by a path tracer in `optics.js`:

- **Interfaces:** rays hit the visible deformed droplets and the live wave surface. Each hit reflects or transmits with its exact unpolarized Fresnel probability, bends by Snell's law, and reflects totally past the critical angle (water index 1.333).
- **Fruit and stem:** a coat (index 1.5) gives Fresnel gloss; the remaining light scatters over a cosine lobe and is filtered by the material's color, which is why light leaving the apple turns red.
- **Water body:** a block with air/water walls and an absorbing floor. Light travels at c/n, and absorption removes red first. Submerged or merged droplets have no interface because water meets water.
- **Causality:** a path only appears once its pulse has reached it.

Deliberate simplifications:

- Pulses crawl at a viewable speed and absorption is scaled up so it shows at this scene's size.
- Launches favor droplets and the fruit so the optics stay on screen, without weighting brightness to compensate.
- A photon takes one random branch at each surface instead of splitting.
- One refractive index is used for all colors, so there's no dispersion.
- Rays hit splash and apple meshes using flat face normals instead of smoothed ones.
- Displayed brightness uses a gamma curve.

## Blender assets

- `blender/create_scene.py` — generates everything below; run it to rebuild.
- `blender/apple.blend` — the editable fruit, stem and splash shapes.
- `assets/apple.glb` — apple, stem and metaball splash shapes traced from the reference silhouettes.
- `assets/apple_*.png`, `assets/stem_*.png` — color, roughness and normal maps baked in Cycles from procedural materials.
- `assets/apple_wire.bin` — the quad grid drawn on the viewport side.

To rebuild on this Mac:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/create_scene.py
```

The browser adds the water, droplet placement, studio panels and light rays.

## Validation

`npm run check` checks JavaScript syntax. `npm test` traces thousands of photons and verifies Snell's law and mirror reflection at every bounce, known Fresnel values and that sampled reflection rates match them, total internal reflection, hits on the deformed droplets and live waves, c/n travel, absorption order, merged water and matte scattering. Browser verification covers loaded GLB and shaders, animated ray tips and trails with the divider held still, automatic sweep, pointer and keyboard divider control, pause, reset, absence of visible text, and landscape/narrow layouts. Preview: `reference/preview.png`.
