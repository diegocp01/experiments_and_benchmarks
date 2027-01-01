import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Batch } from './kit.js';
import { wornEnamel } from './paint.js';
import { paintedMarks } from './stencils.js';

// Only round solid castings. Thin plates and stamped panels retain crisp edges.
const hex = new T.CylinderGeometry(1, 1, 1, 6);
export class Metalwork extends Batch {
  rounded(col, x, y, z, w, h, d, r, rx = 0, ry = 0, rz = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, 0.49 * Math.min(w, h, d)));
    this.part(g, col, x, y, z, 1, 1, 1, rx, ry, rz);
  }
  stud(sign, x, y, z, r, body = 0xb8bab3, turn = 0) {
    this.cyl(0x414441, x + sign * 0.056 * r, y, z, r * 1.38, r * 0.16, 0, Math.PI / 2);
    this.cyl(0x858786, x + sign * 0.19 * r, y, z, r * 1.26, r * 0.15, 0, Math.PI / 2);
    this.part(hex, body, x + sign * 0.481 * r, y, z, r, r * 0.49, r, turn, 0, Math.PI / 2);
    this.cyl(0x4f504a, x + sign * 0.74 * r, y, z, 0.49 * r, r * 0.06, 0, Math.PI / 2);
    this.cyl(0x999994, x + sign * 0.792 * r, y, z, 0.425 * r, r * 0.065, 0, Math.PI / 2);
  }
  plaque(sign, x, y, z, w, h, lines, light = false) {
    this.box(0x3f4040, x, y, z, 0.0012, h, w);
    this.box(light ? 0xb6b8ae : 0x222621, x + sign * 0.00069, y, z, 0.00033, h * 0.935, w * 0.981);
    const dye = light ? 0x2b2f34 : 0xb8b8aa;
    const ink = (this.letters ??= paintedMarks());
    const spacing = (h * 0.867) / lines.length;
    lines.forEach((line, k) => {
      const size = Math.min(0.825 * spacing, (0.79 * w) / (0.84 * line.length + 1));
      ink.print(
        line,
        (u, v) => [
          x + sign * 0.00094,
          y + spacing * ((lines.length - 1) * 0.5 - k) + size * (0.5 - v),
          z + (0.5 - u) * sign * size * 0.816 * line.length,
        ],
        dye,
        1,
        1,
      );
    });
    for (const s of [-1, 1]) {
      const r = Math.min(w * 0.024, h * 0.056);
      this.cyl(0x868884, x + sign * 0.00093, y, z + s * (w * 0.47 - r), r, 0.00072, 0, Math.PI / 2);
    }
  }
  finish(group, opts) {
    if (this.letters) this.letters.finish(group, 'Equipment plates');
    return wornEnamel(super.finish(group, opts));
  }
}
