# Ember Park

![Ember Park stadium illuminated for a night match](renders/night.jpg)

A floating, interactive soccer stadium cutaway. Vermilion Athletic leads Port Azure 2–1 while a wave travels around the horseshoe stand. Beneath the touchline, concessions overlook changing rooms, a players’ tunnel and a working parking deck.

## Run

From this directory, run:

```sh
npm start
```

Open the localhost URL printed in the terminal. Node.js and a WebGL 2 browser are required. The Three.js runtime and fonts are included, so the project runs offline without an installation step.

## Explore

- Drag to orbit and scroll to zoom. On a touchscreen, drag with one finger and pinch with two.
- Use the **Overview** menu for close views of the match, grandstand, concourse or garage. The camera resumes its slow orbit about four seconds after you let go.
- The **Day** and **Night** controls mix sunlight, floodlights, facade lighting, streetlights and the scoreboard over 2.65 seconds. You can reverse the transition midway.
- With the canvas focused, use the arrow keys to orbit, **+** and **−** to zoom, and **Home** to return to the overview.

The [daylight render](renders/day.jpg) and [night render](renders/night.jpg) show the same moment from the opening camera at 2400 × 1500.

## Construction

Geometry, turf, masonry, signs, lighting textures, kits and crests are generated in code. Instanced meshes and distance-dependent crowd geometry support 8,094 spectators. The player formations, passes, flags, crowd wave, pedestrian routes and parking movements share a 120-second loop.

The rendering pipeline combines shadow-mapped sunlight and stadium luminaires with depth-based contact shading and subtle depth of field. The perspective camera moves independently of the simulation.

Three.js is distributed under its MIT license in `vendor/LICENSE`. DM Sans and Instrument Serif are distributed under the SIL Open Font License in `fonts/`.
