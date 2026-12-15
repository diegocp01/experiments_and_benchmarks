# Arena Code / WebDev • January–December 13, 2026

![The race cars approaching the first checkpoint](../../readme-preview.jpg)

Each checkpoint uses the last available observation in that UTC month. December is partial. Ranks compare the five selected labs using their highest-rated models. Ratings are Arena’s Bradley–Terry scores, often called Elo. Display scores round to whole points, with half points rounded up. A lead by point estimate can fall inside the uncertainty of the ratings.

- **January through December 7** — [Arena’s 2026 race](https://arena.ai/ai-race-2026/data) supplies 141 observations for these labs in its [Code/WebDev data](https://arena.ai/ai-race-2026/_nuxt/BLOZ0G4-.js). Meta first appears on April 22. Earlier blank entries mean unranked. The race chart takes precedence over the archive where model coverage or rounding differs.
- **December 8 and 10** — [Arena’s leaderboard archive](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/tree/59bcb8bdf6ece76553766e8d78e5008db9c636e9/webdev), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The extract uses the highest rating per lab and published date in the WebDev full split, overall category.
- **December 11** — [Arena announced 1,829](https://x.com/arena/status/2131473765905363080) for GPT-6.3 Astra (Max). This [provisional AutoEval](https://arena.ai/leaderboard/code/webdev?autoevalScroll=gpt-6.3-astra-max-4tlc) used the December 10 field for the other labs.
- **December 13** — [Arena’s live overall WebDev board](https://arena.ai/leaderboard/code/webdev) showed [OpenAI 1,951](https://arena.ai/leaderboard/code/webdev/models/gpt-6.3-astra-max-4tlc) after 1,576 votes, [Anthropic 1,818](https://arena.ai/leaderboard/code/webdev/models/claude-opus-5.5-max-7pga), [Google 1,759](https://arena.ai/leaderboard/code/webdev/models/gemini-4-carbon-high-pzpi), [Meta 1,722](https://arena.ai/leaderboard/code/webdev/models/muse-wonder-full-max-pcc0) and [SpaceXAI 1,640](https://arena.ai/leaderboard/code/webdev/models/grok-4.7-xhigh-5vjb). Live pages can change.

Run `python3 build.py` to recreate `monthly` and `snapshots` in JSON and CSV. The script preserves Arena’s original model IDs alongside readable labels. It reads the saved chart and December archive extract, then adds the two dated releases above.
