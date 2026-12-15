# The 2026 Code Race

![The race cars approaching the first checkpoint](readme-preview.jpg)

[Open the offline 360° replay](index.html) · [Read the scores and sources](Race-data.md)

- **Film** — 76 seconds, 2560 × 1440, 60 fps, H.264 and stereo AAC. Each chapter and checkpoint banner identifies the lab, model and rating. The December 13 leader gets a four-second closing shot.
- **Replay** — Open the HTML file in Chrome with hardware acceleration enabled. The film cameras run automatically until you drag, zoom, or select a car. Choose **Director** or press **Esc** to resume the camera cuts at the current time. Sound starts muted. The car positions follow the data in both modes.
- **Results** — Press **R** or choose **Results** to see the models and ratings for all 12 checkpoints. Select a row to jump to the result in your current camera mode. The upper banner holds the completed month's result for about three seconds, while the bottom strip follows the race. Press **H** to show or hide both.
- **Scope** — An independent CGI visualization of Arena Code/WebDev ratings. The cars use the same fictional chassis for equal visual scale. The front and rear assemblies, liveries, cockpit, track and crowds are built procedurally. The motion uses interpolated rating gaps, track curvature, steering and approximate suspension movement. OpenAI runs in pearl white and SpaceXSI in black.
- **Sound** — [ElevenLabs SFX v3](https://elevenlabs.io/) provided the AI-generated engine, gearbox, wind, tire and crowd effects. The [film mix](sound/README.md) follows each camera cut. Free orbit pans five independent engines as you drag and zoom.
- **Data** — The results cover January through December 13, 2026. [The model list](research/official/monthly.csv) and [full timeline](research/official/snapshots.csv) keep the original model identifiers.

## Rebuild

The included HTML plays offline with sound. A full rebuild requires the original road textures, HDR lighting map and audio samples, which are embedded or mixed into the replay and omitted as standalone files.

Use Node.js, Chrome and FFmpeg with libx264. Run the commands from this directory. The HTML contains the lighting, road textures, fonts, audio and the leaderboard extract.

```sh
npm ci
npm test
npm run audio
npm run build
npm run test:replay
OUT=review/new-frames npm run render
OUT=review/new-frames npm run encode
```

Choose a fresh frame directory after editing the animation. The renderer resumes an existing frame set. Set FFMPEG to your binary path if it is outside PATH. To inspect selected seconds, run `node tools/capture.mjs 0 8 43 69.6 74`.

## Credits

- Arena publishes the [WebDev race data](https://arena.ai/ai-race-2026/data) and [leaderboard archive](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset). The ratings were filtered by lab and date for this visualization.
- Poly Haven supplied CC0 lighting and materials. [Hilly Terrain 01](https://polyhaven.com/a/hilly_terrain_01) is by Greg Zaal and [Asphalt 01](https://polyhaven.com/a/asphalt_01) by Charlotte Baglioni and Dario Barresi.
- [Three.js](https://threejs.org/) and [LobeHub Icons](https://github.com/lobehub/lobe-icons) use the MIT license. The Inter and Barlow condensed fonts use SIL OFL 1.1. License notices are embedded in the HTML. The lab names and marks identify the providers.
