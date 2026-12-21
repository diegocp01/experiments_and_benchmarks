# SAN FRANCISCO: THE BIG ONE

![Driving south on the Golden Gate Bridge at sunset](readme-preview.jpg)

Friday, 5:42 p.m. Southbound on the Golden Gate Bridge. The SUV is driving itself at about 25 mph. Click once for sound, drag to look around and watch the mirror.

Run `npm ci` and `npm start`, then [play locally](http://127.0.0.1:8230/). Run `npm run build` to generate both offline HTML editions in `deliverables/`.

Open either standalone HTML file directly in a WebGL 2 browser. Chrome with hardware acceleration is the primary target. The first click, tap or keystroke unlocks Web Audio. The drive starts automatically after the scene loads. A hidden tab suspends the clock.

> **Fiction.** The magnitude 8.2 event, broadcast, damage and escape are invented. The game makes no prediction about the real bridge and offers no emergency guidance. Expect camera motion, flashing lights and sudden sounds.

## Drive

[Watch a winning drive](http://127.0.0.1:8230/?demo=metal) · [Practice the last 434 m](http://127.0.0.1:8230/?demo=metal&t=90.667&paused) · [Lane and braking guide](references/driving.md)

The demo feeds recorded key presses into the running simulation. Use the camera while it drives, then press any driving key to take over. R resets the demo.

The countdown ends at **18 seconds**. Keep looking around as the bridge starts to move. At **24.5 seconds**, “YOU HAVE CONTROL” hands you the wheel. Reach the San Francisco approach with the SUV still operable. Your escape time starts at the handoff.

| Input | Action |
| --- | --- |
| Drag · wheel · double-click | Look around, zoom, recenter |
| W or ↑ · S or ↓ | Accelerate, brake and hold to reverse |
| A or ← · D or → | Steer left or right |
| Space | Hold the handbrake |
| C · hold B | Cycle driver, hood and chase views or look back after the quake starts |
| P · H · M | Pause, hide the interface, mute |
| R · reload page | Retry from the handoff or watch the full opening again |
| V at a result | Replay the last moments. Press V again to return |

On touchscreens, drag to look and pinch to zoom. Once control passes to you, steer on the left and use **+** for throttle and **−** for brake or reverse. The upper buttons handle rear view, camera, sound, handbrake, pause and retry.

**Driving tip.** Ease off the throttle when the road crests. Look one or two cars beyond the hood for a gap. Short steering inputs work well at speed. Release the key to let the SUV settle. If traffic boxes you in, back up before trying another lane.

## Run from source

Use a recent Node.js release with npm. Development used Node 26.8.1. The lockfile pins Three.js 0.180.0, esbuild 0.28.2 and Playwright 1.65.0. From the project root, install dependencies once and start the local server.

```sh
npm ci
npm start
```

[Open the game](http://127.0.0.1:8230/) and reload to rebuild the script. The server binds to loopback. Set `PORT` to change the default 8230. Both offline editions include their own CSS, JavaScript, geometry, textures, audio and credits.

```sh
npm run build
npm run build -- --verify
```

The second command rebuilds and checks both files from disk in offline Chrome. Development and browser checks need installed dependencies. Playing the standalone files needs neither Node nor a server.

## Inspect a scene

Open [the developer panel](http://127.0.0.1:8230/?dev&paused) or tap the backtick key. Choose a scene and press **Go**. The panel reports simulation time, camera, position, wheel loads, frame rate, CPU timings, draw calls and triangle count.

| Inspection | How to use it |
| --- | --- |
| Frame advance | P pauses. Period advances one physics tick, 1/90 s |
| Simulation rate | `[` halves and `]` doubles the rate, from 1/16× to 8× |
| Free camera | F while paused or in developer mode. Drag to aim, WASD to fly, Q/E to descend or rise, left Shift to boost. F returns to the vehicle |
| Contacts | X in developer mode draws vehicle bounds, wheel loads, contact normals, panels, trusses and ropes |
| Individual events | **Shake** restarts at 18 s. **Cable**, **Lane**, **Deck**, **Hit** and **Splash** inject failures, an impact or a water effect |
| Replay | Use C, B, drag and zoom to change the view. P, F and the rate keys let you inspect motion |

The free camera takes over the driving keys. Pause first to avoid letting the SUV coast while you explore.

| Scene keys for `?dev&scene=…` | What to check |
| --- | --- |
| [morning](http://127.0.0.1:8230/?dev&scene=morning), [cabin](http://127.0.0.1:8230/?dev&scene=cabin), [console](http://127.0.0.1:8230/?dev&scene=console) | Commute, side window, mirrors and loose objects |
| [aerial](http://127.0.0.1:8230/?dev&scene=aerial), [under](http://127.0.0.1:8230/?dev&scene=under) | Whole span, cables, towers and framing |
| [rumble](http://127.0.0.1:8230/?dev&scene=rumble), [brakes](http://127.0.0.1:8230/?dev&scene=brakes), [wave](http://127.0.0.1:8230/?dev&scene=wave) | First motion, brake lamps and the road crest |
| [traffic](http://127.0.0.1:8230/?dev&scene=traffic), [divider](http://127.0.0.1:8230/?dev&scene=divider), [chips](http://127.0.0.1:8230/?dev&scene=chips) | Vehicle and median collisions |
| [broken](http://127.0.0.1:8230/?dev&scene=broken), [lip](http://127.0.0.1:8230/?dev&scene=lip), [cable](http://127.0.0.1:8230/?dev&scene=cable) | Pavement, exposed plate edges and a failed suspender |
| [collapse](http://127.0.0.1:8230/?dev&scene=collapse), [fall](http://127.0.0.1:8230/?dev&scene=fall), [water](http://127.0.0.1:8230/?dev&scene=water) | Separation, a falling section and the splash |
| [final](http://127.0.0.1:8230/?dev&scene=final), [ending](http://127.0.0.1:8230/?dev&scene=ending), [crash](http://127.0.0.1:8230/?dev&scene=crash) | South approach, safety transition and retry |

Scene presets pause on arrival. Several deliberately position the vehicle, clear nearby traffic or break a section to isolate a test. For a normal start at a particular time, use [`?t=18&paused`](http://127.0.0.1:8230/?t=18&paused). It advances without player input. Add `clean` to hide the HUD, `capture` to retain the drawing buffer for inspection, or `quality=0`, `1` or `2` to set rendering quality. The URL flag `clean` affects the **interface only**. Choose the separate Clean HTML file for audio without ElevenLabs effects.

### Console and automation

Wait for `window.bigOne?.ready`. The browser console can then run the same operations as the developer panel.

```js
const game = window.bigOne
game.scene("wave")
game.wire(true)
game.step(1)
const frame = game.inspect()
console.table(frame.player.wheels.map(w => ({
  contact: w.contact, loadN: w.force, compression: w.compression, slip: w.slip
})))
console.log(frame.contacts, frame.connections, frame.journey, frame.stats)
```

```js
game.reset(24.5)
game.pause()
game.step(90, { gas: 1, turn: 0, brake: 0, hand: false })
game.trigger("lane")
game.step(9)
game.fly([80, 12, -70], [10, 14, -60], 54)
game.look(0, 0, 1, 0)
game.wire(false)
game.speed(1)
game.pause(false)
```

- `step(n, input)` advances the fixed-step simulation and leaves it paused. Positive steering turns left. `look(yaw, pitch, zoom, view)` uses radians and a field-of-view multiplier. View indices 0, 1 and 2 select driver, hood and chase.
- `trigger(type, index, lane)` accepts `quake`, `cable`, `lane`, `deck`, `crash` and `splash`. The default section lies about 28 m ahead. Index 45 is the north tower. Panel 0 spans opposing traffic and panels 1–3 are the three southbound lanes.
- `inspect()` returns live objects. Copy values when recording successive frames. `player` includes position, velocity, orientation, wheel surfaces and damage. `connections` contains node loads and support state. `game.sim.span` exposes panels, fallen sections and ropes. `game.state` is the most recently drawn frame.

## How the simulation works

| Component | Model and source |
| --- | --- |
| Coordinates | One unit is one metre. The north tower is at station 0, the south tower at 1,280 m. Southbound distance is `s = -z`, positive X faces the Pacific and Y measures height. The safe approach begins at station 1,700 m. See [math.js](src/math.js) |
| Clock and input | [main.js](src/main.js) connects display, input and sound. [sim.js](src/sim.js) advances the shared state at 90 Hz. [history.js](src/history.js) stores restorable state |
| Bridge | [Structure solver](src/physics/structure.js), [falling sections](src/physics/frame.js) and [fracture geometry](src/physics/fracture.js) feed the [bridge renderer](src/bridge/). The main span has 84 intervals. Wheel queries and visible pavement share fracture facets |
| Vehicles | [Dynamics](src/physics/vehicle.js), [traffic](src/physics/traffic.js) and [contacts](src/physics/road-contact.js) model a 2,240 kg SUV, four suspended contact patches, changing tire loads, slip, impact and damage. The seven vehicle classes share dimensions with [fleet geometry](src/fleet/specs.js) |
| Cabin and Bay | The [interior](src/cabin/README.md) renders separate mirrors and advances loose objects. The [Bay](src/world/README.md) combines surveyed terrain, instanced buildings, moving fog, maritime traffic and an animated ocean |
| Rendering and sound | [Photography](src/photography.js) handles HDR, exposure and optical effects. [Effects](src/effects/) draw spray and solids. [Sound](src/sound.js) reads the simulation. [Public assets](public/) are bundled locally |

The runtime uses JavaScript, Three.js, GLSL and Web Audio. The earthquake forcing and broad failure sequence are authored for drama. Forces, contacts, damage, separation and player inputs affect the outcome. The bridge uses a reduced model with springs, cable tension and position constraints. The exaggerated crest and failure thresholds have no engineering calibration. Traffic uses simplified collision bodies, distant wheel solves run less often and visual debris can outlive or differ from collision proxies. Ocean impacts use expanding waves and particles. Distant buildings, fires and emergency activity are scenery. The geometry and physics are designed for the crossing, with less detail far from the roadway.

## Credits and use

The **enhanced edition** includes noncommercial ElevenLabs SFX V3 effects and credits **elevenlabs.io** in the title. Keep that credit when sharing it noncommercially. The **Clean edition** omits those effects. Other asset terms still apply. See [ElevenLabs publication guidance](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), [audio notes](references/audio.md) and the [research and asset register](references/credits.md).

[World sources](src/world/README.md) · [Vehicle and character credits](src/fleet/CREDITS.md) · [Cabin studies](src/cabin/README.md)
