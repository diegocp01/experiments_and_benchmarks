# USS Enterprise crew recordings

Choose **Hear the crew** or press **M** in the simulator. The four interview voices play over the 3D scene. **V** opens individual replay controls, **Play all voices** and **Automatic voices**. The entire mix works offline.

## Source log

These are original recordings made in 2011 and 2012. No words were synthesized, rearranged, or written for the simulation. Each file is one continuous excerpt. Edits consist of trimming, filtering, level matching and short edge fades. The radio operator is unidentified. No recording implies that these sailors participated in the simulator or that a call occurred during the specific maneuver shown.

| File | Voice and subject | Source and approximate cut |
| --- | --- | --- |
| `red-sea.mp3` | Doug Mandell on crossing the Red Sea | [Defense Media Activity, 28 Nov 2012](https://www.dvidshub.net/video/191902/po3-doug-mandell-lafayette-la) 00:37.135–00:43.075 |
| `survival.mp3` | Chad Harvey on survival equipment for pilots | [MC3 Jared King, Navy Production, 19 Apr 2012](https://www.dvidshub.net/video/144275/petty-officer-3rd-class-chad-harvey-version-1) 00:10.015–00:16.075 |
| `final-voyage.mp3` | Brian Reynolds on telling Enterprise’s story | [Defense Media Activity, Navy Production, 23 May 2012](https://www.dvidshub.net/video/144942/mass-communication-specialist-seaman-ryan-reynolds) 00:23.458–00:29.360 |
| `teamwork.mp3` | Airman Dustin Beitzel on the teamwork behind aircraft recovery | [All Hands Update, 20 Jun 2011](https://www.dvidshub.net/video/118670/all-hands-update-uss-enterpriese-engine-room) 00:34.45–00:38.35 |
| `aboard.mp3` | Chad Harvey introduces himself | [MC3 Jared King, Navy Production, 19 Apr 2012](https://www.dvidshub.net/video/144275/petty-officer-3rd-class-chad-harvey-version-1) 00:04.070–00:09.925 |
| `recovery-radio.mp3` | Unidentified arresting gear operator, recorded radio traffic | [All Hands Update, 20 Jun 2011](https://www.dvidshub.net/video/118670/all-hands-update-uss-enterpriese-engine-room) 00:45.84–00:48.15 |
| `service.mp3` | Chad Harvey on serving his country | [MC3 Jacob Galito, Navy Production, 19 Apr 2012](https://www.dvidshub.net/video/144276/petty-officer-3rd-class-chad-harvey-version-2) 00:32.36–00:39.55 |

Reynolds says his first name is Brian in his introduction. A [second Navy release](https://www.dvidshub.net/video/144434/enterprise-hometown-heroes-mcsn-brian-reynolds) corroborates that spelling. The raw interview catalog title drops the initial B.

DVIDS labels these source recordings public domain. See its [use notice](https://www.dvidshub.net/about/copyright), including privacy, publicity and endorsement terms. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.

## Original veteran performances

The optional scripted cues below are separate from the seven historical excerpts. Obtain permission for the specific scenes and distribution, and ask how the speaker prefers to be credited. Keep documentary interviews separate from simulated radio calls and fictional drills.

Place a short original WAV or MP3 at any of these filenames. Use one extension per cue. Run `npm run build` from the project root to embed the recordings for offline playback. Only named files below are embedded. Reload the page and enable sound. Leave a slot empty to keep it silent.

| Base name | When the clip starts | Suggested duration |
| --- | --- | --- |
| `spin` | Launch selected, engine running up | 2 seconds |
| `fire` | Catapult begins to move | 2 seconds |
| `ready` | Practice drop available | 3 seconds |
| `away` | Inert practice bomb released | 2 seconds |
| `approach` | Night approach begins | 4 seconds |
| `down` | Tailhook selected | 2 seconds |
| `trapped` | Aircraft stopped on deck | 4 seconds |
| `bolter` | Missed arrestment | 3 seconds |
| `trip` | Simulated reactor shutdown | 4 seconds |
| `hold` | Flight operations suspended | 3 seconds |
| `stable` | Speed reduction ordered | 4 seconds |
| `flag` | 1963 salute | 10 seconds |

For example, the first recording would be `assets/crew/spin.wav`. A new recorded cue supersedes any previous clip. Returning to the ship stops playback.
