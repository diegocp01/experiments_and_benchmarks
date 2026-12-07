const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createCamera(T, camera, canvas) {
  const look = new T.Vector3(),
    endLook = new T.Vector3();
  const homeYaw = 0.55,
    homeTilt = 0.54;
  let yaw = homeYaw,
    targetYaw = yaw,
    tilt = homeTilt,
    targetTilt = tilt,
    zoom = 1,
    targetZoom = 1;
  let touched = performance.now() / 1000,
    auto = 0,
    baseDistance = 240,
    currentView = 'overview',
    offset = 0.034;
  const pointers = new Map();
  const presets = {
    overview: { yaw: homeYaw, tilt: homeTilt, zoom: 1, point: [1, -1, -4], label: 'Overview' },
    pitch: { yaw: -0.34, tilt: 0.42, zoom: 2.41, point: [0, 0.7, 1], label: 'The match' },
    crowd: { yaw: -0.13, tilt: 0.17, zoom: 4.65, point: [-8, 10.2, -43], label: 'The grandstand' },
    section: { yaw: 0.175, tilt: 0.18, zoom: 2.52, point: [-3, -9.9, 45], label: 'Under the stands' },
    garage: { yaw: 0.26, tilt: 0.095, zoom: 3.24, point: [8, -18.3, 54], label: 'Parking deck' }
  };
  look.fromArray(presets.overview.point);
  endLook.copy(look);
  function input() {
    touched = performance.now() / 1000;
    auto = 0;
  }
  function choose(name, instant = false) {
    const p = presets[name];
    if (!p) return;
    input();
    currentView = name;
    document.getElementById('experience').dataset.view = name;
    targetYaw = yaw + Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
    targetTilt = p.tilt;
    targetZoom = p.zoom;
    endLook.fromArray(p.point);
    if (instant) {
      yaw = targetYaw;
      tilt = targetTilt;
      zoom = targetZoom;
      look.copy(endLook);
    }
    document.getElementById('view-label').textContent = p.label;
    for (const b of document.querySelectorAll('[data-view]'))
      b.setAttribute('aria-pressed', String(b.dataset.view === name));
  }
  function resize(w, h) {
    const aspect = w / h;
    const minHeight = aspect > 1 ? 118 : 112;
    const margin = aspect < 0.85 ? 1.14 : 1.39;
    const span = margin * Math.max(minHeight, 192 / aspect);
    baseDistance = span / (2 * Math.tan((camera.fov * Math.PI) / 360));
    offset = w < 660 && aspect < 1 ? 0.075 : 0.073;
    camera.aspect = aspect;
    camera.setViewOffset(w, h, 0, h * offset, w, h);
    camera.updateProjectionMatrix();
  }
  function changeZoom(scale) {
    input();
    targetZoom = clamp(targetZoom * scale, 0.65, 5.3);
  }
  function update(dt, now) {
    const idle = now - touched;
    if (pointers.size === 0 && idle > 4.2) {
      auto += (1 - auto) * (1 - Math.exp(-dt * 1.1));
      // Close-up views orbit more slowly so individual rooms stay in frame.
      targetYaw += ((TAU / 360) * dt * auto) / (currentView === 'overview' ? 1 : 1.8);
    }
    const ease = 1 - Math.exp(-dt * (pointers.size ? 21 : 6.5));
    yaw += (targetYaw - yaw) * ease;
    tilt += (targetTilt - tilt) * ease;
    zoom += (targetZoom - zoom) * ease;
    look.lerp(endLook, ease);
    const d = baseDistance / zoom,
      h = Math.cos(tilt) * d;
    camera.position.set(look.x + h * Math.sin(yaw), look.y + d * Math.sin(tilt), look.z + h * Math.cos(yaw));
    camera.focus = d;
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    input();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    document.getElementById('view-menu').hidden = true;
    document.getElementById('views').setAttribute('aria-expanded', 'false');
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    input();
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (pointers.size === 1) {
      targetYaw -= dx * 0.0065;
      targetTilt = clamp(targetTilt + dy * 0.005, 0.055, 1.22);
    } else if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
      const old = Math.hypot(p.x - other.x, p.y - other.y),
        next = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (old > 3 && next > 3) changeZoom(next / old);
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  function release(e) {
    if (pointers.delete(e.pointerId)) input();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      changeZoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -250, 250) * 0.0019));
    },
    { passive: false }
  );
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(e.key)) return;
    e.preventDefault();
    input();
    if (e.key === 'ArrowLeft') targetYaw -= 0.14;
    if (e.key === 'ArrowRight') targetYaw += 0.14;
    if (e.key === 'ArrowUp') targetTilt = clamp(targetTilt + 0.07, 0.055, 1.22);
    if (e.key === 'ArrowDown') targetTilt = clamp(targetTilt - 0.07, 0.055, 1.22);
    if (e.key === '+' || e.key === '=') changeZoom(1.2);
    if (e.key === '-') changeZoom(1 / 1.2);
    if (e.key === 'Home') choose('overview');
  });
  document.getElementById('zoom-out').onclick = () => changeZoom(1 / 1.22);
  document.getElementById('zoom-in').onclick = () => changeZoom(1.22);
  const vb = document.getElementById('views'),
    menu = document.getElementById('view-menu');
  const close = () => {
    menu.hidden = true;
    vb.setAttribute('aria-expanded', 'false');
  };
  vb.onclick = () => {
    menu.hidden = !menu.hidden;
    vb.setAttribute('aria-expanded', String(!menu.hidden));
  };
  for (const b of menu.querySelectorAll('button'))
    b.onclick = () => {
      choose(b.dataset.view);
      close();
      vb.focus();
    };
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.camera-tools')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      close();
      vb.focus();
    }
  });
  return {
    resize,
    update,
    choose,
    input,
    get state() {
      return { yaw, tilt, zoom, auto, view: currentView };
    }
  };
}
