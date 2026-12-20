# THE LAST FLIGHT · SFX by elevenlabs.io

![A passenger’s view of the burning engine above San Francisco Bay](readme-preview.jpg)

Fly a damaged aircraft toward San Francisco International Airport. After the 18-second introduction, you control the approach and landing.

## Run locally

Run `npm ci` and `npm start` in this folder, then open [the game in Chrome](http://localhost:28630/?unpacked). The `unpacked` option uses the standard textures included here. Click or drag to enable sound.

Run `npm run build` to create `output/THE LAST FLIGHT.html` for offline play. The original package scripts for testing and capture require development files omitted from this release.

## Controls

Look around by dragging. Scroll or pinch to zoom. Double-click or double-tap to recenter. The flying controls become available at the cockpit handoff.

| Key | Action |
| --- | --- |
| ↑ and ↓ | Raise or lower the pitch trim. It stays where you leave it. |
| ← and → | Bank in flight, steer during rollout |
| W and S | Increase or reduce the surviving engine's thrust lever |
| G and F | Toggle gear and landing flaps |
| Space | Hold wheel brakes |
| C | Switch between cockpit and chase views |
| R | Retry from the cockpit |
| P, H and M | Pause, hide the interface or mute |
 
On touch devices the left pad controls bank and pitch, plus and minus move the throttle, and the three right-hand buttons control gear, flaps and brakes. The upper strip reports airspeed, height above ground, vertical speed in feet per minute, selected flight-path trim, lever position and magnetic ground track. On the ground it reports speed, roll distance and runway remaining.

No automatic descent, runway capture, flare or brake command runs after handoff. The aircraft retains stability damping and keyboard-friendly pitch and roll control. An unattended flight passes the airport. The two parallel runways are available. The [simulation notes](references/physics.md) include a sample flight and the limits of the model. This is a fictional game.

## Sources and limitations

Read the [art and geography references](CREDITS.md), [flight model](references/physics.md), [aircraft](references/aircraft.md), [cabin](references/cabin.md) and [sound credits](references/audio.md). People, the airframe and environmental motion are animated approximations. Water loads and structural damage are simplified. Urban geometry and traffic are partly procedural.

The local audio includes original ElevenLabs SFX v3 generations, synthesized layers, processed speech and CC0 recordings. The ElevenLabs sounds were generated on a free plan and are restricted to noncommercial use. Include **elevenlabs.io** in the title if sharing under the [publishing terms](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform). Retain the [shore imagery credits](CREDITS.md) if sharing the game or footage.
