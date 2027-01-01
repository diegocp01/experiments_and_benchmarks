// Carrier helicopters. All stations and hardware are in metres, +Y up and
// -Z forward. A separate shell and actual cut-outs let the pilot and cabin
// remain visible at glancing angles. No windows are painted onto the nose.
import * as T from 'three';
import { stencil, legends } from './stencils.js';
import { rollingStock } from './running-gear.js';
import { cockpit } from './aviator.js';
import { crewHead } from './cranial.js';
export const sides = [-1, 1],
  inch = 0.0254,
  ft = 12 * inch;
const { PI, abs, sin, cos, pow } = Math,
  tau = PI * 2;
export const black = 0x1d2225,
  iron = 0x4a5054,
  steel = 0x93999a,
  rim = 0xdadcd6,
  white = 0xecece4,
  amber = 0xe5a22d,
  red = 0xb4362e;
export const span = (a, b, t) => a + (b - a) * t;
export const blend = (a, b, t) => a.map((x, i) => span(x, b[i], t));
export const offset = (a, b) => a.map((x, i) => x + b[i]);
const sp = (t, e) => Math.sign(t) * pow(abs(t), e);
const paint = new T.MeshStandardMaterial({
  roughness: 0.549,
  metalness: 0.167,
  vertexColors: true,
  side: T.DoubleSide,
});
// Surface wear anchored in local space. Suppress the granularity below a
// pixel, so narrow rotor tips and the silhouette do not scintillate.
paint.name = 'Salt-weathered enamel';
paint.onBeforeCompile = (shader) => {
  shader.uniforms.heliLetters = { value: legends() };
  shader.vertexShader =
    'varying vec3 enamelP; varying vec2 heliInk; uniform sampler2D heliLetters;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nenamelP=position; heliInk=vec2(uv.x-2.,-uv.y);',
    );
  shader.fragmentShader =
    'varying vec3 enamelP; varying vec2 heliInk; uniform sampler2D heliLetters;\n' +
    `
  float eNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 n=dot(i,vec3(1.,53.,103.))+vec4(0.,1.,53.,54.);
    vec4 a=fract(sin(n*.4651)*1031.);
    vec4 b=fract(sin((n+103.)*.4651)*1031.);
    vec4 r=mix(a,b,f.z);
    return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y)-.5;
  }
  ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  if(heliInk.x>-.5){
    float threshold=.5-.068*smoothstep(.002,.017,length(fwidth(heliInk)));
    if(texture2D(heliLetters,heliInk).r<threshold) discard;
  }
  vec3 posE=enamelP;
  float footprintE=length(fwidth(posE));
  float toneE=eNoise(posE*4.3)*.074+eNoise(posE*22.)*.057;
  float grainE=eNoise(posE*195.)*(1.-smoothstep(.001,.008,footprintE));
  float scratchE=eNoise(posE*vec3(38.,132.,4.))*(1.-smoothstep(.004,.022,footprintE));
  diffuseColor.rgb*=1.+toneE+.098*grainE+.047*scratchE;
  if(heliInk.x< -2.5) {
    // The projected polar coordinate is continuous around each side.
    // Lap joints follow the curvature, with interrupted courses of
    // rivets, oil streaks and small, non-periodic maintenance touch-ups.
    vec2 sheet=vec2(-heliInk.x-16.,-heliInk.y);
    float nz=eNoise(vec3(posE.xy*5.,posE.z*17.));
    float dim=1.-smoothstep(.005,.043,footprintE);
    float station=floor(.72+sheet.y/.811);
    vec2 unit=vec2(.742,.811);
    vec2 q=sheet+vec2(.372+.189*station,.584);
    vec2 panel=(fract(q/unit+.5)-.5)*unit;
    float edge=min(abs(panel.x),abs(panel.y));
    float shade=eNoise(vec3(floor(q/unit),7.));
    float seam=(1.-smoothstep(.001,.004+footprintE*.33,edge))*dim;
    float bleed=exp(-edge*64.)*(.22+.68*abs(nz));
    float rivet=length(vec2(panel.x-.015,(fract(sheet.y/.051)-.5)*.051));
    float pin=(1.-smoothstep(.0023,.005+footprintE*.26,rivet))*(1.-smoothstep(.002,.016,footprintE));
    float chip=eNoise(posE*45.);
    float smear=eNoise(posE*vec3(26.,4.,43.));
    float trail=pow(max(.0,.5+smear),4.)*exp(-14.*abs(panel.y-.041));
    float soot=.078*bleed+.162*trail+.081*max(0.,nz)+.033*shade+.041*chip;
    diffuseColor.rgb*=1.-vec3(.87,.94,1.)*soot-.26*seam-.282*pin;
    diffuseColor.rgb+=.044*vec3(smoothstep(.32,.47,chip)*dim);
  }
  `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor+.34*toneE+.21*grainE+.191*scratchE,.27,.86);
  `,
      );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <shadowmap_vertex>',
    T.ShaderChunk.shadowmap_vertex.replace(
      'vec4 shadowWorldPosition;',
      'if(dot(shadowWorldNormal,vec3(.43,.911,.7))<0.) shadowWorldNormal*=-1.; vec4 shadowWorldPosition;',
    ),
  );
};
export function line(b, curve, count, r, c, n = 8) {
  let p = curve(0);
  for (let i = 1; i <= count; i++) {
    const q = curve(i / count);
    b.tube(p, q, r, c, r, n, false);
    p = q;
  }
}
export function box(b, [x, y, z], [w, h, d], col) {
  const p = (i, j, k) => [x + w * i * 0.5, y + h * j * 0.5, z + d * k * 0.5];
  for (const s of sides) {
    b.quad(p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1), col);
    b.quad(p(-1, s, -1), p(-1, s, 1), p(1, s, 1), p(1, s, -1), col);
    b.quad(p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s), col);
  }
}
export function trim(b, f, s, z0, z1, a0, a1, r = 0.008, col = iron, d = 0.005) {
  const point = (u, v) => f(span(z0, z1, u), span(a0, a1, v), s, d);
  for (const x of [0, 1]) {
    line(b, (t) => point(x, t), Math.ceil((a1 - a0) * 18), r, col);
    line(b, (t) => point(t, x), Math.ceil((z1 - z0) * 15), r, col);
  }
}
export function skin(t, rows, col, { cuts = [], b = t.body, transform = (p) => p, fineness = 1 } = {}) {
  const { fair, stations, glass } = t;
  const curve = fair(
    rows.map(([z, y, w, h, e = 1, x = 0]) => [z, y, w, h, e, x]),
    8,
  );
  const first = rows[0][0],
    last = rows.at(-1)[0];
  const at = (z, a, s, d = 0) => {
    const [, y, w, h, e, x] = stations(curve, z);
    return transform([x + s * (w + d) * sp(sin(a), e), y + (h + d) * sp(cos(a), e), z]);
  };
  at.side = (s, z, y, d = 0.003) => {
    const [, h, w, r, e, x] = stations(curve, z);
    const m = (y - h) / r;
    return transform([x + s * (w * pow(Math.max(0, 1 - pow(abs(m), 2 / e)), e * 0.5) + d), y, z]);
  };
  at.front = (x, y, end, d = 0.004) => {
    let l = first,
      r = end;
    for (let i = 0; i < 18; i++) {
      const q = (l + r) * 0.5;
      const [, cy, w, h, e, xc] = stations(curve, q);
      if (pow(abs((x - xc) / w), 2 / e) + pow(abs((y - cy) / h), 2 / e) > 1) l = q;
      else r = q;
    }
    return transform([x, y, r - d]);
  };
  const color = typeof col === 'function' ? col : () => col;
  for (const s of sides) {
    const gaps = cuts.filter((g) => !g.side || g.side === s);
    const sorted = (v) => [...new Set(v)].sort((a, b) => a - b);
    const edges = sorted([first, last, ...gaps.flatMap((g) => g.z)]);
    for (let i = 1; i < edges.length; i++) {
      const l = edges[i - 1],
        r = edges[i];
      const win = gaps.filter((g) => l >= g.z[0] && r <= g.z[1]);
      const angular = sorted([0, PI, ...win.flatMap((g) => g.a)]);
      const zs = sorted([l, r, ...curve.map((row) => row[0]).filter((z) => z > l && z < r)]);
      const det = Math.max(8, Math.round(38 * fineness));
      for (let j = 1; j < angular.length; j++) {
        const a0 = angular[j - 1],
          a1 = angular[j];
        const gap = win.find((g) => a0 >= g.a[0] && a1 <= g.a[1]);
        if (gap?.open) continue;
        const z = (u) => zs[Math.round(u * (zs.length - 1))],
          theta = (v) => span(a0, a1, v);
        const n = Math.max(2, Math.round((a1 - a0) * det));
        // Adjacent bands share complete circumferential stations, including
        // the glazing. This also keeps a curved top light from cutting across the cabin.
        const point = (u, v) => at(z(u), theta(v), s);
        if (gap) (gap.tint || glass).grid(zs.length - 1, n, point, gap.shade ?? 0xf3fcff);
        else
          b.grid(
            zs.length - 1,
            n,
            point,
            (u, v) => color(z(u), theta(v), s, point(u, v)),
            (u, v) => [-2048 * (14 + z(u)), 2048 * (1 - theta(v))],
          );
      }
    }
    for (const g of gaps) {
      const {
        z: [l, r],
        a: [top, base],
        frame = rim,
      } = g;
      trim(b, at, s, l, r, top, base, g.edge ?? 0.024, frame, 0.001);
      trim(b, at, s, l, r, top, base, 0.012, black, 0.018);
      // Quarter-round corner gussets at the four glass/frame intersections.
      for (const x of sides)
        for (const y of sides) {
          const z = x > 0 ? l : r,
            a = y > 0 ? top : base;
          const p = (u, v) =>
            at(
              z + x * u * Math.min(0.096, (r - l) * 0.16),
              a + y * v * Math.min(0.125, (base - top) * 0.19),
              s,
              0.011,
            );
          b.grid(8, 6, (u, v) => blend(p(0, 0), p(1 - cos((u * PI) / 2), 1 - sin((u * PI) / 2)), v), frame);
          line(b, (u) => p(1 - cos((u * PI) / 2), 1 - sin((u * PI) / 2)), 9, 0.009, black);
        }
    }
  }
  for (const z of [first, last]) {
    const [, y, , , , x] = stations(curve, z);
    const p = transform([x, y, z]);
    b.grid(128, 1, (u, v) => (v ? at(z, u * tau, 1) : p), color(z, PI / 2, 1, p));
  }
  return at;
}
export function word(b, f, s, txt, z, y, w, h, color = black, d = 0.005) {
  stencil(b, txt, (u, v) => f.side(s, z + s * (0.5 - u) * w, y + (0.5 - v) * h, d), color, 6, 9);
}
// The white bar, contrasting outside border and star are curves on
// the actual body section. Close inspection never magnifies a bitmap.
export function roundel(b, f, s, z, y, h, muted = false, d = 0.004) {
  const navy = muted ? 0x4f5960 : 0x1d2b40,
    light = muted ? 0xa7aeb0 : 0xf3f3eb;
  const p = (x, a, q) => f.side(s, z - s * x * h, y + a * h, d + q * 0.00118);
  const bar = (w, r, q, c) => b.grid(62, 8, (u, v) => p(w * (u - 0.5), r * (v - 0.5), q), c);
  bar(1.903, 0.412, 0, navy);
  bar(1.804, 0.311, 1, light);
  bar(1.804, 0.1036, 2, muted ? navy : red);
  b.grid(84, 14, (u, v) => p(cos(tau * u) * v * 0.5, sin(tau * u) * v * 0.5, 3), navy);
  const vertex = (i) => {
    const a = PI * 0.5 + (tau * i) / 10,
      r = i % 2 ? 0.17 : 0.446;
    return [r * cos(a), r * sin(a)];
  };
  for (let i = 0; i < 10; i++)
    b.grid(
      9,
      9,
      (u, v) => {
        const [x, y] = blend(vertex(i), vertex(i + 1), u);
        return p(v * x, v * y, 4);
      },
      light,
    );
}
export function joint(b, f, s, l, r, top, base, col, spacing = 0.064) {
  const n = Math.max(2, Math.ceil(Math.hypot(r - l, base - top) / spacing));
  const at = (v, d = 0) => f(span(l, r, v), span(top, base, v), s, d);
  line(b, (v) => at(v, 0.001), n, 0.0027, col, 6);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    b.tube(at(u, 0.0003), at(u, 0.0038), 0.0047, col, 0.0041, 8);
  }
}
export function grille(b, f, s, z0, z1, a0, a1, n, col = iron) {
  b.grid(18, 18, (u, v) => f(span(z0, z1, u), span(a0, a1, v), s, 0.01), black);
  trim(b, f, s, z0, z1, a0, a1, 0.01, col, 0.012);
  for (let j = 1; j <= n; j++) {
    const z = span(z0, z1, j / (n + 1));
    b.grid(2, 9, (u, v) => f(z + u * 0.014, span(a0, a1, v), s, 0.015 + 0.009 * u), col);
  }
}

function flightCrew(t, x, y, z, s) {
  const { Shell, year, group, park } = t;
  const seat = new Shell();
  seat.type = year === 2012 ? 'F18F' : year === 1986 ? 'S3' : 'E1';
  seat.helmets = [];
  seat.heloHead = () => {
    const pivot = new T.Group();
    pivot.name = 'Aviator';
    const head = crewHead({
      year,
      variant: s > 0 ? 19 : 22,
      skin: s > 0 ? 0xad7351 : 0xc98a62,
      color: year === 2012 ? 0xb5b8aa : white,
      detail: true,
    });
    head.position.set(0, -0.103, 0);
    pivot.add(head);
    const fittings = new Shell();
    fittings.tube([0.128, -0.037, -0.045], [0.097, -0.069, -0.151], 0.004, black, 0.004, 10);
    fittings.tube([0.097, -0.069, -0.151], [0.024, -0.073, -0.155], 0.004, black, 0.004, 10);
    fittings.orb([0.018, -0.073, -0.155], 0.022, 0.015, 0.014, black, 16);
    // Smooth upper shell covers the flight helmet liner.
    fittings.grid(
      48,
      19,
      (u, v) => {
        const a = tau * u,
          l = v * (1.379 + 0.252 * Math.cos(a));
        return [0.122 * sin(a) * sin(l), 0.049 + 0.127 * cos(l), 0.008 + 0.147 * cos(a) * sin(l)];
      },
      year === 2012 ? 0xb2b5a9 : 0xe9e8d6,
    );
    pivot.add(fittings.mesh(paint, 'Intercom and flight helmet'));
    return pivot;
  };
  cockpit(seat, y, z, 0.648, !park, s > 0 ? 1 : 0);
  const chair = seat.mesh(paint, 'Crew station');
  chair.position.x = x;
  group.add(chair);
  for (const head of seat.helmets) {
    head.position.x = x;
    group.add(head);
  }
}
export function base(type, number, park, year, { Shell, fair, stations, clearcoat }) {
  const group = new T.Group(),
    body = new Shell(),
    glass = new Shell();
  group.name = type + ' · ' + number;
  group.userData = { rotorcraft: true, rotorModel: type, park };
  const t = { type, number, park, year, Shell, fair, stations, group, body, glass, mat: paint };
  t.cabin = (dx, y, z, w, h, d) => {
    for (const s of sides) flightCrew(t, s * dx, y, z, s);
    box(body, [0, h, z + d * 0.32], [w, 0.1, d], 0x363b3c);
    box(body, [0, h + 0.527, z + d * 0.785], [w, 1.115, 0.052], 0x303534);
    box(body, [0, y - 0.123, z - 0.144], [0.166, 0.291, 0.712], black);
    box(body, [0, y + 0.06, z - 0.431], [w * 0.882, 0.142, 0.157], black);
    for (const s of sides) {
      for (const x of [-0.072, 0.065]) {
        const foot = s * dx + x;
        const point = [foot, y - 0.11, z - 0.037],
          knee = [foot, h + 0.328, z - 0.346],
          ankle = [foot, h + 0.133, z - 0.459];
        box(body, [foot, h + 0.098, z - 0.566], [0.108, 0.091, 0.024], iron);
        for (let j = 0; j < 4; j++)
          box(body, [foot, h + 0.061 + 0.021 * j, z - 0.551], [0.109, 0.007, 0.016], steel);
        body.tube([foot, h + 0.099, z - 0.575], [foot, h + 0.015, z - 0.4], 0.015, iron, 0.012, 12);
        if (!park) {
          const boot = 0x252721;
          body.tube(point, knee, 0.102, 0x424d3b, 0.083, 16);
          body.orb(knee, 0.083, 0.091, 0.089, 0x444f42, 16);
          body.tube(knee, ankle, 0.078, 0x515942, 0.058, 16);
          for (const a of [0.17, 0.384, 0.614, 0.749])
            body.tube(
              blend(knee, ankle, a),
              blend(knee, ankle, a + 0.066),
              0.081 - a * 0.018,
              0x3b4736,
              0.078 - a * 0.017,
              15,
            );
          body.orb([foot, h + 0.094, z - 0.452], 0.055, 0.089, 0.064, boot, 18);
          body.orb([foot, h + 0.071, z - 0.486], 0.055, 0.046, 0.083, boot, 18);
          box(body, [foot, h + 0.041, z - 0.486], [0.105, 0.022, 0.166], black);
          for (const j of [1, 2, 3])
            body.tube(
              [foot - 0.026, h + 0.079 + 0.016 * j, z - 0.55 + 0.011 * j],
              [foot + 0.026, h + 0.088 + 0.016 * j, z - 0.554 + 0.011 * j],
              0.004,
              iron,
              0.004,
              8,
            );
        }
      }
      body.tube([s * dx + 0.123, y + 0.032, z - 0.27], [s * dx + 0.077, h + 0.03, z - 0.368], 0.015, black);
    }
  };
  t.gear = (s, x, z, r, double = false, lift = 0) => {
    const wheel = new T.Group();
    wheel.name = 'gear' + s;
    wheel.position.set(x, r, z);
    wheel.userData = { hinge: s, base: r, radius: r, lift };
    rollingStock(Shell, wheel, paint, r, 0, double, s !== 0, type);
    group.add(wheel);
    return wheel;
  };
  t.finish = () => {
    const panes = glass.mesh(clearcoat, 'Flight glass');
    panes.castShadow = false;
    group.add(body.mesh(paint, 'Airframe'), panes);
    return group;
  };
  return t;
}

// Exposed aft bulkhead, locking dogs, drive flange and hydraulic
// couplers. These remain with their own halves of a folded pylon.
export function bulkhead(b, z, y, rx, ry, dir) {
  const at = (u, v, h = 0) => [rx * cos(tau * u) * v, y + ry * sin(tau * u) * v, z + dir * h];
  for (const [r, c, h] of [
    [1, steel, 0.001],
    [0.952, iron, 0.002],
    [0.764, 0x606453, 0.003],
    [0.677, 0x898b77, 0.004],
  ]) {
    b.grid(64, 3, (u, v) => at(u, v * r, h), c);
  }
  for (let j = 0; j < 24; j++) {
    b.tube(at(j / 24, 0.872, 0.002), at(j / 24, 0.872, 0.012), 0.0092, rim, 0.0083, 6);
    if (j % 4 === 0) b.tube(at(j / 24, 0.698, 0.004), at(j / 24, 0.785, 0.009), 0.017, black, 0.014, 12);
  }
  const step = Math.min(rx * 0.49, ry * 0.37);
  for (const [r, c, h] of [
    [1, steel, 0.006],
    [0.91, black, 0.008],
    [0.74, iron, 0.011],
    [0.536, steel, 0.014],
    [0.343, black, 0.016],
  ]) {
    b.tube([0, y + 0.061, z], [0, y + 0.061, z + dir * h], r * step, c, r * step, 32);
  }
  for (const s of sides) {
    b.tube([s * 0.076, y - 0.093, z], [s * 0.076, y - 0.093, z + dir * 0.014], 0.033, iron, 0.026, 20);
    b.tube(
      [s * 0.076, y - 0.093, z + dir * 0.014],
      [s * 0.076, y - 0.093, z + dir * 0.019],
      0.017,
      steel,
      0.017,
      8,
    );
    b.tube(
      [s * rx * 0.287, y - 0.14, z + dir * 0.009],
      [s * rx * 0.506, y - ry * 0.615, z + dir * 0.012],
      0.011,
      black,
      0.011,
      10,
    );
  }
}
