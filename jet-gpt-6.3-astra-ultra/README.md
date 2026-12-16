# Afterburn

![A jet climbing over a mountain valley at sunset](readme-preview.jpg)

Open **Afterburn.html** in a WebGL 2 browser and choose **Play with sound**. Start at a comfortable volume. The loudest moment comes just after the aircraft passes the end of the runway. The HTML works offline and contains all the models, textures and sound.

**Film** cuts between cameras over one 15-second take. **Flyover** stays with the person recording from the dirt, including the turn back toward the departing jet. **Runway** follows the takeoff from the rail. **Orbit** travels with the aircraft. Each automatic replay moves to the next camera. A manual orbit keeps your angle through replays.

| Control | Result |
| --- | --- |
| Drag or use one finger | Orbit the moving jet through 360° |
| Scroll or pinch | Zoom |
| Double-click | Return to the previous tracking view |
| 1 / 2 / 3 / 4 | Runway / Flyover / Orbit / Film |
| Space / R | Play or pause / replay |
| S / M | Cycle 1×, ½× and ¼× / mute or unmute |
| Timeline / left and right arrows | Seek / move 0.2 seconds |
| Comma and period | Pause and step backward or forward by 1/48 second |
| Camera icon or P | Pause and save a clean JPEG from the current angle |
| H / F | Hide controls / fullscreen when available |

For a close look at the wheels, pause Film at 4.1 seconds, then press period to step forward. For the gust, select Flyover and try ¼× from 7 seconds. With the system reduced-motion preference enabled, the shake, shutter blur and swing back toward the aircraft are subdued or omitted.

## References and approach

[Norio’s post and Japanese prompt](https://x.com/norio/status/2132064425373016086) use a wet residential lane, a human-height camera, warm lights against a cooler evening sky, worn surfaces and small everyday objects. The author described adding the aircraft and crows later. A [follow-up about the roughness of the road](https://x.com/norio/status/2132067831357509796) informed the balance here between intact pavement, damp patches, seams and worn paint. The most useful idea was to give the viewer familiar objects at eye level before asking them to look up.

In [Jet Sound effects by @Sahil_favourites](https://www.youtube.com/shorts/fCFx_a2DJAs), the oncoming aircraft is framed between people. The camera chases the aircraft overhead, then falls back toward the witnesses as grit hits the recorder. The delay between the pass and the dirty air shapes the Flyover shot. This edition uses a new mix of field recordings and synthesis. It contains no excerpt from either reference video.

### A reusable direction for the shot

> Stand among photographers beside a puddled runway at sunset. Follow a single unarmed demonstration jet from the first lift of its nose wheel into a shallow climb. Catch the changing reflections in the water, then see the jet approach between the spectators. Let the lens lag as it crosses overhead. The microphone overloads briefly, the image shudders and the operator drops the camera toward the crowd. Give each observer a different recovery. Hold long enough to see grass bend, a loose hat tumble and dirt settle before finding the jet in the distance.

## What drives the movement

- The 240 Hz simulation in `src/flight.js` integrates a fictional aircraft's acceleration from lift, drag, thrust, weight and ground contact. The pitch and bank targets are choreographed. The tyres compress and keep spinning after they unload. Wing flex and pilot movement have separate damped responses. See NASA’s [forces in a climb](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/forces-in-a-climb/) for the basic force balance.
- In this take the front wheel clears at 4.108 s and the main wheels at 4.792 s. The aircraft crosses the end camera at 7.029 s. The modeled sound cue reaches it at 7.128 s and the turbulent air starts arriving at 8.157 s. A short bass hit gives the pass a cinematic thump. The sound design combines engine noise and simulated microphone overload. The jet stays below the speed of sound.
- `src/response.js` calculates sound travel time, Doppler shift and the later gust at each location. The low frequencies of the stereo recordings drive the handheld camera and the observers. `src/body.js` solves each pose from shoe and hand contacts. Shifting weight, eyelids, clothing, hair and straps respond at different speeds.
- `src/obstacles.js` follows the five closest witnesses and camera gear. Dust, straw and gravel react to local airflow. The four recovery steps stir up dust at the landing foot. The airborne hat and tipping bottle have separate collision and drag models.
- In `src/haze.js`, shorter paths through the dust use fewer samples during playback. The renderer combines light from neighbouring rays at similar depths to keep the outlines of people and props clear. The camera button and film renders both use the longer integration for stills and motion exposures.
- `src/camera.js`, `src/lens.js` and `src/optics.js` handle focus lag, rolling shutter, depth blur, heat refraction and film response. The interactive view uses HDR buffers and reprojected shutter blur. The rendered films also sample the moving scene multiple times inside every exposure.

The location, jet and crowd are original CG. The geography is rescaled. Reflections, wake transport, character movement and the camera response are approximations for storytelling. This scene has no validated aerodynamic, human exposure or fluid-dynamics model. The close spectator positions are fictional staging.

## Running the project

Download [Afterburn.html](Afterburn.html) using GitHub’s **Download raw file** button and open it locally. No installation is required. You can also run `npm start` in this directory and visit [localhost](http://127.0.0.1:4179/).

The HTML includes the textures, terrain and mixed audio needed for playback. Rebuilding the HTML and running the physics tests require the original `assets/` directory, which is omitted from this repository. See [CREDITS.md](CREDITS.md) for the sources.
