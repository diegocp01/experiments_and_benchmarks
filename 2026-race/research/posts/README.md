# AI Race 2026 sources

![The race cars approaching the first checkpoint](../../readme-preview.jpg)

[Arena's race page](https://arena.ai/ai-race-2026/) includes a [WebDev series](https://arena.ai/ai-race-2026/_nuxt/BLOZ0G4-.js) labelled “Arena rating.” The local copy in `code.js` has a calendar of 142 releases, ending Dec 7 UTC. Run `python3 extract.py` to extract the five selected labs' 669 ratings and a last-published snapshot for each month. Dates in this directory are UTC. Each record links to its release index. The race series labels Google DeepMind as Google and [SpaceXSI](https://x.ai/build) as SpaceXAI. Meta first appears on Apr 22.

[The methodology](https://arena.ai/leaderboard/methodology) fits a Bradley–Terry model to users’ comparisons. Scores are Elo-style. They can change with each publication. The [WebDev leaderboard](https://arena.ai/leaderboard/code/webdev) compares web app builds, a separate benchmark from Agent Arena’s Coding Index.

## December timeline

- On Dec 9, [Arena launched its 2026 retrospective](https://x.com/arena/status/2130718696167653698). [Its US lab thread](https://x.com/arena/status/2130823375933317629) concerns Agent Arena. [Arena’s video discussion](https://www.youtube.com/watch?v=Bv6rpXXABTU&t=495s) also covers coding.
- On Dec 11, after the retrospective’s data cutoff, [Arena added GPT-6.3 Astra](https://arena.ai/company/leaderboard-changelog). [Its WebDev announcement](https://x.com/arena/status/2131473765905363080) and [follow-up](https://x.com/arena/status/2131473768925348061) record GPT-6.3 Astra (Max) at 1,829 versus Claude Opus 5.5 (Max) at 1,817.
- On Dec 13, the [live board](https://arena.ai/leaderboard/code/webdev) showed 1,951 and 1,818 respectively. The December result is provisional. The raw race files in this directory preserve the Dec 7 cutoff.

The X posts were read through public mirrors of [the launch](https://www.nitter.cf/arena/status/2130718696167653698), [lab overview](https://nitter.gq/arena/status/2130823375933317629) and [WebDev results](https://www.nitter.cf/arena/status/2131473765905363080). Arena’s race page also links to its [September WebDev announcement](https://x.com/arena/status/2096290434700247250).
