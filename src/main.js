// Bootstrap: loads data, builds art, wires the app, runs the fixed-timestep loop and the canvas scaling.
import { Input } from './core/input.js';
import { VIEW_W, VIEW_H } from './core/util.js';
import { buildAllSprites } from './render/sprites.js';
import { FxSystem } from './render/particles.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio/audio.js';
import { SaveStore } from './save/save.js';
import { UI } from './ui/ui.js';
import { App, DT } from './app.js';

const canvas = document.getElementById('game');
const fatalBox = document.getElementById('fatal');
let stopped = false;

function showFatal(err) {
  stopped = true;
  console.error(err);
  document.getElementById('fatal-msg').textContent = String(err && err.stack ? err.stack : err).slice(0, 900);
  fatalBox.hidden = false;
}
window.addEventListener('error', (e) => showFatal(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showFatal(e.reason));
document.getElementById('fatal-reload').addEventListener('click', () => location.reload());

/** Integer scaling (in device pixels) keeps every art pixel the same size. Falls back to fractional on tiny windows. */
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  let scale = Math.floor(fit * dpr) / dpr;
  if (scale < 1 / dpr) scale = fit;
  if (scale < 1) scale = fit;
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}

async function loadJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r.json();
}

async function boot() {
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  resize(); window.addEventListener('resize', resize);

  const [data, stage, stage2, stage3, sanct, stage4, foundry, stage5, muster, journey] = await Promise.all([loadJSON('data/game.json'), loadJSON('data/stage01.json'), loadJSON('data/stage02.json'), loadJSON('data/stage03.json'), loadJSON('data/sanctuary.json'), loadJSON('data/stage04.json'), loadJSON('data/foundry.json'), loadJSON('data/stage05.json'), loadJSON('data/muster.json'), loadJSON('data/journey.json')]);
  data.journey = journey;   // play order, per-region names/boss text keys, portal lore
  Object.assign(data.enemies, sanct.enemies); data.king = sanct.king; Object.assign(data.text, sanct.text);
  Object.assign(data.enemies, foundry.enemies); data.smith = foundry.smith; Object.assign(data.text, foundry.text);
  Object.assign(data.enemies, muster.enemies); data.marshal = muster.marshal; Object.assign(data.text, muster.text);   // the Winter Muster (play-order stage 04, internal stage 5)   // the Foundry (play-order stage 03, internal stage 4)   // Stage 03 data is merged over the shared data
  const qa = new URLSearchParams(location.search).has('qa');
  const input = new Input(); input.attach(window);
  const audio = new AudioEngine();
  const unlock = () => audio.unlock();
  for (const ev of ['keydown', 'pointerdown']) window.addEventListener(ev, unlock, { passive: true });

  const bank = buildAllSprites();
  const fx = new FxSystem(bank);
  const renderer = new Renderer(bank, fx);
  const save = new SaveStore();
  const ui = new UI({ font: fx.font, bank, save, audio, data });
  const app = new App({ data, stage, stages: { 1: stage, 2: stage2, 3: stage3, 4: stage4, 5: stage5 }, input, audio, fx, renderer, ui, save, ctx, qa });
  window.addEventListener('keydown', (e) => { if (e.code === 'F3') { ui.debug = !ui.debug; e.preventDefault(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui.screen === 'play' && app.world.mode === 'play') ui.go('pause'); });
  canvas.focus();
  if (qa) window.__hollow = { app, input, audio, save, ui };

  let last = performance.now(), acc = 0, fps = 60, fxReady = false;
  function frame(now) {
    if (stopped) return;
    try {
      const raw = Math.min(0.25, (now - last) / 1000); last = now;
      acc += raw;
      let n = 0;
      while (acc >= DT && n < 6) { app.step(); acc -= DT; n++; }
      if (n === 6) acc = 0; // spiral-of-death guard
      fps += ((raw > 0 ? 1 / raw : 60) - fps) * 0.1;
      if (!fxReady) fxReady = fx.prewarm(3); // bake pixelfx clips a few ms per frame while the title screen is up
      app.render(acc / DT, raw, fps);
    } catch (e) { showFatal(e); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__booted = true;
}

boot().catch(showFatal);
