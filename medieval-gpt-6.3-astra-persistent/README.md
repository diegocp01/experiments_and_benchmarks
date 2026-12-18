# Vesper Keep · Nightfall

![Vesper Keep under siege with fire along the bridge and lightning over the mountains](readme-preview.jpg)

An 80-second medieval siege seen through 40 selectable cameras. The film, the interactive castle and the photographs use the same 3D scene.

## Open

This checkout contains the source code and asset manifests. To run the scene or the full test suite, copy the original Nightfall `assets/` and `audio/` directories into this folder alongside `server.mjs`. The textures, camera thumbnails, binary scene data, recordings and standalone HTML are excluded from Git.

With those files in place, run `npm start` using Node.js 20 or later. Open the printed address, usually [127.0.0.1:4174](http://127.0.0.1:4174/), in a WebGL 2 browser with hardware acceleration. To build the offline page, run `npm ci` and `npm run standalone`, then open `Vesper-Keep-Nightfall.html`.

There are lightning flashes, loud impacts and a ringing bell. Audio starts muted. Use the speaker button or **M** to hear “The Last Watch”, the voices in the hall and the changing acoustics through the keep.

## Choose a view

Click **Views** or press **O**. The thumbnails are photographs of the actual scene. Filter by **Castle**, **Battlefield** or **Overviews**. Use **[** and **]** to move one camera at a time. The camera travels from your current position while the siege continues. Pick another view to redirect it, or drag to take over. The action button beside Views, or **P**, plays a highlight when available. If you press it during a move, the highlight waits until arrival.

Try **The valley → The king → War table → Great hall**. A temporary cutaway opens in the upper south wall, revealing the king beyond the table. From there the camera passes through the arch to the banquet. Direct links open at their destination and the cinematic tour keeps its edited cuts. If your device has Reduce Motion enabled, use `?present&travel` on the server or `#present&travel` on the standalone file to opt into camera moves for a recording.

| Start with | Watch for |
| --- | --- |
| Gate knight, Tower guard, The toast | Look into the helmet, watch the alarm reach the guard or catch a quiet moment in the hall. |
| War table, The map, The king | See the same move across the room and under the king's hand. |
| Mortars, On the wall, In flight | Follow the same shot from the carriage, from the defenders' side and beside the projectile. |
| Castle lane, Spiral stairs, Chapel aisle, Chant book | Pass torchlit masonry, climb with a runner and see the candlelit manuscript under the rose window. |
| Mounted knights, On horseback | Follow the cavalry column or travel next to the lead horse. |
| Catapult, Battlements, The moat | See a release, a wall impact and the water collapsing into a splash. |
| Above the keep, Moonlit keep, Western approach | Compare the whole siege with the highest flags and the far side of the valley. |

The address tracks camera choices. On the server try [the war table](http://127.0.0.1:4174/?view=table&action=1), [the gate knight](http://127.0.0.1:4174/?view=knight), [the chapel](http://127.0.0.1:4174/?view=nave), [the mortars](http://127.0.0.1:4174/?view=mortars&action=1) or [the film tour](http://127.0.0.1:4174/?tour). Use the port printed at startup. For the standalone file the suffix goes after a hash, for example `#view=flight&action=1`.

## Record a mouse walkthrough

Press **U** once to enable presentation mode. Move the pointer to bring the controls back, click **Views** and choose a thumbnail. The picker stays visible while you browse. When you pause on a shot for 1.75 seconds the controls and cursor disappear. Press **U** again to leave the controls visible. Use **M** for sound. The player does not start a recording.

For a direct link, append `?present` to the server address or `#present` to the standalone file address. This also works with a selected camera, such as `?present&view=knight`.

## Make a photograph

Use the camera button or **I**. The scene and sound pause while the lens exposes a full-size still of the current frame. **Save photo** downloads a PNG without the interface. **Resume**, **I** or **Esc** takes you back to the same moment. Resume also cancels a photo in progress.

A 16:9 desktop window gives 3840 × 2160. Other shapes keep their framing within the same pixel count. Touch devices use up to 1920 × 1080 pixels in landscape or the equivalent in portrait. A smaller GPU limit can reduce these sizes.

## Explore

| Control | Action |
| --- | --- |
| **C** or the play button | Start or stop the 30-shot camera tour. Use **P** during the tour to restart it. |
| Drag or swipe | Orbit and tilt. Arrow keys also turn. |
| Wheel, pinch or + / − | Zoom toward the pointer. |
| Right-drag, Shift-drag or two fingers | Pan and release a tracked subject. |
| Double-click or double-tap | Approach a place or follow a person or horse. Aim at empty sky to return. |
| **L** | Ride beside the cavalry. Repeat to change horses. |
| **G** | Enter at the foot of the bridge or leave walking mode. |
| **W A S D** | Walk. Hold Shift to run. Drag to look around and use the wheel to adjust the lens. |
| **Space** | Toggle automatic orbit. In free exploration it can start after nine seconds of inactivity. Reduced motion starts with it disabled. |
| **Esc** | Dismiss the photo or view picker. From the scene, reset the camera. |
| **0** or **Home** | Return to the opening angle. |
| **1** through **6** | War council, banquet, workshop, cells, escape passage and chapel. |
| **7**, **8**, **9**, **Y** | Drawbridge, inner ward, cooking fire and burning camp. |
| **J**, **K**, **F**, **H**, **R**, **V**, **T**, **B** | Spiral stair, kitchen, forge, stables, sleeping quarters, storage, tunnel and bell. |

Walking covers the causeway, courtyard, fields and nearby villages. Use Views to enter the furnished rooms behind shut doors. People can pass through the walking camera. A bookmarked view restores the chosen lens. Free camera adjustments do not replace the camera marks in the source.

## Working with the scene

For an overview of the lighting, motion, rendering, limitations and test results, see [the review](review/REPORT.md). Artwork, sound and software sources are listed in [the credits](CREDITS.md).

Development tools use `npm ci` and Chrome or Playwright Chromium. You can set `BROWSER_PATH`. For browser scripts, leave the local server running and set `VESPER_URL` to its printed URL including the trailing slash if the port differs from 4174.

| Command | What it does |
| --- | --- |
| `npm test` | Tests the world, timing, control marks, rigging, contacts, routes and camera clearances. |
| `npm run verify` | Runs desktop, touch emulation, shader, networking and audio checks. |
| `node tools/present.mjs` | Checks mouse selection, idle controls, dragging and the presentation shortcut in the hosted and offline players. |
| `node tools/travel.mjs` | Samples every ordered pair of distinct views, checking continuity, wall crossings and arrival at the live camera. |
| `node tools/selector.mjs` | Exercises the cameras, highlights, filters, shortcuts and links. |
| `node tools/layout.mjs` | Checks the on-screen controls and camera picker at 30 window sizes without drawing the scene. |
| `node tools/diffusion.mjs` | Checks the skin shader against a controlled transition from light to shadow, with and without occlusion. |
| `node tools/shutter.mjs` | Downloads and checks live desktop and touch photographs and tests resuming and cancelling. |
| `node tools/ride.mjs` | Exercises walking, following, picking and close zoom. |
| `node tools/opening.mjs` | Checks loading, reduced motion and recovery from graphics context loss. |
| `RATE=9 node tools/occlusion.mjs` | Compares the rendered pixels with and without room culling in all 30 takes and the bookmarked cameras. |
| `node tools/lighting.mjs --check` | Compares the current triangle and lamp data with the lighting cache. |
| `ARGS=tour W=1920 H=1080 DPR=1 DURATION=82 node tools/bench.mjs` | Times an entire tour with sound. |
| `node tools/proof.mjs knight:19.69:knight vigil:42.9:nave` | Renders specific poses to `review/work`. |
| `SAMPLES=33 node tools/views.mjs` | Regenerates the selector thumbnails and both opening photographs. |
| `npm run standalone` then `npm run offline` | Builds the direct-open HTML and exercises it with the browser network disabled. |
| `npm run gallery` | Exports a 4K JPEG from each view, a JSON index and a filterable contact sheet under `review/nightfall`. Open `review/nightfall/index.html` to choose a photograph. Keep the folder together when copying it. |
| `npm run record` | Renders the 80-second 3840 × 2160 movie with a stereo mix. |
| `python3 tools/review.py` | Decodes the film and checks the presentation times, chapters, keyframes, colour, image sequence and audio against the master. |
| `python3 tools/fidelity.py` | Checks the size and SHA-256 hash of every original PNG, then compares the middle frame of every take with its decoded movie frame. Run before removing the plates. |
| `python3 tools/package.py` | Verifies and packages the editable source and offline assets. |

Recording uses FFmpeg on the shell path or `FFMPEG_BIN`. The default 24 fps export integrates 121 samples of the lens, shutter and pixel area per frame in scene-linear light before bloom and colour response. A timed export uses a variable sample count. Both modes render at native 3840 × 2160. Players that support native MP4 chapters can jump to each of the 30 takes. The chapters and video keyframes share the same cut list. Keep at least 35 GiB free for lossless plates. Frames are cached under `review/work/plates` by scene digest, render settings and frame number. Rerun the same command to resume. To check selected frames first use `FRAMES=0,474,1390-1392 npm run record`. The same command without `FRAMES` completes the sequence and encodes the film. The gallery, master film and standalone HTML are separate from the source archive.

The recording process uses the GPU's floating-point blending and linear filtering extensions for a 32-bit-per-channel accumulation buffer when available. Use `REQUIRE_FP32=1` for a build that must use that path. With `MAC_BATTERY_RESERVE=15` on a Mac, the renderer checkpoints its work and exits if the battery falls to 15 percent while discharging. Run the same command again after charging.

For a timed export, set `PLATES_BY` to an ISO timestamp with a zone and set `SAMPLES=9` as the starting point. The recorder budgets the remaining time for the lossless frames, adjusting sample counts at camera cuts or during a sustained slowdown. Leave time after that for audio, encoding and verification. Each frame records its actual count. Use `PIPELINE=1` to overlap PNG compression with rendering. The recorder checks the first overlapping exposure against a conventional capture and switches back to serial transfer if their hashes differ. On a Mac with VideoToolbox support, `VIDEO_TOOLBOX=1 VIDEO_QUALITY=88` selects hardware H.264. The default encoder uses libx264. Both write BT.709 video and 48 kHz stereo AAC.

### Rebuild generated assets

These steps regenerate scene data and textures. They do not recreate the recorded audio. Use a C++17 compiler and a Python environment with `python3 -m pip install -r tools/requirements.txt`. The scripts write scratch data in `review/work`. Some of the raw scans and motion fields are large.

- `python3 tools/materials.py --fetch`, `python3 tools/skylight.py --fetch`, `python3 tools/highlands.py --fetch`, `python3 tools/wares.py --fetch`, `python3 tools/likeness.py --fetch` and `python3 tools/equine.py --fetch` fetch and pack the respective source assets. They require network access on first use.
- `python3 tools/cloth.py` integrates the standards. `node tools/flow.mjs` and `node tools/flow.mjs --hearth` build the impact and fire volumes. `python3 tools/water.py` builds the liquid surface, spray and foam.
- After changing permanent geometry or lights run `RAYS=4096 node tools/lighting.mjs`, then `EDGE=512 SPEC_RAYS=4096 node tools/reflect.mjs` with the server running. Follow with the thumbnail and standalone commands above.

