# Sound

Engines, tyres, wind, scrapes, gearbox and helicopters are computed live by the game's own C++ synthesiser. Room and tunnel echoes come from a ray tracer run on this project's own geometry (`assets-src/audio/ir`).

## Recordings from Wikimedia Commons

| File | Author | Licence | Source |
|---|---|---|---|
| F1_Race_Crowd_Applause_Air_Horns.wav | WebbFilmsUK | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:F1-Race-Crowd-Applause-Air-Horns.wav |
| WWS_FootballAustriavs.Sweden.ogg | Work With Sounds / Torsten Nilsson | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:WWS_FootballAustriavs.Sweden.ogg |
| Restaurant_ambience.ogg | stephan | Public domain  | https://commons.wikimedia.org/wiki/File:Restaurant_ambience.ogg |
| Gull_1.ogg | avphillips | Public domain  | https://commons.wikimedia.org/wiki/File:Gull_1.ogg |
| Gull_2.ogg | avphillips | Public domain  | https://commons.wikimedia.org/wiki/File:Gull_2.ogg |
| XC707075_European_Herring_Gull_Larus_argentatus.mp3 | Sonothèque ADVL | CC0 http://creativecommons.org/publicdomain/zero/1.0/deed.en | https://commons.wikimedia.org/wiki/File:XC707075_-_European_Herring_Gull_-_Larus_argentatus.mp3 |
| WWS_Foghorn.ogg | Work With Sounds / Torsten Nilsson | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:WWS_Foghorn.ogg |
| WWS_IcebreakerKunashipssiren.ogg | Work With Sounds / Museum of Municipal Engineering | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:WWS_IcebreakerKunashipssiren.ogg |
| Fog_signal_Bremerhaven.ogg | Tvabutzku1234 | CC0 http://creativecommons.org/publicdomain/zero/1.0/deed.en | https://commons.wikimedia.org/wiki/File:Fog_signal_Bremerhaven.ogg |
| Applause_2.ogg | RHumphries | CC BY 3.0 https://creativecommons.org/licenses/by/3.0 | https://commons.wikimedia.org/wiki/File:Applause-2.ogg |
| 277021_sandermotions_applause_2.wav | Sandermotions | CC0 http://creativecommons.org/publicdomain/zero/1.0/deed.en | https://commons.wikimedia.org/wiki/File:277021_sandermotions_applause-2.wav |
| Sound_Effects_Applause_after_a_concert.ogg | Amada44 | CC0 http://creativecommons.org/publicdomain/zero/1.0/deed.en | https://commons.wikimedia.org/wiki/File:Sound_Effects_-_Applause_after_a_concert.ogg |
| Clapping_hurray.ogg | starlite | Public domain  | https://commons.wikimedia.org/wiki/File:Clapping_hurray.ogg |
| Applause_i.ogg | thore | Public domain  | https://commons.wikimedia.org/wiki/File:Applause_i.ogg |
| Slow_starting_applause.ogg | stephan | Public domain  | https://commons.wikimedia.org/wiki/File:Slow_starting_applause.ogg |
| Thomas_Bresson_Applaudissements.mp3 | Thomas Bresson | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:Thomas_Bresson_-_Applaudissements.mp3 |
| Helicopter_over_a_lake.ogg | ezwa | Public domain  | https://commons.wikimedia.org/wiki/File:Helicopter_over_a_lake.ogg |
| Klang_des_Rennens_durch_den_Tunnel_20250621_C1425.wav | PantheraLeo1359531 | CC BY 4.0 https://creativecommons.org/licenses/by/4.0 | https://commons.wikimedia.org/wiki/File:Klang_des_Rennens_durch_den_Tunnel_20250621_C1425.wav |

The recordings are cut, looped, filtered and mixed.

## Speech

The engineer, the guests and the announcer are synthetic voices, made on this Mac with Qwen3-TTS (Apache-2.0, `mlx-community/Qwen3-TTS-12Hz-1.7B`). No real person was imitated. Whisper large-v3-turbo was used to check that the lines can be understood; it is not part of the game.

## ElevenLabs sound effects

Effects made with the ElevenLabs sound effects model v3 in the project owner's account (list: `assets-src/audio/elevenlabs`). **Credit: sound effects by elevenlabs.io.** ElevenLabs' own sound effect pages (for example https://elevenlabs.io/sound-effects/commercial, read 23 December 2026) call the effects royalty free and usable in commercial projects; the free plan requires the credit to elevenlabs.io, paid plans do not. The formal terms of service were not read, and which plan the account has was not checked. The crash, contact, debris and scraping sounds are layered from these takes by `assets-src/audio/ambience/crash.py`.
