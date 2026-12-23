/** Bakes crowd animation (per gender: loops of skinning matrices for the reduced crowd skeleton) from the shared clip library. Runs once at load. */
import { Pose, Rig, World, N } from './rig';
/** clip rows: name without gender prefix, window in seconds, loop cross-fade */
type W = [name: string, a: number, b: number];
export const CLIP = { sitA: 0, sitB: 1, standA: 2, standB: 3, standC: 4, film: 5, clap: 6, wave: 7, cheer: 8, pump: 9, drink: 10, talk: 11, text: 12, rail: 13, listen: 14, jump: 15 } as const;
export const NCLIP = 16;
const TABLE: Record<'m' | 'f', W[]> = {
  m: [['sit_chair_idle_neutral_01', 2, 12], ['sit_chair_idle_neutral_02', 3, 13], ['idle_neutral_01', 0.4, 10.6], ['idle_neutral_04', 4, 14], ['idle_waiting_01', 6, 16], ['take_picture', 2.0, 3.5], ['claphands_01', 1.6, 5.2], ['wave_02', 1.4, 4.8], ['cheer_04', 1.4, 5.2], ['cheer_05', 1.2, 5.0], ['drink_drinking', 3, 13], ['gestic_talk_relaxed_01', 4, 14], ['cell_phone_textmessage', 5, 13], ['sit_table_idle_neutral_01', 5, 13], ['gestic_listen_relaxed_01', 5, 14], ['cheer_01', 6, 11]],
  f: [['sit_chair_idle_neutral_01', 2, 12], ['sit_chair_idle_neutral_02', 3, 13], ['idle_neutral_01', 0.6, 10.6], ['idle_neutral_04', 4, 14], ['idle_waiting_01', 6, 16], ['take_picture', 2.0, 4.6], ['claphands_01', 3, 7], ['wave_02', 2, 6.5], ['cheer_04', 1.4, 5.2], ['cheer_05', 1.4, 5.2], ['drink_drinking', 1.5, 9.5], ['gestic_talk_relaxed_01', 4, 14], ['cell_phone_textmessage', 5, 13], ['sit_table_idle_neutral_01', 5, 13], ['gestic_listen_relaxed_01', 5, 14], ['cheer_02', 5, 10]],
};
export interface CrowdBake { data: Float32Array; /** per gender*NCLIP+clip: start (vec4 index), frames, fps, 0 */ rows: Float32Array }
export function bakeCrowdClips(rig: Rig, bones: string[], fps = 20): CrowdBake {
  const ids = bones.map((b) => rig.idx['Bip01 ' + b] ?? rig.idx[b]); ids.forEach((v, i) => { if (v === undefined) throw new Error('crowd bone ' + bones[i]); }); const NB = bones.length;
  const rows = new Float32Array(2 * NCLIP * 4), chunks: Float32Array[] = []; let start = 0; const P = new Pose(), Q = new Pose(), Wd = new World(), M = new Float32Array(N * 16);
  (['m', 'f'] as const).forEach((g, gi) => TABLE[g].forEach(([name, a, b], ci) => {
    const c = rig.clips[g + '_' + name]; if (!c) throw new Error('crowd clip ' + g + '_' + name); b = Math.min(b, c.dur); const X = Math.min(0.8, (b - a) * 0.3), L = b - a - X, n = Math.max(2, Math.round(L * fps)), out = new Float32Array(n * NB * 12);
    for (let f = 0; f < n; f++) {
      const t = (f / n) * L; rig.sample(c, a + X + t, P, g); const u = (t - (L - X)) / X; if (u > 0) { rig.sample(c, a + t - (L - X), Q, g); rig.blend(P, Q, u * u * (3 - 2 * u)); }
      rig.fk(P, Wd); rig.skinMatrices(Wd, g, M);
      for (let k = 0; k < NB; k++) { const m = ids[k] * 16, o = (f * NB + k) * 12; for (let r = 0; r < 3; r++) { out[o + r * 4] = M[m + r]; out[o + r * 4 + 1] = M[m + 4 + r]; out[o + r * 4 + 2] = M[m + 8 + r]; out[o + r * 4 + 3] = M[m + 12 + r]; } }
    }
    rows.set([start, n, fps, 0], (gi * NCLIP + ci) * 4); chunks.push(out); start += n * NB * 3;
  }));
  const data = new Float32Array(start * 4); let o = 0; for (const c of chunks) { data.set(c, o); o += c.length; } return { data, rows };
}
