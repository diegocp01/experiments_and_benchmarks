# Under the Overpass — Miami

![Cars and dirt bikes on a Miami street beneath mural-covered overpass columns](readme-preview.jpg)

A procedural Three.js street scene: a Miami street under an elevated guideway with fat 4 m mural columns. A boxy
late-70s donk rolls north on big polished chrome rims, lifted, with a laid-back rear glass over a short deck and
satin-grey bumpers. Against the traffic, a dirt-bike crew rides south toward the camera with front wheels up, lapping a two-lane
loop across the grill's sunlit concrete forecourt past a parked sport UTV in mint camo on chrome rims. Tyre marks and burnout smoke trail the riders. At the curb, each tyre rolls over the lip, and the fork and rear shock absorb the landings independently. A man with bleached twists braces one hand against the curb beside his Rottweiler. A dark-red
muscle sedan waits ahead of the donk, across from a blue-gray coupe in a recessed parking bay. Standing water in the gutter, a big date palm at the grill's
corner, a billboard on a tall mast, tangled cables and shaded storefronts fill out the block. The default camera is calibrated to the full 16:9 composition in [the original reference](original%20reference%20image.webp). A tapered highway span shades the
seated man and the rear of the blue car. Sunlight reaches the forecourt and the portrait column. The red sedan pulls away first. The blue car follows while the street rider straightens into the next lane. Pedestrians walk past the shops, spectators follow the riders, and the dog turns its head at the curb.

The look aims at a photograph rather than a clean render:
- Palm fronds let the sun through (backlit blades glow, the inside of the crown stays dark).
- The puddle mixes a Fresnel mirror with the lit asphalt under the water.
- Murals show the concrete through the paint, and column concrete has sparse bug holes.
- Haze starts 54 m from the camera. The far guideway and skyline fade with distance.
- The road uses a 4.04 m photographic asphalt tile with registered color, normal and roughness maps. Its crown, wet gutter and worn markings follow the same geometry.
- The car paint and glass use a local reflection probe that includes the parked vehicles and people. The curved panels reproject those reflections onto the surrounding street.
- Live playback targets 60 fps, caps its main drawing buffer at 1.44 million pixels, and adjusts resolution when frame times climb. A hidden tab pauses drawing. Ambient occlusion and bloom can be enabled in Controls. Use `?quality=4k` with a 3840 × 2160 drawing surface for full-detail captures.

Up close the details hold:
- The live scene loads prebuilt character meshes. Regenerate them with `node tools/bake-cast.mjs` after changing the outfits or sculpts. The build uses the included meshoptimizer simplifier to preserve material boundaries on the lighter rigs. Full-quality captures use the finer procedural meshes. People are sculpted from signed-distance fields. They have jointed fingers meshed at a finer resolution, sandy dyed
  twists over dark roots, close-trimmed beards, and skin with a warm, softly wrapped light edge.
- Faces are lofted from head profiles, then shaped with brow ridges, cheekbones, eye sockets, a chin and a jaw line.
  Ears have a rim, a bowl and a lobe, and the hairline curves back at the temples. Lips, brows, lash lines, wet eyes
  and a skin map that varies tone and shine across the face (oily forehead and nose, moist lips) finish them.
- The Rottweiler is sculpted the same way: a short, glossy black coat with mahogany points (muzzle, cheeks, the pips
  over the eyes, two chest marks, the feet) that blend into the black at their edges, a docked tail, and a nylon
  collar with a brass tag.
- Cloth folds are sculpted into sleeves, cuffs, hems and trouser legs. Tight leggings and socks stay smooth.
- Spinning wheels blur as they would at a 1/60 s shutter: at speed the spokes fan out into a radial smear.
- The donk's tail lamps are faceted red lenses in chrome bezels, with the brake-lamp halves lit.

The street, vehicles, people and plants are generated as 3D geometry. Four local paint samples come from
the supplied reference. They are fitted to the column and shop-wall surfaces, with painted continuations
around the hidden sides. The scene lights and shadows fall across the artwork as the camera moves.

## Run it

```bash
python3 serve.py
```

Then open http://localhost:8123 in Chrome or Safari. The pinned Three.js runtime, character meshes, textures and audio are served locally. Opening `index.html` straight from the Finder will not work (browsers block ES modules on `file://`).

The [curb contact test](http://localhost:8123/tests/bike-contact.html) checks both rendered tyres on a 16 cm step with the bike upright and banked, travelling up and down.

## Controls

Drag to orbit (a full 360°; the camera always stays above street level), right-drag to pan, scroll to zoom, H opens or closes the lighting panel. On a touch screen, tap Controls. Once loading clears, the 16:9 scene holds the reference camera and all starting poses for two seconds. Traffic, riders, pedestrians and camera drift then start together. Reset replays that opening.
The panel has controls for sun height and bearing, exposure,
ambient occlusion, bloom, lens/grade, haze, puddle reflections and camera drift.

Tap the scene or select **Enable sound** to hear the street. Each rider has a separate engine performance generated in ElevenLabs. The rider opens the throttle as the front tyre lifts, feathers it during the wheelie, and rolls off as the tyre drops. The engine moves across the stereo field and loses volume and high frequencies as the rider recedes. Tyre landings trigger a separate suspension sound. The same button mutes the scene. Audio pauses when the tab is hidden. The [16-second trackside preview](screenshots/wheelie-pass.mp4) captures all five riders with stereo sound. [Sound effects by ElevenLabs](https://elevenlabs.io/sound-effects)

## Layout

- `index.html` — page, HUD and the import map
- `src/main.js` — scene assembly, cast placement, animation loop
- `src/city.js` — road, sidewalks, guideway, pillars, puddle; `src/buildings.js` — facades, storefronts, window interiors
- `src/vehicles.js`, `src/dirtbike.js` — cars, UTV, bikes; `src/people.js`, `src/body.js`, `src/sdf.js` — people
- `src/murals.js`, `src/textures.js` — painted murals and procedural textures; `src/props.js` — street furniture, palms
- `src/core.js`, `src/post.js`, `src/fx.js` — renderer, lighting, post-processing
- `assets/paint/` holds the local mural pigments. The billboard and palm leaf material use generated artwork in `assets/print/` and `assets/foliage/`.
- The local pavement maps come from Poly Haven’s CC0 **Asphalt 04**, photographed by Sergej Majboroda and processed by Jenelle van Heerden. [Source material](https://polyhaven.com/a/asphalt_04)
- `screenshots/` holds renders from the scene; `legacy/first-pass.html` — the original single-file version
