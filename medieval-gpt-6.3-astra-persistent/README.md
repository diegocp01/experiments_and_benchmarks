# Vesper Keep · Siege of the Valley

![Vesper Keep above a moonlit valley with fires along the drawbridge](readme-preview.jpg)

An 80-second night siege in a continuous, navigable landscape. Cross the drawbridge on foot, follow a messenger, or ride beside a cavalry column. The keep and all its furnished rooms stay enclosed.

## Run locally

Use Node.js 20+ and a WebGL 2 browser. Run this in the project folder.

```sh
npm start
```

Open [Vesper Keep with procedural sound](http://127.0.0.1:4174/?procedural). If the server prints a different port, append `?procedural` to that address. Three.js and its license are included. Press Control-C in the terminal to stop the server.

The scene includes lightning flashes and sudden impact sounds. Audio starts muted. Press **M** or use the speaker in the lower right. A short prelude plays while the browser prepares the score. Press **C** to hear the mix move through the castle on the camera tour.

## Sound

Web Audio generates the orchestral music, wind, fire, thunder and footsteps. This repository omits the ten ElevenLabs MP3s from the original project. The `?procedural` option skips those requests. The following cues describe the full mix with recordings installed in `audio/`.

- At the gate, voices answer across the valley. Cracks and rubble follow the stone impacts. The moat retains its own splash sounds.
- **2** takes you to the banquet. Listen for the murmur dropping as nearby impacts interrupt the diners.
- **H** takes you to the stalls. **L** follows the cavalry. The mobile horse call follows the lead mount around the field.
- **B** takes you to the bell. Each toll is timed to the animated clapper.

## Explore

| Control | What happens |
| --- | --- |
| Drag or swipe | Orbit 360° and tilt. Arrow keys also turn the camera. |
| Wheel, pinch or + / − | Zoom. Scroll toward a point to bring it closer. |
| Right-drag, Shift-drag, or two fingers | Pan. This releases a tracked subject. |
| Double-click or double-tap | Approach a place or follow a person or horse. Keep dragging to circle them. Aim at empty sky to return. |
| **L** | Travel beside the cavalry. Press again to follow the next horse. |
| **G** | Enter the world at the foot of the bridge or return to the opening shot. |
| **W A S D** | Start walking. Hold Shift to run. Drag to look around and use the wheel to change the lens. |
| **C** | Start or stop the cinematic camera at the current point in the battle. Drag to take over. |
| **Space** | Toggle automatic orbit. It begins after nine seconds of inactivity in exploration and starts disabled with reduced motion. |
| **Esc**, **0** or **Home** | Reset the camera. |

Walking explores the field, causeway, inner ward and nearby villages within 203 metres of the keep. The mountains continue beyond this area. The camera checks against the terrain, moat and static structures. People and horses can pass the viewer. The furnished interiors have their own camera positions. Use the shortcuts to cross closed doors.

| Keys | Destinations in order |
| --- | --- |
| **1**, **2**, **3**, **4**, **5**, **6** | War council, banquet, workshop, cells, outer escape passage, chapel |
| **7**, **8**, **9**, **Y** | Bridge, inner ward, cooking fire, burning camp |
| **J**, **K**, **F**, **H**, **R**, **V**, **T**, **B** | Spiral stair, kitchen, forge, stables, sleeping quarters, storage, tunnel under the moat, bell |

The default address also accepts [the burning camp](http://127.0.0.1:4174/?view=fire), [cinematic playback](http://127.0.0.1:4174/?tour), [an eye-level start](http://127.0.0.1:4174/?view=walk), [the war council](http://127.0.0.1:4174/?view=council) and [the aerial view](http://127.0.0.1:4174/?view=bird).

## How the world works

- The same terrain mesh guides walking heights, foot contacts, wheel tracks and hoof prints. Beyond the moat, successive terrain bands extend through farms and forests into a ring of ridges. The sky and moon are evaluated from the camera direction and rendered into the water reflection.
- Seeded geometry builds the fortress, gates, furnishings, camps, streets, woods, grass, people and horses. The renderer generates surface colour, relief and heraldry in memory. It uses view-dependent detail, parallax on near masonry, shadow maps, volumetric flames, atmospheric scattering, contact shadows and a moving light grid.
- Each person and horse has 16 transform slots. Foot and hoof targets are sampled in world space. Gaze, breathing, hand placement, reactions, carriage, cloth motion and balance are layered over the routes. A click tests the posed skeleton and checks its depth against the set.
- A hearth burns low under its pot. Tents have torn seams, exposed ribs and coals. A broken deck lets the tower fire vent. The flame shader integrates moving layers of hot gas and thin bright edges. A depth mask limits the heat shimmer to the air above visible flames. The glow, sound and nearby sentries follow the same surges.
- Surface contact controls smoke, spray, cooling and fragment shape. Brands can stay briefly on ledges or slide down slate. The moat extinguishes them. Fires and guards follow a repeatable score so jumping through the film reproduces the scene.
- The simulation shares its event clock with the Web Audio composition, spatial ambience, bell, thunder, torchlight and impact cues. The film follows the same cue list and samples each frame at an exact time.
- Live rendering can lower pixel density under sustained overload below 28 fps. A steady 30 Hz display starts at its native setting within the normal pixel budget. The lens, clocks and flame sources are independent of internal resolution.
- The scene is a directed real-time simulation. The figures and motions are procedural and remain recognizably computer-generated at portrait distance. Houses outside the castle primarily provide exteriors. The siege resets on a continuous clock.

## Reproduce the checks

The full test suite and recording checks expect the original MP3s. To run the unit tests without them, use `node --test --test-skip-pattern="the local recording bank" tools/*.test.mjs`.

`npm test` runs the scene, collision, movement, score and timing checks with Node alone. Browser tools use the development dependencies from `npm ci` and an installed Chrome or Playwright Chromium. Set `BROWSER_PATH` if needed. Run the server in a separate terminal and set `VESPER_URL` to its address with a trailing slash when using a different port.

| Command | Output |
| --- | --- |
| `npm run verify` | Desktop input, emulated touch, network, shader and Web Audio checks |
| `node tools/ride.mjs` | Eye-level crossing, sprint-look, picking, mounted tracking and portrait zoom |
| `ARGS=tour DURATION=82 node tools/bench.mjs` | Live timings with sound |
| `node tools/view.mjs home:0 ward:15 council:25` | Reproducible screenshots in `review/work` |
| `node tools/gallery.mjs` | Eleven 3840 × 2160 stills in `review/stills`, including Firelight and Breach |
| `node tools/pixels.mjs --save` | Save 162 frame hashes locally. Rerun without `--save` on the same system to compare after a renderer change. |
| `npm run record` | Full 1080p60 movie sampled at 2880 × 1620 with stereo sound |
| `python3 tools/review.py` | Decoded frame checks, contact sheets and decoded audio comparison to the master |
| `python3 tools/package.py` | Self-contained source archive including the renderer, review notes and test tools |

To reproduce the shorter render time used for the fire review, run `SIZE=1920x1080 FPS=30 CRF=15 node tools/record.mjs review/Vesper-Keep-Fire.mp4`, then `python3 tools/review.py review/Vesper-Keep-Fire.mp4`.

Recording and review require FFmpeg in the shell path or `FFMPEG_BIN`. Review uses NumPy and Pillow. Run review after recording to use the corresponding cue log and mix. See [the review notes](review/REPORT.md) for measured results. The film and stills are separate from the source distribution.
