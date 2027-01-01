// Display coordinates in each local airframe, inferred from the visible
// underside. The Crusader pendant uses a center pin behind the nose gear.
export const launchLugs = {
  RF8: { z: -1.388, x: 0, y: 0.813, offset: 0.736 },
  F8: { z: -1.388, x: 0, y: 0.813, offset: 0.736 },
  F4: { z: -0.625, x: 1.368, y: 1.231, offset: -0.79 },
  A5: { z: -1.24, x: 1.071, y: 1.111, offset: -0.79 },
  A4: { z: -0.541, x: 0.951, y: 1.223, offset: -0.79 },
};
export function attachment(b, type) {
  const lug = launchLugs[type];
  if (!lug) return;
  const { x, y, z } = lug;
  for (const f of x ? [-1, 1] : [0]) {
    const p = (w, h, d) => [f * x + w, y + h, z + d];
    for (const s of [-1, 1]) {
      b.tube(p(0.051 * s, 0, 0), p(0.051 * s, 0.24, 0.08), 0.024, 0x9ba2a3, 0.032, 12);
      b.tube(p(0.051 * s, 0.03, 0.012), p(0.051 * s, 0.241, -0.082), 0.024, 0xc9c8c4, 0.034, 12);
      b.tube(p(0.05 * s, 0, 0), p(0.068 * s, 0, 0), 0.036, 0x6f7475, 0.036, 12);
    }
    b.tube(p(-0.065, 0, 0), p(0.065, 0, 0), 0.023, 0x54585c, 0.023, 16);
  }
}
