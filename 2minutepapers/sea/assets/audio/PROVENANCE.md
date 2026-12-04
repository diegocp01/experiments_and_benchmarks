# Coastal ambience

Generated through the user's ElevenLabs web account on 2026-10-31 (local time), using **Sound Effects v3**, 30-second duration, looping enabled, prompt influence 30%, prompt enhancement off. Three successful generations, 1,200 credits each; each produced four variations. Variation #1 from each is bundled here. Downloaded with the MP3 export control (the UI labels it 44.1 kHz; inspect the actual files for encoded sample rate).

- `ruins-surf.mp3`: original `Realistic_stereo_fie_#1-1793493109743.mp3`.
- `house-surf.mp3`: original `Lifelike_stereo_loca_#1-1793493195170.mp3`.
- `sea-wind.mp3`: original `Natural_stereo_field_#1-1793493257429.mp3`.

These are AI-generated environmental recordings, not recordings captured at a real location. Files are served locally; playback never contacts ElevenLabs. Source account plan and applicable ElevenLabs usage terms govern reuse; this file does not assert a separate license.

## Ruins prompt

Realistic stereo field recording at coastal limestone ruins: rolling ocean surf breaking on nearby rocks, foamy water fizzing and bubbling as it recedes through stone crevices, with distant waves and soft sea wind around the listener. Natural irregular swells, close splashes, spacious outdoor depth. Continuous seamless ambience, no music, voices or birds, no microphone wind rumble.

## House prompt

Lifelike stereo location recording beside a flooded seaside house. Close clear water sloshes across a stone terrace and laps against walls, little gurgles and trickles with a soft sheltered echo. Outside, irregular ocean waves break and wash back over rocks, with gentle sea breeze through open doorways. Natural spacious near and far detail, continuous looping ambience. No music, speech, birds, alarms, distortion or microphone rumble.

## Wind prompt

Natural stereo field recording of gentle coastal wind moving around an open rocky shoreline. Soft broad airy breeze, subtle irregular gusts, delicate air moving past stone edges, wide outdoor space. Clean realistic environmental wind with a protected microphone, not static, no low frequency buffeting, no whistling tone. Quiet steady continuous seamless loop. Wind only, no water, no music, no voices, no birds, no traffic.

## Playback

`ambience.js` preserves both stereo channels, overlaps the start/end of each file by 1.5 seconds using equal-power fades, and loops the resulting buffer. Scene layers crossfade over roughly two seconds. The wind starts seven seconds into its loop so it does not repeat in lockstep with the water. Camera movement gently changes stereo balance and high-frequency distance filtering. This is environmental ambience, not an exact per-wave physical audio model.
