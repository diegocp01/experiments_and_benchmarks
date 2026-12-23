# Monaco Grand Prix · The Final Lap

![Chasing a rival through Monaco from the cockpit of the Opus car](readme-preview.jpg)

You start on a terrace overlooking the harbour. After 18 seconds the camera follows a car down to the circuit and into the driver's helmet. You're fourth with two laps to reach the podium.

## Play

Use a WebGPU browser such as Chrome with hardware acceleration enabled. With Node.js 22.12 or later installed, run these commands in this folder.

```sh
npm ci
npm run build
npm run play
```

Open [Monaco](http://localhost:5200/) and click inside the window for sound. Hold **W** when you reach the cockpit. The default driving assist handles braking and follows the road. Use **A** and **D** to choose a passing line.

[Skip to the race](http://localhost:5200/?race) to start in the car. After the first build you can play offline with `npm run play` or double-click `Play Monaco.command` on macOS.

## Controls

| | Keyboard | Gamepad |
|---|---|---|
| Accelerate, brake | ↑ ↓ or W S | right, left trigger |
| Steer | ← → or A D | left stick |
| Extra power | Space | A |
| Driving help: full, brakes, off | G | pause menu |
| Gears up, down / automatic | Shift, Ctrl / T | RB, LB |
| Look back, look around, zoom | B, drag, scroll | Y, right stick |
| Camera | C | View |
| Replay | V | D-pad up |
| Pause and all settings | P | Menu |
| Restart at once | R | pause menu |
| Hide display, mute | H, M | |

On a touch screen the controls appear by themselves.

**Driving help** starts at *Full*: hold ↑, the car brakes and follows the road, and you choose the side to overtake. *Brakes* leaves the steering to you. *Off* leaves everything to you. Three levels of rivals are in the pause menu.

## Build and modify

Run `npm run dev` for the [development server](http://127.0.0.1:5199/) and `npm run typecheck` to check TypeScript. Rebuild with `npm run build` to update the version served by `npm run play`.

- [src/](src/) contains the Three.js renderer, cameras, race logic, controls and audio engine.
- [public/](public/) includes the finished models, textures, sounds, decoders and compiled WebAssembly modules. The game builds directly from these files. The original art and voice generation tools are separate.
- [sim/src/](sim/src/) contains the C++ simulation and [src/audio/dsp/](src/audio/dsp/) contains the engine and tunnel sound synthesis.

To edit the C++ modules, first run `npm ci`, then set up the optional Zig toolchain from this folder on macOS.

```sh
python3 -m venv tools/env/geo
tools/env/geo/bin/python -m pip install ziglang==0.17.1
bash sim/build.sh
bash src/audio/dsp/build.sh
```

If you change the simulation state layout, regenerate the opening grid with `node tools/make_start.mjs 1` before rebuilding.

## Credits

The teams, drivers and sponsors are fictional. See [sources and licences](docs/credits/) and [audio credits](docs/credits/sound.md). Sound effects by [ElevenLabs](https://elevenlabs.io). Keep the attribution when sharing the game or footage.
