"""Recreate the 2026 five-lab Code/WebDev extracts. Requires Python 3.9+."""
import csv
import datetime as dt
import json
import math
from pathlib import Path
import re
from collections import defaultdict

base = Path(__file__).resolve().parent
slugs = ['openai', 'meta', 'google', 'xai', 'anthropic']
display_names = {
    'openai': 'OpenAI', 'meta': 'Meta', 'google': 'Google DeepMind',
    'xai': 'SpaceXAI', 'anthropic': 'Anthropic'
}

# Read only the data literals. No third-party JavaScript is evaluated.
data = (base / 'race-code.js').read_text()
assert 'board:`code`,unit:`Arena rating`' in data
milliseconds = json.loads(re.search(r'releases:(\[.*?\]),models', data).group(1))
times = [dt.datetime.fromtimestamp(t / 1000, dt.timezone.utc)
         .isoformat(timespec="milliseconds").replace("+00:00", "Z") for t in milliseconds]
models = re.search(r'models:`([^`]*)`', data).group(1).split(',')
series = re.findall(r'\{slug:`([^`]*)`,name:`([^`]*)`,country:`[^`]*`,points:(\[\[.*?\]\])\}', data)

# Preserve the original model identifier and add a readable broadcast label.
labels = {
    'claude-opus-4-5-20251101-thinking-32k': 'Claude Opus 4.5 (Thinking 32K)',
    'claude-opus-4-6': 'Claude Opus 4.6',
    'claude-opus-4-6-thinking': 'Claude Opus 4.6 (Thinking)',
    'claude-opus-4-7': 'Claude Opus 4.7',
    'claude-opus-4-7-thinking': 'Claude Opus 4.7 (Thinking)',
    'claude-fable-5': 'Claude Fable 5',
    'claude-opus-5-high': 'Claude Opus 5 (High)',
    'claude-opus-5-max': 'Claude Opus 5 (Max)',
    'claude-fable-5.1-max': 'Claude Fable 5.1 (Max)',
    'claude-opus-5.5-max': 'Claude Opus 5.5 (Max)',
    'gpt-5.2-high': 'GPT-5.2 (High)',
    'gpt-5.4-high (codex-harness)': 'GPT-5.4 (High, Codex Harness)',
    'gpt-5.5-high (codex-harness)': 'GPT-5.5 (High, Codex Harness)',
    'gpt-5.5-xhigh (codex-harness)': 'GPT-5.5 (xHigh, Codex Harness)',
    'gpt-5.6-sol-xhigh (codex-harness)': 'GPT-5.6 Sol (xHigh, Codex Harness)',
    'gpt-6-astra-max': 'GPT-6 Astra (Max)',
    'muse-spark': 'Muse Spark',
    'muse-spark-1.1': 'Muse Spark 1.1',
    'muse-spark-1.2 (xHigh)': 'Muse Spark 1.2 (xHigh)',
    'muse-spark-1.3 (xHigh)': 'Muse Spark 1.3 (xHigh)',
    'muse-spark-1.3-max': 'Muse Spark 1.3 (Max)',
    'gemini-3-pro': 'Gemini 3 Pro',
    'gemini-3.1-pro-preview': 'Gemini 3.1 Pro Preview',
    'gemini-3.5-flash': 'Gemini 3.5 Flash',
    'gemini-3.5-flash-medium': 'Gemini 3.5 Flash (Medium)',
    'gemini-3.6-flash': 'Gemini 3.6 Flash',
    'gemini-3.6-flash-high': 'Gemini 3.6 Flash (High)',
    'gemini-3.7-flash-high': 'Gemini 3.7 Flash (High)',
    'gemini-4-argon-high': 'Gemini 4 Argon (High)',
    'grok-4-1-fast-reasoning': 'Grok 4.1 Fast Reasoning',
    'grok-4.20-beta-0309-reasoning': 'Grok 4.20 Beta 0309 Reasoning',
    'grok-4.3': 'Grok 4.3',
    'grok-4.5': 'Grok 4.5',
    'grok-4.6-high': 'Grok 4.6 (High)',
    'grok-4.7-xhigh': 'Grok 4.7 (xHigh)',
}

def entry(model, rating, **metadata):
    return dict(model=labels.get(model, model), score=math.floor(rating + 0.5),
                rating=rating, rawModel=model, **metadata)

by_time = defaultdict(dict)
for slug, name, points in series:
    key = 'xai' if slug == 'spacexai' else slug
    if key in slugs:
        for index, rating, model in json.loads(points):
            by_time[times[index]][key] = entry(models[model], rating)

def snapshot(time, values, source):
    assert len(values) == (5 if time[:10] >= '2026-04-22' else 4)
    labs = {key:values.get(key) for key in slugs}
    for lab in values.values():
        lab['rank'] = 1 + sum(other['rating'] > lab['rating'] for other in values.values())
    return dict(date=time[:10], time=time, source=source, labs=labs)

records = [snapshot(time, values, 'arena-race') for time, values in sorted(by_time.items())]
assert len(records) == 141 and records[-1]['date'] == '2026-12-07'

# The campaign chart stops before the end of December. Continue with Arena's
# published data, preserving the source and provisional status of the Dec 11 update.
archive = defaultdict(dict)
with (base / 'december-archive.csv').open() as handle:
    for row in csv.DictReader(handle):
        archive[row['date']][row['organization']] = entry(row['model_name'], float(row['rating']))
for date, values in sorted(archive.items()):
    records.append(snapshot(date, values, 'arena-archive'))

initial = {key: dict(value, asOf="2026-12-10") for key,value in archive["2026-12-10"].items()}
initial['openai'] = entry('GPT-6.3 Astra (Max)', 1829, asOf="2026-12-11", autoEval=True)
records.append(snapshot('2026-12-11', initial, 'arena-autoeval'))
current = {
    'openai': entry('GPT-6.3 Astra (Max)', 1951),
    'anthropic': entry('Claude Opus 5.5 (Max)', 1818),
    'google': entry('Gemini 4 Carbon (High)', 1759),
    'meta': entry('Muse Wonder Full (Max)', 1722),
    'xai': entry('Grok 4.7 (xHigh)', 1640)
}
records.append(snapshot('2026-12-13', current, 'arena-live'))

monthly = list({record['date'][:7]: record for record in records}.values())
assert len(monthly) == 12 and all(m['labs']['anthropic']['rank'] == 1 for m in monthly[:-1])
assert monthly[-1]['labs']['openai']['rank'] == 1
assert len([m for m in monthly if not m['labs']['meta']]) == 3
assert all(a["time"] < b["time"] for a,b in zip(records, records[1:]))
for filename, dataset in [('snapshots', records), ('monthly', monthly)]:
    (base / (filename + '.json')).write_text(json.dumps(dataset,indent=2) + '\n')
    with (base / (filename + '.csv')).open('w', newline='') as handle:
        writer = csv.writer(handle)
        writer.writerow(['date_utc','lab','rank_in_race','model','display_score','arena_rating','source','original_model_name'])
        for record in dataset:
            for key, lab in sorted(record['labs'].items(), key=lambda item: (item[1] or {}).get('rank',99)):
                lab = lab or {}
                writer.writerow([record['time'], display_names[key], lab.get('rank'), lab.get('model'), lab.get('score'),
                                 lab.get('rating'), record['source'], lab.get('rawModel')])
print(f'{len(monthly)} checkpoints from {len(records)} published observations.')
