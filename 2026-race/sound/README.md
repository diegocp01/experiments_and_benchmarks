# Race sound

![The race cars approaching the first checkpoint](../readme-preview.jpg)

The effects were generated in [ElevenLabs Sound Effects v3](https://elevenlabs.io/app/sound-effects). They simulate motorsport audio. The film contains no live race recordings, music, commentary or engine oscillators.

## Playback and production

The game build uses the included `race.m4a` and `orbit.m4a`. The steps below describe the original mixing process and require the separate WAV masters.

Run `npm run audio` from the project root with Node and FFmpeg. Then run `npm run build` to embed the new mixes in the replay. Mixing uses local files and no generation credits.

- `mix.mjs` renders the 76-second director mix to stereo 48 kHz `race.wav` for the film and `race.m4a` for playback. It samples the same car positions and cameras as the film every 5 ms. Use `node sound/mix.mjs --plan` to print the cut list.
- The four trackside passes center on 14.70, 32.70, 56.70 and 71.78 seconds. The sound moves across the frame with the cars. The August cockpit shot uses close transmission sounds from 42.00 to 45.40 seconds. The final pass fades into the grandstand.
- `orbit.mjs` makes a separate bank of five engine loops, wind and spectators. In `src/spatial.js`, each car has its own sound source. Camera distance and angle affect level, brightness and stereo position. Relative car motion changes pitch. The mix returns to the finish-line audio for the closing shot. Browsers without Web Audio use the director mix.
- The original procedural sound experiment is kept in `race.cpp`, `telemetry.mjs` and `render.mjs` for reference. It is outside the build.

## Source takes

The 33 source WAVs used during production came from nine SFX v3 generations. Duration was set to Auto and prompt influence to 30%. The two continuous sets used Loop. Numbers preserve the original take order within each set.

| Filename stem | Seconds per take | Subject |
| --- | ---: | --- |
| engine1–4 | 15 | Exhaust microphone, accelerating through gears |
| pack1–4 | 15 | Several engines racing together |
| pass1–4 | 8 | Single car passing a stationary microphone |
| onboard1–4 | 10 | Cockpit gearbox and drivetrain |
| launch1–4 | 15 | Race starts and acceleration |
| wind1–2 | 10 | Air rushing over bodywork and tire hiss |
| crowd1–3 | 15 | Open-air grandstand celebration |
| wind3–6 | 10 | Continuous wind tunnel turbulence |
| cruise1–4 | 12 | Continuous high-rev engines in top gear |
