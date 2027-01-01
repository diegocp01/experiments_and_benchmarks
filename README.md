# Experiments and Benchmarks

[![Tokyo Nocturne, a rainy alley lit by neon signs and paper lanterns](benchmark-preview.jpg)](tokyo/gpt-6.2-astra-ultra/index.html)

I give AI models the same visual challenge and compare what they build. Can you see the road reflected in a puddle? Does a wave break over a seawall? Can you take the wheel at 292 km/h and finish a lap of Monaco?

This is the code behind the experiments I share on [Twitter (X)](https://x.com/diegocabezas01/status/2124854982235373664?a=y3Qd27hUQHtfJOcIHJs&s=20). [See more experiments on AI Academy](https://gptaiacademy.com/ai-benchmarks#code-landscapes-3d).

## Try one without installing anything

Pick a screenshot below or open [Tokyo Nocturne](tokyo/gpt-6.2-astra-ultra/index.html) above. On the GitHub file page, click **Download raw file** and open the saved HTML in Chrome with hardware acceleration enabled. Click inside the scene to enable sound if prompted.

| [Times Square](time-square-gpt-6.3-astra/Times-Square-Lava.html) | [Afterburn](jet-gpt-6.3-astra-ultra/Afterburn.html) | [The 2026 Code Race](2026-race/index.html) |
| --- | --- | --- |
| [![Jumping across taxis over lava in Times Square](time-square-gpt-6.3-astra/readme-preview.jpg)](time-square-gpt-6.3-astra/Times-Square-Lava.html) | [![A jet climbs above a mountain valley at sunset](jet-gpt-6.3-astra-ultra/readme-preview.jpg)](jet-gpt-6.3-astra-ultra/Afterburn.html) | [![Race cars representing AI labs on the starting straight](2026-race/readme-preview.jpg)](2026-race/index.html) |
| Wait 18 seconds for the street to split. Press **Space** to jump to the next cab. | Choose **Play with sound**. Press **2** to watch the flyover from the ground. | Watch the coding leaderboard change month by month. Press **R** for results. |

## Compare two models

Start with the [tsunami benchmark](tsunami-benchmark/). Open the [GPT-6.3 Astra Max](tsunami-benchmark/gpt-6.3-astra-max/index.html) and [Opus 5.6 Max](tsunami-benchmark/opus-5.6-max/index.html) versions in separate windows. Both screenshots show about eight seconds of simulation time.

| GPT-6.3 Astra Max | Opus 5.6 Max |
| --- | --- |
| [![Wave Lab at eight seconds](tsunami-benchmark/gpt-6.3-astra-max/readme-preview.jpg)](tsunami-benchmark/gpt-6.3-astra-max/) | [![Tsunami Flume at eight seconds](tsunami-benchmark/opus-5.6-max/readme-preview.jpg)](tsunami-benchmark/opus-5.6-max/) |

Raise the seawall in each version and watch how far the water travels inland. Switch to **Section** to see the wave from the side. The models use different scales and starting conditions, so compare how each responds to the change.

## Run a project from source

Clone once, then follow the README inside the project you want to run. For example, [Monaco Grand Prix by GPT-6.3](monaco/gpt-6.3-astra-persistent/) uses Node.js 22 or later.

```sh
git clone https://github.com/diegocp01/experiments_and_benchmarks.git
cd experiments_and_benchmarks/monaco/gpt-6.3-astra-persistent
npm ci
npm run build -- --offline
npm start
```

Open [localhost:28631](http://127.0.0.1:28631/) or double-click the generated `MONACO.html` to play offline. Hold **W** when the camera drops into the cockpit. For a shorter drive, [start at the Fairmont hairpin](http://127.0.0.1:28631/?practice=hairpin) while the server is running.

[Compare the Opus 5.6 version](monaco/opus-5.6-max-ultracode/) to try the same race with WebGPU. It runs on port 5200, so you can open both versions side by side.

## Project directory

Folders with multiple versions are grouped by subject. Open a subfolder to see which model or rendering tool produced that version.

| Explore | Projects |
| --- | --- |
| Games | [Front Lawn](plant-vs-zombies-gpt-6.3-astra/) · [Monaco Grand Prix](monaco/) · [The Last Flight](flight-gpt-6.3-astra-persistent/) · [San Francisco earthquake](sf-earthquake-gpt-6.3-astra-persistent/) · [Times Square lava escape](time-square-gpt-6.3-astra/) |
| Racing and flight | [USS Enterprise · The Big E](uss-enterpise-gpt-6.3-astra/) · [2026 Code Race](2026-race/) · [F1 wind tunnel](f1-wind/) · [Afterburn](jet-gpt-6.3-astra-ultra/) · [Meridian Airport](airport-gpt-6.2-astra-ultra/) |
| Water and weather | [Three Seconds to Thunder](thunder/) · [U.S. flag in the wind](us-flag-gpt-6.3-astra-xhigh/) · [Titanic · What If](titanic-gpt-6.3-astra-persistent/) · [A sip of water (four models)](water-benchmark-1226/) · [Tsunami flumes](tsunami-benchmark/) · [Storm at sea](storm/) · [Kansas tornado](tornado/) · [Wildfire](fire/) · [Ship in a bottle](ship-bottle-gpt-6.2-astra-ultra/) |
| Light and materials | [Hello 2027 fireworks](2027/) · [Apple and water](2minutepapers/apple/) · [Sea and shore](2minutepapers/sea/) · [Whiskey and ice](ice/) · [Chocolate and strawberries](chocolate/) |
| City streets | [Tokyo](tokyo/) · [Miami](miami/) · [Under the Overpass](gta-opus-astra/) · [Procedural cities](3dcity/) · [Mercer Street subway](subway-gpt-6.2-astra-ultra/) |
| Buildings and cutaways | [Walmart Sanford Store Explorer](walmart-3d-gpt-6.3-astra/) · [Hogwarts Castle](hogwarts-gpt-6.3-astra-persistent/) · [Vesper Keep](medieval-gpt-6.3-astra-persistent/) · [Skyscraper construction](skyscraper/) · [Hospital](hospital-gpt-6.2-astra-ultra/) · [Car factory](car-gpt-6.2-astra-ultra/) · [Soccer stadium](stadium-gpt-6.2-astra-ultra/) |
| Landmarks | [Mount Rushmore](rushmore/) · [Great Sphinx](egyptian-sphinx/) · [Hollywood sign](hollywood-6.3-astra-ultra/) · [Marina Bay Sands](infinity-pool-diorama/) · [Bellagio fountains](vegas-gpt-6.3-astra-persistent/) |
| Landscapes | [Swiss Alps by train](alps/) · [Cappadocia balloons](balloons/) · [Grand Canyon](canyon-opus-5.5-max/) |

Before reusing artwork, sounds, or data, check the individual project’s credits and license notes. Some audio is for noncommercial use only.
