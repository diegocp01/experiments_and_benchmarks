// Optical reference on the port catwalk. Hardware proportions and
// station are reconstructed. This is a visual cue in a scripted approach.
import * as T from 'three';
import { Batch } from './kit.js';
import { H, slope, edge } from './plan.js';

export function landingAid(parent, year, outline) {
  const aid = new T.Group(),
    modern = year === 2012,
    n = modern ? 12 : 5;
  aid.name = modern ? 'IFLOLS' : 'FLOLS';
  const z = 54;
  aid.position.set(edge(z, -1, outline) - 1.14, H + 1.42, z);
  aid.rotation.y = Math.atan(slope);
  parent.add(aid);
  const frame = new Batch(),
    metal = 0x727c80,
    trim = 0x292c2a,
    hi = 0xa6aaa6;
  frame.box(metal, 0.18, -1.83, 0, 3.24, 0.21, 1.62);
  frame.box(0x545756, 0.18, -1.711, 0, 3.25, 0.03, 1.64);
  for (const sign of [-1, 1]) {
    frame.rod(metal, 0.088, [1.72, -3.9, sign * 0.62], [-1.28, -1.89, sign * 0.62]);
    frame.rod(hi, 0.059, [1.64, -3.19, sign * 0.62], [0.16, -1.89, sign * 0.62]);
    frame.rod(trim, 0.045, [sign * 0.31, -1.51, -0.12], [sign * 1.82, -0.079, -0.18]);
    frame.box(metal, sign * 0.38, -0.88, -0.16, 0.108, 1.53, 0.29);
    frame.box(0x222523, sign * 1.73, 0, -0.145, 2.58, 0.316, 0.3);
    frame.box(0x090e12, sign * 1.73, 0, 0.019, 2.57, 0.244, 0.035);
    frame.box(trim, sign * 0.33, 0, -0.02, 0.194, 1.79, 0.294);
    for (const v of [-1, 1]) frame.box(hi, sign * 1.73, v * 0.159, -0.077, 2.61, 0.018, 0.416);
  }
  frame.box(metal, 0, 0, -0.12, 0.478, 2.06, 0.62);
  frame.box(trim, 0, 0, 0.202, 0.436, 2.01, 0.057);
  frame.box(hi, 0, 1.059, 0.04, 0.56, 0.056, 0.83);
  frame.box(metal, 0, -1.57, -0.102, 0.96, 0.265, 0.819);
  const lamps = [],
    off = new T.Color(0x262721);
  const ring = new T.TorusGeometry(0.075, 0.012, 8, 24);
  const cellHeight = 1.86 / n;
  const led = (x, y, color, kind, rect = false) => {
    if (!rect) frame.part(ring, metal, x, y, 0.16, 1, 1, 1);
    lamps.push({ x, y, z: rect ? 0.254 : 0.162, kind, color: new T.Color(color), rect });
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) led(side * (0.685 + i * 0.428), 0, 0x16ff65, 'datum');
    for (let i = -2; i <= 2; i++) led(side * 0.325, i * 0.337, 0xff1811, 'wave');
    for (let i = 0; i < 2; i++) led(side * (0.113 + i * 0.201), 1.247, 0x15ff72, 'cut');
  }
  frame.box(trim, 0, 1.24, 0.061, 0.94, 0.214, 0.173);
  for (let k = 0; k < n; k++) {
    const y = (k - (n - 1) * 0.5) * cellHeight;
    frame.box(0x161e21, 0, y, 0.233, 0.384, cellHeight - 0.007, 0.029);
    led(0, y, 0xffab23, 'lens', true);
  }
  // A pilot sees one virtual image across the lens stack, even at a cell boundary.
  lamps.push({ x: 0, y: 0, z: 0.315, kind: 'source', color: new T.Color(0xff9506), rect: false });
  frame.finish(aid);
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(1, 16, 10), new T.MeshBasicMaterial(), lamps.length);
  const glow = new T.BufferGeometry(),
    pos = [],
    colors = new T.BufferAttribute(new Float32Array(lamps.length * 3), 3);
  const m = new T.Matrix4(),
    tint = new T.Color();
  lamps.forEach(({ x, y, z, rect, kind }, i) => {
    const size =
      kind === 'source' ? [0.128, 0.118, 0.024] : rect ? [0.158, cellHeight * 0.47, 0.026] : [0.068, 0.068, 0.042];
    bulbs.setMatrixAt(i, m.makeScale(...size).setPosition(x, y, z));
    pos.push(x, y, z + 0.052);
  });
  glow.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  glow.setAttribute('color', colors);
  const halos = new T.Points(
    glow,
    new T.ShaderMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 rgb;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       vec3 front=normalize(modelViewMatrix[2].xyz);
       float along=dot(normalize(-p.xyz),front);
       rgb=color*smoothstep(.36,.78,along);
       gl_Position=projectionMatrix*p;
       gl_PointSize=clamp(1190./max(1.,-p.z),7.,110.);
     }`,
      fragmentShader: `varying vec3 rgb;void main(){vec2 p=2.*gl_PointCoord-1.;float r=dot(p,p);
      gl_FragColor=vec4(rgb,.82*exp(-8.*r)+1.6*exp(-77.*r));}`,
    }),
  );
  aid.add(bulbs, halos);
  let last = '';
  function light(op) {
    const active = op?.mode === 'trap' && op.elapsed < 10.9;
    const abort = active && op.waveoff;
    const flash = abort && Math.cos((op.elapsed - 8.48) * Math.PI * 5) > 0;
    const key = [active, abort, flash].join('/');
    if (key === last) return;
    last = key;
    aid.userData.aspect = abort ? 'wave-off' : active ? 'on glidepath' : 'standby';
    for (const [i, l] of lamps.entries()) {
      // The simulated final follows a fixed vertical path. Manual control is
      // lateral. An off-centre approach calls a wave-off, not a low ball.
      const on = l.kind === 'wave' ? flash : l.kind === 'datum' ? active : l.kind === 'source' && active && !abort;
      if (l.kind === 'source') {
        bulbs.setMatrixAt(
          i,
          m.makeScale(on ? 0.128 : 0, on ? 0.118 : 0, on ? 0.024 : 0).setPosition(l.x, l.y, l.z),
        );
        bulbs.instanceMatrix.needsUpdate = true;
      }
      if (on) tint.copy(l.color).multiplyScalar(l.kind === 'source' ? 4.1 : 2.27);
      else tint.copy(l.color).multiplyScalar(0.041).add(off);
      bulbs.setColorAt(i, tint);
      if (on) colors.setXYZ(i, tint.r, tint.g, tint.b);
      else colors.setXYZ(i, 0, 0, 0);
    }
    bulbs.instanceColor.needsUpdate = colors.needsUpdate = true;
  }
  light(null);
  return { light, aid };
}
