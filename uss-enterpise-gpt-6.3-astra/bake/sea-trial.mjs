import { frames, waterRow } from '../src/sections.js';
import fs from 'node:fs';
const path = '.qa/trialGPU/';
fs.mkdirSync(path, { recursive: true });
fs.writeFileSync(
  path + 'stations.json',
  JSON.stringify(frames.map((row) => [row[waterRow][2], row[waterRow][0]])),
);
fs.copyFileSync('bake/trial.py', path + 'trial.py');
