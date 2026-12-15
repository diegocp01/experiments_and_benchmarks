# Hollywood · Last Light

![The Hollywood sign above Los Angeles in the evening light](readme-preview.jpg)

A one-minute, seven-shot flight from Mount Lee to the Los Angeles basin. The picture, motion, field sounds and music are generated locally. The scene uses handcrafted procedural geography. Heights, roads, buildings and sightlines are artistic reconstructions, with dimensions in metres. There are no photographs, recordings, model files, fonts, map tiles or network requests in the build.

## Print on Apple Silicon

Use a Mac with a Metal-capable Apple chip and Apple's Command Line Tools or Xcode. In Terminal, enter the extracted directory and run

```sh
./render.sh
```

The script compiles the renderer, synthesizer and encoder, synthesizes the complete stereo track, then prints **Hollywood - Last Light.mp4** at 3840 × 2160, 24 fps. The MP4 uses HEVC Main, Rec.709 and 48 kHz stereo AAC. The target video rate is 48 Mb/s. The script replaces that output only after the new print has finished. Pass a different output name to preserve an earlier take. A normal Terminal session needs access to the Mac GPU. All dependencies come with macOS and its development tools. The Metal source is compiled at runtime.

For a quicker test, this prints the last nine seconds with their corresponding soundtrack.

```sh
WIDTH=1280 FIRST=1224 COUNT=216 SAMPLES=2 ./render.sh Reveal.mp4
```

The first frame is numbered zero. Pick any width divisible by 32. The default print integrates four jittered shutter samples at full resolution per frame. The renderer streams images into the native encoder and keeps no intermediate movie frames. The uncompressed stereo master is saved in `build/score.wav`.

## Make changes

| File | What to edit |
| --- | --- |
| `camera.h` | Shot timing, lens, camera paths, sun, exposure and shutter |
| `location.h` | Height field, crest profiles, lowland transition, trails and site grading |
| `common.h`, `world.h` | Vector math, triangle construction, lights and instancing |
| `sign.h` | Letter outlines, sheet joints, steel support geometry, perimeter and antennas |
| `plants.h` | Branches, grass, rocks, foliage placement and clearings |
| `road.h` | Road, palms, houses, pools, car, driver, wheel rotation and pursuit camera |
| `landmarks.h` | Griffith Observatory, hikers, birds and the two corresponding camera paths |
| `city.h` | Residential districts, skyline, arterial lighting, moving lamps and aircraft |
| `render.mm` | C++ scene traversal, GPU resources, shadow and reflection views, shutter sampling |
| `light.metal` | GPU materials, wind, atmospheric attenuation, lighting, bloom, grain and grade |
| `score.cpp` | Original composition, instrumental models, environmental sounds and moving stereo mix |
| `writer.mm` | Native AVFoundation and VideoToolbox encoding |
| `compile.sh`, `render.sh` | Compilation, test intervals and final print |

The coordinate origin lies beneath the sign. Positive X points east, positive Y up and positive Z south. All shots use the same terrain and sets. The car and its acoustic source share the same road function and camera clock. The renderer uses reverse depth, two scales of sun shadows, a six-view moving reflection probe on the car, separate transmission through the windshield, height-integrated haze, approximate sky and ground bounce, screen-space contact shading and a filmic tone curve. Distant traffic uses moving light emitters on three-dimensional road paths. Indirect light is approximate. The distant districts and people are especially simplified.

## The cut

| Seconds | Action |
| --- | --- |
| 0–8 | Cross the scrub-covered ridge and see the sign |
| 8–17 | Track east along the panels and steelwork |
| 17–25 | Climb above the letters and look toward downtown |
| 25–34 | Descend behind the convertible and move alongside |
| 34–43 | Pass the hikers, birds and setting sun |
| 43–51 | Orbit the observatory as the basin lights up |
| 51–60 | Rise from behind the steelwork into the night panorama |

## Inspect a frame or a lighting change

After compiling, the following two commands make portable pixmap files in `previews/`. The arguments after `still` are timestamps in seconds. The second command switches off the surface haze for comparison.

```sh
./compile.sh
SAMPLES=4 build/render 1920 still 7.8 12.4 24 30.6 38 47 51.1 59.99
CONTROL=1 build/render 1920 still 38.00
```

The starting reference was [petergpt's C++ 3D Styles](https://github.com/petergpt/cpp-3d-styles), study [570, Long-lens aerial perspective](https://github.com/petergpt/cpp-3d-styles/tree/main/skills/code-to-video-cpp/library/source/143b). Its displaced ridges, common perspective projection, range attenuation, warmer valley mist and separate bird paths informed the scene. The study was built independently for comparison. None of its rendered media is included. The upstream MIT notice is in `STYLE-LICENSE`.
