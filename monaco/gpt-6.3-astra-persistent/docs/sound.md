# Sound

The same stereo mixer runs in Chrome, the local single-file build and the video renderer. All runtime material is local. The browser may wait for the first click, key or tap before allowing audio. M toggles mute. A pause fades to silence. Turning the view changes the direction of competitors and terrace guests.

## How it works

Each of 22 cars has a short history of position and powertrain state. The listener receives the sound from the point where a wave travelling at 343 m/s would have originated. Changes in emission time produce Doppler pitch. Delay and level differences between the ears follow the camera's actual right vector. The six most audible engines are synthesized at a time. Lower-priority cars continue to move and feed their propagation histories.

The engine combines combustion synthesis and textures derived from field recordings. Six firing events per two crank revolutions give a fundamental firing rate of RPM divided by 20, with separate pressure tables under load and on lift. Short passages from the Australian race recording are retuned to a stationary 500 Hz base. Integrating each vehicle's crank speed and Doppler shift drives these sounds at the same speed as its synthesized V6. Upshifts open a separate short exhaust transient. A stereo reflection layer follows the speed and distance of competing cars.

Intake resonance, turbulent air, uneven combustion, overrun, ignition cuts, gear mesh, turbine spool, electric deployment, energy recovery, curb vibration, tire scrub and wall impacts follow the simulated controls and forces. City reflections use discrete returns and a four-line feedback delay network. Under the roof the early cross-wall reflections rise and decay slows. The visor transfer reduces high frequencies while bringing forward the driver's breathing.

The cockpit has separate resonances for a sharp kerb strike and the slower flex of the body, driven by loaded wheel and floor contact.

The engineer checks the actual order, gap trends, damage, energy, overlaps, flags and lap changes. Confirmation of a pass requires time to hold the place. Critical incidents and the finish take priority. Dialogue is generated speech, including the winner's pitch and duration edit. Delivery is stylized. These are game acoustics with approximate occlusion and propagation, without a full room or architectural ray tracer.

The design draws on [FIA four-stroke V6 rules](https://www.fia.com/sites/default/files/fia_2026_formula_1_technical_regulations_pu_-_issue_7_-_2024-06-11_1.pdf#page=12), [time-varying delay and Doppler](https://www.dsprelated.com/freebooks/pasp/Time_Varying_Delay_Effects.html) and [road scene auralization](https://odr.chalmers.se/server/api/core/bitstreams/818bbb45-cd07-4a97-a95a-b809e6720317/content#page=21).

## ElevenLabs Sound Effects v3

Seven takes have processed versions in the game. The mixer plays the terrace beds in stereo, locates pass-bys using the approaching cars’ sound arrival times, and sets the tunnel texture from metres travelled. The changing engine pitch still comes from each car’s simulated RPM and load. The crowd and champagne cues follow the result and ceremony clock.

| WAV stems | Role |
| --- | --- |
| terrace-3, terrace-2 | Guests and glasses during the apartment opening |
| flyby-1, flyby-3 | Two pairs below the apartment, panned across the listener |
| tunnel-2 | Reflection layer beneath the Portier tunnel roof |
| crowd-1 | Finish and podium response |
| spray-2 | Champagne release |

Sound effects generated with [ElevenLabs](https://elevenlabs.io/).

## Field recordings and voices

The local 5.88 MB `assets/sound/riviera.bin` stores mono or paired stereo stems using signed logarithmic companding at 12–24 kHz. The following CC0 recordings are cropped, filtered and level-matched. Sustained beds have equal-power crossfades.

- [Ears68, Australian race restart](https://freesound.org/people/Ears68/sounds/150338/) supplies the retuned exhaust texture and shift transients. The source is a 2012 V8 field recording. The synthesized motor sets the game's V6 firing rate.
- [mitchgardner1, Racing Lap Sounds](https://freesound.org/people/mitchgardner1/sounds/641155/) supplies distant stereo reflections recorded near Becketts at Silverstone.
- [aisselles, French Bar Ambience](https://freesound.org/people/aisselles/sounds/722659/) supplies laughter and overlapping party voices.
- [19 Football Crowd – Reaction To Goal, D.jones](https://freesound.org/people/D.jones/sounds/528799/) supplies distant stands and the rising finish cheer.
- [MLB Crowd Cheer, tylermyers1992](https://freesound.org/people/tylermyers1992/sounds/649156/) supplies close cheering and claps.
- [Restaurant ambience, MicheleFalleri](https://freesound.org/people/MicheleFalleri/sounds/578447/) supplies reception room tone and the onset of the champagne glasses.
- [Seagulls Le Conquet harbour pier, bruno.auzet](https://freesound.org/people/bruno.auzet/sounds/829207/) supplies waterfront air and birds.
- [Vehicle Helicopter Flyby Close Stereo, Nox_Sound](https://freesound.org/people/Nox_Sound/sounds/546806/) supplies the moving aircraft.

[Breathing man by hugh](https://commons.wikimedia.org/wiki/File:Breathing_man.ogg) is public domain via PDSounds. It was filtered, gated and looped for the helmet. Champagne flute modes, the combustion and chassis signals, radio interference and spatial effects were synthesized for this game.

Original English, French and Italian lines were generated offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) under Apache 2.0 via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) under MIT. The engineer uses a blend of the British George, Daniel and Lewis voice styles from the [voice library](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md). The script, processing and voice weights for each recording are in the generation tools. The game contains rendered audio only. Neither the model nor Python runs at playback.
