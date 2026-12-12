# Mount Rushmore · Black Hills

![Mount Rushmore rendered with Blender](readme-preview.jpg)

Run `Rebuild.command` first to generate `Rushmore.blend`.

**Double-click `Explore.command`** in Finder. Keep the files together. Blender opens a borderless presentation and prepares the geometry for a few seconds. The launch script uses Blender 5.2.1 at its standard macOS location. No downloads, add-ons, or network connection are needed.

| Input | Action |
| --- | --- |
| Drag | Orbit horizontally, tilt vertically. Release to hold the view. |
| Scroll or pinch | Move in or out. Start over a face to center the approach there. |
| Shift-drag | Move the point of interest. |
| R or Home | Return to the exact opening composition. |
| Esc | Return to the Blender editor. |

## What is in the scene

This is an artistic reconstruction built from equations, with one Blender unit per meter. The portrait proportions and surrounding hills are approximations. All four portraits and the supporting ledge were joined to the same cliff with solid boolean unions. The terrain, outcrops, talus, vegetation, and sky were also generated locally.

Cycles baked the direct and indirect diffuse lighting onto the mountain. Blender's Python GPU module draws that geometry at every new camera position. A procedural shader adds weathering, fractures, tool marks, and atmospheric perspective. Tree detail changes with apparent size. Near the surface, the camera maintains clearance and narrows the field of view to let you inspect finer detail.

## Editing

Open `Rushmore.blend` to edit the generated geometry, materials, and Geometry Nodes stands. A native Cycles render uses its own procedural materials and sky, so it will look different from the live viewport. The presentation reads the saved mesh and its Radiance vertex colors on startup.

- `sculpt.py` defines the four profiles, carving details, and orientation.
- `geology.py` defines the mountain, jointing, rubble, and surrounding topography.
- `pines.py` creates branches, needle sprays, and forest placement.
- `common.py`, `fusion.py`, `bake.py`, and `build.py` construct the geometry and calculate illumination.
- `surface.py` and `finish.py` build the Cycles materials and assemble the editable scene.
- `viewer.py` and `shading.glsl` implement the controls, collision checks, and live rendering. Changes here take effect on relaunch.

After changing the generators, `Rebuild.command` regenerates the intermediate mesh and **replaces Rushmore.blend**. Save hand edits under a different name first. The full lighting bake takes several minutes and uses Blender's bundled Python and NumPy.
