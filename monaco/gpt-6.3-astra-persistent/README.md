# Monaco Grand Prix · The Final Lap

![Cars racing past a terrace on Boulevard Albert Ier](readme-preview.jpg)

Watch the leaders pass from a terrace above the circuit. At 23.3 seconds, the camera drops into the cockpit and you take over in fourth place.

## Run locally

Use Node.js 22 or later. In this folder, run

```sh
npm ci
npm run build -- --offline
npm start
```

[Play in Chrome](http://127.0.0.1:28631/) with hardware acceleration enabled. The build also creates `MONACO.html`, which you can open directly without a server or network connection.

## Your first race

Click or tap the view once for sound. Drag to turn around, scroll or pinch to zoom. Leave the camera untouched to follow both pairs of cars. The countdown starts with the first visible frame. The descent begins at 18 seconds and you take control at 23.3 seconds in P4 at 292 km/h.

Hold **W** for throttle. The default assists help with steering, braking, traction and gear changes. Try a short move to the right with **D** and a burst of **Space** before Sainte Dévote. Release the steering input as the car slots into the passing lane. Save some battery for the tunnel exit.

The helmet camera looks toward the next bend as you approach it. For the original lower seat and steering-linked view, press **P** and turn off **Look into corners**. This also changes the helmet view in replay. Steering and braking assists are separate.

**[Practice the hairpin](http://127.0.0.1:28631/?practice=hairpin)** starts you in P4 on the approach to Fairmont. Hold **W**, press the right trigger or hold **Gas** to roll. Press **R** or choose **Retry** to restore the same traffic and try another line. Choose **Balcony** to leave practice and start the full race. For offline practice, append `?practice=hairpin` to the file URL in Chrome.

| Input | Action |
| --- | --- |
| W / S, up / down | Throttle and brake |
| A / D, left / right | Steer |
| Space | Deploy energy while charge is available |
| T, Shift, Ctrl | Change gearbox mode, shift up, shift down |
| C, hold B | Change view, look behind |
| L, H, M | Racing line, interface, mute |
| R, P → Balcony | Retry from the cockpit, or replay the full opening |
| V, then T or Z | Open replay, watch highlights or jump to a balcony pass |
| Comma / period | Step through recorded frames in replay |

Touch controls appear at handoff. A standard gamepad uses the left stick, right trigger for throttle, left trigger for braking, the bottom face button for energy and shoulder buttons for shifts. [Replay controls](docs/replay.md) include a free camera and variable speed. The recording lasts until restart or reload.

## Record a run

[Open recording mode](http://127.0.0.1:28631/?record). The balcony holds at 00:18 until you press **Enter** or click the view. Start your screen recorder first with browser audio enabled. The game hides the cursor and keyboard tips. You still drive the race. **P → Balcony** returns you to the first frame for another take.

## Explore the circuit

[Open the developer lab](http://127.0.0.1:28631/?dev&lab&pause) for 23 scenes, every corner, collision volumes, a racing line, time control and telemetry. Press F for free flight and use WASD, Q/E and Shift. In development mode, `monaco.sim.inspect()` exposes wheel loads, forces and vehicle motion. Use `monaco.fixture('photo')` for the photo finish or `monaco.at(1278)` for the hairpin.

## Credits

The race uses fictional teams and drivers. Buildings, grades and race infrastructure are interpretations of Monaco. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). See the source notes for the track, terrain and imagery credits.

[Sources and licenses](references/credits.md) · [Car and cockpit](docs/car.md) · [Terrace](docs/terrace.md) · [Sound and voice credits](docs/sound.md)
