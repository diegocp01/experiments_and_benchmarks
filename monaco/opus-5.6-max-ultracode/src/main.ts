import { Game, Q } from './game/Game.ts';
const bar = document.getElementById('loadbar')!, msg = document.getElementById('loadmsg')!, load = document.getElementById('load')!; const game = new Game(); (window as any).__MGP__ = game;
addEventListener('error', (e) => game.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => game.errors.push(String((e as any).reason?.message ?? (e as any).reason)));
(async () => {
  if (!(navigator as any).gpu) { msg.textContent = 'This experience needs WebGPU. Open it in a current version of Chrome, Edge or Safari.'; return; }
  try { await game.load((k, m) => { bar.style.width = Math.round(k * 100) + '%'; msg.textContent = m; }); } catch (e: any) { console.error(e); msg.textContent = 'Could not start: ' + (e?.message ?? e); (window as any).__failed = String(e?.stack ?? e); return; }
  game.begin(!Q.has('race')); const dev = async () => { if (!(game as any).dev) { const { Dev } = await import('./game/Dev.ts'); (game as any).dev = new Dev(game); } return (game as any).dev; }; if (Q.has('dev') || Q.has('scene')) { const d = await dev(); if (Q.has('dev')) d.toggle(true); if (Q.has('scene')) d.run(Q.get('scene')); } else addEventListener('keydown', async function f(e) { if (e.code === 'Backquote') { removeEventListener('keydown', f); (await dev()).toggle(true); } }); if (Q.has('manual')) game.manual = true; else game.run(); load.classList.add('off'); setTimeout(() => load.remove(), 1400); (window as any).__ready = true;
})();
