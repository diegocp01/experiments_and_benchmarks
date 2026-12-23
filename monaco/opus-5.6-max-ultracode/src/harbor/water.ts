// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, Loop, If, Break, vec2, vec3, vec4, float, uniform, texture, positionWorld, cameraPosition, equirectUV, normalize, length, dot, max, min, mix, clamp, smoothstep, exp, pow, sqrt, reflect, interleavedGradientNoise, screenCoordinate, step, renderGroup, fract, sin, abs } from 'three/tsl';

export const FIELD = { x0: -420, z0: -560, size: 1280, n: 1024 };
const PI = Math.PI;

/** periodic wave tile: r,g = slope (signed), b = slope squared, a = height; all filtered by mip maps, so distant water keeps its roughness instead of shimmering */
function waveTile(seed: number, kmin: number, kmax: number, count: number, spread: number) {
  const N = 256, sx = new Float32Array(N * N), sz = new Float32Array(N * N), h = new Float32Array(N * N), S = new Float32Array(N), C = new Float32Array(N); for (let i = 0; i < N; i++) { S[i] = Math.sin(i / N * 2 * PI); C[i] = Math.cos(i / N * 2 * PI); }
  let q = seed; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let w = 0; w < count; w++) { const k = kmin * Math.pow(kmax / kmin, (w + rnd()) / count), a = (rnd() + rnd() - 1) * spread, kx = Math.round(k * Math.cos(a)), kz = Math.round(k * Math.sin(a)); if (!kx && !kz) continue; const K = Math.hypot(kx, kz), am = Math.pow(K, -1.75) * (.6 + .8 * rnd()), ph = (rnd() * N) | 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (((kx * x + kz * y + ph) % N) + N) % N, o = y * N + x; h[o] += am * S[i]; sx[o] += am * kx * C[i]; sz[o] += am * kz * C[i]; } }
  let v = 0, vh = 0; for (let i = 0; i < N * N; i++) { v += sx[i] * sx[i] + sz[i] * sz[i]; vh += h[i] * h[i]; } const s = 1 / Math.sqrt(v / (N * N)), t = 1 / Math.sqrt(vh / (N * N)); const d = new Uint8Array(N * N * 4), b8 = (f: number) => Math.max(0, Math.min(255, Math.round(f * 255)));
  for (let i = 0; i < N * N; i++) { const a = sx[i] * s, b = sz[i] * s; d[i * 4] = b8(a / 8 + .5); d[i * 4 + 1] = b8(b / 8 + .5); d[i * 4 + 2] = b8((a * a + b * b) / 12); d[i * 4 + 3] = b8(h[i] * t / 8 + .5); }
  const T = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 8; T.colorSpace = THREE.NoColorSpace; T.needsUpdate = true; return T;
}

/** The sea from the quay walls to the horizon. */
export class Water {
  mesh!: THREE.Mesh; uTime = uniform(0).setGroup(renderGroup); field!: THREE.DataTexture; shore!: THREE.DataTexture; private f8!: Uint8Array;
  async load(ctx) {
    const buf = new Uint8Array(await ctx.assets.bin('assets/harbor/field.bin')), n = FIELD.n, L = n * n * 4; this.f8 = buf.slice(0, L);
    const mk = (d) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }; this.field = mk(this.f8); this.shore = mk(buf.slice(L, L * 2));
    this.mesh = new THREE.Mesh(this.geometry(), this.material(ctx)); this.mesh.name = 'sea'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.renderOrder = 30; this.mesh.matrixAutoUpdate = false; return this;
  }
  /** draw a boat into the reflection height field (world metres, sRGB hull colour) */
  stamp(x: number, z: number, yaw: number, len: number, beam: number, top: number, c: [number, number, number]) {
    const { x0, z0, size, n } = FIELD, k = n / size, s = Math.sin(yaw), co = Math.cos(yaw), R = len * .5 + 2, d = this.f8;
    for (let j = Math.max(0, Math.floor((z - R - z0) * k)); j <= Math.min(n - 1, (z + R - z0) * k); j++) for (let i = Math.max(0, Math.floor((x - R - x0) * k)); i <= Math.min(n - 1, (x + R - x0) * k); i++) {
      const wx = x0 + (i + .5) / k - x, wz = z0 + (j + .5) / k - z, u = (wx * s + wz * co) / (len * .5), v = Math.abs(wx * co - wz * s); if (Math.abs(u) > 1.02) continue; const w = beam * .5 * (u > 0 ? Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.4))) : 1) + .35; if (v > w) continue;
      const hull = top * (.30 + .1 * Math.max(0, u)), sup = u > .42 || u < -.9 ? 0 : top * (.9 - .55 * Math.abs(u + .15)) * (v < w * .75 ? 1 : .6), h = Math.max(hull, sup), o = (j * n + i) * 4, q = Math.sqrt(h / 160) * 255; if (q <= d[o]) continue; d[o] = q; d[o + 1] = c[0]; d[o + 2] = c[1]; d[o + 3] = c[2];
    }
    this.field.needsUpdate = true;
  }
  private geometry() {
    const seg = 72, r = [0, 60, 130, 220, 340, 520, 800, 1300, 2200, 4000, 7500, 14000, 26000, 48000], p: number[] = [], I: number[] = []; for (const q of r) for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * PI; p.push(100 + Math.cos(a) * q, 0, 150 + Math.sin(a) * q); }
    for (let j = 0; j < r.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; if (j) I.push(a, a + 1, b); I.push(a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
  }
  private material(ctx) {
    const rip = waveTile(4711, 3, 42, 64, 1.5), chop = waveTile(977, 2, 26, 56, .85), time = this.uTime, env = ctx.light.env, sky = ctx.modules.lighting?.sky, gain = sky ? sky.uGain : float(1), tint = sky ? sky.uTint : vec3(1);
    const sun = uniform(ctx.light.sunDir.clone()), S = ctx.light.sunIntensity, sc = ctx.light.sunColor, Esun = vec3(sc.r * S, sc.g * S, sc.b * S), field = this.field, shore = this.shore;
    const m = new THREE.MeshBasicNodeMaterial(); m.name = 'sea'; m.userData.restless = .55; m.side = THREE.DoubleSide;
    const wave = (T, p, size, ang, vel, amp) => { const c = Math.cos(ang), s = Math.sin(ang), q = vec2(p.x.mul(c).add(p.y.mul(s)), p.y.mul(c).sub(p.x.mul(s))); const t = texture(T, q.div(size).sub(vec2(time.mul(vel / size), 0))), sl = t.xy.sub(.5).mul(8), a = float(amp); return { s: vec2(sl.x.mul(c).sub(sl.y.mul(s)), sl.x.mul(s).add(sl.y.mul(c))).mul(a), v: max(t.z.mul(12).sub(dot(sl, sl)), 0).mul(a).mul(a), h: t.w.sub(.5).mul(8) }; };
    m.colorNode = Fn(() => {
      const P = positionWorld, p = P.xz, W = cameraPosition.sub(P), dist = length(W).toVar(), V = W.div(dist).toVar(), fu = p.sub(vec2(FIELD.x0, FIELD.z0)).div(FIELD.size).toVar();
      const inside = step(abs(fu.x.sub(.5)), .4995).mul(step(abs(fu.y.sub(.5)), .4995)), sh = mix(vec4(1, 0, 0, 0), texture(shore, fu).level(0), inside).toVar(), port = sh.y;
      // wind: slow dark and light patches
      const g1 = texture(chop, p.div(610).add(vec2(time.mul(.0016), time.mul(.0007)))).w, g2 = texture(chop, vec2(p.y, p.x).div(173).sub(vec2(time.mul(.004), 0))).w, gust = smoothstep(.36, .66, g1.mul(.6).add(g2.mul(.4))).toVar(), lee = mix(float(1), smoothstep(0, .22, sh.x).mul(.6).add(.4), port);
      const A = mix(float(.074), float(.04), port).mul(gust.mul(1.05).add(.5)).mul(lee), B = mix(float(.088), float(.024), port).mul(gust.mul(.5).add(.75)).mul(lee), D = mix(float(.036), float(.006), port);
      const L = [wave(rip, p, 3.7, .55, .32, A), wave(rip, p, 6.1, -.75, .45, A), wave(chop, p, 23, .2, 1.3, B), wave(chop, p, 41, -.5, 1.9, B.mul(.8)), wave(chop, p, 310, .9, 5.5, D), wave(chop, p, 497, .45, 7.2, D)];
      const s = vec2(0).toVar(), va = float(.0007).toVar(); for (const l of L) { s.addAssign(l.s); va.addAssign(l.v); }
      // facets that face the eye are the ones we see at a shallow angle (Smith visible slopes)
      const vh = normalize(V.xz), cv = max(V.y, 1e-3), cot = sqrt(max(float(1).sub(cv.mul(cv)), 0)).div(cv), sg = sqrt(va.mul(.5)).toVar(), tilt = va.mul(.5).mul(cot).div(sg.mul(cot).mul(.9).add(1)).toVar();
      const N = normalize(vec3(s.x.negate().add(vh.x.mul(tilt)), 1, s.y.negate().add(vh.y.mul(tilt)))).toVar(), nv = clamp(dot(N, V), .02, 1);
      const F = pow(float(1).sub(nv), float(5).mul(exp(sg.mul(-2.69)))).div(pow(sg, 1.5).mul(22.7).add(1)).mul(.98).add(.02).toVar();
      const R = reflect(V.negate(), N).toVar(); R.y.assign(max(R.y, .012)); R.assign(normalize(R));
      const refl = texture(env, equirectUV(R)).level(0).rgb.mul(gain).mul(tint).toVar();
      // hulls, quays and houses mirrored through a height field, broken up by the same waves
      const rh = length(R.xz), dir = R.xz.div(max(rh, 1e-3)), slope = R.y.div(max(rh, 1e-3)), jit = interleavedGradientNoise(screenCoordinate.xy), hit = float(0).toVar(), hc = vec3(0).toVar(), h0 = float(0).toVar();
      If(inside.greaterThan(.5).and(dist.lessThan(2600)), () => { const t = jit.mul(.8).add(.7).toVar(); Loop(17, () => { const q = fu.add(dir.mul(t.div(FIELD.size))), h = texture(field, q).level(0), H = h.x.mul(h.x).mul(160), y = t.mul(slope); If(H.greaterThan(y).and(H.greaterThan(.35)), () => { hit.assign(smoothstep(0, .12, H.sub(y).div(H)).mul(.94)); const lvl = y.div(H); h0.assign(h.w); hc.assign(pow(h.yzw, vec3(2.2)).mul(mix(float(1), float(.45), smoothstep(.34, .4, lvl).mul(smoothstep(.62, .55, lvl)).mul(step(H, 30))))); Break(); }); t.mulAssign(1.46); }); });
      const face = max(dot(dir.negate(), sun.xz), 0), lit = Esun.mul(face.mul(.85).add(.12)).add(vec3(.95, 1.12, 1.45)).div(PI); refl.assign(mix(refl.mul(vec3(.72, .79, .88)), hc.mul(lit).mul(mix(float(.40), float(.85), step(.72, h0))), hit)); 
      // light coming back out of the water: cobalt offshore, blue-green in port, turquoise where the bottom is near
      const sun1 = max(sun.y, 0), Ed = Esun.mul(sun1).add(vec3(1.0, 1.25, 1.7)), ca = texture(rip, p.div(9.7).add(s.mul(1.5)).add(vec2(time.mul(.03), time.mul(.021)))).w, cb = texture(rip, vec2(p.y, p.x).div(7.3).sub(vec2(time.mul(.027), time.mul(-.018)))).w, cau = pow(clamp(float(1).sub(abs(ca.add(cb).sub(1)).mul(3.2)), 0, 1), 3);
      const deep = mix(vec3(.0014, .0082, .0225), vec3(.0011, .0085, .0145), port), shal = vec3(.0062, .0345, .0355).mul(cau.mul(.9).add(.7)), k = sh.z.mul(mix(float(1), float(.62), port)); const up = mix(deep, shal, clamp(k, 0, 1)).mul(Ed).mul(gust.mul(.18).add(.91));
      const kt = float(1).sub(F), col = up.mul(kt).add(refl.mul(F)).toVar();
      // sun glitter: slope distribution of what the pixel cannot resolve
      const H = normalize(V.add(sun)), hs = vec2(H.x, H.z).div(max(H.y, .05)).negate().sub(s), w2 = va.mul(1.0).add(.0009), pd = exp(dot(hs, hs).div(w2).negate()).div(w2.mul(PI)), fh = pow(float(1).sub(max(dot(V, H), 0)), 5).mul(.98).add(.02), hy2 = H.y.mul(H.y);
      col.addAssign(Esun.mul(min(pd.mul(fh).div(max(cv, .06).mul(4).mul(hy2).mul(hy2)), 14))); return vec4(col, 1);
    })(); return m;
  }
  update(t: number) { this.uTime.value = t; }
}
