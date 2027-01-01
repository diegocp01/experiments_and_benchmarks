// Deck identification numbers use chamfered naval block lettering. Keeping
// these as outlines means the ink does not inherit the resolution of a
// twenty-metre skin texture. Grid units are 1/12 of the painted cap height.
import * as T from 'three';

// Multiple contours cut counters out of the solid letter.
const shapes = {
  0: '20 60 82 8a 6c 2c 0a 02 / 32 52 63 69 5a 3a 29 23',
  1: '40 60 6c 4c 43 24 21',
  2: '02 20 60 82 85 2a 8a 8c 0c 09 65 63 52 32 23 24 04',
  3: '00 60 82 85 76 87 8a 6c 0c 0a 5a 69 68 57 37 35 55 64 63 52 02',
  4: '50 70 77 87 89 79 7c 5c 59 09 07 / 57 53 27',
  5: '00 80 82 22 25 65 87 8a 6c 2c 0a 09 29 3a 5a 69 68 57 07',
  6: '20 60 82 83 63 52 32 23 25 65 87 8a 6c 2c 0a 02 / 27 57 68 69 5a 3a 29',
  7: '00 80 82 4c 2c 62 22 24 04',
  8: '20 60 82 85 76 87 8a 6c 2c 0a 07 16 05 02 / 23 32 52 63 64 55 35 24 / 28 37 57 68 69 5a 3a 29',
  9: '20 60 82 8a 6c 2c 0a 09 29 3a 5a 69 67 27 05 02 / 32 52 63 65 35 24 23',
  A: '30 50 8c 6c 59 39 2c 0c / 43 57 37',
  B: '00 60 82 85 76 87 8a 6c 0c / 22 52 63 64 55 25 / 27 57 68 69 5a 2a',
  C: '20 60 82 84 64 63 52 32 23 29 3a 5a 69 68 88 8a 6c 2c 0a 02',
  D: '00 60 82 8a 6c 0c / 22 52 63 69 5a 2a',
  E: '00 80 82 22 25 65 67 27 2a 8a 8c 0c',
  F: '00 80 82 22 25 65 67 27 2c 0c',
  G: '20 60 82 84 64 63 52 32 23 29 3a 5a 69 67 47 45 85 8a 6c 2c 0a 02',
  H: '00 20 25 65 60 80 8c 6c 67 27 2c 0c',
  I: '10 70 72 52 5a 7a 7c 1c 1a 3a 32 12',
  J: '30 80 8a 6c 2c 0a 08 28 29 3a 5a 69 62 32',
  K: '00 20 25 60 80 36 8c 6c 27 2c 0c',
  L: '00 20 2a 8a 8c 0c',
  M: '00 20 45 60 80 8c 6c 65 49 25 2c 0c',
  N: '00 20 67 60 80 8c 6c 25 2c 0c',
  O: '20 60 82 8a 6c 2c 0a 02 / 32 52 63 69 5a 3a 29 23',
  P: '00 60 82 85 67 27 2c 0c / 22 52 63 64 55 25',
  Q: '20 60 82 89 7a 8c 6c 5b 2b 09 02 / 32 52 63 68 57 37 49 39 28 23',
  R: '00 60 82 85 67 57 8c 6c 37 27 2c 0c / 22 52 63 64 55 25',
  S: '20 60 82 83 63 52 32 23 24 35 65 87 8a 6c 2c 0a 09 29 3a 5a 69 68 57 27 05 02',
  T: '00 80 82 52 5c 3c 32 02',
  U: '00 20 29 3a 5a 69 60 80 8a 6c 2c 0a',
  V: '00 20 49 60 80 5c 3c',
  W: '00 20 28 43 68 60 80 8c 6c 47 2c 0c',
  X: '00 20 44 60 80 56 8c 6c 48 2c 0c 36',
  Y: '00 20 45 60 80 57 5c 3c 37',
  Z: '00 80 82 2a 8a 8c 0c 0a 62 02',
  '-': '15 75 77 17',
  '/': '60 80 2c 0c',
  '.': '3a 5a 5c 3c',
  '+': '15 35 33 53 55 75 77 57 59 39 37 17',
  '#': '06 40 86 4c',
  '>': '00 86 0c 09 56 03',
  '*': '',
};
const keys = Object.keys(shapes);
const n = 128,
  cols = 8,
  rows = 6;
const width = cols * n,
  height = rows * n;
let texture;
export function glyphContours(c) {
  if (c === '*')
    return [
      Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 0.385 : 1,
          a = (i * Math.PI) / 5;
        return [4 + 4 * Math.sin(a) * r, 6 - 6 * Math.cos(a) * r];
      }),
    ];
  return shapes[c].split(' / ').map((p) => p.split(' ').map((t) => [parseInt(t[0], 16), parseInt(t[1], 16)]));
}
export function legends() {
  if (texture) return texture;
  const sdf = new Uint8Array(width * height);
  // Evaluate the exact distance to polygon segments once, including holes.
  // The distance field improves edge definition on the nose and tail codes
  // when one screen pixel represents a fraction of a millimetre.
  for (const [j, c] of keys.entries()) {
    const edges = [];
    for (const points of glyphContours(c)) {
      let [ax, ay] = points.at(-1);
      for (const [x, y] of points) {
        const dx = x - ax,
          dy = y - ay;
        edges.push({ x: ax, y: ay, dx, dy, inv: 1 / (dx * dx + dy * dy), slope: dx / dy });
        ax = x;
        ay = y;
      }
    }
    const start = n * ((j % cols) + Math.floor(j / cols) * width);
    for (let iy = 0; iy < n; iy++)
      for (let ix = 0; ix < n; ix++) {
        const x = 4 + (ix + 0.5 - 64) / 9,
          y = 6 + (iy + 0.5 - 64) / 9;
        let d2 = 1,
          inside = false;
        for (let k = 0; k < edges.length; k++) {
          const a = edges[k],
            u = x - a.x,
            v = y - a.y;
          if (v < 0 !== v < a.dy && u < v * a.slope) inside = !inside;
          const t = Math.min(1, Math.max(0, (u * a.dx + v * a.dy) * a.inv));
          const vx = u - t * a.dx,
            vy = v - t * a.dy;
          d2 = Math.min(d2, vx * vx + vy * vy);
        }
        sdf[start + iy * width + ix] = Math.round(127.5 + (inside ? 127.5 : -127.5) * Math.sqrt(d2));
      }
  }
  texture = new T.DataTexture(sdf, width, height, T.RedFormat);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.name = 'Chamfered stencil outlines';
  texture.needsUpdate = true;
  return texture;
}
export function stencil(batch, word, point, tint = 0x19212b, nx = 5, ny = 7) {
  for (let i = 0; i < word.length; i++) {
    // Reserve the final transparent cell for word spacing. The projected
    // grids on opposite sides then remain exact physical mirror images.
    const id = word[i] === ' ' ? cols * rows - 1 : keys.indexOf(word[i]);
    if (id < 0) throw Error('Unknown aircraft stencil ' + word[i]);
    // This UV range addresses lettering, separate from the skin texture.
    const col = (id % cols) * n,
      row = Math.floor(id / cols) * n;
    batch.grid(
      nx,
      ny,
      (u, v) => point((i + u) / word.length, v),
      tint,
      (u, v) => [4096 + (2048 * (col + 19 + 90 * u)) / width, 2048 + (2048 * (row + 7 + 114 * v)) / height],
    );
  }
}

// A small, independent batch for curved painted markings on hard surfaces.
// The same outline atlas serves both the large squadron codes and their
// smallest data plates. Mesh normals follow the receiving surface.
let appliedInk;
export function paintedMarks() {
  const xyz = [],
    coords = [],
    colors = [],
    faces = [];
  const batch = {
    grid(nx, ny, point, tint, uv) {
      const start = xyz.length / 3;
      const rgb = new T.Color(tint);
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const u = i / nx,
            v = j / ny;
          xyz.push(...point(u, v));
          const [x, y] = uv(u, v);
          coords.push(x / 2048 - 2, y / 2048 - 1);
          colors.push(rgb.r, rgb.g, rgb.b);
          if (i && j) {
            const a = start + j * (nx + 1) + i;
            faces.push(a - nx - 2, a - nx - 1, a, a - nx - 2, a, a - 1);
          }
        }
      }
    },
  };
  return {
    print(text, point, ink = 0xdddcd0, nx = 5, ny = 6) {
      stencil(batch, text, point, ink, nx, ny);
    },
    finish(group, title = 'Painted markings') {
      if (!appliedInk) {
        appliedInk = new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.779,
          metalness: 0.065,
          side: T.DoubleSide,
          alphaMap: legends(),
          alphaTest: 0.48,
          polygonOffset: true,
          polygonOffsetFactor: -0.48,
          polygonOffsetUnits: -0.4,
        });
        appliedInk.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <alphamap_fragment>',
            `
            float sd=texture2D(alphaMap,vAlphaMapUv).r;
            // Short stencil bridges and fine weathering stay below
            // the resolution of the wider aircraft cameras.
            float fw=length(fwidth(vAlphaMapUv));
            float p=1.-smoothstep(.002,.015,fw);
            float speck=fract(sin(dot(floor(vAlphaMapUv*vec2(1972.,1751.)),vec2(49.247,15.673)))*3843.4114);
            diffuseColor.a=sd+.036*(1.-p)-.047*p*speck;
            diffuseColor.rgb*=.91+.129*p*(speck-.5);
          `,
          );
        };
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
      g.setIndex(faces);
      g.computeVertexNormals();
      const paint = new T.Mesh(g, appliedInk);
      paint.name = title;
      paint.receiveShadow = true;
      group.add(paint);
    },
  };
}
