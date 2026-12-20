# Audio design and credits

The game mixes local recordings and synthesized sources through Web Audio. The same graph renders a stereo soundtrack in an `OfflineAudioContext`. Browsers that block autoplay need a tap, click or key press to start audio. The first gesture resumes the current moment in the flight. It never restarts the countdown or plays a missed incident late.

## ElevenLabs SFX v3

SFX by elevenlabs.io. The browser SFX v3 editor produced three batches of four 3.6-second takes, with 30% prompt influence, no looping and no prompt enhancement. Cost was 432 existing credits. The exported audio came from a free account. [ElevenLabs publishing terms](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform) limit these generations to noncommercial use and require elevenlabs.io or 11.ai in the title if published. The page and movie metadata carry the attribution. Keep it in any published title as well. No external audio service is contacted during playback.

The edit script cuts the takes in `cache/audio/v3`. The processed bank is `public/audio/v3.mp3`. The sharp casing transient comes from the mechanical bank. V3 adds the surge and venting air at 18.043 s, a second cough at 18.183 s, two independently placed passenger reactions, the undercarriage rumble and tire scrub. The tire sound follows slip at each main wheel. Ground abrasion drives separate rumble and grinding voices from dissipated friction power. 

The three generation prompts follow.

> Powerful sudden turbofan compressor stall heard by a passenger through an airliner window directly beside the wing. Instant sharp metallic CRACK and deep chesty double bang, two uneven bassy combustion coughs, short metal clatter trailing into a rapidly winding down turbine whine and rushing air. Close realistic field recording with muffled cabin resonance. No voices or music.

> Inside a crowded commercial airplane cabin a few adults suddenly gasp in shock, first one sharp close intake of breath, then a few distinct distant startled yelps and frightened cries overlapping unevenly across the aisle, nervous breathing, rustling clothes and plastic seat backs creaking. Natural unpolished field recording, no words, no music, no impact sound.

> Heavy commercial passenger jet touches down on a dry concrete runway. A sharp split-second double chirp of rubber as the main tires spin up, solid deep weighty thud of the suspension struts compressing, then a coarse fast rolling tire rumble across pavement seams. Close exterior location recording, natural transients and weight, no speech or music.

## Source recordings

The following Freesound and BigSoundBank clips were published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The distributed banks contain edited excerpts.

| Artist and recording | Use |
| --- | --- |
| [Kinoton · Airliner, Jet, Interior Ambience, Idle in flight](https://freesound.org/people/Kinoton/sounds/438972/) | The A320 recording forms the stereo room bed. It is filtered and blended with the A350. See the [creator profile](https://freesound.org/people/Kinoton/). |
| [Marschal · A350-900 landing approach and gear extension](https://freesound.org/people/Marschal/sounds/787789/) | Airframe noise and gear travel |
| [Beussa · Page turned](https://freesound.org/people/Beussa/sounds/749880/) | Quiet seat-level rustling |
| [pierreluclandry · Turning a page in a book](https://freesound.org/people/pierreluclandry/sounds/840192/) | Page turn at 7.8 s |
| [mcroce · Breath](https://freesound.org/people/mcroce/sounds/234335/) | Nearest passenger's reaction |
| [nickrave · Frightened Breathing](https://freesound.org/people/nickrave/sounds/112557/) | Gasp one row forward |
| [IENBA · Crowd in panic](https://freesound.org/people/IENBA/sounds/491405/) | Staggered cabin reactions |
| [Breviceps · Small applause](https://freesound.org/people/Breviceps/sounds/462362/) and [ojosdedurazno · Light Applause](https://freesound.org/people/ojosdedurazno/sounds/391326/) | Claps on a successful stop |
| Joseph Sardin · [Splash, Big #1](https://bigsoundbank.com/splash-big-1-s1519.html) and [Sea Waves](https://bigsoundbank.com/sea-waves-s0698.html) | Water impact, spray and receding wash |

The fictional flight computer uses locally generated speech from the [Piper John model by Bryce Beattie](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/john/medium/MODEL_CARD). See [Piper voice provenance](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md). The game ships processed short speech clips. It does not bundle the speech engine or its model.

## Synthesis and timing

The pressure pulse, rotor breakup, hydraulic whine, switch and lock sounds, warning tones, emergency siren, wheel impact, tire chirps and pavement rumble use seeded synthesis. The fan sound follows the modeled 18 blades and shaft speed. Separate core tones vary with engine output. A lower, uneven beat replaces the fan after the damaged engine slows. Engine and equipment positions follow the airframe. The camera transform places the listener and controls stereo position, facing, distance and cabin filtering.

The timing of impact, compressor surge and rundown draws on [NTSB AAR-19/03, p. 35](https://www-s.ntsb.gov/investigations/AccidentReports/Reports/AAR1903.pdf#page=51). The radio-height callouts and warning chimes draw on [the 9H-EMU investigation](https://www.icao.int/sites/default/files/safety/AIG/9H-EMU_EN.pdf#page=40) and [ATSB AO-2015-107](https://www.atsb.gov.au/sites/default/files/media/5776530/ao-2015-107_final.pdf#page=19). The game uses its own tones and warning logic.

## Reproduction

The game needs only the six MP3 files under `public/audio` and the clip offsets in `src/audio/atlas.js` and `src/audio/effects.js`. Regeneration is optional. The Python tools use NumPy, SciPy, SoundFile, requests and imageio-ffmpeg. Speech generation was run separately with Python 3.12 and `piper-tts==1.9.2`. Regenerated speech can vary slightly.

1. Run `python tools/audio/acquire.py` to fetch the public CC0 recordings into the build cache. Availability depends on the source service.
2. Run `python tools/audio/voice.py --download`, then `python tools/audio/voice.py` in the speech environment.
3. Run `python tools/audio/build.py` and `python tools/audio/effects.py` in the DSP environment.
4. Run `node --test tests/audio.test.mjs` to verify cue timing, placement, state changes and PCM serialization.
5. With the local game server running, `node tools/audio/listen.mjs 159 journey` renders an audition to `cache/audio/journey.wav` through muted headless Chrome. Other scenarios include `mute`, `deck`, `crash`, `stall`, `shore` and `look`. The player sequence uses the same controls as the [flight tests](physics.md).
