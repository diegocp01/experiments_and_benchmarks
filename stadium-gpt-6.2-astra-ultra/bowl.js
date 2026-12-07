// Stadium seating is swept around a rounded horseshoe. Each measured bay owns its
// terrace, access stair, canopy ribs and the supporters seated between them.
export function buildBowl({ THREE: T, scene }) {
  const root = new T.Group();
  root.name = 'Grandstands';
  scene.add(root);
  const TAU = Math.PI * 2;
  let seed = 0x16af782b;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const pick = (a) => a[Math.floor(random() * a.length)];
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const color = (v) => new T.Color(v);
  const sharedMatrix = new T.Matrix4();
  const object = new T.Object3D();
  function transform(pos, angle, scale = [1, 1, 1]) {
    object.position.copy(pos);
    object.rotation.set(0, angle, 0);
    object.scale.set(...scale);
    object.updateMatrix();
    return object.matrix.clone();
  }
  // Distances follow the middle of the seating rake, so access stairs fan out
  // into wedges around the corners and run straight on the touchline.
  const referenceRadius = 19,
    cut = 1.24,
    curves = [];
  function arc(cx, cz, a, b) {
    curves.push({
      length: (a - b) * referenceRadius,
      get(t, d, y) {
        const ang = a + (b - a) * t,
          nx = Math.cos(ang),
          nz = Math.sin(ang);
        return { p: V(cx + nx * (10 + d), y, cz + nz * (10 + d)), nx, nz };
      }
    });
  }
  function straight(x, z, ex, ez, nx, nz) {
    curves.push({
      length: Math.hypot(ex - x, ez - z),
      get(t, d, y) {
        return { p: V(x + (ex - x) * t + d * nx, y, z + (ez - z) * t + d * nz), nx, nz };
      }
    });
  }
  arc(47, 28, cut, 0);
  straight(57, 28, 57, -28, 1, 0);
  arc(47, -28, 0, -Math.PI / 2);
  straight(47, -38, -47, -38, 0, -1);
  arc(-47, -28, -Math.PI / 2, -Math.PI);
  straight(-57, -28, -57, 28, -1, 0);
  arc(-47, 28, Math.PI, Math.PI - cut);
  const length = curves.reduce((n, c) => n + c.length, 0);
  function sample(s, d, y) {
    let len = Math.max(0, Math.min(length, s));
    for (let i = 0; i < curves.length; i++) {
      const c = curves[i];
      if (len <= c.length || i === curves.length - 1) return c.get(len / c.length, d, y);
      len -= c.length;
    }
  }
  const pt = (s, d, y) => sample(s, d, y).p;
  const bays = 28,
    span = length / bays;

  class Faces {
    constructor() {
      this.vertices = [];
      this.colors = [];
      this.normals = [];
    }
    tri(a, b, c, col) {
      const n = V(0, 0, 0).crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      for (const v of [a, b, c]) {
        this.vertices.push(v.x, v.y, v.z);
        this.normals.push(n.x, n.y, n.z);
        this.colors.push(col.r, col.g, col.b);
      }
    }
    quad(a, b, c, d, shade) {
      const col = shade.isColor ? shade : color(shade);
      this.tri(a, b, c, col);
      this.tri(a, c, d, col);
    }
    strip(s1, s2, d1, y1, d2, y2, shade, steps = 4) {
      for (let i = 0; i < steps; i++) {
        const a = s1 + ((s2 - s1) * i) / steps,
          b = s1 + ((s2 - s1) * (i + 1)) / steps;
        this.quad(pt(a, d1, y1), pt(b, d1, y1), pt(b, d2, y2), pt(a, d2, y2), shade);
      }
    }
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
      return g;
    }
    finish(material, cast = true, receive = true) {
      const mesh = new T.Mesh(this.geometry(), material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      root.add(mesh);
      return mesh;
    }
  }
  const concrete = new Faces(),
    painted = new Faces(),
    membrane = new Faces(),
    lamps = new Faces();
  const metal = new Faces();
  const concreteMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide });
  const paintedMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, side: T.DoubleSide });
  const metalMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.38,
    side: T.DoubleSide
  });
  const roofMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.63,
    metalness: 0.12,
    side: T.DoubleSide
  });
  // World-scaled aggregate and mild panel weathering stay put as the camera orbits.
  const gritBytes = new Uint8Array(96 * 96 * 4);
  let noiseState = 591177;
  for (let i = 0; i < gritBytes.length; i += 4) {
    noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
    const grain = noiseState >>> 24;
    gritBytes[i] = grain;
    gritBytes[i + 1] = grain;
    gritBytes[i + 2] = grain;
    gritBytes[i + 3] = 255;
  }
  const grit = new T.DataTexture(gritBytes, 96, 96);
  grit.wrapS = grit.wrapT = T.RepeatWrapping;
  grit.generateMipmaps = true;
  grit.minFilter = T.LinearMipmapLinearFilter;
  grit.magFilter = T.LinearFilter;
  grit.needsUpdate = true;
  function grainFinish(mat, amplitude) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.aggregateMap = { value: grit };
      sh.uniforms.aggregateAmount = { value: amplitude };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 aggregateUV;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\naggregateUV=position.xz+position.y*vec2(.37,.71);'
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec2 aggregateUV;uniform sampler2D aggregateMap;uniform float aggregateAmount;'
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float mottling=.68*texture2D(aggregateMap,aggregateUV*.012).r+.32*texture2D(aggregateMap,aggregateUV*.27).r;
          diffuseColor.rgb*=1.+aggregateAmount*(mottling-.5);
        `
        );
    };
  }
  grainFinish(concreteMat, 0.24);
  grainFinish(roofMat, 0.105);

  const beams = [],
    beamColors = [],
    squareBeams = [],
    squareColors = [],
    roofBeams = [],
    roofColors = [];
  const up = V(0, 1, 0),
    q = new T.Quaternion();
  function beam(a, b, r, c, square = false, width = 1, cast = false) {
    const axis = b.clone().sub(a),
      len = axis.length();
    if (len < 0.002) return;
    q.setFromUnitVectors(up, axis.divideScalar(len));
    const matrix = sharedMatrix.compose(a.clone().lerp(b, 0.5), q, V(r * width, len, r)).clone();
    if (square) {
      squareBeams.push(matrix);
      squareColors.push(c);
    } else if (cast) {
      roofBeams.push(matrix);
      roofColors.push(c);
    } else {
      beams.push(matrix);
      beamColors.push(c);
    }
  }
  function instances(geometry, material, matrices, colors, cast, receive) {
    const m = new T.InstancedMesh(geometry, material, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      m.setMatrixAt(i, matrices[i]);
      if (colors) m.setColorAt(i, colors[i].isColor ? colors[i] : color(colors[i]));
    }
    m.castShadow = cast;
    m.receiveShadow = receive;
    m.computeBoundingSphere();
    root.add(m);
    return m;
  }
  const rows = [];
  for (let i = 0; i < 11; i++)
    rows.push({ i, d: 0.35 + i * 0.78, y: 1.02 + i * 0.57, depth: 0.78, rise: 0.57, upper: false });
  for (let i = 0; i < 11; i++)
    rows.push({ i, d: 10.75 + i * 0.86, y: 8.78 + i * 0.69, depth: 0.86, rise: 0.69, upper: true });
  const seatMats = [],
    seatColors = [],
    people = [],
    personColors = [],
    skins = [],
    hairs = [],
    trousers = [],
    phases = [];
  const skinPalette = [
    '#d69e7a',
    '#ba8264',
    '#956548',
    '#a36c50',
    '#e1b08c',
    '#f0c5a4',
    '#8d5e49',
    '#704f41'
  ];
  const hairPalette = ['#282122', '#49392f', '#342923', '#9b7c51', '#57483a', '#bba38a'];
  const pantsPalette = ['#303b4d', '#384450', '#514747', '#584b40', '#242c34', '#686558', '#465867'];
  const everyday = [
    '#c6b99f',
    '#e4d9be',
    '#706956',
    '#3e4b49',
    '#334252',
    '#e7e3c9',
    '#454958',
    '#af855c',
    '#b8b5af',
    '#2b3034',
    '#e6ded5',
    '#d9e3e1',
    '#d0a85a',
    '#83949a',
    '#e0d0a7',
    '#768b96',
    '#32485b',
    '#bab39f'
  ];
  const redWears = [
    '#a92f3b',
    '#9e3538',
    '#df4346',
    '#f15f4c',
    '#dd4c44',
    '#c63940',
    '#ee6b54',
    '#873441',
    '#b0463d',
    '#c6404a',
    '#d1a397'
  ];
  const tealWears = [
    '#277c7e',
    '#428f8c',
    '#448b8e',
    '#64a4a0',
    '#13565a',
    '#398c8b',
    '#aed2c6',
    '#4b9a96',
    '#256c74'
  ];
  const rowsWide = bays * 4;
  const gate = (b, r) => r.upper && b % 3 === 1 && r.i < 3;
  for (const r of rows) {
    const top = r.upper ? '#a6a096' : '#aba599';
    concrete.strip(0, length, r.d, r.y - r.rise, r.d, r.y, '#827e77', rowsWide);
    concrete.strip(0, length, r.d, r.y, r.d + r.depth, r.y, top, rowsWide);
    for (const end of [0, length]) {
      const yUnder = r.upper ? 7.6 + (r.d - 10.75) * 0.79 : -0.3 + r.d * 0.59;
      const a = pt(end, r.d, yUnder),
        b = pt(end, r.d + r.depth, yUnder + r.depth * 0.68);
      concrete.quad(a, b, pt(end, r.d + r.depth, r.y), pt(end, r.d, r.y), '#b7b0a0');
      painted.quad(
        pt(end, r.d, r.y - 0.11),
        pt(end, r.d + r.depth, r.y - 0.11),
        pt(end, r.d + r.depth, r.y),
        pt(end, r.d, r.y),
        '#e4decb'
      );
    }
    for (let b = 0; b < bays; b++) {
      const start = b * span,
        end = (b + 1) * span;
      const rr = r.d + r.depth * 0.56;
      const a = pt(start, rr, 0),
        mid = pt((start + end) / 2, rr, 0),
        e = pt(end, rr, 0);
      const dist = a.distanceTo(mid) + mid.distanceTo(e);
      const count = Math.max(3, Math.round((dist - 1.34) / 0.72));
      const access = gate(b, r);
      for (let j = 0; j < count; j++) {
        const t = 0.7 / dist + ((j + 0.5) / count) * (1 - 1.4 / dist);
        if (access && Math.abs(t - 0.5) < 0.122) continue;
        const s = start + (end - start) * t;
        const { p, nx, nz } = sample(s, rr, r.y);
        const angle = Math.atan2(-nx, -nz),
          away = b < 7 || b > 25;
        const seatCol = color(
          away ? pick(['#35736f', '#398b83', '#438079']) : pick(['#912d39', '#a5383e', '#b24344', '#87313d'])
        );
        seatMats.push(transform(p, angle, [0.99, 0.99, 0.99]));
        seatColors.push(seatCol);
        if (random() < (r.upper ? 0.069 : 0.044)) continue;
        const sz = 0.83 + 0.2 * random();
        p.x += (random() - 0.5) * 0.09;
        p.z += (random() - 0.5) * 0.08;
        const py = random();
        people.push(
          transform(p, angle + (random() - 0.5) * 0.47, [
            sz * (0.86 + random() * 0.24),
            sz * (0.95 + 0.12 * random()),
            sz
          ])
        );
        const scarfBand =
          (b === 9 || b === 12 || b === 15 || b === 18 || b === 21) && (r.i === 7 || r.i === 8);
        const ownColors = 0.42 + 0.1 * Math.sin(b * 1.76 + r.i * 0.23);
        const shirt =
          py < (scarfBand ? 0.78 : ownColors) ? pick(everyday) : pick(away ? tealWears : redWears);
        personColors.push(shirt);
        skins.push(color(pick(skinPalette)));
        hairs.push(color(pick(hairPalette)));
        trousers.push(color(pick(pantsPalette)));
        phases.push(
          s / length + (random() - 0.5) * 0.012 + r.i * 0.00052,
          random(),
          0.72 + random() * 0.42,
          random()
        );
      }
      // A contrasting nosing and intermediate half-step keep the radial aisles legible.
      const stair = b * span;
      const sa = Math.max(0, stair - 0.58),
        sb = Math.min(length, stair + 0.58);
      concrete.strip(sa, sb, r.d - 0.32, r.y - r.rise * 0.5, r.d, r.y - r.rise * 0.5, '#a9a293', 1);
      concrete.strip(sa, sb, r.d - 0.32, r.y - r.rise, r.d - 0.32, r.y - r.rise * 0.5, '#746f64', 1);
      painted.strip(sa, sb, r.d, r.y + 0.014, r.d + 0.065, r.y + 0.014, '#d1b376', 1);
      painted.strip(
        sa,
        sb,
        r.d - 0.32,
        r.y - r.rise * 0.5 + 0.014,
        r.d - 0.25,
        r.y - r.rise * 0.5 + 0.014,
        '#c5ac78',
        1
      );
      if ((r.i === 1 || r.i === 6) && b > 0) {
        const a = pt(stair, r.d + 0.08, r.y),
          b1 = pt(stair, r.d + 0.08, r.y + 0.92),
          c = pt(stair, r.d + r.depth * 2.6, r.y + r.rise * 2.6 + 0.92),
          d = pt(stair, r.d + r.depth * 2.6, r.y + r.rise * 2.6);
        beam(a, b1, 0.046, '#c9c8ba');
        beam(b1, c, 0.05, '#d5cec0');
        beam(d, c, 0.044, '#aeb3ac');
      }
    }
  }

  // Precast rakers and the occupied gallery between the tiers. The open ends
  // have the same real structure as the middle, so the cut exposes their depth.
  concrete.strip(0, length, 0.35, 0.46, 8.93, 6.67, '#8d8981', rowsWide);
  concrete.strip(0, length, 10.75, 7.65, 20.21, 15.18, '#96928b', rowsWide);
  concrete.strip(0, length, 8.87, 6.72, 11.2, 6.72, '#aaa79e', rowsWide);
  concrete.strip(0, length, -0.09, 0.14, 0.35, 0.14, '#9c9787', rowsWide);
  concrete.strip(0, length, -0.09, 0.14, -0.09, 1.06, '#93877c', rowsWide);
  concrete.strip(0, length, -0.09, 1.06, 0.25, 1.06, '#d0c9ba', rowsWide);

  // The sawn ends expose the stair profile and both heights of fall protection.
  for (const s of [0, length]) {
    for (const tier of [rows.slice(0, 11), rows.slice(11)]) {
      for (let j = 0; j < tier.length; j++) {
        const r = tier[j],
          d = r.d + 0.2;
        if (j % 2 === 0) beam(pt(s, d, r.y + 0.04), pt(s, d, r.y + 1.08), 0.048, '#9fa9a6');
        if (j === tier.length - 1) continue;
        const n = tier[j + 1];
        beam(pt(s, d, r.y + 1.08), pt(s, n.d + 0.2, n.y + 1.08), 0.051, '#c7ccc2');
        beam(pt(s, d, r.y + 0.63), pt(s, n.d + 0.2, n.y + 0.63), 0.035, '#a1aaa4');
      }
    }
  }
  // Supporter flags tied to the parapet hang in short catenaries between ties.
  for (const b of [1, 3, 6, 8, 10, 13, 16, 17, 19, 23, 25, 27]) {
    const start = (b + 0.14) * span,
      end = (b + 0.86) * span,
      away = b < 7 || b > 25;
    const textile = (u, v) => {
      const fold = Math.sin(u * Math.PI * 6) * 0.075;
      const sag = (Math.abs(Math.sin(u * Math.PI * 2)) * 0.17 + 0.05 * Math.sin(Math.PI * u)) * v;
      return pt(start + (end - start) * u, 10.49 - fold - 0.06 * v, 8.75 - 0.95 * v - sag);
    };
    const shades = away ? ['#e0dcc4', '#2c8581', '#244f57'] : ['#ddcfb2', '#ac3e42', '#762e3b'];
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 3; j++) {
        const a = i / 12,
          e = (i + 1) / 12,
          c = j / 3,
          d = (j + 1) / 3;
        const pattern = b % 3;
        const k = pattern === 0 ? (i % 4 === 2 ? 0 : 1) : pattern === 1 ? (i + j) % 2 : j === 1 ? 0 : 2;
        painted.quad(textile(a, c), textile(e, c), textile(e, d), textile(a, d), shades[k]);
      }
  }
  const crown = '#ece4d5',
    brace = '#aeb5b0',
    dark = '#47575b';
  const roofInner = (s, unit) =>
    9.65 + 0.82 * Math.cos(TAU * unit) + 2.0 * Math.sin((Math.PI * s) / length) ** 2;
  const rib = (a, b, r, c) => beam(a, b, r, c, false, 1, true);
  function roof(s, u, v) {
    const d0 = roofInner(s, u),
      d = d0 + (21.9 - d0) * v;
    // Each span has a small fabric catenary. Its higher steel edge catches the sun.
    const sag = Math.sin(Math.PI * u) ** 0.91,
      andEdge = Math.sin(Math.PI * v);
    const y =
      21.0 +
      1.65 * v -
      0.44 * andEdge -
      sag * (0.9 + 1.48 * andEdge) +
      0.8 * Math.sin((Math.PI * s) / length);
    return pt(s, d, y);
  }
  const glassFaces = new Faces(),
    windowLights = new Faces(),
    shopGlowPos = [],
    shopGlowUV = [],
    shopGlowTint = [];
  function warmFloor(a, e, di, do_, y, hue) {
    const tint = color(hue);
    for (let i = 0; i < 4; i++) {
      const u = i / 4,
        w = (i + 1) / 4;
      for (const [t, v] of [
        [u, 0],
        [w, 0],
        [w, 1],
        [u, 0],
        [w, 1],
        [u, 1]
      ]) {
        const p = pt(a + (e - a) * t, di + (do_ - di) * v, y);
        shopGlowPos.push(p.x, p.y, p.z);
        shopGlowUV.push(t, v);
        shopGlowTint.push(tint.r, tint.g, tint.b);
      }
    }
  }
  const loungeBodies = [],
    loungeTops = [],
    loungeHeads = [],
    loungeSkin = [],
    loungeLegs = [],
    loungePants = [];
  function shopBlock(s, e, inner, outer, y, h, shade) {
    painted.strip(s, e, outer, y, outer, y + h, shade, 2);
    painted.strip(s, e, inner, y + h, outer, y + h, shade, 2);
    for (const x of [s, e]) {
      painted.quad(pt(x, inner, y), pt(x, outer, y), pt(x, outer, y + h), pt(x, inner, y + h), shade);
    }
  }
  const retailPalette = ['#c1ae86', '#96752c', '#91aea7', '#a29d7f', '#7c6249'];
  for (let b = 0; b < bays; b++) {
    const s0 = b * span,
      s1 = (b + 1) * span,
      mid = (s0 + s1) * 0.5;
    const away = b < 7 || b > 25;
    // Fascia and ribbon of balcony glazing, with contrasting expansion joints.
    concrete.strip(s0 + 0.03, s1 - 0.03, 10.67, 7.7, 10.67, 8.93, '#c0bbac', 4);
    painted.strip(s0 + 0.09, s1 - 0.09, 10.64, 7.88, 10.64, 8.43, away ? '#1b595a' : '#883640', 4);
    metal.strip(s0, s1, 10.58, 8.93, 10.58, 9.01, '#e2d8c6', 4);
    // A tall, dark facade behind each opening and a warmer occupied strip of light.
    painted.strip(s0, s1, 13.7, 5.76, 13.7, 8.45, '#353f40');
    painted.strip(s0 + 0.4, s1 - 0.43, 13.58, 6.59, 13.58, 7.87, pick(retailPalette), 3);
    lamps.strip(s0 + 0.23, s1 - 0.22, 12.56, 7.97, 12.56, 8.06, '#fff0ce', 3);
    for (let k = 0; k < 4; k++) {
      const s = s0 + ((k + 0.17) * span) / 4;
      beam(pt(s, 13.5, 6.44), pt(s, 13.5, 8.38), 0.12, '#384248', true);
    }
    // Vomitory portals interrupt the repeating rows every third block.
    if (b % 3 === 1) {
      const a = mid - 1.24,
        e = mid + 1.24;
      painted.strip(a, e, 13.1, 9.16, 13.1, 10.94, '#293234', 2);
      for (const end of [a, e]) {
        concrete.quad(
          pt(end, 10.78, 8.78),
          pt(end, 13.17, 9.94),
          pt(end, 13.17, 11.16),
          pt(end, 10.78, 9.58),
          '#b7b4a8'
        );
        beam(pt(end, 10.78, 9.6), pt(end, 13.18, 11.17), 0.073, '#e3daca');
      }
      concrete.strip(a - 0.16, e + 0.16, 13.11, 10.98, 13.49, 11.06, '#d2c9b5', 2);
      lamps.strip(a + 0.15, e - 0.15, 13.05, 10.79, 13.05, 10.9, '#f2e5bc', 2);
    }
    for (const s of b === bays - 1 ? [s0, s1] : [s0]) {
      beam(pt(s, 5.9, 0.05), pt(s, 5.9, 3.51), 0.4, '#a49e92', true, 1.2);
      beam(pt(s, 11.8, 0.05), pt(s, 11.8, 8.33), 0.46, '#a6a298', true, 1.25);
      beam(pt(s, 18.65, 0.05), pt(s, 19.3, 14.8), 0.55, '#9e9b91', true, 1.4);
      beam(pt(s, 10.4, 6.91), pt(s, 20.4, 15.02), 0.5, '#a69f90', true, 1.24);
      beam(pt(s, 20.4, 0.1), pt(s, 21.9, 22.7), 0.29, '#c4c4b8', true, 1.5);
      // Paired cantilever chords, with a triangular web rather than solid fascia.
      const bottom = (v) => {
        const p = roof(s, 0, v);
        p.y -= 0.3 + 1.15 * v;
        return p;
      };
      for (let j = 0; j < 5; j++) {
        const v = j / 5,
          w = (j + 1) / 5;
        beam(bottom(v), bottom(w), 0.103, brace);
        beam(roof(s, 0, v), roof(s, 0, w), 0.11, crown);
        beam(bottom(v), roof(s, 0, w), 0.063, brace);
        beam(bottom(w), roof(s, 0, w), 0.049, brace);
      }
      // Tapered triangular space trusses straddle the membrane. A pair of
      // separated top chords and alternating diagonals have a real thickness,
      // and cast the characteristic fine web of shadows across each white sail.
      const tangent = pt(Math.min(length, s + 0.05), 18, 0)
        .sub(pt(Math.max(0, s - 0.05), 18, 0))
        .normalize();
      function chord(v, side, high) {
        const p = roof(s, 0, v);
        p.y += high ? 0.22 + 1.6 * v + 1.15 * Math.sin(v * Math.PI) : 0.105;
        return p.addScaledVector(tangent, side * (0.1 + 0.28 * v));
      }
      for (let j = 0; j < 5; j++) {
        const v = j / 5,
          w = (j + 1) / 5;
        rib(chord(v, 0, false), chord(w, 0, false), 0.12, '#7e8e90');
        for (const side of [-1, 1]) {
          rib(chord(v, side, true), chord(w, side, true), 0.102, '#b0bab8');
          const v0 = j % 2 ? v : w,
            v1 = j % 2 ? w : v;
          rib(chord(v0, side, true), chord(v1, 0, false), 0.075, '#8b9b9a');
        }
        rib(chord(w, -1, true), chord(w, 1, true), 0.061, '#8f9c9c');
      }
      // Boxed edge on the cut end of each canopy span.
      if (s === 0 || s === length) {
        for (let j = 0; j < 6; j++) {
          const a = roof(s, 0, j / 6),
            e = roof(s, 0, (j + 1) / 6),
            al = a.clone(),
            el = e.clone();
          al.y -= 0.38;
          el.y -= 0.38;
          metal.quad(a, e, el, al, '#a4a999');
          rib(al, el, 0.081, '#7b827b');
        }
      }
      // Exterior leaning king posts, braced back to the structural frame.
      beam(pt(s, 20.01, 15.2), pt(s, 22.8, 24.45), 0.2, '#d4d1c4');
      beam(pt(s, 22.8, 24.45), roof(s, 0, 0.11), 0.07, '#cecfbf');
      beam(pt(s, 22.8, 24.45), pt(s, 21.56, 19), 0.097, '#aaa999');
    }
    for (let i = 0; i < 8; i++) {
      const u = i / 8,
        w = (i + 1) / 8,
        a = s0 + u * span,
        e = s0 + w * span;
      const divisions = [0, 0.16, 0.32, 0.5, 0.68, 0.84, 1];
      for (let j = 0; j < divisions.length - 1; j++) {
        const v = divisions[j],
          h = divisions[j + 1];
        const tone = (b + i) % 3 === 0 ? '#e0dfd0' : (b + i) % 3 === 1 ? '#d8d8cc' : '#e6e3d6';
        if (j === 0) {
          const glass = i % 3 === 0 ? '#9eafb0' : '#adbbba';
          metal.quad(roof(a, u, v), roof(e, w, v), roof(e, w, h), roof(a, u, h), glass);
          const l = roof(a, u, h),
            r = roof(e, w, h);
          l.y += 0.025;
          r.y += 0.025;
          beam(l, r, 0.057, '#879391');
        } else {
          membrane.quad(roof(a, u, v), roof(e, w, v), roof(e, w, h), roof(a, u, h), tone);
        }
      }
      const p = roof(a, u, 0),
        n = roof(e, w, 0),
        p2 = p.clone(),
        n2 = n.clone();
      p2.y -= 0.23;
      n2.y -= 0.23;
      metal.quad(p, n, n2, p2, '#c2c7be');
      beam(p, n, 0.083, crown);
      if (i % 2 === 0) {
        for (let j = 0; j < 6; j++) {
          const a1 = roof(a, u, j / 6),
            a2 = roof(a, u, (j + 1) / 6);
          a1.y += 0.06;
          a2.y += 0.06;
          beam(a1, a2, 0.046, '#a7aeaa');
        }
      }
      const outer1 = roof(a, u, 1),
        outer2 = roof(e, w, 1);
      const le1 = outer1.clone(),
        le2 = outer2.clone();
      le1.y -= 0.79;
      le2.y -= 0.79;
      metal.quad(outer1, outer2, le2, le1, '#aeafa3');
    }
    // The concourse perimeter is a curtain wall. Its rooms and visitors are
    // placed behind the glass, so parallax reveals each shop as the camera orbits.
    for (let level = 0; level < 3; level++) {
      const y = 1.02 + level * 4.35;
      const back = 17.15 + 0.26 * level,
        front = 20.72 + level * 0.08;
      const cafe = (b + 2 * level) % 4 !== 0;
      const field = (b + level * 5) % 6;
      const shopTone = ['#a86849', '#5b7974', '#ab8871', '#858d78', '#a78455', '#687e81'][field];
      const wall = cafe ? ['#bba58a', '#b2ad99', '#bfa58b', '#c0b79e'][b % 4] : '#8a928c';
      concrete.strip(s0, s1, back, y, front + 0.18, y, '#adac9f');
      concrete.strip(s0, s1, front + 0.18, y - 0.4, front + 0.18, y, '#a49f94');
      concrete.strip(s0, s1, back, y + 3.87, front, y + 3.87, '#b5b1a4');
      painted.strip(s0, s1, back, y, back, y + 3.9, wall);
      painted.quad(
        pt(s0, back, y),
        pt(s0, front, y),
        pt(s0, front, y + 3.87),
        pt(s0, back, y + 3.87),
        '#9c9b8b'
      );
      if (cafe) {
        painted.strip(s0 + 0.6, s1 - 1.12, back + 0.08, y + 1.27, back + 0.08, y + 2.68, shopTone, 3);
        shopBlock(s0 + 0.88, s1 - 2.06, back + 0.49, back + 2.38, y, 1.12, shopTone);
        shopBlock(s0 + 0.74, s1 - 1.93, back + 0.49, back + 2.48, y + 1.11, 0.12, '#ded0b2');
        for (let k = 0; k < 3; k++) {
          const l = s0 + 0.92 + k * 1.63;
          windowLights.strip(
            l,
            l + 1.34,
            back + 0.13,
            y + 2.78,
            back + 0.13,
            y + 3.42,
            k === 1 ? '#f5dc9b' : '#dfaf75',
            1
          );
          for (let j = 0; j < 3; j++)
            painted.strip(
              l + 0.12,
              l + 0.96 - j * 0.06,
              back + 0.158,
              y + 2.91 + j * 0.14,
              back + 0.158,
              y + 2.96 + j * 0.14,
              '#766a52',
              1
            );
          shopBlock(
            l + 0.36,
            l + 0.68,
            back + 1.16,
            back + 1.47,
            y + 1.23,
            0.41,
            ['#ead4a3', '#916357', '#617474'][k]
          );
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const a = s0 + 1.1 + j * 2.27;
          painted.strip(a, a + 1.57, back + 0.11, y + 0.08, back + 0.11, y + 2.47, '#777d75', 1);
          painted.strip(a + 0.15, a + 1.42, back + 0.14, y + 1.2, back + 0.14, y + 2.21, '#536366', 1);
        }
      }
      // A few offices and empty seating bays retain their cooler colour at night.
      if ((b + level) % 5 !== 1) {
        const lamp = (level + b) % 4 === 1 ? '#b8d7cd' : b % 3 === 0 ? '#f5c37e' : '#e9d0a3';
        windowLights.strip(s0 + 0.72, s1 - 0.73, front - 0.15, y + 3.38, front - 0.15, y + 3.54, lamp, 3);
        warmFloor(s0 + 0.06, s1 - 0.06, back + 0.04, front - 0.01, y + 0.021, lamp);
        windowLights.strip(s0 + 1.13, s1 - 1.18, back + 0.09, y + 2.52, back + 0.09, y + 2.65, lamp, 3);
      }
      for (let k = 0; k < 6; k++) {
        const left = s0 + (k * span) / 6,
          right = s0 + ((k + 1) * span) / 6;
        const pane = ['#8fa7a6', '#a7b8b2', '#98abac', '#879fa2', '#b2bfba'][(k + b + level) % 5];
        glassFaces.strip(left + 0.025, right - 0.025, front, y + 0.1, front + 0.045, y + 3.92, pane, 2);
        beam(pt(left, front + 0.06, y + 0.1), pt(left, front + 0.1, y + 3.93), 0.089, '#96a8a5', true, 1.28);
        beam(
          pt(left, front + 0.09, y + 2.75),
          pt(right, front + 0.09, y + 2.75),
          0.074,
          '#a5afaa',
          true,
          0.91
        );
        metal.strip(left, right, front + 0.055, y + 3.75, front + 0.065, y + 3.96, '#81908c', 2);
        // Narrow visitor silhouettes and split legs face the food stalls.
        if (k % 2 === 0 && (b + k + level) % 5 !== 0) {
          const anchor = sample(left + 0.38 + random() * 0.69, front - 0.7 - random() * 1.28, y),
            base = anchor.p;
          const head = base.clone(),
            body = base.clone();
          const angle = Math.atan2(anchor.nx, anchor.nz) + (random() - 0.5) * 1.8,
            size = 0.85 + 0.21 * random();
          head.y += 1.52 * size;
          body.y += 1.04 * size;
          loungeBodies.push(transform(body, angle, [0.48 * size, 0.71 * size, 0.32 * size]));
          loungeTops.push(pick(b % 4 === 0 ? tealWears : everyday));
          loungeHeads.push(transform(head, angle, [0.235 * size, 0.276 * size, 0.232 * size]));
          loungeSkin.push(pick(skinPalette));
          const legColor = pick(pantsPalette);
          for (const side of [-1, 1]) {
            const leg = base
              .clone()
              .add(V(side * 0.11 * Math.cos(angle), 0.43 * size, -side * 0.11 * Math.sin(angle)));
            loungeLegs.push(transform(leg, angle, [0.15 * size, 0.81 * size, 0.18 * size]));
            loungePants.push(legColor);
          }
        }
      }
    }
    for (let k = 0; k < 9; k++) {
      const a = s0 + ((k + 0.12) * span) / 9,
        e = s0 + ((k + 0.68) * span) / 9;
      metal.strip(a, e, 20.82, 14.22, 21.57, 19.04, (k + b) % 3 === 0 ? '#bbbdb0' : '#9da69e', 1);
    }
    beam(pt(s0, 20.27, 15.65), pt(s1, 20.27, 15.65), 0.1, dark);
    for (let k = 0; k < 4; k++) {
      const s = s0 + (k * span) / 4,
        t = s0 + ((k + 1) * span) / 4;
      beam(pt(s, 20.13, 15.77), pt(s, 20.13, 16.8), 0.056, '#9eaaa1');
      beam(pt(s, 20.13, 16.8), pt(t, 20.13, 16.8), 0.053, '#b9bdb1');
      if (k % 2 === 0) {
        const p = roof(s + 0.35, k / 4, 0.11),
          e = roof(t - 0.35, (k + 1) / 4, 0.11);
        p.y -= 0.42;
        e.y -= 0.42;
        const low = p.clone(),
          lowE = e.clone();
        low.y -= 0.087;
        lowE.y -= 0.087;
        lamps.quad(p, e, lowE, low, '#eff5ed');
      }
    }
  }
  concrete.finish(concreteMat);
  painted.finish(paintedMat, false, true);
  metal.finish(metalMat, true, true);
  membrane.finish(roofMat, true, true);
  const lampMat = new T.MeshStandardMaterial({
    vertexColors: true,
    color: 0xb0a68b,
    emissive: 0xffdd94,
    emissiveIntensity: 0.1,
    roughness: 0.5,
    side: T.DoubleSide
  });
  lamps.finish(lampMat, false, false);
  const glassMaterial = new T.MeshStandardMaterial({
    roughness: 0.16,
    metalness: 0.46,
    vertexColors: true,
    transparent: true,
    opacity: 0.32,
    side: T.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.45
  });
  glassMaterial.forceSinglePass = true;
  const skyGlint = { value: 0.14 };
  glassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.skyGlint = skyGlint;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float skyGlint;')
      .replace(
        '#include <opaque_fragment>',
        `float glazingFresnel=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.0);
        outgoingLight+=skyGlint*(.25+glazingFresnel)*vec3(.65,.80,.83);
        #include <opaque_fragment>`
      );
  };
  glassFaces.finish(glassMaterial, false, false);
  const glowGeo = new T.BufferGeometry();
  glowGeo.setAttribute('position', new T.Float32BufferAttribute(shopGlowPos, 3));
  glowGeo.setAttribute('color', new T.Float32BufferAttribute(shopGlowTint, 3));
  glowGeo.setAttribute('uv', new T.Float32BufferAttribute(shopGlowUV, 2));
  const warmWash = { value: 0 };
  const glowMat = new T.ShaderMaterial({
    uniforms: { strength: warmWash },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    vertexShader: `varying vec2 roomUV;varying vec3 glowColor;void main(){
      roomUV=uv;glowColor=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `uniform float strength;varying vec2 roomUV;varying vec3 glowColor;void main(){
      float edge=pow(max(0.,sin(roomUV.x*3.14159)),.6);
      float falloff=exp(-1.4*roomUV.y);
      float pools=.73+.27*cos((roomUV.x-.28)*12.56);
      gl_FragColor=vec4(glowColor,strength*edge*falloff*pools);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const glowMesh = new T.Mesh(glowGeo, glowMat);
  glowMesh.renderOrder = -1;
  root.add(glowMesh);
  const shopLighting = new T.MeshBasicMaterial({ vertexColors: true, color: 0x828684, side: T.DoubleSide });
  windowLights.finish(shopLighting, false, false);
  const visitorMat = new T.MeshStandardMaterial({ roughness: 0.9 });
  const visitorGeo = new T.SphereGeometry(0.5, 7, 5);
  instances(visitorGeo, visitorMat, loungeBodies, loungeTops, false, true);
  instances(visitorGeo, visitorMat, loungeHeads, loungeSkin, false, true);
  instances(new T.CylinderGeometry(0.5, 0.5, 1, 5), visitorMat, loungeLegs, loungePants, false, true);
  const shopDay = color('#81827c'),
    shopNight = color('#ffddb1');

  const steel = new T.MeshStandardMaterial({ roughness: 0.61, metalness: 0.28 });
  const tubeGeo = new T.CylinderGeometry(1, 1, 1, 5);
  instances(tubeGeo, steel, beams, beamColors, false, true);
  instances(tubeGeo, steel, roofBeams, roofColors, true, true);
  instances(new T.BoxGeometry(1, 1, 1), steel, squareBeams, squareColors, true, true);

  // Procedural chair shells. Their folded edges still show when a fan stands.
  const seat = new Faces();
  const sq = (x, y, z) => V(x, y, z);
  seat.quad(
    sq(-0.29, 0.43, -0.19),
    sq(-0.3, 0.43, 0.18),
    sq(0.3, 0.43, 0.18),
    sq(0.29, 0.43, -0.19),
    '#e5e3db'
  );
  seat.quad(
    sq(-0.29, 0.43, -0.21),
    sq(0.29, 0.43, -0.21),
    sq(0.25, 0.79, -0.29),
    sq(-0.25, 0.79, -0.29),
    '#ffffff'
  );
  seat.quad(sq(-0.3, 0.43, 0.18), sq(-0.3, 0.36, 0.18), sq(0.3, 0.36, 0.18), sq(0.3, 0.43, 0.18), '#bebdb6');
  instances(
    seat.geometry(),
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.63 }),
    seatMats,
    seatColors,
    false,
    true
  );
  // The crowd is one GPU-skinned instanced draw. Each vertex has a seated and
  // a cheering pose. Each person's delayed response follows the same travelling
  // wave, while unrelated head and shoulder movement continues between waves.
  const rest = [],
    norm = [],
    raised = [],
    part = [];
  function face(a, b, c, ap, bp, cp, type) {
    const n = V(0, 0, 0).crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    for (const p of [a, b, c]) rest.push(p.x, p.y, p.z);
    for (const p of [ap, bp, cp]) raised.push(p.x, p.y, p.z);
    for (let i = 0; i < 3; i++) {
      norm.push(n.x, n.y, n.z);
      part.push(type);
    }
  }
  function ring(center, rx, rz, n, phase = 0) {
    return Array.from({ length: n }, (_, j) => {
      const a = phase + (j * TAU) / n;
      return V(center.x + rx * Math.cos(a), center.y, center.z + rz * Math.sin(a));
    });
  }
  function rings(ca, cb, pa, pb, ra, rb, type, n = 5, cap = false, phase = Math.PI / 4) {
    const a = ring(ca, ...ra, n, phase),
      b = ring(cb, ...rb, n, phase),
      A = ring(pa, ...ra, n, phase),
      B = ring(pb, ...rb, n, phase);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      face(a[j], b[j], b[k], A[j], B[j], B[k], type);
      face(a[j], b[k], a[k], A[j], B[k], A[k], type);
      if (cap) face(b[j], cb, b[k], B[j], pb, B[k], type);
    }
  }
  function limb(a, b, A, B, r1, r2, type, n = 4) {
    // Cross-sections perpendicular to the bone avoid a pinched wrist on a bent arm.
    function build(p, q, r, s) {
      const z = q.clone().sub(p).normalize(),
        ref = Math.abs(z.x) > 0.83 ? V(0, 0, 1) : V(1, 0, 0);
      const x = ref.cross(z).normalize(),
        y = z.clone().cross(x).normalize();
      const rr = Array.from({ length: n }, (_, i) =>
        x
          .clone()
          .multiplyScalar(Math.cos((i * TAU) / n))
          .addScaledVector(y, Math.sin((i * TAU) / n))
      );
      return [rr.map((v) => p.clone().addScaledVector(v, r)), rr.map((v) => q.clone().addScaledVector(v, s))];
    }
    const [a0, b0] = build(a, b, r1, r2),
      [a1, b1] = build(A, B, r1, r2);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      face(a0[j], a0[k], b0[k], a1[j], a1[k], b1[k], type);
      face(a0[j], b0[k], b0[j], a1[j], b1[k], b1[j], type);
    }
  }
  const hip = V(0, 0.49, -0.02),
    hipUp = V(0, 0.9, 0),
    chest = V(0, 1.01, 0.032),
    chestUp = V(0, 1.42, 0);
  rings(hip, chest, hipUp, chestUp, [0.205, 0.137], [0.236, 0.148], 0, 6, true);
  rings(
    V(0, 1.015, 0.032),
    V(0, 1.085, 0.043),
    V(0, 1.42, 0),
    V(0, 1.495, 0),
    [0.074, 0.068],
    [0.076, 0.069],
    2,
    5
  );
  rings(
    V(0, 1.073, 0.055),
    V(0, 1.277, 0.055),
    V(0, 1.485, 0.008),
    V(0, 1.69, 0.008),
    [0.088, 0.082],
    [0.119, 0.109],
    2,
    6
  );
  rings(
    V(0, 1.267, 0.046),
    V(0, 1.327, 0.042),
    V(0, 1.683, 0.0),
    V(0, 1.746, -0.009),
    [0.124, 0.116],
    [0.087, 0.086],
    3,
    6,
    true
  );
  for (const side of [-1, 1]) {
    const h = V(0.104 * side, 0.54, 0),
      H = V(0.102 * side, 0.92, 0);
    const k = V(0.118 * side, 0.47, 0.31),
      K = V(0.119 * side, 0.5, 0.05),
      f = V(0.144 * side, 0.09, 0.3);
    const F = V(0.152 * side, 0.09, 0.08);
    limb(h, k, H, K, 0.113, 0.092, 1);
    limb(k, f, K, F, 0.092, 0.071, 1);
    rings(
      V(f.x, 0.04, f.z + 0.048),
      f,
      V(F.x, 0.04, F.z + 0.048),
      F,
      [0.09, 0.141],
      [0.081, 0.112],
      4,
      4,
      true
    );
    const shoulder = V(side * 0.172, 1.0, 0.015),
      elbow = V(side * 0.251, 0.803, 0.157),
      hand = V(side * 0.171, 0.786, 0.273);
    const S = V(side * 0.174, 1.42, 0),
      E = V(side * 0.357, 1.6, 0.088),
      P = V(side * 0.411, 1.85, 0.048);
    limb(shoulder, elbow, S, E, 0.102, 0.069, 0);
    limb(elbow, hand, E, P, 0.067, 0.052, 2);
    rings(
      hand,
      hand.clone().add(V(side * 0.012, 0.048, 0.04)),
      P,
      P.clone().add(V(side * 0.01, 0.07, 0)),
      [0.047, 0.04],
      [0.041, 0.033],
      2,
      4,
      true
    );
  }
  const crowdGeom = new T.BufferGeometry();
  crowdGeom.setAttribute('position', new T.Float32BufferAttribute(rest, 3));
  crowdGeom.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  crowdGeom.setAttribute('raisedPosition', new T.Float32BufferAttribute(raised, 3));
  crowdGeom.setAttribute('bodyPart', new T.Float32BufferAttribute(part, 1));
  crowdGeom.setAttribute('cheer', new T.InstancedBufferAttribute(new Float32Array(phases), 4));
  for (const [name, list] of [
    ['skinTint', skins],
    ['hairTint', hairs],
    ['pantTint', trousers]
  ]) {
    const buf = new Float32Array(list.length * 3);
    list.forEach((c, i) => c.toArray(buf, i * 3));
    crowdGeom.setAttribute(name, new T.InstancedBufferAttribute(buf, 3));
  }
  const uTime = { value: 0 };
  const crowdMat = new T.MeshStandardMaterial({ roughness: 0.94, side: T.DoubleSide });
  crowdMat.onBeforeCompile = (shader) => {
    shader.uniforms.bowlTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float bowlTime;attribute vec3 raisedPosition,skinTint,hairTint,pantTint;attribute float bodyPart;attribute vec4 cheer;'
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        if (bodyPart>3.5) vColor=vec3(.046,.042,.045);
        else if(bodyPart>2.5)vColor=hairTint;
        else if(bodyPart>1.5)vColor=skinTint;
        else if(bodyPart>.5)vColor=pantTint;
      `
      )
      .replace(
        '#include <begin_vertex>',
        `
        float phase=fract(cheer.x-bowlTime/20. + .5)-.5;
        float wave=1.-smoothstep(.027,.105,abs(phase));
        float wander=.5+.5*sin(bowlTime*1.25663706+cheer.y*47.);
        float stand=min(1.,wave*cheer.z);
        if(cheer.w>.963)stand=max(stand,.74*wander);
        vec3 transformed=mix(position,raisedPosition,stand);
        float upper=smoothstep(.48,1.24,position.y);
        transformed.x+=upper*(.025*sin(bowlTime*2.51327412+cheer.y*39.)+.025*wave);
        transformed.y+=upper*(.015+.032*wave)*sin(bowlTime*3.76991118+cheer.w*57.);
        transformed.z+=upper*.025*sin(bowlTime*.9424778+cheer.w*45.);
      `
      );
  };
  const crowd = instances(crowdGeom, crowdMat, people, personColors, false, true);
  crowd.name = 'Seated and cheering supporters';
  // At a stadium-wide viewing distance each fan occupies just a few pixels.
  // An indexed silhouette preserves the moving limbs and colours at that scale.
  const miniPos = [],
    miniPose = [],
    miniNorm = [],
    miniType = [],
    miniIndex = [];
  function miniPiece(vertices, poses, type, indices) {
    const first = miniPos.length / 3;
    const center = V(0, 0, 0);
    for (const v of vertices) center.add(v);
    center.multiplyScalar(1 / vertices.length);
    for (let i = 0; i < vertices.length; i++) {
      const p = vertices[i],
        q = poses[i],
        n = p
          .clone()
          .sub(center)
          .multiply(V(1, 0.45, 1))
          .normalize();
      miniPos.push(p.x, p.y, p.z);
      miniPose.push(q.x, q.y, q.z);
      miniNorm.push(n.x, n.y, n.z);
      miniType.push(type);
    }
    for (const i of indices) miniIndex.push(first + i);
  }
  const boxLinks = [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7, 3, 7, 0, 0, 7, 4, 4, 6, 5, 4, 7, 6];
  function silhouette(low, high, liftedLow, liftedHigh, loSize, hiSize, type) {
    const corners = (p, sz) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ].map(([x, z]) => V(p.x + x * sz[0], p.y, p.z + z * sz[1]));
    miniPiece(
      [...corners(low, loSize), ...corners(high, hiSize)],
      [...corners(liftedLow, loSize), ...corners(liftedHigh, hiSize)],
      type,
      boxLinks
    );
  }
  silhouette(
    V(0, 0.15, 0.27),
    V(0, 0.6, 0.11),
    V(0, 0.12, 0.03),
    V(0, 0.99, 0),
    [0.135, 0.07],
    [0.146, 0.106],
    1
  );
  silhouette(hip, chest, hipUp, chestUp, [0.16, 0.109], [0.185, 0.105], 0);
  silhouette(
    V(0, 1.02, 0.058),
    V(0, 1.26, 0.05),
    V(0, 1.43, 0.013),
    V(0, 1.68, 0.005),
    [0.071, 0.07],
    [0.092, 0.092],
    2
  );
  miniPiece(
    [
      V(-0.096, 1.25, -0.06),
      V(0.096, 1.25, -0.06),
      V(0.096, 1.25, 0.132),
      V(-0.096, 1.25, 0.132),
      V(0, 1.354, 0.02)
    ],
    [
      V(-0.096, 1.67, -0.105),
      V(0.096, 1.67, -0.105),
      V(0.096, 1.67, 0.087),
      V(-0.096, 1.67, 0.087),
      V(0, 1.768, -0.02)
    ],
    3,
    [0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]
  );
  for (const side of [-1, 1]) {
    const a = V(side * 0.165, 0.99, 0.015),
      b = V(side * 0.255, 0.8, 0.12),
      c = V(side * 0.178, 0.773, 0.275);
    const A = V(side * 0.164, 1.42, 0),
      B = V(side * 0.347, 1.6, 0.06),
      C = V(side * 0.432, 1.92, 0.05);
    // Two crossing planes make the narrow forearm visible from the rear and sides.
    const bone = (p, q, pp, qq, r, t) => {
      const verts = (a, b) => [
        V(a.x - r, a.y, a.z),
        V(a.x + r, a.y, a.z),
        V(a.x, a.y, a.z - r),
        V(a.x, a.y, a.z + r),
        b
      ];
      miniPiece(verts(p, q), verts(pp, qq), t, [0, 1, 4, 2, 3, 4]);
    };
    bone(a, b, A, B, 0.101, 0);
    bone(b, c, B, C, 0.073, 2);
  }
  const mini = new T.BufferGeometry();
  mini.setAttribute('position', new T.Float32BufferAttribute(miniPos, 3));
  mini.setAttribute('normal', new T.Float32BufferAttribute(miniNorm, 3));
  mini.setAttribute('raisedPosition', new T.Float32BufferAttribute(miniPose, 3));
  mini.setAttribute('bodyPart', new T.Float32BufferAttribute(miniType, 1));
  mini.setIndex(miniIndex);
  for (const key of ['cheer', 'skinTint', 'hairTint', 'pantTint'])
    mini.setAttribute(key, crowdGeom.attributes[key]);
  const far = new T.InstancedMesh(mini, crowdMat, people.length);
  far.instanceMatrix = crowd.instanceMatrix;
  far.instanceColor = crowd.instanceColor;
  far.receiveShadow = true;
  far.computeBoundingSphere();
  const crowdDetail = new T.LOD();
  crowdDetail.name = 'Distance-based crowd detail';
  root.add(crowdDetail);
  crowdDetail.addLevel(crowd, 0);
  crowdDetail.addLevel(far, 112, 0.045);

  // Small bright scarves stretch between the hands supported overhead during a wave.
  const scarfGeom = new T.BufferGeometry();
  const sv = [],
    sc = [],
    suv = [];
  for (let k = 0; k < 5; k++) {
    const x0 = k / 5,
      x1 = (k + 1) / 5,
      tint = k === 0 || k === 4 ? color('#7d4335') : color('#fff6dd');
    for (const [x, y] of [
      [x0, 0],
      [x1, 0],
      [x1, 1],
      [x0, 0],
      [x1, 1],
      [x0, 1]
    ]) {
      sv.push((x - 0.5) * 0.86, 1.86 + y * 0.105, 0.056);
      sc.push(tint.r, tint.g, tint.b);
      suv.push(x, y);
    }
  }
  scarfGeom.setAttribute('position', new T.Float32BufferAttribute(sv, 3));
  scarfGeom.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
  scarfGeom.setAttribute('localUV', new T.Float32BufferAttribute(suv, 2));
  const scMats = [],
    scColors = [],
    scPhases = [];
  for (let i = 0; i < people.length; i++)
    if (phases[i * 4 + 3] > 0.81) {
      scMats.push(people[i]);
      scColors.push(i % 7 < 3 ? '#f1dfc1' : i % 7 === 3 ? '#ccbaa3' : personColors[i]);
      scPhases.push(...phases.slice(i * 4, i * 4 + 4));
    }
  scarfGeom.setAttribute('cheer', new T.InstancedBufferAttribute(new Float32Array(scPhases), 4));
  const scarfMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  scarfMat.onBeforeCompile = (shader) => {
    shader.uniforms.bowlTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float bowlTime;attribute vec4 cheer;attribute vec2 localUV;'
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float phase=fract(cheer.x-bowlTime/20.+.5)-.5;
        float wave=1.-smoothstep(.027,.105,abs(phase));
        float stand=min(1.,wave*cheer.z);
        if(cheer.w>.963)stand=max(stand,.74*(.5+.5*sin(bowlTime*1.25663706+cheer.y*47.)));
        vec3 low=vec3((localUV.x-.5)*.36,.75+localUV.y*.08,.27);
        transformed=mix(low,position,stand);
        transformed.y-=.12*sin(localUV.x*3.14159)*(1.-stand*.65);
        transformed.y+=stand*.025*sin(bowlTime*3.76991118+cheer.w*57.);
      `
      );
  };
  instances(scarfGeom, scarfMat, scMats, scColors, false, false);
  // Pocket-sized supporter flags are attached to poles and ripple from the hoist.
  const flagGeo = new T.BufferGeometry(),
    fp = [],
    fc = [],
    fn = [],
    fuv = [],
    ff = [];
  const flagCols = [
    ['#b52c3b', '#efe2c9', '#b52c3b'],
    ['#0c7777', '#e0ccb0', '#237f7c'],
    ['#6e2130', '#d39b6a', '#6e2130']
  ];
  for (let i = 0; i < 15; i++) {
    const s = ((i + 0.48 + random() * 0.44) * length) / 15;
    const r = rows[pick([2, 5, 6, 10, 13, 17, 20])],
      anchor = sample(s, r.d + 0.3, r.y),
      p = anchor.p;
    const height = 2.4 + random() * 0.75,
      dir = V(anchor.nz, 0, -anchor.nx);
    if (i % 3 === 0) dir.multiplyScalar(-1);
    const poleTop = p.clone().add(V(dir.x * 0.23, height, dir.z * 0.23));
    beam(p.clone().add(V(0, 0.57, 0)), poleTop, 0.03, '#c4b59b');
    // Poles added here are emitted with the flags so they share their placement.
    const widths = [1.8, 2.07, 2.3],
      width = pick(widths),
      h = 0.88 + random() * 0.26,
      k = i < 4 || i > 12 ? 1 : i % 4 === 0 ? 2 : 0;
    const normal = V(anchor.nx, 0, anchor.nz);
    function flagPt(u, v) {
      return poleTop
        .clone()
        .addScaledVector(dir, u * width)
        .addScaledVector(normal, 0.3 * u * u)
        .add(V(0, -(1 - v) * h - 0.22 * u, 0));
    }
    for (let col = 0; col < 6; col++)
      for (let row = 0; row < 3; row++) {
        const a = col / 6,
          b = (col + 1) / 6,
          c = row / 3,
          d = (row + 1) / 3,
          shade = color(flagCols[k][row]);
        for (const [u, v] of [
          [a, c],
          [b, c],
          [b, d],
          [a, c],
          [b, d],
          [a, d]
        ]) {
          const pos = flagPt(u, v);
          fp.push(pos.x, pos.y, pos.z);
          fc.push(shade.r, shade.g, shade.b);
          fn.push(normal.x, 0, normal.z);
          fuv.push(u, v);
          ff.push(normal.x, normal.z, i);
        }
      }
  }
  const flagPoles = 15;
  instances(
    new T.CylinderGeometry(1, 1, 1, 5),
    steel,
    beams.slice(-flagPoles),
    beamColors.slice(-flagPoles),
    false,
    true
  );
  flagGeo.setAttribute('position', new T.Float32BufferAttribute(fp, 3));
  flagGeo.setAttribute('normal', new T.Float32BufferAttribute(fn, 3));
  flagGeo.setAttribute('color', new T.Float32BufferAttribute(fc, 3));
  flagGeo.setAttribute('clothUV', new T.Float32BufferAttribute(fuv, 2));
  flagGeo.setAttribute('wind', new T.Float32BufferAttribute(ff, 3));
  const flagMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: T.DoubleSide });
  flagMat.onBeforeCompile = (sh) => {
    sh.uniforms.bowlTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float bowlTime;attribute vec2 clothUV;attribute vec3 wind;'
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float bend=clothUV.x*(.27*sin(5.9*clothUV.x-bowlTime*3.14159265+wind.z)+.10*sin(9.*clothUV.x-bowlTime*5.02654825+wind.z+clothUV.y));
        transformed.xz+=wind.xy*bend;
        transformed.y+=clothUV.x*.13*sin(bowlTime*2.51327412+wind.z+clothUV.x*3.);
      `
      );
  };
  const flags = new T.Mesh(flagGeo, flagMat);
  flags.name = 'Waving supporter flags';
  root.add(flags);
  return (time, night) => {
    uTime.value = time;
    lampMat.emissiveIntensity = 0.05 + 1.9 * night;
    glassMaterial.opacity = 0.34 - 0.12 * night;
    skyGlint.value = 0.15 - 0.135 * night;
    warmWash.value = night * 0.85;
    shopLighting.color.lerpColors(shopDay, shopNight, night);
    shopLighting.color.multiplyScalar(1 + 0.48 * night);
  };
}
