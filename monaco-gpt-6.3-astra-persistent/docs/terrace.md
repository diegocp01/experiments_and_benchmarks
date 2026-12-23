# Résidence du Port

The spectator apartment is an original interior staged for the race. Its rail, furniture, people, crockery, potted trees, lamps and refreshments occupy the same metric 3D world as the circuit. Two televisions receive the broadcast camera from `src/feeds.js`. The nearest photographer's lens is attached to his moving phone and sees the actual cars. The poses follow simulation time, including a picture taken between 10 and 11 seconds.

## Cast and rendering

* Eight principal guests have individual faces, outfits and movement. Five more guests occupy the lounge wings. Additional actors on the adjoining balconies reuse the wardrobe with different colours, proportions and gestures. Background floors use instanced poses with small shader movements.
* The eleven individual rigs, including three drivers, each use 54 bones, three facial deltas and three sets of triangle indices. Arm and leg targets use two-link inverse kinematics. The phone, champagne stem, tray and podium props share target coordinates with the finger joints.
* The animated linen panels and olive leaves use a common breeze clock. The panels use the derivatives of the wave for their normals. Baked hemispherical visibility supplies contact shading for the room, table, floor and guests. A separate moving sun-depth pass handles the photographer and the olive tree.
* The glass is a layered approximation with view-dependent highlights, menisci, moving bubbles and an analytic footprint of refracted sunlight. The room has baked indirect light. Distant guests reuse poses. The movements are procedural and the actors are fictional.

## Interfaces

`await createTerrace({tvTexture,phoneTexture})` yields the root anchored at the balcony lip, its update function, the phone camera and two factories. Call `update({time,distance,carX,carXs,camera,renderer,sunDir,celebrate})` before scheduling the phone and TV views. The phone pass may be skipped when `phoneCamera.visible` is false.

`neighbor(x,y,z,yaw,style)` yields a guest in world coordinates. Add that guest to the scene. Styles 0 through 5 give a team supporter, a guest holding a drink, a photographer, a guest in a sundress, a man pointing and a woman waving.

`podium({team,number,variant,style})` yields a driver oriented toward local negative Z. Variants 0 through 2 select different rigs. Add `driver.root` to the scene and call `driver.update(seconds, lift)`. The optional lift is in [0,1]. Use `driver.setStyle('trophy')`, `'wave'` or `'spray'`. The trophy base sockets to `driver.palm`, with Y up. A champagne emitter can use `driver.nozzle` and its local negative Z.

## Reference photographs

[Ermanno Palace](https://www.senategrandprix.com/Race-Viewing-Monaco/Ermanno-Palace-corner), [Shangri-La](https://www.f1monaco.com/en/ticket-info/vip-shangri-la-balcony-8th-floor-hospitality-experience), [Panorama](https://www.f1monaco.com/en/ticket-info/vip-panorama-terrace-15th-floor-hospitality-experience) and [the circuit overlooking Port Hercule](https://multimedia.alpitour.it/images/231401/I_881756.webp) informed the spacing of spectators, reflective rail, service tables, striped shades and depth of the port. These photographs were studied separately and are excluded from the game assets.

## Promenade and rooftop gardens

`src/world/vegetation.js` grows the Mediterranean trees from tapered branches with independent needle clusters. The date palms use a curved central rib and paired surfaces for each frond. Wind affects both leaf geometry and its shadow. The bark, leaf and frond masks are drawn from seeded strokes at load time. The city supplies the footprint, height and orientation of each suitable roof. The planting code handles roofs within 60 m of the race route, with the dedicated landmark sector reserved for the city's own gardens.

The main references were [the stone pines of St Martin Gardens](https://www.sunnydaysnice.com/blog/files/enjoy-relaxing-calm-st-martin-gardens-monaco.php), [Monaco's public gardens](https://www.nationalgeographic.com/travel/article/paid-content-sustainable-travel-monaco), [the trees above the racing line](https://www.crash.net/f1/feature/1096721/1/does-monaco-gp-still-deserve-its-place-f1-calendar-case-and-against) and [Formula 1's Sunday coverage](https://www.formula1.com/en/latest/article/sunday-in-monte-carlo-team-by-team.7fXLMvpqcQ1Rp78h3RD1ZJ). There is no photographic foliage in the game. OpenStreetMap planting locations share the city's attribution in `references/README.md`. The terrain projection in `tools/build_land.py` embeds the root collars by 13 cm.

## Asset credits

The human artwork used to create the fitted meshes and texture atlases is CC0. The game ships the tailored assets. The fitter reads art data directly.

* [MPFB2 art data](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data) provides the base mesh, shape targets, joint definitions and weights. See the [artwork license](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.ASSETS.md).
* [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) provide clothing, shoes, hair, eyes, brows, lashes, teeth and skin materials. Credits include Data Collection AB, Joel Palmius, Jonas Hauquier and MakeHuman contributors. See [MakeHuman licensing](https://static.makehumancommunity.org/about/license.html).
* Margaret Toigo (MRT) contributed the [dress](https://static.makehumancommunity.org/assets/assetpacks/dress01.html) and [suit](https://static.makehumancommunity.org/assets/assetpacks/suits01.html) sets.
* [Skins 01](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) includes Cutoff3D's Indian female material. [Skins 02](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) includes Mindfront's Aksel and African male materials, plus jartur69's Slavic male material.
* The architecture, furnishings, refreshments, accessories, printed labels, lighting and actor performances are built for this scene. The marble, wood and flax maps come from `tools/terrace/textures.py`.
