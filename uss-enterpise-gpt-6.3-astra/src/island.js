/**
 * The two silhouettes of Enterprise. Local origin is at the center of the
 * pedestal, on the flight deck. Coordinates in meters, bow along -Z.
 */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const steel = 0x949da2,
  haze = 0xa8afb1,
  salt = 0xc9cdcb,
  lip = 0x737e85;
const deck = 0x4a5257,
  recess = 0x32393c,
  black = 0x212427,
  white = 0xe7e6de;
const PI = Math.PI,
  tau = 2 * PI,
  sides = [-1, 1];
const v = (x, y, z) => new T.Vector3(x, y, z);
const up = v(0, 1, 0);

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Hull numbers cut from squared naval block characters rather than a system font.
function stencil(ctx, text, x, y, scale) {
  const glyphs = {
    6: 'M18 7V3L15 0H3L0 3V23L3 26H15L18 23V13L15 10H5V5H13V7ZM5 15H13V21H5Z',
    5: 'M0 0H18V5H5V10H15L18 13V23L15 26H3L0 23V19H5V21H13V15H0Z',
    E: 'M0 0H18V5H6V10H15V15H6V21H18V26H0Z',
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const letter of text) {
    const path = new Path2D(glyphs[letter]);
    ctx.save();
    ctx.translate(1, 1.1);
    ctx.fillStyle = '#172022';
    ctx.fill(path, 'evenodd');
    ctx.restore();
    ctx.fillStyle = '#f1f1e6';
    ctx.fill(path, 'evenodd');
    ctx.translate(21, 0);
  }
  ctx.restore();
}

function steelPlate(ctx, w, h, random) {
  ctx.fillStyle = '#9ca5aa';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 166) {
    for (let y = 0; y < h; y += 128) {
      ctx.fillStyle = 'rgba(240,242,241,' + random() * 0.06 + ')';
      ctx.fillRect(x, y, 165, 127);
      ctx.strokeStyle = 'rgba(45,52,59,.26)';
      ctx.strokeRect(x, y, 166, 128);
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = random() * w,
      y = random() * h,
      h1 = random() * 160;
    ctx.fillStyle = 'rgba(46,43,42,' + random() * 0.055 + ')';
    ctx.fillRect(x, y, random() * 4, h1);
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(17,25,33,.54)');
  g.addColorStop(0.28, 'rgba(17,25,33,0)');
  g.addColorStop(0.9, 'rgba(35,33,29,0)');
  g.addColorStop(1, 'rgba(35,33,29,.15)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function wallTexture(side, random, late) {
  return paint(2048, 800, (c, w, h) => {
    steelPlate(c, w, h, random);
    c.textAlign = 'center';
    if (side === 0 || side === 2) {
      stencil(c, '65', side === 0 ? 923 : 289, 121, 21);
    } else if (side === 3 && late) {
      stencil(c, 'E', 276, 64, 17);
      c.fillStyle = '#ededdf';
      c.font = '900 74px Arial';
      for (let i = 0; i < 3; i++) c.fillText('BIG'[i], 208, 109 + i * 75);
    } else if (side === 1) {
      c.fillStyle = '#eeeeda';
      c.font = late ? '900 83px Arial' : '900 150px Arial';
      c.textAlign = 'center';
      for (const [i, line] of ['USS', 'ENTERPRISE', late ? 'CVN  65' : 'CVN-65'].entries())
        c.fillText(line, late ? 531 : 1244, late ? 146 + i * 91 : 161 + i * 188, late ? 558 : 1140);
    }
    const a = c.getImageData(0, 0, w, h);
    for (let i = 0; i < a.data.length; i += 4) {
      const q = (random() - 0.5) * 13;
      for (let j = 0; j < 3; j++) a.data[i + j] += q;
    }
    c.putImageData(a, 0, 0);
  });
}

function warningTexture() {
  return paint(768, 384, (c, w, h) => {
    c.fillStyle = '#121719';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#d6a647';
    c.font = '700 110px monospace';
    c.textAlign = 'center';
    for (const [i, line] of ['BEWARE OF JET', 'BLAST PROPS', 'AND ROTORS'].entries())
      c.fillText(line, w / 2, 110 + i * 119, 697);
  });
}

function ensign(fox = false) {
  const map = paint(1024, 540, (ctx, w, h) => {
    ctx.fillStyle = '#ecece2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ac2531';
    if (fox) {
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
      ctx.fill();
      return;
    }
    for (let i = 0; i < 13; i += 2) ctx.fillRect(0, (i * h) / 13, w, h / 13);
    ctx.fillStyle = '#233654';
    ctx.fillRect(0, 0, w * 0.4, (7 * h) / 13);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < (i % 2 ? 5 : 6); j++) {
        const x = ((j * 2 + 1 + (i % 2)) * w) / 30,
          y = ((i + 1) * h * 7) / 130;
        ctx.beginPath();
        for (let k = 0; k < 10; k++)
          ctx.lineTo(x + Math.sin((k * PI) / 5) * (k % 2 ? 5 : 12), y - Math.cos((k * PI) / 5) * (k % 2 ? 5 : 12));
        ctx.fill();
      }
  });
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.52, 1.85, 80, 28),
    new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.93 }),
  );
  const { position, uv } = mesh.geometry.attributes;
  mesh.userData.wave = (t) => {
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        b = uv.getY(i) - 0.5;
      const angle = 10 * u - 7.4 * t + 1.25 * b;
      position.setXYZ(
        i,
        u * (0.24 + 0.29 * Math.sin(angle) + 0.12 * Math.sin(angle * 1.94 + 0.8 * b) + 0.17 * Math.sin(t * 1.5)),
        b * 1.85 - u * (0.4 + 0.12 * Math.cos(angle) + 0.08 * Math.sin(t * 3.4)),
        3.38 * u + 0.08 * u * Math.sin(angle),
      );
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  mesh.userData.wave(0);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Assemble single-material batches. Bake paint, minor surface variation and
 * soft contact darkening into vertex colours. Keep rotating antennae separate. */
function weld(root) {
  const parts = new Map(),
    inv = new T.Matrix4(),
    transform = new T.Matrix4();
  root.updateWorldMatrix(true, true);
  inv.copy(root.matrixWorld).invert();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material,
      g = o.geometry.clone();
    transform.multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(transform);
    if (m.vertexColors) {
      const tint = o.userData.tint;
      const p = g.attributes.position,
        n = g.attributes.normal;
      const color = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const f = (0.94 + 0.06 * n.getY(i)) * Math.min(1, 0.57 + Math.max(0, p.getY(i)) * 0.23);
        color[i * 3] = tint.r * f;
        color[i * 3 + 1] = tint.g * f;
        color[i * 3 + 2] = tint.b * f;
      }
      g.setAttribute('color', new T.BufferAttribute(color, 3));
    }
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m).push(g);
  });
  root.clear();
  for (const [m, gs] of parts) {
    const geom = mergeGeometries(gs, false);
    const mesh = new T.Mesh(geom, m);
    mesh.receiveShadow = true;
    mesh.castShadow = !m.map;
    root.add(mesh);
  }
  return root;
}

export function makeIsland(early = false, late = true) {
  let seed = 0x6b6973;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const root = new T.Group(),
    ship = new T.Group();
  root.name = early ? 'Original SCANFAR island' : 'Post-refit island';
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.16, roughness: 0.64 });
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.44,
    roughness: 0.18,
    emissive: 0x88220d,
    emissiveIntensity: 0,
  });
  const bulbs = new T.MeshStandardMaterial({ color: 0xffd497, emissive: 0xffbc65, emissiveIntensity: 0 });
  const tubeLights = new T.MeshStandardMaterial({ color: 0xe0ded2, emissive: 0xffedbb, emissiveIntensity: 0 });
  const beacon = new T.MeshStandardMaterial({ color: 0xe83322, emissive: 0xff1c0b, emissiveIntensity: 0 });
  const portLight = beacon.clone();
  const lens = new T.MeshStandardMaterial({ color: 0x1ac4a5, emissive: 0x14ffb5, emissiveIntensity: 0 });
  const boxGeo = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 24, 16),
    tiny = new T.SphereGeometry(1, 8, 6);
  const tubes = new Map(),
    ant = [];
  const cube = (o, x, y, z, w, h, d, color, mat = metal) => part(o, boxGeo, x, y, z, w, h, d, color, mat);
  const ball = (o, x, y, z, r, color, mat = metal) =>
    part(o, r > 0.22 ? sphere : tiny, x, y, z, r, r, r, color, mat);
  function part(parent, geo, x, y, z, w, h, d, color, material = metal) {
    const mesh = new T.Mesh(geo, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    if (material.vertexColors) mesh.userData.tint = new T.Color(color).multiplyScalar(0.93 + random() * 0.13);
    parent.add(mesh);
    return mesh;
  }
  function group(o, x = 0, y = 0, z = 0, rot = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    o.add(g);
    return g;
  }
  function panel(o, x, y, z, w, h, map) {
    return part(
      o,
      new T.PlaneGeometry(),
      x,
      y,
      z,
      w,
      h,
      1,
      white,
      new T.MeshStandardMaterial({ map, roughness: 0.72 }),
    );
  }
  function post(o, x, y, z, r, h, color, n = 12, top = 1) {
    const key = n + ':' + top;
    if (!tubes.has(key)) tubes.set(key, new T.CylinderGeometry(top, 1, 1, n));
    return part(o, tubes.get(key), x, y, z, r, h, r, color);
  }
  function strut(o, a, b, r, color, n = r < 0.045 ? 5 : 8) {
    const A = v(...a),
      B = v(...b),
      c = A.clone().lerp(B, 0.5);
    const mesh = post(o, c.x, c.y, c.z, r, A.distanceTo(B), color, n);
    mesh.quaternion.setFromUnitVectors(up, B.sub(A).normalize());
    return mesh;
  }
  function rail(o, x, y, z, len, height = 0.97) {
    const n = Math.ceil(len / 1.45);
    for (let i = 0; i <= n; i++) post(o, x + len * (i / n - 0.5), y + height / 2, z, 0.028, height, haze, 6);
    for (const a of [0.38, 0.66, 1]) cube(o, x, y + a * height, z, len, 0.035 * a + 0.01, 0.032, haze);
    cube(o, x, y + 0.06, z, len, 0.12, 0.035, lip);
  }
  function ladder(o, x, y, z, h) {
    for (const s of sides) {
      post(o, x + s * 0.25, y + h / 2, z, 0.03, h, steel, 8);
      for (let k = 0.23; k < h; k += 0.88) cube(o, x + s * 0.25, y + k, z - 0.07, 0.05, 0.045, 0.16, lip);
    }
    for (let k = 0.14; k < h; k += 0.29) cube(o, x, y + k, z, 0.5, 0.031, 0.042, salt);
  }
  function platform(o, x, y, z, w, d, rails = true) {
    const g = group(o, x, y, z);
    cube(g, 0, -0.105, 0, w, 0.21, d, steel);
    cube(g, 0, 0.003, 0, w - 0.055, 0.023, d - 0.055, deck);
    for (const s of sides) {
      cube(g, 0, -0.215, s * (d / 2 - 0.11), w, 0.09, 0.13, lip);
      if (rails) {
        rail(g, 0, 0, s * (d / 2 - 0.04), w - 0.09);
        rail(group(g, 0, 0, 0, PI / 2), 0, 0, s * (w / 2 - 0.04), d - 0.09);
      }
    }
    return g;
  }
  function vent(o, x, y, z, w, h) {
    cube(o, x, y, z, w + 0.15, h + 0.15, 0.08, lip);
    cube(o, x, y, z + 0.05, w, h, 0.035, recess);
    for (let i = 0.03; i < h; i += 0.105)
      cube(o, x, y - h / 2 + i, z + 0.104, w, 0.044, 0.12, haze).rotation.x = 0.27;
    for (let i = 0.6; i < w; i += 0.65) cube(o, x - w / 2 + i, y, z + 0.13, 0.04, h, 0.05, lip);
  }
  function hatch(o, x, y, z) {
    cube(o, x, y + 1, z, 1.05, 2.02, 0.065, deck);
    cube(o, x, y + 1, z + 0.034, 0.95, 1.93, 0.082, steel);
    cube(o, x, y + 2.1, z + 0.06, 1.17, 0.08, 0.33, haze);
    for (const s of sides)
      for (let i = 0; i < 3; i++) cube(o, x + s * 0.49, y + 0.32 + i * 0.66, z + 0.1, 0.19, 0.08, 0.08, lip);
    strut(o, [x, y + 1.52, z + 0.087], [x, y + 1.52, z + 0.135], 0.19, haze, 20);
    strut(o, [x, y + 1.52, z + 0.13], [x, y + 1.52, z + 0.16], 0.145, recess, 20);
    cube(o, x + 0.25, y + 0.93, z + 0.18, 0.29, 0.046, 0.045, salt);
    cube(o, x, y + 1.18, z + 0.079, 0.3, 0.08, 0.03, 0xaa543a);
  }

  // Deckhouse. Catwalks, framing and conduits are visible under the overhang.
  cube(ship, 0, 3.52, 0, 10.96, 7.04, 10.96, steel);
  cube(ship, 0, 0.19, 0, 11.12, 0.38, 11.12, deck);
  cube(ship, 0, 6.85, 0, 19.31, 0.32, 19.31, lip);
  cube(ship, 0, 7.08, 0, 19.4, 0.28, 19.4, haze);
  const faces = [];
  for (let i = 0; i < 4; i++) {
    // port, forward, starboard, aft
    const g = group(ship, 0, 0, 0, -PI / 2 - (i * PI) / 2);
    faces.push(g);
    for (let a = -5; a <= 5; a += 1.25) {
      cube(g, a, 6.55, 7.5, 0.11, 0.37, 4.02, lip);
      cube(g, a, 6.36, 7.49, 0.23, 0.062, 4.04, haze);
      if (a === 5) strut(g, [a, 5.04, 5.39], [a * 1.8, 6.6, 9.04], 0.24, lip);
    }
    for (let j = 0; j < 4; j++) {
      cube(g, 0, 6.57, 6.1 + j * 0.96, 18.98, 0.16, 0.075, deck);
      post(g, -5.12 + 0.124 * j, 3.38, 5.58, 0.046, 6.06, j === 2 ? lip : haze, 8);
      cube(g, 0, 5.94 - j * 0.13, 5.54, 10.96, 0.046, 0.08, salt);
    }
    if (early && i % 2 === 0) {
      const map = paint(1024, 684, (c, w, h) => {
        steelPlate(c, w, h, random);
        stencil(c, '65', 72, 43, 22);
      });
      panel(g, 0, 3.33, 5.501, 8.92, 5.85, map);
      ladder(g, -4.67, 0.42, 5.74, 5.9);
    } else {
      cube(g, 0, 2.48, 5.52, 10.99, 0.12, 0.17, lip);
      hatch(g, -2.76, 0.16, 5.51);
      hatch(g, 3.98, 0.16, 5.51);
      vent(g, 1, 1.7, 5.53, 2.15, 0.86);
      ladder(g, -3.92, 0.42, 5.74, 5.9);
      for (let j = 0; j < 3; j++) {
        const a = -1.75 + j * 0.52;
        post(g, a, 0.72, 5.73, 0.17, 1.18, j === 1 ? 0xb94535 : 0xce933a, 16);
        post(g, a, 1.36, 5.73, 0.144, 0.12, deck);
        cube(g, a, 1.48, 5.73, 0.19, 0.115, 0.105, black);
      }
      if (!early && i < 2) {
        const dx = late && i === 1 ? 2.46 : 0;
        cube(g, dx, 4.73, 5.79, 4.76, 2.46, 0.38, lip);
        panel(g, dx, 4.73, 5.996, 4.65, 2.33, warningTexture());
        if (dx) {
          const gold = 0xb68a3b;
          const x = -2.09;
          cube(g, x - 0.48, 3.32, 5.568, 0.31, 1.62, 0.1, gold);
          for (const k of [-1, 0, 1])
            cube(g, x, 3.32 + 0.663 * k, 5.57, k === 0 ? 0.89 : 1.17, 0.293, 0.102, gold);
          for (const s of sides)
            for (let j = 0; j < 6; j++) {
              const extent = 1.79 - j * 0.199;
              cube(
                g,
                x + s * (0.29 + extent / 2),
                5.19 - 0.118 * j + extent * 0.064,
                5.584,
                extent,
                0.093,
                0.092,
                gold,
              ).rotation.z = s * 0.158;
            }
          ball(g, x, 5.02, 5.592, 0.35, gold);
          cube(g, x, 4.973, 5.92, 0.42, 0.304, 0.048, 0x3a506a);
        }
      } else {
        vent(g, -1.4, 4.7, 5.53, 2.44, 0.97);
        vent(g, 2.08, 4.68, 5.53, 1.8, 0.98);
      }
    }
    for (const a of [-3.05, 3.02]) {
      cube(g, a, 6.31, 8.58, 0.8, 0.2, 0.29, deck);
      cube(g, a, 6.195, 8.58, 0.7, 0.06, 0.24, white, bulbs);
    }
  }

  // The original arrays sit side by side with the taller SPS-33 on the left.
  const top = early ? 15.77 : 14.7;
  cube(ship, 0, (top + 7.18) / 2, 0, 19.3, top - 7.18, 19.3, steel);
  for (let i = 0; i < 4; i++) {
    const g = faces[i];
    if (early) {
      for (const [x, w, h] of [
        [-6.23, 6.096, 7.62],
        [3.09, 12.192, 6.096],
      ]) {
        const y = 11.58,
          z = w < 7 ? 10.227 : 9.967;
        cube(g, x, y, 9.69, w + 0.19, h + 0.19, 0.21, lip);
        cube(g, x, y, (z + 9.71) / 2, w + 0.089, h + 0.089, z - 9.71, haze);
        cube(g, x, y, z, w, h, 0.065, 0xe4e5df);
        for (let j = 1; j < Math.round(w / 0.677); j++)
          cube(g, x - w / 2 + j * 0.677, y, z + 0.038, 0.015, h, 0.011, 0xbec4c1);
        cube(g, x, y, z + 0.038, w, 0.018, 0.011, 0xc8ccc8);
        for (const s of sides)
          for (let j = 0.16; j < w; j += 0.35)
            cube(g, x - w / 2 + j, y + s * (h / 2 + 0.04), z + 0.01, 0.03, 0.03, 0.037, lip);
      }
    } else {
      panel(g, 0, 10.92, 9.662, 19.29, 7.48, wallTexture(i, random, late));
      for (const s of sides) {
        const x = s * 8.91;
        post(g, x, 10.93, 9.79, 0.075, 7.44, haze);
        post(g, x + s * 0.23, 10.93, 9.8, 0.054, 7.44, lip);
        for (let j = 0; j < 7; j++) cube(g, x + s * 0.11, 7.7 + j, 9.79, 0.45, 0.051, 0.21, steel);
      }
      if (i % 2 === 0) {
        // Lamp housings trace the edges of the painted number.
        const sx = 19.29 / 2048,
          sy = 7.48 / 800;
        const x0 = (i === 0 ? 923 : 289) * sx - 19.29 / 2,
          y0 = 10.92 + (400 - 121) * sy;
        const six = [
          [15.5, 5],
          [15.5, 4.2],
          [13.6, 2.5],
          [4.5, 2.5],
          [2.5, 4.3],
          [2.5, 21.6],
          [4.5, 23.5],
          [13.5, 23.5],
          [15.5, 21.4],
          [15.5, 14.6],
          [13.5, 12.5],
          [2.5, 12.5],
        ];
        const five = [
          [17, 2.5],
          [2.5, 2.5],
          [2.5, 12.5],
          [13.5, 12.5],
          [15.5, 14.6],
          [15.5, 21.4],
          [13.5, 23.5],
          [4.5, 23.5],
          [2.5, 21.6],
          [2.5, 20],
        ];
        for (const [index, path] of [six, five].entries()) {
          const pos = ([x, y]) => v(x0 + (21 * index + x) * sx * 21, y0 - y * sy * 21, 9.805);
          for (let k = 1; k < path.length; k++) {
            const a = pos(path[k - 1]),
              b = pos(path[k]),
              count = Math.ceil(a.distanceTo(b) / 0.67);
            for (let j = 0; j < count; j++) {
              const center = a.clone().lerp(b, (j + 0.5) / count),
                len = a.distanceTo(b) / count;
              const m = cube(g, center.x, center.y, center.z, len * 0.88, 0.126, 0.17, salt, tubeLights);
              m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
              cube(g, center.x, center.y, center.z - 0.08, 0.208, 0.19, 0.126, lip);
            }
          }
        }
        const s = i === 0 ? -1 : 1;
        ladder(g, s * 2, 10.68, 9.88, 4.66);
        for (let j = 0; j < 4; j++) cube(g, s * 5.03, 13.76 + 0.12 * j, 9.81, 7.16, 0.046, 0.085, haze);
      } else {
        ladder(g, 8, 7.27, 9.88, 7.66);
        for (let k = 0; k < 3; k++) cube(g, 1.74, 9.1 - k * 0.103, 9.8, 8.9, 0.05, 0.14, haze);
      }
    }
  }

  // Inclined glass, individual sash frames, wipers, coamings and navigation lights.
  for (let j = 0; j < 2; j++) {
    const y = top + j * 2.72;
    const z0 = 9.38 + j * 0.16;
    cube(ship, 0, y + 0.54, 0, z0 * 2, 1.12, z0 * 2, haze);
    cube(ship, 0, y + 0.11, 0, 20.02 + j * 0.29, 0.32, 20.02 + j * 0.29, lip);
    cube(ship, 0, y + 0.28, 0, 20.14 + j * 0.28, 0.103, 20.14 + j * 0.28, haze);
    cube(ship, 0, y + 1.79, 0, z0 * 2 - 0.09, 1.62, z0 * 2 - 0.09, recess);
    for (let i = 0; i < 4; i++) {
      const g = faces[i],
        n = i % 2 ? 18 : 17,
        w = (z0 * 2 + 0.58) / n;
      cube(g, 0, y + 1.05, z0, 2 * z0 + 0.1, 0.18, 0.21, recess);
      cube(g, 0, y + 2.53, z0 + 0.28, 2 * z0 + 0.82, 0.15, 0.24, black);
      cube(g, 0, y + 0.43, z0 + 0.43, 2 * z0 + 0.98, 0.058, 0.066, lip);
      for (let k = 0; k < n; k++) {
        const a = (k - (n - 1) / 2) * w;
        if (i === 3 || (i === 0 && a > -1.5) || (i === 2 && a < 1.5)) {
          cube(g, a, y + 1.77, z0 - 0.04, w - 0.001, 1.93, 0.16, j === 0 ? recess : steel);
          if (k % 3 === 0) cube(g, a - w / 2, y + 1.75, z0 + 0.04, 0.082, 1.7, 0.115, haze);
          if (j === 1 && (k + 1) % 4 === 0) vent(g, a, y + 1.74, z0 + 0.08, 0.78, 0.41);
          continue;
        }
        const reflected = random();
        cube(
          g,
          a,
          y + 1.79,
          z0 + 0.13,
          w - 0.025,
          1.45,
          0.055,
          reflected < 0.16 ? 0x263741 : reflected < 0.42 ? 0x19303c : 0x11232e,
          glass,
        ).rotation.x = 0.222;
        cube(g, a - w / 2, y + 1.79, z0 + 0.18, 0.078, 1.53, 0.142, haze).rotation.x = 0.222;
        if (k % 3 === 0 || i === 1) {
          strut(g, [a - 0.12, y + 1.14, z0 + 0.05], [a + 0.32, y + 1.95, z0 + 0.23], 0.019, black);
          strut(g, [a + 0.31, y + 1.66, z0 + 0.17], [a + 0.31, y + 2.22, z0 + 0.3], 0.023, black);
        }
        if (k % 2 === 0) cube(g, a, y + 0.21, z0 + 0.71, 0.22, 0.21, 0.2, steel);
      }
      if (j === 1 && i % 2 === 0)
        ball(g, i === 0 ? -7.7 : 7.7, y + 0.56, z0 + 0.54, 0.134, white, i === 0 ? portLight : lens);
      for (const s of sides) cube(g, s * (z0 + 0.12), y + 1.82, z0 + 0.1, 0.29, 1.62, 0.29, haze);
    }
  }
  const roof = top + 5.44;
  platform(ship, 0, roof, 0, 20.66, 20.66);
  for (const g of faces) {
    cube(g, 0, roof - 0.35, 10.11, 20.34, 0.32, 0.44, lip);
    for (let k = -9; k <= 9; k += 1.2) {
      cube(g, k, roof - 0.39, 10.32, 0.081, 0.4, 0.29, haze);
      cube(g, k, roof + 0.13, 10.29, 0.23, 0.21, 0.12, lip);
    }
  }

  // Signal deck and the smaller dishes / optical repeaters.
  const attic = group(ship, 0, roof, 0);
  function whip(o, x, y, z, height, tilt = 0) {
    const mast = group(o, x, y, z);
    mast.rotation.z = tilt;
    post(mast, 0, 0.25, 0, 0.12, 0.5, deck);
    for (let i = 0; i < 4; i++) post(mast, 0, 0.5 + i * 0.088, 0, 0.128, 0.041, salt);
    post(mast, 0, height * 0.5 + 0.41, 0, 0.052, height - 0.82, steel, 8, 0.33);
    post(mast, 0, height - 0.2, 0, 0.026, 0.4, black);
  }
  function dome(o, x, y, z, r = 1, stalk = 1.7) {
    const a = group(o, x, y, z);
    post(a, 0, 0.165, 0, 0.81 * r, 0.33, lip, 24);
    post(a, 0, stalk / 2, 0, 0.55 * r, stalk, steel, 24, 0.76);
    post(a, 0, stalk, 0, 0.74 * r, 0.23, deck, 24);
    post(a, 0, stalk + 0.16, 0, 0.78 * r, 0.18, salt, 24);
    ball(a, 0, stalk + 0.79 * r, 0, r, white);
    post(a, 0, stalk + 0.79 * r, 0, 1.01 * r, 0.023, 0xc7c9c3, 36);
  }
  function searchlight(o, x, y, z, yaw) {
    const a = group(o, x, y, z, yaw);
    post(a, 0, 0.61, 0, 0.09, 1.22, steel);
    post(a, 0, 0.13, 0, 0.26, 0.26, haze);
    cube(a, 0, 1.14, 0, 0.87, 0.094, 0.15, lip);
    const barrel = group(a, 0, 1.54, 0);
    barrel.rotation.x = 0.12;
    for (const s of sides) cube(a, 0.39 * s, 1.36, 0, 0.08, 0.56, 0.16, haze);
    for (const [d, r, c] of [
      [0, 0.34, steel],
      [0.29, 0.36, lip],
      [0.33, 0.299, black],
      [0.36, 0.276, salt],
    ])
      post(barrel, 0, 0, d, r, d === 0 ? 0.56 : 0.067, c, 24).rotation.x = PI / 2;
    for (let j = -2; j < 3; j++) cube(barrel, 0, j * 0.086, 0.42, 0.56 - Math.abs(j) * 0.075, 0.029, 0.053, deck);
  }
  function horn(o, x, y, z, yaw) {
    const a = group(o, x, y, z, yaw);
    post(a, 0, 0.83, 0, 0.085, 1.66, lip, 12);
    post(a, 0, 1.63, 0, 0.164, 0.31, steel);
    post(a, 0, 1.65, 0.32, 0.077, 0.72, haze, 18, 3.1).rotation.x = PI / 2;
    post(a, 0, 1.65, 0.69, 0.196, 0.019, black, 18).rotation.x = PI / 2;
  }
  for (const s of sides) {
    for (const b of sides) {
      searchlight(attic, 8.95 * s, 0, b * 9.01, s * (b === 1 ? 0.98 : 2.16));
      if (s > 0 || b > 0) {
        horn(attic, s * 7.4, 0, b * 9.67, b === 1 ? 0 : PI);
        whip(attic, 9.59 * s, 0, b * 6.62, early ? 4.46 : 6.17, -s * 0.22);
      }
    }
    for (let i = 0; i < 4; i++) {
      cube(attic, 8.85 * s, 0.52, i * 1.68 - 2.7, 1.39, 1.04, 1.4, steel);
      cube(attic, 8.85 * s, 1.04, i * 1.68 - 2.7, 1.5, 0.084, 1.51, haze);
      vent(group(attic, s * 8.85, 0, i * 1.68 - 2.7, (PI / 2) * s), 0, 0.53, 0.69, 1.08, 0.61);
    }
  }

  // Forward port corner. Different-sized windows in the bridge wing look
  // down the length of the flight deck from Primary Flight Control.
  const pri = group(faces[0], -5.42, roof, 10.41);
  post(pri, 0, 0.05, 0, 2.72, 0.22, lip, 8);
  post(pri, 0, 0.71, 0, 2.51, 1.2, steel, 8);
  post(pri, 0, 1.87, 0, 2.49, 1.24, black, 8, 1.15);
  for (let i = 0; i < 8; i++) {
    const wing = group(pri, 0, 0, 0, ((i + 0.5) * PI) / 4);
    cube(wing, 0, 1.89, 2.49, 2.05, 1.39, 0.074, 0x193343, glass).rotation.x = 0.28;
    for (const x of [0, 1.04]) post(wing, x, 1.87, 2.54, 0.063, 1.53, haze, 8).rotation.x = 0.28;
    cube(wing, 0, 0.42, 2.32, 1.74, 0.22, 0.14, lip);
    cube(wing, 0, 0.46, 2.46, 1.59, 0.092, 0.116, haze);
  }
  post(pri, 0, 2.61, 0, 2.99, 0.18, lip, 8);
  post(pri, 0, 2.74, 0, 2.88, 0.1, haze, 8);
  // Tie the outside sill back into the bridge cornice.
  cube(pri, 0, -0.22, 0.04, 4.89, 0.29, 1.38, steel);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.63,
      length = Math.sqrt(2.45 * 2.45 - x * x);
    strut(pri, [x, -0.59, -0.99], [x, -0.06, length], 0.108, lip);
    cube(pri, x, -0.43, -0.68, 0.155, 0.48, 0.86, steel);
  }
  cube(pri, -2.97, 0.05, 0, 2.68, 0.22, 2.71, steel);
  cube(pri, -2.97, 0.98, 0, 2.51, 1.86, 2.21, steel);
  cube(pri, -2.97, 1.94, 0, 2.67, 0.15, 2.41, lip);
  vent(pri, -3.22, 1.12, 1.12, 1.26, 0.78);
  for (const side of sides) {
    strut(pri, [-3.57, 1.95, side * 0.78], [-8.35, 1.95, side * 1.1], 0.084, steel);
    strut(pri, [-3.57, 1.14, side * 0.78], [-8.35, 1.95, side * 1.1], 0.057, steel);
  }
  cube(pri, -8.35, 1.95, 0, 0.17, 0.12, 2.26, haze);
  dome(pri, 0, 2.82, 0, 0.66, 0.49);
  if (!early) {
    // Port flight-deck control bubble and aft galleries.
    const port = faces[0],
      aft = faces[3],
      front = faces[1],
      star = faces[2];
    const control = group(port, -5.03, 11.66, 9.78);
    post(control, 0, -0.35, 0, 2.57, 0.34, steel, 32);
    post(control, 0, 0.15, 0, 1.93, 0.74, haze, 32);
    post(control, 0, 1.01, 0, 1.95, 1.25, 0x1c3448, 36, 1.08).material = glass;
    post(control, 0, 1.72, 0, 2.24, 0.18, haze, 36);
    for (let k = -5; k <= 5; k++) {
      const a = group(control, 0, 0, 0, (k * PI) / 11);
      strut(a, [0, 0.4, 1.95], [0, 1.69, 2.1], 0.032, lip);
      cube(a, 0, -0.65, 1.2, 0.085, 0.34, 2.4, lip);
    }
    function gallery(o, x, y, z, r) {
      const g = group(o, x, y, z);
      post(g, 0, -0.23, 0, r, 0.45, steel, 36);
      post(g, 0, -0.035, 0, r * 0.94, 0.12, deck, 36);
      for (let k = 0; k < 20; k++) {
        const ring = group(g, 0, 0, 0, (k * PI) / 10);
        cube(ring, 0, -0.78, r * 0.511, 0.104, 0.69, r * 0.94, lip).rotation.x = -0.21;
        cube(ring, 0, -0.98, r * 0.51, 0.19, 0.092, r * 0.96, haze).rotation.x = -0.21;
        post(ring, 0, 0.34, r * 0.99, 0.027, 0.78, haze, 6);
        for (const h of [0.28, 0.69]) cube(ring, 0, h, r * 0.985, r * 0.327, 0.029, 0.044, haze);
      }
      if (y > 10)
        for (const s of sides)
          strut(g, [-1 + s * r * 0.39, -3.37, -r * 0.93], [s * r * 0.58, -0.81, 0.08], 0.127, lip);
      return g;
    }
    for (const y of [7.97, 14.98]) {
      const shelf = gallery(port, 9.39, y, 11.76, 2.73);
      cube(port, 9.7, y - 0.28, 10.12, 3.45, 0.47, 2.32, steel);
      for (const s of sides) searchlight(shelf, s * 1.01, 0.04, 0.36, s * 0.62);
      strut(port, [8.16, y > 10 ? y - 2 : 6.72, 9.44], [9.13, y - 0.32, 12.18], 0.19, lip);
    }
    // Bracketed platforms carry the late satellite antennae.
    for (const [o, x, y, r] of [
      [aft, 0.53, 16.09, 1.53],
      [front, 2.96, 10.91, 1.37],
      [front, 6.38, 10.91, 1.26],
      [star, 6.14, 10.64, 1.22],
    ]) {
      if (!late && (o === aft || o === front)) continue;
      const g = group(o, x, y, 10.87);
      platform(g, 0, 0, 0, 3.04, 2.8);
      for (const s of sides) strut(g, [s, -2.49, -1.25], [s, -0.21, 1.22], 0.106, lip);
      if (late) dome(g, 0, 0, 0.04, r, 0.98);
      else searchlight(g, 0, 0, 0, 0.05);
    }
    // June 1986 Toulon photograph shows a clear after face, before
    // the large E, satellite platforms and later optical equipment.
    if (late) {
      platform(aft, 0.49, 10.18, 10.66, 10.86, 2.24);
      for (const s of sides) {
        const cap = group(aft, s * 4.41, 10.18, 11.26);
        post(cap, 0, 0.75, 0, 0.35, 1.5, steel);
        post(cap, 0, 1.69, 0, 0.81, 0.41, lip, 32).rotation.x = PI / 2;
        post(cap, 0, 1.69, 0.21, 0.756, 0.14, haze, 32).rotation.x = PI / 2;
        for (let j = 0; j < 3; j++) {
          strut(cap, [s * 0.71, -0.21, -0.14], [-s * 0.58, -1.1 - j * 0.97, -1.56], 0.104, lip);
          strut(cap, [-s * 0.71, -0.21, -0.14], [s * 0.58, -1.1 - j * 0.97, -1.56], 0.104, lip);
        }
      }
      for (let j = 0; j < 9; j++) cube(aft, -7.21 + j * 0.31, 8 + j * 0.259, 10.56, 0.31, 0.119, 1.46, lip);
      platform(aft, -8.92, 8.02, 10.61, 3.23, 1.54, false);
      for (const z of [9.93, 11.19]) {
        strut(aft, [-7.42, 8.88, z], [-4.75, 11.11, z], 0.049, haze);
        for (let i = 0; i < 4; i++) post(aft, -7.21 + i * 0.82, 8.45 + i * 0.69, z, 0.044, 0.98, steel);
      }
    }
    // Outboard signal gallery and fittings on the starboard face.
    platform(star, 5.23, 14.89, 10.69, 6.36, 2.46);
    for (const s of sides) {
      strut(star, [5.23 + s * 2.3, 12.5, 9.62], [5.23 + s * 2.3, 14.81, 11.7], 0.131, steel);
      searchlight(star, 5.2 + s * 1.97, 14.9, 10.8, 0.25);
    }
  }

  // Rotors are welded separately. The dishes have a curved wire reflector,
  // focal feed and backing truss rather than an alpha-textured rectangle.
  function rotor(o, x, y, z, speed, phase = 0) {
    const g = group(o, x, y, z);
    ant.push({ g, speed, phase });
    return g;
  }
  function dish(o, x, y, z, width, h, stalk, speed, phase, dark = false) {
    const col = dark ? recess : steel,
      trim = dark ? deck : haze;
    post(o, x, y + 0.16, z, 0.8, 0.32, lip, 24);
    post(o, x, y + stalk / 2, z, 0.49, stalk, steel, 24, 0.76);
    post(o, x, y + stalk, z, 0.62, 0.2, deck, 24);
    post(o, x, y + stalk + 0.16, z, 0.56, 0.14, haze, 24);
    const g = rotor(o, x, y + stalk + 0.21, z, speed, phase);
    cube(g, 0, 0.34, 0, 1.09, 0.63, 0.82, lip);
    const center = h * 0.55 + 0.54;
    const py = (b) => center + b * h * 0.5;
    const pz = (b) => -0.52 + (b * b * 0.24 - b * 0.135) * h * 0.56;
    const w = (b) => width * 0.5 * (1 - 0.11 * b * b);
    const count = width > 5 ? 24 : 14,
      lines = width > 5 ? 19 : 10;
    for (let i = 0; i <= lines; i++) {
      const b = (2 * i) / lines - 1;
      cube(g, 0, py(b), pz(b), 2 * w(b), i === 0 || i === lines ? 0.068 : 0.029, 0.051, col);
    }
    for (let i = 0; i <= count; i++) {
      const t = (i * 2) / count - 1;
      for (let j = 0; j < 6; j++) {
        const b = (2 * j) / 6 - 1,
          c = b + 1 / 3;
        strut(g, [t * w(b), py(b), pz(b)], [t * w(c), py(c), pz(c)], i % 4 === 0 ? 0.043 : 0.019, trim);
      }
    }
    for (const s of sides) {
      strut(g, [0, 0.3, 0], [s * w(0.75), py(0.75), pz(0.75) - 0.1], 0.055, col);
      strut(g, [0, 0.3, 0], [s * width * 0.28, center, -0.6], 0.076, col);
      for (const b of [-0.83, 0.83])
        strut(g, [s * w(b) * 0.78, py(b), pz(b)], [0, center - 0.17, width * 0.191], 0.038, trim);
      strut(g, [s * 0.36, 0.17, 0], [s * 0.42, center, -0.51], 0.073, col);
    }
    cube(g, 0, center - 0.17, width * 0.191, width * 0.43, 0.19, 0.25, lip);
    for (let i = 0; i < 8; i++)
      cube(g, width * (i - 3.5) * 0.05, center - 0.17, width * 0.191 + 0.17, 0.069, 0.107, 0.19, salt);
  }
  function ladderYard(o, y, z, width, spread) {
    const g = group(o, 0, y, z);
    cube(g, 0, 0, 0, width, 0.153, 0.89, lip);
    for (const s of sides) rail(g, 0, 0.08, s * 0.43, width - 0.23, 0.59);
    cube(g, 0, -0.62, 0, width * 0.82, 0.12, 0.17, steel);
    const bays = Math.ceil(width / 1.36);
    for (let i = 0; i < bays; i++) {
      const x = (i / bays - 0.5) * width * 0.82;
      strut(g, [x, -0.62, 0], [x + (0.41 * width) / bays, 0, 0], 0.048, steel);
      strut(g, [x + (0.41 * width) / bays, 0, 0], [x + (0.82 * width) / bays, -0.62, 0], 0.048, steel);
    }
    for (const s of sides) {
      strut(g, [0, -spread, 0], [s * width * 0.44, -0.15, 0], 0.092, lip);
      strut(g, [0, spread, 0], [s * width * 0.5, 0, 0], 0.022, deck);
      strut(g, [s * width * 0.41, -0.62, 0], [s * width * 0.5, 0, 0], 0.05, steel);
      for (let k = 0; k < 4; k++) {
        post(g, s * (width * 0.5 - k * 1.18), 0.34, 0, 0.047, 0.68, haze, 8);
        post(g, s * (width * 0.5 - k * 1.18), 0.72, 0, 0.11, 0.29, salt);
      }
      ball(g, (s * width) / 2, 0.91, 0, 0.112, white, beacon);
      if (y < 18)
        for (let k = 0; k < 6; k++) {
          const x = s * (width * 0.46 - k * 0.29);
          strut(g, [x, -0.02, 0.18], [s * (10.08 - k * 0.24), -y + 0.93, 3.39 - z], 0.017, deck);
        }
    }
    return g;
  }
  // One separate halyard and a fabric Foxtrot during daylight launches.
  let foxtrot;
  function signalFlags(top, k = 0) {
    const a = v(top[0] + k * 0.29, top[1] - 0.02, top[2]),
      b = v(-10.08 + k * 0.24, 0.93, 3.39);
    const loc = a.clone().lerp(b, 0.137);
    foxtrot = ensign(true);
    foxtrot.scale.set(0.63, 0.704, 0.515);
    foxtrot.position.copy(loc);
    foxtrot.rotation.z = -Math.atan2(a.x - b.x, a.y - b.y);
    foxtrot.rotation.x = Math.atan2(a.z - b.z, a.y - b.y);
  }
  function poleHead(o, y, z) {
    post(o, 0, y - 1.72, z, 0.089, 3.44, haze, 12, 0.69);
    post(o, 0, y - 0.22, z, 0.152, 0.25, lip);
    ball(o, 0, y - 0.03, z, 0.147, white, beacon);
    if (early) {
      post(o, 0, y - 0.87, z, 0.69, 1.04, white, 32);
      ball(o, 0, y - 0.72, z, 0.69, white);
      post(o, 0, y - 1.43, z, 0.79, 0.17, lip, 24);
      for (let i = 0; i < 12; i++)
        post(o, Math.cos((i * PI) / 6) * 0.73, y - 1.17, z + Math.sin((i * PI) / 6) * 0.73, 0.029, 0.48, steel, 6);
    } else {
      for (let j = 0; j < 2; j++) {
        const height = y - 0.19 - j * 0.72;
        post(o, 0, height, z, 0.62, 0.14, lip, 32);
        post(o, 0, height - 0.16, z, 0.39, 0.23, deck, 32, 1.45);
      }
    }
  }

  let flag;
  if (early) {
    // Original nine-meter ECM cone. The three collars and radiating banks
    // of antennae are the most distinctive features in the 1963 deck photo.
    post(attic, 0, 0.23, 0, 5.83, 0.46, lip, 96);
    post(attic, 0, 2.74, 0, 5.63, 5.1, steel, 96, 0.935);
    post(attic, 0, 6.95, 0, 5.28, 3.82, haze, 96, 0.57);
    post(attic, 0, 8.96, 0, 3.14, 0.38, steel, 96);
    post(attic, 0, 9.17, 0, 3.22, 0.17, lip, 96);
    for (let i = 0; i < 40; i++) {
      const g = group(attic, 0, 0, 0, (i * tau) / 40);
      post(g, 0, 9.65, 3.09, 0.029, 0.96, haze, 6);
      for (let j = 0; j < 3; j++) cube(g, 0, 9.45 + j * 0.303, 3.09, 0.49, 0.03, 0.033, haze);
      cube(g, 0, 2.69, 5.47, 0.028, 4.86, 0.031, lip).rotation.x = -0.073;
      if (i % 2 === 0) {
        const a = group(g, 0, 2.93, 5.56);
        a.rotation.z = -0.48;
        cube(a, 0, 0, 0, 0.54, 1.46, 0.42, haze);
        post(a, 0, 0.16, 0.45, 0.244, 1.68, salt, 18);
        post(a, 0, 1.04, 0.45, 0.248, 0.1, deck, 18);
        post(a, 0, -0.7, 0.45, 0.268, 0.14, lip, 18);
        for (const s of sides) cube(a, 0, s * 0.51, 0.27, 0.61, 0.135, 0.74, steel);
      }
      const q = group(g, 0, 5.47, 5.23);
      q.rotation.z = -0.63;
      post(q, 0, 0, 0.29, 0.148, 1.34, salt, 12);
      cube(q, 0, 0, 0.15, 0.32, 0.88, 0.34, haze);
    }
    for (const [y, r] of [
      [1.31, 5.59],
      [4.75, 5.41],
      [5.06, 5.52],
      [6.5, 4.56],
      [7.14, 4.21],
      [7.7, 3.84],
      [8.23, 3.57],
      [8.72, 3.23],
    ]) {
      post(attic, 0, y, 0, r, 0.163, lip, 96);
      post(attic, 0, y + 0.14, 0, r + 0.02, 0.158, salt, 96);
    }
    post(attic, 0, 11.62, 0, 0.76, 5, lip, 28, 0.47);
    post(attic, 0, 13.53, 0, 0.67, 0.35, steel, 24);
    for (let i = 0; i < 8; i++) {
      const a = group(attic, 0, 0, 0, (i * PI) / 4);
      strut(a, [0, 9.25, 2.77], [0, 13.21, 0.36], 0.062, haze);
      strut(a, [0, 9.25, 2.71], [0, 15.18, 0.17], 0.022, deck);
    }
    ladderYard(attic, 13.06, 0, 18.25, 2.24);
    cube(attic, 0, 10.33, 0, 11.74, 0.21, 0.55, steel);
    ladder(attic, 0, 9.18, 0.76, 4.11);
    signalFlags([-8.395, 13.06, 0.18]);
    post(attic, 0, 14.61, 0, 0.21, 2.65, steel, 16);
    poleHead(attic, 17.91, 0);
    dish(attic, 6.56, 0, 6.45, 4.35, 2.09, 2.1, 0.69, 0.72);
    dish(attic, -5.89, 0, -6.89, 3.34, 1.86, 1.62, 1.04, 1.2);
    dome(attic, 5.7, 0, -6.75, 0.87, 1.34);
    dome(attic, -6.7, 0, 6.08, 0.87, 1.34);
    strut(attic, [0, 10.26, 0], [0, 12.16, 5.12], 0.084, steel);
    strut(attic, [0, 13.5, 0], [0, 12.16, 5.12], 0.021, deck);
    strut(attic, [0, 12.16, 5.12], [0, 9.17, 2.89], 0.023, deck);
    strut(attic, [0, 12.16, 5.12], [0, 10.08, 4.94], 0.022, deck);
    flag = ensign();
    flag.position.set(0, 11.08, 5.05);
  } else {
    // The 1979–82 refit replaced the array housing and "beehive" with a
    // compact arrangement of rotating aerials, a tapered mast and yardarms.
    cube(attic, 0, 1.47, -1.15, 7.25, 2.95, 8.5, steel);
    platform(attic, 0, 3.02, -1.15, 7.63, 8.94);
    const forward = group(attic, 0, 0, -5.41, PI);
    hatch(forward, -1.82, 0.16, 0);
    vent(forward, 1.05, 1.82, 0.012, 1.61, 0.74);
    ladder(forward, 2.82, 0.03, 0.235, 3.67);
    for (const h of [0.31, 0.48, 0.63]) {
      strut(forward, [-0.85, h, 0.116], [2.38, h, 0.116], 0.048, lip);
      strut(forward, [2.38, h, 0.116], [2.38, h + 1.73, 0.116], 0.048, steel);
    }
    for (const x of [-0.63, 0.29, 1.47, 2.39]) cube(forward, x, 0.46, 0.072, 0.09, 0.55, 0.22, steel);
    for (const x of [-2.78, -0.62, 1.91]) {
      cube(forward, x, 2.51, 0.11, 0.41, 0.24, 0.22, recess);
      cube(forward, x, 2.48, 0.231, 0.318, 0.124, 0.07, salt);
    }
    hatch(attic, -2.39, 0.19, 3.11);
    vent(attic, 0.9, 1.74, 3.13, 2.74, 1.29);
    for (const s of sides) {
      const side = group(attic, s * 3.61, 0, -1.15, (s * PI) / 2);
      vent(side, 0, 1.36, 0.01, 3.46, 1.79);
      ladder(side, 2.84, 0.23, 0.21, 3.56);
      for (const p of [-1, 1]) {
        platform(attic, s * 6.18, 0.56, 6.08 * p, 3.33, 3.14, true);
        if ((s === 1 || p === -1) && late) {
          const a = group(attic, s * 6.17, 0.57, 6.08 * p);
          post(a, 0, 1.18, 0, 0.77, 2.34, steel, 24);
          post(a, 0, 2.31, 0, 0.89, 0.17, lip, 24);
          post(a, 0, 2.83, 0, 0.75, 0.91, white, 28);
          ball(a, 0, 3.27, 0, 0.75, white);
        } else searchlight(attic, s * 6.18, 0.57, 6.08 * p, 0.26 * s);
        whip(attic, s * 4.82, 0, 7.91 * p, 3.85, -s * 0.13);
      }
    }
    {
      // Outboard platform, braced back into the roof rim.
      const g = group(attic, 10.48, 0, -2.51, PI / 2);
      platform(g, 0, 0.52, 0.86, 3.2, 2.87);
      for (const x of sides) strut(g, [x * 1.24, -0.53, -0.34], [x * 1.24, 0.28, 2.03], 0.1, lip);
      post(g, 0, 1.115, 1.18, 0.46, 1.17, steel, 24);
      cube(g, 0, 2.07, 1.18, 1.56, 0.94, 1.23, haze);
      for (let j = 0; j < 6; j++) cube(g, 0, 1.72 + j * 0.14, 1.79, 1.46, 0.057, 0.16, deck);
      post(g, 0, 2.66, 1.18, 0.56, 0.27, lip, 24);
      ball(g, 0, 2.88, 1.18, 0.51, white);
    }
    // Open-grid aft antenna carried clear of the catwalks.
    const aftMast = group(attic, 0, 0, 8);
    post(aftMast, 0, 3.57, 0, 0.47, 7.09, steel, 24, 0.73);
    for (const s of sides)
      for (const b of sides) {
        strut(aftMast, [s * 2.3, 0, b * 1.78], [s * 0.33, 6.98, b * 0.32], 0.118, lip);
        strut(aftMast, [s * 2.3, 0, b * 1.78], [-s * 1.42, 3.2, b * 1.09], 0.057, steel);
      }
    ladder(aftMast, 0, 0.17, 0.53, 6.77);
    platform(aftMast, 0, 6.89, 0, 3.42, 2.94);
    dish(aftMast, 0, 6.89, 0, 7.96, 3.1, 1.17, 0.77, -1.13, true);
    // Tapered main mast standing aft of the rectangular antenna.
    const tower = group(attic, 0, 0, 1.85);
    post(tower, 0, 10.7, 0, 1.02, 15.68, lip, 24, 0.39);
    for (const s of sides)
      for (const b of sides) {
        strut(tower, [s * 2.85, 3, b * 1.78], [s * 0.55, 10.3, b * 0.46], 0.178, steel);
        strut(tower, [s * 2.76, 3, b * 1.78], [-s * 1.43, 6.62, b * 1.11], 0.068, haze);
        strut(tower, [s * 1.63, 6.42, b * 1.14], [s * 0.39, 9.41, -b * 0.62], 0.068, haze);
        strut(tower, [s * 6.8, 0, b * 2.4], [0, 14.78, 0], 0.026, recess);
        strut(tower, [s * 8.92, 0, b * 4.3], [0, 19.21, 0], 0.022, recess);
        strut(tower, [s * 0.81, 3.01, b * 0.81], [s * 0.36, 18.31, b * 0.36], 0.06, haze);
      }
    ladder(tower, 0.04, 3.14, 0.97, 13.21);
    platform(tower, 0, 7.73, 0, 5.48, 3.69);
    platform(tower, 0, 11.48, 0, 4.75, 3.18);
    platform(tower, 0, 17.66, 0, 3.18, 2.87);
    ladderYard(attic, 15.57, 1.85, 20.24, 2.1);
    ladderYard(attic, 21.18, 1.85, 17.86, 2.19);
    signalFlags([-9.31, 15.57, 2.03], late ? 4 : 0);
    for (const s of sides) {
      for (const j of [5.55, 7.32, 9.9]) whip(tower, s * j, 15.64, 0, 1.04 + j * 0.085, -s * 0.05);
      for (const j of [4.86, 7.6]) whip(tower, s * j, 21.2, 0, j > 6 ? 1.41 : 3.45, -s * 0.014);
      strut(tower, [0, 23.23, 0], [s * 8.91, 21.18, 0], 0.025, deck);
      strut(tower, [0, 18.22, 0], [s * 10.14, 15.57, 0], 0.031, deck);
      for (const k of [0, 1, 2])
        strut(tower, [s * (7.9 - k * 0.56), 21.18, 0], [s * (9.84 - k * 1.38), 15.57, 0], 0.017, deck);
    }
    post(tower, 0, 20.47, 0, 0.39, 4.76, steel, 24, 0.46);
    for (const j of [18.62, 20.76, 21.29]) post(tower, 0, j, 0, 0.58, 0.16, lip, 24);
    const bar = rotor(tower, 0, 22.46, 0, 1.63, 0.1);
    cube(bar, 0, 0, 0, 4.17, 0.34, 0.51, haze);
    cube(bar, 0, -0.17, 0, 3.99, 0.09, 0.44, lip);
    poleHead(tower, 25.68, 0);
    // Planar antenna on an elevated turntable forward of the pole mast.
    const rad = group(attic, 0, 0, -3.51);
    post(rad, 0, 6.07, 0, 1.76, 6.09, steel, 32, 0.72);
    for (const s of sides)
      for (const b of sides) {
        strut(rad, [s * 2.56, 3.01, b * 1.64], [s * 1.13, 8.76, b * 1.08], 0.14, lip);
        strut(rad, [s * 2.56, 3.01, b * 1.64], [-s * 1.71, 6.06, b * 1.45], 0.071, haze);
      }
    ladder(rad, 0, 3.19, -1.86, 5.78);
    platform(rad, 0, 9.06, 0, 4.66, 4.17);
    post(rad, 0, 9.46, 0, 1.15, 0.8, lip, 32);
    post(rad, 0, 9.93, 0, 1.31, 0.21, salt, 36);
    const rot = rotor(rad, 0, 10, 0, 0.51, 0.96);
    cube(rot, 0, 0.41, 0, 1.95, 0.85, 1.44, deck);
    const array = group(rot, 0, 3.19, 0.12);
    array.rotation.x = -0.148;
    cube(array, 0, 0, 0, 5.35, 4.95, 0.42, lip);
    cube(array, 0, 0, 0.22, 5.2, 4.8, 0.074, 0x454a48);
    for (let j = 0; j < 46; j++) cube(array, 0, (j - 22.5) * 0.102, 0.268, 5.16, 0.024, 0.024, 0x8b8d83);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.635;
      cube(array, x, 0, 0.281, 0.026, 4.79, 0.031, lip);
      cube(array, x, 0, -0.35, 0.085, 4.91, 0.28, steel);
    }
    for (const s of sides) {
      cube(array, 0, s * 2.48, 0, 5.47, 0.117, 0.55, haze);
      cube(array, s * 2.68, 0, 0, 0.122, 4.98, 0.6, haze);
      for (let k = 0; k < 3; k++) cube(array, 0, s * k * 0.92, -0.44, 5.35, 0.095, 0.1, steel);
      strut(rot, [s * 0.61, 0.3, -0.41], [s * 1.59, 4.93, -0.66], 0.131, lip);
      strut(rot, [s * 0.62, 0.3, -0.62], [s * 2.4, 2.3, -0.34], 0.131, lip);
    }
    flag = ensign();
    if (late) {
      // The large national ensign is conspicuous in March 2012 bow views.
      strut(tower, [-10.06, 15.57, 0.31], [-10.06, 0.22, 0.31], 0.019, deck);
      flag.scale.set(2.03, 2.94, 2.96);
      flag.position.set(-10.06, 12.59, 2.16);
    } else {
      strut(tower, [-8.62, 21.18, 0], [-8.62, 23.07, 0], 0.036, steel);
      flag.scale.setScalar(0.62);
      flag.position.set(-8.62, 22.35, 1.85);
    }
  }
  // Save each rotor's absolute pivot before the static geometry is combined.
  ship.updateMatrixWorld(true);
  for (const { g } of ant) {
    const pos = g.getWorldPosition(v());
    g.removeFromParent();
    g.position.copy(pos);
    root.add(weld(g));
  }
  root.add(weld(ship));
  flag.position.y += roof;
  root.add(flag);
  flag.name = 'National ensign';
  if (foxtrot) {
    foxtrot.name = 'Foxtrot';
    foxtrot.position.y += roof;
    root.add(foxtrot);
  }
  const sight = v();
  root.userData.update = (t, night = 0, mode = '', eye) => {
    if (foxtrot) {
      foxtrot.visible = mode === 'launch' && night < 0.49;
      if (foxtrot.visible) foxtrot.userData.wave(t + 0.48);
    }
    for (const { g, speed, phase } of ant) g.rotation.y = phase + t * speed;
    flag.userData.wave(t);
    glass.emissiveIntensity = 0.105 * night;
    bulbs.emissiveIntensity = 2.45 * night;
    tubeLights.emissiveIntensity = 1.81 * night;
    beacon.emissiveIntensity = (1.8 + 2.5 * Math.pow(Math.max(0, Math.sin(t * 4.4)), 8)) * night;
    // Sidelights have screened arcs independent of the mast beacons.
    if (eye) root.worldToLocal(sight.copy(eye));
    const azimuth = Math.atan2(sight.x, -sight.z);
    portLight.emissiveIntensity = !eye || (azimuth <= 0 && azimuth >= -PI * 0.625) ? 2.8 * night : 0;
    lens.emissiveIntensity = !eye || (azimuth >= 0 && azimuth <= PI * 0.625) ? 2.8 * night : 0;
  };
  root.userData.update(0, 0);
  return root;
}
