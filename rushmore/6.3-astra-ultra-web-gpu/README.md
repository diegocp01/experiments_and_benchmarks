# Mount Rushmore

![Mount Rushmore rendered with WebGPU](readme-preview.jpg)

Open **Mount Rushmore.html** in Google Chrome with hardware acceleration enabled. Everything runs locally. The first load generates the mountain, forest, surface detail, sky and shadows.

| Input | Action |
| --- | --- |
| Drag | Orbit and tilt |
| Scroll or pinch | Zoom toward the point under the pointer |
| Shift-drag or right-drag | Reframe a close-up |
| R | Return to the opening view |
| F | Toggle fullscreen |

The camera stays where you release it. At rest the renderer averages nine fixed subpixel samples, then stops drawing. Large displays use a smaller internal shading buffer during movement.

## Editing

The hand-authored portraits and terrain are artistic approximations. All geometry, material fields and foliage are generated from source. Distances use metres with Y up and the front of the carving facing positive Z.

- `sculpt.js` defines transverse head sections, facial features, hair, collars and placement. The four turned reliefs are joined into one cutting field.
- `mountain.js`, `outcrops.js` and `talus.js` build the continuous cliff, spurs and fractured apron.
- `hills.js` shapes the distant terrain and places the forest. `pines.js`, `pine-shapes.js` and `pine-foliage.js` build and shade the trees.
- `granite.wgsl` and `stone.js` generate the materials and mip levels. `common.wgsl` and `scene.wgsl` control lighting, cloud layers, atmosphere and the final image.
- `camera.js` sets the opening angle and input response. `raycast.js` finds the surface beneath the pointer. `main.js` sets up WebGPU and schedules rendering.

After editing, run `node build.mjs` in this folder to regenerate the portable HTML. It needs no npm dependencies. The modular source entry point is `index.html` when served on localhost.
