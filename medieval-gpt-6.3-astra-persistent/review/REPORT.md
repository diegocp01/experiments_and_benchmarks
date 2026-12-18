# Vesper Keep · Nightfall

[Launch and controls](../README.md) · [Sources and credits](../CREDITS.md)

## Camera design

A camera bookmark changes the lens, framing and subject while the world continues to run. There are **22 castle views, 11 battlefield views and 7 overviews**. Twelve of them also offer a replay cue. Press **P** to seek the simulation and sound together.

- **Mortars**, **On the wall** and **In flight** show the same attack from different positions. The flight camera cuts between planned trajectories and follows the fireball along its arc.
- **Gate knight**, **The king** and **Tower guard** use facial landmarks on the posed head to keep the face in focus. **The map** looks past the king's signet to the counter in his hand.
- **Spiral stairs** follows a runner overhead. **Mounted knights** and **On horseback** travel with the riders. The two shots use different positions alongside the column.
- **Chant book** and **The toast** are intimate views of details that only occupy a small part of the chapel and banquet shots. The manuscript uses a drawn pen alphabet and square chant notation over curved parchment leaves.
- **Bell tower** is timed to show the clapper striking and the jackdaws leaving the sill. **Moonlit keep** uses a longer lens to frame the highest banners against the moon.

The 30-shot tour is a separate camera path on the same 80-second clock. Its lens, focus and cut points are in `src/direction.js`. The photograph control stops playback, integrates a short exposure and restores the camera, sound clock and resolution on return.

## Rendering

- The static scene uses scanned material channels, local wear and woven patterns. Both the sky and the lamp field contribute to the indirect light. Offline shadow and irradiance data come from the permanent triangles and the lamp positions. The final bake uses 4,164,672 input triangles and 335 stationary lamps. It samples 4,096 directions at each of 2,616,000 positions, at half-metre intervals inside the keep and one metre outside it. Each sample records the sky, surrounding cover, reflected warmth and exposure to rain.
- Eighteen locations capture the empty set as six 512 × 512 HDR faces per location. The reflection filter samples the hemisphere for five levels of surface roughness. This keeps the red banners in a polished helmet distinct from the softer colour that shows up on worn plate.
- In the close shots, the eyes have separate corneas and lids. Skin, brows, whiskers, hair, teeth and lip motion follow the head rig. A captioned source list is in the credits. Clothing, crowns, mail, helmets, gloves, heraldry, bridles, weapons and siege engines are generated in code.
- In the high-quality desktop path, the face and hand shaders store a skin mask and pigment value with the HDR colour. The shader estimates the spread of each colour of light over neighbouring skin using depth and lens scale. Red has a wider spread than blue. Eyes, metal, cloth and distant surfaces are excluded. Close-up eyebrows bind to the same three vertices as the moving skin at each root.
- The terrain extends past the camps into a fictional mountain valley. A moving cloud field crosses a lunar mosaic. The water reflects the scene through a second camera. During the moat strike a local liquid simulation supplies the surface displacement, cavity, jet and airborne particles.
- Flames and blast waves use time-varying volumes. Projectiles stop at the first resolved surface. The fracture rig throws blocks and chips into gravity-driven trajectories. The event clock also drives scorch marks, the reaction of the guards, sound cues and replay buttons.
- The live renderer budgets pixels and scales selected effects by device. The film renderer samples the lens, shutter and subpixel position before tone mapping. An exposure cannot cross a cut. Faster shots use shorter shutters to preserve the rider, counter, stone and debris.

## Verification

The tests in `tools/` check scene construction, contacts, camera movement, animation timing and audio. The stair cameras also have a visibility test. Above the top landing the camera can still see the hall through the opening in the roof. The light and geometry passes retain that room as the camera crosses the parapet. Browser checks exercise the selector and player with a real WebGL canvas, including an emulated touch viewport. Tests for the saved photograph compare decoded PNG pixels with the on-screen photograph. Performance and video measurements are specific to the device and build under test.

- All 72 automated tests passed. Separate checks reported no intersections across 47,713 route samples, no missed centre rays in 600 camera tests and no discrepancies in the 45 projectile arcs. The two mounted cameras, spiral camera and flight camera passed obstacle checks over 4,800, 2,400 and 4,800 sampled positions respectively.
- The light cache passed a byte comparison against the current geometry, lamps and file manifest. The rebuild used 512-pixel reflection faces and 4,096 samples for reflection filtering.
- The visibility test compared 618 pairs of renders at 768 × 432, including the climb, all 30 takes, all 40 thumbnail positions and the replay cues. The original missing hall on the landing changed 16,845 pixels at 28 seconds. The corrected frame matched the unrestricted reference exactly. On the full run the largest discrepancy above four code values affected three pixels in one frame. The test flags eight or more such pixels.
- In Chrome, the selector passed for all 40 desktop views and 19 views in a touch viewport. The tests included the filters, keyboard, the 12 timed actions and a narrow layout at 320 CSS pixels. The desktop and portrait touch PNGs measured 3840 × 2160 and 960 × 1920. The largest colour difference between each saved photograph and its on-screen pixel buffer across seven full-width rows was zero.

- In presentation mode, the browser selected all 40 views by mouse and six representative shots from the standalone file offline. The tests checked that an open menu stays visible, a stationary pointer disappears, moving the mouse restores the controls and dragging still moves the camera. **U** toggles this mode.
- The layout test passed 30 window sizes and 14 control layouts. After a forced loss of the WebGL context, the player closed its sound context and returned to the bookmarked view on retry.
- The standalone HTML opened with Chrome networking disabled. All 40 thumbnail images and 10 sound effects loaded. The player restored the war table action after a local file reload, entered the tour and restarted at the opening shot.

## Still photographs

The [contact sheet](nightfall/index.html) opens any of the 40 photographs without loading the WebGL player. The gallery is a separate export. If you are starting from the source archive, generate it with `npm run gallery` after starting the server.

Every photograph was rendered at 3840 × 2160 with 121 lens and time samples, using 32-bit floating-point accumulation before grading. Each JPEG was decoded at full resolution and verified against its distinct SHA-256 hash, camera ID and capture time. The local contact sheet passed navigation, filtering and full-size viewing tests at 1440 × 920, 768 × 650, 390 × 844 and 320 × 622.

## Live playback

Chrome 159.0.8154.108 in headless mode used Metal on an Apple M5. The 82-second test started with a 1920 × 1080 viewport at pixel ratio 1 and included sound. All 30 shots ran and the browser recorded no graphics or script errors.

| Measurement | Result |
| --- | --- |
| Delivered frame intervals | 3,112 |
| Mean frame rate | 37.95 fps |
| Median frame interval | 16.7 ms |
| 95th percentile frame interval | 50.0 ms |
| Longest interval | 483.4 ms |
| Final adaptive canvas | 1267 × 713 |
| 95th percentile difference between audio and animation clocks after audio became available | 10.7 ms |

The rate varies with the view. The slowest shot, North wall, averaged 20.45 fps. Loading resources and switching shots can briefly interrupt the live preview. The film renderer steps through every exposure on a fixed clock, independent of live frame delivery.

The isolated diffusion test checks a synthetic light edge at three magnifications, a metal boundary and a depth discontinuity. The screen-space approximation only has access to surfaces visible to the camera. On smaller devices the lighting uses a simpler approximation at each light source.

## Scope and limits

The scene is a directed, repeating siege. Ballistics, damage, contacts, combat reactions and fire are cinematic approximations. Some motion is baked in local coordinates and replayed at the event time. The building, weather and terrain are fictional. Characters remain computer-generated at close range. The free camera can expose simpler geometry or clip through people. Many houses outside the castle are exterior scenery. The film has a higher rendering budget than live playback. Touch emulation cannot establish performance or memory use on a physical phone.

