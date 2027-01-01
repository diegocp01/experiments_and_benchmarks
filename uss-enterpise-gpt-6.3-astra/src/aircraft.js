import { mirror as liveMirror, glassGLSL } from './mirror.js';
import { polish, wear, canopyLight } from './detail.js';
import { lightSkin, keyLight } from './sky-key.js';
import { articulate, frontSeal, flapSeal } from './high-lift.js';
import { helicopter, rotorData } from './rotorcraft.js';
import { setRotorPose } from './rotors.js';
import { tracer, tracerID } from './tracer.js';
import { viking, vikingID } from './viking.js';
import { skyraider, skyGear, skyPark } from './skyraider.js';
// Air wing of CVAN/CVN-65. Airframes are lofted in metres, pointing down -Z.
// Each variant shares one baked airframe and paint chart, plus independent gear and hook pivots.
import * as T from 'three';
import { fleetPaint, tailNumber, unit } from './fleet-paint.js';
import { earlyPaint, identification } from './early-markings.js';
import { stencil } from './stencils.js';
import { compact3 } from './kit.js';
import { rollingStock, noseTow } from './running-gear.js';
import { attachment, launchLugs } from './bridle.js';
import { legacyHornet } from './legacy-hornet.js';
import { intruder } from './intruder.js';
import { vigilante } from './vigilante.js';
import { crusader } from './crusader.js';
import { corsair } from './corsair.js';
import { cockpit } from './aviator.js';
import { finishAircraft } from './paint.js';

const pi = Math.PI,
  tau = pi * 2,
  { sin, cos, sqrt } = Math;
const signed = (a, p) => Math.sign(a) * Math.abs(a) ** p;
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const V = (a) => new T.Vector3(...a);
const sides = [-1, 1];
const white = 0xedece4,
  steel = 0x788087,
  dark = 0x303940,
  rubber = 0x1f252a,
  soot = 0x0e1419,
  silver = 0xc5ccca;
const undercarriage = new Map(),
  fleet = new Map(),
  materials = new Map();
const clearcoat = new T.MeshStandardMaterial({
  color: 0x566a70,
  metalness: 0.41,
  roughness: 0.074,
  envMapIntensity: 1.37,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.31,
  depthWrite: false,
  forceSinglePass: true,
});
// Anti-glare coating on the transparent hood. An oblique sight line
// picks up much stronger sky reflections at the rim and on the windscreen.
clearcoat.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, liveMirror, canopyLight, { serviceWear: wear, acrylic: polish });
  shader.vertexShader =
    'varying vec3 bubblePoint;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n bubblePoint=position;');
  shader.fragmentShader =
    glassGLSL +
    'varying vec3 bubblePoint;uniform sampler2D canopySky,serviceWear,acrylic;uniform vec3 skyRay;uniform float skyLow,skyNight;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
  float rimGlass=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.3);
  vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
  vec2 chart=vec2(mix(.59497,.59985,skyLow)+(atan(ray.z,ray.x)-atan(skyRay.z,skyRay.x))/6.283185,
    asin(clamp(ray.y,0.,1.))*.63662);
  vec3 sky=exp2(textureLod(canopySky,chart,1.6).rgb*12.75-6.);
  float fresnel=.055+.92*pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
  float fleck=texture2D(serviceWear,bubblePoint.zy*.86+bubblePoint.xx*.451).r;
  vec2 arc=vec2(bubblePoint.z+.28*bubblePoint.x,bubblePoint.y-.63*abs(bubblePoint.x));
  vec3 wipe=texture2D(acrylic,arc*.61).rgb;
  float sunSpot=pow(max(.0,dot(ray,skyRay)),39.);
  float scuff=clamp(wipe.r*1.21+.11*wipe.b,.0,1.)*(1.-smoothstep(6.,17.,length(vViewPosition)));
  float haze=.042*smoothstep(.73,.99,fleck)+(.012+.066*wipe.g)*scuff;
  vec3 coat=mix(vec3(.59,.77,.88),vec3(.67,.47,.29),skyLow);
  vec3 reflection=mix(vec3(.024,.048,.071),min(sky,vec3(4.3))*coat,smoothstep(-.015,.075,ray.y));
  float shade=(1.-skyNight*.962);
  diffuseColor.a=clamp(.245+.59*rimGlass+haze,.2,.84);
  if(gl_FrontFacing)diffuseColor.a*=.54;
  outgoingLight=outgoingLight*vec3(.63,.69,.72)+shade*(reflection*(.17+.53*fresnel)+haze*.34);
  vec4 actual=reflectedDeck(cameraPosition-vViewPosition*mat3(viewMatrix),ray);
  outgoingLight=mix(outgoingLight,actual.rgb*vec3(.86,.96,1.06)+outgoingLight*.23,actual.a*(.73+.22*rimGlass));
  outgoingLight+=vec3(.91,.942,1.)*shade*scuff*(.093+.67*sunSpot);
  diffuseColor.a+=actual.a*.214*(1.-diffuseColor.a);
  #include <opaque_fragment>
  `,
    );
};
const goldHood = clearcoat.clone();
goldHood.color.setHex(0xa27c56);
goldHood.opacity = 0.44;
goldHood.onBeforeCompile = clearcoat.onBeforeCompile;
const smoke = clearcoat.clone();
smoke.color.setHex(0x241f22);
smoke.opacity = 0.646;
smoke.roughness = 0.123;
smoke.envMapIntensity = 0.82;
smoke.metalness = 0.268;
const windscreen = new T.MeshStandardMaterial({
  color: 0x6890a4,
  vertexColors: true,
  metalness: 0.6,
  roughness: 0.087,
  envMapIntensity: 1.93,
  side: T.DoubleSide,
});
const propellerSkin = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.59,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  forceSinglePass: true,
});
const palette = new Map();
function tint(c) {
  if (!palette.has(c)) palette.set(c, new T.Color(c));
  return palette.get(c);
}

// Orthographic paint charts. Dividing the upper and lower surfaces lets the
// early aircraft retain their white control surfaces and white bellies.
// Redraw the original paint paths at higher resolution on close approach.
// Keep one high-resolution chart resident across the fleet.
let currentChart;
export function resolveChart(mat, cap) {
  if (!mat?.chart || mat === currentChart || cap < 4096) return;
  if (currentChart) {
    currentChart.map.dispose();
    currentChart.map = currentChart.chart.original;
  }
  const { type, livery } = mat.chart;
  mat.map = finish(type, livery, 2);
  currentChart = mat;
}
function finish(type, livery = '', density = 1) {
  // Surface colours are shared. Distinct squadron art is projected in local metres.
  const key = type + (['A4', 'EA6'].includes(type) ? livery : '');
  if (density === 1 && materials.has(key)) return materials.get(key);
  const old = ['E1', 'F4', 'A4', 'F8', 'RF8', 'A5', 'A1'].includes(type),
    tram = type === 'A6',
    rooks = type === 'EA6' && livery === 'VAQ-137',
    wizard = type === 'EA6' && !rooks,
    tom = type === 'F14',
    eagle = type === 'E2' || type === 'E2early';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048 * density;
  const c = canvas.getContext('2d');
  if (density > 1) c.scale(density, density);
  let seed = 22193;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function rect(col, ...v) {
    c.fillStyle = col;
    c.fillRect(...v);
  }
  function poly(col, ...a) {
    c.beginPath();
    for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.fillStyle = col;
    c.fill();
  }
  function path(col, w, ...a) {
    c.beginPath();
    for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  const borders = [];
  function seam(...p) {
    borders.push(p);
    path('#1824340a', 3.6, ...p);
    path('#101c2713', 1.1, ...p);
    c.save();
    c.translate(1.33, 1.25);
    path('#efeae61b', 0.88, ...p);
    c.restore();
  }
  function label(msg, x, y, w, h, col) {
    c.save();
    c.translate(x, y);
    c.font = '900 100px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(w / c.measureText(msg).width, h / 74);
    c.fillStyle = col;
    c.fillText(msg, 0, 4);
    c.restore();
  }
  const viking = type === 'S3';
  const full = old || viking || tom || type === 'E2early';
  const ink = full ? '#192537' : '#47535f',
    blue = full ? '#182e48' : '#505e6b',
    red = full ? '#bc3127' : '#505e6b';
  const top = viking
    ? '#c3c5c1'
    : old
      ? '#d3d3cb'
      : tom
        ? '#b7b8b4'
        : eagle
          ? '#c3c9c8'
          : type === 'A7'
            ? '#929fa9'
            : tram || wizard
              ? '#a7afb4'
              : '#929fa9';
  const bottom = viking ? '#f0f1eb' : old ? '#f4f3e9' : tom ? '#c2c3bd' : eagle ? '#d6dcd9' : '#b0babf';
  const code = old ? 'AE' : viking || tom || type === 'A7' || tram || wizard || type === 'E2early' ? 'NH' : 'AB';
  function insig(x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    rect(blue, -1.95, -0.435, 3.9, 0.87);
    c.beginPath();
    c.arc(0, 0, 1, 0, tau);
    c.fillStyle = blue;
    c.fill();
    const fill = full ? '#fbfcf5' : top;
    for (const s of sides) {
      rect(fill, s * 0.88, -0.315, s * 0.94, 0.63);
      rect(red, s * 0.88, -0.11, s * 0.94, 0.22);
    }
    const pts = [];
    for (let i = 0; i < 5; i++) pts.push(0.88 * sin(i * tau * 0.4), -0.88 * cos(i * tau * 0.4));
    poly(fill, ...pts);
    c.restore();
  }
  rect('white', 0, 0, 2048, 2048);
  // Fuselage chart, top to keel.
  rect(top, 0, 0, 2048, 718);
  c.beginPath();
  for (let i = 0; i < 2050; i += 4) c.lineTo(i, 421 + sin(i * 0.046) * 6 + sin(i * 0.013) * 11);
  c.lineTo(2050, 725);
  c.lineTo(0, 725);
  c.fillStyle = bottom;
  c.fill();
  // The radome is smooth. Irregular access bays below the cockpit
  // and structural joints farther aft break up the painted shell.
  seam(252, 5, 252, 718);
  for (const x of [335, 468, 582, 724, 836, 953, 1060, 1180, 1328, 1486, 1590, 1637, 1758, 1896, 1975]) {
    const y = x % 3 ? 4 : 133;
    seam(x, y, x, x < 724 ? 287 : 334);
    if (x > 335) seam(x, 334, x + (x % 5 === 0 ? 22 : 0), 460, x + (x % 5 === 0 ? 22 : 0), 718);
    rect(rnd() > 0.5 ? '#141c2107' : '#ffffff0c', x, 0, 52 + 45 * rnd(), 720);
  }
  seam(258, 95, 724, 95, 754, 119, 1900, 119);
  seam(252, 287, 702, 287, 763, 334, 2045, 334);
  seam(459, 498, 559, 498, 600, 472, 1536, 472, 1564, 496, 1927, 496);
  seam(291, 563, 574, 563, 648, 622, 2032, 622);
  function door(x, y, w, h, r = 4) {
    seam(
      x + r,
      y,
      x + w - r,
      y,
      x + w,
      y + r,
      x + w,
      y + h - r,
      x + w - r,
      y + h,
      x + r,
      y + h,
      x,
      y + h - r,
      x,
      y + r,
      x + r,
      y,
    );
    rect('#22323a06', x + 1, y + 1, w - 2, h - 2);
  }
  for (const [x, y, w, h] of [
    [269, 168, 48, 94],
    [346, 127, 106, 145],
    [499, 187, 69, 79],
    [593, 104, 87, 54],
    [618, 171, 94, 94],
    [330, 330, 92, 64],
    [270, 497, 51, 44],
    [468, 377, 73, 95],
    [601, 480, 72, 65],
    [792, 166, 34, 108],
    [861, 159, 71, 118],
    [952, 497, 93, 41],
    [1421, 367, 42, 73],
    [1706, 218, 43, 92],
    [1882, 532, 119, 81],
  ])
    door(x, y, w, h);
  for (const x of [755, 977, 1108, 1209, 1335, 1524, 1662, 1811, 1964]) {
    const y = 149 + 62 * rnd();
    door(x, y, 47, 63 + 22 * rnd());
    for (let k = 0; k < 5; k++) rect('#17202a4a', x + 9, y + 10 + 7 * k, 28, 2.22);
    const yy = 350 + 12 * rnd();
    door(x, yy, 61, 86);
  }
  // Wing chart, leading edge above, trailing edge below.
  rect(top, 0, 740, 1096, 686);
  rect(viking || old ? '#efeee8' : top, 0, 1263, 1096, 163);
  rect('#3a424716', 0, 752, 1096, 41);
  for (const y of [758, 813, 997, 1176, 1263, 1271, 1400]) seam(0, y, 1100, y);
  for (let i = 0; i < 12; i++) {
    const x = 4 + 90 * i;
    seam(x, 758, x, 1400);
    if (i % 2 === 1) seam(x + 7, 1004, x + 80, 1004, x + 80, 1168, x + 7, 1168, x + 7, 1004);
    rect('#25292c15', x + 10, 1275, 4, 111 * rnd());
    if (i % 2 === 0) {
      const cy = i % 3 === 1 ? 898 : 1070;
      for (let k = 0; k < 2; k++) {
        c.beginPath();
        c.arc(x + 44, cy, 19 - k * 5, 0, tau);
        c.lineWidth = 2 - k;
        c.strokeStyle = k ? '#ffffff6b' : '#25374868';
        c.stroke();
      }
      rect('#29303974', x + 39, cy, 10, 2);
    }
    for (const py of [812, 1267]) {
      rect('#23293459', x + 16, py - 3, 22, 6);
      rect('#ffffff8a', x + 18, py, 16, 1);
    }
    if (i > 1 && i < 10) rect('#3b434944', x - 4, 1254, 9, 25);
  }
  // Tail chart, normalized from root to tip.
  rect(top, 1110, 740, 916, 686);
  if (type !== 'A4') rect(old ? '#f4f3eb' : top, 1738, 744, 289, 680);
  if (type === 'A4') {
    const band = { 'VA-64': '#202428', 'VA-76': '#375731' }[livery];
    if (band) rect(band, 1110, 744, 916, 37);
  }
  if (type === 'A5') rect('#343633', 1110, 744, 915, 73);
  if (eagle) {
    rect('#3a4c5f', 1110, 744, 915, 73);
    label(code, 1510, 1055, 480, 181, ink);
    label(type === 'E2early' ? 'VAW-117' : 'VAW-123', 1460, 1319, 360, 45, ink);
  }
  for (const y of [762, 819, 1099, 1253, 1366]) seam(1117, y, 2020, y);
  if (type !== 'A4') seam(1738, 750, 1747, 1263, 1819, 1375, 2010, 1375);
  for (let i = 0; i < 8; i++) {
    const x = 76 + i * 138;
    label('NO STEP', x, 1242, 61, 9, '#1f2a3794');
    label('NO STEP', x, 838, 61, 9, '#1f2a377a');
  }
  // Uneven fading and streaks baked into the paint, independent of camera.
  for (let i = 0; i < 1080; i++) {
    const x = rnd() * 2048,
      y = rnd() * 1420,
      r = 12 + 81 * rnd();
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.45 ? '#39231412' : '#fbfaf717');
    g.addColorStop(1, '#47535900');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 3900; i++) {
    const x = rnd() * 2048,
      y = rnd() * 1420;
    path(
      rnd() > 0.5 ? '#17232c0c' : '#ffffff15',
      rnd() * 4,
      x,
      y,
      x + (y < 720 ? 103 * rnd() : rnd() * 3),
      y + (y > 720 ? 96 * rnd() : rnd() * 3),
    );
  }
  // Exhaust staining, walking wear on the roots, and faint oil streaks.
  for (let j = 0; j < 920; j++) {
    const x = 130 + 1897 * rnd(),
      y = 11 + 670 * rnd(),
      len = (12 + 91 * rnd()) * (0.7 + x / 3040);
    const col = j % 3 === 0 ? '#38302615' : '#eef2ee13';
    poly(col, x, y, x + len, y + 1, x + 4, y + 1 + 5 * rnd());
  }
  for (let j = 0; j < 48; j++) {
    const y = 79 + rnd() * 507;
    poly('#46291806', 1638 + rnd() * 219, y, 2048, y - 13, 2048, y + 23);
  }
  for (const x of [93, 264, 443, 627, 903]) {
    const y = 1277 + 3 * rnd();
    for (let j = 0; j < 13; j++) {
      const px = x + 12 * rnd();
      poly('#25242319', px, y, px + 5, y, px + 9, y + 104 * rnd());
    }
  }
  // Marking atlas. Transparency is discarded in the material to retain a
  // single opaque draw for the whole airframe.
  c.clearRect(0, 1440, 2048, 608);
  insig(320, 1615, 155);
  label(type === 'F18C' ? 'MARINES' : 'NAVY', 960, 1615, 574, type === 'F18C' ? 154 : 202, ink);
  if (type === 'A4') label(livery, 873, 1768, 308, 34, ink);
  label('USS ENTERPRISE', 1610, 1588, 642, 77, ink);
  for (let i = 0; i < 10; i++) label(i.toString(), 75 + i * 150, 1905, 132, 199, ink);
  poly('#c89324', 1530, 1798, 1800, 1798, 1665, 2010);
  poly('#262d32', 1551, 1810, 1779, 1810, 1665, 1989);
  label('DANGER', 1665, 1857, 160, 29, '#f3e9d2');
  rect('white', 1840, 1800, 208, 248);
  const ochre = old ? '#edb933' : '#c4b386';
  rect(ochre, 1288, 1687, 456, 71);
  poly(ochre, 1743, 1674, 1902, 1723, 1743, 1773);
  label('RESCUE', 1521, 1722, 332, 46, '#2c373f');
  label('LIFT HERE', 1538, 1481, 296, 29, ink);
  // Fine mottling in the paint layer only. It remains fixed as the camera moves.
  for (let n = 0; n < 19000; n++) {
    rect(n % 2 ? '#564b3e0d' : '#ffffff15', rnd() * 2046, rnd() * 1420, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  // Service hatches, latches and rows of fasteners on the stores pylons.
  rect(top, 1830, 1790, 218, 150);
  for (const x of [1860, 1920, 1970]) {
    rect('#202b3817', x, 1812, 46, 74);
    seam(x, 1812, x + 46, 1812, x + 46, 1886, x, 1886, x, 1812);
    rect('#243440aa', x + 13, 1821, 19, 4);
    for (const y of [1838, 1850, 1862]) rect('#1c28317a', x + 34, y, 4, 4);
  }
  seam(1832, 1896, 2047, 1896);
  for (let i = 0; i < 17; i++) rect('#1b262e9c', 1837 + 12 * i, 1907, 3, 3);
  rect('#ffffff', 1840, 1952, 206, 96);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 16;
  if (density > 1) return tex;
  const mat = new T.MeshStandardMaterial({
    map: tex,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.12,
    alphaTest: 0.32,
  });
  // The two mirrored skins have opposite winding. Bias toward the light on both sides.
  mat.onBeforeCompile = (shader) => {
    finishAircraft(shader, borders);
    const chunk = T.ShaderChunk.shadowmap_vertex.replace(
      'vec4 shadowWorldPosition;',
      `
       if (dot(shadowWorldNormal,skyDirection)<0.) shadowWorldNormal=-shadowWorldNormal;
       vec4 shadowWorldPosition;`,
    );
    shader.uniforms.skyDirection = keyLight;
    shader.vertexShader =
      'uniform vec3 skyDirection;\n' + shader.vertexShader.replace('#include <shadowmap_vertex>', chunk);
  };
  mat.chart = { type, livery, original: tex };
  mat.name = 'Naval aviation · ' + type;
  materials.set(key, mat);
  return mat;
}

const blank = [1940, 2002];
const grey = (value) => Math.min(255, Math.max(0, Math.round(value))) * 0x010101;
class Batch {
  constructor() {
    this.p = [];
    this.i = [];
    this.c = [];
    this.uv = [];
    this.unpaired = [];
  }
  // Genuine one-sided fittings and markings are recorded separately for the
  // mirror audit. The underlying skin must still pass on both sides.
  detail(name, draw) {
    const start = this.p.length / 3;
    draw();
    this.unpaired.push([start, this.p.length / 3, name]);
  }
  grid(nx, ny, fn, col = 0xffffff, uv = () => blank) {
    const start = this.p.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const x = i / nx,
          y = j / ny,
          p = fn(x, y),
          tc = uv(x, y),
          k = tint(typeof col === 'function' ? col(x, y) : col);
        this.p.push(...p);
        this.c.push(k.r, k.g, k.b);
        this.uv.push(tc[0] / 2048, 1 - tc[1] / 2048);
        if (i && j) {
          const d = start + j * (nx + 1) + i;
          this.i.push(d - nx - 2, d - nx - 1, d, d - nx - 2, d, d - 1);
        }
      }
  }
  quad(a, b, c, d, col, uv) {
    this.grid(1, 1, (s, t) => lerp(lerp(a, b, s), lerp(d, c, s), t), col, uv);
  }
  tube(a, b, r, col, r2 = r, n = 10, cap = true) {
    n += n % 2;
    const axis = V(b).sub(V(a)).normalize();
    const u = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.95 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize();
    const v = axis.clone().cross(u);
    const ring = (p, r, x) => [
      p[0] + r * (u.x * cos(x * tau) + v.x * sin(x * tau)),
      p[1] + r * (u.y * cos(x * tau) + v.y * sin(x * tau)),
      p[2] + r * (u.z * cos(x * tau) + v.z * sin(x * tau)),
    ];
    this.grid(n, 1, (x, y) => ring(y ? b : a, y ? r2 : r, x), col);
    if (cap)
      for (const [p, s] of [
        [a, r],
        [b, r2],
      ])
        this.grid(n, 1, (x, y) => ring(p, y * s, x), col);
  }
  orb([x, y, z], rx, ry, rz, col, n = 16) {
    n += n % 2;
    this.grid(
      n,
      Math.ceil(n / 2),
      (u, v) => [x + rx * cos(u * tau) * sin(v * pi), y + ry * cos(v * pi), z + rz * sin(u * tau) * sin(v * pi)],
      col,
    );
  }
  mesh(mat, name) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('color', compact3(this.c));
    // Preserve sub-texel accuracy on vector seams and stencils.
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.i);
    geo.userData.unpaired = this.unpaired;
    geo.computeVertexNormals();
    geo.setAttribute('normal', compact3(geo.attributes.normal.array, true));
    // Surface functions survive to project each serial number. Drop their
    // builders' temporary JS arrays once Three has copied the packed data.
    this.p = this.c = this.i = this.uv = null;
    const m = new T.Mesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}
function stations(rows, z) {
  let i = 0;
  while (i < rows.length - 2 && z > rows[i + 1][0]) i++;
  const a = rows[i],
    b = rows[i + 1];
  return lerp(a, b, Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))));
}
// Station row = longitudinal position, centre height, half-width, half-height,
// cross-section exponent, lateral offset. Monotone cubic tangents avoid ridges.
function fair(rows, n = 4) {
  let line = [];
  const grad = (a, b, c, d1, d2) => {
    const g = (b - a) / d1,
      h = (c - b) / d2;
    return g * h <= 0 ? 0 : (2 * g * h) / (g + h);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i],
      b = rows[i + 1],
      p = rows[i - 1],
      q = rows[i + 2],
      h = b[0] - a[0];
    for (let j = 0; j < n; j++) {
      const u = j / n,
        v = 1 - u;
      line.push(
        a.map((k, l) => {
          if (!l) return mix(k, b[l], u);
          const m = p ? h * grad(p[l], k, b[l], a[0] - p[0], h) : b[l] - k;
          const r = q ? h * grad(k, b[l], q[l], h, q[0] - b[0]) : b[l] - k;
          return k * v * v * (1 + 2 * u) + b[l] * u * u * (3 - 2 * u) + u * v * (v * m - u * r);
        }),
      );
    }
  }
  line.push(rows.at(-1));
  return line;
}
function loft(batch, rows, { col = 0xffffff, n = 22, steps = 4, slant = 0, coated = true } = {}) {
  n = Math.max(n, coated ? 64 : 32);
  steps = Math.max(steps, coated ? 7 : 5);
  const curve = fair(
      rows.map(([z, y, w, h, p = 1, x = 0]) => [z, y, w, h, p, x]),
      steps,
    ),
    za = curve[0][0],
    zb = curve.at(-1)[0];
  function point([z, y, w, h, e, x], s, a, offset = 0) {
    return [
      x + s * (w + offset) * signed(sin(a), e),
      y + (h + offset) * signed(cos(a), e),
      z - slant * cos(a) * Math.max(0, 1 - (z - za)),
    ];
  }
  for (const s of sides)
    batch.grid(
      n,
      curve.length - 1,
      (u, v) => point(curve[Math.round(v * (curve.length - 1))], s, u * pi),
      coated
        ? (u, v) => {
            const shoulder = Math.exp(-((u - 0.41) ** 2) * 29) * Math.exp(-((v - 0.58) ** 2) * 18);
            const grime = coated === 'tank' ? 22 : 0;
            return grey(253 - 15 * u - 21 * shoulder - 13 * v ** 5 - grime);
          }
        : col,
      coated
        ? (u, v) => {
            const along = (curve[Math.round(v * (curve.length - 1))][0] - za) / (zb - za);
            const p = along;
            return coated === 'tank' ? [172 + 706 * p, 261 + 343 * u] : [5 + 2036 * p, 8 + 694 * u];
          }
        : undefined,
    );
  // Seal butt joints at intakes, tails, probes and tanks.
  for (const row of [curve[0], curve.at(-1)]) {
    if (row[2] === 0) continue;
    batch.grid(
      2 * n,
      1,
      (u, v) => (v ? point(row, 1, tau * u) : [row[5], row[1], row[0]]),
      coated ? (row[5] !== 0 ? dark : silver) : col,
    );
  }
  const surface = (z, a, s, d = 0) => point(stations(curve, z), s, a, d);
  // Intersect a lateral ray with the same superellipse as the airframe.
  // This lets markings follow an intake blister and then rejoin the fuselage.
  surface.breadth = (z, y, s) => {
    if (z < za || z > zb) return -Infinity;
    const [, h, w, r, e, x] = stations(curve, z);
    const t = Math.abs(y - h) / r;
    return t > 1 ? -Infinity : s * x + w * (1 - t ** (2 / e)) ** (0.5 * e);
  };
  return surface;
}
function decal(batch, surf, s, z, a, w, h, region, d = 0.00102) {
  if (region === ship || region === navy) {
    const old = ['F4', 'F8', 'RF8', 'A5', 'A4', 'F14'].includes(batch.type);
    const message = region === navy ? (batch.type === 'F18C' ? 'MARINES' : 'NAVY') : 'USS ENTERPRISE';
    const sH = region === navy ? (batch.type === 'F18C' ? 0.596 : 0.71) : 0.66;
    stencil(
      batch,
      message,
      (u, v) => surf(z + s * (0.5 - u) * w * 0.918, a + (v - 0.5) * h * sH, s, d + 0.001),
      old ? 0x212833 : 0x434e57,
      region === navy ? 9 : 4,
      8,
    );
    return;
  }
  if (region === warning) {
    // Leave room under the Super Hornet's leading-edge extension root.
    const superHornet = batch.type === 'F18' || batch.type === 'F18F';
    decal(
      batch,
      surf,
      s,
      z + 0.396,
      a + (superHornet ? 0.082 : -0.088),
      0.375,
      0.131,
      [1265, 1668, 663, 110],
      0.00112,
    );
  }
  batch.grid(
    28,
    14,
    (u, v) => surf(z + s * (0.5 - u) * w, a + (v - 0.5) * h, s, d),
    0xffffff,
    (u, v) => [region[0] + region[2] * u, region[1] + region[3] * v],
  );
}
const star = [4, 1450, 631, 330],
  navy = [650, 1480, 622, 267],
  ship = [1275, 1516, 695, 136];
const warning = [1520, 1794, 288, 227];

// Rounded leading edge, thin trailing edge, smoothly tapering sections. Distinct
// UVs on each face keep the squadron code readable on both sides of the fin.
function foil(
  batch,
  rows,
  {
    vert = false,
    paint = true,
    col = 0xffffff,
    rack = false,
    panel,
    insignia = false,
    surfaces = false,
    flip = false,
    tf = (p) => p,
  } = {},
) {
  if (surfaces && batch.flaps) {
    if (!batch.sections) {
      batch.sections = [rows];
      batch.sections.tilt = batch.type === 'F18C' ? -0.068 : -0.065;
    } else if (panel === 'outer' && batch.sections.length === 1) batch.sections.push(rows);
    batch = batch.flaps;
  }
  const a = rows[0][0],
    b = rows.at(-1)[0],
    handed = tf([1, 0, 0])[0] < 0 ? -1 : 1;
  // Always sample each outline break, including the outboard knuckle of
  // the stabilator. The silhouette must survive changes in subdivision.
  const spanU = [0];
  for (let i = 1; i < rows.length; i++) {
    const start = rows[i - 1][0],
      end = rows[i][0];
    const n = Math.max(1, Math.round((34 * (end - start)) / (b - a)));
    for (let j = 1; j <= n; j++) spanU.push((mix(start, end, j / n) - a) / (b - a));
  }
  const steps = spanU.length - 1;
  const coord = (u) => spanU[Math.round(u * steps)];
  function section(u, t, face, extra = 0) {
    const x = mix(a, b, u),
      [, y, f, r, d] = stations(rows, x);
    const h = face * (d * (0.36 * sqrt(t) * (1 - t) + 0.7 * sin(pi * t ** 0.65)) + 0.006 + extra);
    return tf(vert ? [y + h, x, mix(f, r, t)] : [x, y + h, mix(f, r, t)]);
  }
  for (const face of sides) {
    batch.grid(
      steps,
      48,
      (u, v) => section(coord(u), 0.5 - 0.5 * cos(v * pi), face),
      paint || rack
        ? (u, v) =>
            grey((rack ? 241 : 255) - 16 * Math.exp(-coord(u) * 10) - 9 * v ** 4 - (face < 0 && !vert ? 7 : 0))
        : col,
      rack
        ? (u, v) => [1838 + 196 * v, 1916 - 112 * coord(u)]
        : paint
          ? (u, v) =>
              vert
                ? [
                    1127 + 878 * (face * handed < 0 ? 0.5 - 0.5 * cos(v * pi) : 0.5 + 0.5 * cos(v * pi)),
                    1399 - 636 * coord(u),
                  ]
                : [
                    16 + 1060 * (handed * face < 0 ? 1 - coord(u) : coord(u)),
                    755 + 640 * (0.5 - 0.5 * cos(v * pi)),
                  ]
          : undefined,
    );
  }
  for (const u of [0, 1])
    batch.grid(48, 1, (v, t) => section(u, 0.5 - 0.5 * cos(v * pi), 2 * t - 1), paint ? steel : col);
  // Aileron, rudder and slat seals with small articulated hinge covers.
  for (const t of [0, 1]) batch.grid(steps, 1, (u, v) => section(coord(u), t, 2 * v - 1), paint ? steel : col);
  if (paint) {
    const chord = vert ? 0.738 : surfaces ? flapSeal : 0.802;
    const mid = (a + b) * 0.5;
    const [, , lead, trail] = stations(rows, mid);
    const projected = Math.max(1, trail - lead);
    for (const f of vert ? sides : [1]) {
      for (const [t, width, tint] of [
        [chord, 0.018, 0x566067],
        [chord - 0.009, 0.009, 0xb5bab8],
        [surfaces ? frontSeal : 0.102, 0.011, 0x737b7e],
      ]) {
        batch.grid(steps, 1, (u, v) => section(coord(u), t + (v * width) / projected, f, 0.003), tint);
      }
      for (const u0 of [0.205, 0.582, 0.873]) {
        const w = 0.034 / (b - a);
        batch.grid(
          2,
          4,
          (u, v) =>
            section(
              u0 + (2 * u - 1) * w,
              chord + ((v - 0.5) * 0.112) / projected,
              f,
              0.004 + sin(pi * u) * sin(pi * v) * 0.017,
            ),
          steel,
        );
      }
    }
  }
  // Project artwork onto the actual swept foil instead of stretching a
  // rectangle between the root and the tip. Face coordinates travel with
  // a folded outer panel, or with the whole moving Crusader wing.
  section.plot = (x, z, face, extra = 0.0024) => {
    const [, , front, rear] = stations(rows, x);
    const u = (x - a) / (b - a);
    return section(
      Math.max(0, Math.min(1, u)),
      Math.max(0.001, Math.min(0.999, (z - front) / (rear - front))),
      face,
      extra,
    );
  };
  if (vert && paint) {
    batch.fin = section;
    (batch.fins ??= {})[handed] = section;
  }
  if (panel) (batch[panel] ??= {})[handed] = section;
  if (insignia)
    batch.detail(insignia === -1 ? 'starboard lower wing insignia' : 'port upper wing insignia', () => {
      const centre = mix(a, b, 0.622),
        [, , front, rear] = stations(rows, centre);
      const width = surfaces
        ? ((b > 6 ? 15 : 12) * 0.0254 * 631) / (310 * 0.88)
        : Math.min(1.88, (b - a) * 0.615, (rear - front) * 0.674);
      batch.grid(
        16,
        8,
        (u, v) => {
          const x = centre + (flip ? 0.5 - u : u - 0.5) * width;
          const [, , lo, hi] = stations(rows, x);
          const z = mix(front, rear, 0.523) + (v - 0.5) * width * 0.495;
          return section(
            (x - a) / (b - a),
            Math.max(0.005, Math.min(0.997, (z - lo) / (hi - lo))),
            insignia === -1 ? -1 : 1,
            surfaces ? 0.004 : 0.014,
          );
        },
        0xffffff,
        (u, v) => [4 + 631 * u, 1450 + 330 * v],
      );
    });
  return section;
}
// Overlapping nozzle flaps with a dark corrugated liner and recessed rings.
function exhaust(b, x, y, z, r) {
  const uvStart = b.uv.length;
  const phantom = b.type === 'F4',
    tomcat = b.type === 'F14',
    hornet = b.type.startsWith('F18');
  // The short-can Phantom has a deep cuff. A longer convergent
  // section stands proud of the Tomcat nacelles.
  let cuff = phantom ? 0.64 : tomcat ? 1.05 : 1;
  const petals = x === 0 ? 24 : phantom ? 24 : tomcat ? 18 : 12;
  const outer = x === 0 ? 0.986 : phantom ? 0.928 : tomcat ? 0.953 : 0.871;
  const ring = (u, station, radius) => [
    x + r * radius * cos(tau * u),
    y + r * radius * sin(tau * u),
    z + station * r * cuff,
  ];
  function sleeve(start, end, ra, rb, color, count = 48) {
    b.grid(count, 1, (u, v) => (v ? ring(u, end, rb) : ring(u, start, ra)), color);
  }
  if (phantom) {
    sleeve(-1.9, -1.14, 1.021, 1.036, 0x635e57);
    for (let k = 0; k < 7; k++) {
      const p = -1.24 - k * 0.095;
      sleeve(p - 0.04, p, 1.048, 1.047, k % 2 ? 0x494541 : 0x8c8783);
    }
  }
  if (tomcat)
    for (let j = 0; j < 4; j++) {
      const p = -1.19 + 0.047 * j;
      sleeve(p, p + 0.018, 1.064, 1.061, 0x44474c);
    }
  sleeve(-1.176, -0.005, 1.004, outer - 0.041, 0x302e2e);
  sleeve(-0.042, 0.001, outer - 0.067, outer - 0.029, 0x494443);
  sleeve(-1.19, -1.142, 1.037, 1.054, 0x575a5b);
  sleeve(-1.142, -1.042, 1.054, 1.043, 0x9b9995);
  sleeve(-1.042, -0.937, 1.043, 1.027, 0x605f5e);
  for (let i = 0; i < petals; i++) {
    const a = (i + 0.026) / petals,
      c = (i + 0.974) / petals;
    const feather = (t0, t1, d0, d1, r0, r1, col) =>
      b.grid(4, 1, (u, v) => ring(mix(a, c, mix(t0, t1, u)), mix(d0, d1, v), mix(r0, r1, v)), col);
    const metal = phantom
      ? 0x554f49
      : tomcat
        ? i % 2
          ? 0x5a5b59
          : 0x797875
        : x === 0
          ? 0x777875
          : i % 3 === 0
            ? 0x756f66
            : i % 3 === 1
              ? 0x68645e
              : 0x595856;
    // Each overlapping petal has its own return lip, wear lands and
    // discoloured heat bands. Leave a cool steel rim at the trailing edge.
    b.grid(
      8,
      18,
      (u, v) => {
        const crown = 0.015 * sin(pi * u) * sin(pi * v);
        return ring(mix(a, c, u), mix(-0.997, -0.065, v), mix(1.024, outer, v) + crown);
      },
      (u, v) => {
        const strip = Math.cos(34 * v + cos(7 * u) * 0.94 + i * pi);
        const tintShift = 0.5 + 0.5 * cos(12 * v + u * 0.88);
        const hue = new T.Color(metal)
          .lerp(new T.Color(0x626378), 0.46 * tintShift)
          .multiplyScalar((0.84 + 0.09 * strip + 0.22 * cos(u * pi)) * (1 - 0.39 * v));
        return hue.getHex();
      },
    );
    for (const t of [0.185, 0.815]) {
      const angle = mix(a, c, t);
      for (const d of [0.061, 0.817]) {
        const height = mix(1.024, outer, d) + 0.015 * sin(pi * t) * sin(pi * d);
        const pos = mix(-0.997, -0.065, d);
        b.tube(
          ring(angle, pos, height - 0.008),
          ring(angle, pos, height + 0.009),
          r * 0.017,
          0x252627,
          r * 0.016,
          6,
        );
        b.tube(
          ring(angle, pos, height + 0.009),
          ring(angle, pos, height + 0.014),
          r * 0.01,
          0xb6a894,
          r * 0.01,
          6,
        );
      }
    }
    feather(0, 1, -0.065, 0, outer, outer - 0.011, 0x999690);
    feather(0, 1, 0, -0.021, outer - 0.011, outer - 0.069, 0x444141);
    b.grid(
      6,
      24,
      (u, v) =>
        ring(
          mix(a, c, u),
          mix(-0.021, -0.926, v),
          mix(outer - 0.069, 0.773, v) - 0.016 * Math.abs(sin(u * 3 * pi)),
        ),
      (u, v) => {
        const light = 0.29 + 0.69 * (1 - v) ** 2;
        const sootBand = Math.cos(12 * pi * v) * 0.074;
        return new T.Color(i % 2 ? 0x554944 : 0x413b39)
          .multiplyScalar(light + sootBand + 0.081 * cos(6 * pi * u))
          .getHex();
      },
    );
    if (hornet) {
      // Heat-shield overlaps close the gaps between the nozzle segments.
      for (const c0 of [0.083, 0.917]) {
        feather(c0 - 0.046, c0 + 0.046, -0.987, -0.71, 1.035, mix(1.024, outer, 0.31) + 0.016, 0x837e77);
        feather(c0 - 0.043, c0 + 0.043, -0.71, -0.08, mix(1.024, outer, 0.31) + 0.016, outer + 0.011, 0x47474b);
      }
    }
    if (tomcat) {
      for (const t of [0.35, 0.65]) feather(t - 0.033, t + 0.033, -0.927, -0.12, 1.042, outer + 0.024, 0x4c4845);
    }
    if (x !== 0 && !phantom) {
      for (const j of [0.123, 0.877]) {
        const pos = ring(mix(a, c, j), -0.69, mix(1.024, outer, 0.32) + 0.014);
        b.tube(ring(mix(a, c, j), -0.943, 1.026), pos, 0.008, 0x403f3b, 0.006, 4, false);
        b.tube(pos, ring(mix(a, c, j), -0.123, outer + 0.014), 0.006, 0x96958f, 0.005, 4, false);
      }
    }
  }
  // Keep the flameholder recessed in the duct for every cuff length.
  const depth = 0.926 * cuff;
  cuff = 1;
  if (phantom) sleeve(-0.94, -depth, 0.766, 0.773, 0x2d2926);
  b.tube([x, y, z - 1.32 * r], [x, y, z - 0.924 * r], r, soot, r * 0.981, 48);
  for (const q of [0.196, 0.369, 0.57, 0.732]) {
    sleeve(-0.897, -0.891, q - 0.018, q + 0.018, 0x595149);
    sleeve(-0.891, -0.879, q + 0.018, q + 0.012, 0x302e30);
  }
  for (let j = 0; j < 20; j++)
    b.tube(ring(j / 20, -0.89, 0.126), ring(j / 20, -0.872, 0.757), 0.011, dark, 0.008, 6, false);
  b.tube([x, y, z - 0.916 * r], [x, y, z - 0.786 * r], r * 0.161, 0x302d2c, r * 0.038, 16);
  // A distinct coordinate in the unpainted swatch identifies hot metal.
  for (let i = uvStart; i < b.uv.length; i += 2) b.uv[i] = 1870 / 2048;
}
function inlet(b, s, x, y, z, w, h, e, cant, slant, edge, join = 0.36) {
  function at(t, q, k) {
    const sy = signed(cos(t * tau), e);
    return [s * (x + w * q * signed(sin(t * tau), e) + cant * sy), y + h * q * sy, z + q * sy * slant + k];
  }
  function band(q1, k1, q2, k2, col) {
    b.grid(48, 1, (u, v) => (v ? at(u, q2, k2) : at(u, q1, k1)), col);
  }
  b.grid(
    48,
    6,
    (u, v) => {
      const p = at(u, 1, 0),
        sy = signed(cos(u * tau), e);
      return [p[0] - s * cant * sy * v, p[1], mix(p[2], z + join, v)];
    },
    (u, v) => (v < 0.33 ? edge : edge === 0xc94435 ? 0xc5c4bd : 0x8d969e),
  );
  band(1, 0, 0.92, -0.014, edge);
  band(0.92, -0.014, 0.9, 0.055, silver);
  band(0.9, 0.055, 0.78, 0.29, 0x353d43);
  band(0.78, 0.29, 0, 0.3, soot);
}
function canopy(b, g, rows, two = false, park = false) {
  const c = fair(rows, 14),
    front = rows[0][0],
    end = rows.at(-1)[0];
  const at = ([z, y, w, h], t, k = 0) => [(w + k) * sin(pi * t), y + (h + k) * cos(pi * t), z];
  // Recess the shell beneath the hood and fit a dark cockpit tub.
  for (let i = 0; i < b.p.length; i += 3) {
    const x = Math.abs(b.p[i]),
      z = b.p[i + 2];
    if (z <= front || z >= end) continue;
    const [, y, w] = stations(c, z);
    if (x < w * 1.07 && b.p[i + 1] > y - 0.05) {
      const q = Math.min(1, (z - front) * 2.5, (end - z) * 2.5, Math.max(0, (1.07 - x / w) * 4));
      b.p[i + 1] = mix(b.p[i + 1], y - 0.259, q);
    }
  }
  b.grid(
    12,
    c.length - 1,
    (u, v) => {
      const [z, y, w] = c[Math.round(v * (c.length - 1))];
      const rim = Math.max(0, Math.min(1, (w - 0.13) * 5.2, (end - z) * 2.1, (z - front) * 2.3));
      return [w * (2 * u - 1), y - 0.012 - 0.204 * rim * Math.min(1, 6 * u, 6 - 6 * u), z];
    },
    soot,
  );
  const sideBySide = b.type === 'E1' || b.type === 'S3' || b.type === 'A6' || b.type === 'EA6';
  const seats = sideBySide ? (two ? [0.326, 0.657] : [0.47]) : two ? [0.384, 0.705] : [0.462];
  for (const u of seats) {
    const [z, y, w, h] = stations(c, mix(front, end, u));
    if (sideBySide) {
      for (const s of sides) {
        // Translate a complete instrument panel, seat and pilot together.
        const i = b.p.length,
          n = b.helmets.length,
          dx = s * (b.type === 'S3' ? 0.446 : 0.323);
        cockpit(b, y, z, h * 0.84, !park, (u > 0.6 ? 2 : 0) + (s > 0 ? 1 : 0));
        for (let j = i; j < b.p.length; j += 3) b.p[j] += dx;
        if (b.helmets.length > n) b.helmets[n].position.x = dx;
      }
    } else cockpit(b, y, z, h, !park, u > 0.6 ? 1 : 0);
    const panelZ = z - 0.373;
    if (sideBySide) continue;
    for (const side of sides) {
      if (u < 0.6)
        b.tube(
          [side * 0.128, y + 0.137, panelZ - 0.082],
          [side * 0.109, y + 0.318, panelZ - 0.156],
          0.009,
          dark,
          0.009,
          6,
        );
      b.tube(
        [side * (w - 0.064), y + 0.015, z - 0.226],
        [side * (w - 0.052), y + 0.012, z + 0.279],
        0.025,
        steel,
        0.024,
        8,
      );
    }
    if (u < 0.6)
      g.quad(
        [-0.123, y + 0.166, panelZ - 0.09],
        [0.123, y + 0.166, panelZ - 0.09],
        [0.109, y + 0.314, panelZ - 0.154],
        [-0.109, y + 0.314, panelZ - 0.154],
        0x6ecfc3,
      );
  }
  g.grid(146, c.length - 1, (u, v) => at(c[Math.round(v * (c.length - 1))], u - 0.5));
  if (b.type === 'E1') {
    // Grumman's paneled cabin has a solid roof. The window gasket
    // continues around both quarter lights and the hinged side panels.
    for (const s of sides) {
      const pane = (u, v, k) => at(stations(c, mix(front, end, u)), s * v, k);
      b.grid(84, 12, (u, v) => pane(0.283 + u * 0.716, (0.237 + 0.042 * u) * v, 0.013), 0xe0dfd8);
      b.grid(36, 6, (u, v) => pane(0.282 + 0.718 * u, 0.23 + 0.042 * u + 0.021 * v, 0.022), dark);
      b.grid(42, 26, (u, v) => pane(0.747 + 0.252 * u, 0.5 * v, 0.018), 0xd7d6d1);
      b.grid(9, 28, (u, v) => pane(0.268 + 0.055 * u, 0.5 * v, 0.017), 0xe4e0db);
      b.grid(8, 21, (u, v) => pane(0.454 + 0.023 * u, 0.239 + 0.26 * v, 0.017), 0xc2c1bd);
      b.grid(26, 7, (u, v) => pane(0.181 * u, 0.306 + 0.194 * v, 0.018), 0x303439);
      b.grid(31, 5, (u, v) => pane(0.168 + 0.009 * v, 0.323 + 0.167 * u, 0.023), dark);
      b.grid(23, 4, (u, v) => pane(0.375 + 0.274 * u, 0.447 + 0.009 * v, 0.025), 0x787979);
    }
  }
  if (b.type === 'A5') {
    // The navigator sits behind an opaque hood with a small light on
    // either side, distinct from the pilot's panoramic canopy.
    for (const s of sides)
      for (const [a, h, l, r] of [
        [0, 0.187, 0.51, 1],
        [0.186, 0.499, 0.51, 0.656],
        [0.186, 0.499, 0.788, 1],
        [0.416, 0.499, 0.656, 0.788],
      ]) {
        b.grid(
          34,
          16,
          (u, v) => at(stations(c, mix(front, end, mix(l, r, u))), s * mix(a, h, v), 0.022),
          0xcacac4,
        );
      }
  }
  if (sideBySide) {
    // Windshield center mullion, low canopy rail and a separate aft hood.
    const w = b.type === 'S3' ? 0.424 : two ? 0.193 : 0.284;
    b.grid(35, 3, (u, v) => at(stations(c, mix(front, end, w * u)), (v - 0.5) * 0.028, 0.019), steel);
  }
  const hoops =
    b.type === 'E1'
      ? [0.302, 0.733]
      : b.type === 'S3'
        ? [0.422, 0.973]
        : sideBySide
          ? two
            ? [0.193, 0.474, 0.517, 0.756, 0.94]
            : [0.284, 0.69, 0.931]
          : b.type === 'F14'
            ? [0.211, 0.544, 0.962]
            : two
              ? [0.219, 0.518, 0.57, 0.94]
              : [0.29, 0.945];
  for (const u of hoops) {
    const z = mix(front, end, u),
      th = u === 0.518 ? 0.074 : 0.042;
    b.grid(88, 3, (v, t) => at(stations(c, z + th * (2 * t - 1)), v - 0.5, 0.012), dark);
    b.grid(88, 2, (v, t) => at(stations(c, z + th * (t - 0.5)), v - 0.5, 0.017), steel);
    if (['F4', 'F14', 'F18', 'F18F', 'F18C'].includes(b.type)) {
      // The two gasket returns give the bow some thickness when viewed
      // through the opposite side. Flush fasteners follow the curved rail.
      for (const sign of sides) {
        b.grid(
          88,
          3,
          (v, t) => at(stations(c, z + sign * th * (0.98 - 0.19 * t)), v - 0.5, 0.012 - 0.026 * t),
          0x252729,
        );
        for (let k = 0; k < 10; k++) {
          const phi = sign * (0.036 + 0.044 * k),
            row = stations(c, z);
          b.tube(at(row, phi, 0.016), at(row, phi, 0.0187), 0.0058, 0x44474a, 0.0052, 8);
          b.tube(at(row, phi, 0.0187), at(row, phi, 0.0192), 0.0031, silver, 0.0029, 8);
        }
      }
      b.grid(88, 2, (v, t) => at(stations(c, z + th * (t - 0.5) * 1.63), v - 0.5, -0.014), 0x232326);
    }
  }
  for (const s of sides) {
    b.grid(c.length - 1, 1, (u, v) => at(c[Math.round(u * (c.length - 1))], s * (0.5 - 0.055 * v), 0.023), dark);
    b.grid(c.length - 1, 1, (u, v) => at(c[Math.round(u * (c.length - 1))], s * (0.5 - 0.026 * v), 0.026), silver);
  }
  for (const side of sides) {
    // A turned-down sill joins the hood to the curved shoulder of the
    // fuselage. Its dark inner gasket is visible through the glazing.
    b.grid(
      c.length - 1,
      7,
      (v, t) => {
        const row = c[Math.round(v * (c.length - 1))];
        const [x, y, z] = at(row, side * 0.5, 0.025);
        return [x - side * t * t * Math.min(0.152, 0.81 * row[2]), y - 0.224 * t, z];
      },
      (u, v) => (v < 0.19 ? 0x383c3d : 0x80888d),
    );
    for (let n = 1; n < 39; n++) {
      const pt = at(stations(c, mix(front, end, n / 39)), side * 0.487, 0.0264);
      b.tube(
        [pt[0] - 0.003 * side, pt[1], pt[2]],
        [pt[0] + 0.0018 * side, pt[1], pt[2]],
        0.0059,
        0x4c5054,
        0.0051,
        16,
      );
      b.tube(
        [pt[0] + 0.0018 * side, pt[1], pt[2]],
        [pt[0] + 0.002 * side, pt[1], pt[2]],
        0.0041,
        0x858581,
        0.0041,
        14,
      );
      b.tube(
        [pt[0] + 0.0021 * side, pt[1], pt[2]],
        [pt[0] + 0.0023 * side, pt[1], pt[2]],
        0.0016,
        0x252628,
        0.0016,
        6,
      );
    }
    const bow = mix(front, end, two ? 0.219 : 0.29);
    const rim = at(stations(c, bow), side * 0.207, -0.058);
    b.tube(rim, at(stations(c, bow), side * 0.207, -0.002), 0.012, dark, 0.014, 6);
    b.orb(rim, 0.059, 0.038, 0.031, dark, 10);
    b.orb([rim[0], rim[1], rim[2] + 0.024], 0.052, 0.029, 0.014, 0x7c919b, 10);
  }
  if (['F4', 'A4', 'F8', 'RF8', 'A5', 'A1'].includes(b.type))
    for (const u of [-0.21, 0.21])
      b.grid(
        10,
        1,
        (v, w) => at(stations(c, mix(front, end, (two ? 0.219 : 0.29) * v)), u + (w - 0.5) * 0.017, 0.017),
        dark,
      );
}

function tricycle(group, m, [xn, zn, yn, rn, xm, zm, ym, rm], single = false, type) {
  for (const s of [0, ...sides]) {
    const b = new Batch(),
      main = s !== 0,
      r = main ? rm : rn,
      x = main ? xm * s : xn,
      y = main ? ym : yn,
      z = main ? zm : zn;
    const wheelY = r - y,
      pin = [main ? -0.42 * s * r : 0, wheelY + 0.03, 0],
      top = [main ? -0.33 * s : 0, 0, main ? -0.26 : 0.07];
    const mid = lerp(pin, top, 0.53);
    b.tube(pin, mid, r * 0.182, 0x939ca0);
    b.tube(mid, top, r * 0.218, white);
    b.tube([top[0] * 1.3, 0.01, 0.54], lerp(top, pin, 0.56), r * 0.115, silver);
    b.tube([top[0], -0.01, !main && type === 'E1' ? -0.403 : -0.5], mid, r * 0.089, white);
    const link = [pin[0], mid[1] - 0.07, 0.139];
    b.tube(link, lerp(pin, mid, 0.36), 0.023, silver);
    b.tube(link, lerp(top, mid, 0.78), 0.023, silver);
    // Polished oleo shoulders, scissors, brake hose and drag-brace hinges.
    for (const t of [0.09, 0.18, 0.48, 0.541, 0.79, 0.92]) {
      const color = t === 0.48 || t === 0.09 ? steel : white;
      b.tube(lerp(pin, top, t), lerp(pin, top, t + 0.022), 0.24 * r, color, 0.24 * r, 12);
    }
    const hose = (t, dx, dz) => {
      const q = lerp(pin, top, t);
      return [q[0] + dx, q[1], q[2] + dz];
    };
    for (const side of main ? [s] : sides) {
      const line = [
        hose(0.89, side * r * 0.24, 0.045),
        hose(0.48, side * r * 0.24, 0.094),
        hose(0.23, side * r * 0.24, 0.119),
        hose(0.074, side * r * 0.24, 0.046),
      ];
      for (let j = 1; j < line.length; j++) b.tube(line[j - 1], line[j], 0.009, rubber, 0.009, 6, false);
      for (const v of [mid, link, lerp(pin, mid, 0.36)])
        b.tube([v[0], v[1], v[2]], [v[0] + side * 0.061, v[1], v[2]], 0.026, steel, 0.022, 8);
    }
    const d = main ? -s * 0.62 * r : 0.435 * r;
    b.tube([d, wheelY, 0], [main ? -0.45 * d : -d, wheelY, 0], r * 0.17, white);
    if (!main) {
      b.tube([0, -0.414, -0.069], [0, -0.414, -0.161], 0.097, steel, 0.091, 16);
      b.orb([0, -0.414, -0.162], 0.077, 0.077, 0.031, 0xfdf4d8);
      b.detail('port approach indexer', () => {
        b.tube([-0.118, -0.123, -0.089], [-0.118, -0.349, -0.089], 0.048, dark, 0.048, 8);
        b.tube([0, -0.247, -0.084], [-0.118, -0.247, -0.084], 0.018, silver);
        for (const col of [0x6ca969, 0xccb647, 0xc44834])
          b.orb(
            [-0.118, -0.15 - 0.084 * [0x6ca969, 0xccb647, 0xc44834].indexOf(col), -0.127],
            0.04,
            0.04,
            0.03,
            col,
            8,
          );
      });
    }
    for (const side of main ? [s] : sides) {
      const edge = main ? top[0] + s * 0.17 : side * 0.185;
      b.quad([edge, 0, -0.43], [edge, 0, 0.36], [edge, -0.51, 0.26], [edge, -0.48, -0.34], white);
      b.tube([edge, -0.48, -0.34], [edge, -0.51, 0.26], 0.011, 0xb9362e);
      for (const q of [0.15, 0.32, 0.43])
        b.tube([edge, -q, -0.328], [edge, -q, 0.259], 0.012, silver, 0.012, 6, false);
      b.tube([edge, 0, -0.43], [edge, -0.48, -0.34], 0.011, 0xa8362e);
      b.tube([edge, 0, 0.36], [edge, -0.51, 0.26], 0.011, 0xa8362e);
    }
    const gear = b.mesh(m, 'gear' + s);
    gear.position.set(x, y, z);
    gear.userData = { hinge: s, base: y, radius: r };
    rollingStock(Batch, gear, m, r, wheelY, !main && !single, main, type);
    if (!main && !launchLugs[type] && type !== 'E1') noseTow(Batch, gear, m, r, wheelY);
    group.add(gear);
  }
}
function tailhook(group, m, [y, z, reach, dy]) {
  const b = new Batch(),
    length = Math.hypot(dy, reach - z);
  for (let j = 0; j < 10; j++)
    b.tube(
      [0, 0, (length * j) / 10],
      [0, 0, (length * (j + 1)) / 10],
      0.044,
      j % 2 ? dark : white,
      0.044,
      10,
      false,
    );
  b.tube([0, 0, length], [0, -0.071, length - 0.138], 0.069, rubber, 0.027);
  b.tube([-0.128, 0, 0], [0.128, 0, 0], 0.078, steel, 0.078, 12);
  for (const s of sides) b.tube([s * 0.121, 0, 0], [0, 0, 0.451], 0.033, steel, 0.023, 8);
  const hook = b.mesh(m, 'hook');
  hook.position.set(0, y, z);
  hook.userData.downAngle = Math.atan2(dy, reach - z);
  const tip = new T.Object3D();
  tip.name = 'hook-tip';
  tip.position.z = length;
  hook.add(tip);
  group.add(hook);
}
function wingtip(b, p, s) {
  b.orb(p, 0.051, 0.036, 0.143, s > 0 ? 0x32996d : 0xc33f3b, 10);
}
function fold(x0, y0, s, a) {
  return ([x, y, z]) => [
    s * (x0 + (x - x0) * cos(a) - (y - y0) * sin(a)),
    y0 + (x - x0) * sin(a) + (y - y0) * cos(a),
    z,
  ];
}
const mirror =
  (s) =>
  ([x, y, z]) => [s * x, y, z];
function fairing(b, s, x, y, z, length, col = silver, w = 0.12) {
  loft(
    b,
    [
      [z, y, w * 0.02, w * 0.02, 1, x * s],
      [z + 0.18 * length, y, w, w, 1, x * s],
      [z + 0.69 * length, y, w * 0.86, w * 0.87, 1, x * s],
      [z + length, y, 0.009, 0.009, 1, x * s],
    ],
    { coated: false, col, n: 7, steps: 3 },
  );
}
function tank(b, x, y, z, r, len) {
  const at = (u, w) => [z + len * (u - 0.5), y, r * w, r * w, 1, x];
  const skin = loft(
    b,
    [at(0, 0), at(0.063, 0.59), at(0.23, 0.93), at(0.4, 1), at(0.68, 0.96), at(0.89, 0.49), at(1, 0)],
    { coated: 'tank', n: 16 },
  );
  for (const side of sides) {
    for (const q of [0.22, 0.321, 0.675, 0.773]) {
      b.grid(16, 2, (u, v) => skin(z + (q - 0.5) * len + 0.016 * v, u * pi, side, 0.004), steel);
    }
    b.grid(
      8,
      6,
      (u, v) => skin(z - 0.125 * len + (side < 0 ? u : 1 - u) * 0.296, 1.335 + v * 0.302, side, 0.008),
      0xffffff,
      (u, v) => [1328 + 390 * u, 1452 + 57 * v],
    );
    b.grid(22, 1, (u, v) => skin(z + (0.369 * u - 0.266) * len, 1.913 + 0.036 * v, side, 0.005), 0x78868a);
  }
  foil(
    b,
    [
      [y, x, z - 1.36, z + 0.92, 0.065],
      [y + 0.68, x, z - 0.94, z + 0.74, 0.066],
    ],
    { vert: true, paint: false, rack: true, col: silver },
  );
}
function phantom(b, g, park) {
  const fus = loft(
    b,
    [
      [-6.995, 1.873, 0.506, 0.516],
      [-6.58, 1.901, 0.551, 0.557],
      [-6.2, 1.914, 0.59, 0.596],
      [-5.5, 1.94, 0.656, 0.655, 0.9],
      [-4, 1.97, 0.711, 0.796, 0.8],
      [-2, 2.02, 0.81, 0.97, 0.89],
      [0.48, 2.05, 1.497, 1.01, 0.8],
      [2.51, 2.123, 1.412, 0.88, 0.79],
      [3.57, 2.24, 1.144, 0.749],
      [4.012, 2.462, 0.818, 0.438],
      [4.457, 2.574, 0.546, 0.327],
      [4.659, 2.623, 0.459, 0.271],
      [5.011, 2.612, 0.427, 0.272],
      [5.4, 2.582, 0.481, 0.307],
      [6.115, 2.575, 0.487, 0.326],
      [7.42, 2.34, 0.374, 0.31],
      [8.704, 2.317, 0.173, 0.174],
      [8.875, 2.311, 0, 0],
    ],
    { n: 32 },
  );
  loft(
    b,
    [
      [-8.875, 1.684, 0, 0],
      [-8.834, 1.687, 0.041, 0.042],
      [-8.672, 1.704, 0.117, 0.124],
      [-8.36, 1.754, 0.228, 0.241],
      [-7.97, 1.796, 0.322, 0.338],
      [-7.51, 1.831, 0.421, 0.434],
      [-6.995, 1.873, 0.506, 0.516],
    ],
    { coated: false, col: 0x222b32 },
  );
  // The chin fairing under the radome is offset vertically, not laterally.
  loft(
    b,
    [
      [-8.117, 1.472, 0, 0],
      [-8.064, 1.458, 0.071, 0.067],
      [-7.91, 1.436, 0.101, 0.106],
      [-7.42, 1.375, 0.118, 0.127],
      [-6.96, 1.367, 0.121, 0.097],
      [-6.472, 1.392, 0.064, 0.031],
    ],
    { coated: false, col: dark, n: 18 },
  );
  b.orb([0, 1.453, -8.054], 0.071, 0.067, 0.071, 0x171e24);
  b.tube([0, 1.873, -7.002], [0, 1.873, -6.98], 0.517, steel, 0.518, 48, false);
  canopy(
    b,
    g,
    [
      [-5.94, 2.44, 0.13, 0.06],
      [-5.09, 2.464, 0.438, 0.546],
      [-4.53, 2.459, 0.501, 0.629],
      [-3.62, 2.451, 0.531, 0.61],
      [-2.49, 2.536, 0.49, 0.609],
      [-1.51, 2.736, 0.381, 0.294],
      [-1.14, 2.86, 0.246, 0.049],
    ],
    true,
    park,
  );
  foil(
    b,
    [
      [2.73, 0, 1.5, 7.59, 0.122],
      [3.12, 0, 3.65, 7.65, 0.141],
      [4.79, 0, 5.95, 7.87, 0.075],
      [4.96, 0, 6.16, 7.8, 0.048],
    ],
    { vert: true },
  );
  fairing(b, 1, 0, 4.91, 6.86, 1.048, steel, 0.054);
  // The steel keel between the J79s carries the hook hinge. The two
  // plumes pass either side of this slender spine.
  loft(
    b,
    [
      [3.627, 2.142, 0.091, 0.344],
      [4.48, 2.187, 0.049, 0.355],
      [5.033, 2.204, 0.077, 0.348],
      [5.27, 2.203, 0.087, 0.334],
      [5.438, 2.283, 0.134, 0.239],
      [6.025, 2.45, 0.133, 0.099],
    ],
    { coated: false, col: 0x7c7570 },
  );
  for (const s of sides) {
    b.grid(26, 4, (u, v) => fus(-6.99 + 1.33 * u, v * (0.48 + 0.18 * u), s, 0.012), 0x363e41);
    const duct = loft(
      b,
      [
        [-2.12, 2.08, 0.456, 0.744, 0.7, s * 1.056],
        [-1.38, 2.062, 0.544, 0.852, 0.68, s * 0.999],
        [0.23, 2.015, 0.718, 0.909, 0.755, s * 0.849],
        [2.21, 1.957, 0.731, 0.788, 0.81, s * 0.768],
        [3.8, 1.939, 0.629, 0.657, 1, s * 0.681],
        [4.54, 1.91, 0.584, 0.58, 1, s * 0.628],
      ],
      { n: 18 },
    );
    inlet(b, s, 1.056, 2.08, -2.495, 0.456, 0.744, 0.69, 0.017, -0.18, silver, 0.375);
    b.quad(
      [s * 0.73, 1.39, -2.51],
      [s * 0.73, 2.74, -3.05],
      [s * 0.78, 2.75, -2.09],
      [s * 0.78, 1.46, -1.99],
      silver,
    );
    b.quad(
      [s * 0.88, 1.394, -2.417],
      [s * 0.88, 2.776, -2.999],
      [s * 0.89, 2.754, -1.987],
      [s * 0.89, 1.431, -1.983],
      0xaab2b3,
    );
    b.tube([s * 0.88, 1.394, -2.417], [s * 0.88, 2.776, -2.999], 0.024, silver, 0.022, 8);
    for (let i = 0; i < 12; i++)
      b.tube(
        [s * 0.887, 1.674 + i * 0.067, -2.446],
        [s * 0.892, 1.674 + i * 0.067, -2.32],
        0.008,
        steel,
        0.008,
        4,
        false,
      );
    exhaust(b, s * 0.628, 1.91, 5.093, 0.561);
    // Catapult bridle attachment under the wing root.
    b.tube([s * 1.47, 1.188, -0.68], [s * 1.4, 1.551, -0.424], 0.055, dark, 0.092, 12);
    b.tube([s * 1.401, 1.19, -0.68], [s * 1.539, 1.19, -0.68], 0.049, steel, 0.049, 12);
    // The May 1963 chevrons are on the splitter plates and wingtips.
    decal(b, duct, s, -1.214, 1.298, 1.64, 0.88, star);
    const flank = (z, y, d) => [s * (Math.max(duct.breadth(z, y, s), fus.breadth(z, y, s)) + d), y, z];
    stencil(
      b,
      'NAVY',
      (u, v) => flank(2.221 + s * (0.5 - u) * 1.756, 2.132 + (0.5 - v) * 0.355, 0.0023),
      0x1c2227,
      9,
      11,
    );
    stencil(
      b,
      'USS ENTERPRISE',
      (u, v) => flank(2.221 + s * (0.5 - u) * 1.41, 2.432 + (0.5 - v) * 0.116, 0.0026),
      0x1c2227,
      6,
      6,
    );
    stencil(
      b,
      'VF-102',
      (u, v) => flank(2.221 + s * (0.5 - u) * 0.67, 2.59 + (0.5 - v) * 0.112, 0.0026),
      0x1c2227,
      5,
      5,
    );
    decal(b, fus, s, -5.305, 1.108, 0.224, 0.239, warning);
    foil(
      b,
      [
        [0.813, 1.658, -1.59, 3.34, 0.181],
        [1.61, 1.641, -0.832, 3.5, 0.138],
        [4.139, 1.65, 1.738, 3.954, 0.073],
      ],
      { tf: mirror(s), panel: 'inner' },
    );
    const tf = fold(4.139, 1.65, s, park ? pi / 2 : pi / 15);
    foil(
      b,
      [
        [4.139, 1.65, 1.574, 3.954, 0.073],
        [5.47, 1.65, 2.801, 4.206, 0.051],
        [5.842, 1.65, 3.153, 4.034, 0.03],
      ],
      { tf, panel: 'outer' },
    );
    for (let n = 0; n < 5; n++) {
      const z = 1.918 + n * 0.412;
      b.tube([s * 4.139, 1.659, z], [s * 4.139, 1.659, z + 0.111], 0.064, silver, 0.064, 10);
    }
    b.tube([s * 4.139, 1.66, 1.807], [s * 4.139, 1.66, 3.945], 0.052, steel);
    wingtip(b, tf([5.842, 1.653, 3.323]), s);
    foil(
      b,
      [
        [0.22, 2.754, 5.651, 7.61, 0.107],
        [0.517, 2.664, 5.817, 7.694, 0.091],
        [3.387, 1.396, 7.665, 8.814, 0.038],
      ],
      { tf: mirror(s) },
    );
    fairing(b, s, 2.527, 1.439, 0.57, 2.81, silver, 0.128);
    b.tube([s * 2.527, 1.422, 0.356], [s * 2.527, 1.422, 2.93], 0.031, steel);
    if (!park) tank(b, s * 3.605, 1.117, 1.419, 0.306, 4.546);
    fairing(b, s, 0.551, 2.714, -2.573, 1.937, white, 0.06);
  }
  return {
    fus,
    num: [-6.025, 1.53, 0.87, 0.63],
    gear: [0, -5.501, 1.48, 0.28, 2.774, 1.601, 1.589, 0.382],
    hook: [1.87, 5.22, 8.35, 1.42],
  };
}
function skyhawkTail(b, fin, s) {
  const band = { 'VA-64': 0x202428, 'VA-66': 0x143945, 'VA-76': 0x375731 }[b.livery];
  // Rudder paint follows the trailing edge on both sides. Lettering
  // uses a chart that reverses on the opposite face, so it stays legible.
  const section = (u, t, d = 0.0017) => fin(0.207 + u * 0.751, t, s, d);
  b.grid(43, 5, (u, v) => section(u, 0.656 + 0.106 * v), 0xf4f3ea);
  b.grid(43, 10, (u, v) => section(u, 0.761 + 0.239 * v), band);
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.55) / 12;
    b.grid(2, 12, (u, v) => section(a + 0.005 * u, 0.691 + 0.309 * v, 0.0028), 0x37404a);
    b.grid(2, 12, (u, v) => section(a - 0.004 * u, 0.691 + 0.309 * v, 0.0028), i % 2 ? 0x95948c : 0xaeb3b7);
  }
  if (b.livery !== 'VA-66') return;
  for (let k = 0; k < 6; k++) {
    const start = 0.146 + k * 0.127;
    const p = (i) => {
      const r = i % 2 ? 0.385 : 1;
      return [start + r * 0.039 * cos((i * tau) / 10), 0.874 + r * (0.023 + 0.012 * start) * sin((i * tau) / 10)];
    };
    b.grid(
      10,
      2,
      (u, v) => {
        const [a, t] = p(Math.round(u * 10));
        return section(mix(start, a, v), mix(0.874, t, v), 0.0039);
      },
      0xf5f5ec,
    );
  }
}
function skyhawk(b, g, park) {
  const fus = loft(
    b,
    [
      [-6.11, 2.073, 0, 0],
      [-6.075, 2.076, 0.096, 0.104],
      [-5.87, 2.09, 0.239, 0.256],
      [-5.27, 2.103, 0.393, 0.402],
      [-4.13, 2.103, 0.499, 0.56, 0.86],
      [-2.7, 2.175, 0.606, 0.781, 0.85],
      [-1, 2.183, 0.759, 0.905],
      [0.89, 2.123, 0.807, 0.944],
      [1.84, 2.097, 0.716, 0.844],
      [3.28, 2.09, 0.536, 0.619],
      [5.06, 2.124, 0.443, 0.455],
    ],
    { n: 26 },
  );
  canopy(
    b,
    g,
    [
      [-4.51, 2.557, 0.171, 0.036],
      [-3.88, 2.6, 0.374, 0.434],
      [-3.24, 2.62, 0.423, 0.562],
      [-2.532, 2.674, 0.365, 0.384],
      [-1.99, 2.843, 0.21, 0.083],
    ],
    false,
    park,
  );
  exhaust(b, 0, 2.121, 5.487, 0.429);
  const fin = foil(
    b,
    [
      [2.493, 0, 1.01, 5.31, 0.113],
      [2.847, 0, 2.41, 5.391, 0.1],
      [4.51, 0, 4.194, 5.815, 0.061],
      [4.57, 0, 4.33, 5.763, 0.031],
    ],
    { vert: true },
  );
  for (const s of sides) {
    skyhawkTail(b, fin, s);
    const duct = loft(
      b,
      [
        [-2.37, 2.335, 0.277, 0.437, 0.91, 0.531 * s],
        [-1.05, 2.216, 0.397, 0.581, 0.95, 0.469 * s],
        [1.46, 2.099, 0.214, 0.389, 1, 0.457 * s],
      ],
      { n: 13 },
    );
    inlet(b, s, 0.531, 2.337, -2.727, 0.277, 0.436, 0.879, 0, -0.095, 0xc94435, 0.357);
    decal(b, fus, s, -3.062, 0.765, 0.251, 0.241, warning);
    decal(b, fus, s, -3.542, 1.632, 1.414, 1.041, star, 0.002);
    const side = (z, y, lift = 0.0038) => [
      s * (Math.max(fus.breadth(z, y, s), duct.breadth(z, y, s)) + lift),
      y,
      z,
    ];
    // Shield and arrow stencil immediately behind the lip.
    b.grid(27, 7, (u, v) => side(-2.369 + u * 0.739, 2.553 + (0.115 - 0.23 * v) * (1 - u)), 0xb51d1d);
    b.grid(11, 2, (u, v) => side(-2.36 + u * 0.264, 2.57 - 0.04 * v, 0.0051), 0xe5d4bc);
    if (b.livery === 'VA-66') {
      const stripe = [
        [-2.366, 2.171, 2.171],
        [-1.619, 2.218, 2.355],
        [-1.786, 2.382, 2.509],
        [-1.102, 2.447, 2.585],
        [-1.231, 2.609, 2.744],
        [-0.371, 2.741, 2.901],
        [-0.476, 2.903, 2.987],
        [0.267, 2.985, 2.985],
      ];
      for (let j = 1; j < stripe.length; j++) {
        const a = stripe[j - 1],
          d = stripe[j];
        b.grid(
          24,
          7,
          (u, v) => side(mix(a[0], d[0], u), mix(mix(a[1], a[2], v), mix(d[1], d[2], v), u)),
          0x1b5467,
        );
      }
    }
    if (b.livery === 'VA-76') b.grid(47, 12, (u, v) => fus(-6.105 + u * 0.488, v * Math.PI, s, 0.002), 0xc6e5e8);
    foil(
      b,
      [
        [0.21, 1.426, -2.498, 1.913, 0.125],
        [1.19, 1.459, -1.342, 1.944, 0.094],
        [3.916, 1.567, 1.163, 2.133, 0.043],
        [4.19, 1.591, 1.592, 1.996, 0.028],
      ],
      { tf: mirror(s), insignia: s < 0, panel: 'inner' },
    );
    foil(
      b,
      [
        [0, 3.56, 3.509, 5.563, 0.073],
        [2.041, 3.61, 5.207, 6.11, 0.032],
      ],
      { tf: mirror(s) },
    );
    wingtip(b, [s * 4.142, 1.59, 1.656], s);
    // Skyhawk slat guides.
    for (let k = 0; k < 3; k++) {
      const x = 2.112 + k * 0.753;
      fairing(b, s, x, 1.452 + 0.032 * k, -0.716 + k * 0.765, 0.49, steel, 0.037);
    }
    fairing(b, s, 1.832, 1.412, -1.109, 2.148, white, 0.123);
    b.tube([s * 1.057, 1.412, -1.04], [s * 1.057, 1.386, -2.247], 0.045, steel);
  }
  b.detail('starboard refueling probe', () => {
    b.tube([0.46, 2.343, -3.56], [0.68, 2.2, -5.57], 0.046, silver);
    b.tube([0.68, 2.2, -5.57], [0.68, 2.202, -5.799], 0.057, dark);
  });
  tank(b, 0, 0.741, -0.47, 0.304, 4.032);
  return {
    fus,
    num: [-4.671, 1.526, 0.779, 0.817],
    gear: [0, -3.57, 1.63, 0.239, 1.48, 0.77, 1.469, 0.311],
    hook: [1.669, 3.33, 5.764, 1.289],
    single: true,
  };
}
function tomcat(b, g, park) {
  const fus = loft(
    b,
    [
      [-9.394, 1.822, 0.031, 0.033],
      [-9.282, 1.831, 0.099, 0.104],
      [-8.841, 1.883, 0.246, 0.265],
      [-7.522, 1.954, 0.536, 0.588],
      [-6.041, 1.976, 0.627, 0.698, 0.88],
      [-4.19, 2.036, 0.718, 0.827, 0.8],
      [-2.59, 2.19, 0.83, 0.819, 0.74],
      [0.17, 2.349, 1.289, 0.707, 0.73],
      [2.61, 2.344, 1.872, 0.459, 0.625],
      [5.09, 2.24, 1.72, 0.289, 0.556],
      [7.44, 2.016, 1.307, 0.183, 0.683],
      [8.769, 1.935, 0.594, 0.131],
      [8.939, 1.927, 0.463, 0.093],
      [9.012, 1.926, 0.386, 0.059],
    ],
    { n: 30 },
  );
  b.tube([0, 1.82, -9.55], [0, 1.82, -9.29], 0.014, dark, 0.041);
  fairing(b, 1, 0, 1.388, -7.58, 1.617, dark, 0.156);
  canopy(
    b,
    g,
    [
      [-6.847, 2.487, 0.19, 0.069],
      [-5.88, 2.596, 0.469, 0.535],
      [-4.906, 2.662, 0.535, 0.66],
      [-3.761, 2.712, 0.54, 0.612],
      [-2.765, 2.767, 0.49, 0.419],
      [-1.993, 2.882, 0.28, 0.076],
    ],
    true,
    park,
  );
  for (const s of sides) {
    const duct = loft(
      b,
      [
        [-2.527, 1.737, 0.688, 0.586, 0.349, 1.444 * s],
        [-0.766, 1.746, 0.728, 0.683, 0.412, 1.516 * s],
        [1.982, 1.751, 0.745, 0.795, 0.633, 1.658 * s],
        [4.49, 1.763, 0.778, 0.761, 0.866, s * 1.742],
        [6.691, 1.768, 0.712, 0.713, 1, s * 1.784],
        [7.899, 1.785, 0.653, 0.658, 1, s * 1.782],
      ],
      { n: 23 },
    );
    inlet(b, s, 1.444, 1.737, -2.935, 0.688, 0.586, 0.349, -0.111, -0.293, steel, 0.408);
    exhaust(b, s * 1.782, 1.785, 8.556, 0.634);
    b.grid(26, 4, (u, v) => fus(-7.773 + 1.227 * u, v * (0.3 + 0.22 * u), s, 0.012), 0x384047);
    b.grid(18, 4, (u, v) => duct(-2.262 + 4.05 * u, 0.135 + 0.356 * v, s, 0.012), 0x68727a);
    b.grid(
      26,
      3,
      (u, v) => duct(-2.31 + 4.545 * u, 1.247 + 0.082 * v, s, 0.013),
      b.livery === 'VF-114' ? 0xb63324 : 0xb4b2a6,
    );
    if (!park) tank(b, s * 1.588, 0.724, -0.12, 0.276, 4.692);
    decal(b, duct, s, 4.851, 1.436, 1.824, 0.607, navy);
    decal(b, duct, s, 4.851, 0.958, 1.93, 0.23, ship);
    decal(b, fus, s, -5.845, 1.608, 1.411, 0.85, star, 0.0045);
    decal(b, fus, s, -4.66, 1.245, 0.28, 0.434, warning);
    const tf = mirror(s);
    // Fixed glove structure and the pivoted outboard airfoil.
    foil(
      b,
      [
        [0.38, 2.341, -4.099, 6.53, 0.24],
        [1.633, 2.38, -2.897, 5.16, 0.185],
        [3.768, 2.37, -0.144, 2.361, 0.094],
      ],
      { tf },
    );
    const sweep = park ? (55 * pi) / 180 : 0;
    const pivot = ([x, y, z]) => [
      s * (2.411 + (x - 2.411) * cos(sweep) - (z - 0.87) * sin(sweep)),
      y,
      0.87 + (x - 2.411) * sin(sweep) + (z - 0.87) * cos(sweep),
    ];
    foil(
      b,
      [
        [2.368, 2.379, -0.17, 3.096, 0.128],
        [5.616, 2.346, 1.028, 3.776, 0.098],
        [9.357, 2.318, 2.481, 4.27, 0.067],
        [9.773, 2.309, 2.978, 4.236, 0.026],
      ],
      { tf: pivot, insignia: s < 0, panel: 'outer' },
    );
    wingtip(b, pivot([9.723, 2.304, 2.96]), s);
    foil(
      b,
      [
        [2.228, 1.971, 4.673, 7.714, 0.112],
        [2.353, 1.968, 4.848, 8.291, 0.111],
        [2.525, 1.967, 5.031, 8.912, 0.113],
        [4.879, 1.916, 7.94, 9.55, 0.044],
      ],
      { tf },
    );
    foil(
      b,
      [
        [2.294, 1.781, 3.256, 7.89, 0.111],
        [2.801, 1.817, 4.558, 7.936, 0.129],
        [4.793, 2.018, 6.163, 7.988, 0.059],
        [4.88, 2.026, 6.305, 7.964, 0.036],
      ],
      { tf, vert: true },
    );
    foil(
      b,
      [
        [0.57, 1.912, 5.182, 6.094, 0.032],
        [1.202, 1.758, 4.313, 6.651, 0.067],
      ],
      { tf, vert: true, paint: false, col: silver },
    );
    fairing(b, s, 2.973, 2.061, -0.916, 2.688, silver, 0.137);
    b.tube([s * 2.973, 2.12, -0.37], [s * 2.973, 2.357, 0.498], 0.102, steel, 0.138, 10);
    // Sweep pivot, intake bleed slots and formation-light strip.
    for (let j = 0; j < 9; j++)
      b.grid(3, 1, (u, v) => duct(-2.427 + 0.051 * j + 0.017 * v, 1.46 + 0.324 * u, s, 0.017), 0x434a50);
    b.grid(8, 1, (u, v) => duct(5.884 + 0.769 * u, 1.29 + 0.086 * v, s, 0.014), 0xc6c799);
    fairing(b, s, 1.821, 2.473, 2.914, 3.613, silver, 0.092);
  }
  return {
    fus,
    num: [-7.317, 1.473, 0.819, 0.542],
    gear: [0, -5.02, 1.361, 0.273, 2.519, 1.99, 1.517, 0.45],
    hook: [1.752, 5.601, 8.543, 1.289],
  };
}
function hornet(b, g, park, two) {
  const fus = loft(
    b,
    [
      [-9.2, 1.724, 0, 0],
      [-9.147, 1.726, 0.034, 0.036],
      [-8.588, 1.782, 0.22, 0.216],
      [-7.222, 1.859, 0.452, 0.452],
      [-5.966, 1.904, 0.572, 0.624, 0.939],
      [-4.497, 1.936, 0.682, 0.725, 0.821],
      [-2.753, 1.965, 0.817, 0.813, 0.73],
      [-1.162, 1.968, 1.092, 0.844, 0.667],
      [0.942, 2.07, 1.435, 0.736, 0.756],
      [3.015, 2.05, 1.309, 0.651, 0.761],
      [5.524, 2.082, 1.235, 0.461, 0.831],
      [6.041, 2.076, 0.86, 0.387],
      [6.408, 1.996, 0.242, 0.359],
      [6.615, 1.972, 0.093, 0.323],
      [6.817, 1.925, 0.082, 0.284],
      [7.05, 1.886, 0.102, 0.21],
      [7.252, 1.867, 0.097, 0.127],
      [7.305, 1.86, 0.084, 0.071],
      [7.327, 1.86, 0.067, 0.043],
    ],
    { n: 30 },
  );
  canopy(
    b,
    g,
    two
      ? [
          [-6.26, 2.383, 0.073, 0.059],
          [-5.39, 2.44, 0.43, 0.522],
          [-4.69, 2.458, 0.489, 0.645],
          [-3.293, 2.467, 0.466, 0.617],
          [-2.374, 2.58, 0.377, 0.337],
          [-1.843, 2.705, 0.272, 0.064],
        ]
      : [
          [-6.26, 2.383, 0.073, 0.059],
          [-5.47, 2.462, 0.423, 0.474],
          [-4.842, 2.476, 0.483, 0.611],
          [-4.033, 2.489, 0.453, 0.526],
          [-3.25, 2.547, 0.38, 0.332],
          [-2.673, 2.654, 0.233, 0.041],
        ],
    two,
    park,
  );
  fairing(b, 1, 0, 2.613, -3.262, 7.111, 0x93a0a8, 0.221);
  for (const s of sides) {
    const duct = loft(
      b,
      [
        [-1.974, 1.718, 0.49, 0.539, 0.393, s * 1.163],
        [-0.449, 1.71, 0.626, 0.641, 0.56, s * 1.011],
        [1.63, 1.741, 0.676, 0.701, 0.614, s * 0.895],
        [3.644, 1.769, 0.644, 0.717, 0.8, s * 0.823],
        [5.765, 1.777, 0.63, 0.629, 1, s * 0.721],
        [6.614, 1.796, 0.584, 0.589, 1, s * 0.668],
      ],
      { n: 22 },
    );
    inlet(b, s, 1.163, 1.718, -2.326, 0.49, 0.539, 0.393, 0.129, -0.129, steel, 0.352);
    b.tube([s * 0.689, 1.258, -2.492], [s * 0.876, 2.239, -2.674], 0.039, silver);
    exhaust(b, s * 0.668, 1.796, 7.223, 0.568);
    decal(b, duct, s, 3.466, 1.635, 1.451, 0.491, navy);
    decal(b, duct, s, 3.467, 1.251, 1.459, 0.154, ship);
    decal(b, fus, s, -4.137, 1.75, 0.861, 0.473, star);
    b.grid(23, 4, (u, v) => fus(-7.48 + 1.961 * u, v * (0.144 + 0.436 * u), s, 0.008), 0x616e76);
    b.grid(7, 2, (u, v) => fus(-6.756 + 0.404 * u, 1.795 + 0.083 * v, s, 0.011), 0xc9c89d);
    b.grid(9, 2, (u, v) => duct(4.879 + 0.683 * u, 1.276 + 0.096 * v, s, 0.013), 0xc6c597);
    decal(b, fus, s, -5.582, 1.302, 0.239, 0.317, warning);
    const tf = mirror(s);
    // The Hornet's leading-edge extensions run forward beside the cockpit.
    foil(
      b,
      [
        [0.493, 2.202, -5.464, 6.699, 0.125],
        [0.857, 2.24, -4.201, 6.623, 0.094],
        [1.415, 2.287, -2.478, 6.259, 0.141],
        [1.894, 2.286, -1.186, 4.78, 0.101],
        [2.082, 2.28, -0.448, 3.116, 0.088],
      ],
      { tf },
    );
    foil(
      b,
      [
        [1.596, 2.302, -0.654, 3.752, 0.143],
        [2.07, 2.268, -0.488, 3.773, 0.115],
        [4.572, 2.09, 1.102, 3.932, 0.083],
      ],
      { tf, surfaces: true },
    );
    const tip = fold(4.572, 2.09, s, park ? 1.561 : -0.065);
    foil(
      b,
      [
        [4.572, 2.09, 1.102, 3.932, 0.083],
        [6.774, 2.09, 2.405, 4.076, 0.042],
      ],
      { tf: tip, insignia: s < 0 ? 1 : -1, panel: 'outer', surfaces: true },
    );
    b.tube(tip([6.774, 2.091, 2.009]), tip([6.774, 2.091, 4.141]), 0.07, silver, 0.053, 8);
    b.tube([s * 4.569, 2.102, 1.515], [s * 4.569, 2.102, 3.145], 0.05, steel);
    for (let k = 0; k < 7; k++)
      b.tube([s * 4.571, 2.108, 1.551 + k * 0.237], [s * 4.571, 2.108, 1.659 + k * 0.237], 0.069, silver);
    wingtip(b, tip([6.793, 2.11, 2.206]), s);
    foil(
      b,
      [
        [1.253, 1.997, 4.384, 7.695, 0.103],
        [3.316, 1.835, 6.424, 9.17944, 0.074],
        [4.077, 1.773, 7.261, 8.667, 0.044],
      ],
      { tf },
    );
    foil(
      b,
      [
        [2.219, 1.19, 2.423, 6.784, 0.108],
        [2.697, 1.34, 3.652, 6.881, 0.114],
        [4.716, 2.08, 5.02, 7.034, 0.062],
        [4.87, 2.137, 5.253, 6.937, 0.046],
      ],
      { tf, vert: true },
    );
    fairing(b, s, 1.186, 2.264, 3.211, 3.994, 0x7f8f96, 0.144);
    // Walkways sit on the dorsal shoulders, forward of the fins.
    b.grid(24, 5, (u, v) => fus(-1.641 + 4.226 * u, 0.54 + 0.37 * v, s, 0.015), 0x6b757d);
    for (const x of [2.469, 3.406, 4.15]) {
      const f = 0.541 * (x - 3);
      b.tube(
        [s * x, 1.631, 0.962 + f],
        [s * x, 1.631, Math.min(2.601 + f, 2.91 + 0.19 * f)],
        0.051,
        steel,
        0.046,
        8,
      );
      for (let j = 0; j < 5; j++)
        b.tube(
          [s * (x - 0.055), 1.731, 1.114 + f + j * 0.264],
          [s * (x + 0.055), 1.731, 1.114 + f + j * 0.264],
          0.018,
          dark,
          0.018,
          8,
        );
      foil(
        b,
        [
          [1.613, x, 0.878 + f, Math.min(2.662 + f, 2.945 + 0.19 * f), 0.04],
          [2.228 - (x - 2.469) * 0.082, x, 0.544 + f, 2.808 + f * 0.38, 0.058],
        ],
        { tf, vert: true, paint: false, rack: true, col: 0x9eabb4 },
      );
    }
    b.tube([s * 0.489, 1.756, -6.821], [s * 0.595, 1.704, -6.89], 0.039, steel, 0.013);
    b.tube([s * 0.595, 1.704, -6.89], [s * 0.595, 1.704, -7.105], 0.014, steel, 0.01);
    fairing(b, s, 1.829, 2.321, 3.18, 1.463, steel, 0.061);
  }
  if (!park) tank(b, 0, 0.839, 0.04, 0.353, 5.198);
  return {
    fus,
    num: [-6.144, 1.362, 0.798, 0.511],
    gear: [0, -4.53, 1.338, 0.268, 1.575, 1.83, 1.389, 0.375],
    hook: [1.383, 5.418, 8.258, 0.943],
  };
}
// The blurred exposure shares the hub and exact tip-stripe radii of the blades.
// Opacity follows the fraction of each circumference swept by the blade chord.
function spinningPropeller(blades, bands, count, hub, group) {
  const alpha = Array(blades.p.length / 3).fill(count === 4 ? 0.18 : 0.11);
  for (const [inner, outer, color] of bands) {
    blades.grid(
      192,
      4,
      (u, v) => {
        const r = mix(inner, outer, v);
        const theta = tau * u;
        const sweep = count === 4 ? 0 : 0.052 * r;
        const angle = theta - sweep;
        const coverage = (count * (count === 4 ? 0.33 : 0.258) * (0.61 + 0.49 * sin((pi * r) / 2.18))) / (tau * r);
        const exposure = 0.75 - 0.52 * cos(count * theta);
        alpha.push(Math.min(0.74, exposure * coverage));
        return [-r * sin(angle), r * cos(angle), 0.095 + 0.037 * (r - 1)];
      },
      color,
    );
  }
  const colors = blades.c;
  const rotor = blades.mesh(propellerSkin, 'Propeller');
  const rgba = new Float32Array(alpha.length * 4);
  for (let i = 0; i < alpha.length; i++) {
    rgba.set([colors[3 * i], colors[3 * i + 1], colors[3 * i + 2], alpha[i]], 4 * i);
  }
  rotor.geometry.setAttribute('color', new T.BufferAttribute(rgba, 4));
  rotor.position.set(hub, 2.768, -4.749);
  rotor.castShadow = false;
  group.add(rotor);
}
function hawkeye(b, g, park, early, moving) {
  const fus = loft(
    b,
    [
      [-8.765, 1.875, 0, 0],
      [-8.688, 1.894, 0.208, 0.217],
      [-8.273, 1.974, 0.586, 0.596],
      [-7.257, 2.033, 0.957, 0.887],
      [-6.35, 2.124, 1.067, 1.087],
      [-5.407, 2.259, 1.13, 1.331],
      [-3.771, 2.283, 1.178, 1.387],
      [0.227, 2.289, 1.151, 1.325],
      [2.762, 2.371, 0.971, 1.087],
      [5.824, 2.618, 0.562, 0.618],
      [8.626, 2.884, 0.164, 0.159],
      [8.765, 2.889, 0, 0],
    ],
    { n: 28 },
  );
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const start = [-7.187, -6.355, -5.561, -4.919][j],
        end = [-6.427, -5.629, -4.987, -4.35][j];
      const pane = (u, v, offset) => {
        // A narrow raked center post divides the forward windscreens.
        const z = mix(start, end, u) + (j === 0 ? 0.62 * (1 - v) * (1 - u) : 0);
        const azimuth =
          j === 0 ? mix(0.032, mix(0.65, 1.337, v), u) : mix(mix(0.645, 0.898, (j + u - 1) / 3), 1.337, v);
        return fus(z, azimuth, s, offset);
      };
      b.grid(10, 8, (u, v) => pane(u, v, 0.016), dark);
      // A narrow rubber seal and a very slight crown break up the sky reflection
      // across the individual windows. The solid nose behind them stays hidden.
      g.grid(
        16,
        12,
        (u, v) => pane(0.036 + 0.928 * u, 0.027 + 0.946 * v, 0.026 + 0.011 * sin(pi * u) * sin(pi * v)),
        (u, v) =>
          grey(
            198 -
              v * 91 -
              j * 8 +
              25 * Math.exp(-((u - 0.27 - 0.36 * v - 0.078 * j) ** 2) * 52) +
              15 * sin(pi * u),
          ),
      );
    }
    const tf = mirror(s);
    foil(
      b,
      [
        [0, 3.426, -2.384, 1.068, 0.264],
        [4.263, 3.479, -2.203, 0.96, 0.244],
      ],
      { tf },
    );
    const tip = park
      ? ([x, y, z]) => [
          s * (4.298 + 0.04 * z + y - 3.479),
          3.492 + z + 0.559 - 0.029 * (x - 4.263),
          -0.846 + x - 4.263,
        ]
      : tf;
    foil(
      b,
      [
        [4.263, 3.479, -2.203, 0.96, 0.244],
        [11.987, 3.536, -1.545, 0.626, 0.137],
        [12.28, 3.545, -1.368, 0.439, 0.08],
      ],
      { tf: tip, insignia: s < 0 },
    );
    wingtip(b, tip([12.227, 3.542, -1.372]), s);
    b.tube([s * 4.19, 3.171, -1.27], [s * 4.246, 3.784, -1.011], 0.067, dark, 0.067, 12);
    if (park) {
      b.tube([s * 4.026, 3.581, -1.317], [s * 4.316, 3.222, -0.721], 0.064, steel, 0.083, 10);
      b.tube([s * 3.887, 3.552, -0.443], [s * 4.304, 3.191, -0.717], 0.053, white, 0.038, 10);
    }
    foil(
      b,
      [
        [0, 2.901, 5.427, 8.649, 0.139],
        [3.906, 2.935, 5.731, 8.51, 0.083],
      ],
      { tf },
    );
    for (const x of [1.577, 3.808])
      foil(
        b,
        [
          [1.606, x, 6.73, 8.25, 0.072],
          [2.951, x, 5.901, 8.428, 0.109],
          [4.415, x, 6.507, 8.403, 0.078],
          [4.749, x, 6.746, 8.333, 0.048],
        ],
        { tf, vert: true, paint: x > 2, col: x < 2 ? 0xb9c2c7 : 0xffffff },
      );
    const x = 3.342 * s;
    loft(
      b,
      [
        [-4.493, 2.744, 0.554, 0.559, 1, x],
        [-3.822, 2.722, 0.596, 0.627, 0.87, x],
        [-2.312, 2.753, 0.6, 0.718, 0.854, x],
        [0.085, 2.715, 0.62, 0.766, 0.839, x],
        [1.584, 2.949, 0.474, 0.518, 0.907, x],
        [2.81, 3.129, 0.124, 0.136, 1, x],
      ],
      { n: 14 },
    );
    b.orb([x, 2.686, -4.487], 0.489, 0.452, 0.114, dark);
    b.orb([x, 2.768, -4.761], 0.316, 0.317, 0.516, silver);
    const blades = moving ? new Batch() : b;
    const count = early ? 4 : 8;
    const bands = [
      [0.203, 1.805, rubber],
      [1.805, 1.87, white],
      [1.87, 1.932, 0xc5332f],
      [1.932, 2.057, white],
    ];
    for (let k = 0; k < count; k++) {
      const a = (k * tau + pi) / count;
      const blade = (q, r, c) => {
        const px = q * cos(a) - r * sin(a),
          py = q * sin(a) + r * cos(a);
        return moving ? [px, py, c] : [x + s * px, 2.768 + py, -4.749 + c];
      };
      for (const [v, w, color] of bands) {
        blades.grid(
          6,
          5,
          (u, t) => {
            const r = mix(v, w, t);
            const width = (early ? 0.33 : 0.258) * (0.61 + 0.49 * sin((pi * r) / 2.18));
            const chord = (u - 0.5) * width + (early ? 0 : 0.052 * r * r);
            // Keep blade corners inside the actual swept propeller disc.
            const span = sqrt(Math.max(0, r * r - chord * chord));
            return blade(chord, span, 0.135 * u + 0.037 * sin(pi * u) + 0.037 * (r - 1));
          },
          color,
        );
      }
    }
    if (moving) spinningPropeller(blades, bands, count, x, moving);
    decal(b, fus, s, -2.521, 1.588, 1.661, 0.631, star);
    decal(b, fus, s, 2.52, 1.488, 1.629, 0.437, navy);
    decal(b, fus, s, 2.52, 1.19, 1.778, 0.192, ship);
    b.tube([s * 0.564, 3.069, 0.49], [s * 0.682, 4.901, 2.114], 0.194, silver, 0.244);
    b.tube([s * 0.481, 3.077, 3.9], [s * 0.682, 4.901, 2.114], 0.203, silver, 0.263);
  }
  for (const d of [0.244, 1.012, 2.56, 3.36]) {
    b.grid(
      96,
      1,
      (u, v) => {
        const q = d + 0.016 * v;
        return [q * sin(u * tau), 4.969 + 0.596 * sqrt(1 - (q / 3.651) ** 2), 1.723 + q * cos(u * tau)];
      },
      steel,
    );
  }
  b.orb([0, 4.966, 1.723], 3.651, 0.596, 3.651, 0xbcc4c4, 56);
  b.tube([0, 4.903, 1.723], [0, 5.032, 1.723], 3.658, dark, 3.658, 88, false);
  b.tube([0, 5.571, 1.63], [0, 5.569, 1.812], 0.009, steel);
  return {
    fus,
    num: [-5.827, 1.601, 0.956, 0.448],
    gear: [0, -6.067, 1.426, 0.254, 2.969, 1.042, 2.18, 0.457],
    hook: [1.824, 5.162, 8.319, 1.423],
  };
}

function prototype(type, folded, moving, livery) {
  const key = type + livery + Number(folded) + Number(moving);
  if (fleet.has(key)) return fleet.get(key);
  const b = new Batch(),
    g = new Batch(),
    group = new T.Group(),
    mat = finish(type, livery);
  b.type = type;
  b.livery = livery;
  b.helmets = [];
  if (moving && type.startsWith('F18')) b.flaps = new Batch();
  const tools = {
    Batch,
    loft,
    foil,
    fold,
    mirror,
    inlet,
    exhaust,
    wingtip,
    canopy,
    decal,
    star,
    navy,
    ship,
    warning,
    fairing,
    tank,
    spinningPropeller,
  };
  const specs = {
    A4: skyhawk,
    S3: (b, g, park) => viking(b, g, park, tools, group, mat),
    E1: (b, g, park) => tracer(b, g, park, tools, group, mat, moving),
    A1: (b, g, park) => skyraider(b, g, park, tools, group, mat, moving),
    A6: (b, g, park) => intruder(b, g, park, tools, false),
    EA6: (b, g, park) => intruder(b, g, park, tools, true),
    A7: (b, g, park) => corsair(b, g, park, tools),
    RF8: (b, g, park) => crusader(b, g, park, tools),
    F8: (b, g, park) => crusader(b, g, park, tools),
    A5: (b, g, park) => vigilante(b, g, park, tools),
    F4: phantom,
    F14: tomcat,
    F18C: (b, g, park) => legacyHornet(b, g, park, tools),
    F18: hornet,
    F18F: hornet,
    E2: hawkeye,
    E2early: hawkeye,
  }[type](b, g, folded, type === 'E2early' || type === 'F18F', moving ? group : null);
  if (['A4', 'A5', 'F4', 'F8', 'RF8', 'A1'].includes(type)) {
    earlyPaint(type, b, specs);
    specs.tail = b.fin;
    specs.inner = (specs.wing || b).inner;
  } else if (!type.startsWith('E2') && type !== 'S3' && type !== 'E1') {
    fleetPaint(type, b, specs);
    specs.fins = b.fins;
    specs.outer = b.flaps?.outer || b.outer;
    specs.sections = b.sections;
    specs.livery = livery;
  }
  const glass = g.mesh(
    type === 'E1'
      ? smoke
      : type === 'S3'
        ? smoke
        : type.startsWith('E2')
          ? windscreen
          : type === 'EA6'
            ? goldHood
            : clearcoat,
    'Canopy',
  );
  glass.castShadow = false;
  if (type.startsWith('E2')) glass.receiveShadow = false;
  attachment(b, type);
  group.add(b.mesh(mat, 'Airframe'), glass, ...b.helmets);
  if (b.flaps) group.add(articulate(b.flaps.mesh(mat, 'High lift surfaces'), b.sections));
  if (specs.wing) {
    const moving = specs.wing.mesh(mat, 'Variable incidence wing');
    moving.geometry.translate(0, -2.308, -2.649);
    moving.position.set(0, 2.308, 2.649);
    moving.userData.park = folded;
    group.add(moving);
  }
  for (const part of group.children)
    if (['Airframe', 'High lift surfaces', 'Variable incidence wing'].includes(part.name))
      lightSkin(part.geometry);
  // Folded wings and squadron paint do not change the oleos, wheels or
  // arresting gear. Clone the moving pivots, sharing the high-density meshes.
  const gearType = type === 'E2early' ? 'E2' : type === 'F18F' ? 'F18' : type;
  if (!undercarriage.has(gearType)) {
    const origin = new T.Group();
    if (type === 'A1') skyGear(origin, mat, Batch);
    else tricycle(origin, mat, specs.gear, specs.single, type);
    tailhook(origin, mat, specs.hook);
    undercarriage.set(gearType, origin);
  }
  for (const part of undercarriage.get(gearType).children) {
    const clone = part.clone();
    clone.traverse((o) => {
      if (o.isMesh) o.material = mat;
    });
    group.add(clone);
  }
  // These parts share the geometry in the template. Shade them once
  // before the parked and moving copies diverge.
  group.traverse((o) => {
    if (o.isMesh && !o.geometry.userData.skyKey && o.geometry.attributes.color?.array instanceof Uint16Array)
      lightSkin(o.geometry);
  });
  const proto = { group, specs, mat };
  fleet.set(key, proto);
  return proto;
}

// A modest, translucent exhaust envelope. Local space keeps the exhaust and
// navigation lights attached in every attitude, including during arrestment.
export const engineStations = {
  S3: [2.767, 1.92, -0.812, 0.254, 10.414, 3.149, 1.61, 3.736, -1.481],
  A6: [1.126, 1.373, 2.358, 0.381, 8.024, 1.745, 1.739, 2.949, -0.25],
  EA6: [1.126, 1.373, 3.063, 0.381, 8.024, 1.745, 2.444, 2.949, 0.455],
  A5: [0.938, 1.743, 9.58, 0.575, 8.029, 2.646, 5.956, 3.04, -1.8],
  F8: [0, 1.416, 7.852, 0.525, 5.385, 2.05, 3.93, 2.88, -2.42],
  RF8: [0, 1.416, 7.852, 0.525, 5.385, 2.05, 3.93, 2.88, -2.42],
  F4: [0.628, 1.91, 5.093, 0.561, 5.808, 2.006, 3.323, 3.025, 0.53],
  A7: [0, 1.712, 6.747, 0.483, 5.851, 2.244, 2.346, 3.021, -1.12],
  A4: [0, 2.121, 5.487, 0.429, 4.142, 1.59, 1.656, 3.081, -1.1],
  F14: [1.782, 1.785, 8.556, 0.634, 9.723, 2.304, 2.96, 3.053, 0.14],
  F18C: [0.613, 1.766, 7.021, 0.513, 5.641, 1.984, 1.715, 2.779, 0.055],
  F18: [0.668, 1.796, 7.223, 0.568, 6.803, 1.972, 2.206, 2.86, 0.14],
};
function effectMaterial(uniforms, vertex, fragment) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${vertex}
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${fragment}
      #include <logdepthbuf_fragment>
    }`,
  });
}
function flightLights(plane, type) {
  const stations = engineStations[type === 'F18F' ? 'F18' : type];
  if (!stations) return;
  const [x, y, z, r, tipX, tipY, tipZ, spineY, spineZ] = stations;
  const effects = new T.Group();
  effects.name = 'Active flight';
  const uniforms = {
    power: { value: 0 },
    time: { value: 0 },
    nav: { value: 0 },
    gear: { value: 1 },
    reheat: { value: ['A4', 'A7', 'A6', 'EA6', 'S3'].includes(type) ? 0 : 1 },
  };
  // The hot turbine face sits behind the metal nozzle petals. The plume has
  // its own draw only on the moving jet, never on a parked instance.
  const plumeMaterial = effectMaterial(
    uniforms,
    `
    varying vec2 surface; uniform float power, time, reheat;
    void main() {
      surface=uv;
      float burn=smoothstep(.78,1.,power)*reheat;
      float t=uv.y;
      float dia=.788*pow(max(0.,1.-t),.54)*(.94+.08*cos(24.*t-.33*time)+.026*sin(71.*t-13.*time+uv.x*37.));
      vec3 p=vec3(position.xy*dia,t*(.05+6.7*burn)-.035);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    `,
    `
    varying vec2 surface; uniform float power,time,reheat;
    void main() {
      float t=surface.y;
      float burn=smoothstep(.78,1.,power)*reheat;
      float swirl=.83+.15*sin(surface.x*31.4159+time*17.-t*31.);
      float rings=pow(.5+.5*cos(24.*t-.33*time),3.);
      vec3 c=mix(vec3(.31,.43,1.),vec3(1.,.38,.16),.39+.53*rings);
      gl_FragColor=vec4(c,swirl*burn*(.06+.22*rings)*pow(1.-t,1.36));
    `,
  );
  const coreMaterial = effectMaterial(
    uniforms,
    `
    varying vec2 surface;
    void main() {
      surface=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    `,
    `
    varying vec2 surface;uniform float power,time,reheat;
    void main() {
      float r=length(surface);
      float heat=pow(power,2.45)*mix(.125,1.,smoothstep(.75,.94,power)*reheat);
      float burn=smoothstep(.78,1.,power)*reheat;
      float blades=.8+.2*sin(21.*atan(surface.y,surface.x)+time*29.);
      float ring=.54+.45*sin(53.*r+.51*sin(11.*time));
      vec3 c=mix(vec3(1.,.21,.05),vec3(1.,.73,.42),burn*.7+ring*.27);
      gl_FragColor=vec4(c,heat*blades*(.42+.5*ring+.79*burn)*(1.-smoothstep(.78,1.,r)));
    `,
  );
  const plume = new T.CylinderGeometry(1, 1, 1, 38, 65, true).rotateX(pi / 2);
  const disk = new T.CircleGeometry(0.772 * r, 48);
  for (const s of x === 0 ? [1] : sides) {
    const core = new T.Mesh(disk, coreMaterial);
    core.position.set(s * x, y, z - r * 0.68);
    effects.add(core);
    const trail = new T.Mesh(plume, plumeMaterial);
    trail.position.set(s * x, y, z);
    trail.scale.setScalar(r);
    trail.frustumCulled = false;
    effects.add(trail);
  }
  const beacons = effectMaterial(
    uniforms,
    `
    attribute vec3 lampColor;attribute float circuit;
    varying vec3 rgb;uniform float nav,time,gear;
    void main() {
      vec4 p=modelViewMatrix*vec4(position,1.);
      float flash=pow(max(0.,cos(time*5.64)),18.);
      float gain=circuit<.5?1.:circuit<1.5?flash:gear;
      rgb=lampColor*gain*nav;
      p.xyz*=1.-.19/max(1.,-p.z);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((circuit>1.5?625.:456.)/max(1.,-p.z)+7.,7.,62.);
    `,
    `
    varying vec3 rgb;
    void main() {
      float d=length(gl_PointCoord-.5)*2.;
      float glow=.39*pow(max(0.,1.-d),2.)+2.2*exp(-d*d*66.);
      gl_FragColor=vec4(rgb,glow);
    `,
  );
  const lights = new T.BufferGeometry();
  lights.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        -tipX,
        tipY,
        tipZ,
        tipX,
        tipY,
        tipZ,
        0,
        spineY + 0.05,
        spineZ,
        0,
        0.86,
        plane.getObjectByName('gear0').position.z - 0.17,
      ],
      3,
    ),
  );
  lights.setAttribute(
    'lampColor',
    new T.Float32BufferAttribute([1, 0.076, 0.037, 0.04, 1, 0.46, 1, 0.12, 0.046, 1, 0.97, 0.87], 3),
  );
  lights.setAttribute('circuit', new T.Float32BufferAttribute([0, 0, 1, 2], 1));
  effects.add(new T.Points(lights, beacons));
  plane.add(effects);
  effects.setLevels = (power, nav, time, gear) => {
    uniforms.power.value = power;
    uniforms.time.value = time;
    uniforms.nav.value = Number(nav);
    uniforms.gear.value = gear;
    if (type === 'F8' || type === 'RF8') {
      const wing = plane.getObjectByName('Variable incidence wing');
      if (wing) {
        const tip = new T.Vector3(tipX, tipY, tipZ)
          .sub(wing.position)
          .applyQuaternion(wing.quaternion)
          .add(wing.position);
        const xyz = lights.attributes.position;
        for (let j = 0; j < 2; j++) xyz.setXYZ(j, j === 0 ? -tip.x : tip.x, tip.y, tip.z);
        xyz.needsUpdate = true;
      }
    }
    effects.visible = power > 0 || nav > 0;
  };
  effects.visible = false;
}

export const displayOnly = (type) => !!rotorData(type) || ['E2', 'E1', 'A1'].includes(type);
export function makePlane(type, { folded = false, number = 101, year = 2012, hero = false } = {}) {
  if (rotorData(type))
    return helicopter(type, { folded, number, year, hero }, { Shell: Batch, fair, stations, clearcoat });
  if (type === 'E2' && year < 2000) type = 'E2early';
  const livery = unit(type, year, number);
  const { group, specs, mat } = prototype(
      type,
      folded,
      hero && !folded && (type.startsWith('F18') || type.startsWith('E2') || type === 'A1' || type === 'E1'),
      livery,
    ),
    plane = group.clone();
  const nums = new Batch(),
    [z, a, w, h] = specs.num;
  const digits = String(number).padStart(3, '0').slice(-3);
  const darkInk = ['F4', 'A4', 'F8', 'RF8', 'A5', 'A1'].includes(type);
  const modexInk =
    darkInk || type === 'E1' || type === 'S3' || type === 'F14' || type === 'F18C' ? 0x1e2630 : 0x4f5a63;
  for (const s of sides)
    stencil(
      nums,
      digits,
      (u, v) =>
        specs.modex
          ? specs.modex(z + s * (0.5 - u) * w, a + (0.5 - v) * h, s, 0.00246)
          : specs.fus(z + s * (0.5 - u) * w, a + (v - 0.5) * h, s, 0.00138),
      modexInk,
      10,
      14,
    );
  if (darkInk) identification(type, nums, specs, digits, plane, mat, Batch);
  else if (type === 'E1') tracerID(nums, specs, digits, new Batch(), plane.getObjectByName('gear0'), mat);
  else if (type === 'S3') vikingID(nums, specs, digits);
  else if (specs.fins) tailNumber(type, nums, specs, digits);
  plane.userData.squadron = livery;
  const modex = nums.mesh(mat, 'Modex');
  if (specs.sections) articulate(modex, specs.sections);
  modex.castShadow = false;
  plane.add(modex);
  plane.name = type + ' · ' + digits;
  if (hero) flightLights(plane, type);
  return type === 'A1' && folded ? skyPark(plane) : plane;
}
export function configureFlight(group, gearDown = 1, hookDown = 0, thrust = 0, navLights = 0, time = 0, op) {
  if (group.rotating) return setRotorPose(group, time, gearDown, navLights);
  if (group.userData.raked) group = group.children[0];
  for (const p of group.children) {
    if (p.name === 'Pilot salute') {
      const t = op?.mode === 'launch' && navLights < 0.45 ? op.elapsed : 0;
      const salute = T.MathUtils.smoothstep(t, 0.58, 1.07) * (1 - T.MathUtils.smoothstep(t, 1.59, 1.96));
      p.rotation.set(-1.24 * (1 - salute), 0, 0.14 * Math.sin(salute * pi));
    }
    if (p.userData.flaps) {
      p.morphTargetInfluences[0] = op?.mode === 'launch' ? gearDown : 0;
      p.morphTargetInfluences[1] = op?.mode === 'trap' ? gearDown : 0;
    }
    if (p.name.startsWith('gear')) {
      const { hinge, base } = p.userData,
        stowed = 1 - gearDown;
      p.visible = gearDown > 0.066;
      if (p.userData.taildragger) {
        p.rotation.x = stowed * (hinge ? -1.626 : 1.46);
        if (hinge) p.children[0].rotation.y = stowed * 1.57;
        else p.position.y = base + stowed * 0.192;
        continue;
      }
      p.rotation.x = stowed * (hinge ? 0.51 : -1.52);
      p.rotation.z = -hinge * stowed * 1.478;
      p.position.y = base + 0.187 * stowed ** 3;
    }
    if (p.name === 'Variable incidence wing' && !p.userData.park) p.rotation.x = gearDown * ((7 * pi) / 180);
    if (p.name === 'Aviator') {
      const tau = time * (p.userData.seat ? 1.18 : 0.92);
      const scan = sin(tau * 0.76) * Math.max(0, sin(tau * 0.59));
      p.rotation.set(
        0.024 * sin(tau * 1.4) + 0.093 * scan,
        0.42 * scan * (1 - 0.88 * thrust) + 0.046 * sin(tau * 1.7),
        0.041 * sin(0.77 * tau),
        'YXZ',
      );
    }
    if (p.name === 'Inlet fan') {
      // Physical rotor angle integrates the current power setting. Faint
      // blade contrast survives the short virtual shutter exposure.
      if (p.userData.clock !== undefined) {
        const dt = Math.max(0, Math.min(0.1, time - p.userData.clock));
        p.rotation.z = (p.rotation.z + dt * (112 + 251 * thrust)) % tau;
      }
      p.userData.clock = time;
      p.material.opacity = thrust ? 0.11 + 0.17 * (1 - thrust) ** 3 : 1;
    }
    if (p.name === 'Propeller')
      p.rotation.z = (time * (p.userData.rate || 97.8) + (p.position.x > 0 ? 0.261 : 0)) % tau;
    if (p.name === 'Active flight') p.setLevels?.(thrust, navLights, time, gearDown);
    if (p.name === 'hook')
      p.rotation.x = mix(
        group.name.startsWith('A1 ')
          ? -0.216
          : /^(RF8|F8|A4|A7) /.test(group.name)
            ? 0.047
            : group.name.startsWith('E1 ')
              ? -0.292
              : group.name.startsWith('S3 ')
                ? -0.172
                : /^(A6|EA6) /.test(group.name)
                  ? -0.145
                  : group.name.startsWith('F4 ')
                    ? -0.153
                    : -0.067,
        p.userData.downAngle,
        hookDown,
      );
  }
}
