// Original procedural street-art murals for pillars and walls (+ weathering).
import { rng, canvas } from './util.js';
import { concrete, tag } from './textures.js';

export function grime(ctx, w, h, seed, bottomBand = 0.07, tags = 2, drips = 90) {
  const r = rng(seed);
  { // the substrate shows through the paint: its blotches, pores and bug holes, soft-lit into the colour (~3 tiles across)
    const co = concrete().map, t = w * 0.34;
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.8;
    for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) ctx.drawImage(co, x, y, t + 1, t + 1);
    ctx.restore();
  }
  for (let i = 0; i < drips; i++) { // drips
    const x = r() * w, y = r() * h * 0.35, ln = 60 + r() * 320;
    const g = ctx.createLinearGradient(0, y, 0, y + ln);
    g.addColorStop(0, 'rgba(30,25,20,.2)'); g.addColorStop(1, 'rgba(30,25,20,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, 2 + r() * 6, ln);
  }
  for (let i = 0; i < 3200; i++) { // chips / speckle / fading
    ctx.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(232,226,214,${r() * 0.28})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  ctx.fillStyle = 'rgba(255,250,240,0.06)'; ctx.fillRect(0, 0, w, h); // sun-bleach
  for (let t = 0; t < tags; t++) { // tags over the art, low down
    const tc = tag(seed * 7 + t * 13); const tw = w * (0.18 + r() * 0.12), th = tw * 0.37;
    ctx.globalAlpha = 0.9; ctx.drawImage(tc, r() * (w - tw), h * (0.7 + r() * 0.12), tw, th); ctx.globalAlpha = 1;
  }
  if (bottomBand > 0) {
    const by = h * (1 - bottomBand);
    ctx.drawImage(concrete().map, 0, 0, 1024, 1024 * bottomBand * 2, 0, by, w, h - by);
    ctx.fillStyle = 'rgba(20,20,20,.35)'; ctx.fillRect(0, by - 3, w, 4);
  }
  const g = ctx.createLinearGradient(0, h * 0.75, 0, h);
  g.addColorStop(0, 'rgba(50,40,30,0)'); g.addColorStop(1, 'rgba(50,40,30,.5)');
  ctx.fillStyle = g; ctx.fillRect(0, h * 0.75, w, h * 0.25);
}

function star(ctx, x, y, r1, r2, n = 5) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? r2 : r1; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
function cloudBank(ctx, w, y, col, r, count = 9, scale = 1) {
  ctx.fillStyle = col;
  for (let i = 0; i < count; i++) {
    const cx = (i / count) * w + (r() - 0.5) * 40, cy = y + (r() - 0.5) * 50;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(cx + (k - 2) * 34 * scale, cy + Math.sin(k * 1.7) * 16, (40 + r() * 26) * scale, 0, 7); ctx.fill(); }
  }
}

export const BACKGROUNDS = {
  cosmic(ctx, w, h, r) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a1160'); g.addColorStop(0.45, '#6d3fc6'); g.addColorStop(1, '#b593ef');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    cloudBank(ctx, w, h * 0.62, '#9a74e0', r, 8, 1.4); cloudBank(ctx, w, h * 0.72, '#c3a9f5', r, 9, 1.2); cloudBank(ctx, w, h * 0.84, '#e9ddff', r, 10, 1.1);
    ctx.lineWidth = 4; ctx.strokeStyle = '#3b1a70'; ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 12; i++) star(ctx, r() * w, r() * h * 0.5, 14 + r() * 16, 6 + r() * 5);
  },
  sunset(ctx, w, h, r) {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    g.addColorStop(0, '#2c1a6b'); g.addColorStop(0.45, '#d8338a'); g.addColorStop(1, '#ffb347');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.beginPath(); ctx.arc(w * 0.5, h * 0.55, w * 0.2, 0, 7); ctx.clip();
    for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? '#ffe066' : '#ff7a3d'; ctx.fillRect(0, h * 0.35 + i * w * 0.03, w, w * 0.03); }
    ctx.restore();
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = ['#0b6e99', '#13a3b5', '#5fd4d0', '#0a4f80'][i % 4];
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * 0.6 + i * h * 0.045 + Math.sin(x / w * Math.PI * 6 + i) * 18);
      ctx.lineTo(w, h); ctx.fill();
    }
  },
  bloom(ctx, w, h, r) {
    ctx.fillStyle = '#0f4d3a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      ctx.save(); ctx.translate(r() * w, r() * h); ctx.rotate(r() * 6.28);
      ctx.fillStyle = ['#1f8a4c', '#2fb35a', '#16643a'][i % 3];
      ctx.beginPath(); ctx.ellipse(0, 0, 40 + r() * 70, 14 + r() * 20, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(90, 0); ctx.stroke(); ctx.restore();
    }
    for (let i = 0; i < 7; i++) {
      const x = r() * w, y = r() * h * 0.9, s = 60 + r() * 50, col = ['#ff3d6e', '#ff8c1a', '#ffd23f', '#e83fdd'][i % 4];
      ctx.fillStyle = col; ctx.strokeStyle = '#3a0a1a'; ctx.lineWidth = 5;
      for (let p = 0; p < 5; p++) { ctx.save(); ctx.translate(x, y); ctx.rotate(p * 1.2566); ctx.beginPath(); ctx.ellipse(s * 0.55, 0, s * 0.6, s * 0.38, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y, s * 0.18, 0, 7); ctx.fill(); ctx.stroke();
    }
  },
  bands(ctx, w, h, r) {
    const cols = ['#f2e8cf', '#c8102e', '#f4a259', '#1d3557', '#2a9d8f', '#e9c46a'];
    let y = 0, k = 0;
    while (y < h) {
      const bh = 50 + r() * 90, c1 = cols[k % cols.length], c2 = cols[(k + 3) % cols.length];
      ctx.fillStyle = c1; ctx.fillRect(0, y, w, bh); ctx.fillStyle = c2;
      const n = 6 + Math.floor(r() * 8), seg = w / n, type = k % 3;
      for (let i = 0; i < n; i++) {
        const x = i * seg; ctx.beginPath();
        if (type === 0) { ctx.moveTo(x, y + bh); ctx.lineTo(x + seg / 2, y + 6); ctx.lineTo(x + seg, y + bh); }
        else if (type === 1) { ctx.moveTo(x + seg / 2, y + 6); ctx.lineTo(x + seg - 6, y + bh / 2); ctx.lineTo(x + seg / 2, y + bh - 6); ctx.lineTo(x + 6, y + bh / 2); }
        else ctx.arc(x + seg / 2, y + bh / 2, bh * 0.3, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#111'; ctx.fillRect(0, y, w, 4); y += bh; k++;
    }
  },
  sea(ctx, w, h, r) {
    ctx.fillStyle = '#e8483d'; ctx.fillRect(0, 0, w, h);
    const cols = ['#ffd23f', '#3bceac', '#0ead69', '#540d6e', '#ee4266', '#1b98e0', '#ffffff'];
    for (let i = 0; i < 46; i++) {
      const cx = r() * w, cy = r() * h, rr = 30 + r() * 120;
      for (let k = 5; k > 0; k--) { ctx.fillStyle = cols[(i + k) % cols.length]; ctx.beginPath(); ctx.arc(cx, cy, rr * k / 5, 0, 7); ctx.fill(); }
    }
    ctx.lineWidth = 8;
    for (let i = 0; i < 24; i++) { ctx.strokeStyle = cols[i % cols.length]; ctx.beginPath(); const x0 = r() * w, y0 = r() * h; for (let t = 0; t < 1; t += 0.02) ctx.lineTo(x0 + t * 320 - 160, y0 + Math.sin(t * 12 + i) * 44); ctx.stroke(); }
    for (let i = 0; i < 22; i++) { const x = r() * w, y = r() * h * 0.85; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, 24, 15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 3, y, 8, 0, 7); ctx.fill(); }
  },
  teal(ctx, w, h, r) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e7c86'); g.addColorStop(1, '#7fd6c2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 10;
    for (let i = 0; i < 14; i++) { ctx.strokeStyle = ['#ffd166', '#ef476f', '#ffffff', '#073b4c'][i % 4]; ctx.beginPath(); const y0 = r() * h; for (let x = 0; x <= w; x += 10) ctx.lineTo(x, y0 + Math.sin(x / 60 + i) * 26); ctx.stroke(); }
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#073b4c'; ctx.lineWidth = 4;
    for (let i = 0; i < 10; i++) star(ctx, r() * w, r() * h * 0.6, 16, 7, 4);
  },
};

// big bubble letter over a background (reads as part of a word across several pillars)
// ly: height of the letter's centre, as a fraction down the canvas
export function letterMural(ch, bg, seed, { w = 1024, h = 1024, fillA = '#ff4d6d', fillB = '#ffd166', line = '#151030', ly = 0.4 } = {}) {
  if (bg === 'cosmic' && ch === 'V') return cloudWrap(seed, w, h);
  if (ch === 'R') return rosetteWrap(seed, w, h);
  if (bg === 'band') return bandWrap(seed, w, h);
  const c = canvas(w, h), ctx = c.getContext('2d'), r = rng(seed);
  ctx.scale(w / 1024, h / 1024); w = h = 1024;   // painted in a 1024 design space at any canvas size
  BACKGROUNDS[bg](ctx, w, h, r);
  ctx.save(); ctx.translate(w * 0.5, h * ly);
  ctx.font = `900 ${Math.round(h * 0.5)}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(10,5,30,.55)'; ctx.fillText(ch, 18, 22);                 // drop shadow
  ctx.lineWidth = 34; ctx.strokeStyle = line; ctx.strokeText(ch, 0, 0);
  const g = ctx.createLinearGradient(0, -h * 0.22, 0, h * 0.22); g.addColorStop(0, fillB); g.addColorStop(1, fillA);
  ctx.fillStyle = g; ctx.fillText(ch, 0, 0);
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.save(); ctx.translate(-6, -8); ctx.beginPath(); ctx.rect(-w, -h, 2 * w, h * 0.92); ctx.clip(); ctx.strokeText(ch, 0, 0); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#fff8d6'; ctx.strokeStyle = line; ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) star(ctx, w * (0.25 + r() * 0.5), h * (ly - 0.3 + r() * 0.6), 16 + r() * 14, 7);
  grime(ctx, w, h, seed + 99, 0.07, 2);
  return c;
}

// Only isolated paint from the supplied frame enters the color map. The lighting, curvature, shadows and
// occluders still come from the 3D scene. The source chart is baked into the receiving surface’s UVs once at construction.
const paintCharts = new WeakMap();
const samples = {
  cloud: { file: 'cloud.png', left: -38, top: -73 },
  portrait: { file: 'portrait.png', left: 919, top: -73 },
  wall: { file: 'wall.png', left: 365, top: 183, pixelsPerReference: 2 },
  rosette: { file: 'rosette.png', left: 1231, top: 248 }
};

export async function loadMuralPaint() {
  await Promise.all(
    Object.entries(samples).map(async ([name, sample]) => {
      sample.name = name;
      const image = new Image();
      image.src = new URL(`../assets/paint/${sample.file}`, import.meta.url).href;
      try {
        await image.decode();
        const ctx = canvas(image.width, image.height).getContext('2d');
        ctx.drawImage(image, 0, 0);
        sample.image = ctx.getImageData(0, 0, image.width, image.height);
      } catch (error) {
        console.warn(`Using painted wrap for ${sample.file}`, error);
      }
    })
  );
}

export function registerMuralSurface(mural, { x, z, radius, height, base, camera, target, fov }) {
  const azimuth = Math.atan2(camera.x - x, camera.z - z);
  bakePaintSample(mural, camera, target, fov, base, height, (u) => {
    const theta = azimuth + (u - 0.5) * 2 * Math.PI;
    const nx = Math.sin(theta),
      nz = Math.cos(theta);
    const dx = x + radius * nx - camera.x,
      dz = z + radius * nz - camera.z;
    // The unseen side of the cylinder has its own painted continuation.
    return dx * nx + dz * nz < 0 ? { dx, dz } : null;
  });
  if (paintCharts.get(mural) === samples.cloud) {
    // The brush line falls toward the gutter side of the round pier. The exposed
    // cement belongs to the column and keeps its own directional lighting.
    const p = mural.getContext('2d'), W = mural.width, H = mural.height;
    p.save(); p.beginPath(); p.moveTo(0, H);
    for (let i=0; i<=256; i++) {
      const u = i/256, a = azimuth + (u - 0.5) * 2 * Math.PI;
      const clearance = 0.227 + 0.16*Math.cos(a) + 0.004*Math.sin(5*a);
      p.lineTo(W*u, H*(1 - clearance/height));
    }
    p.lineTo(W,H); p.closePath(); p.clip();
    p.drawImage(concrete().map, 0, 490, 1024, 84, 0, H*(1-0.41/height), W, H*0.41/height);
    p.restore();
  }
}

export function registerMuralWall(mural, { left, right, bottom, top, topLeft = top, z, camera, target, fov }) {
  bakePaintSample(mural, camera, target, fov, bottom, top - bottom, (u) => ({
    dx: left + (right - left) * u - camera.x,
    dz: z - camera.z,
    paintHeight: topLeft + (top - topLeft) * u - bottom
  }));
}

function bakePaintSample(mural, camera, target, fov, base, height, surfaceAt) {
  const chart = paintCharts.get(mural);
  if (!chart?.image) return;
  const forward = target.clone().sub(camera).normalize();
  const right = forward.clone().cross({ x: 0, y: 1, z: 0 }).normalize();
  const up = right.clone().cross(forward);
  const focal = 355.5 / Math.tan((fov * Math.PI) / 360);
  const { width, height: rows, data } = chart.image;
  const density = chart.pixelsPerReference || 1;
  const halfPixel = (density - 1) / 2;
  const overlay = canvas(mural.width, mural.height),
    ctx = overlay.getContext('2d');
  const ink = ctx.createImageData(overlay.width, overlay.height);
  const W = overlay.width,
    H = overlay.height;
  for (let i = 0; i < W; i++) {
    const strip = surfaceAt((i + 0.5) / W);
    if (!strip) continue;
    const { dx, dz, paintHeight = height } = strip;
    const horizontal = dx * right.x + dz * right.z;
    const depth = dx * forward.x + dz * forward.z;
    const vertical = dx * up.x + dz * up.z;
    for (let j = 0; j < H; j++) {
      const dy = base + (1 - (j + 0.5) / H) * paintHeight - camera.y;
      const scale = focal / (depth + dy * forward.y);
      const u = (719 + horizontal * scale - chart.left) * density + halfPixel;
      const v = (355.5 - (vertical + dy * up.y) * scale - chart.top) * density + halfPixel;
      if (u < 0 || v < 0 || u >= width - 1 || v >= rows - 1) continue;
      const a = Math.floor(u),
        b = Math.floor(v),
        fx = u - a,
        fy = v - b;
      const p = (a + b * width) * 4,
        q = p + width * 4,
        out = (i + j * W) * 4;
      for (let c = 0; c < 4; c++) {
        const top = data[p + c] + (data[p + 4 + c] - data[p + c]) * fx;
        const bot = data[q + c] + (data[q + 4 + c] - data[q + c]) * fx;
        ink.data[out + c] = top + (bot - top) * fy;
      }
      // Feather the boundaries lost at the photograph's edge into the neighboring hand-painted strokes.
      ink.data[out + 3] *= Math.min(1, u / 12, v / 14, (width - 1 - u) / 8, (rows - 1 - v) / 8);
    }
  }
  if (chart === samples.cloud) continueCloudBanks(ink);
  ctx.putImageData(ink, 0, 0);
  const ground = mural.getContext('2d');
  if (chart !== samples.cloud && chart !== samples.wall) {
    // Extend the local pigment wash beyond the sampled hard strokes. When the camera swings around the
    // pillar the colors flow into the hand-painted leaves, including the out-of-frame back of the head.
    const wash = canvas(120, Math.round(120 * overlay.height / overlay.width));
    const mix = wash.getContext('2d'); mix.filter = 'blur(2.5px)';
    mix.drawImage(overlay, 0, 0, wash.width, wash.height);
    const low = mix.getImageData(0, 0, wash.width, wash.height);
    for (let i = 3; i < low.data.length; i += 4) low.data[i] = Math.min(210, low.data[i] * 2.8);
    mix.putImageData(low, 0, 0);
    ground.drawImage(wash, 0, 0, mural.width, mural.height);
  }
  ground.drawImage(overlay, 0, 0);
  calibratePigment(mural, chart);
}

// Continue the visible scallops tangentially around the column. The photograph stops at the frame edge,
// often halfway through a brush stroke. Reflect the neighboring paint beyond that boundary and dissolve
// it gradually into the separately painted back of the column. Only the front carries measured pigments.
function continueCloudBanks(ink) {
  const { width, height, data } = ink;
  const original = new Uint8ClampedArray(data);
  const left = new Int32Array(height),
    right = new Int32Array(height);
  let widest = 0;
  for (let y = 0; y < height; y++) {
    let lo = width,
      hi = 0;
    for (let x = 0; x < width; x++) {
      if (original[(y * width + x) * 4 + 3] < 178) continue;
      lo = Math.min(lo, x);
      hi = x;
    }
    left[y] = lo;
    right[y] = hi;
    widest = Math.max(widest, hi - lo);
  }
  if (widest < 2) return;
  let first = 0,
    last = height - 1;
  while (right[first] - left[first] < widest * 0.7) first++;
  while (right[last] - left[last] < widest * 0.7) last--;
  const fade = (t) => {
    t = Math.min(1, Math.max(0, t));
    return 1 - t * t * (3 - 2 * t);
  };
  const padding = Math.min(Math.round(height * 0.16), last - first);
  for (let y = Math.max(0, first - padding); y <= Math.min(height - 1, last + padding, Math.floor(height * 0.966)); y++) {
    const dy = Math.max(0, first - y, y - last);
    const row = Math.max(first, Math.min(last, y));
    const lo = left[row],
      hi = right[row],
      span = hi - lo;
    if (span < 2) continue;
    const vertical = fade(dy / (padding * 0.45));
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4,
        opacity = original[out + 3] / 255;
      if (opacity > 0.995) continue;
      const distance = Math.max(0, lo - x, x - hi);
      const extended = vertical * fade(distance / (widest * 1.35));
      if (extended < 0.003) continue;
      let phase = (((x - lo) % (span * 2)) + span * 2) % (span * 2);
      if (phase > span) phase = span * 2 - phase;
      const src = (row * width + lo + phase) * 4;
      const weight = (1 - opacity) * extended;
      const coverage = opacity + weight;
      for (let ch = 0; ch < 3; ch++) {
        data[out + ch] = (original[out + ch] * opacity + original[src + ch] * weight) / coverage;
      }
      data[out + 3] = 255 * coverage;
    }
  }
}

// Measured pigment response in the opening daylight. Color maps are sRGB but represent diffuse reflectance.
// The curved response keeps opaque dark paint richly colored under the sun without darkening the ivory ground.
const pigmentCurves = {
  cloud: [
    [0, 23, 47, 70, 94, 117, 146, 208, 255],
    [0, 22, 45, 68, 90, 108, 143, 210, 255],
    [0, 23, 45, 68, 90, 113, 140, 242, 255]
  ],
  portrait: [
    [0, 18, 36, 54, 72, 91, 121, 180, 255],
    [0, 18, 35, 53, 70, 88, 128, 190, 255],
    [0, 15, 31, 46, 61, 87, 135, 198, 255]
  ],
  rosette: [
    [0, 21, 40, 60, 80, 102, 131, 222, 255],
    [0, 21, 41, 62, 84, 108, 140, 220, 255],
    [0, 25, 48, 73, 99, 124, 154, 230, 255]
  ],
  wall: [
    [0, 53, 101, 155, 188, 206, 222, 237, 250],
    [0, 53, 97, 145, 179, 202, 219, 237, 250],
    [0, 52, 94, 141, 173, 199, 222, 237, 250]
  ]
};
function calibratePigment(mural, chart) {
  const type = chart.name;
  const lut = pigmentCurves[type].map((points) =>
    Uint8Array.from({ length: 256 }, (_, v) => {
      const i = Math.min(7, Math.floor(v / 32)),
        f = (v - i * 32) / (i === 7 ? 31 : 32);
      return Math.round(points[i] + (points[i + 1] - points[i]) * f);
    })
  );
  const height = Math.round(mural.height * (type === 'portrait' ? 0.908 : 1));
  const ctx = mural.getContext('2d'),
    ink = ctx.getImageData(0, 0, mural.width, height),
    pixels = ink.data;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = lut[0][pixels[i]];
    pixels[i + 1] = lut[1][pixels[i + 1]];
    pixels[i + 2] = lut[2][pixels[i + 2]];
  }
  ctx.putImageData(ink, 0, 0);
}

// Broad transparent brush washes, old paint and mineral specks are laid over a seamless ground, in design units.
function patina(ctx, w, h, seed) {
  const r = rng(seed);
  for (let i = 0; i < 115; i++) {
    const x = r() * w,
      y = r() * h,
      rad = (0.012 + r() * 0.08) * w;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, rad);
    gradient.addColorStop(0, i % 3 ? 'rgba(252,231,199,.034)' : 'rgba(71,45,57,.035)');
    gradient.addColorStop(1, 'rgba(180,157,129,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.save();
  ctx.globalAlpha = 0.36;
  ctx.globalCompositeOperation = 'soft-light';
  const stone = concrete().map,
    tile = w * 0.44;
  for (let y = 0; y < h; y += tile) for (let x = 0; x < w; x += tile) ctx.drawImage(stone, x, y, tile + 1, tile + 1);
  ctx.restore();
  // Pigment lost from isolated aggregate pits, together with the fine dark lower lip of the exposed pore.
  const size = w / 1024;
  for (let k = 0; k < 1750; k++) {
    const x = r() * w,
      y = r() * h,
      grain = (0.2 + r() * 0.9) * size;
    ctx.fillStyle = `rgba(218,210,188,${0.07 + r() * 0.2})`;
    ctx.fillRect(x, y, grain * 1.4, grain);
    if (grain > size * 0.85) {
      ctx.fillStyle = 'rgba(82,69,63,.13)';
      ctx.fillRect(x + grain * 0.25, y + grain, grain, grain * 0.38);
    }
  }
}

function brush(ctx, d, pigment, outline, weight = 1) {
  const path = new Path2D(d);
  if (pigment) {
    ctx.fillStyle = pigment;
    ctx.fill(path);
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = weight;
    ctx.stroke(path);
  }
}

function cloudWrap(seed, w, h) {
  const c = canvas(w, h),
    ctx = c.getContext('2d'),
    W = 1440,
    H = 1440;
  ctx.save();
  ctx.scale(w / W, h / H);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#67548e');
  sky.addColorStop(0.5, '#9474b2');
  sky.addColorStop(0.85, '#bd96d1');
  sky.addColorStop(1, '#856295');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Interlocking scallops repeat around the hidden side without a seam. Each bank has its own contour.
  const bands = [
    [274, '#d4b4d8', '#927396', 0],
    [345, '#ebe0e4', '#a88aa7', 45],
    [480, '#a077b4', '#816691', 165],
    [630, '#bc9acf', '#8c729e', 340],
    [730, '#f1e6e2', '#a088a8', 139],
    [790, '#bda3cc', '#8d789d', 138],
    [987, '#c7a4ce', '#97799d', 208],
    [1030, '#dfc3df', '#a78ba9', 200],
    [1100, '#f0e8dd', '#b89cba', 195],
    [1170, '#b996c8', '#957baa', 72],
    [1260, '#9472ae', '#9472ae', 172]
  ];
  for (const [y, color, edge, shift] of bands) {
    ctx.beginPath();
    ctx.moveTo(-500, H);
    for (let k = -2; k < 7; k++) {
      const x = k * 360 + shift;
      if (k === -2) ctx.lineTo(x, y + 68);
      ctx.bezierCurveTo(x + 18, y + 10, x + 47, y - 3, x + 71, y + 27);
      ctx.bezierCurveTo(x + 110, y - 60, x + 175, y - 48, x + 188, y + 20);
      ctx.bezierCurveTo(x + 229, y - 105, x + 307, y - 116, x + 318, y + 14);
      ctx.bezierCurveTo(x + 341, y - 5, x + 356, y + 32, x + 360, y + 68);
    }
    ctx.lineTo(W + 800, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (const [x, y, r] of [
    [350, 870, 32],
    [741, 925, 29],
    [1150, 1060, 23],
    [619, 1307, 34],
    [202, 360, 43],
    [980, 410, 25]
  ]) {
    ctx.fillStyle = '#f7eccb';
    ctx.strokeStyle = '#ad94a3';
    ctx.lineWidth = 2.4;
    star(ctx, x, y, r, r * 0.39, 6);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      ctx.stroke();
    }
  }
  // The ivory downstroke of the cropped bubble letter, with faded vermilion and ochre outline.
  ctx.save();
  ctx.translate(701, 1012);
  ctx.rotate(0.05);
  ctx.font = '1000 245px Arial Black, sans-serif';
  ctx.textAlign = 'center';
  for (const [line, color] of [
    [36, '#91758d'],
    [30, '#c16e78'],
    [16, '#edba81'],
    [5, '#a98e8a']
  ]) {
    ctx.lineWidth = line;
    ctx.strokeStyle = color;
    ctx.strokeText('P', 0, 0);
  }
  ctx.fillStyle = '#f2edcf';
  ctx.fillText('P', 0, 0);
  ctx.restore();
  patina(ctx, W, H, seed);
  ctx.restore();
  paintCharts.set(c, samples.cloud);
  return c;
}

export function portraitMural(seed, { w = 2048, h = 2048, letter = 'E' } = {}) {
  const c = canvas(w, h),
    ctx = c.getContext('2d'),
    r = rng(seed);
  // Artwork is painted in centimetre-like units across the entire circumference. The frontal figure is
  // intentionally narrow in this unrolled view. Her sleeves continue into the leaves on either side.
  const W = 535,
    H = 542;
  ctx.save();
  ctx.scale(w / W, h / H);
  ctx.fillStyle = '#a3a28b';
  ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let k = 0; k < 93; k++) {
    const x = r() * W,
      y = r() * H,
      len = 42 + r() * 127,
      breadth = 16 + r() * 44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * 6.28);
    const leaf = `M 0 0 C ${len * 0.3} ${-breadth} ${len * 0.78} ${-breadth * 1.1} ${len} 0 C ${len * 0.72} ${breadth * 0.2} ${len * 0.24} ${breadth} 0 0 Z`;
    brush(ctx, leaf, ['#739d80', '#adbb79', '#d0cd9d', '#829886', '#5e817f', '#c49282', '#9395a4'][k % 7], '#697466', 1.2);
    brush(ctx, `M 3 0 Q ${len * 0.47} ${-breadth * 0.13} ${len - 2} 0`, null, 'rgba(98,102,82,.55)', 0.6);
    ctx.restore();
  }
  ctx.translate(190, 20);
  // Macaw above the crown, painted with a long vermilion breast and a small ivory eye patch.
  brush(ctx, 'M 5 -45 C 62 -60 145 -39 167 27 Q 177 55 154 103 C 148 63 104 62 62 43 Q 23 24 5 -45Z', '#d98872', '#9a7a69', 2);
  brush(ctx, 'M 113 -10 Q 147 -7 156 35 Q 144 61 130 50 Q 147 34 130 22Z', '#827f9a');
  brush(ctx, 'M 136 24 Q 146 14 151 31 Q 152 45 142 47 Q 145 37 136 36Z', '#e0d5aa');
  brush(
    ctx,
    'M 26 340 C 20 235 17 175 33 123 Q 39 76 86 78 Q 119 76 140 108 Q 147 130 153 194 L 173 337 Q 155 382 128 363 L 54 355Z',
    '#d8c37b',
    '#9b8e64',
    2.2
  );
  brush(
    ctx,
    'M 40 337 C 52 278 25 185 49 138 Q 82 98 118 129 Q 139 158 126 213 C 122 263 157 296 163 352 Q 126 393 76 400 L 21 376Z',
    '#afb8b7',
    '#7f9395',
    2.1
  );
  brush(ctx, 'M 64 161 Q 58 223 76 236 L 95 245 L 108 207 Q 119 186 113 160Z', '#c3b690', '#9a8e74', 1.7);
  brush(
    ctx,
    'M 47 159 C 42 133 52 110 75 103 Q 86 100 94 96 Q 110 111 129 124 Q 144 161 122 190 L 103 211 Q 94 221 88 212 Q 58 193 48 173Z',
    '#dccc9f',
    '#9d8f71',
    1.8
  );
  // Ochre underdrawing, bridge of the nose, closed lids and the small two-stroke mouth.
  brush(ctx, 'M 53 144 Q 65 125 82 136 L 87 144 L 88 166 L 94 167 L 91 171 L 83 170 L 82 144 Q 72 130 53 144Z', '#928469');
  brush(ctx, 'M 95 164 Q 95 139 99 137 Q 112 127 131 143 Q 114 136 102 142 Q 98 150 99 166Z', '#9b8c73');
  for (const [x, y] of [
    [58, 146],
    [100, 145]
  ]) {
    brush(ctx, `M ${x} ${y} Q ${x + 9} ${y + 9} ${x + 22} ${y} Q ${x + 16} ${y + 14} ${x + 4} ${y + 9}Z`, '#ad9d7e');
    brush(ctx, `M ${x} ${y + 6} Q ${x + 10} ${y + 14} ${x + 23} ${y + 4}`, null, '#e5d9b3', 1.6);
  }
  brush(ctx, 'M 76 184 Q 82 179 87 179 L 91 180 L 94 179 Q 100 181 106 186 Q 97 185 92 187 Q 87 184 83 185Z', '#88795f');
  brush(ctx, 'M 83 190 Q 92 193 99 188 M 88 199 Q 90 208 87 212', null, '#b1a381', 2);
  brush(
    ctx,
    'M 14 343 Q 28 269 26 213 Q 24 139 47 99 Q 66 77 87 81 Q 124 76 137 108 Q 151 134 146 177 Q 145 246 168 306 Q 184 344 156 363 Q 160 341 149 326 C 139 282 129 257 131 224 Q 139 165 127 129 Q 117 115 96 106 Q 91 98 88 102 Q 78 116 58 121 Q 40 142 39 183 Q 42 224 29 294 Q 23 328 41 354 Q 27 357 19 344Z',
    '#d8c781',
    '#a29468',
    2.2
  );
  for (let k = 0; k < 18; k++) {
    const t = r();
    ctx.strokeStyle = k % 3 ? 'rgba(241,222,154,.65)' : 'rgba(156,141,92,.68)';
    ctx.lineWidth = 0.24 + r() * 0.85;
    brush(
      ctx,
      `M ${27 + t * 12} ${334 + t * 8} C ${20 + t * 9} 287 ${37 + t * 10} 250 ${30 + t * 11} 201 Q ${28 + t * 12} ${101 + t * 21} ${78 + t * 17} ${86 + t * 14}`,
      null,
      ctx.strokeStyle,
      ctx.lineWidth
    );
    brush(
      ctx,
      `M ${97 + t * 8} ${85 + t * 14} Q ${146 + t * 6} 94 ${138 + t * 5} 184 Q ${132 + t * 10} 228 ${159 + t * 6} 310 Q ${172 + t * 5} 344 ${153 + t * 11} 355`,
      null,
      ctx.strokeStyle,
      ctx.lineWidth
    );
  }
  brush(ctx, 'M 3 357 Q 40 332 80 360 Q 126 384 179 337 L 183 439 Q 143 464 86 482 L -2 454Z', '#90ac84', '#728c77', 2);
  brush(ctx, 'M 15 389 Q 33 413 76 408 Q 119 407 144 390 Q 119 422 74 444 L 3 461Z', '#c5d3a4', '#92aa86', 1.4);
  brush(ctx, 'M 52 229 Q 85 226 130 230 L 133 346 Q 85 354 49 339Z', '#b18c77');
  ctx.save();
  ctx.translate(51, 230);
  ctx.scale(1, 1.02);
  if (letter === 'E') {
    brush(
      ctx,
      'M 0 2 Q 27 -2 78 0 L 79 25 L 34 26 L 34 43 L 77 44 L 79 72 L 34 72 L 34 89 L 79 89 L 78 115 Q 49 119 0 112Z',
      '#d99588',
      '#ab8373',
      1.9
    );
    brush(ctx, 'M 2 2 Q 32 0 72 2 M 35 28 L 76 27 M 36 74 L 76 74', null, '#e7b0a2', 1.4);
  } else {
    ctx.fillStyle = '#d99588';
    ctx.font = 'bold 145px Arial';
    ctx.fillText(letter, 0, 112);
  }
  ctx.restore();
  brush(
    ctx,
    'M 10 341 Q 41 337 76 345 Q 96 346 105 355 Q 120 358 137 351 L 126 384 Q 114 402 123 407 Q 80 412 49 404 Q 14 405 10 341Z',
    '#d7ded8',
    '#98a59d',
    2.1
  );
  brush(
    ctx,
    'M 169 338 Q 151 341 149 349 Q 135 344 130 355 Q 121 362 119 373 Q 110 389 125 399 Q 139 396 148 381 L 167 363Z',
    '#b2a183',
    '#8c8173',
    1.5
  );
  ctx.restore();
  ctx.save();
  ctx.scale(w / W, h / H);
  patina(ctx, W, H, seed);
  ctx.drawImage(concrete().map, 0, 0, 1024, 138, 0, H * 0.908, W, H * 0.092);
  ctx.restore();
  paintCharts.set(c, samples.portrait);
  return c;
}

function bandWrap(seed, w, h) {
  const c = canvas(w, h),
    ctx = c.getContext('2d'),
    r = rng(seed);
  ctx.save();
  ctx.scale(w / 1024, h / 1024);
  ctx.fillStyle = '#d8d4b8';
  ctx.fillRect(0, 0, 1024, 1024);
  const stripe = (a, b, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, a, 1024, b - a);
  };
  stripe(40, 49, '#775f56');
  stripe(49, 128, '#d65b3e');
  stripe(128, 137, '#a47479');
  stripe(137, 200, '#494780');
  stripe(200, 211, '#524951');
  stripe(211, 283, '#bea17a');
  for (let n = 0; n < 16; n++) {
    const x = n * 64;
    brush(ctx, `M ${x} 211 L ${x + 32} 274 L ${x + 63} 211 L ${x + 51} 211 L ${x + 32} 245 L ${x + 13} 211Z`, '#e2ceb0');
    brush(ctx, `M ${x + 19} 281 L ${x + 32} 256 L ${x + 44} 281Z`, '#9b816c');
  }
  stripe(283, 292, '#65584b');
  stripe(292, 400, '#c7ad7a');
  const mosaic = ['#baaba0', '#c2afa2', '#ae8a80', '#b7b7a1', '#a2b6ae', '#8e8a9b', '#ae9b99'];
  for (let row = 0; row < 4; row++) {
    const y = 402 + row * 141;
    for (let k = -1; k < 10; k++) {
      const x = k * 118 + (row % 2) * 58;
      brush(ctx, `M ${x} ${y} l 118 0 l 8 144 l -118 0Z`, mosaic[(k + 10 + row * 3) % mosaic.length]);
      for (let i = 0; i < 3; i++) {
        const px = x + 18 + r() * 80;
        brush(
          ctx,
          `M ${px} ${y + 7} q ${14 + r() * 22} 41 ${4 + r() * 12} 68 q -9 18 -8 40`,
          null,
          'rgba(120,104,96,.22)',
          2.4 + r() * 3
        );
      }
    }
  }
  stripe(966, 1024, '#afaa95');
  patina(ctx, 1024, 1024, seed);
  ctx.restore();
  return c;
}

function rosetteWrap(seed, w, h) {
  const c = canvas(w, h),
    ctx = c.getContext('2d');
  ctx.save();
  ctx.scale(w / 1024, h / 1024);
  ctx.fillStyle = '#d5d5cc';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let n = 0; n < 3; n++) {
    const x = 512 + (n - 1) * 341;
    ctx.save();
    ctx.translate(x, 438);
    ctx.rotate(-0.045 + (n - 1) * 0.025);
    brush(ctx, 'M -105 -11 L -126 -86 L -88 -66 L -34 -92 L -54 -35 L -73 7Z', '#c87964');
    brush(ctx, 'M -126 56 L -67 30 L -58 104 L -116 85Z', '#c56b54');
    brush(ctx, 'M -32 -100 L -77 -131 L -52 -155Z M -25 -81 L 39 -139 L 56 -72Z', '#d6a48a');
    brush(ctx, 'M 91 -76 L 112 -9 L 86 34 L 78 -21Z', '#d6a28c');
    brush(ctx, 'M -138 -189 Q -95 -193 -64 -210 L -33 -207 L -11 -222 L 10 -215 L 33 -218', null, '#65729b', 11);
    brush(ctx, 'M 61 -190 L 77 -216 L 96 -195 L 80 -132Z', '#788199');
    brush(ctx, 'M -57 -66 Q -15 -107 25 -84 Q 70 -58 50 -7 Q 43 13 29 22 L 72 48 L 70 73 Q 26 66 -7 44 L -13 99 L -39 101 L -37 -49Z M -6 -63 L -4 -5 Q 17 -15 17 -42 Q 18 -63 -6 -63Z', '#566496', '#767d9d', 2);
    brush(ctx, 'M -124 87 Q -105 55 -65 60 Q -96 82 -108 101 M 37 131 Q 62 107 98 125', null, '#b5ab7d', 8);
    ctx.restore();
  }
  patina(ctx, 1024, 1024, seed);
  ctx.restore();
  paintCharts.set(c, samples.rosette);
  return c;
}

export function bgMural(bg, seed, w = 1024, h = 1024, band = 0.07, tags = 2) {
  const c = canvas(w, h), ctx = c.getContext('2d'); BACKGROUNDS[bg](ctx, w, h, rng(seed)); grime(ctx, w, h, seed + 99, band, tags); return c;
}

// The wall reads as one painted composition: warm conch spirals turn into a blue curled crest and
// a red/violet paisley. The cornice, tree, cables, awning, and people remain independent scene geometry.
export function swirlMural(seed = 21, w = 2048, h = 1152) {
  const c = canvas(w, h),
    ctx = c.getContext('2d'),
    r = rng(seed);
  const W = 760,
    H = 575;
  ctx.save();
  ctx.scale(w / W, h / H);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ground = ctx.createLinearGradient(0, 0, W * 0.1, H);
  ground.addColorStop(0, '#be7760');
  ground.addColorStop(0.27, '#b85545');
  ground.addColorStop(0.6, '#64364a');
  ground.addColorStop(1, '#403854');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);
  const glaze = (x0, y0, x1, y1, a, b) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };
  function dots(x, y, radius, from, to, count, edge, centre, dotRadius) {
    for (let k = 0; k < count; k++) {
      const a = from + ((to - from) * k) / (count - 1),
        px = x + Math.cos(a) * radius,
        py = y + Math.sin(a) * radius;
      ctx.beginPath();
      ctx.arc(px, py, dotRadius * (0.8 + r() * 0.3), 0, 2 * Math.PI);
      ctx.fillStyle = edge;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + r() - 0.5, py + r() - 0.5, dotRadius * 0.44, 0, 2 * Math.PI);
      ctx.fillStyle = centre;
      ctx.fill();
    }
  }
  function shell(x, y, rad, start, color, c1, c2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(start);
    const path = new Path2D();
    path.moveTo(-rad * 1.5, rad * 0.25);
    for (let k = 0; k <= 130; k++) {
      const t = k / 130,
        a = (t * 1.62 + 0.5) * Math.PI * 2,
        s = rad * (1 - t) ** 1.3;
      path.lineTo(Math.cos(a) * s, Math.sin(a) * s);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = rad * 0.38;
    ctx.stroke(path);
    ctx.strokeStyle = c1;
    ctx.lineWidth = rad * 0.17;
    ctx.stroke(path);
    ctx.save();
    ctx.translate(0, -rad * 0.045);
    ctx.strokeStyle = c2;
    ctx.lineWidth = rad * 0.033;
    ctx.stroke(path);
    ctx.restore();
    ctx.restore();
  }
  // Side continuation visible when orbiting past the storefront.
  for (let k = 0; k < 13; k++) {
    const x = r() * 360,
      y = r() * H,
      rad = 30 + r() * 65;
    shell(x, y, rad, r() * 6.28, '#59405b', ['#bf6954', '#7d9e86', '#947699'][k % 3], '#cdbb91');
  }
  ctx.translate(305, -57);
  brush(
    ctx,
    'M -80 -70 Q 40 -74 180 -28 C 301 -26 300 87 224 169 C 161 232 136 235 112 305 C 95 375 16 378 -55 328Z',
    glaze(0, 14, 165, 320, '#c48a78', '#cc6351')
  );
  brush(
    ctx,
    'M -45 -15 Q 44 13 24 65 Q -4 122 77 168 Q 116 208 199 148 C 198 191 157 233 116 254 C 46 292 -12 249 -48 215Z',
    glaze(0, 75, 130, 265, '#dfbd9a', '#d4a252'),
    '#a76d6b',
    2
  );
  brush(
    ctx,
    'M -30 9 Q 45 64 55 95 Q 72 143 110 152 Q 144 167 181 139 Q 166 181 125 196 C 84 208 68 182 42 170 C -2 139 -34 122 -30 9Z',
    '#9a7185'
  );
  brush(
    ctx,
    'M -16 12 Q 25 38 45 78 Q 74 133 111 135 Q 155 152 191 119 Q 190 148 168 165 Q 123 195 83 169 Q 13 138 -16 78Z',
    glaze(40, 77, 160, 170, '#d9aa79', '#d98862')
  );
  dots(113, 112, 64, 0.4, 2.86, 8, '#e4b57a', '#c38865', 10);
  shell(224, 72, 59, -0.44, '#e1ccaa', '#c08c6f', '#eac79b');
  shell(102, 64, 43, -1.5, '#cab491', '#9c7c75', '#e9c59c');
  brush(
    ctx,
    'M 37 336 C 95 298 104 260 170 232 C 207 213 200 179 237 167 C 293 146 335 180 350 220 C 315 208 293 202 267 223 C 240 244 235 285 200 300 Q 165 315 125 336 Q 87 355 65 356Z',
    glaze(169, 170, 227, 342, '#adc8ae', '#73968f'),
    '#826b70',
    2
  );
  shell(212, 240, 36, -0.8, '#b48b65', '#c96c50', '#ddb685');
  shell(120, 314, 38, -0.6, '#d2b48b', '#a97e64', '#dac496');
  brush(
    ctx,
    'M 28 351 Q 87 362 128 334 Q 164 288 212 285 C 246 279 278 243 302 229 C 345 200 397 225 402 265 C 409 292 388 320 358 331 Q 321 357 305 406 Q 265 471 201 468 Q 169 444 113 468 Q 65 492 21 460Z',
    glaze(234, 260, 203, 458, '#333e60', '#66415b')
  );
  brush(
    ctx,
    'M 214 280 C 244 264 252 222 294 207 C 332 194 363 219 374 243 Q 379 264 366 280 Q 348 262 325 270 Q 340 285 345 297 Q 333 287 301 291 Q 262 282 214 280Z',
    glaze(244, 234, 309, 291, '#648c99', '#3d6b82'),
    '#746778',
    2
  );
  shell(274, 255, 28, -1, '#51758a', '#407183', '#95afa2');
  dots(292, 256, 43, 3.1, 5.4, 13, '#647f8a', '#415f79', 3.5);
  // Repeated narrow curved ribs follow the shell's volume instead of a flat screen pattern.
  for (let k = 0; k < 15; k++) {
    const p = k / 15;
    brush(
      ctx,
      `M ${299 + k * 2.9} ${212 + p * p * 6} Q ${326 + k * 3.0} ${212 + p * 9} ${341 + k * 1.8} ${246 + p * 22}`,
      null,
      k % 2 ? '#866e76' : '#6f687c',
      1.7
    );
  }
  brush(
    ctx,
    'M 164 302 Q 195 275 236 278 Q 285 282 311 282 C 338 282 351 301 344 323 Q 337 346 316 338 Q 303 332 311 317 Q 316 306 325 310 Q 332 317 325 321 Q 341 318 331 303 Q 322 292 301 300 C 276 312 246 344 215 344 Q 187 343 164 328Z',
    '#44455e',
    '#4d657b',
    2.2
  );
  const eye = ctx.createRadialGradient(231, 309, 0, 231, 309, 12);
  eye.addColorStop(0, '#cfb39a');
  eye.addColorStop(0.4, '#b18479');
  eye.addColorStop(1, 'rgba(108,77,87,0)');
  ctx.fillStyle = eye;
  ctx.fillRect(218, 296, 26, 26);
  brush(
    ctx,
    'M 171 356 C 202 354 233 349 255 340 C 265 321 280 319 298 328 Q 322 343 331 377 C 323 356 299 345 277 355 C 233 371 228 422 190 433 Q 155 434 142 416 Q 147 393 171 356Z',
    '#677a91'
  );
  brush(
    ctx,
    'M 87 444 Q 110 374 156 363 Q 186 350 205 374 C 184 374 176 388 190 409 C 202 429 227 425 242 407 C 264 386 275 385 288 397 Q 311 427 273 472 C 245 501 195 509 151 491 C 128 482 99 462 87 444Z',
    glaze(123, 381, 246, 487, '#804752', '#a15352')
  );
  brush(
    ctx,
    'M 187 412 Q 193 388 218 389 C 250 388 271 416 257 450 Q 243 472 215 479 Q 246 449 233 425 Q 218 402 201 421Z',
    '#8e6695',
    '#6d5579',
    2
  );
  brush(
    ctx,
    'M 214 362 Q 230 341 241 358 Q 250 369 254 382 Q 265 406 307 396 Q 320 394 331 409 Q 308 453 284 445 Q 261 434 251 418 Q 238 395 228 389 Q 202 399 190 423 L 176 420Z',
    glaze(204, 350, 318, 447, '#a0a068', '#668b86')
  );
  dots(227, 387, 23, 2.9, 5.8, 6, '#61656e', '#3f5269', 5.6);
  dots(296, 394, 35, 0.3, 2.6, 7, '#687783', '#424c67', 5.3);
  brush(
    ctx,
    'M 356 98 Q 397 133 441 164 Q 482 201 470 252 Q 443 305 391 284 C 354 272 351 238 352 218 Q 333 167 356 98Z',
    glaze(359, 102, 439, 260, '#785661', '#814f4e')
  );
  shell(400, 234, 49, 1.1, '#714c50', '#87916c', '#aba07e');
  shell(397, 324, 50, 1.75, '#67505b', '#967967', '#b58f71');
  brush(
    ctx,
    'M 344 357 C 380 356 389 379 420 368 C 441 367 456 343 468 332 L 488 565 Q 437 528 408 570 L 347 577Z',
    '#a9a36a',
    '#83765a',
    3
  );
  shell(413, 386, 47, 0.4, '#524750', '#a99966', '#c2af79');
  dots(416, 406, 31, 0.04, 2.88, 7, '#857968', '#5c5360', 4.5);
  brush(
    ctx,
    'M -70 532 Q -2 490 50 502 Q 101 526 129 492 Q 141 469 132 444 C 163 513 105 563 144 608 L -80 622Z',
    '#527e8a',
    '#695b78',
    3
  );
  shell(197, 521, 52, -1.25, '#584c61', '#a68769', '#cfaa79');
  shell(300, 547, 64, 1.01, '#5c5265', '#768a9b', '#b0abaa');
  for (let k = 0; k < 95; k++) {
    const x = r() * 490 - 20,
      y = 475 + r() * 180,
      s = 1 + r() * 3.6;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fillStyle = k % 3 ? '#a78e83' : '#84a39c';
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.scale(w / W, h / H);
  patina(ctx, W, H, seed + 81);
  ctx.restore();
  paintCharts.set(c, samples.wall);
  return c;
}
