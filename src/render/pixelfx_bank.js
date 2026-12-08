// PixelFxBank: the game's pixelfx effects, baked to canvas frames on demand and played back by FxSystem.
// Recipes pick an effect, a Hollow Oath palette, seed variants and a time budget. Baking is lazy (first use) and
// can also be done ahead of time with prewarm(msBudget), so the first parry never hitches.
// Dark-gothic palette rules: deep crimson for flesh, tarnished gold for parry-able / armour, pale blue for magic, steel for blocks.
import { bakeEffect, frameBytes } from './pixelfx_bake.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as parry from '../vendor/pixelfx/fx/impacts/parry.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as groundSlam from '../vendor/pixelfx/fx/impacts/ground-slam.js';

// ramps run dark -> bright (pixelfx convention); the effects resample them to whatever length they need
export const RAMPS = {
  crimson: ['#14060c', '#4a0a14', '#7a0e1e', '#a8142a', '#d42a3c', '#ff5a4a', '#ff9a86', '#ffffff'],
  gold:    ['#1c1206', '#5a3a0e', '#a8741a', '#d4a030', '#ffd75a', '#fff1b0', '#ffffff'],
  frost:   ['#08121e', '#14304a', '#2f5f8a', '#5a98c4', '#7ec0e8', '#c4ecff', '#ffffff'],
  steel:   ['#12111a', '#2e2c3a', '#545262', '#8a8794', '#a19eb0', '#cfcbd8', '#ffffff'],
  ember:   ['#1c0a06', '#5a1c0e', '#a8401a', '#e8702a', '#ff9a3a', '#ffd75a', '#ffffff'],
};

// seeds are visual-only variety; light < 1 keeps glow restrained (the brief says avoid excessive glow)
export const RECIPES = {
  'hit.flesh':  { mod: hitSpark, ramp: 'crimson', seeds: [4, 9, 23], height: 16, light: 0.55, fps: 30 },
  'hit.heavy':  { mod: critHit,  ramp: 'crimson', seeds: [3],        height: 20, light: 0.5,  fps: 30 },
  'hit.armor':  { mod: hitSpark, ramp: 'gold',    seeds: [5],        height: 16, light: 0.5,  fps: 30 },
  'hit.frost':  { mod: hitSpark, ramp: 'frost',   seeds: [6],        height: 14, light: 0.5,  fps: 30 },
  'hit.ember':  { mod: hitSpark, ramp: 'ember',   seeds: [7],        height: 14, light: 0.5,  fps: 30 },
  'hit.hurt':   { mod: hitSpark, ramp: 'crimson', seeds: [8],        height: 16, light: 0.45, fps: 30 },
  'block':      { mod: hitSpark, ramp: 'steel',   seeds: [10],       height: 14, light: 0.4,  fps: 30 },
  'parry':      { mod: parry,    ramp: 'gold',    seeds: [11, 31],   height: 14, light: 0.6,  fps: 30 },
  'counter':    { mod: critHit,  ramp: 'gold',    seeds: [13],       height: 16, light: 0.6,  fps: 30 },
  'slam':       { mod: groundSlam, ramp: null,    seeds: [5],        height: 0,  light: 0.6,  fps: 15, maxT: 1.2, opts: { palette: RAMPS.ember, stone: '#4a3f69', reach: 90 } },
};

// mirrored playback is done at draw time (ctx.scale(-1, 1)), so each clip is baked once, facing right
const clipKey = (name, seedIdx) => `${name}|${seedIdx}`;

export class PixelFxBank {
  constructor(makeCanvas = defaultCanvas) {
    this.makeCanvas = makeCanvas;
    this.cache = new Map();
    this.queue = [];
    for (const name of Object.keys(RECIPES)) for (let s = 0; s < RECIPES[name].seeds.length; s++) this.queue.push([name, s]);
    this.bakeMs = 0; this.bytes = 0;
  }

  has(name) { return !!RECIPES[name]; }
  recipe(name) { return RECIPES[name]; }
  seedCount(name) { return RECIPES[name].seeds.length; }

  /** Baked clip for (recipe, seed index), facing right. Bakes on first request. */
  clip(name, seedIdx = 0) {
    const key = clipKey(name, seedIdx);
    let c = this.cache.get(key);
    if (!c) { c = this._bake(name, seedIdx); this.cache.set(key, c); }
    return c;
  }

  _bake(name, seedIdx) {
    const r = RECIPES[name];
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const o = { seed: r.seeds[seedIdx], light: r.light, ...(r.ramp ? { palette: RAMPS[r.ramp] } : {}), ...(r.height !== undefined && name !== 'slam' ? { height: r.height } : {}), ...(r.opts || {}) };
    const baked = bakeEffect(r.mod, o, { fps: r.fps, maxT: r.maxT });
    this.bakeMs += (typeof performance !== 'undefined' ? performance : Date).now() - t0;
    this.bytes += frameBytes(baked);
    const frames = baked.frames.map((f) => {
      if (!f.data) return { x: 0, y: 0, w: 0, h: 0, canvas: null };
      const cv = this.makeCanvas(f.w, f.h), cx = cv.getContext('2d');
      cx.putImageData(new ImageData(f.data, f.w, f.h), 0, 0);
      return { x: f.x, y: f.y, w: f.w, h: f.h, canvas: cv };
    });
    return { name, fps: baked.fps, duration: baked.duration, frames, height: r.height || 0, fadeTail: r.maxT ? 0.3 : 0 };
  }

  /** Bake queued clips until the time budget (ms) is spent. Returns true when everything is ready. */
  prewarm(msBudget = 4) {
    const now = () => (typeof performance !== 'undefined' ? performance : Date).now();
    const t0 = now();
    while (this.queue.length && now() - t0 < msBudget) {
      const [name, s] = this.queue.shift();
      this.clip(name, s);
    }
    return this.queue.length === 0;
  }
}

function defaultCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
