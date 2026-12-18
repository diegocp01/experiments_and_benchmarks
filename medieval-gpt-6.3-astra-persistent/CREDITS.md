# Vesper Keep · Nightfall

## Castle, animation and sound

The castle, interiors, armour, figures' clothing and equipment, siege machines, heraldry, illustrated chart, chant book, hand lettering and battle choreography are built in code. The project includes an original procedural score, “The Last Watch”, and synthesized environmental sounds. The ten MP3 effects in `audio/` are the existing project recordings generated with [ElevenLabs Sound Effects](https://elevenlabs.io/app/sound-effects). They are used under the original account's terms. The CC0 credits below refer only to their respective visual assets.

## Characters

- [Vitruvian](https://github.com/ibrews/VitruvianGodot/blob/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/NOTICE.md) by Sean Buckley and Olaf Delgado-Friedrichs. The CC0 head and texture set were adapted from the VitruvianGodot distribution. Original contributions include rigging by Upliner, eyebrows by Mindfront and eye textures by J Hill.
- [CharMorph Vitruvian](https://github.com/Upliner/CharMorph-Vitruvian/tree/c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44) supplies the CC0 face shapes. The scene builds its own expression rig and levels of detail.
- [Arabian Horse](https://mint.gg/free-3d-models/arabian-horse) from [Mint's CC0 collection](https://mint.gg/free-3d-models/collection/horses-cattle-and-farm-livestock). The static AI-generated base was adapted for the horse skeleton. The animated eyes, muzzle detail, mane, tack and reins are part of the scene.

## Landscape

- The mountain range reshapes [USGS 3D Elevation Program data](https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b) from tile `USGS_1_n49w114`. The valley is fictional.
- The lunar colour mosaic comes from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), NASA's Scientific Visualization Studio, Ernie Wright (USRA), NASA/GSFC, Arizona State University and the Lunar Reconnaissance Orbiter Camera team.

## Poly Haven

[Poly Haven's CC0 assets](https://polyhaven.com/license) supply the following sources. The build uses packed material channels, reduced meshes, texture atlases and luminance fields derived from the sky photographs.

### Surfaces

| Source | Artists |
| --- | --- |
| [Castle Wall Variation](https://polyhaven.com/a/castle_wall_varriation) | Rob Tuytel |
| [Roof Slates 02](https://polyhaven.com/a/roof_slates_02) | Rob Tuytel |
| [Rough Wood](https://polyhaven.com/a/rough_wood) | Rob Tuytel |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Dario Barresi, Rico Cilliers |
| [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) | Rob Tuytel |
| [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Rob Tuytel, Rico Cilliers |
| [Monastery Stone Floor](https://polyhaven.com/a/monastery_stone_floor) | Amal Kumar |
| [Dark Wooden Planks](https://polyhaven.com/a/dark_wooden_planks) | Amal Kumar |
| [Medieval Blocks 03](https://polyhaven.com/a/medieval_blocks_03) | Rob Tuytel |
| [Mossy Rock](https://polyhaven.com/a/mossy_rock) | Rob Tuytel |
| [Castle Wall Slates](https://polyhaven.com/a/castle_wall_slates) | Rob Tuytel |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers |
| [Cobblestone Floor 05](https://polyhaven.com/a/cobblestone_floor_05) | Rob Tuytel |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel |
| [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel |

### Furnishings and food

| Source | Artists |
| --- | --- |
| [Food Apple 01](https://polyhaven.com/a/food_apple_01) | Oliver Harries |
| [Food Pomegranate 01](https://polyhaven.com/a/food_pomegranate_01) | Oliver Harries |
| [Pears Asian 01](https://polyhaven.com/a/food_pears_asian_01) | Amal Kumar |
| [Brass Pot 01](https://polyhaven.com/a/brass_pot_01) | Rico Cilliers |
| [Brass Pot 02](https://polyhaven.com/a/brass_pot_02) | Rico Cilliers |
| [Wine Barrel 01](https://polyhaven.com/a/wine_barrel_01) | James Ray Cock |
| [Carved Wooden Plate](https://polyhaven.com/a/carved_wooden_plate) | Jan Martens |
| [Wooden Spoon](https://polyhaven.com/a/wooden_spoon) | Ronnie Barter |
| [Wicker Basket 01](https://polyhaven.com/a/wicker_basket_01) | Kuutti Siitonen |
| [Jug 01](https://polyhaven.com/a/jug_01) | Kuutti Siitonen |
| [Wooden Candlestick](https://polyhaven.com/a/wooden_candlestick) | Josh Dean |

### Clouds

| Source | Artists |
| --- | --- |
| [Farm Field (Pure Sky)](https://polyhaven.com/a/farm_field_puresky) | Dimitrios Savva, Jarod Guest |
| [Kloppenheim 07 (Pure Sky)](https://polyhaven.com/a/kloppenheim_07_puresky) | Greg Zaal, Jarod Guest |

## Software

The runtime bundles [Three.js](https://threejs.org/) r180 under the [MIT license](vendor/three.LICENSE.txt). The [esbuild](https://esbuild.github.io/) bundler packs the page and audio worker for direct offline use. The file includes the Three.js notice. [meshoptimizer](https://github.com/zeux/meshoptimizer) is used when building reduced meshes. Browser checks and rendering tools use [Playwright](https://playwright.dev/). The film exporter calls [FFmpeg](https://ffmpeg.org/). The source package includes the project tools and lockfile. Those external build tools are separate installations.
