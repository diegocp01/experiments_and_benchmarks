import { cotton, wear, surfaceGLSL } from './detail.js';
// Original garment sections in mm. Convert once when emitting geometry in metres.
// Cross-sections start at the front (+X), with the wearer's right side at +Z.
import * as T from 'three';
import { flexShader, hinge } from './limbs.js';
import { woodland } from './deck-issue.js';
import { glyphContours } from './stencils.js';
const { sin, cos, PI, abs } = Math,
  tau = PI * 2,
  sides = [-1, 1];
const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.024 });
// One shared, mipmapped swatch. The three projections are in each garment's
// bind space, so yarn and stains stay put under both joint and instance motion.
// All texture values are linear. R stores lightness, G the tiny yarn relief.
let swatch, woodlandPrint;
function twill() {
  const n = 512,
    pixels = new Uint8Array(n * n * 2);
  let seed = 52112;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  const grain = new Float32Array(n * n);
  for (let i = 0; i < grain.length; i++) grain[i] = random();
  function noise(x, y, k) {
    const u = x / k,
      v = y / k,
      a = Math.floor(u),
      b = Math.floor(v);
    const value = (i, j) => grain[(((b + j) * k) % n) * n + (((a + i) * k) % n)];
    return lerp(lerp(value(0, 0), value(1, 0), u - a), lerp(value(0, 1), value(1, 1), u - a), v - b);
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = x + y * n;
      const warp = sin((x * tau) / 4),
        weft = sin((y * tau) / 4);
      const bias = 0.5 + 0.45 * sin(((x - y) * tau) / 8);
      const yarn = lerp(warp, weft, bias) + 0.41 * sin(((x - y) * tau) / 8);
      const variation = grain[i] * 0.37 + noise(x, y, 4) * 0.24 + noise(x, y, 16) * 0.145 + noise(x, y, 64) * 0.13;
      const fleck = x % 16 < 1 || y % 16 < 1 ? 0.051 : 0;
      pixels[2 * i] = T.MathUtils.clamp(127 + 203 * (0.14 * yarn + variation + fleck), 0, 255);
      pixels[2 * i + 1] = T.MathUtils.clamp(127 + 105 * (0.68 * yarn + variation + fleck), 0, 255);
    }
  const sw = new T.DataTexture(pixels, n, n, T.RGFormat);
  sw.name = 'Deck jersey · cotton twill';
  sw.wrapS = sw.wrapT = T.RepeatWrapping;
  sw.generateMipmaps = true;
  sw.minFilter = T.LinearMipmapLinearFilter;
  sw.magFilter = T.LinearFilter;
  sw.anisotropy = 4;
  sw.needsUpdate = true;
  return sw;
}
cloth.onBeforeCompile = (shader) => {
  shader.uniforms.cotton = cotton;
  shader.uniforms.serviceWear = wear;
  swatch ??= twill();
  woodlandPrint ??= woodland();
  shader.uniforms.woodlandPrint = { value: woodlandPrint };
  shader.uniforms.twill = { value: swatch };
  const shared = `
    centroid varying vec3 garmentPosition;
    centroid varying vec3 clothWeights;
    centroid varying vec3 seamData;
  `;
  shader.vertexShader =
    shared +
    'attribute vec3 seams;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    garmentPosition=position/.192;
    clothWeights=normal*normal;
    clothWeights*=clothWeights;
    seamData=seams;
  `,
    );
  shader.fragmentShader =
    shared +
    surfaceGLSL +
    'uniform sampler2D cotton, woodlandPrint; uniform sampler2D twill;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    // A seam can cover just one MSAA sub-sample. At an extrapolated
    // pixel centre its fourth-power weights could sum to a negative value.
    vec3 w=max(clothWeights,vec3(0.));
    w/=max(dot(w,vec3(1.)),.00001);
    vec2 fabric=w.x*texture2D(twill,garmentPosition.zy).rg+
                w.y*texture2D(twill,garmentPosition.xz).rg+
                w.z*texture2D(twill,garmentPosition.xy).rg;
    float d=abs(seamData.y);
    float pixel=max(.14,fwidth(seamData.y));
    float pitch=seamData.z/6.8;
    float fade=1.-smoothstep(1.,5.,max(pixel,fwidth(seamData.z)));
    float stitches=.5+.5*cos(pitch*6.283185);
    float thread=(1.-smoothstep(.1,.8+pixel,abs(d-2.45)))*smoothstep(.1,.4,stitches);
    float crease=1.-smoothstep(.0,1.5+pixel,d);
    float welt=1.-smoothstep(.0,1.9+pixel,abs(d-2.3));
    float seam=fade*(.33*thread+.13*welt-.45*crease);
    float clothLuma=.986+1.07*(fabric.r-.5)+seam;
    float weave=clamp(seamData.x,0.,1.);
    diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.)*mix(1.,clothLuma,weave);
    if(seamData.x>1.5) {
      // Cylindrical garment UV. Use the continuous derivative of the angle
      // so the seam itself does not force the coarsest mip. Seed and origin
      // are constant per panel. The y offset continues past the knee joint.
      float chart=floor(seamData.x*.5);
      float cut=floor(chart*.125);
      float piece=chart-8.*cut;
      float side=piece<4.?-1.:1.;
      float style=mod(piece,4.);
      vec2 p=garmentPosition.xz*vec2(.192,.192*side);
      vec2 dt=vec2(p.y,-p.x)*.15915494/max(.00045,dot(p,p));
      float t=atan(p.x,p.y)*.15915494;
      float y=(garmentPosition.y*.192-(style>2.5?.445:0.))/.78;
      vec2 uv=vec2(t,y)+fract(vec2(.7418,.1691)*(cut+3.*side+min(style,3.-style)));
      vec2 dx=vec2(dot(dt,dFdx(p)),dFdx(y));
      vec2 dy=vec2(dot(dt,dFdy(p)),dFdy(y));
      vec3 dye=textureGrad(woodlandPrint,uv,dx,dy).rgb;
      diffuseColor.rgb*=dye/vec3(.0999,.09306,.06301);
    }
    float rangeFade=1.-smoothstep(3.8,14.,vViewPosition.z);
    float grime=wear3(garmentPosition*.192*1.3+.17,w);
    float ink=wear3(garmentPosition*.192*3.71,w);
    float abrasion=smoothstep(.6,.84,grime+.31*(ink-.46));
    float edge=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
    diffuseColor.rgb*=1.+rangeFade*((grime-.49)*.385+(ink-.5)*.189-.235*abrasion)*(.42+.58*weave);
    diffuseColor.rgb+=weave*rangeFade*.017*pow(edge,3.);
    // Keep the floats of the weave and the softer compression creases
    // anchored to the unbent panels while the joints move underneath.
    vec3 clothP=garmentPosition*1.2;
    vec3 nap=w.x*texture2D(cotton,clothP.zy).rgb+
             w.y*texture2D(cotton,clothP.xz).rgb+
             w.z*texture2D(cotton,clothP.xy).rgb;
    vec3 folds=w.x*texture2D(cotton,clothP.zy*.21).rgb+
               w.y*texture2D(cotton,clothP.xz*.21).rgb+
               w.z*texture2D(cotton,clothP.xy*.21).rgb;
    float threadRelief=nap.r-.467;
    float ripple=folds.g-.51;
    float ingrained=smoothstep(.61,.99,.55*folds.b+.45*nap.b+.135*abrasion+.12*crease*fade);
    float clothFade=rangeFade*weave;
    diffuseColor.rgb*=1.+clothFade*(.68*threadRelief+.71*ripple+.28*(nap.g-.51)+.27*(folds.b-.51));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.69,.62,.54),ingrained*clothFade);
    diffuseColor.rgb+=clothFade*(.028+.044*nap.r)*pow(edge,4.)*(1.-ingrained);
    float heightSample=weave*(fabric.g+.7*seam+.27*ink+.12*grime)+clothFade*(1.36*threadRelief+2.6*ripple+.52*nap.g);
    
  `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    roughnessFactor=clamp(roughnessFactor+clothFade*(.29*threadRelief-.19*ingrained+.26*ripple),.38,.99);
    normal=normalize(normal+.235*(normalize(dFdx(vViewPosition))*dFdx(heightSample)
                          +normalize(dFdy(vViewPosition))*dFdy(heightSample)));
  `,
      );
};

// The muster and bridge use the same woven cloth at close range.
export function dressFabric(shader) {
  cloth.onBeforeCompile(shader);
}
const jointCloth = cloth.clone();
jointCloth.onBeforeCompile = (shader) => {
  cloth.onBeforeCompile(shader);
  flexShader(shader);
};
const sole = 0x1d1e20,
  leather = 0x292a29,
  thread = 0x6c6a5f,
  webbing = 0x333631,
  alloy = 0xb3b5a6,
  tape = 0xdadcc7,
  zip = 0x242a2d;
const lerp = (a, b, q) => a + (b - a) * q;
const dye = (color, light) => new T.Color(color).multiplyScalar(light);
const shape = (x, p) => Math.sign(x) * Math.pow(abs(x), p);
const unit = new T.BoxGeometry();
const cylinder = new T.CylinderGeometry(1, 1, 1, 6);
const up = new T.Vector3(0, 1, 0);
const colorCache = new Map();
function colorOf(c) {
  if (c.isColor) return c;
  if (!colorCache.has(c)) colorCache.set(c, new T.Color(c));
  return colorCache.get(c);
}
function section(rows, y) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++;
  const a = rows[i],
    b = rows[i + 1],
    t = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3, 4].map((k) => lerp(a[k] || 0, b[k] || 0, t));
}
export class Tailor {
  constructor(detail) {
    this.hi = detail;
    this.p = [];
    this.c = [];
    this.i = [];
    this.seams = [];
  }
  vertex([x, y, z], color, shade = 1) {
    this.seams.push(0, 5000, 0);
    this.p.push(x * 0.001, y * 0.001, z * 0.001);
    const c = colorOf(color);
    this.c.push(c.r * shade, c.g * shade, c.b * shade);
  }
  // Segment indices are shared around a full circumference to avoid a lighting seam.
  grid(nx, ny, fn, flip = false, loop = false) {
    const start = this.p.length / 3,
      count = loop ? nx : nx + 1;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i < count; i++) {
        const u = i / nx,
          v = j / ny;
        this.vertex(...fn(u, v, j));
        if (!j || (!loop && !i)) continue;
        const d = start + j * count + i,
          a = i === 0 ? d + nx - 1 : d - 1,
          b = a - count,
          c = d - count;
        if (flip) this.i.push(b, c, a, c, d, a);
        else this.i.push(b, a, c, c, a, d);
      }
  }
  // Increasing Y, depth radius, breadth radius, center X, center Z, local occlusion.
  loft(color, rows, n = 10, curve = 1, fabric = 0, join = null) {
    // Bias-cut folds on the two sleeves. Keep the exact elbow ring shared
    // by the two articulated halves, and ease off under the cuff and tape.
    const sleeve = this.hi && join !== null && fabric > 2 && curve === 0.87;
    if (sleeve) {
      const rowsDense = [];
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1],
          b = rows[i];
        const steps = Math.ceil((b[0] - a[0]) / 5);
        for (let k = 0; k < steps; k++) {
          rowsDense.push(
            Array.from({ length: 6 }, (_, j) => lerp(a[j] ?? +(j === 5), b[j] ?? +(j === 5), k / steps)),
          );
        }
      }
      rows = [...rowsDense, rows.at(-1)];
      n = 21;
    }
    const start = this.p.length / 3,
      count = this.hi ? n * 2 : n;
    this.grid(
      this.hi ? n * 2 : n,
      rows.length - 1,
      (u, v, j) => {
        const [y, rx, rz, x = 0, z = 0, shade = 1] = rows[j],
          a = u * tau;
        const joint = join !== null && join === y;
        const ripples = joint ? 0 : fabric * (sin(a * 5 + y * 0.033) + 0.51 * sin(3 * a - y * 0.041));
        const fall = fabric > 2.0 ? Math.min(1, abs(y + 450) * 0.024, abs(y) * 0.023) : 0;
        const wrinkle =
          !joint && fabric
            ? Math.min(5, fabric * 1.9) * sin(a * 2 + y * 0.015) + fall * 11 * sin(a + 0.007 * y)
            : 0;
        let tuck = 0,
          bias = 0;
        if (sleeve && !joint) {
          const elbow = join === 0 ? y : y + 313;
          const q = a + this.sleeveSide * 0.83;
          const fade = Math.min(
            1,
            abs(elbow) / 32,
            join === 0 ? Math.max(0, (y + 228) / 29) : Math.max(0, (61 - y) / 86),
          );
          const place = join === 0 ? Math.min(1, abs(y + 180) / 24 + 0.04) : 1;
          const angle = y + 19 * sin(q + elbow * 0.014) + 10 * cos(2 * q - 0.007 * elbow);
          const gather = cos(angle * 0.116 + sin(q * 3.0 + elbow * 0.019) * 1.18);
          const sag = sin(3 * q - 0.049 * y + sin(q + y * 0.082));
          tuck = place * fade * (2.9 * sag - 5.9 * Math.pow(0.5 + 0.5 * gather, 5) + 1.3 * sin(0.21 * y + 4 * q));
          bias = fade * (10 * sin(q + 0.013 * y) + 6 * cos(2 * q - y * 0.004)) - wrinkle * (1 - 0.55 * fade);
        }
        const depth = shape(cos(a), curve),
          width = shape(sin(a), curve);
        return [
          [x + (rx + ripples + tuck) * depth, y + wrinkle + bias, z + (rz + ripples + tuck) * width],
          color,
          (sleeve ? 0.54 * shade + 0.46 : shade) * (1 + (sleeve ? 0.012 : 0.041) * ripples + 0.013 * tuck),
        ];
      },
      false,
      true,
    );
    this.last = start;
    if (fabric) this.stitch();
    else if (color === leather || color === webbing || color === tape) this.stitch(undefined, 0.27);
    // Close the ends that can be seen edge-on at bent elbows and ankles.
    if (rows.length > 2 && (this.hi || rows.at(-1)[1] < 37 || rows[0][1] < 32 || color === sole)) {
      const top = start + (rows.length - 1) * count;
      for (let j = 1; j < count - 1; j++) {
        if (join !== rows[0][0]) this.i.push(start, start + j, start + j + 1);
        if (join !== rows.at(-1)[0]) this.i.push(top, top + j + 1, top + j);
      }
    }
  }
  // Signed distance from the seam and progress along it, both in mm.
  // Interpolating these coordinates avoids tessellating each individual stitch.
  stitch(path = () => [5000, 0], intensity = 1) {
    for (let i = 3 * this.last; i < this.p.length; i += 3) {
      const [d, t] = path(this.p[i] * 1000, this.p[i + 1] * 1000, this.p[i + 2] * 1000);
      this.seams[i] = intensity;
      this.seams[i + 1] = d;
      this.seams[i + 2] = t;
    }
  }
  // Encode the garment panel once, keeping the seam coordinates available.
  print(cut, patch = 0, from = this.last) {
    if (!cut) return;
    for (let i = from * 3; i < this.seams.length; i += 3) this.seams[i] = 2 * (8 * cut + patch) + 1;
  }
  // Conformal cloth panels and tapes. Each edge follows the underlying section.
  patch(rows, side, z0, z1, y0, y1, depth, color, n = 4, m = 4, curve = 0.84) {
    const first = this.p.length / 3;
    this.grid(
      this.hi ? n * 2 : n,
      this.hi ? m * 2 : m,
      (u, v) => {
        const y = lerp(y0, y1, v),
          z = lerp(z0, z1, u),
          [rx, rz, x, cz] = section(rows, y);
        const dx = rx * Math.pow(Math.max(0.001, 1 - Math.pow(abs((z - cz) / rz), 2 / curve)), curve / 2);
        const edge = sin(PI * u) * sin(PI * v);
        return [[x + side * (dx + depth + 0.7 * edge), y, z], color, 0.9 + 0.13 * edge];
      },
      side < 0,
    );
    if (color === webbing || color === tape) {
      this.last = first;
      this.stitch((x, y, z) => [Math.min(y - y0, y1 - y, z - z0, z1 - z), y + z], color === webbing ? 0.84 : 0.58);
    }
  }
  part(geo, col, p, scale, q = new T.Quaternion()) {
    const idx = this.p.length / 3,
      v = new T.Vector3();
    for (let i = 0; i < geo.attributes.position.count; i++) {
      v.fromBufferAttribute(geo.attributes.position, i).multiply(scale).applyQuaternion(q).add(p);
      this.vertex(v.toArray(), col);
    }
    for (const k of geo.index.array) this.i.push(idx + k);
  }
  box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    this.part(
      unit,
      c,
      new T.Vector3(x, y, z),
      new T.Vector3(w, h, d),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
    );
  }
  line(c, r, ...points) {
    for (let i = 1; i < points.length; i++) {
      const a = new T.Vector3(...points[i - 1]),
        b = new T.Vector3(...points[i]),
        distance = a.distanceTo(b);
      const q = new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
      this.part(cylinder, c, a.lerp(b, 0.5), new T.Vector3(r, distance, r), q);
    }
  }
  mesh(name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('seams', new T.Float32BufferAttribute(this.seams, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    const obj = new T.Mesh(g, cloth);
    obj.name = name;
    obj.castShadow = obj.receiveShadow = true;
    return obj;
  }
}

// Stencilled work area and number, drawn on the rear panel without a bitmap.
const cuts = new Map();
function stencil(b, rows, txt, y, h, col) {
  if (!txt) return;
  const pitch = 0.816 * h;
  for (const [i, letter] of [...txt].entries()) {
    if (!cuts.has(letter)) {
      const [ring, ...holes] = glyphContours(letter).map((path) => path.map(([x, y]) => new T.Vector2(x, y)));
      const tris = T.ShapeUtils.triangulateShape(ring, holes);
      cuts.set(letter, { edges: [...ring, ...holes.flat()], tris });
    }
    const { edges, tris } = cuts.get(letter);
    const base = b.p.length / 3;
    for (const { x: u, y: v } of edges) {
      const z = (i - (txt.length - 1) / 2) * pitch + ((u - 4) * h) / 12;
      const at = y + h * (1 - v / 12),
        [rx, rz, x] = section(rows, at);
      const back = x - rx * Math.pow(1 - Math.pow(abs(z / rz), 2 / 0.84), 0.42);
      b.vertex([back - 4.75, at, z], col);
    }
    for (const [j, k, l] of tris) b.i.push(base + j, base + l, base + k);
  }
}
function identity(b, rows, color, seed, billet, year) {
  const ink = colorOf(color).g < 0.105 ? 0xe0dfd2 : 0x22292d;
  if (billet === 'SAFE') {
    for (const [side, z, y] of [
      [-1, 74, 156],
      [-1, 28, 60],
      [1, 30, 60],
      [1, 11, 22],
    ]) {
      const mid = side === 1 ? 419 : 290,
        offset = side === 1 ? 62 : 0;
      b.patch(
        rows,
        side,
        offset - z,
        offset + z,
        mid - y / 2,
        mid + y / 2,
        7.2 + (z < 30 ? 0.3 : 0),
        0x146043,
        8,
        8,
      );
    }
    return;
  }
  if (billet === 'CAT' && year === 2012) {
    // Single stencil below a wide tape bar on the final deployment.
    stencil(b, rows, 'SHOOTER', 333, 45, 0x4b4029);
    return;
  }
  const labels = {
    DIR: 'DIRECTOR',
    CAT: 'CAT',
    V2: 'V-2',
    FUEL: 'FUELS',
    FLY: 'FLY',
    ORD: 'ORD',
    PC: 'PC',
    GSE: 'GSE',
    DRIVER: 'FLY',
    BAY: 'BAY',
  };
  const text = labels[billet] || 'FLY',
    number = billet === 'DIR' && year === 1986 && seed === 94 ? '80' : String(((seed * 7 + 13) % 89) + 10);
  stencil(b, rows, text, 329, Math.min(55, 228 / text.length), ink);
  stencil(b, rows, number, 205, 91, ink);
}
export function floatCoat(color, pants, detail, seed, year = 2012, billet = '', cut = 0) {
  const shooting = year === 2012 && billet === 'CAT';
  const plain = year === 1963 || (year === 2012 && billet === 'PC' && seed % 2 === 0);
  const b = new Tailor(detail),
    darker = dye(color, 0.49),
    mid = dye(color, 0.75),
    light = dye(color, 1.12);
  b.loft(
    leather,
    [
      [48, 119, 184, -12],
      [52, 123, 185, -10],
      [93, 116, 177, -5],
      [96, 112, 172, -5],
    ],
    14,
    0.72,
  );
  for (const s of sides) b.box(pants, 101, 72, s * 99, 18, 52, 24, 0, -0.36 * s);
  b.line(dye(pants, 0.64), 1.65, [103, -55, 2], [108, -13, 2], [111, 24, 2], [105, 49, 2]);
  b.box(0x65665a, 116, 72, 0, 13, 33, 59);
  b.box(zip, 124, 72, 0, 7, 20, 40);
  // Cotton jersey under the sleeveless survival vest, ending in a ribbed collar.
  b.loft(
    mid,
    [
      [75, 98, 145],
      [152, 121, 178],
      [321, 133, 197, 4],
      [424, 119, 218],
      [475, 104, 213, -6],
      [498, 93, 183, -8],
      [514, 83, 139, -12],
      [524, 65, 59, -8],
    ],
    14,
    0.92,
    2.2,
  );
  b.loft(
    darker,
    [
      [498, 79, 78, -8],
      [524, 74, 76, -7],
      [543, 70, 73, -6],
      [545, 59, 62, -6],
    ],
    14,
  );
  b.stitch((x, y, z) => [y - 535, z + x], 0.64);
  // The early deck photograph shows plain jerseys over dark dungarees.
  // The ribbed hem sits above a belt rather than the later flotation pockets.
  if (plain) {
    const sweater = [
      [44, 119, 178, -6],
      [55, 123, 182, -7],
      [67, 125, 183, -8],
      [79, 126, 186, -7],
      [87, 137, 191, -8],
      [101, 135, 189, -5],
      [123, 130, 183, -2],
      [146, 129, 180, -1],
      [159, 134, 179, 1],
      [170, 131, 182, 2],
      [194, 129, 183, 2],
      [232, 134, 188, 3],
      [268, 137, 197, 5],
      [328, 140, 205, 5],
      [385, 135, 217, -1],
      [434, 127, 225, -3],
      [468, 116, 223, -4],
      [493, 101, 194, -6],
      [509, 91, 157, -11],
      [526, 71, 87, -9],
    ];
    b.loft(color, sweater, 22, 0.88, 2.48);
    b.stitch((x, y, z) => [abs(z) - 174 - 0.16 * (y - 143), y]);
    for (let j = 0; j < 4; j++) {
      const y = 51 + j * 8;
      b.loft(
        dye(color, 0.72 + j * 0.046),
        [
          [y, 129, 188, -6],
          [y + 3, 129, 188, -6],
        ],
        18,
        0.84,
      );
    }
    for (const s of sides) b.line(mid, 2, [-6, 520, s * 88], [-6, 501, s * 178], [-4, 467, s * 224]);
    if (billet === 'SAFE') identity(b, sweater, color, seed, billet, year);
    return b.mesh('Deck jersey · ribbed cotton');
  }
  const rows = [
    [95, 106, 152, 0, 0, 0.58],
    [103, 122, 177, -3],
    [122, 126, 178, -3],
    [135, 124, 177, -4, 0, 0.86],
    [162, 127, 177, -4],
    [196, 125, 175, -3, 0, 0.89],
    [221, 132, 179, -1],
    [274, 135, 180, 2],
    [324, 144, 184, 3],
    [381, 143, 187, 4],
    [425, 132, 181, 1],
    [462, 119, 173, -4],
    [490, 108, 155, -7],
    [510, 89, 134, -10],
    [520, 67, 96, -9],
  ];
  const vest =
    year === 1986 && (billet === 'CAT' || billet === 'DIR')
      ? seed % 2 === 0
        ? 0xcaa965
        : 0xd1ae61
      : billet === 'DRIVER'
        ? dye(color, 0.7)
        : shooting
          ? 0xe0b13c
          : color;
  b.loft(vest, rows, 20, 0.84, 1);
  b.stitch((x, y, z) => [abs(z) - 137 + 0.046 * (y - 350), y]);
  b.loft(
    darker,
    [
      [100, 126, 180, -3],
      [106, 128, 182, -3],
      [111, 127, 181, -3],
    ],
    16,
    0.84,
  );
  b.loft(
    webbing,
    [
      [134, 131, 182, -3],
      [166, 132, 183, -3],
    ],
    16,
    0.84,
  );
  b.box(zip, 136, 150, 3, 19, 39, 64);
  b.box(0x777666, 147, 150, 3, 7, 27, 32);
  b.patch(rows, 1, -10, 10, 170, 483, 4, webbing, 2, 12);
  b.patch(rows, 1, -2, 2, 169, 483, 7, alloy, 1, 12);
  b.box(alloy, 128, 451, 1, 12, 29, 8);
  if (detail) {
    for (let j = 0; j < 40; j++) {
      const y = 186 + j * 6.5,
        [rx, , x] = section(rows, y);
      b.box(alloy, x + rx + 8, y, j % 2 ? 2 : -2, 2.2, 1.5, 6);
    }
  }
  for (const s of sides) {
    // Rounded lower flotation cells and pocket flap.
    const cell = [
      [178, 16, 54, 112, s * 81, 0.62],
      [188, 32, 66, 114, s * 81],
      [205, 34, 69, 114, s * 81],
      [284, 35, 68, 122, s * 81],
      [303, 31, 66, 124, s * 81],
      [310, 12, 61, 119, s * 81],
    ];
    b.loft(mid, cell, 10, 0.55, 1.1);
    b.stitch((x, y, z) => [abs(z - s * 81) - 55, y]);
    b.loft(
      color,
      [
        [264, 14, 63, 145, s * 81, 0.59],
        [271, 16, 68, 147, s * 81],
        [295, 14, 70, 146, s * 81],
        [309, 11, 65, 139, s * 81],
        [314, 4, 56, 126, s * 81],
      ],
      10,
      0.61,
    );
    b.stitch((x, y, z) => [y - 274, z]);
    b.box(webbing, 164, 278, s * 81, 6, 22, 26);
    b.box(0x737264, 168, 278, s * 81, 4, 12, 13);
    if (year >= 2000) b.patch(rows, 1, s * 85 - 39, s * 85 + 39, 324, 371, 7, tape, 5, 3);
    b.patch(rows, 1, s * 85 - 39, s * 85 + 39, 381, 402, 6, webbing, 4, 2);
    // Padded collar, front opening and rear retroreflective strips.
    b.loft(
      light,
      [
        [399, 18, 31, 111, s * 82],
        [429, 29, 51, 102, s * 95],
        [466, 36, 47, 87, s * 102],
        [504, 58, 42, 36, s * 108],
        [527, 72, 36, -1, s * 100],
        [533, 51, 22, -5, s * 99],
      ],
      10,
      0.84,
    );
    b.stitch((x, y, z) => [abs(z) - 80 - (y - 398) * 0.15, y - 0.35 * x]);
    if (!shooting) {
      b.patch(rows, -1, s * 126 - 21, s * 126 + 21, 279, 437, 6, tape, 3, 6);
      if (year >= 2000) b.patch(rows, -1, s * 126 - 21, s * 126 + 21, 190, 264, 6, tape, 3, 4);
      if (detail) {
        for (const k of [-1, 1]) {
          b.patch(rows, -1, s * 126 + 21 * k - 1, s * 126 + 21 * k + 1, 181, 441, 7, thread, 1, 12);
          b.patch(rows, 1, 16 * k - 1, 16 * k + 1, 171, 475, 5, darker, 1, 12);
        }
        for (let j = 0; j < 15; j++) {
          const y = 188 + j * 15;
          b.patch(rows, -1, s * 126 - 18, s * 126 - 16, y, y + 7, 8, alloy, 1, 1);
        }
      }
    }
    if (detail) {
      b.line(darker, 2, [162, 270, s * 131], [164, 269, s * 82], [162, 270, s * 30]);
      b.line(webbing, 3, [107, 444, s * 57], [141, 397, s * 44], [151, 377, s * 39]);
      b.line(alloy, 4, [152, 381, s * 39], [152, 374, s * 39], [154, 374, s * 58], [154, 382, s * 58]);
    }
  }
  if (shooting) {
    b.patch(rows, -1, -119, 119, 389, 449, 5, 0xb7b7ae, 12, 4);
    for (const y of [390, 446]) b.patch(rows, -1, -119, 119, y, y + 1.4, 6.5, thread, 12, 1);
    b.patch(rows, -1, -40, 40, 286, 313, 6, 0x2c2921, 5, 2);
    for (const s of sides) {
      b.line(0x5a4d34, 3, [-142, 260, s * 49], [-141, 232, -s * 47]);
      b.line(0x5a4d34, 2, [-142, 255, s * 49], [-141, 227, -s * 47]);
    }
  } else b.patch(rows, -1, -88, 88, 405, 454, 5, tape, 8, 3);
  if (billet !== 'AIR') identity(b, rows, color, seed, billet, year);
  if (year === 1986 || !['SAFE', 'CAT', 'DIR'].includes(billet))
    return b.mesh('Float coat · harness, survival pouches and webbing');
  // Radio case and protected aerial on the belt.
  b.box(webbing, -87, 130, -157, 67, 129, 63, 0, -0.46);
  b.box(zip, -91, 206, -155, 61, 58, 52, 0, -0.46);
  b.line(zip, 5, [-109, 228, -159], [-117, 373, -155]);
  b.box(steelGray, -114, 179, -176, 17, 23, 16);
  return b.mesh('Float coat · harness, survival pouches and webbing');
}
const steelGray = 0x61665d;
export function flightBoot(detail) {
  const b = new Tailor(detail);
  b.loft(
    sole,
    [
      [0, 136, 53, 55],
      [7, 146, 61, 55],
      [23, 148, 63, 55],
      [28, 144, 61, 55],
    ],
    detail ? 12 : 10,
    0.64,
  );
  b.loft(
    leather,
    [
      [21, 142, 61, 54],
      [40, 142, 60, 54],
      [65, 136, 59, 54],
      [80, 119, 56, 41],
      [99, 84, 56, 7],
      [125, 66, 60],
      [147, 64, 59],
      [165, 65, 60],
      [205, 57, 54],
    ],
    detail ? 12 : 10,
    0.74,
  );
  b.loft(
    0x393a37,
    [
      [25, 49, 56, 152],
      [46, 49, 57, 152],
      [66, 46, 54, 148],
      [74, 31, 46, 142],
      [77, 12, 27, 140],
    ],
    10,
    0.73,
  );
  b.box(sole, 73, 113, 0, 12, 75, 66, 0, 0, 0.44);
  for (let j = 0; j < 5; j++) {
    b.box(0x545247, 92 - j * 6, 87 + j * 13, 0, 6, 5, 67, j % 2 ? 0.14 : -0.14, 0, 0.42);
  }
  if (detail) {
    for (let j = 0; j < 7; j++)
      for (const s of sides) {
        b.box(0x101315, -53 + j * 34, 8, s * 55, 15, 14, 13);
        b.line(thread, 2, [84 - j * 3, 89 + j * 9, s * 32], [78 - j * 3, 97 + j * 9, -s * 32]);
      }
    b.loft(
      0x545247,
      [
        [24, 148, 63, 55],
        [28, 149, 64, 55],
        [30, 147, 63, 55],
      ],
      14,
      0.64,
    );
  }
  return b.mesh('Flight deck boot');
}
// Mirror the two cut legs. Both meet at the same centreline seam. Above
// the crotch their outer arcs form a single continuous waist cross-section.
// Below it each section is a complete (slightly flattened) trouser leg.
function trouserPanels(b, a, pants, s, detail, cut, piece) {
  // Keep the same knee contact profile at both distances.
  const n = 36,
    half = n / 2;
  const joint = [0, 91, 84, -1, 0, 0.91];
  const seam = (x, y, z) => [x + 13, y];
  function tube(builder, rows, offset, upper) {
    builder.last = 0;
    const offsets = [];
    const id = (ring, k) => offsets[ring] + k;
    const strips = rows.length;
    for (let j = 0; j < strips; j++) {
      const [y, rx = 0, rz = 0, cx = 0, cz = 0, shade = 1] = rows[j];
      const rise = upper ? T.MathUtils.smoothstep(y, -172, -56) : 0;
      const plain = upper && y > -56;
      offsets.push(builder.p.length / 3);
      const flat = plain ? half + 1 : n;
      const h = y + offset;
      const amp = Math.min(1, abs(y) / 62, abs(h + 445) / 34);
      for (let i = 0; i < flat; i++) {
        const out = i <= half;
        const u = out ? i / half : (i - half) / half;
        const t = out ? -0.62 + (PI + 1.24) * u : PI + 0.62 + (PI - 1.24) * u;
        const wr =
          amp * (2.7 * sin(5 * t + 0.024 * h) + 1.77 * sin(3 * t - 0.046 * h) + 1.3 * sin(9 * t + 0.072 * h));
        const fold = amp * (5.7 * cos(2 * t + y * 0.026) + 3.35 * sin(3 * t + 0.043 * h));
        const x = cx + shape(cos(t), 0.922) * (rx + wr);
        const z = 103 + cz + shape(sin(t), 0.94) * (rz + wr);
        if (!rise) builder.vertex([x, y + fold, s * (z - 103)], pants, shade * (1 + 0.039 * wr));
        else {
          const [X, R, DX] = section(waistband, y);
          const phase = out ? PI * u : PI + PI * u;
          const seat = out
            ? (1.76 * sin(phase * 8 + 0.052 * y) + 1.09 * sin(phase * 22 + 0.032 * y)) * sin(phase)
            : 0;
          const pull = out ? 0 : 1;
          const w = out ? shape(sin(phase), 0.83) * R : 0;
          const centre = i === 0 || i === half;
          const mid = centre || !out ? 0 : seat;
          const left = out ? 0 : 37 * sin(PI * u);
          const X2 = DX + (X + mid) * (out ? shape(cos(phase), 0.843) : cos(phase));
          const Z2 = centre || !out ? 0 : w + seat;
          const Y2 = y + mid - left;
          builder.vertex(
            [lerp(x, X2, rise), lerp(y + fold, Y2, rise), s * (lerp(z, Z2, rise) - 103)],
            pants,
            shade * (1 + 0.038 * lerp(wr, mid, rise)) * (1 - 0.17 * pull * rise),
          );
        }
        if (!j || (!i && plain)) continue;
        const k = i === 0 ? n - 1 : i - 1,
          p = id(j - 1, k),
          q = id(j, k),
          r = id(j - 1, i),
          v = id(j, i);
        if (s === 1) builder.i.push(p, q, r, r, q, v);
        else builder.i.push(p, r, q, r, v, q);
      }
    }
    builder.stitch(seam);
    builder.print(cut, piece + (upper ? 0 : 3));
  }
  const waistband = [
    [-190, 106, 176, -11],
    [-153, 106, 179, -12],
    [-125, 106, 188, -13],
    [-102, 111, 190, -12],
    [-85, 113, 193, -11],
    [-71, 114, 195, -11],
    [-56, 115, 195, -11],
    [-42, 117, 195, -10],
    [-21, 118, 193, -10],
    [-8, 117, 191, -9],
    [12, 120, 189, -10],
    [36, 116, 181, -11],
    [54, 113, 179, -11],
    [75, 111, 175, -10],
  ];
  tube(
    b,
    [
      [-445, 91, 84, -1, 0, 0.91],
      [-431, 92, 84],
      [-415, 94, 86],
      [-397, 98, 88, -1],
      [-385, 92, 84, -5, 0, 0.61],
      [-368, 99, 89, -4],
      [-355, 94, 88, -3, 0, 0.79],
      [-342, 98, 91, -4],
      [-300, 103, 92, -6],
      [-264, 105, 93, -5],
      [-224, 106, 95, -6],
      [-182, 109, 96, -6],
      [-152, 110, 98, -7],
      [-133, 106, 96, -8, 0, 0.91],
      [-118, 111, 98, -6],
      [-101, 111, 99, -7, 0, 0.87],
      [-86, 108, 98, -9],
      [-71, 106, 96, -10],
      [-56, 104, 92, -11],
      [-42],
      [-21],
      [-8],
      [12],
      [36],
      [54],
      [75],
    ],
    0,
    true,
  );
  tube(
    a,
    [
      [-413, 63, 61],
      [-394, 72, 69, -2],
      [-382, 74, 69, -2, 0, 0.7],
      [-374, 77, 72, -1],
      [-362, 78, 71],
      [-349, 68, 62, -4, 0, 0.59],
      [-328, 81, 77, -4],
      [-316, 72, 70, -7, 0, 0.71],
      [-271, 73, 70, -6],
      [-195, 81, 75, -10],
      [-146, 84, 76, -10],
      [-121, 87, 82, -9],
      [-103, 84, 78, -10, 0, 0.64],
      [-90, 91, 83, -6],
      [-78, 84, 79, -7, 0, 0.61],
      [-61, 93, 85, -5],
      [-42, 89, 84],
      [-31, 88, 84, -1],
      [-16, 89, 83, -2],
      joint,
    ],
    -445,
    false,
  );
  // A small annulus closes the trouser cuff around the boot.
  const cap = (i) => (s === 1 ? a.i.push(0, i, i + 1) : a.i.push(0, i + 1, i));
  for (let i = 1; i < n - 1; i++) cap(i);
}

export function leg(pants, s, detail, cargo = true, cut = 0) {
  const piece = s > 0 ? 4 : 0;
  const b = new Tailor(detail),
    a = new Tailor(detail);
  trouserPanels(b, a, pants, s, detail, cut, piece);
  if (cargo) {
    // Bellows, stitched pocket, reinforced central inverted pleat, flap.
    b.loft(
      pants,
      [
        [-310, 50, 10, -13, s * 79, 0.68],
        [-303, 65, 16, -11, s * 85, 0.83],
        [-299, 70, 19, -9, s * 86],
        [-284, 73, 23, -11, s * 84],
        [-273, 71, 22, -11, s * 86, 0.86],
        [-253, 73, 22, -10, s * 88],
        [-232, 74, 21, -9, s * 92],
        [-200, 74, 18, -9, s * 92],
        [-165, 70, 18, -9, s * 90, 0.8],
        [-158, 61, 12, -9, s * 88, 0.73],
      ],
      12,
      0.46,
      1.37,
    );
    b.stitch((x, y, z) => [Math.abs(x + 10) - 55, y]);
    b.print(cut, piece + 1);
    b.loft(
      dye(pants, 1.04),
      [
        [-298, 12, 4, -10, s * 102, 0.75],
        [-276, 13, 6, -11, s * 104],
        [-243, 14, 7, -9, s * 106],
        [-208, 13, 6, -10, s * 108],
        [-184, 12, 4, -10, s * 106],
      ],
      7,
      0.64,
      0.71,
    );
    b.stitch((x, y, z) => [x + 2, y]);
    b.print(cut, piece + 1);
    b.loft(
      dye(pants, 0.92),
      [
        [-203, 45, 5, -12, s * 105, 0.84],
        [-200, 62, 8, -12, s * 108],
        [-191, 73, 10, -9, s * 108],
        [-177, 76, 10, -9, s * 106],
        [-163, 74, 11, -10, s * 104],
        [-151, 72, 11, -10, s * 99],
        [-145, 65, 7, -10, s * 95, 0.86],
      ],
      11,
      0.54,
      0.9,
    );
    b.stitch((x, y, z) => [y + 194, x]);
    b.print(cut, piece + 2);
    if (detail)
      for (const k of [-1, 1]) {
        b.line(dye(pants, 0.7), 1.04, [-10 + k * 44, -183, s * 117], [-10 + k * 44, -169, s * 116]);
        b.line(dye(pants, 1.12), 0.89, [-10 + k * 44, -167, s * 116], [-10 + k * 44, -163, s * 115]);
      }
  }
  const upper = b.mesh(cargo ? 'Trousers · bellows pocket' : 'Trousers · plain seam'),
    lower = a.mesh('Trouser leg');
  upper.material = lower.material = jointCloth;
  hinge(upper, (x, y, z, i) => {
    // Leave the seat free to hinge above the outer thigh. The endpoints
    // on the inseam are sewn to the common pelvis all the way to the fork.
    const inseam = T.MathUtils.smoothstep(Math.abs(z), 0.08, 0.103) * (s * z < 0 ? 1 : 0);
    const hip = T.MathUtils.smoothstep(y, -0.225, -0.015);
    const top = lerp(hip, T.MathUtils.smoothstep(y, -0.155, -0.093), inseam);
    if (top > 0) return [0, 0, -0.103 * s, top];
    const hinge = 0.5 * T.MathUtils.clamp(1 - (y + 0.445) / 0.159, 0, 1);
    return [0, -0.445, 0, -hinge];
  });
  hinge(lower, (x, y) => [0, 0, 0, 0.5 * T.MathUtils.clamp(1 + y / 0.159, 0, 1)]);
  return [upper, lower];
}
export function sleeve(color, detail, s, year = 2012) {
  const b = new Tailor(detail),
    f = new Tailor(detail);
  b.sleeveSide = f.sleeveSide = s;
  // Scye and deltoid flow into a loose upper sleeve, gathered below the elbow.
  b.loft(
    color,
    [
      [-313, 68, 64],
      [-303, 69, 64, -1],
      [-294, 69, 64, -3],
      [-286, 68, 63, -5, 0, 0.66],
      [-273, 73, 67, -4],
      [-259, 68, 64, -3, 0, 0.69],
      [-243, 73, 69, -6],
      [-179, 72, 69, -4],
      [-140, 79, 74, -1],
      [-122, 74, 69, 0, 0, 0.69],
      [-105, 80, 75],
      [-68, 78, 74],
      [0, 83, 76, 0, -7 * s],
      [31, 77, 72, 0, -19 * s],
      [51, 66, 69, 0, -33 * s],
      [65, 50, 56, 0, -47 * s],
      [75, 32, 28, 0, -59 * s],
    ],
    detail ? 10 : 8,
    0.87,
    3.36,
    -313,
  );
  b.stitch((x, y, z) => [y + 32 - 0.31 * x + 0.15 * s * z, x + 0.77 * s * z]);
  f.loft(
    color,
    [
      [-263, 36, 37],
      [-249, 40, 39],
      [-226, 43, 41],
      [-221, 53, 53, -1],
      [-210, 49, 47, 0, 0, 0.66],
      [-188, 55, 54],
      [-144, 58, 56],
      [-124, 62, 58],
      [-109, 60, 55, -1, 0, 0.6],
      [-92, 66, 63],
      [-80, 59, 57, -3, 0, 0.67],
      [-68, 69, 64, -1],
      [-52, 64, 60, -3, 0, 0.65],
      [-43, 68, 64],
      [-27, 67, 61, -1],
      [-17, 68, 62],
      [-9, 68, 63],
      [0, 68, 64],
    ],
    detail ? 10 : 8,
    0.87,
    2.35,
    0,
  );
  f.stitch((x, y, z) => [x + 4, y]);
  f.loft(
    dye(color, 0.57),
    [
      [-260, 44, 44],
      [-256, 46, 44],
      [-233, 48, 47],
      [-225, 48, 47],
    ],
    10,
  );
  if (year >= 2000)
    f.loft(
      tape,
      [
        [-197, 61, 60],
        [-164, 62, 61],
      ],
      10,
    );
  if (detail) {
    for (const y of [-256, -250, -242, -234])
      f.loft(
        dye(color, 0.85),
        [
          [y, 48, 47],
          [y + 2, 48, 47],
        ],
        10,
      );
    for (const y of [-199, -162])
      f.loft(
        dye(color, 0.67),
        [
          [y, 59, 58],
          [y + 3, 59, 58],
        ],
        10,
      );
  }
  const top = b.mesh('Jersey · shoulder and sleeve'),
    bottom = f.mesh('Jersey · gathered cuff');
  top.material = bottom.material = jointCloth;
  hinge(top, (x, y, z) => {
    if (y > -0.16) return [0, 0, 0, 0.69 * T.MathUtils.smoothstep(y, -0.16, 0.085)];
    return [0, -0.313, 0, -0.5 * T.MathUtils.clamp(1 - (y + 0.313) / 0.136, 0, 1)];
  });
  hinge(bottom, (x, y) => [0, 0, 0, 0.5 * T.MathUtils.clamp(1 + y / 0.136, 0, 1)]);
  return [top, bottom];
}
// A driver's gloved fingers bend around the rim. The hand coordinate X
// follows its tangent, Y points back to the cuff, the thumb wraps inboard.
function wheelGlove(s, detail) {
  const b = new Tailor(detail);
  const tan = 0xad8753,
    hide = 0x997547,
    welt = 0x6b5335;
  b.loft(
    tan,
    [
      [-102, 31, 10, 0, 0],
      [-94, 46, 16, 0, 0],
      [-77, 51, 21, 0, 1 * s],
      [-55, 48, 23, 3, 2 * s],
      [-31, 41, 23],
      [-18, 40, 26],
      [2, 36, 33],
      [15, 31, 31],
    ],
    10,
    0.84,
  );
  b.stitch((x, y, z) => [y + 69, x], 0.59);
  b.loft(
    hide,
    [
      [-29, 42, 34],
      [-21, 44, 36],
      [-10, 46, 39],
      [1, 43, 38],
      [18, 37, 32],
    ],
    10,
    0.79,
  );
  b.stitch((x, y, z) => [y + 23, x + z], 0.77);
  b.box(welt, 2, -12, s * 35, 58, 16, 8);
  b.box(thread, 2, -12, s * 40, 42, 9, 4);
  function curl(points, radius, col) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z * s)));
    const tube = new T.TubeGeometry(path, 32, radius, 10, false);
    b.part(tube, col, new T.Vector3(), new T.Vector3(1, 1, 1));
    b.part(new T.SphereGeometry(radius, 13, 10), col, path.getPoint(1), new T.Vector3(0.99, 1, 0.98));
    const seam = points.map(([x, y, z]) => [x + radius * 0.84, y, z * s]);
    b.line(welt, 0.94, ...seam);
  }
  for (const [j, x] of [34, 11.5, -11, -32].entries()) {
    const pts = [
      [x, -66, 4],
      [x, -84, -2],
    ];
    for (let k = 0; k <= 8; k++) {
      const a = ((j === 3 ? 2.78 : 3.17) * k) / 8;
      pts.push([x, -94 - 27.1 * sin(a), -32 + 27.1 * cos(a)]);
    }
    curl(pts, [11.5, 11.7, 10.9, 10.1][j], j % 2 ? 0xb98c50 : tan);
  }
  curl(
    [
      [33, -28, -6],
      [45, -46, -17],
      [47, -61, -38],
      [41, -73, -53],
      [29, -84, -58],
    ],
    14.1,
    0xbf955e,
  );
  return b.mesh('Driver · leather glove');
}
export function glove(s, detail, grip, tint = 'natural') {
  if (grip === 'wheel') return wheelGlove(s, detail);
  const b = new Tailor(detail),
    fingers = !grip && s === 1 ? new Tailor(detail) : b;
  const [hide, shade, fingertip, thumb] =
    tint === 'dark'
      ? [0x292827, 0x181a1b, 0x30312f, 0x383632]
      : tint === 'tan'
        ? [0xad8753, 0x7b583c, 0x9e7542, 0xb38856]
        : [0xb7a282, 0x967d5f, 0xaf9877, 0xc2ad8f];
  b.loft(
    hide,
    [
      [-102, 32, 16, 0],
      [-92, 48, 23, 0],
      [-64, 52, 27, 3],
      [-30, 45, 23, 3],
      [-12, 39, 22],
      [6, 36, 34],
      [14, 37, 35],
    ],
    8,
    0.78,
  );
  b.stitch((x, y, z) => [y + 81, x], 0.41);
  b.loft(
    shade,
    [
      [-31, 43, 35],
      [-26, 45, 36],
      [-11, 46, 41],
      [0, 44, 41],
    ],
    8,
    0.82,
  );
  b.box(webbing, 2, -11, s * 35, 58, 20, 8);
  b.box(thread, 2, -11, s * 40, 42, 13, 4);
  for (let j = 0; j < 4; j++) {
    const x = 35 - j * 23,
      len = [84, 81, 73, 55][j],
      z = -s * (j === 0 ? 2 : 9 + abs(j - 1.5) * 2);
    const digit = j === 0 ? b : fingers;
    digit.loft(
      j % 2 ? hide : fingertip,
      grip
        ? [
            [-121, 8, 9, x, z * 5],
            [-118, 12, 17, x, z * 3.5],
            [-105, 13, 20, x, z * 2],
            [-95, 13, 15, x, 0],
            [-73, 12, 11, x, 3],
          ]
        : [
            [-90 - len, 4, 4, x + 5, z * 4],
            [-86 - len, 9, 8, x + 4, z * 3.8],
            [-90 - len * 0.62, 10, 11, x + 3, z * 1.85],
            [-110, 11, 12, x, z * 0.37],
            [-91, 12, 13, x, 0],
            [-82, 10, 12, x, 0],
          ],
      detail ? 6 : 5,
      0.83,
    );
    if (detail) b.line(shade, 1.2, [x, -94, s * 14], [x, -72, s * 22], [x * 0.74, -38, s * 24]);
  }
  b.loft(
    thumb,
    grip
      ? [
          [-116, 6, 6, 39, -s * 36],
          [-107, 14, 12, 44, -s * 39],
          [-84, 17, 16, 52, -s * 32],
          [-55, 20, 17, 48, -s * 21],
          [-33, 18, 17, 37, -s * 12],
          [-18, 9, 12, 26, -s * 7],
        ]
      : [
          [-110, 6, 6, 64, -s * 42],
          [-102, 13, 13, 62, -s * 38],
          [-80, 16, 16, 62, -s * 31],
          [-64, 17, 18, 57, -s * 21],
          [-43, 19, 18, 45, -s * 12],
          [-20, 11, 12, 29, -s * 6],
        ],
    8,
  );
  const palm = b.mesh('Leather glove · articulated fingers');
  if (fingers !== b) {
    const curl = fingers.mesh('Middle, ring and little fingers');
    curl.position.y = -0.091;
    curl.geometry.translate(0, 0.091, 0);
    palm.add(curl);
  }
  return palm;
}
