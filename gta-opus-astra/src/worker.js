// Sculpts characters off the main thread (SDF evaluation + surface nets are CPU heavy).
import { buildPerson, buildDog } from './body.js';

self.onmessage = e => {
  const { id, kind, spec } = e.data;
  try {
    const out = kind === 'dog' ? buildDog(spec) : buildPerson(spec);
    const transfer = [];
    for (const r of Object.values(out.regions)) for (const k of ['pos', 'nor', 'uv', 'si', 'sw', 'idx']) if (r[k]) transfer.push(r[k].buffer);
    self.postMessage({ id, out }, transfer);
  } catch (err) {
    self.postMessage({ id, error: String((err && err.stack) || err) });
  }
};
