# Mount Rushmore

![Mount Rushmore rendered with Swift and Metal](readme-preview.jpg)

Run `./build.sh` on macOS to create the app.

Double-click **Mount Rushmore.app** in Finder. The app generates the scene locally and works offline.

| Control | Action |
| --- | --- |
| Drag | Orbit horizontally and tilt vertically |
| Scroll or pinch | Zoom toward the pointer or pull back over the forest |
| Shift-drag or right-drag | Pan to inspect a feature |
| R | Restore the opening camera and cancel an unfinished zoom |
| F | Toggle fullscreen presentation |
| Escape | Leave fullscreen |
| Q | Quit |

For a close look, put the pointer on a brow or cheek and scroll up. The light is fixed, so the same camera position produces the same shadows. During a low orbit the nearest pines can pass in front of the carvings. Drag downward to raise the camera above them.

## Editing and rebuilding

The Swift files in `Sources/` and the Metal files in `Shaders/` are the editable originals. After editing, run `./build.sh` in this directory with the macOS SDK and Swift compiler installed. The script updates and locally signs the app bundle. The app compiles the Metal source on startup.

- `Sculpture.swift` defines the four portraits, including the swept hair, hollow pupils, glasses, beard, collar and unfinished stone below the jaws.
- `Mountain.swift` shapes both sides of the central rock, blends the relief into its surface, closes the rim and redistributes samples over the crown.
- `Scree.swift` and `Forest.swift` place angular fragments, outcrops and pines. The forest terrain uses the same triangles for rendering and camera height checks.
- `Camera.swift` holds the starting pose and controls. `Intersection.swift` indexes the rock triangles for picking and lens clearance.
- `Renderer.swift` and the Metal shaders handle horizon occlusion, shadows, granite, needles, atmospheric scattering and the final color response. Dragging uses a lower resolution. After the camera settles the view renders a detailed frame and pauses.

This is a procedural interpretation with hand-shaped likenesses and invented surrounding topography. No loaded models, photographs, texture files, or network services are involved.

## Verification

Tested on a 16 GB Apple M5 MacBook Air running macOS 27.3. The live checks included two full drag orbits, overhead and rear views, close facial details, wide pulls over the trees, an extreme downward drag, reset and fullscreen. Run `Tests/check.sh` to check 82,440 camera positions against the generated rock and terrain and compare the reset matrix exactly.
