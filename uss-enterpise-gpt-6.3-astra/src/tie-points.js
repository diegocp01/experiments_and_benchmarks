import { cats, edge } from './plan.js';
// Shared grid for baked distant sockets, detailed castings, cut-outs and
// the actual anchor points for securing aircraft. The position of a row
// is computed once to avoid phase errors in the stagger.
export const anchors = [];
export const cols = 26,
  rows = 109,
  pixels = new Uint8Array(cols * rows);
for (let j = 0; j < rows; j++)
  for (let i = 0; i < cols; i++) {
    const x = -45 + (i + 0.5 * (j % 2)) * 3.05,
      z = -158 + (j - 4) * 3.05;
    if (x <= edge(z, -1) + 0.19 || x >= edge(z, 1) - 0.19) continue;
    if (
      cats.some(([a, b, u, v]) => {
        const d = z - b,
          dx = Math.abs(x - a - (d * (a - u)) / (b - v));
        return d <= 18 && z >= (v === -158 ? -169.65 : v) && (dx < 0.91 || (d > 12.35 && dx < 6.48));
      })
    )
      continue;
    pixels[j * cols + i] = 255;
    anchors.push([x, z]);
  }
