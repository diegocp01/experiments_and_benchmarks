# Mount Rushmore

![Mount Rushmore rendered with Three.js](readme-preview.jpg)

**Open `index.html` in Chrome with WebGL 2 enabled.** Everything needed for viewing is inside that file. It works offline. Allow a moment for the mountain, trees, light maps and sky to be generated.

| Input | Action |
| --- | --- |
| Drag | Orbit and tilt, with no momentum on release |
| Scroll or pinch | Zoom toward the stone under the pointer |
| Shift-drag or right-drag | Reframe a detail |
| R | Restore the exact opening camera |
| F | Toggle fullscreen with the pointer hidden |

## Editing

The scene uses metres, with Y up. The reliefs, surrounding topography and vegetation are artistic approximations. No survey, image, mesh or texture assets are loaded.

- `src/sculpt.js` defines each portrait in local coordinates. Its edges, crown and lower cuts extend into the granite core.
- `src/geology.js` generates the ridge, jointed blocks and scree. `src/granite.js` shades the stone with world-space mineral noise, fractures, weathering and tool marks.
- `src/light.js`, `src/occlusion.js`, `src/sky.js` and `src/film.js` handle sun shadows, diffuse occlusion, atmospheric scattering and color.
- `src/highlands.js` and `src/forest.js` build the surrounding landscape. Far trees use projections made at startup from the generated trees.
- `src/navigation.js` and `src/envelope.js` control the lens, picking and clearance. `src/main.js` assembles the scene.

With Node.js and the locked dependencies installed, `npm run build` regenerates the standalone file. A fresh checkout can install the build tools with `npm ci`. Three.js is bundled under its [MIT license](THREE-LICENSE.txt).

## Verification

`npm test` rebuilds and drives the file in locally installed Chrome via Playwright. It checks a full mouse orbit, tilt, close zoom, pan, pullback, camera clearance, fullscreen, resizing, idle stability, pixel-identical reset and lack of network requests. Review stills go to a temporary directory. `node tests/check.js 2` repeats the interactions at device scale factor 2.
