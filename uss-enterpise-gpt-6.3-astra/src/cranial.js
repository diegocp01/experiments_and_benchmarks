import { mirror, glassGLSL } from './mirror.js';
import { portrait } from './portrait.js';
import { headMaterial } from './detail.js';
// Millimetre lofts for an HGU-25/P style split shell, liner, ear defenders,
// goggle frame and human head. Jaw datum is (0,0,0), forward is negative Z.
// Shape references: USN 030528-N-0295M-004, DVIDS 9283979 and the yellow
// HGU-24/P/25/P assembly photographed by Liferaft Store.
import * as T from 'three';
import { navalCover } from './dixie.js';

const TAU = 2 * Math.PI,
  sides = [-1, 1],
  { sin, cos, abs, max, min, exp } = Math;
const clay = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, metalness: 0.09 });
clay.onBeforeCompile = (shader) => headMaterial(shader, false);
enamel.onBeforeCompile = (shader) => headMaterial(shader, true);
const visor = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.13, metalness: 0.46 });
const clear = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.16,
  metalness: 0.17,
  transparent: true,
  opacity: 0.237,
  depthWrite: false,
});

// Reflect the current flight-deck map in both clear and smoked polycarbonate.
// Use the surface of the parent hull so a change of era also updates
// the reflected markings.
const deckArt = { value: null };
const worldToDeck = { value: new T.Matrix4() };
const deckVisible = { value: 0 };
clear.onBeforeRender = visor.onBeforeRender = (renderer, scene, camera, geometry, object) => {
  let ship = object;
  while (ship && !ship.userData.length) ship = ship.parent;
  const surface = ship?.userData.flightDeck;
  deckVisible.value = surface ? 1 : 0;
  deckArt.value = surface?.material.map ?? null;
  if (surface) worldToDeck.value.copy(surface.matrixWorld).invert();
};
clear.onBeforeCompile = visor.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, mirror, { deckArt, worldToDeck, deckVisible });
  shader.fragmentShader =
    glassGLSL +
    /* glsl */ `
      uniform sampler2D deckArt;
      uniform mat4 worldToDeck;
      uniform float deckVisible;
    ` +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
        // The normal already includes the head pose and instance transform.
        // Reflect the camera ray in world space, then intersect the deck in
        // its local coordinates (including the actual ship's length scale).
        vec3 eyeDir = normalize(vViewPosition);
        vec3 mirrorRay = reflect(-eyeDir, normal) * mat3(viewMatrix);
        vec3 lensPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 originDeck = (worldToDeck * vec4(lensPoint, 1.)).xyz;
        vec3 rayDeck = mat3(worldToDeck) * mirrorRay;
        vec2 landing = originDeck.xz + rayDeck.xz * (originDeck.y / max(.009, -rayDeck.y));
        vec2 deckUV = vec2(.5 + (landing.x + 6.) / 84., .5 - landing.y / 336.);
        vec3 paint = texture2D(deckArt, deckUV).rgb;
        float deckWidth = mix(18., 30., smoothstep(-85., -57., landing.y));
        float deckEdge = deckWidth + (1.-step(0., landing.x)) * 12. * smoothstep(-51., -43., landing.y);
        float onDeck = deckVisible * smoothstep(0., .13, originDeck.y) *
          (1.-smoothstep(deckEdge-2., deckEdge+2., abs(landing.x))) *
          (1.-smoothstep(152., 162., abs(landing.y))) * smoothstep(.015,.073,-rayDeck.y);

        // The same filtered sky and horizon illuminate the scenery. Keep the
        // sun glint from the standard BRDF, with a cool, partial mirror coat.
        #ifdef USE_ENVMAP
          vec3 reflectedSky = getIBLRadiance(eyeDir, normal, .084);
          float sceneLight = envMapIntensity;
        #else
          vec3 reflectedSky = getIndirectLightRadiance(reflect(-eyeDir,normal), normal, .12);
          float sceneLight = dot(reflectedSky,vec3(.333333));
        #endif
        float edgeGlint = pow(1. - clamp(dot(normal,eyeDir),0.,1.), 3.);
        vec3 coat = vec3(.105,.158,.184) + .21 * edgeGlint;
        vec3 deckBounce = (paint * vec3(.23,.31,.355) + vec3(.004,.006,.009)) * sceneLight;
        #ifdef OPAQUE
          outgoingLight += mix(coat * reflectedSky, deckBounce, onDeck);
        #else
          diffuseColor.a+=.57*edgeGlint;
          vec3 coating=vec3(.266,.306,.346)+.37*edgeGlint;
          outgoingLight+=mix(coating*reflectedSky,deckBounce*1.32,onDeck);
        #endif
        vec4 actual=reflectedDeck(lensPoint,mirrorRay);
        outgoingLight=mix(outgoingLight,outgoingLight*.47+actual.rgb*vec3(.34,.41,.48),actual.a*.79);
        #include <opaque_fragment>
      `,
    );
};

const tint = (c, v = 1) => new T.Color(c).multiplyScalar(v);
const blend = (a, b, t) => new T.Color(a).lerp(new T.Color(b), max(0, min(1, t)));
const g = (v, w) => exp(-((v / w) ** 2));
const clamp = (t) => max(0, min(t, 1));

// Build indexed surfaces directly, joining each periodic seam. The winding
// is set per patch so the same meshes work with front-sided instanced paint.
function batch(group, material, name, identity = 0) {
  const features = [];
  const p = [],
    c = [],
    idx = [];
  let lid, uv;
  function patch(nu, nv, fn, flip = false, loop = false) {
    const start = p.length / 3,
      k = nu + (loop ? 0 : 1);
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i < k; i++) {
        const [x, y, z, col, dy, dz, feature = 0, centre = 0] = fn(i / nu, j / nv, i, j);
        if (uv) uv.push(0, 0);
        if (material === clay) features.push(feature, centre, identity);
        if (dy !== undefined && !lid) lid = new Array((2 * p.length) / 3).fill(0);
        if (lid) lid.push((dy || 0) * 0.001, (dz || 0) * 0.001);
        p.push(x * 0.001, y * 0.001, z * 0.001);
        const rgb = col.isColor ? col : new T.Color(col);
        c.push(rgb.r, rgb.g, rgb.b);
        if (j < nv && i < nu) {
          const a = start + j * k + i,
            b = start + j * k + ((i + 1) % k);
          if (flip) idx.push(a, a + k, b, b, a + k, b + k);
          else idx.push(a, b, a + k, b, b + k, a + k);
        }
      }
  }
  function sph(x, y, z, w, h, d, col, r = 8, t = 4, tilt = 0) {
    patch(
      r,
      t,
      (u, v) => {
        const a = TAU * u,
          l = (v - 0.5) * 3.138,
          dy = h * sin(l),
          dz = -d * cos(l) * cos(a);
        return [
          x + w * sin(a) * cos(l),
          y + dy * cos(tilt) - dz * sin(tilt),
          z + dz * cos(tilt) + dy * sin(tilt),
          col,
        ];
      },
      true,
      true,
    );
  }
  function rod(a, b, r, col, N = 6) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      axis = end.clone().sub(start).normalize(),
      x = axis
        .clone()
        .cross(new T.Vector3(0, abs(axis.y) > 0.95 ? 0 : 1, abs(axis.y) > 0.95 ? 1 : 0))
        .normalize(),
      z = axis.clone().cross(x);
    patch(
      N,
      1,
      (u, v) => {
        const pos = (v ? end : start)
          .clone()
          .addScaledVector(x, r * cos(u * TAU))
          .addScaledVector(z, r * sin(u * TAU));
        return [pos.x, pos.y, pos.z, col];
      },
      false,
      true,
    );
  }
  function finish() {
    if (!idx.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    if (features.length) geo.setAttribute('anatomy', new T.Float32BufferAttribute(features, 3));
    if (material === clay && !lid) lid = new Float32Array((2 * p.length) / 3);
    if (lid) geo.setAttribute('eyelid', new T.Float32BufferAttribute(lid, 2));
    if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  function chart() {
    uv = new Array((p.length * 2) / 3).fill(0);
    lid = new Array((p.length * 2) / 3).fill(0);
    return { p, c, idx, lid, features, uv, identity };
  }
  return { patch, sph, rod, finish, chart };
}

export function crewHead({
  skin = 0xbd8364,
  color = 0xeeb330,
  variant = 0,
  detail = false,
  beard,
  year = 2012,
  safety = false,
  billet = '',
  dress = false,
} = {}) {
  const head = new T.Group();
  head.name = 'Deck crew • cranial';
  const seed = Math.abs(variant | 0),
    rand = (k) => Math.sin(seed * 11.391 + k * 8.254);
  const shooting = year === 2012 && billet === 'CAT';
  const clearLens = dress || (detail && seed % 3 !== 1);
  const matte = batch(head, clay, 'Face, fabric & padding', (seed * 0.61803398875) % 1),
    gloss = batch(head, enamel, 'Cranial & hardware'),
    lens = batch(head, clearLens ? clear : visor, 'Goggles');
  const shadow = 0x171a1b,
    graphite = 0x333631,
    tape = 0xd8dace,
    canvas = seed % 3 === 2 ? 0x514f3b : 0x373a30;
  const base = new T.Color(skin).multiply(new T.Color(1.115, 1.017, 0.962)),
    lips = base.clone().multiply(new T.Color(1.04, 0.705, 0.704)),
    darkLip = base.clone().multiply(new T.Color(0.34, 0.17, 0.16)),
    hair = dress ? [0x29221e, 0x47352a, 0x2e2823, 0x664939][seed % 4] : seed % 2 ? 0x3b2c24 : 0x241e1b;
  const jaw = 1 + rand(1) * 0.078,
    nose = 1 + rand(2) * 0.135,
    mouth = 24.8 + rand(4) * 3.35,
    whisker = beard ?? (seed % 7 === 3 ? 0.58 : seed % 4 === 1 ? 0.27 : 0.09);
  const hi = (n, m) => (detail ? m : n);

  // The sternocleidomastoids, larynx and nape continue under the collar.
  const neck = [
    [-75, 62, 65, 12],
    [-47, 53, 56, 13],
    [-35, 50, 53, 14],
    [-24, 49, 52, 14],
    [-13, 49, 53, 15],
    [4, 51, 55, 15],
    [28, 55, 58, 16],
    [46, 59, 62, 17],
    [64, 63, 69, 16],
    [95, 66, 65, 17],
  ];
  if (!detail || dress)
    matte.patch(
      hi(18, 36),
      neck.length - 1,
      (u, v, i, j) => {
        const a = TAU * u,
          [y, xr, zr, z0] = neck[j],
          angle = abs(a > Math.PI ? TAU - a : a),
          tendon = g(angle - 1.15 - y * 0.009, 0.228),
          r = 3.5 * tendon * g(y, 72),
          // Contact shadows from the collar, jaw and ear protectors.
          collar = g(y + 53, 20),
          jawShade = g(angle, 1.48) * g(y - 9, 39),
          earShade = g(angle - 1.59, 0.57) * g(y - 46, 31),
          nape = clamp((angle - 1.61) * 1.6) * clamp((y - 18 - 8 * cos(a * 3)) / 31),
          skinShade = tint(base, 0.77 + 0.116 * tendon - 0.41 * collar - 0.42 * jawShade - 0.32 * earShade);
        return [
          (xr + r) * sin(a),
          y,
          z0 - (zr + r + 4 * g(y + 24, 14) * g(sin(a), 0.19)) * cos(a),
          skinShade.lerp(tint(hair), nape * 0.84),
        ];
      },
      true,
      true,
    );

  if (detail && !dress) portrait(matte, base, seed, rand, jaw, clearLens);
  else {
    // Profile rows are height, temple radius, forward depth, and nape.
    // The eye sockets, zygoma, muzzle, nose and lip rolls share one surface.
    const profile = [
      [0, 6, 74, -62],
      [2, 16, 82, -49],
      [7, 27, 86, -27],
      [13, 36, 88, -5],
      [20, 45, 88, 24],
      [27, 52, 87, 42],
      [31, 55.5, 89, 49],
      [34, 57.7, 90, 54],
      [37, 59.5, 91, 59],
      [38.5, 60.3, 91, 61],
      [40.6, 61.1, 91, 64],
      [44, 63, 91, 70],
      [49, 65, 90, 73],
      [56, 67, 89, 77],
      [60, 68, 88, 80],
      [63, 69, 88, 82],
      [66, 70, 88, 83],
      [69, 71, 88, 84],
      [73, 72, 88, 87],
      [77, 73, 88, 88],
      [84, 74, 88, 90],
      [93, 75, 88, 91],
      [101, 76, 86, 93],
      [108, 76, 85, 94],
      [114, 76, 85, 96],
      [121, 77, 88, 97],
      [129, 78, 93, 97],
      [137, 78, 94, 96],
      [151, 77, 93, 93],
      [173, 73, 86, 85],
      [193, 59, 74, 72],
      [209, 38, 49, 51],
      [222, 3, 4, 6],
    ];
    const low = [0, 1, 2, 3, 4, 5, 7, 9, 11, 13, 15, 17, 19, 21, 24, 26, 28, 30, 32];
    // Sample the original head sections on a smooth curve in physical height.
    // Preserve the chin, mouth line and crown stations as exact interpolation knots.
    const rows =
      detail && !dress
        ? profile.flatMap((row, j) => {
            if (!j) return [row];
            const a = profile[j - 1],
              b = row,
              left = profile[Math.max(0, j - 2)],
              right = profile[Math.min(profile.length - 1, j + 1)];
            const dy = b[0] - a[0],
              n = Math.ceil(dy / (b[0] < 140 ? 1.44 : 5));
            return Array.from({ length: n }, (_, i) => {
              const t = (i + 1) / n;
              return b.map((v, k) => {
                const m0 = (v - left[k]) / (b[0] - left[0]),
                  m1 = (right[k] - a[k]) / (right[0] - a[0]);
                return a[k] + (v - a[k]) * t * t * (3 - 2 * t) + dy * t * (1 - t) * ((1 - t) * m0 - t * m1);
              });
            });
          })
        : detail || dress
          ? profile
          : low.map((i) => profile[i]);
    const lipLine = (x) =>
      38.1 -
      0.32 * g(x, 3.4) +
      0.59 * g(abs(x) - 5, 4.6) +
      (rand(7) * 1.64 + rand(16) * 0.97 * Math.sign(x)) * (x / mouth) ** 2;
    function face(a, j) {
      const [y, r, f, h] = rows[j],
        k = cos(a),
        t = sin(a),
        x = r * t * (1 + (jaw - 1) * g(y - 34, 39)),
        d = abs(x),
        front = clamp(k * 5),
        pos = (h - f) * 0.5;
      let z = pos - (h + f) * 0.5 * k;
      let col = tint(base, 0.58 + 0.42 * clamp(k + 0.18) - 0.24 * g(y - 26, 25) * g(k, 0.52));
      if (k > 0) {
        const cheek = g(d - 41, 18) * g(y - 83, 25),
          brow = g(d - 31, 18) * g(y - 129, 8),
          socket = g(d - 31, 18) * g(y - 111, 10);
        const bridge = g(d, 10 * nose) * g(y - 89, 29),
          tip = g(d, 10 * nose) * g(y - 72, 9),
          ala = g(d - 11 * nose, 5 * nose) * g(y - 68, 6);
        const cut = lipLine(x);
        const lipStrength = clamp((mouth - d) / 6),
          philtrum = g(d - 4, 2.8) * g(y - 53, 6);
        const upper = g(y - cut - 2.4, 2.8) * (0.88 + 0.17 * g(d - 5, 4)),
          lower = g(y - cut + 3.8, 3.1);
        const corner = g(d - mouth, 4) * g(y - 38, 5);
        z -=
          front *
          (11 * cheek +
            6.7 * brow -
            3 * socket +
            12.5 * bridge +
            11.7 * tip +
            10.8 * ala +
            1.32 * philtrum +
            5.8 * g(d - 15, 13) * g(y - 46, 20) +
            3.3 * g(d, 24) * g(y - 15, 11) +
            lipStrength * (3.1 * upper + 3.3 * lower - 0.83 * g(y - cut, 1.1)) -
            2.6 * corner -
            1.4 * g(d - 16 - (62 - y) * 0.47, 2.1) * g(y - 54, 14));
        col.multiplyScalar(
          0.94 +
            0.08 * cheek -
            0.13 * corner -
            0.145 * socket -
            0.31 * g(y - 62, 3.4) * g(d, 15) -
            0.18 * g(y - 27, 3) * g(d, 13),
        );
        const blush = g(d - 36, 23) * g(y - 62, 17) + 0.69 * (tip + ala);
        col.r *= 1 + 0.16 * blush;
        col.g *= 1 - 0.058 * blush;
        col.b *= 1 - 0.038 * blush;
        col.lerp(lips, lipStrength * clamp(upper + lower));
        col.lerp(darkLip, lipStrength * g(y - cut, 1.3));
        const beardLine = 24 + 0.74 * d + 32 * g(d, 16) - 22 * g(d - 22, 7);
        const shadowAmt = clamp((beardLine - y) / 13) * clamp((d - mouth + 2) / 5 + g(y - 17, 12) + g(y - 51, 7));
        col.lerp(tint(hair, 0.79), (whisker + 0.09) * shadowAmt);
        col.multiplyScalar(0.985 + 0.019 * rand(j * 71 + x * 0.13));
        col.multiplyScalar(1.02 - 0.21 * g(y - 113, 28) - 0.245 * g(y - 86, 9) * g(d - 39, 27));
      } else {
        const hairline = 44 + 5 * sin(x * 0.19 + 1) + 10 * abs(k);
        col.lerp(tint(hair), clamp((y - hairline + 15) / 32) * clamp(-k * 3) * 0.87);
      }
      if (detail && !dress && k > 0) {
        // Lower orbital rim, asymmetric cheeks, tear trough, nostril wings,
        // nasolabial fold and the pad of the chin. Coordinates are mm.
        const age = 0.52 + 0.41 * rand(82),
          side = Math.sign(x);
        const socket = g(d - 31, 16),
          crease = g(d - 18 - (64 - y) * 0.44, 1.46) * g(y - 51, 16);
        const fold = g(y - 100 - 0.18 * (d - 26), 1.36) * socket;
        const phil = g(d, 3.35) * g(y - 52, 7.5);
        const alar = g(d - 13 * nose, 4) * g(y - 69, 5);
        const nostril = g(d - 9 * nose, 3.21) * g(y - 65.6 - 0.26 * (d - 9), 1.81);
        const groove = g(y - 28, 2.36) * g(d, 15);
        const pad = g(y - 15, 11) * g(d, 24);
        const fineLip = g(y - lipLine(x) + 4, 3.7) * g(d, 17);
        z -=
          front *
          ((2.43 * rand(101) + 0.65) * pad +
            (0.85 * side * rand(88) + rand(201) * 3.6) * g(d - 34, 26) * g(y - 73, 28) +
            2.2 * alar +
            0.8 * fineLip -
            0.82 * groove -
            0.45 * phil -
            1.35 * age * crease -
            1.22 * age * fold -
            3.2 * nostril +
            1.5 * age * socket * g(y - 104, 3.2) -
            1.1 * g(y - 88, 13) * g(d - 25, 7) +
            0.85 * side * g(d - 23, 6) * g(y - 38, 5));
        col.multiplyScalar(
          1.065 - 0.18 * age * crease - 0.94 * nostril - 0.049 * phil - 0.22 * age * fold - 0.16 * groove,
        );
        col.r *= 1 + 0.098 * fineLip + 0.078 * g(d - 36, 18) * g(y - 71, 21);
      }
      if (dress) {
        // Distinct cheek widths, chins, brow depth and ear alignment within
        // the same fitted cap. Older sailors have a stronger nasolabial fold.
        z -= front * (rand(101) * 2.43 * g(y - 19, 18) + rand(201) * 3.8 * g(d - 38, 21) * g(y - 87, 19));
        col.multiplyScalar(
          1.055 +
            0.111 * rand(122) * g(y - 74, 13) -
            0.26 * g(y - 139, 16) -
            0.041 * g(d - 19 - (61 - y) * 0.43, 2.6) * g(y - 50, 19),
        );
      }
      return [x, y, z, col, 0, 0, dress ? 0 : 1];
    }
    const around = dress ? 84 : hi(36, 144);
    matte.patch(
      around,
      rows.length - 1,
      (u, v, i, j) => {
        const f = (u - 0.5) * 2;
        return face(Math.PI * (0.373 * f + 0.627 * f ** 3), j);
      },
      true,
      true,
    );
    // Dark inset at the meeting of the lips, following the muzzle exactly.
    const jawLine = rows.findIndex(([y]) => y === 38.5);
    matte.patch(hi(10, 22), 1, (u, v) => {
      const x = mouth * (2 * u - 1),
        a = Math.asin(x / (60.3 * (1 + (jaw - 1) * g(4.5, 39))));
      const line = lipLine(x);
      return [
        x,
        line + (0.58 - 1.16 * v) * sin(Math.PI * u) ** 0.51,
        face(a, jawLine)[2] - (detail ? 1.95 : 1.45),
        tint(darkLip, 0.66),
        0,
        0,
        dress ? 0 : 1,
      ];
    });
    for (const s of sides) {
      if (!detail || dress)
        matte.sph(s * 9.6 * nose, 65, -98.5, 3.6, 1.62, 2.2, tint(darkLip, 0.53), hi(6, 11), hi(3, 6), -0.34);
      if (detail) {
        matte.sph(74 * s, 88, 6, 7, 18, 13, tint(base, 0.75), 10, 7, 0.12);
        matte.sph(74 * s, 103, 7, 9, 25, 16, tint(base, 0.78), 10, 8, 0.11);
      }
    }
    // Interpolate the facial loft at each lid vertex. The corneas bulge
    // forward from the recessed orbits and taper into the inner canthi.
    if (clearLens) {
      const depth = (x, y) => {
        const j = rows.findIndex((row) => row[0] >= y);
        const z = (k) => face(Math.asin(x / (rows[k][1] * (1 + (jaw - 1) * g(rows[k][0] - 34, 39)))), k)[2];
        return T.MathUtils.lerp(z(j - 1), z(j), (y - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0]));
      };
      for (const s of sides) {
        const center = s * (30.5 + rand(13) * 1.6);
        const eye = (u, v) => {
          const a = 2 * u - 1,
            x = center + a * 13.7,
            y =
              111 +
              (v * (8.1 + 0.58 * rand(12)) - 3.13) * sin(Math.PI * u) ** 0.76 +
              a * s * (1.04 + 0.52 * rand(4)) +
              0.48 * s * rand(73);
          const z = depth(x, y) - (0.96 + 2.9 * sin(Math.PI * u) ** 1.42 + 0.81 * sin(v * Math.PI));
          return [x, y, z];
        };
        const iris = dress
          ? [0x554532, 0x40332b, 0x4a5854, 0x524033, 0x39342d][seed % 5]
          : seed % 2
            ? 0x554535
            : 0x544531;
        matte.patch(
          36,
          11,
          (u, v) => {
            const [x, y, z] = eye(u, v),
              r = Math.hypot(x - center - 0.43, y - 112);
            let col = blend(dress ? 0xb2a092 : 0x988674, 0x644836, clamp(abs(2 * u - 1) ** 3 + v ** 4 * 0.51));
            col.lerp(tint(iris, clamp(5.95 - r) * (0.81 + 0.15 * rand(v * 93))), clamp(6.2 - r));
            col.lerp(tint(0x110e0b), clamp(3.42 - r));
            const slide = dress ? 0 : (0.16 - v) * 7.94 * sin(Math.PI * u) ** 0.76;
            return [x, y, z, col, slide, 0, dress ? 0 : 2, center];
          },
          true,
        );
        for (const k of [0, 1]) {
          matte.patch(
            22,
            5,
            (u, v) => {
              const [x0, y0, z0] = eye(u, k);
              const x = center + (x0 - center) * (1 + v * 0.37),
                y = y0 + (k ? 1 : -1) * v * (2 + 7 * sin(Math.PI * u));
              const z = T.MathUtils.lerp(z0 - 0.21, depth(x, y) + 0.64, v ** 1.21) - 0.6 * sin(Math.PI * v * 2);
              const col =
                v === 0
                  ? k
                    ? hair
                    : tint(lips, 0.57)
                  : tint(base, 0.84 + 0.086 * sin(v * 8) - 0.22 * g(v - 0.61, 0.123));
              const glide = dress ? 0 : (0.16 - k) * 7.97 * sin(Math.PI * u) ** 0.76 * (1 - v);
              return [x, y, z, col, glide, -Math.abs(glide) * v * 0.55, dress ? 0 : 1];
            },
            k === 1,
          );
        }
        const [x, y, z] = eye(0.459, 0.74);
        if (dress) {
          matte.sph(x, y, z - 0.18, 0.55, 0.55, 0.38, 0xf9f6e5, 7, 4);
          // One curved flap above each eye. At attention the lids occasionally
          // close across the cornea while the whole formation holds position.
          matte.patch(
            26,
            6,
            (u, v) => {
              const top = eye(u, 1),
                low = eye(u, 0);
              const t = sin(Math.PI * u) ** 0.77;
              const h = top[1] - low[1] + 0.6 * t;
              const d = depth(top[0], top[1] + v * 5.1 * t) - 0.94;
              const z = top[2] - 0.76 * t - 0.22;
              return [
                top[0],
                top[1] - 0.3 * t + v * 5.1 * t,
                z + (d - z) * v * v,
                tint(base, 0.59 + 0.19 * v - 0.28 * (1 - v) ** 9),
                -h * (1 - v),
                -2.94 * t * v * (1 - v),
              ];
            },
            true,
          );
        } else {
          // Tapered individual brow hairs follow the orbit toward the temple.
          for (let i = 0; i < 143; i++) {
            const u = (i + 0.5) / 143,
              start = 11 + 41 * u,
              baseY = 120 + 5.2 * sin(3.3 * u) - 2.4 * u + rand(305 + i) * 1.88;
            const h = 3.15 + 1.09 * rand(i + 401) - u * 3.8;
            matte.patch(
              1,
              3,
              (v, t) => {
                const bx = start + (1.67 + 3 * u) * t + 0.54 * (v - 0.5) * (1 - 0.77 * t),
                  by = baseY + t * h + 0.63 * sin(Math.PI * t);
                return [s * bx, by, depth(bx, by) - 1.78, tint(hair, 0.92 + 0.44 * rand(i + 92)), 0, 0, 3];
              },
              s > 0,
            );
          }
          for (let i = 1; i < 30; i++) {
            const a = i / 30;
            matte.patch(
              1,
              2,
              (u, t) => {
                const [xx, yy, zz] = eye(a, 1);
                return [
                  xx + (u - 0.5) * 0.35 * (1 - 0.8 * t) + s * t * 1.3,
                  yy + t * (0.8 + 1.45 * a),
                  zz - 0.4 - t * 2.2,
                  tint(hair, 0.78),
                  0,
                  0,
                  4,
                ];
              },
              true,
            );
          }
        }
        matte.patch(
          26,
          3,
          (u, v) => {
            const x = 11 + 42 * u,
              y = 120 + 4.4 * sin(Math.PI * u) - u * 2 + v * (5.15 - u * 2) * sin(Math.PI * u) ** 0.43;
            return [s * x, y, depth(x, y) - 1.34, tint(hair, 1.86 - v * 0.31), 0, 0, 3];
          },
          s === 1,
        );
      }
    }
  }
  if (dress) {
    navalCover(matte, { base, hair, seed, color, cap: dress !== 'uncovered' });
    matte.finish();
    head.name = 'Enlisted sailor';
    return head;
  }
  // Split cranial. Each moulded shell curls back into a dark binding at the
  // forehead/nape, leaving the web of the cap visible across the crown.
  const shell = (a, t, h = 0) => [
    (98 + h) * sin(a),
    141 + (111 + h) * cos(a) * cos(t),
    2 + (122 + h) * cos(a) * sin(t),
  ];
  const shellColor = tint(shooting ? 0x176440 : color, year === 1963 ? 0.84 : 0.97);
  matte.patch(
    hi(12, 28),
    hi(8, 18),
    (u, v) => {
      const a = (2 * u - 1) * 1.56,
        t = -1.7 + 4.12 * v;
      return [...shell(a, t, -7 + 1.3 * cos(a * 25)), tint(canvas, 0.72 + 0.17 * cos(a * 16))];
    },
    true,
  );
  for (const back of [false, true]) {
    const start = back ? 0.172 : -1.491,
      end = back ? 2.05 : -0.173;
    const sh = (u, v, h = 0) => {
      const t = start + (end - start) * v + (back ? 0.19 * v ** 3 : -0.037 * (1 - v) ** 3) * cos(u * 2);
      const a = u * (1.39 - 0.26 * (back ? v : 1 - v) ** 2);
      return shell(a, t, h);
    };
    const nu = hi(12, 32);
    gloss.patch(
      nu,
      hi(7, 17),
      (u, v) => {
        const amount =
          0.98 - 0.15 * abs(2 * u - 1) ** 3 - 0.08 * abs(2 * v - 1) ** 5 + 0.023 * sin(u * 11 + v * 17);
        return [...sh(2 * u - 1, v), tint(shellColor, amount)];
      },
      true,
    );
    const rimFn = (e, t, h) =>
      e === 0 ? sh(2 * t - 1, 0, h) : e === 1 ? sh(1, t, h) : e === 2 ? sh(1 - 2 * t, 1, h) : sh(-1, 1 - t, h);
    for (let e = 0; e < 4; e++) {
      matte.patch(e % 2 ? hi(7, 17) : nu, 2, (u, v) => {
        const p = rimFn(e, u, -v * 8.8);
        return [...p, v === 0 ? tint(shellColor, 0.76) : graphite];
      });
    }
    if (safety && year > 1963) {
      // Cross on the white cranial of the safety observer.
      for (const [width, span] of [
        [0.46, 0.092],
        [0.148, 0.29],
      ])
        gloss.patch(10, 8, (u, v) => [...sh(width * (u - 0.5), 0.37 + span * (v - 0.5), 1.22), 0x236a40], true);
    }
    if (year === 1963) continue;
    if (shooting) {
      // The green-back shooter in the Big E's final cruise book has
      // alternating orange and white panels across both shell halves.
      for (let band = 0; band < 5; band++) {
        const a = -0.591 + 0.2364 * band;
        gloss.patch(
          7,
          21,
          (u, v) => [...sh(a + 0.2365 * u, 0.035 + 0.896 * v, 1.11), band % 2 === 0 ? 0xd85c22 : 0xebe6d6],
          true,
        );
      }
      for (const s of sides)
        for (const t of [0.11, 0.7, 0.889]) gloss.sph(...sh(0.786 * s, t, 1.37), 3.7, 3.6, 3.57, 0xb0a481, 10, 6);
      continue;
    }
    for (const s of sides) {
      // White tape follows the compound curve, with separate tape tabs.
      const width = year === 1986 ? 0.105 : seed % 4 === 2 ? 0.23 : 0.148,
        mid = seed % 4 === 2 ? 0.42 : 0.51;
      gloss.patch(
        hi(2, 5),
        hi(7, 15),
        (u, v) => {
          const a = mid + width * (u - 0.5) + (back ? 0.055 : -0.04) * v;
          return [...sh(s * a, 0.046 + 0.904 * v, 1.47), tint(tape, 0.9 + 0.075 * v)];
        },
        s > 0,
      );
      for (const t of [back ? 0.062 : 0.135, back ? 0.826 : 0.912]) {
        const point = sh(0.792 * s, t, 0.5);
        gloss.sph(...point, 3.47, 3.46, 3.68, 0x777974, hi(5, 9), hi(3, 5));
      }
      if (detail) {
        for (let k = 0; k < 4; k++)
          gloss.patch(
            4,
            1,
            (u, v) => [...sh(s * (0.114 + 0.204 * u), 0.42 + k * 0.056 + v * 0.024, 1), tint(shellColor, 0.65)],
            s > 0,
          );
        for (const a of [0.91, 1.16]) {
          const a1 = sh(s * a, 0.53, 1),
            a2 = sh(s * a, 0.33, 1);
          gloss.rod(a1, a2, 1.32, tint(shellColor, 0.81));
        }
      }
    }
    if (!safety && (seed % 4 !== 1 || back)) {
      const pos = back ? 0.674 : 0.098;
      gloss.patch(
        hi(4, 12),
        3,
        (u, v) => [...sh(0.528 * (u - 0.5), pos + v * (back ? 0.137 : 0.174), 1.5), tape],
        true,
      );
      // Small dark stencil applied to the rear tape only.
      if (back && detail) {
        const digits = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'];
        for (let k = 0; k < 2; k++)
          for (const seg of digits[(seed * 7 + 3 * k + 2) % 10]) {
            const horizontal = 'adg'.includes(seg),
              ax = 0.089 * k - 0.045,
              tx = 'bc'.includes(seg) ? 0.024 : 'ef'.includes(seg) ? -0.024 : 0,
              ty =
                seg === 'a' ? -0.045 : seg === 'd' ? 0.045 : seg === 'g' ? 0 : 'bf'.includes(seg) ? -0.024 : 0.024;
            gloss.patch(
              1,
              1,
              (u, v) => [
                ...sh(
                  ax + tx + (u - 0.5) * (horizontal ? 0.048 : 0.011),
                  pos + 0.069 + ty + (v - 0.5) * (horizontal ? 0.011 : 0.046),
                  1.83,
                ),
                graphite,
              ],
              true,
            );
          }
      }
    }
  }

  // Oval cups: soft rolled gasket, plastic shell with a stiffening bead,
  // steel yoke down from the headband and small adjustment pivots.
  const cup =
    year === 1963
      ? 0x353a36
      : shooting || billet === 'DRIVER' || (seed % 4 !== 1 && ['DIR', 'FLY', 'V2', 'PC'].includes(billet))
        ? year === 1986
          ? 0xc9c0ac
          : 0xb99d72
        : seed % 3 === 1
          ? 0x52604c
          : 0x688271;
  const muff = [
    [69, 0.69, shadow],
    [72, 0.92, graphite],
    [79, 1, 0x252827],
    [86, 0.96, shadow],
    [89, 0.86, shadow],
    [90, 0.91, cup],
    [94, 0.91, cup],
    [96, 0.86, tint(cup, 0.73)],
    [102, 0.84, cup],
    [111, 0.69, cup],
    [117, 0.51, cup],
    [118, 0.0001, cup],
  ];
  for (const s of sides) {
    gloss.patch(
      hi(16, 28),
      muff.length - 1,
      (u, v, i, j) => {
        const [x, r, col] = muff[j],
          a = TAU * u;
        const y = 59 * r * cos(a),
          z = 46 * r * sin(a);
        return [s * (x + 0.048 * y), 108 + y - 0.105 * z, 7 + z + 0.105 * y, tint(col, 0.84 + 0.14 * cos(a))];
      },
      s < 0,
      true,
    );
    for (const k of sides) {
      const joint = [s * 103, 107 - 4 * k, 44 * k + 6];
      const bend = [s * 105, 145 - 2 * k, 33 * k + 9];
      const top = [s * 93, 174, 13 * k + 9];
      gloss.rod(joint, bend, 2.78, graphite);
      gloss.rod(bend, top, 2.78, graphite);
      gloss.sph(...joint, 7.72, 7.12, 5.81, 0x252a25, hi(6, 12), hi(3, 6));
      if (detail) {
        gloss.sph(...bend, 2.86, 2.86, 2.86, graphite, 6, 4);
        gloss.sph(...top, 3, 3, 3, graphite, 6, 4);
        gloss.sph(joint[0] + s * 4, joint[1], joint[2] + k * 3, 4.23, 4.13, 4.47, 0x778078, 9, 5);
        gloss.rod(top, [s * 79, 193, 12 * k + 8], 2.45, shadow);
      }
    }
    gloss.rod([s * 94, 171, -7], [s * 94, 171, 24], 5.03, shadow);
    gloss.rod([s * 79, 192, -4], [s * 93, 172, -4], 4.59, graphite);
    gloss.rod([s * 79, 192, 21], [s * 93, 172, 21], 4.59, graphite);
    if (detail) {
      gloss.patch(
        4,
        4,
        (u, v) => {
          const z = 19 * (u - 0.5),
            y = 26 * (v - 0.5);
          return [s * (118.7 - 0.27 * ((y / 11) ** 2 + (z / 9) ** 2)), 107 + y, 7 + z, 0x34473a];
        },
        s === 1,
      );
      for (let j = -1; j <= 1; j++)
        gloss.rod([119 * s, 107 + 4 * j, 1], [119 * s, 107 + 4 * j, 12], 0.61, 0x92a798);
    }
    // Webbing under the jaw and around the back of each ear cup.
    const belt = [
      [0, -2.5, -70],
      [21, -0.4, -64],
      [36, 7, -55],
      [49, 20, -44],
      [59.5, 39, -32],
      [69.5, 59, -24],
      [77, 77, -15],
      [79, 104, -8],
    ];
    const strap = (i, t, buckle = 0) => {
      const l = Math.floor(i),
        fraction = i - l;
      const [x, y, z] = belt[l].map((v, k) => v + fraction * ((belt[l + 1] || belt[l])[k] - v));
      const r = (x - t * 0.26 * clamp(x / 40)) * (1 + (jaw - 1) * g(y - 34, 37));
      const point = detail ? matte.webbing(r, y - 0.23 * t, z + t) : [r, y - 0.23 * t, z + t];
      return [s * (point[0] + buckle), point[1], point[2]];
    };
    const strips = hi(2, 6);
    for (const front of [true, false]) {
      matte.patch(
        strips,
        hi(7, 21),
        (u, v, i, j) => [
          ...strap(j / hi(1, 3), (u - 0.5) * 19.6),
          tint(canvas, front ? 0.83 + 0.4 * sin(u * Math.PI) : 0.73),
        ],
        front === s > 0,
      );
    }
    if (detail) {
      for (const edge of [-8.8, 8.8])
        for (let k = 0; k < 21; k++) matte.rod(strap(k / 3, edge), strap((k + 1) / 3, edge), 0.84, 0x585542, 6);
    }
    if (s === -1) {
      for (const j of [3, 4]) gloss.rod(strap(j, -10, 1.9), strap(j, 10, 1.9), 1.65, 0x83847f);
      for (const t of [-10, 10]) gloss.rod(strap(3, t, 1.9), strap(4, t, 1.9), 1.65, 0x83847f);
      matte.rod(strap(4, -8, 2.1), strap(4, 8, 2.1), 2.32, shadow);
    }
    matte.patch(
      hi(6, 10),
      2,
      (u, v) => {
        const a = u * 1.68;
        return [
          s * (89 * cos(a)),
          99 + 24 * v + 8 * sin(a),
          9 + 100 * sin(a),
          tint(canvas, 0.99 - 0.22 * abs(v - 0.5)),
        ];
      },
      s === 1,
    );
  }

  // A continuous bent shield with a raised bridge over the nose and
  // moulded vents along its upper lip. Smoked shields use a subtle gradient
  // for instanced crew under hemispheric light.
  const shield = (a, t, w = 0, h = 0) => {
    const r = abs(a),
      round = 1 - (2 * t - 1) ** 6 * 0.084;
    const lo = 84 + 16.8 * g(a, 0.158) + 8 * r ** 4,
      hi = 142 - 8 * r ** 4;
    const x = a * (79 + w) * round,
      y = lo + (hi - lo) * t + (2 * t - 1) * w;
    return [x, y, -129 + 0.00855 * x * x + 4.21 * (2 * t - 1) ** 2 + h];
  };
  const nx = hi(16, 32),
    ny = hi(5, 10);
  lens.patch(
    nx,
    ny,
    (u, v) => {
      const a = 2 * u - 1;
      const shine = clamp((v - 0.23) * 1.2 + 0.11 * cos(4 * u));
      return [...shield(a, v), clearLens ? 0x728e99 : blend(0x10191d, 0x477084, 0.92 * shine ** 2)];
    },
    true,
  );
  const rim = [
    [-1, 0.71, 0x242b2b],
    [1, -2, 0x49504a],
    [4, -2, 0x363a37],
    [6, 1, 0x171918],
    [7, 9, graphite],
    [5, 20, shadow],
  ];
  const perimeter = 2 * nx + 2 * ny;
  const rimPoint = (u, v, i, j) => {
    const [w, h, c] = rim[j];
    const a = i <= nx ? (2 * i) / nx - 1 : i <= nx + ny ? 1 : i <= 2 * nx + ny ? 1 - (2 * (i - nx - ny)) / nx : -1;
    const t = i <= nx ? 0 : i <= nx + ny ? (i - nx) / ny : i <= 2 * nx + ny ? 1 : 1 - (i - 2 * nx - ny) / ny;
    return [...shield(a, t, w, h + clamp(h / 20) * a * a * 5.5), c];
  };
  matte.patch(perimeter, rim.length - 1, rimPoint, false, true);
  if (clearLens)
    matte.patch(
      perimeter,
      2,
      (u, v, i, j) => {
        const [x, y, z] = rimPoint(u, 0, i, 0),
          [a, b, d] = rimPoint(u, 0, i, 5);
        return [x + (a - x) * v, y + (b - y) * v, z + (d - z) * v, 0x181a19];
      },
      true,
      true,
    );
  for (const s of sides) {
    matte.patch(
      4,
      2,
      (u, v) => [s * (80 + 9 * sin(1.8 * u)), 100 + 26 * v + 5 * u, -73 + 67 * u, v === 0.5 ? 0x383d37 : shadow],
      s > 0,
    );
    if (clearLens)
      matte.patch(
        4,
        2,
        (u, v) => [s * (80 + 9 * sin(1.8 * u)), 100 + 26 * v + 5 * u, -73 + 67 * u, shadow],
        s < 0,
      );
    gloss.rod([s * 86, 96, -59], [s * 86, 131, -59], 3.35, 0x646759);
    if (detail) {
      for (let n = 1; n < 9; n++)
        matte.rod(shield((n * s) / 10, 1, 5, 3), shield((n * s) / 10, 1, 5, 11), 1.73, shadow);
      gloss.rod([s * 84, 96, -67], [s * 84, 132, -67], 2.25, graphite);
      for (const y of [105, 121]) gloss.sph(s * 89, y, -43, 2.18, 3.16, 3.16, 0x797e75, 6, 4);
    }
  }
  // Optional intercom boom on the director's left ear defender.
  if (seed % 4 === 0 || seed === 94) {
    const path = [
      [114, 103, -7],
      [114, 83, -26],
      [99, 59, -65],
      [76, 46, -88],
      [49, 41, -104],
      [26, 40, -109],
    ];
    gloss.sph(...path[0], 11, 12, 13, shadow, hi(6, 12), hi(3, 6));
    for (let k = 1; k < path.length; k++) gloss.rod(path[k - 1], path[k], 2.48, graphite);
    matte.sph(26, 40, -109, 16.4, 8.8, 8.8, 0x212221, hi(7, 14), hi(4, 8));
    if (detail) {
      const cable = [
        [89, 82, 19],
        [84, 52, 22],
        [76, 21, 25],
        [65, -12, 29],
        [61, -42, 35],
        [58, -70, 38],
      ];
      for (let k = 1; k < cable.length; k++) gloss.rod(cable[k - 1], cable[k], 1.76, shadow);
    }
  }
  matte.finish();
  if (detail && clearLens && (billet === 'CAT' || billet === 'DIR')) {
    const lead = new T.Vector2();
    const face = head.children[0];
    face.material = clay.clone();
    face.material.onBeforeCompile = (shader) => headMaterial(shader, false, lead);
    head.userData.lead = lead;
  }
  gloss.finish();
  lens.finish();
  return head;
}
