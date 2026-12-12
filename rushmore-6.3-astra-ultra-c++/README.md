# Mount Rushmore

![Mount Rushmore rendered with C++](Opening.png)

Run `make` on Apple silicon to build the app.

**Double-click Rushmore.app** on this Mac.

| Action | Input |
| --- | --- |
| Orbit a full turn or tilt vertically | Click and drag |
| Move closer to a carving | Point at the stone and scroll up |
| Pull back above the forest | Scroll down |
| Return to the exact opening view | R |
| Enter or leave fullscreen | F |
| Leave fullscreen or close the window | Esc |
| Quit | ⌘Q |

The camera stops with the drag. Scrolling eases to the requested distance and ignores trackpad momentum. At rest the image sharpens as the renderer samples sunlight, reflected light and the lens. The viewpoint stays fixed. A new gesture interrupts refinement.

## Inside the scene

This is a procedural interpretation built in meters. The likenesses and terrain were shaped by hand in code. Their proportions are approximate. No photographs, imported models or external textures are used. The preview and app icon come from the same tracer and are never sampled by the scene.

- [Portraits](src/portraits.h) and [fine sculpture](src/sculpt.inl) define the individual faces, hair, beard, eyes, pince-nez, coat and collars. The facial reliefs wrap around stone volumes that intersect a [continuous shelf](src/pediment.h).
- [Terrain](src/land.h), [fractured outcrops](src/crags.h), [pine geometry](src/pines.h) and [forest placement](src/forest.h) build the foreground, entire mountain and surrounding woods. The distant [sky and hills](src/air.h) use a generated sky dome and five separate projected ridge layers with approximate parallax.
- [Granite](src/granite.h) generates mineral color, branching fractures, streaks and tool marks. Fine surface detail changes the shading normal. Large fractures are geometric.
- [Ray traversal](src/bvh.h) tests up to four triangle or box intersections at a time with ARM NEON. [Rendering](src/render.h) runs on the CPU. [AppKit](src/main.mm) handles the window, events and displaying completed frames.
- [Camera](src/controls.h) sets the opening position, zoom and orbit. The camera checks the actual rock triangles and a [canopy height field](src/canopy.h).

## Development

Use Apple silicon, macOS and Apple's command line developer tools. The included local build targets the M5 and is signed ad hoc. Rebuild with `make` after changing the source. No package installation or network connection is needed.

- `make check` verifies zoom targets, full rotations, reset, motion timing and a short clearance sweep.
- `make full-check` extends the sweep to 291,600 positions. Each position checks the terrain height, the outward ray for rock intersections and five short proximity rays.
- `make inspect` builds an optional single-still utility. It accepts a PPM destination and defaults to the opening view. Run it without arguments to see the camera parameters.
