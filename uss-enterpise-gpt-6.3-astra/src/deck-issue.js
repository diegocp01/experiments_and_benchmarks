// Clothing cues from the 1963, 1986 and 2012 Big E cruise books.
// Billet and watch, not just year, affect the clothing on a busy deck.
import * as T from 'three';

const navy = [0x2f425b, 0x374760, 0x364357, 0x454e65];
const denim = [0x424c5b, 0x374052, 0x4f5765, 0x3c434e];
const navyBlue = [0x353d4a, 0x3a414f, 0x414753, 0x384153, 0x3a3c43];

export function issue(year, billet, seed) {
  const shooting = billet === 'CAT';
  const officer =
    shooting || (billet === 'DIR' && (year === 1986 ? seed === 94 || seed % 3 === 0 : seed % 5 === 0));
  const modern = year === 2012;
  const khaki = year !== 1963 && officer;
  const camo =
    modern &&
    !khaki &&
    (['PC', 'DRIVER', 'V2'].includes(billet) ||
      (['FLY', 'FUEL', 'ORD', 'DIR'].includes(billet) && seed % 3 !== 0));
  const pants =
    billet === 'AIR'
      ? 0x535744
      : khaki
        ? shooting
          ? 0xb8a68b
          : 0x998c75
        : camo
          ? 0x595647
          : modern
            ? navyBlue[seed % navyBlue.length]
            : (year === 1963 ? navy : denim)[seed % 4];
  const gloves =
    modern && (shooting || (['ORD', 'V2'].includes(billet) && seed % 2 === 1))
      ? 'dark'
      : year !== 1963 && ['FLY', 'PC'].includes(billet)
        ? 'tan'
        : 'natural';
  // Plain denim and service khakis lack the side bellows pockets.
  const cargo = camo || (modern && (shooting || billet === 'AIR'));
  return { pants, gloves, cargo, cut: camo ? (seed % 17) + 1 : 0 };
}

// Four inks. Each elongated stroke has a twisted midline, a soft shoulder,
// pointed tips and wandering lobes. Draw all copies across the tile edges.
// The cut moves between workers, trouser legs, pocket panels and flaps.
export function woodland() {
  const n = 1024;
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = n;
  const ctx = cloth.getContext('2d', { alpha: false });
  let seed = 65032;
  const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  ctx.fillStyle = '#525335';
  ctx.fillRect(0, 0, n, n);
  function spray(x, y, rx, ry, angle, color) {
    const shape = new Path2D(),
      knots = [],
      a = r() * 9,
      b = r() * 6,
      c = r() * 5;
    const steps = 48;
    for (let i = 0; i < steps; i++) {
      const theta = (Math.PI * 2 * i) / steps;
      const v = Math.sin(theta),
        u = Math.cos(theta);
      const rad =
        0.96 +
        0.18 * Math.cos(4 * theta + b) +
        0.099 * Math.sin(7 * theta + c) +
        0.065 * Math.cos(theta * 13 + a) +
        0.15 * (r() - 0.5);
      knots.push([
        rx * u * (0.84 + 0.16 * rad),
        ry * (v * rad + 0.38 * Math.sin(4.9 * u + a) + 0.23 * Math.cos(7 * u + c)),
      ]);
    }
    const mid = ([x, y], [u, v]) => [(x + u) / 2, (y + v) / 2];
    shape.moveTo(...mid(knots.at(-1), knots[0]));
    for (const [i, k] of knots.entries()) shape.quadraticCurveTo(...k, ...mid(k, knots[(i + 1) % steps]));
    shape.closePath();
    ctx.fillStyle = color;
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const end = rx * 1.13 + ry * 2;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const u = x + n * i,
          v = y + n * j;
        if (u < -end || u > n + end || v < -end || v > n + end) continue;
        ctx.setTransform(ca, sa, -sa, ca, u, v);
        ctx.fill(shape);
      }
  }
  function fields(color, count, base, length, width) {
    for (let i = 0; i < count; i++) {
      const x = r() * n,
        y = r() * n,
        a = (r() - 0.5) * 1.36;
      const rx = base + r() * length,
        ry = (0.67 + 0.72 * r()) * width;
      spray(x, y, rx, ry, a, color);
      if (r() < 0.69)
        spray(
          x + (r() - 0.5) * rx * 1.4,
          y + ry * (r() > 0.5 ? 1 : -1),
          rx * 0.56,
          ry * 0.45,
          a + 0.47 * (r() - 0.5),
          color,
        );
      if (r() < 0.33) spray(x + (r() - 0.5) * rx * 1.88, y + ry * 1.65, rx * 0.18, ry * 0.19, a, color);
    }
  }
  fields('#84775b', 24, 50, 111, 46);
  fields('#514031', 27, 60, 103, 55);
  fields('#494f32', 15, 39, 120, 54);
  fields('#23231f', 27, 41, 107, 19);
  fields('#302d26', 11, 28, 42, 8);
  const tex = new T.CanvasTexture(cloth);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = 'Flight deck · woodland cloth';
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
