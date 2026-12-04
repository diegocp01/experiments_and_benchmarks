# Independent review packet

## Objective

The user wants a much more faithful, interactive recreation of the sea/beach example after 0:26 in Two Minute Papers, with particular emphasis on believable physics and visual clarity. The user authorized uploading this project to ChatGPT GPT-6 Pro for an independent review. This packet is a source snapshot for review, not a claim that the target has been achieved.

## Source of truth

`project/app.js`, `shore.js`, `water.js`, `index.html`, and `style.css` are copied unchanged from the live project. `SOURCE_BUNDLE.txt` repeats only these files with original line numbers for convenient citation. `MANIFEST.json` lists SHA-256 digests. The vendored Three.js library reports revision 182.

**The project README is stale.** Its old controls and purely procedural wave description do not describe the submitted code. Current controls are drag/orbit, scroll/zoom, Space to pause, and R to reset the camera. The current implementation runs a shallow-water solver, with a default desktop state grid of 512×256, finer foam/flow targets, and a 384×384 GPU particle texture. Mobile uses smaller settings. Verify all details in the source.

## Run

From the extracted packet:

```sh
python3 -m http.server 8012 --bind 127.0.0.1 --directory project
```

Then open http://127.0.0.1:8012/ in a WebGL2-capable browser. No install/build step and no runtime network dependency. Initial loading prewarms the simulation to 7.5 seconds. A still image cannot establish correct timing or fluid dynamics. If the review environment cannot execute a graphical browser, provide static-analysis conclusions with that limitation.

## Evidence

- `evidence/reference-comparison.png`: existing comparison, top = original research video, bottom = an earlier reconstruction render. The reference player reads 2:45 / 3:08 and labels the scene Beach Scene. These are not synchronized frames.
- `evidence/stored-preview.png`: a previously saved project render; supplementary only.
- `evidence/current-frame-a.png` and `current-frame-b.png`: new browser captures of the submitted live scene, at different wall-clock times and with its default camera. They do not have recorded solver timestamps.
- `evidence/browser-check.json`: current scene URL and captured warning/error log. An empty log does not validate the simulation or rendering quality.

## References

- User's target: https://www.youtube.com/watch?v=CWdTBLsbaQs&t=29s
- Research project: https://www.animation.rwth-aachen.de/publication/0579/
- Research video: https://www.youtube.com/watch?v=3MYgOasyhnk (Beach Scene around 2:45)
- Paper: https://animation.rwth-aachen.de/media/papers/79/2022-SA-NeighborhoodSearch.pdf (Figure 6)

No original beach meshes, simulation cache, or renderer materials are included. Camera-fit accuracy and physical correctness claimed in code comments have not been independently validated for this review; assess them rather than repeating them as facts.

## Review scope

Prioritize root causes in the water equations/time stepping, geometry/obstacle representation, surface normals, shading/color management, foam/spray, and performance. Assess the limits of a depth-averaged heightfield for the original SPH result. Request actionable file-and-line findings, a recommended architecture, concrete highest-impact patches, and a validation plan. The full user-approved review request is in `REVIEW_PROMPT.md`.

Only scene files, vendored dependencies/licenses, reference/current scene images, and review metadata are included. Historical alternate implementations and unrelated workspace files are excluded.
