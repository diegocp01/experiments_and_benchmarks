// Atmosphere and motion: procedural cloud layer lit from the sun, birds, drifting dust motes and tire smoke.
import * as THREE from 'three';
import { tex, rng, V } from './util.js';
import * as TX from './textures.js';

export function clouds(scene, sunDir) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir }, uBright: { value: 2.2 } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float uTime, uBright; uniform vec3 uSun; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
      void main(){
        vec2 p = vW.xz * 0.00042 + vec2(uTime * 0.0035, uTime * 0.0012);
        float d = fbm(p), base = fbm(p * 0.35 + 3.1);
        float cov = smoothstep(0.5, 0.78, d * 0.75 + base * 0.45);
        float d2 = fbm(p + normalize(uSun.xz + 1e-4) * 0.035);
        float shade = clamp(0.55 + (d - d2) * 4.0, 0.25, 1.0);
        vec3 col = mix(vec3(0.55, 0.6, 0.68), vec3(1.0, 0.97, 0.92), shade) * uBright;
        float dist = length(vW.xz - cameraPosition.xz);
        float fade = 1.0 - smoothstep(2600.0, 7500.0, dist);
        col = mix(col, vec3(0.75, 0.82, 0.9) * uBright * 0.75, smoothstep(1500.0, 7000.0, dist));
        gl_FragColor = vec4(col, cov * fade * 0.92);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), mat); m.rotation.x = Math.PI / 2; m.position.y = 760; m.renderOrder = -10; m.frustumCulled = false; m.userData.noAO = true; m.userData.dynamic = true;
  scene.add(m);
  return t => { mat.uniforms.uTime.value = t; };
}

export function birds(scene) {
  const g = new THREE.Group(); g.userData.dynamic = true; g.userData.noAO = true; scene.add(g);
  const mat = new THREE.MeshBasicMaterial({ color: 0x1b1d20, side: THREE.DoubleSide });
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.7, 0.05, 0.02], 3)); wing.computeVertexNormals();
  const r = rng(55), list = [];
  for (let i = 0; i < 11; i++) {
    const b = new THREE.Group(); g.add(b);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.42), mat); b.add(body);
    const L = new THREE.Mesh(wing, mat), R = new THREE.Mesh(wing, mat); R.scale.x = -1; b.add(L, R);
    b.scale.setScalar(0.9 + r() * 0.4);
    list.push({ b, L, R, c: V(-6 + r() * 26, 32 + r() * 30, -40 - r() * 90), rad: 10 + r() * 22, sp: (0.12 + r() * 0.1) * (r() < 0.5 ? 1 : -1), ph: r() * 6.28, fl: 7 + r() * 4 });
  }
  return t => {
    for (const o of list) {
      const a = o.ph + t * o.sp, x = o.c.x + Math.cos(a) * o.rad, z = o.c.z + Math.sin(a) * o.rad * 0.6, y = o.c.y + Math.sin(a * 2.3) * 2;
      o.b.position.set(x, y, z); o.b.rotation.y = -a + (o.sp > 0 ? 0 : Math.PI); o.b.rotation.z = Math.sin(a) * 0.2;
      const f = Math.sin(t * o.fl + o.ph) * 0.55 * (0.6 + 0.4 * Math.max(0, Math.sin(t * 0.7 + o.ph))); o.L.rotation.z = f; o.R.rotation.z = -f;
    }
  };
}

export function dust(scene) {
  const n = 1400, r = rng(91), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = -6 + r() * 26; pos[i * 3 + 1] = 0.3 + r() * 9; pos[i * 3 + 2] = -40 + r() * 56; seed[i] = r() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMap: { value: tex(TX.dotSprite(), 1, 1, false, false) }, uScale: { value: innerHeight * 0.5 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uTime, uScale; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uTime * 0.13 + seed) * 0.6, sin(uTime * 0.09 + seed * 1.7) * 0.4, cos(uTime * 0.11 + seed * 0.7) * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uScale * 0.012 / -mv.z; vA = smoothstep(30.0, 4.0, -mv.z) * (0.5 + 0.5 * sin(uTime * 0.7 + seed * 3.0)); }`,
    fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA * 0.16; gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * a, a); }',
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.userData.dynamic = true; scene.add(pts);
  return t => { mat.uniforms.uTime.value = t; };
}

// short-lived smoke puffs from a spinning rear tire
export function tireSmoke(scene, n = 96) {
  // burnout smoke: soft sprites shed behind the rear tyres, swelling and drifting downwind as they fade.
  // emitters: [{ p: Vector3, w: weight }] (one per smoking bike, weight ~ how hard the tyre is spinning)
  const map = tex(TX.smokeSprite(), 1, 1, true, false), list = [];
  let r = rng(7);
  for (let i = 0; i < n; i++) { const m = new THREE.SpriteMaterial({ map, color: 0xd9d5cc, transparent: true, depthWrite: false, opacity: 0 }); const s = new THREE.Sprite(m); s.visible = false; s.userData.dynamic = true; scene.add(s); list.push({ s, age: 99, life: 1, v: V(), a: 0.3 }); }
  let k = 0; const acc = [];
  const f = (dt, emitters = [], rate = 14) => {
    emitters.forEach((e, j) => {
      acc[j] = (acc[j] || 0) + dt * rate * (e.w ?? 1);
      while (acc[j] > 1) { acc[j] -= 1; const p = list[k++ % list.length]; p.age = 0; p.life = 1.8 + r() * 1.6; p.a = 0.2 + r() * 0.14; p.s.position.copy(e.p).add(V((r() - 0.5) * 0.25, 0.04, (r() - 0.5) * 0.25)); p.v.set(0.3 + r() * 0.45, 0.18 + r() * 0.3, (r() - 0.5) * 0.5); p.s.material.rotation = r() * 6; p.s.visible = true; }
    });
    for (const p of list) {
      if (p.age > p.life) { p.s.visible = false; continue; }
      p.age += dt; const t = p.age / p.life;
      p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 0.6); p.v.y += dt * 0.06;
      p.s.scale.setScalar(0.45 + t * 2.4); p.s.material.opacity = p.a * Math.sin(Math.PI * Math.min(1, t * 1.3)) * (1 - t);
    }
  };
  f.clear = () => { k = 0; r = rng(7); for (const p of list) { p.age = 99; p.s.visible = false; } acc.length = 0; };
  return f;
}
