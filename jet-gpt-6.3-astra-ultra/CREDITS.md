# Afterburn source notes

The aircraft, pilot, people, props, airport, lighting and effects are built in code. The geometry and state are rendered from the selected viewpoint each frame. The scene uses [Three.js](https://threejs.org/) under its [MIT license](THREE-LICENSE.txt).

## Light and ground

[Poly Haven](https://polyhaven.com/license) publishes its assets under CC0. The scene uses [Table Mountain 1 Pure Sky](https://polyhaven.com/a/table_mountain_1_puresky), [Asphalt Floor](https://polyhaven.com/a/asphalt_floor), [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01), [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) and [Grass Path 3](https://polyhaven.com/a/grass_path_3). The sky shader separates cloud and sky contributions and relights them for the scene. The pavement combines colour, surface normals, procedural markings, water coverage and a real-time reflection.

## Terrain

The range uses adapted U.S. Geological Survey [3D Elevation Program data](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) and U.S. Department of Agriculture [National Agriculture Imagery Program](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip) imagery through [The National Map](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer).

- The height field and mountain colour sample a valley near Cashmere, Washington. The imagery covers approximately 120.643° W to 120.493° W and 47.495° N to 47.645° N. `highlands.bin` is a 640 × 640 little-endian unsigned 16-bit grid in 1/32 metre increments. `highlands.jpg` is a 4096-pixel mosaic.
- `orchards.jpg` supplies farmland colour from the vicinity of Odell, Oregon, around 45.628° N, 121.554° W.
- The landscape is rotated, scaled, sculpted, re-lit and blended around the imaginary runway. The result depicts no particular airport.

## Sound

Three field recordings from Freesound are used under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The prepared sources are trimmed, filtered and remixed. Each linked sound page credits the original recordist and lists the license.

| Source | Local file |
| --- | --- |
| [Air show flyby by xyzr_kx](https://freesound.org/people/xyzr_kx/sounds/40625/) | `crowd-air.bin` |
| [Takeoff recording by Sandermotions](https://freesound.org/people/Sandermotions/sounds/276290/) | `run.bin` |
| [Jet Turbine Noise by qubodup](https://freesound.org/people/qubodup/sounds/205581/) | `turbine.bin` |

Sound source files contain signed 16-bit little-endian PCM at 24 kHz. The first two are stereo and the turbine is mono. `src/mixer.js` combines the recordings with synthesized engine tones, wet tyres, footfalls, bass, wind, grit, the falling bottle, rattles and reflections. `src/edit.js` constructs a single continuous mix across the six Film shots. No external sound service is required for playback or rebuilding.
