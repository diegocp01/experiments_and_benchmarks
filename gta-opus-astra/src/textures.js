// Procedural material textures (albedo / roughness / normal), all generated on canvas at load.
import { rng, canvas, fbm, normalFromHeight, paintPixels, canvasHeight, lerp, clamp } from './util.js';

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// A 4.04 m patch of weathered asphalt. Load the three registered maps together so
// sun glints, the exposed aggregate and roughness stay in the same places.
export async function loadPavement() {
  const read = async name => {
    const im = new Image();
    im.src = new URL('../assets/pavement/' + name + '.webp', import.meta.url);
    await im.decode();
    return im;
  };
  try {
    const [map, normal, rough] = await Promise.all(['albedo', 'normal', 'roughness'].map(read));
    cache.set('asphalt', { map, normal, rough });
  } catch (error) {
    console.warn('Pavement scan unavailable, using procedural aggregate.', error);
  }
}

function stamp(S, arrs, cx, cy, rad, fn) {
  const R = Math.ceil(rad);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d2 = (dx * dx + dy * dy) / (rad * rad); if (d2 > 1) continue;
    fn(((cy + dy + S) % S) * S + ((cx + dx + S) % S), 1 - d2);
  }
}

// ---------------------------------------------------------------- asphalt
export const asphalt = () => memo('asphalt', () => {
  const S = 1024, N = S * S, r = rng(5);
  const low = fbm(S, 4, 5, 11), mid = fbm(S, 24, 3, 14), hi = fbm(S, 128, 2, 12, 0.6), patch = fbm(S, 3, 3, 13);
  const h = new Float32Array(N), c = new Float32Array(N), ro = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    h[i] = hi[i] * 0.55 + mid[i] * 0.25;
    let g = 0.325 + (low[i] - 0.5) * 0.11 + (mid[i] - 0.5) * 0.07 + (hi[i] - 0.5) * 0.1;   // sun-bleached Miami asphalt
    if (patch[i] > 0.64) g -= 0.045; else if (patch[i] < 0.3) g += 0.035;
    c[i] = g; ro[i] = 0.9 + (hi[i] - 0.5) * 0.12;
  }
  for (let k = 0; k < 42000; k++) { // exposed aggregate: worn stones a little lighter or darker than the binder
    const light = r() < 0.6, tone = light ? 0.37 + r() * 0.13 : 0.19 + r() * 0.06;
    stamp(S, null, r() * S | 0, r() * S | 0, 0.8 + r() * 2.0, (i, w) => { c[i] = lerp(c[i], tone, w * 0.65); h[i] += w * 0.3; ro[i] = Math.min(ro[i], 0.7 + (1 - w) * 0.2); });
  }
  for (let k = 0; k < 5000; k++) { const i = (r() * N) | 0; c[i] *= 0.75; h[i] -= 0.3; }
  return {
    map: paintPixels(S, S, (i, o) => { const g = c[i]; o[0] = g; o[1] = g * 0.985; o[2] = g * 0.97; }),
    rough: paintPixels(S, S, (i, o) => { o[0] = o[1] = o[2] = ro[i]; }),
    normal: normalFromHeight(h, S, S, 1.4),
  };
});

// ---------------------------------------------------------------- concrete
export const concrete = () => memo('concrete', () => {
  const S = 1024, N = S * S, r = rng(21);
  const low = fbm(S, 4, 5, 21), mid = fbm(S, 16, 3, 25), hi = fbm(S, 96, 2, 22, 0.6), blot = fbm(S, 6, 4, 24);
  const h = new Float32Array(N), c = new Float32Array(N), ro = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    h[i] = hi[i] * 0.5 + mid[i] * 0.3;
    let g = 0.66 + (low[i] - 0.5) * 0.16 + (mid[i] - 0.5) * 0.08 + (hi[i] - 0.5) * 0.07;
    if (blot[i] > 0.62) g -= (blot[i] - 0.62) * 0.55;
    c[i] = g; ro[i] = 0.86 + (hi[i] - 0.5) * 0.1;
  }
  // bug holes (air pockets against the formwork): sparse, mostly pin-sized, gathered in patches; an even field of
  // equal pits read as bubble wrap up close
  for (let k = 0; k < 6000; k++) {
    const x = r() * S | 0, y = r() * S | 0;
    if (mid[y * S + x] < 0.5 + r() * 0.25) continue;
    const s = 0.45 + Math.pow(r(), 3) * 1.6;
    stamp(S, null, x, y, s, (i, w) => { c[i] *= lerp(1, 0.84, w); h[i] -= w * (0.12 + 0.1 * s); });
  }
  const map = paintPixels(S, S, (i, o) => { const g = c[i]; o[0] = g; o[1] = g * 0.975; o[2] = g * 0.94; });
  const ctx = map.getContext('2d');
  for (let i = 0; i < 150; i++) {
    const x = r() * S, w = 2 + r() * 12, len = 60 + r() * 420, y0 = r() * S, a = 0.06 + r() * 0.14;
    for (const yy of [y0, y0 - S]) {
      const gr = ctx.createLinearGradient(0, yy, 0, yy + len);
      gr.addColorStop(0, `rgba(48,42,34,${a})`); gr.addColorStop(1, 'rgba(48,42,34,0)');
      ctx.fillStyle = gr; ctx.fillRect(x, yy, w, len);
    }
  }
  return { map, rough: paintPixels(S, S, (i, o) => { o[0] = o[1] = o[2] = ro[i]; }), normal: normalFromHeight(h, S, S, 1.1), h };
});

// ---------------------------------------------------------------- sidewalk slabs (2x2 slabs per tile)
export const sidewalk = () => memo('sidewalk', () => {
  const base = concrete(), S = 1024, r = rng(29);
  const c = canvas(S, S), ctx = c.getContext('2d');
  ctx.drawImage(base.map, 0, 0);
  ctx.fillStyle = 'rgba(250,245,235,0.10)'; ctx.fillRect(0, 0, S, S);
  for (let sx = 0; sx < 2; sx++) for (let sy = 0; sy < 2; sy++) { ctx.fillStyle = r() > 0.5 ? `rgba(255,250,240,${r() * 0.07})` : `rgba(60,55,50,${r() * 0.07})`; ctx.fillRect(sx * 512, sy * 512, 512, 512); }
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(25,22,20,${0.25 + r() * 0.3})`; ctx.beginPath(); ctx.arc(r() * S, r() * S, 2 + r() * 4, 0, 7); ctx.fill(); } // gum
  for (let i = 0; i < 14; i++) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(40,32,24,.22)'); g.addColorStop(1, 'rgba(40,32,24,0)'); ctx.save(); ctx.translate(r() * S, r() * S); ctx.scale(20 + r() * 60, 12 + r() * 40); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore(); }
  const h = base.h.slice();
  const groove = (i, x, y) => { const dx = Math.min(x % 512, 512 - (x % 512)), dy = Math.min(y % 512, 512 - (y % 512)), d = Math.min(dx, dy); if (d < 4) h[i] -= (4 - d) * 0.35; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) groove(y * S + x, x, y);
  ctx.strokeStyle = 'rgba(30,26,22,0.8)'; ctx.lineWidth = 4;
  for (const p of [0, 512, 1024]) { ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke(); ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke(); }
  // hairline cracks
  ctx.strokeStyle = 'rgba(30,26,22,0.55)'; ctx.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) { let x = r() * S, y = r() * S; ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 30; s++) { x += (r() - 0.5) * 18; y += 6 + r() * 6; ctx.lineTo(x, y); } ctx.stroke(); }
  return { map: c, normal: normalFromHeight(h, S, S, 1.4) };
});

// ---------------------------------------------------------------- stucco (tinted by material color)
export const stucco = () => memo('stucco', () => {
  const S = 512, N = S * S;
  const a = fbm(S, 64, 3, 31, 0.55), b = fbm(S, 12, 3, 32), c = fbm(S, 4, 3, 33);
  const h = new Float32Array(N); for (let i = 0; i < N; i++) h[i] = a[i] * 0.7 + b[i] * 0.3;
  return {
    map: paintPixels(S, S, (i, o) => { const g = 0.86 + (c[i] - 0.5) * 0.16 + (a[i] - 0.5) * 0.06; o[0] = g; o[1] = g * 0.985; o[2] = g * 0.965; }),
    normal: normalFromHeight(h, S, S, 2.2),
  };
});

// ---------------------------------------------------------------- weathered pole wood
export const wood = () => memo('wood', () => {
  const W = 256, H = 1024, N = W * H, r = rng(41);
  const grain = fbm(W, 64, 3, 42, 0.5, H, 4), blot = fbm(W, 4, 3, 43, 0.5, H, 16);
  const h = new Float32Array(N), c = new Float32Array(N);
  for (let i = 0; i < N; i++) { h[i] = grain[i]; c[i] = 0.72 + (grain[i] - 0.5) * 0.5 - (blot[i] > 0.6 ? (blot[i] - 0.6) * 0.8 : 0); }
  for (let k = 0; k < 30; k++) { // checks / cracks
    const x = r() * W | 0, y0 = r() * H | 0, len = 100 + r() * 500;
    for (let y = 0; y < len; y++) { const yy = (y0 + y) % H, xx = (x + Math.round(Math.sin(y * 0.02) * 2) + W) % W; h[yy * W + xx] -= 0.8; c[yy * W + xx] *= 0.45; }
  }
  return { map: paintPixels(W, H, (i, o) => { const g = c[i]; o[0] = 0.46 * g; o[1] = 0.40 * g; o[2] = 0.33 * g; }), normal: normalFromHeight(h, W, H, 3) };
});

// ---------------------------------------------------------------- palm bark (leaf-scar rings)
export const palmBark = () => memo('bark', () => {
  const W = 256, H = 512, N = W * H, r = rng(51);
  const n = fbm(W, 32, 3, 52, 0.5, H, 64), m = fbm(W, 8, 2, 53, 0.5, H, 16);
  const h = new Float32Array(N), c = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, yy = y + Math.sin(x / W * Math.PI * 2 * 2 + y * 0.01) * 3;
    const ph = (yy % 16) / 16, ring = Math.exp(-Math.pow((ph - 0.15) * 9, 2));
    h[i] = -ring * 0.9 + n[i] * 0.4; c[i] = 0.62 - ring * 0.28 + (n[i] - 0.5) * 0.2 + (m[i] - 0.5) * 0.15;
  }
  return { map: paintPixels(W, H, (i, o) => { const g = c[i]; o[0] = g * 0.92; o[1] = g * 0.86; o[2] = g * 0.76; }), normal: normalFromHeight(h, W, H, 4) };
});

// ---------------------------------------------------------------- palm frond leaflets (alpha)
export const frond = (dry = false) => memo('frond' + dry, () => {
  const W = 256, H = 1024, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(dry ? 89 : 88);
  for (const side of [-1, 1]) {
    for (let y = H - 24; y > 8; y -= 5 + r() * 3) {
      const t = 1 - y / H; if (r() < 0.07) continue;
      const len = 122 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.05)), 0.6) * (0.82 + r() * 0.3);
      const th = 0.62 + t * 0.4 + (r() - 0.5) * 0.15;
      const dx = side * Math.cos(th) * len, dy = -Math.sin(th) * len;
      const L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, w0 = 3.4;
      const hue = dry ? 35 + r() * 10 : 82 + r() * 22, sat = dry ? 45 : 38 + r() * 22, lig = dry ? 42 + r() * 12 : 20 + r() * 15;
      const g = ctx.createLinearGradient(128, y, 128 + dx, y + dy);
      g.addColorStop(0, `hsl(${hue},${sat}%,${lig * 0.8}%)`); g.addColorStop(0.6, `hsl(${hue},${sat}%,${lig * 1.15}%)`);
      g.addColorStop(1, r() < 0.25 && !dry ? `hsl(45,45%,40%)` : `hsl(${hue},${sat}%,${lig}%)`);
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(128 + nx * w0, y + ny * w0);
      ctx.quadraticCurveTo(128 + dx * 0.5 + nx * w0 * 0.9, y + dy * 0.5 + ny * w0 * 0.9 + 4, 128 + dx, y + dy + 6);
      ctx.quadraticCurveTo(128 + dx * 0.5 - nx * w0 * 0.9, y + dy * 0.5 - ny * w0 * 0.9 + 4, 128 - nx * w0, y - ny * w0);
      ctx.fill();
    }
  }
  const g = ctx.createLinearGradient(0, H, 0, 0); g.addColorStop(0, dry ? '#8a6d43' : '#7a7a3a'); g.addColorStop(1, dry ? '#a0855a' : '#5a6a2a');
  ctx.strokeStyle = g; ctx.lineCap = 'round';
  for (let s = 0; s < 20; s++) { ctx.lineWidth = lerp(9, 2, s / 20); ctx.beginPath(); ctx.moveTo(128, H - s / 20 * H); ctx.lineTo(128, H - (s + 1) / 20 * H); ctx.stroke(); }
  return c;
});

// ---------------------------------------------------------------- grass tuft (alpha)
export const grassTuft = () => memo('grass', () => {
  const S = 256, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(61);
  for (let k = 0; k < 52; k++) {
    const bx = 128 + (r() - 0.5) * 110, hgt = 70 + r() * 175, lean = (r() - 0.5) * 120, w = 4 + r() * 6;
    const dry = r() < 0.22;
    ctx.fillStyle = dry ? `hsl(${42 + r() * 10},${35 + r() * 15}%,${45 + r() * 15}%)` : `hsl(${72 + r() * 35},${35 + r() * 25}%,${22 + r() * 22}%)`;
    ctx.beginPath(); ctx.moveTo(bx - w / 2, S);
    ctx.quadraticCurveTo(bx + lean * 0.3, S - hgt * 0.6, bx + lean, S - hgt);
    ctx.quadraticCurveTo(bx + lean * 0.3 + w * 0.3, S - hgt * 0.6, bx + w / 2, S); ctx.fill();
  }
  return c;
});

// ---------------------------------------------------------------- leaf cluster card (alpha)
export const leafCard = (seed = 71, hue = 105) => memo('leaf' + seed, () => {
  const S = 256, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(seed);
  for (let k = 0; k < 95; k++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * 105, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
    const rx = 10 + r() * 9, ry = 5 + r() * 5, rot = r() * Math.PI, l = 18 + r() * 22;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = `hsl(${hue + (r() - 0.5) * 25},${40 + r() * 22}%,${l}%)`;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `hsla(${hue},50%,${l + 12}%,0.55)`; ctx.beginPath(); ctx.ellipse(0, -ry * 0.3, rx * 0.9, ry * 0.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = `hsla(${hue},30%,${l + 18}%,0.6)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-rx, 0); ctx.lineTo(rx, 0); ctx.stroke();
    ctx.restore();
  }
  return c;
});

// ---------------------------------------------------------------- sprites
export const smokeSprite = () => memo('smoke', () => {
  const S = 128, n = fbm(S, 4, 4, 81, 0.55), c = paintPixels(S, S, (i, o) => {
    const x = (i % S) / S - 0.5, y = Math.floor(i / S) / S - 0.5, d = Math.sqrt(x * x + y * y) * 2;
    o[0] = o[1] = o[2] = 1; o[3] = Math.max(0, 1 - d) ** 1.6 * (0.45 + n[i] * 0.9);
  });
  return c;
});
export const dotSprite = () => memo('dot', () => {
  const S = 32; return paintPixels(S, S, (i, o) => { const x = (i % S) / S - 0.5, y = Math.floor(i / S) / S - 0.5, d = Math.sqrt(x * x + y * y) * 2; o[0] = o[1] = o[2] = 1; o[3] = Math.max(0, 1 - d) ** 2; });
});
export const radialShadow = () => memo('rshadow', () => {
  const S = 128; return paintPixels(S, S, (i, o) => {
    const x = ((i % S) / S - 0.5) * 2, y = (Math.floor(i / S) / S - 0.5) * 2;
    const d = Math.max(Math.abs(x) ** 3 + Math.abs(y) ** 3, 0) ** (1 / 3);
    o[0] = o[1] = o[2] = 0; o[3] = clamp(1 - d, 0, 1) ** 1.7;
  });
});

// ---------------------------------------------------------------- vehicle details
export const flakes = () => memo('flakes', () => { const S = 256, r = rng(91); return paintPixels(S, S, (i, o) => { const a = r() * 6.283, m = r() * 0.4; o[0] = 0.5 + Math.cos(a) * m * 0.5; o[1] = 0.5 + Math.sin(a) * m * 0.5; o[2] = 1; }); });
export const tread = () => memo('tread', () => {
  const W = 1024, H = 128, c = canvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2a2a2a';
  for (let k = 0; k < 64; k++) {
    const x = k * W / 64;
    ctx.beginPath(); ctx.moveTo(x, H * 0.3); ctx.lineTo(x + 6, H * 0.3); ctx.lineTo(x + 14, H * 0.5); ctx.lineTo(x + 6, H * 0.7); ctx.lineTo(x, H * 0.7); ctx.lineTo(x + 8, H * 0.5); ctx.fill();
  }
  ctx.fillRect(0, H * 0.43, W, 3); ctx.fillRect(0, H * 0.56, W, 3);
  return c;
});
export const knobby = () => memo('knob', () => canvas(4, 4));
export const grille = () => memo('grille', () => {
  const W = 512, H = 128, c = canvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#0d0d0d'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#a9a9a9'; for (let y = 14; y < H - 10; y += 13) ctx.fillRect(10, y, W - 20, 4);
  ctx.fillStyle = '#c8c8c8'; for (let x = 10; x < W; x += 56) ctx.fillRect(x, 8, 5, H - 16);
  ctx.strokeStyle = '#e6e6e6'; ctx.lineWidth = 9; ctx.strokeRect(5, 5, W - 10, H - 10);
  return c;
});
export const tailLens = () => memo('tail', () => {
  const W = 256, H = 64, c = canvas(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a0000'); g.addColorStop(0.5, '#c4100a'); g.addColorStop(1, '#4a0000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 6) { ctx.fillStyle = 'rgba(255,120,100,.25)'; ctx.fillRect(x, 0, 2, H); }
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(W / 2 - 2, 0, 4, H); ctx.fillRect(0, H / 2 - 1, W, 2);
  return c;
});
// classic tail lens: deep red with fine horizontal ribs and faint vertical facets (no centre cross)
export const tailLensRib = () => memo('tailRib', () => {
  const W = 256, H = 64, c = canvas(W, H), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3c0000'); g.addColorStop(0.5, '#9a0c08'); g.addColorStop(1, '#300000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let y = 2; y < H; y += 5) { ctx.fillStyle = 'rgba(255,110,90,.16)'; ctx.fillRect(0, y, W, 1.5); }
  for (let x = 0; x < W; x += 16) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x, 0, 1, H); }
  return c;
});
// tail-lamp optics behind the outer lens: rows of small pillow facets on a chrome reflector. Colour (the facets catch light
// at their crowns and fall dark at their seams) and height (pillows, for the normal map) share one cell grid. Cells are
// sized for a ~0.3 x 0.15 m lamp face (8 mm facets).
const PILLOW = { W: 512, H: 128, cw: 14, ch: 7 };
export const tailPillowHeight = () => memo('tailPillowH', () => {
  const { W, H, cw, ch } = PILLOW, h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / ch), xo = x + (row % 2) * cw / 2, u = (xo % cw) / cw, v = (y % ch) / ch;
    h[y * W + x] = Math.sin(Math.PI * u) ** 0.6 * Math.sin(Math.PI * v) ** 0.6;
  }
  return h;
});
export const tailPillows = (base = ['#3a0000', '#a00e08', '#2c0000']) => memo('tailPillows' + base.join(), () => {
  const { W, H, cw, ch } = PILLOW, c = canvas(W, H), ctx = c.getContext('2d'), hh = tailPillowHeight();
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, base[0]); g.addColorStop(0.5, base[1]); g.addColorStop(1, base[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, row = Math.floor(y / ch), cell = Math.floor((x + (row % 2) * cw / 2) / cw) * 7 + row * 13;
    const k = 0.55 + 0.6 * hh[i] + 0.12 * Math.sin(cell * 12.9898) - 0.25 * (1 - Math.min(1, Math.min(x, W - 1 - x, y, H - 1 - y) / 10));   // crowns bright, seams and the lamp rim dark
    for (let q = 0; q < 3; q++) d[i * 4 + q] = Math.min(255, d[i * 4 + q] * k + (q === 0 ? 24 : 6) * hh[i] ** 6);
  }
  ctx.putImageData(img, 0, 0);
  return c;
});
export function plate(text, { bg = '#f4f1e8', fg = '#1d4f91', top = 'SUNSHINE STATE', w = 256, h = 128 } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,170,60,.25)'); g.addColorStop(1, 'rgba(40,140,90,.15)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${h * 0.14}px Arial`; ctx.fillText(top, w / 2, h * 0.17);
  ctx.font = `bold ${h * 0.5}px "Arial Narrow", Arial`; ctx.fillText(text, w / 2, h * 0.6);
  return c;
}
export const chainLink = () => memo('chain', () => {
  const S = 128, c = canvas(S, S), ctx = c.getContext('2d');
  ctx.strokeStyle = '#c3c7ca'; ctx.lineWidth = 2.4;
  for (let x = -S; x <= S * 2; x += 32) {
    ctx.beginPath(); for (let y = 0; y <= S; y += 16) ctx.lineTo(x + ((y / 16) % 2 ? 16 : 0) + y * 0, y); ctx.stroke();
  }
  return c;
});
export const fenceMesh = () => memo('fence', () => {
  const S = 128, c = canvas(S, S), ctx = c.getContext('2d');
  ctx.strokeStyle = '#b9bec2'; ctx.lineWidth = 2.2;
  for (let k = -4; k <= 8; k++) {
    ctx.beginPath(); ctx.moveTo(k * 32, 0); ctx.lineTo(k * 32 + S, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(k * 32, S); ctx.lineTo(k * 32 + S, 0); ctx.stroke();
  }
  return c;
});
export const metalGrate = () => memo('grate', () => {
  const S = 128, c = canvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = '#151515'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#5a5a58'; for (let x = 0; x < S; x += 12) ctx.fillRect(x, 0, 5, S);
  ctx.fillRect(0, 0, S, 6); ctx.fillRect(0, S - 6, S, 6);
  return c;
});
export const corrugated = (color = '#9aa0a4', seed = 3) => memo('corr' + color + seed, () => {
  const W = 512, H = 512, c = canvas(W, H), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 10) { const g = ctx.createLinearGradient(0, y, 0, y + 10); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.5, 'rgba(0,0,0,.15)'); g.addColorStop(1, 'rgba(255,255,255,.1)'); ctx.fillStyle = g; ctx.fillRect(0, y, W, 10); }
  for (let i = 0; i < 40; i++) { const x = r() * W; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(110,60,20,0)'); g.addColorStop(1, `rgba(110,60,20,${r() * 0.35})`); ctx.fillStyle = g; ctx.fillRect(x, 0, 3 + r() * 10, H); }
  return c;
});

// ---------------------------------------------------------------- graffiti tags
const TAGS = ['KRSO', 'ZEPH', 'MOKA', 'RUSH', 'OYE', 'NOVA', 'SKAE', 'JAZE', 'TIKO', 'REVS', 'LUMA', 'DOSE', 'KAOS', 'WILO'];
export function tag(seed, w = 512, h = 192) {
  const r = rng(seed), c = canvas(w, h), ctx = c.getContext('2d');
  const word = TAGS[(r() * TAGS.length) | 0];
  const fill = ['#e8e8e8', '#ff4fa3', '#1fa2ff', '#ffd23f', '#111', '#7cff6b', '#ff6a2b'][(r() * 7) | 0];
  const line = fill === '#111' ? '#f2f2f2' : ['#111', '#2a0a4a', '#0b2a5a'][(r() * 3) | 0];
  ctx.translate(w / 2, h * 0.58); ctx.rotate((r() - 0.5) * 0.3); ctx.transform(1, 0, (r() - 0.5) * 0.6, 1, 0, 0);
  ctx.font = `${r() < 0.5 ? 'italic ' : ''}900 ${Math.round(h * (0.55 + r() * 0.2))}px "Marker Felt","Chalkduster","Brush Script MT","Arial Black",cursive`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = h * 0.09; ctx.strokeStyle = line; ctx.strokeText(word, 0, 0);
  ctx.fillStyle = fill; ctx.fillText(word, 0, 0);
  ctx.fillStyle = fill; for (let i = 0; i < 6; i++) ctx.fillRect((r() - 0.5) * w * 0.6, h * 0.15, 2 + r() * 2, 10 + r() * 50);
  if (r() < 0.5) { ctx.lineWidth = 3; ctx.strokeStyle = fill; ctx.beginPath(); ctx.moveTo(-w * 0.35, h * 0.32); ctx.quadraticCurveTo(0, h * 0.42, w * 0.38, h * 0.25); ctx.stroke(); }
  return c;
}

// ---------------------------------------------------------------- window interiors (seen through glass)
export const interior = (kind, seed = 1) => memo('int' + kind + seed, () => {
  const S = 256, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(seed);
  const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#1d2329'); g.addColorStop(1, '#0c0f12'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  if (kind === 'blinds') { for (let y = 0; y < S * (0.4 + r() * 0.6); y += 9) { ctx.fillStyle = `rgba(225,220,205,${0.75 + r() * 0.2})`; ctx.fillRect(0, y, S, 6); } }
  else if (kind === 'curtain') { const hue = r() * 360; for (let x = 0; x < S; x += 14) { const gg = ctx.createLinearGradient(x, 0, x + 14, 0); gg.addColorStop(0, `hsl(${hue},35%,30%)`); gg.addColorStop(0.5, `hsl(${hue},35%,48%)`); gg.addColorStop(1, `hsl(${hue},35%,28%)`); ctx.fillStyle = gg; ctx.fillRect(x, 0, 14, S); } ctx.clearRect(S * 0.35, 0, S * 0.3, S); ctx.fillStyle = '#11161a'; ctx.fillRect(S * 0.35, 0, S * 0.3, S); }
  else if (kind === 'store') {
    // gondola shelving: products in runs of the same brand (muted colours, a label band, side shading), shelf lips + shadows
    ctx.fillStyle = '#2b2723'; ctx.fillRect(0, 30, S, S - 30);
    for (let s = 0; s < 4; s++) {
      const y = 44 + s * 50;
      for (let x = 2; x < S - 6;) {
        const w = 6 + r() * 7, hh = 14 + r() * 20, hue = [0, 28, 45, 205, 120, 350, 15][(r() * 7) | 0] + r() * 16, sat = 30 + r() * 35, lig = 36 + r() * 24, n = 1 + (r() * 3 | 0);
        for (let k = 0; k < n && x < S - 6; k++, x += w + 1) {
          const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, `hsl(${hue},${sat}%,${lig * 0.7}%)`); g.addColorStop(0.4, `hsl(${hue},${sat}%,${lig}%)`); g.addColorStop(1, `hsl(${hue},${sat}%,${lig * 0.6}%)`);
          ctx.fillStyle = g; ctx.fillRect(x, y + 36 - hh, w, hh);
          ctx.fillStyle = 'rgba(245,242,232,0.6)'; ctx.fillRect(x + 1, y + 36 - hh * 0.62, w - 2, Math.max(1.5, hh * 0.18));
        }
        x += 1 + r() * 2;
      }
      ctx.fillStyle = '#d7d3ca'; ctx.fillRect(0, y + 36, S, 4); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, y + 40, S, 3);
    }
    const gl = ctx.createLinearGradient(0, 0, 0, S); gl.addColorStop(0, 'rgba(255,245,220,.25)'); gl.addColorStop(1, 'rgba(255,245,220,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, S, S);
  } else if (kind === 'dark') {
    ctx.fillStyle = 'rgba(60,70,80,.35)'; ctx.fillRect(S * 0.6, S * 0.5, S * 0.3, S * 0.5);
    ctx.fillStyle = 'rgba(200,190,170,.12)'; ctx.fillRect(0, S * 0.1, S * 0.3, S * 0.25);
  }
  return c;
});
