# Bellagio · Notturno

![Bellagio at night with illuminated fountains and the pump room below the lake](gallery/01-Bellagio.png)

A floating, interactive model of the Bellagio at night. The 80-second fountain show follows an original score in D minor. All geometry, materials, screen graphics and sound are generated locally.

## Run

Use Node.js 20 or newer and a browser with WebGL 2 and Web Audio. From this directory, run

```sh
npm start
```

Open the address printed in the terminal, normally [127.0.0.1:4173](http://127.0.0.1:4173/). No install, network connection, API key or build is needed. Press Ctrl+C in the terminal to stop the server. If the default port is busy, the server tries the next available port.

## Watch and explore

**Press P for the fountains or T for a tour of the resort.** Both play the score from its first note. The first play may take a few seconds while the synthesizer prepares the music. The camera loops with the score until you take over. Drag or zoom during either sequence to explore from that exact position.

On a touch screen, hold the speaker and release when it turns into a music note to watch the fountains. Keep holding for two seconds and release on the camera icon to start the tour.

| Control                                       | Action                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| Click the speaker or press M                  | Join or mute the music at the current point                            |
| P / T                                         | Watch the show / take the tour. Press the same key to leave            |
| Drag with one finger or the left mouse button | Orbit horizontally and tilt vertically                                 |
| Scroll or pinch                               | Zoom toward the pointer or gesture centre                              |
| Two-finger drag, right drag or Shift-drag     | Pan                                                                    |
| Double-click or double-tap                    | Explore a room or landmark, then return to the wide view               |
| Space with the scene focused                  | Pause or resume automatic camera motion                                |
| Arrow keys and + / −                          | Orbit and zoom                                                         |
| 0, Home or Escape                             | Return to the opening composition                                      |
| 1 / 2 / 3                                     | Fountains / lobby / casino                                             |
| 4 / 5 / 6                                     | Conservatory / kitchen / suites and lift                               |
| 7                                             | Open the cut through the road and lake. Press again to visit the pumps |
| X                                             | Toggle the cutaway                                                     |
| 8 / 9                                         | Escalators / rear pool terrace                                         |

If left alone for about six seconds, the wide camera begins a slow orbit. Room views gently sway to keep you inside the cutaway. On a phone, landscape orientation shows the most detail.

## How it works

- [Show](src/show.js) computes launch velocities and flow for 386 jets over 32 bars at 96 BPM. The super shooters start early to put their crests on musical cues. Eight pressure histories also drive the pump gauges and fans.
- [Fountains](src/fountains.js) use the velocity at each parcel's release. [Impact rings](src/ripples.js) perturb a live reflection of the building and the water jets. [Rendering](src/render.js) adds ambient occlusion, bloom, tone mapping and close focus.
- [Music](src/music.js) builds the instrumental voices, reverb, percussion and water noise with Web Audio. Reverberation wraps across the loop. Once the score starts, the audio clock drives the scene and [camera path](src/path.js).
- [Guests](src/people.js) move on paths with articulated knees, arms and hands. [Traffic](src/traffic.js) follows timed signals at the pedestrian crossing. The [conservatory](src/botanical.js), [suite paintings](src/paintings.js) and [Sphere](src/landmarks.js) are also generated in code.
- The [tour](src/tour.js) cuts between 15 moving shots on the musical beat. Watch a [hand of blackjack](src/blackjack.js) at 20 seconds, follow two guests into the [lift](src/lift.js) at 30 seconds, and see how water reaches the lake at 55 seconds.

This is an artistic miniature. The Strip is compressed to place the landmarks in one view. Floor plans, machinery, nozzle locations and room interiors are imagined. The guests are stylized at close range.

## Optional verification and capture

`npm test` checks trajectories, cue timing, pump continuity, framing, elevator tracking, crossing clearance and resolution scaling using Node alone.

For browser tests and recording, leave the app running on port 4173. In another terminal, install the development tools once with `npm ci` and `npx playwright install chromium`. Set `CHROME` to an existing Chromium executable if preferred.

| Command              | Result                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run qa:browser` | Desktop and touch emulation, sound, tours, screen rotation, idle motion, camera shortcuts and local requests |
| `npm run qa:webkit`  | WebKit rendering and tap-to-play smoke test. Requires `npx playwright install webkit`                        |
| `npm run qa:live`    | Real-time playback with sound across the loop point. Append `-- --tour` to test the tour                     |
| `npm run qa:seam`    | Frame differences on both sides of the loop point                                                            |
| `npm run qa:bench`   | Frame timing at all four render scales in headless Chromium                                                  |
| `npm run qa:gallery` | Sixteen stills in `gallery/`                                                                                 |
| `npm run qa:film`    | Stereo WAV and a 1920 × 1080, 60 fps fountain film in `out/`                                                 |
| `npm run qa:tour`    | The 80-second guided tour in the same format                                                                 |
| `npm run qa:audit`   | Decode the exported performance, check frame changes and measure the audio. Use `-- --tour` for the tour     |

The film export also needs FFmpeg with H.264 and AAC support. Put it on the path or use the `FFMPEG` environment variable. The recorder renders each frame at an exact timestamp and pairs it with the synthesized audio, independent of real-time frame rate.

The Three.js runtime is bundled in [vendor](vendor/) under its [MIT license](vendor/THREE-LICENSE.txt). The optional captures are outputs only. The interactive scene never loads an image, model, movie, or sound file.
