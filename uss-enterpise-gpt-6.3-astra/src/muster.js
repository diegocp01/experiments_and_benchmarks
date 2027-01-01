// Mediterranean salute. White tropical uniform cues from NHHC's 1961
// plates. The colored rows and headgear are interpreted from KN-5074 and
// the higher-contrast bow photograph. Dimensions in millimetres.
import * as T from 'three';
import { crewHead } from './cranial.js';
import { Tailor, dressFabric } from './uniforms.js';

const { sin, cos, PI, abs } = Math;

const skins = [0xcc9877, 0x734d3a, 0xb47c55, 0xb68162, 0xdfad8e, 0x855c41, 0xb88460, 0xae6f4e];
const shade = (color, light) => new T.Color(color).multiplyScalar(light);
const white = 0xf3f1e5,
  blue = 0x182337,
  red = 0xbc302b;
const shoe = 0x252628;
const dress = [white, blue, red, blue];
const cover = [0xfffef4, blue, red, 0xfffef4];
const sides = [-1, 1];

function dressShoe(b, s, q) {
  const a = s * 88;
  const n = q === 2 ? 13 : 8;
  // The soles turn slightly outward and thicken at the heel.
  const start = b.p.length;
  b.loft(
    0x171819,
    [
      [0, 124, 49, 27, a, 0.61],
      [6, 130, 52, 28, a, 0.79],
      [15, 132, 54, 29, a, 1.1],
      [22, 128, 52, 28, a],
    ],
    n,
    0.77,
  );
  b.loft(
    shoe,
    [
      [20, 131, 51, 27, a],
      [28, 131, 51, 27, a],
      [49, 119, 51, 22, a],
      [59, 103, 50, 11, a],
      [74, 88, 49, 1, a],
      [103, 71, 47, -11, a, 0.72],
      [129, 56, 41, -17, a, 0.61],
    ],
    n,
    0.82,
  );
  if (q === 2) {
    for (let j = 0; j < 5; j++) {
      const x = 94 - j * 9,
        y = 66 + j * 5;
      b.line(0x303331, 1.9, [x, y - 4, a - 26], [x, y + 3, a], [x - 6, y - 1, a + 26]);
    }
    b.line(
      0x17191b,
      1.21,
      [108, 32, a - 49],
      [115, 46, a - 33],
      [119, 55, a - 9],
      [118, 55, a + 12],
      [115, 45, a + 33],
      [108, 32, a + 49],
    );
  }
  for (let i = start; i < b.p.length; i += 3) {
    const x = b.p[i],
      z = b.p[i + 2] - 0.001 * a,
      t = s * 0.119;
    b.p[i] = x * cos(t) - z * sin(t);
    b.p[i + 2] = 0.001 * a + x * sin(t) + z * cos(t);
  }
}

function slacks(b, s, pants, q) {
  const a = s * 91;
  const n = q === 2 ? 11 : 8;
  const rows = [
    [65, 82, 76, 11, a, 0.76],
    [72, 90, 79, 9, a],
    [83, 91, 80, 8, a],
    [116, 87, 76, -2, a],
    [136, 89, 78, -2, a],
    [147, 80, 73, -6, a, 0.66],
    [164, 87, 79, -7, a],
    [251, 79, 74, -8, a],
    [400, 84, 76, -2, a],
    [463, 81, 76, 4, a, 0.81],
    [490, 88, 78, 9, a],
    [518, 87, 82, 10, a],
    [543, 91, 81, 7, a, 0.86],
    [576, 90, 83, 3, a],
    [707, 99, 85, -3, a],
    [797, 102, 88, -10, a],
    [864, 107, 91, -12, a],
    [942, 115, 94, -8, 87 * s],
    [985, 114, 90, -10, 86 * s],
  ];
  b.loft(
    pants,
    q === 2 ? rows : rows.filter((_, i) => [0, 1, 3, 6, 8, 10, 13, 16, 18].includes(i)),
    n,
    0.89,
    1.42,
  );
  b.stitch((x, y, z) => [x + 7, y]);
  if (q === 2) {
    b.line(
      shade(pants, 0.72),
      1.11,
      [85, 86, a],
      [80, 167, a],
      [80, 309, a],
      [84, 459, a],
      [96, 513, a],
      [91, 622, a],
      [96, 779, a],
    );
    b.line(
      shade(pants, 1.16),
      1.69,
      [86, 86, a],
      [82, 167, a],
      [81, 309, a],
      [86, 459, a],
      [97, 513, a],
      [92, 622, a],
      [98, 779, a],
    );
  }
}
function arms(b, s, color, skin, q, seed) {
  const r = s * 2.8 * sin(seed * 5.37);
  const limb = shade(skin, 0.84);
  b.loft(
    limb,
    [
      [849, 27, 23, 24, 211 * s],
      [904, 33, 30, 15, 222 * s],
      [993, 42, 37, -5, 230 * s],
      [1071, 49, 43, -18, 229 * s],
      [1119, 44, 39, -23, 225 * s, 0.73],
      [1150, 48, 47, -21, 221 * s],
      [1220, 56, 52, -16, 215 * s, 0.68],
      [1250, 58, 52, -15, 211 * s, 0.63],
    ],
    q === 2 ? 11 : 7,
    0.89,
  );
  b.loft(
    color,
    [
      [1177, 68, 62, -18, 218 * s, 0.63],
      [1180, 72, 64, -17, 218 * s],
      [1186, 71, 64, -16, 218 * s],
      [1202, 70, 62, -16, 218 * s],
      [1276, 69, 65, -12, 211 * s],
      [1347, 78, 72, -5, 204 * s],
      [1408, 81, 72, 0, 188 * s],
      [1442, 69, 63, -6, 179 * s],
      [1461, 57, 52, -11, 167 * s],
      [1478, 35, 28, -10, 146 * s],
    ],
    q === 2 ? 10 : 7,
    0.9,
    1.81,
  );
  b.stitch((x, y, z) => [y - 1194, x + z]);
  // Relaxed hand. Finger lengths, distal joints, nails and an opposed thumb.
  b.loft(
    shade(skin, 0.92),
    [
      [772, 29, 12, 40, (209 + r) * s],
      [781, 42, 18, 39, 212 * s],
      [803, 45, 24, 35, 216 * s],
      [842, 39, 26, 26, 212 * s],
      [861, 31, 24, 22, 210 * s],
      [885, 31, 25, 18, 211 * s, 0.79],
    ],
    9,
    0.84,
  );
  if (q < 2) {
    b.loft(
      limb,
      [
        [707, 21, 9, 40, 203 * s],
        [723, 36, 15, 42, 209 * s],
        [785, 41, 16, 39, 213 * s],
      ],
      6,
      0.78,
    );
  } else {
    for (let i = 0; i < 4; i++) {
      const x = 70 - 21 * i,
        len = [74, 80, 74, 57][i],
        z = 210 + (i === 0 ? -2 : i === 3 ? 1 : 5) + r;
      b.loft(
        i % 2 === 0 ? skin : limb,
        [
          [783 - len, 4, 5, x + 4, (z - 16) * s],
          [789 - len, 8, 8, x + 4, (z - 14) * s],
          [799 - len, 9, 8, x + 4, (z - 11) * s],
          [783 - 0.52 * len, 10, 10, x + 2, (z - 4) * s],
          [789, 11, 11, x, z * s],
        ],
        7,
        0.91,
      );
      b.loft(
        shade(skin, 1.07),
        [
          [789 - len, 4, 1, x + 4, (z - 6) * s],
          [794 - len, 5, 1.34, x + 4, (z - 3) * s],
          [801 - len, 4, 1, x + 4, (z - 2) * s],
        ],
        6,
        0.74,
      );
    }
  }
  b.loft(
    shade(skin, 0.91),
    [
      [756, 7, 7, 88, 193 * s],
      [765, 12, 11, 88, 195 * s],
      [782, 14, 15, 83, 198 * s],
      [804, 16, 18, 75, 204 * s],
      [826, 19, 17, 60, 206 * s],
      [840, 14, 14, 46, 207 * s],
    ],
    8,
    0.91,
  );
  if (s === -1 && seed % 3 !== 0) {
    // Stylised sleeve patch on a portion of the company. Chevrons follow
    // the outside of the sleeve, with the eagle above the specialty field.
    const ink = color === blue ? 0xd9dbd5 : 0x273349;
    const front = (x, y) => [x - 3, y, -(277 - 0.0026 * x * x - 0.00079 * (y - 1337) ** 2)];
    for (let i = 0; i < 1 + (seed % 3); i++) {
      const y = 1271 + i * 13;
      b.line(ink, 4.1, front(-28, y + 19), front(0, y), front(28, y + 19));
    }
    b.line(ink, 4, front(-32, 1368), front(-17, 1352), front(0, 1349), front(17, 1352), front(32, 1368));
    b.line(ink, 4, front(0, 1342), front(0, 1359), front(6, 1360));
    b.line(ink, 2.9, front(-8, 1318), front(7, 1334));
    b.line(ink, 2.9, front(7, 1318), front(-8, 1334));
  }
}

function sailor(i, j) {
  const b = new Tailor(true),
    color = dress[i],
    skin = skins[j + 4 * (i % 2)],
    pants = i === 0 ? 0xe5e5df : shade(color, 0.89);
  for (const s of sides) {
    dressShoe(b, s, 2);
    slacks(b, s, pants, 2);
    arms(b, s, color, skin, 2, j + i);
  }
  b.loft(
    pants,
    [
      [874, 97, 140, -8],
      [903, 111, 178, -9],
      [930, 117, 185, -12],
      [985, 116, 182, -11],
      [1014, 109, 175, -11],
    ],
    16,
    0.78,
    2,
  );
  b.loft(
    i === 0 ? 0xf8f7ef : 0x25252a,
    [
      [967, 121, 188, -10],
      [973, 123, 189, -9],
      [1001, 121, 182, -9],
      [1005, 119, 181, -11],
    ],
    16,
    0.74,
  );
  b.box(0xb3924f, 115, 985, 0, 10, 33, 54);
  const rows = [
    [998, 109, 170, -10],
    [1012, 132, 182, -9],
    [1037, 141, 192, -11],
    [1056, 135, 187, -11, 0, 0.83],
    [1101, 128, 181, -9],
    [1189, 132, 184, -7],
    [1288, 133, 194, -3],
    [1366, 128, 207, -6],
    [1407, 118, 218, -9],
    [1443, 109, 212, -12],
    [1465, 89, 171, -12],
    [1484, 72, 103, -16],
    [1493, 66, 76, -13],
  ];
  b.loft(color, rows, 18, 0.84, 2.1);
  b.stitch((x, y, z) => [abs(z) - 160 - 0.065 * (y - 1020), y]);
  b.patch(rows, 1, -13, 13, 1005, 1366, 3, shade(color, 0.9), 3, 18);
  for (let k = 0; k < 5; k++) {
    const y = 1034 + 78 * k;
    b.patch(rows, 1, -5, 5, y - 5, y + 5, 8, shade(color, 0.69), 2, 2);
  }
  for (const s of sides) {
    const z = s * 83;
    b.patch(rows, 1, z - 47, z + 47, 1196, 1312, 6, shade(color, 0.923), 5, 6);
    b.patch(rows, 1, z - 48, z + 48, 1288, 1318, 9, color, 5, 2);
    b.patch(rows, 1, z - 5, z + 5, 1292, 1302, 12, shade(color, 0.61), 2, 2);
    b.patch(rows, 1, z - 48, z + 48, 1284, 1287, 8, shade(color, 0.53), 5, 1);
    b.grid(
      12,
      15,
      (u, v) => {
        const z = s * (5 + v * 64) * (1 - u);
        const y = 1359 + 125 * v;
        return [
          [128 - 66 * v ** 2 + 5 * u, y, z],
          v > 0.69 ? shade(skin, 0.74) : shade(i === 0 ? white : color, 0.66),
        ];
      },
      s > 0,
    );
    b.grid(
      10,
      14,
      (u, v) => {
        const y = 1360 + 125 * v + 32 * u * (1 - v);
        return [
          [130 - 69 * v ** 2 - 15 * u + 14 * sin(PI * u), y, s * (v * 66 + 3 + u * (97 - 47 * v))],
          shade(color, 1.07 - 0.29 * u),
        ];
      },
      s < 0,
    );
    b.line(shade(color, 0.81), 1.1, [126, 1365, 5 * s], [116, 1418, 34 * s], [61, 1482, 68 * s]);
  }
  const mesh = b.mesh('Ship’s company'),
    g = mesh.geometry.rotateY(Math.PI / 2);
  const head = crewHead({ skin, color: cover[i], variant: j + i * 3 + 1, detail: true, dress: true, beard: 0.09 })
    .children[0].geometry;
  // Dress uniforms and heads are one instance with their own blink shader.
  // Exclude the deck-only gaze and skin channels before joining the parts.
  head.deleteAttribute('anatomy');
  head.translate(0, 1.507, -0.009);
  const count = g.attributes.position.count;
  const seams = new Float32Array(head.attributes.position.count * 3);
  for (let k = 1; k < seams.length; k += 3) seams[k] = 5000;
  head.setAttribute('seams', new T.BufferAttribute(seams, 3));
  g.setAttribute('eyelid', new T.BufferAttribute(new Float32Array(count * 2), 2));
  const full = mergeGeometries([g, head]);
  return full;
}

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function closeMaterials(time) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.81, vertexColors: true });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  const movement = (shader) => {
    shader.uniforms.musterClock = time;
    shader.vertexShader =
      'uniform float musterClock; attribute vec2 eyelid;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec2 at=instanceMatrix[3].xz;
    float seed=fract(sin(dot(at,vec2(4.67,73.4)))*183.7);
    float t=musterClock*(.9+seed*.23)+seed*41.;
    float blink=1.-smoothstep(.018,.103,abs(mod(t+seed,3.14+seed*1.95)-.15));
    transformed.yz+=blink*eyelid;
    float chin=smoothstep(1.469,1.536,position.y);
    float yaw=.043*sin(t*.68)+.018*sin(1.79*t);
    vec2 turn=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*transformed.xz;
    transformed.xz=mix(transformed.xz,turn,chin);
    float breath=sin(1.61*t);
    transformed.y+=.003*breath*smoothstep(1.,1.48,position.y);
    transformed.z-=.0035*breath*smoothstep(1.,1.28,position.y);
    transformed.x+=.006*sin(t*.82)*smoothstep(.31,1.52,position.y);
   `,
      );
  };
  mat.onBeforeCompile = (shader) => {
    dressFabric(shader);
    movement(shader);
  };
  depth.onBeforeCompile = movement;
  return { mat, depth };
}
export function formationDetail(group, levels) {
  const time = { value: 0 },
    { mat, depth } = closeMaterials(time);
  const v = new T.Vector3(),
    eye = new T.Vector3(),
    m = new T.Matrix4(),
    frustum = new T.Frustum();
  const sphere = new T.Sphere(v, 2.08);
  const animate = (t) => {
    time.value = t;
  };
  animate.focus = (camera) => {
    group.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld),
    );
    eye.copy(camera.position).applyMatrix4(m.copy(group.matrixWorld).invert());
    let closeCount = 0;
    for (const level of levels) {
      let n = 0,
        k = 0;
      for (const matrix of level.list) {
        v.setFromMatrixPosition(matrix);
        v.y += 0.986;
        if (!frustum.intersectsSphere(sphere)) continue;
        if (eye.distanceToSquared(v) < 100) {
          if (!level.near) {
            const near = new T.InstancedMesh(sailor(level.i, level.j), mat, level.list.length);
            near.customDepthMaterial = depth;
            near.name = 'Ship’s company · inspection';
            near.castShadow = near.receiveShadow = true;
            near.frustumCulled = false;
            group.add(near);
            level.near = near;
          }
          level.near.setMatrixAt(k++, matrix);
        } else level.far.setMatrixAt(n++, matrix);
      }
      closeCount += k;
      const show = (obj, num) => {
        if (!obj) return;
        obj.count = num;
        obj.visible = num > 0;
        obj.frustumCulled = false;
        obj.instanceMatrix.needsUpdate = true;
      };
      show(level.far, n);
      show(level.near, k);
    }
    group.userData.inspectingRanks = closeCount;
  };
  return animate;
}
