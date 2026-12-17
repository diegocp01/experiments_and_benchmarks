# Vesper Keep · Valley edition

## Scale and movement

The bridge is the clearest way to judge scale. Press **G** and walk up the planks. The gate fills the view, the first arch hides the sky, and the inner ward comes into sight beyond the guards. **L** follows a mounted rider. Double-click a figure to stay with them as they move.

The walkable area extends 203 m from the centre of the keep. The surrounding slopes carry 168 village plots and 10,250 trees. Terrain extends to about 1.56 km. The cast has 411 people, 23 horses and a separate flock of seven jackdaws.

I checked the opening, reverse angle, aerial view, road, gate crossing, rooms and mounted tracking at several distances. In early views, trees hid the approach and distant branches glowed through the haze. I cleared the approach, revised the tree shading and gave the ridges a finer silhouette. A projecting rock obstructed a marching lane. I moved it, then repeated the route checks. I also reframed the stair and cell shots to clear a rail and a pillar.

## Interaction checks

I ran the desktop checks in headless Chrome and Playwright WebKit. They covered 414 degrees of drag, wheel zoom, pan, focus, gate crossing, lens adjustment, manual takeover, idle resumption, resize and interrupting the sound during synthesis. Neither run reported a network, shader or console error.

Chrome also passed one-finger orbit, pinch zoom, two-finger pan, double-tap and sound in phone emulation. Reduced motion disabled the initial automatic orbit. The cavalry framing check sampled 2,700 combinations of shot time and aspect ratio. A separate browser run tested mouse-look with Shift held, following two different horses, selecting the king, zooming, circling him and releasing with Escape. No physical phone was tested.

## Motion and contact

All 26 Node tests passed. The additional checks use sampled positions, contact points and ray casts. They cannot rule out all intersections between rendered surfaces.

| Check | Result |
| --- | --- |
| Actor and set clearance | 47,713 route samples with no detected set intersections |
| Bird clearance | 33,600 samples with no detected overlap |
| Vertical error during foot or hoof contact, 99th percentile | 7.3 mm marching, 6 mm galloping and in the stable, below reporting precision on stairs and indoor routes |
| King's finger on the map piece | Maximum gap 0.23 mm across 197 samples |
| Falling masonry | 1,210 debris paths, 62 dislodged stones, 270 water entries across nine fracture cues |
| Camera and aerial paths | 520 centre rays and 45 arcs checked |

## Fire and contact review

The first close views showed a hard horizontal edge across burning canvas, cooking flames above the pots and a clean banner on a burning tower. I moved each source to its fuel, tore open the tent panels and upper deck and added carbon crust, glowing seams, split ends and coals. The next pass made the hottest regions uniformly yellow. I reduced the density, varied the temperature across the flame front and filtered the grid visible in backlit smoke. I checked the resulting fire from both sides, on the ridge, through the gate approach, by the kitchens and against the wider valley.

The same fire surge drives nearby illumination, a spatial layer of rushing air and snaps, and a delayed recoil from the closest sentries. The timing wraps over the loop. Troops react less strongly to spray than a direct wall impact. The 45 contacts comprise 41 dry surfaces and four water entries. Debris follows the exposed side of the contact. Wet arrivals lose their luminous trail quickly. Stone, paving, slate and iron retain different amounts of burning material.

A new tracking shot passes the camp between 5 and 7.5 seconds. An early version crossed the hillside despite a clear central sight line. I raised the path and added a check at 60 samples per second against the rendered terrain. The closest of 2,775 exterior poses was 0.997 m above the surface. The final camp view is also available with **Y**.

## Fire edition film and sound

The new 26-shot film is `review/Vesper-Keep-Fire.mp4`. I rendered the full 80 seconds in Chrome at native 1920 × 1080, sampled at 30 fps, with 48 kHz stereo sound. I kept the earlier 60 fps film separately. The capture log checks all 2,400 camera poses and lightning values against their exact timestamps. Both maximum differences were below 0.000001. The export uses more flame samples per ray than the interactive renderer.

I checked exposure and change across every decoded frame and inspected 160 regular samples, 20 outliers and a denser strip of the fire shot. The tower is visible through the changing flame tips. The ridge stays below the camera. The strongest changes outside cuts occur during lightning at 65.6 and 69.07 seconds. At the loop boundary the mean channel change was 1.53 on a scale of 0 to 255, compared with 5.37 for the median frame transition. The pier in the dungeon briefly occupies the centre at 38.37 seconds and passing torches obscure parts of the cavalry near 56 seconds.

I listened through the new master in ten-second sections and reviewed the encoded camp, collapse and moat passages. The rushing and snapping layer swells at the ridge and recedes on the causeway. All ten local ElevenLabs clips decoded. The encoded audio peaked at −0.81 dBFS and had zero measured offset against the Web Audio master across all 40 two-second windows per channel, with minimum correlation 0.9991. High-frequency energy increased at 40 of 41 dry contacts and all four water contacts. Low-frequency energy increased after all four thunder delays.

Chrome and WebKit passed the desktop interaction suite including **Y**, manual takeover, walking, mute and resume. Phone emulation in Chrome passed pinch, swipe, double-tap, pan and sound checks. There were no reported network, console or shader errors. I launched an extracted build without node_modules, blocked external requests and verified the soundbank, procedural fallback and uninstrumented home page.

## Fire edition performance

With sound on, the 82-second tour in headless Chrome on the Apple M5 averaged **31.06 fps** across 2,547 live intervals at 2263 × 1414. The median interval was 33.3 ms, the 95th percentile 33.4 ms and the maximum 50.1 ms. Seven intervals exceeded 34 ms. Once the full mix was ready, the 95th percentile difference between the animation and audio clocks was 5.33 ms. The maximum was 16 ms. The test excludes speaker latency.

The camp view took about 20–22 ms per draw in separate batches with a GPU readback fence. Removing the volumes lowered one sample to 19.14 ms. I tried reducing internal resolution when a fast display dropped to 30 Hz. The repeat tour averaged 29.57 fps, ending at 1855 × 1160. The system was under load and those runs cannot isolate its effect. There was no measured benefit to the extra reduction. I removed it, verified that the runtime matched the offline test copy and retained the original response to sustained overload below 28 fps. A regression test covers the switch from 60 Hz to stable 30 Hz.

## Earlier valley film and sound

I recorded the 25-shot tour in Chrome at exact simulation times. FFmpeg scaled the 2880 × 1620 renders to 1920 × 1080 and encoded 60 frames per second with a 48 kHz stereo Web Audio mix. This is an offline capture, so its frame rate is independent of live performance.

I checked all 4,800 decoded frames for changes and exposure, inspected 160 evenly spaced frames and examined 20 selected for abrupt changes or low detail. The lowest contrast is between the cells, where the stone pier crosses the frame. The torches of the marching column briefly pass in front of the riders around 56 seconds. The biggest flashes outside camera cuts align with the storms at 65.6 and 69.1 seconds. The final shot returns to the opening view. On a scale of 0–255, the average absolute channel change across that join measured 1.26, below the median of 3.21 within the film.

I listened to 14 original ElevenLabs takes and chose ten. Two layers of distant calls answer each other, three varieties of breaking stone play at the contact points, two horses call from the stable and cavalry route, two dining-room recordings alternate and a bronze bell sounds at the 18 clapper strikes. All ten files decoded in Chrome, emulated mobile Chrome and WebKit. The orchestral score and close procedural effects still run locally.

I listened through the full new master, rebalanced a loud cup clink against the conversation and softened the stone crashes around the bell. The stable call at 35.3 seconds and the moving call at 53.28 seconds can be heard from different positions. The crowd recedes as the tour enters the keep. The exported film retains the original video stream. Its new mix uses 96 ms of continuous filter output across the loop point. I listened to the encoded join, banquet and climax.

The revised file decodes to 80 seconds of stereo audio and peaks at −0.74 dBFS. Both channels have zero measured sample offset from the Web Audio master in every two-second window. Correlation stayed above 0.999. The energy in the high frequencies rose at 40 of the 41 stone contacts and all four moat splashes. The exception was the interior hit at 36.34 seconds during the whinny. The scheduling test matched all 41 dry contacts. Low-frequency energy rose at all four delayed thunder cues.

## Earlier live rendering

The initial live run averaged 48.71 fps. The renderer was drawing the valley, the marching formations and the moat reflection while looking at the inside of a closed room. I skipped these passes there, keeping the shadows. Four views in the initial comparison exposed a difference near the tunnel exit. I restored the exterior for the underground route. Across 153 fixed views at 640 × 400, including every tour shot and eight directions at each of 16 landmarks, the final renderer produced identical PNG hashes while submitting 31% fewer triangles in total. These samples favour interiors and include shadow passes.

I ran the tour with all ten recordings for 84 seconds in headless Chrome 158 on an Apple M5 using Metal. A 1440 × 900 viewport at device scale 2 produced a 2263 × 1414 canvas. The 4,690 animation intervals averaged **55.82 fps**. The median interval was 16.7 ms, the 95th percentile was 33.3 ms and the longest was 83.3 ms. Seven intervals exceeded 34 ms. After synthesis, the 95th percentile difference between the animation and Web Audio clocks was 5.33 ms, with a maximum of 69.33 ms. This measures clock readings in the browser and excludes speaker latency. Device load can vary between runs.

## Limits

The strongest illusion of scale is outdoors. At portrait distance, hair clumps, facial expressions and finger shapes still reveal the procedural models. You can spot repeated gestures in the ranks and occasional intersections between garments and limbs. Fire is a procedural volume with moving noise fields and scripted sources. Canvas and wood show existing damage. They do not progressively burn away. The siege is choreographed on an 80-second cycle. Walking checks static obstacles, while moving people and horses can cross the viewpoint. Use the room shortcuts to pass closed doors. Most outlying village buildings have exteriors only.
