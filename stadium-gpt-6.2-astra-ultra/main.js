import * as THREE from './vendor/three.module.min.js';
import { buildBowl } from './bowl.js';
import { buildSection } from './section.js';
import { buildMatch } from './match.js';
import { buildSite } from './site.js';
import { buildDistrict } from './district.js';
import { buildFixtures } from './fixtures.js';
import { createCamera } from './camera.js';
import { photographicFinish } from './finish.js';
import { graphic } from './construction.js';

const host = document.getElementById('experience'),
  canvas = document.getElementById('world'),
  loading = document.getElementById('loading');
const smooth = (v) => v * v * (3 - 2 * v);
let diagnostic;
export function inspect() {
  return diagnostic;
}

function build() {
  const T = THREE,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 0.5, 1800);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const hemi = new T.HemisphereLight('#ebf2fa', '#9c9382', 1.23);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#ffead0', 3.35);
  sun.position.set(-107, 87, 36);
  sun.castShadow = true;
  scene.add(sun, sun.target);
  const sh = sun.shadow;
  Object.assign(sh.camera, { left: -110, right: 110, top: 107, bottom: -107, near: 10, far: 310 });
  sh.camera.updateProjectionMatrix();
  sh.mapSize.set(3072, 3072);
  sh.bias = -0.00013;
  sh.normalBias = 0.095;
  sh.radius = 1.25;
  const rim = new T.DirectionalLight('#bfdbf1', 0.36);
  rim.position.set(60, 44, -90);
  scene.add(rim);
  const env = graphic(T, 256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#bacad7');
    grad.addColorStop(0.42, '#dce5e4');
    grad.addColorStop(0.52, '#a4a69c');
    grad.addColorStop(0.65, '#525653');
    grad.addColorStop(1, '#737369');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const key = ctx.createRadialGradient(66, 34, 0, 66, 34, 30);
    key.addColorStop(0, '#fff5db');
    key.addColorStop(1, '#ffffff00');
    ctx.fillStyle = key;
    ctx.fillRect(0, 0, w, h);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const envTarget = pmrem.fromEquirectangular(env);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.24;
  env.dispose();
  pmrem.dispose();
  const ctx = { THREE: T, scene, renderer, camera };
  buildSite(ctx);
  const updates = [
    buildSection(ctx),
    buildMatch(ctx),
    buildBowl(ctx),
    buildDistrict(ctx),
    buildFixtures(ctx)
  ];
  // Detached diffuse shadow on the studio floor anchors the floating section.
  const shadowMap = graphic(T, 256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(0,0,0,.78)');
    grad.addColorStop(0.42, 'rgba(0,0,0,.64)');
    grad.addColorStop(0.73, 'rgba(0,0,0,.27)');
    grad.addColorStop(1, 'transparent');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const floor = new T.Mesh(
    new T.PlaneGeometry(257, 195),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, toneMapped: false })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(9, -35, 4);
  floor.renderOrder = -5;
  scene.add(floor);
  const controls = createCamera(T, camera, canvas);
  const finish = photographicFinish(T, renderer, camera);
  let density = Math.min(window.devicePixelRatio || 1, 1.8);
  let sampledSeconds = 0,
    sampledFrames = 0;
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    renderer.setPixelRatio(density);
    renderer.setSize(w, h, false);
    controls.resize(w, h);
    finish.resize();
  }
  resize();
  new ResizeObserver(resize).observe(host);
  const fullscreen = document.getElementById('fullscreen');
  if (!document.fullscreenEnabled) fullscreen.hidden = true;
  fullscreen.onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else host.requestFullscreen().catch(() => {});
  };
  document.addEventListener('fullscreenchange', () => {
    const str = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreen.setAttribute('aria-label', str);
    fullscreen.title = str;
  });
  let night = 0,
    from = 0,
    to = 0,
    transition = 1,
    previous = performance.now() / 1000,
    time = 9,
    frozen = false,
    lastShadow = -2;
  const daySky = new T.Color('#e4eff6'),
    nightSky = new T.Color('#929bb7'),
    dayGround = new T.Color('#a39a83'),
    nightGround = new T.Color('#8c6a59');
  const sunTint = new T.Color('#ffdaad'),
    nightTint = new T.Color('#afcaff'),
    amber = new T.Color('#ffb88b');
  function setMode(value, immediate = false) {
    from = night;
    to = value;
    transition = immediate ? 1 : 0;
    if (immediate) night = value;
    document.getElementById('day').setAttribute('aria-pressed', String(value === 0));
    document.getElementById('night').setAttribute('aria-pressed', String(value === 1));
  }
  document.getElementById('day').onclick = () => setMode(0);
  document.getElementById('night').onclick = () => setMode(1);
  function light(n) {
    hemi.color.lerpColors(daySky, nightSky, n);
    hemi.groundColor.lerpColors(dayGround, nightGround, n);
    hemi.intensity = 0.92 - 0.39 * n;
    sun.color.lerpColors(sunTint, nightTint, n).lerp(amber, Math.sin(n * Math.PI) * 0.55);
    sun.intensity = 3.58 * (1 - n) * (1 - n) + 0.17 * n;
    rim.intensity = 0.38 + 0.09 * n;
    scene.environmentIntensity = 0.25 - 0.17 * n;
    renderer.toneMappingExposure = 1.08 + n * 0.13;
    host.style.setProperty('--night', n.toFixed(4));
  }
  function render(now) {
    const elapsed = Math.max(0, now - previous),
      dt = Math.min(elapsed, 0.15);
    previous = now;
    if (elapsed > 0 && elapsed < 0.18 && transition === 1) {
      sampledSeconds += elapsed;
      sampledFrames++;
      if (sampledFrames === 120) {
        if (sampledSeconds / sampledFrames > 0.039 && density > 0.89) {
          density = Math.max(0.88, density * 0.84);
          resize();
        }
        sampledSeconds = 0;
        sampledFrames = 0;
      }
    }
    if (!frozen) time = (time + dt) % 120;
    if (transition < 1) {
      transition = Math.min(1, transition + dt / 2.65);
      night = from + (to - from) * smooth(transition);
    }
    light(night);
    controls.update(dt, now);
    for (const update of updates) update(time, night);
    if (now - lastShadow > 1 / 15) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
    }
    finish.draw(scene, night);
  }
  diagnostic = {
    scene,
    camera,
    renderer,
    controls,
    freeze(t) {
      time = ((t % 120) + 120) % 120;
      frozen = true;
      lastShadow = -2;
    },
    resume() {
      frozen = false;
    },
    setMode,
    get state() {
      return { time, night, ...controls.state };
    }
  };
  controls.update(1, previous);
  render(previous);
  loading.hidden = true;
  host.dataset.ready = 'true';
  renderer.setAnimationLoop((ms) => {
    if (!document.hidden) render(ms / 1000);
    else previous = ms / 1000;
  });
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      build();
    } catch (error) {
      loading.textContent = 'The stadium needs WebGL 2. Enable hardware acceleration and reload.';
      console.error(error);
    }
  })
);
