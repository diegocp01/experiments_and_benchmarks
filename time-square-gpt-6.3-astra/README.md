# Times Square · The Floor Is Lava

![Jumping between yellow cabs above a lava-filled Times Square](readme-preview.jpg)

Download [Times-Square-Lava.html](Times-Square-Lava.html) with GitHub’s **Download raw file** button and open it in Chrome or another recent WebGL 2 browser. The file works offline. Click, tap or drag once to enable sound if the browser blocks autoplay.

## Escape the block

Spend the first 18 seconds looking around Times Square in the rain. Drag to look 360° and scroll or pinch to zoom. A small countdown in the top right disappears when the street cracks. The runner and gameplay controls stay hidden. Keyboard input is disabled, and switching to a hidden tab stops the opening clock.

At 18 seconds the street breaks without warning. Over the next two seconds the camera turns toward the escape route, the lava rises and the runner appears. Keyboard and touch gameplay controls unlock when the camera settles. Release and press again if you were holding a key. The 60-second escape clock starts with your first move or jump. Press **R** during gameplay to replay the entire opening.

Press **Space** from the starting cab for an assisted jump to the next one. Hold **↑** and press **Space** to jump to the bus. Follow the turquoise markers. Jump from the front of longer vehicles for extra reach. A landing anywhere on a route vehicle counts, including the corners. The runner briefly braces at the edge, then continued movement can carry you off. Platforms sink after you step on them.

At the second bus, take the row of cabs on the left or jump from the front right corner to the swinging Broadway sign. Jump from its far edge to the next bus. At the fire escape, alternate forward diagonals between the landings, then jump straight ahead to the roof.

## Controls after the reveal

| Action | Desktop | Touch |
| --- | --- | --- |
| Look around | Drag on the game | Drag near the middle |
| Zoom | Mouse wheel, trackpad, + or − | Pinch near the middle |
| Move | Arrow keys or WASD | Lower-left stick |
| Jump | Space | Lower-right Jump button |
| Face the route and reset zoom | C | Double-tap the middle |
| Retry | R, or Space after a fall | Run again, or tap the scene after a fall with the HUD hidden |
| Pause | P or Escape | Pause icon |
| Mute | M | Speaker icon |
| Hide controls | H to toggle | Viewfinder icon, then double-tap the middle to restore |

The game stores your fastest time locally if the browser allows it. The touch controls stay active when hidden.

## Visuals

The opening looks south along Seventh Avenue toward West 45th Street and One Times Square. Drag around to see Duffy Square and the red steps. The street design uses [April 2026 Google Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=40.7582902,-73.9853322&heading=215.86&pitch=0&fov=75) as a visual reference. The [Times Square Alliance transit guide](https://www.timessquarenyc.org/explore/getting-around-and-parking) informed the plaza, traffic direction and subway placement. The scene contains no Street View imagery or live map requests.

The playable blocks are compressed. The skyline, store sequence, signs and changing campaigns are illustrative. The distant Empire State Building uses a transparent image at world depth. The [One Times Square ball](https://timessquareball.net/times-square-ball-facts/) uses 5,280 instanced discs on a modeled mast. Nearby stores have recessed rooms, display cases, separate glass and projecting signs. The opening uses 119 articulated pedestrians, with additional stationary spectators on shallow photographic meshes inside stores and on the red steps. Some faces and ads repeat.

## Traffic and evacuation

Westbound traffic clears the intersection before Seventh Avenue gets a green light. Five queues and the cross street use 34 traffic vehicles in addition to the jumping route. Each following driver responds to the distance and closing speed to the vehicle ahead. The 120 Hz queue simulation makes wheel rotation, braking lights and their reflections follow the cars. The starting cab stays put while the vehicles on the escape route creep onto their jump coordinates.

Pedestrians finish crossing Seventh, queue at the curb and walk in both directions. At the first cracks, individuals react at different times, flinch, accelerate and turn down West 45th Street or run for shelter. Nearby shop doors respond to approaching runners. Some drop their umbrellas. The sidewalks remain supported by the buildings. Escape paths and paces are planned in advance, so the crowd takes the same routes on replay.

## How the street fails

The fictional premise puts pressurized molten rock in voids under a rain-soaked street before the opening. The asphalt cracks and loses support. A rising surface becomes visible through the gaps. The vapor effect draws on [USGS observations of rainwater heated near lava](https://www.usgs.gov/media/images/kilauea-volcano-fissure-8-and-lava-channel).

The two-second reveal uses a shared fracture timing field. A pressure impulse and gravity at 9.81 m/s² drive the pavement pieces. Each piece rotates around its mass center and slows under drag after contact. Each falling vehicle samples the pavement mesh under its four tires at 180 Hz. The suspension reacts to slab height and vertical speed. Braking depends on tire load. Gravity, changes in support, buoyancy and drag determine how the body dives, rolls and sinks. Axle impacts produce ripples, steam, spatter and directional sound. Fragments under the playable vehicles hold them up until the player advances. The runner keeps separate arcade gravity and landing assistance.

The timing, liquid drag and surviving roadbed are gameplay choices. The surface uses waves, animated crust and impact ripples. The pavement drives the vehicles in one direction. Vehicles do not load the slabs or resolve collisions with other falling vehicles. The liquid forces approximate partial immersion and flooding. This sequence is a cinematic approximation of an invented disaster.

## Credits

[Executive Sedan and Luxury SUV by vinish.dev](https://vinish.dev/free-3d-models/realistic-cars) are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Their meshes were optimized for near and far views, relit, repainted and adapted for city traffic with taxi lights, graphics and new license plates. The street cabs use the sedan and the jump route uses the taller SUV. The landing check uses the full body footprint plus a small allowance for the runner’s shoes. A successful landing plants the runner on the roof. These are original designs. The game credits both models on the pause and result screens.

The built-in OpenAI image generation tool created the thirteen image textures in [src/assets](src/assets/NOTES.md). That file lists the prompts and asset names. Street lighting, mist, the ticker, signs, vehicle detailing, rain, pavement and score are generated in code. Five ElevenLabs SFX v3 clips provide street ambience, the asphalt fracture and churning lava. The game mixes them with synthesized sounds as the camera turns and the street falls. The HTML includes Three.js and Barlow licenses.

## Build and test

The standalone HTML includes everything needed to play. To rebuild it, restore the original textures, vehicle meshes and sound effects in `src/assets/`. These separate files are omitted from Git. Use Node.js 20 or later with npm. A fresh install requires network access. The installed game runs offline.

```sh
npm ci
npm test
npm run build
npm start
```

The build writes the same self-contained game to **Times-Square-Lava.html** and **dist/index.html**. The optional server serves only the game at http://127.0.0.1:4178/ by default. Set PORT to change the port.

The tests sample vehicle and pedestrian clearance throughout the opening, check running paths and cover free fall and drag, four-wheel support at 10–144 fps, prop reset, the opening input lock, both escape routes, 540 vehicle landing cases including edges and corners, midair steering, jumps, falls, retry, vehicle decay and the time limit. With Google Chrome installed, run `npm run test:browser` to check desktop and emulated touch controls, play both routes with keyboard events, capture screenshots and measure the opening in real time. The browser suite uses Chrome via Playwright. Use `node qa/rupture.js` for a close look at the skyline, storefronts, steps and fracture sequence. Use `node qa/rupture.js traffic` to capture traffic throughout the 18 seconds, `node qa/rupture.js panic` to watch the sidewalk and `node qa/rupture.js rear` to start the collapse from a backward, steeply downward zoom.

With FFmpeg on your PATH, `node qa/preview.js` makes a 1080p60 gameplay clip of the opening and the first four jumps in **review/Times-Square.mp4**. Set FFMPEG to an alternate path if needed. The preview pans around the block and zooms in on a cab and billboards before the street falls at 18 seconds. It uses the game canvas, a controlled frame clock and the game's audio rendered offline. See the [asset notes](src/assets/NOTES.md) for model credits when sharing the clip.
