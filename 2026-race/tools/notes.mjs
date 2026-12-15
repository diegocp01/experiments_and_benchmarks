import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync('research/official/monthly.json','utf8'))
const ids=['anthropic','openai','google','meta','xai']
const rows=data.map(({date,labs},i)=>{
 const values=ids.map(id=>labs[id]),winner=values.find(v=>v?.rank===1)
 const cells=values.map(v=>v?(v.rank===1?'**'+v.score+'**':v.score):'—')
 return '| '+date.slice(5)+' | '+cells.join(' | ')+' | '+winner.model+' |'
})
fs.writeFileSync('Race-data.md',`# The 2026 Code Race

The five cars follow each lab’s highest-rated model on [Code Arena’s overall WebDev leaderboard](https://arena.ai/leaderboard/code/webdev). Anthropic took the first eleven checkpoints. OpenAI led on December 13 by 133 points. December is still in progress.

| Date in 2026 (UTC) | Anthropic | OpenAI | Google DeepMind | Meta | SpaceXSI | Highest-rated model |
|---|---:|---:|---:|---:|---:|---|
${rows.join('\n')}

- Each row uses the last available publication in the month, through December 13. Blank entries mean the lab had no score. Meta joined on April 22. Arena calls the Grok lab SpaceXAI, and the car uses [SpaceXSI](https://x.ai/build).
- Arena fits [Bradley–Terry ratings](https://arena.ai/leaderboard/methodology) from pairwise votes. Larger values mean users preferred that model more often. The film rounds to whole points for display. A small lead can fall within the uncertainty of the estimates.
- Each checkpoint puts the highest rating first. Every point of difference represents 8.2 cm on the track, using the underlying ratings. The cars move smoothly between selected observations. The dates and ratings are recorded values. The driving lines, camera movement and elapsed race time are cinematic choices.
- [All checkpoint models and scores](research/official/monthly.csv) · [All 145 dated observations](research/official/snapshots.csv) · [Source notes and exact URLs](research/official/README.md)

## From the race archive to December 13

- [Arena’s December 9 post](https://x.com/arena/status/2130718696167653698) introduces the [2026 race](https://arena.ai/ai-race-2026/data). Its Code/WebDev series runs through December 7. The film also shows OpenAI moving ahead during July and September before Anthropic retakes the lead.
- [Arena’s published archive](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) fills December 8 and 10. The figures are selected and rounded under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Arena’s December 11 post](https://x.com/arena/status/2131473765905363080) reported GPT-6.3 Astra (Max) at 1,829. The provisional checkpoint update pairs that result with the other four labs’ December 10 ratings.
- On December 13, the updated leaderboard showed [GPT-6.3 Astra (Max)](https://arena.ai/leaderboard/code/webdev/models/gpt-6.3-astra-max-4tlc) at 1,951 and [Claude Opus 5.5 (Max)](https://arena.ai/leaderboard/code/webdev/models/claude-opus-5.5-max-7pga) at 1,818. Live scores can change.
`)
