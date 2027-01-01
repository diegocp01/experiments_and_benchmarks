# Sound aboard Enterprise

Press **M** or use the speaker button to enable sound. The viewer starts muted. Headphones make it easier to hear a jet move across the deck as you rotate the camera. **Space** pauses the scene and sound together. Opening the ship’s log also pauses playback.

## What you hear

- The bow wave and stern wake have separate stereo positions. Ship speed changes both layers. Swells modulate the sound at the bow, and the stern wash fades more slowly as the ship stops. Wind and low machinery noise complete the background. The aircraft engines fall silent during the 1963 salute and parked aircraft inspection.
- At the [bow](http://127.0.0.1:4165/#2012/breaker), rising water triggers a separate spray sound. Steeper encounters add a lower impact. Both effects come from a single original OpenAI Sound take, trimmed, filtered and faded into two cues. The underlying sea recordings and crew voices retain their original sources.
- The A-1H blends an Air Force recording of a restored Skyraider on the ramp with a synthesized four-blade pulse and a twin-row radial engine at a representative steady cruise setting. The blades run at 945 rpm and the sound follows the nose. Park the plane to stop the engine.
- The E-1B’s paired nine-cylinder rhythms follow three-bladed propellers with a slight RPM difference. A quieter layer of the Skyraider recording provides mechanical texture. No Tracer field recording is implied.
- In the external E-2C Hawkeye view, a low hum comes from the twin turboprops. The four-blade and eight-blade variants have different pitches. Switching to the parked view silences the propellers.
- The UH-25B uses a synthesized radial engine and counter-rotating three-blade pulses. The 1986 Sea King blends an [SH-3 in Peruvian service](https://www.dvidshub.net/video/1016314/b-roll-peruvian-naval-infantry-conducts-simulated-air-assault) with five-blade pressure pulses. Both 2012 Seahawks use a [recording of HS-11 flying over Enterprise](https://www.dvidshub.net/video/147167/rappel-training). These sounds follow the aircraft, including camera distance. Rotor speeds of 318, 203 and 258 rpm are animation and sound settings. The Sea King sample was made in 2026.
- In [Driver](http://127.0.0.1:4165/#driver), the passing tractor has a synthesized three-cylinder diesel pulse, casing vibration and rolling noise. They pan with the vehicle. Revs follow the driver's speed, with an idle between movements. The rhythm takes inspiration from the [Navy's tractor data](AIRCRAFT.md#tow-tractors), with illustrative throttle and idle speeds.
- A running jet changes pitch with engine power and relative motion. Moving toward the tail brings up the exhaust. Pulling back softens high frequencies and lowers the level. Switching camera angles does not restart the engines.
- Launch includes the blast deflector, steam release, shuttle travel and acceleration. The practice round makes a mechanical release sound, whistles in flight and hits the water with a splash. The round is inert.
- Recovery includes the hook mechanism, tire chirp and touchdown. A successful trap adds the cable strike, tension and payout. A missed arrestment keeps the engines at high power. A wave-off skips touchdown sounds.
- The fictional SCRAM drill uses a bell, switch sounds and a change in machinery speed. The alarm is an artistic interpretation.

## Deck vibration and jet timbres

Five new original effects were generated with OpenAI Sound. Their seven edited cues in `assets/effects/` combine with the archival material. The chain and steel takes each yielded two cuts. A low filtered vibration follows ship speed and deck loads. The metal hits and two loose chain tails respond to catapult operation and touchdown. Those tails are panned toward the nearest row of secured aircraft beside the active station.

The jet layers are sound design approximations. The 1963 Phantom emphasizes compressor whistle, the 1986 Tomcat emphasizes lower beating tones and the 2012 Super Hornet emphasizes exhaust crackle. Each jet type has a mix and pitch profile. The three engine takes were trimmed, filtered and gain adjusted. The decoder crossfades the loop boundaries. Propeller aircraft and helicopters keep their separate sources.

## Crew voices

Select **Hear the crew** or press **M**. The default sequence plays Doug Mandell, Chad Harvey, Brian Reynolds and Dustin Beitzel. Their 2011–12 accounts remain identified by year even when exploring earlier ships. Harvey talks about pilot survival equipment at launch. Beitzel describes the arresting gear crew during final approach. A successful trap triggers a short recording of the recovery circuit. The simulator uses original archive speech throughout. The interviews are historical commentary, separate from the fictional drill.

The browser decodes the embedded MP3s on demand. Speech shares the master output and the pause clock with the ship. The effects drop to 38% during speech, or 23% at aircraft power, and recover gradually between clips. The speaker, ship, year and source fade with playback. The first visit to selected camera views can introduce a new speaker. Entering a new activity lets an active sentence finish before the next excerpt.

Press **V** to replay recordings, turn off automatic voices for an effects-only mix, or try a permitted file with **Local recording**. Fill in Speaker and Source for a local credit. The temporary file URL is released on close or source change. See the [recording log](assets/crew/README.md) for sources and timing.

## Recordings and playback

Two CC0 recordings prepared for [Afterburn](https://github.com/diegocp01/experiments_and_benchmarks/tree/main/jet-gpt-6.3-astra-ultra) supply the engine textures. [Jet Turbine Noise by qubodup](https://freesound.org/people/qubodup/sounds/205581/) is stored in `assets/turbine.bin` as mono PCM. [Takeoff by Sandermotions](https://freesound.org/people/Sandermotions/sounds/276290/) is stored in `assets/run.bin` as stereo PCM. Both are signed 16-bit recordings sampled at 24 kHz. They are illustrative recordings of jets, with no claim of a particular airframe or deployment.

Fourteen more [field recordings](assets/field/README.md) include two different Enterprise launches, an approaching jet recorded from the stern, the payout machinery, background activity on deck and in the arresting gear room, a Hawkeye and a Skyraider. Three CC0 water recordings supply the bow, wake and splash. The same sound design accompanies all eras.

The ship carries six individual boot contacts, assembled from recorded steel impacts and uniform scuffs. At heel strike the nearest listener hears a single foot, panned to the boot’s deck position. The steps fall away beyond 9 m. Two more short recordings convey the sound of metal gear when a sailor works on the deck. All follow the same pause, ducking and mute controls.

[The mixer](src/sound.js) blends the recordings with procedural sound in Web Audio. The bow reacts to the swell. A deck intersection test muffles screened sources and listening inside the hangar adds short steel reflections. Engine loops respond to throttle and relative velocity. The field recordings keep the pitch changes captured by the microphone. The payout sound begins only on a successful catch and follows the stopping jet. The [field mixer](src/field.js) splices the loops as the browser decodes them. The standalone viewer includes interview and radio excerpts and works offline. There are no synthetic voices or music.

The [crew cue sheet](assets/crew/README.md) explains how to add authorized recordings by former Enterprise crew members. When a recording plays, the viewer lowers the background mix. Empty slots stay silent.

## Underwater listening

Press **U** with sound enabled. [hydrophone.js](src/hydrophone.js) creates an original synthetic underwater mix. Four spatial sources track shaft positions. Pressure pulses and broadband turbulence follow the blade count and estimated advance in [screws.js](src/screws.js). Closing the speed slider stops the blade pulses while filtered ambience remains. The original Enterprise interviews stay on a separate speech channel. The hydrophone effect is an interpretation with no claim to reproduce a particular ship's acoustic signature.
