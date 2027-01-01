import { landingAid } from './landing-aid.js';
import { deckFinish, anchors, sockets } from './nonskid.js';
import { flightDeckHardware } from './hardware.js';
import * as T from 'three';
import { V, rand, map, canvas, mesh, mix } from './kit.js';
import {
  H,
  deckFore,
  edge as limitAt,
  limits,
  lifts,
  cats,
  wires,
  lane,
  slope,
  waistZ,
  landingHalf,
} from './plan.js';

function nonskid(year, outline) {
  const early = year === 1963,
    late = year === 2012;
  const w = 2048,
    h = 8192,
    c = canvas(w, h),
    p = h / 336,
    r = rand(65341 + year);
  c.translate(w / 2 + 6 * p, h / 2 + 4 * p);
  c.scale(p, p);
  const line = (a, b, u, v, width, color, dash = []) => {
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  };
  const fill = (x, z, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, z, w, h);
  };
  const white = early ? '#f2f1ece8' : late ? '#e3e1dacc' : '#d6d7c7b8',
    red = late ? '#b74538be' : '#ad453488',
    yellow = late ? '#e4b245c6' : '#e9bd55ce';
  fill(-49, -172, 90, 336, early ? '#282928' : late ? '#373a3c' : '#303333');
  for (let z = -170; z < 170; z += 3.2) {
    for (let x = -50 - r() * 15; x < 38; x += 12.8) {
      fill(x, z, 12.8, 3.2, r() > 0.5 ? '#c7bca50a' : '#1517230f');
      fill(x, z, 12.8, 0.04, '#14141440');
      fill(x, z, 0.048, 3.2, '#20201c50');
      fill(x, z + 0.05, 12.8, 0.04, '#b1c6c625');
    }
  }
  for (let i = 0; i < 14500; i++) {
    let x = r() * 90 - 52,
      z = r() * 340 - 170;
    fill(x, z, r() ** 2 * 0.12 + 0.02, r() ** 2 * 24 + 0.15, r() > 0.6 ? '#ccccbf0b' : '#1813120f');
  }
  for (let i = 0; i < 3300; i++) {
    const x = r() * 84 - 48,
      z = r() * 330 - 164,
      f = r() * 1.4 + 0.02;
    const g = c.createRadialGradient(x, z, 0, x, z, f);
    g.addColorStop(0, i % 7 ? '#18181318' : '#c4b88520');
    g.addColorStop(1, '#12121200');
    fill(x - f, z - f, 2 * f, 2 * f, g);
  }
  for (const s of [-1, 1]) {
    for (let i = 1; i < outline.length; i++) {
      const [x, z] = outline[i - 1],
        [u, v] = outline[i];
      if (x * s <= 0 || u * s <= 0) continue;
      line(x - 0.75 * s, z, u - 0.75 * s, v, 0.115, '#c4c3ad99');
      if (!early) {
        line(x - 1.26 * s, z, u - 1.26 * s, v, 0.22, red);
        line(x - 1.26 * s, z, u - 1.26 * s, v, 0.22, white, [0.83, 0.83]);
      }
    }
  }
  // Angled landing area and foul lines.
  for (let d of [-landingHalf, landingHalf]) {
    const a = waistZ,
      z = 161;
    line(lane(a) + d, a, lane(z) + d, z, early ? 0.42 : 0.53, white);
    if (!early) {
      line(lane(a) + d * 1.12, a, lane(z) + d * 1.12, z, 0.23, red);
      line(lane(a) + d * 1.12, a, lane(z) + d * 1.12, z, 0.23, white, [1.25, 1.25]);
      line(lane(a) + d * 0.943, a, lane(z) + d * 0.943, z, 0.12, white);
    }
  }
  line(lane(waistZ), waistZ, lane(162), 162, 0.72, early ? white : yellow);
  if (!early) for (const d of [-0.58, 0.58]) line(lane(waistZ) + d, waistZ, lane(162) + d, 162, 0.15, white);
  if (!early)
    for (let z = -52; z < 158; z += 14) line(lane(z) - 1.15, z + 0.19, lane(z) + 1.15, z - 0.19, 0.22, white);
  if (!early) for (let x of [-2.3, 2.3]) line(x, -155, x, 152, 0.19, '#e9dbbf80', [3, 0.68, 0.32, 0.68]);
  if (!early) for (let z of [-4, 16, 37, 56, 80, 119, 146]) line(1, z, 15, z, 0.17, '#d6b75fa1', [1.4, 0.26]);
  for (let z of wires) {
    line(lane(z) - 14, z + 2.27, lane(z) + 14, z - 2.27, 0.48, '#27272bb5');
    for (let s of [-1, 1]) fill(lane(z) + s * 13 - 1, z - s * 2.1 - 0.31, 2.1, 0.62, white);
  }
  // Abraded touchdown marks and curved taxi tracks.
  for (let i = 0; i < 875; i++) {
    let z = 77 + r() ** 0.72 * 50,
      x = lane(z) + (r() + r() + r() - 1.5) * 4 + (i % 2 ? 1.83 : -1.83);
    const l = r() ** 2 * 83 + 3;
    line(x, z, x - l * (slope + r() * 0.031 - 0.015), z - l, r() * 0.32 + 0.025, '#1414131e');
  }
  for (let i = 0; i < 375; i++) {
    let x = r() * 55 - 30,
      z = r() * 277 - 133;
    c.beginPath();
    c.arc(x, z, 5 + r() * 14, r() * 3.5, 4.3);
    c.lineWidth = r() * 0.2;
    c.strokeStyle = '#0d15171c';
    c.stroke();
  }
  // The bow number reads 65 with the bow at the top of a plan view.
  c.save();
  c.translate(0, deckFore + (early ? 8.85 : 7));
  if (!early) c.scale(0.66, 0.75);
  c.lineJoin = 'round';
  c.strokeStyle = early ? '#eceae2da' : late ? '#d9dcd5c7' : '#e5e1d3ce';
  c.lineWidth = early ? 0.197 : late ? 0.15 : 0.236;
  const six = [
    [3.91, -6.3],
    [-2.45, -6.3],
    [-4.05, -4.7],
    [-4.05, 4.7],
    [-2.45, 6.3],
    [2.45, 6.3],
    [4.05, 4.7],
    [4.05, 0.55],
    [2.55, -0.93],
    [-1.74, -0.93],
    [-1.74, -3.58],
    [-1.1, -4.22],
    [3.91, -4.22],
  ];
  const hole = [
    [-1.74, 1.16],
    [1.14, 1.16],
    [1.74, 1.76],
    [1.74, 3.64],
    [1.1, 4.22],
    [-1.1, 4.22],
    [-1.74, 3.64],
  ];
  const five = [
    [4, -6.3],
    [-4, -6.3],
    [-4, 0.33],
    [1.11, 0.33],
    [1.72, 0.94],
    [1.72, 3.49],
    [1, 4.22],
    [-1, 4.22],
    [-1.72, 3.49],
    [-1.72, 2.18],
    [-4, 2.18],
    [-4, 4.7],
    [-2.4, 6.3],
    [2.4, 6.3],
    [4, 4.7],
    [4, -0.25],
    [2.4, -1.85],
    [-1.72, -1.85],
    [-1.72, -4.22],
    [4, -4.22],
  ];
  for (const [pts, x] of [
    [six, -4.65],
    [hole, -4.65],
    [five, 4.65],
  ]) {
    c.beginPath();
    for (let [u, v] of pts) c.lineTo(x + u, v * 1.13);
    c.closePath();
    c.stroke();
  }
  c.restore();
  // Jets leave long interrupted rubber deposits and hotter patches aft
  // of the catapult shoes. Restrict these to the catapult lanes.
  if (!early)
    for (const [x, z, u, v] of cats) {
      c.save();
      c.translate(x, z);
      c.rotate(Math.atan2(u - x, z - v));
      const count = late ? 360 : 260;
      for (let j = 0; j < count; j++) {
        const a = (r() + r() - 1) * 3.1 + (j % 2 ? -1.58 : 1.58),
          d = 4 - r() ** 2 * 83;
        line(
          a,
          d,
          a + r() * 0.3 - 0.15,
          Math.max(-96, d - 3 - r() ** 3 * 79),
          0.06 + r() * 0.24,
          r() < 0.86 ? '#100f0e0e' : '#c5b8aa06',
        );
      }
      const heat = c.createRadialGradient(0, 8, 0, 0, 8, 8.3);
      heat.addColorStop(0, '#1512107e');
      heat.addColorStop(1, '#211e1800');
      fill(-10, -1, 20, 18, heat);
      c.restore();
    }
  for (let i = 0; i < cats.length; i++) {
    let [x, z, u, v] = cats[i];
    c.save();
    c.translate(x, z);
    c.rotate(Math.atan2(u - x, z - v));
    const len = Math.hypot(u - x, v - z);
    fill(-0.7, -len, 1.4, len + 2.5, '#25272a');
    fill(-0.58, -len, 1.16, len + 2, '#979b9a');
    fill(-0.36, -len, 0.72, len + 2, '#696966');
    fill(-0.11, -len, 0.22, len + 2, '#242727');
    for (const s of [-1, 1]) {
      line(s * 0.77, -len, s * 0.77, 3, 0.115, white);
      line(s * 1.18, 0, s * 1.18, 16, 0.115, yellow, [1, 0.22]);
      fill(s * 1.65 - 0.115, -len, 0.23, 14, white);
      for (let q = 0; q < 82; q++) {
        let d = s * (1.26 + r() * 0.94);
        line(d, 1, d + r() * 0.11, -len * r(), 0.17, '#17161229');
      }
    }
    for (let a = -len; a < 0; a += 2) fill(-0.58, a, 1.16, 0.05, '#313538');
    if (i !== 0) {
      fill(-6.3, 12.7, 12.6, 4.8, '#292c2d');
      for (let j = 0; j < 6; j++) fill(-6.23 + 2.08 * j, 12.83, 1.97, 4.53, early ? '#363735' : '#666969');
    }
    for (let d of [-7, 7]) {
      line(d, 12, d, 18, 0.24, red);
      line(d, 12, d, 18, 0.24, white, [0.6, 0.6]);
    }
    c.restore();
  }
  for (const [s, z, e] of lifts) {
    const x = e * s;
    c.beginPath();
    c.moveTo(x, z - 12.5);
    c.lineTo(x - s * 14.4, z - 12.5);
    c.lineTo(x - s * 16.1, z - 9);
    c.lineTo(x - s * 16.1, z + 9);
    c.lineTo(x - s * 14.4, z + 12.5);
    c.lineTo(x, z + 12.5);
    c.closePath();
    c.fillStyle = '#1c253138';
    c.fill();
    c.lineWidth = 0.32;
    c.strokeStyle = '#171d23';
    c.stroke();
    c.lineWidth = 0.1;
    c.strokeStyle = yellow;
    c.stroke();
    for (let j = -11; j < 12; j += 2.6) line(x, z + j, x - s * 14.3, z + j, 0.08, '#19202866');
    for (let i = 1; i < 15; i += 0.88)
      for (let p of [-1, 1]) line(x - s * i, z + 12.97 * p, x - s * i - 0.4, z + 12.74 * p, 0.16, white);
  }
  for (const [x, z] of anchors) {
    // The casting itself takes over at close range.
    c.beginPath();
    c.arc(x, z, 0.127, 0, Math.PI * 2);
    c.fillStyle = '#181715ee';
    c.fill();
    c.strokeStyle = '#817c6dcb';
    c.lineWidth = 0.021;
    c.stroke();
    for (let j = 0; j < 5; j++)
      line(x, z, x + 0.11 * Math.sin(j * Math.PI * 0.4), z + 0.11 * Math.cos(j * Math.PI * 0.4), 0.024, '#9e988c');
  }
  const pixels = c.getImageData(0, 0, w, h),
    data = pixels.data;
  for (let j = 0; j < data.length; j += 4) {
    const d = (r() - 0.5) * 5.4;
    data[j] += d;
    data[j + 1] += d;
    data[j + 2] += d;
  }
  c.putImageData(pixels, 0, 0);
  return map(c, 12);
}

function deckLights(group, outline) {
  const edge = (z, s) => limitAt(z, s, outline);
  const loc = [],
    cols = [];
  const push = (x, y, z, color) => {
    if (x < edge(z, -1) || x > edge(z, 1)) return;
    loc.push(x, y, z);
    cols.push(...new T.Color(color).toArray());
  };
  for (let i = -167.2; i < 162; i += 4.6)
    for (let s of [-1, 1]) push(edge(i, s) - s * 0.35, H + 0.14, i, 0x5cb2ff);
  for (let i = waistZ + 2; i < 162; i += 3.04) {
    for (let s of [-1, 1]) push(lane(i) + s * landingHalf, H + 0.105, i, 0xffc076);
    push(lane(i), H + 0.112, i, i > 136 ? 0xff5734 : 0xc8ee70);
  }
  for (let [x, z, u, v] of cats)
    for (let j = 0; j < 25; j++) push(mix(x, u, j / 25), H + 0.15, mix(z, v, j / 25), 0x74d5ff);
  for (let j = 0; j < 11; j++) push(-13 + j * 2.65, H + 0.15, 161.94, 0xff3827);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(loc, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { level: { value: 0 } },
      vertexShader: `
    varying vec3 tint;
    void main(){tint=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(850./-p.z,6.,48.);}`,
      fragmentShader: `
    varying vec3 tint;uniform float level;
    void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(pow(tint,vec3(.65)),level*(2.6*exp(-70.*d*d)+.64*exp(-5.*d*d)));}`,
    }),
  );
  group.add(points);
  return points;
}
// NAVEDTRA 14310, fig. 3-31. Model a six-strand pendant. The
// construction assigned to each era and the twist pitch are estimates.
function pendant(year) {
  const radius = ((year === 2012 ? 1.4375 : 1.375) * 0.0254) / 2;
  const m = new T.MeshStandardMaterial({ color: 0x595750, roughness: 0.48, metalness: 0.69 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pendantP;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      pendantP=position;
      pendantP.y*=length(modelMatrix[1].xyz);
    `,
      );
    shader.fragmentShader =
      'varying vec3 pendantP;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      // Counter-wound highlights on the smaller wires. Use a continuous
      // radial derivative to avoid aliasing at the atan discontinuity.
      vec2 radial=normalize(pendantP.xz);
      float phi=atan(radial.y,radial.x);
      float twist=phi*6.-pendantP.y*141.37;
      float strand=pow(.5+.5*cos(twist),.39);
      float wire=sin(phi*72.-pendantP.y*2180.+.41*sin(twist));
      float mm=1000.*length(fwidth(pendantP));
      float fine=1.-smoothstep(.46,2.78,mm);
      float visible=1.-smoothstep(4.,17.,mm);
      float polish=.52+.19*sin(43.*pendantP.y)+.13*cos(94.2*pendantP.y);
      diffuseColor.rgb*=mix(.81,.29+.89*strand+.145*wire*fine,visible)*(.87+.23*polish);
      roughnessFactor=clamp(.56-.19*polish-.084*strand+.21*fine*wire,.23,.83);
      vec3 screenX=dFdx(-vViewPosition),screenY=dFdy(-vViewPosition);
      vec3 u=cross(screenY,normal),v=cross(normal,screenX);
      float det=dot(u,screenX);
      float relief=.00142*strand+.000073*wire*fine;
      vec3 ridge=sign(det)*(dFdx(relief)*u+dFdy(relief)*v)/max(1.e-10,abs(det));
      normal=normalize(normal-visible*clamp(ridge,-.56,.56));
    `,
      );
  };
  const wire = mesh(new T.CylinderGeometry(radius, radius, 1, 48), m);
  wire.name = 'Cross-deck pendant';
  wire.castShadow = wire.receiveShadow = true;
  return wire;
}
export function deck(year) {
  const outline = limits(year);
  const group = new T.Group();
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++)
    g.attributes.uv.setXY(i, 0.5 + (pos.getX(i) + 6) / 84, 0.5 - (pos.getZ(i) + 4) / 336);
  const surface = mesh(g, deckFinish(nonskid(year, outline), year), 0, H, 0);
  surface.receiveShadow = true;
  group.add(surface);
  const hardware = flightDeckHardware(group),
    focusSockets = sockets(group);
  const cable = [];
  const wire = pendant(year);
  for (let z of wires) {
    for (const s of [-1, 1]) {
      const end = new V(lane(z) + 15 * s, H + 0.112, z - 15 * s * slope);
      const part = wire.clone();
      group.add(part);
      const update = (hook) => {
        const mid = hook || new V(lane(z), H + 0.106, z);
        part.position.copy(mid).lerp(end, 0.5);
        const dir = end.clone().sub(mid);
        part.scale.y = dir.length();
        part.quaternion.setFromUnitVectors(new V(0, 1, 0), dir.normalize());
      };
      update();
      cable.push({ z, update });
    }
  }
  const lights = deckLights(group, outline),
    optical = landingAid(group, year, outline);
  return {
    group,
    surface,
    focusSockets,
    optical,
    update(night, deflect, hook, wireZ, op, jet, year, scale) {
      optical.light(op);
      lights.visible = night > 0.001;
      lights.material.uniforms.level.value = night;
      hardware.raise(deflect);
      hardware.slide(op, jet, year, scale);
      for (const c of cable) c.update(c.z === wireZ ? hook : null);
    },
  };
}
