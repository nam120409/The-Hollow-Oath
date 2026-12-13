// PixelFxBank: the game's pixelfx effects, baked to canvas frames on demand and played back by FxSystem.
// Recipes pick an effect, a Hollow Oath palette, seed variants and a time budget. Baking is lazy (first use) and
// can also be done ahead of time with prewarm(msBudget), so the first parry never hitches.
// Dark-gothic palette rules: deep crimson for flesh and the Oath, tarnished gold for parry-able / armour / the bell,
// pale blue for magic and souls, steel for blocks.
//
// Recipe fields: mod, ramp (RAMPS key), seeds, height (effect option), opts (extra effect options, win over the rest),
// anchor (pixels the play point sits above the effect origin; defaults to `height`), loop, fps, maxT, light.
import { bakeEffect, frameBytes } from './pixelfx_bake.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as parry from '../vendor/pixelfx/fx/impacts/parry.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as groundSlam from '../vendor/pixelfx/fx/impacts/ground-slam.js';
import * as deathOrganic from './gamefx/death-organic.js';
import * as deathArmored from './gamefx/death-armored.js';
import * as deathUndead from './gamefx/death-undead.js';
import * as soulRise from './gamefx/soul-rise.js';
import * as oathBurst from './gamefx/oath-burst.js';
import * as oathAura from './gamefx/oath-aura.js';
import * as oathFade from './gamefx/oath-fade.js';
import * as slashArc from './gamefx/slash-arc.js';
import * as slashThrust from './gamefx/slash-thrust.js';
import * as slashSpin from './gamefx/slash-spin.js';
import * as bellToll from './gamefx/bell-toll.js';
import * as phaseCrack from './gamefx/phase-crack.js';
import * as bossDeath from './gamefx/boss-death.js';
import * as crownBurst from './gamefx/crown-burst.js';
import * as sealShatter from './gamefx/seal-shatter.js';
import * as pillarLight from './gamefx/pillar-light.js';
import * as kingAura from './gamefx/king-aura.js';

// ramps run dark -> bright (pixelfx convention); the effects resample them to whatever length they need
export const RAMPS = {
  crimson: ['#14060c', '#4a0a14', '#7a0e1e', '#a8142a', '#d42a3c', '#ff5a4a', '#ff9a86', '#ffffff'],
  gold:    ['#1c1206', '#5a3a0e', '#a8741a', '#d4a030', '#ffd75a', '#fff1b0', '#ffffff'],
  frost:   ['#08121e', '#14304a', '#2f5f8a', '#5a98c4', '#7ec0e8', '#c4ecff', '#ffffff'],
  steel:   ['#12111a', '#2e2c3a', '#545262', '#8a8794', '#a19eb0', '#cfcbd8', '#ffffff'],
  ember:   ['#1c0a06', '#5a1c0e', '#a8401a', '#e8702a', '#ff9a3a', '#ffd75a', '#ffffff'],
  slashFrost: ['#0c1a2c', '#17324c', '#2f5f8a', '#5a98c4', '#9cd4f0', '#d8f2ff', '#ffffff'],
  slashOath:  ['#14040a', '#4a0a14', '#7a0e1e', '#b01a30', '#e0402e', '#ff9a86', '#ffffff'],
  slashGold:  ['#1c1206', '#5a3a0e', '#a8741a', '#d4a030', '#ffd75a', '#fff1b0', '#ffffff'],
  ivory:   ['#14100a', '#3a3020', '#7a6a48', '#b8a070', '#e6d49a', '#fff1c8', '#fffbea', '#ffffff'],
  violet:  ['#0c0814', '#241838', '#3e2a5c', '#5e4488', '#8668b0', '#b098d4', '#dccaf0', '#ffffff'],
};
const SPARKS = {
  n: ['#ffffff', '#d8f2ff', '#7ec0e8', '#2f5f8a'],
  o: ['#ffffff', '#ffc8b0', '#ff6a4a', '#a8142a'],
  k: ['#ffffff', '#fff1b0', '#ffd75a', '#a8741a'],
};
const SLASH_RAMP = { n: 'slashFrost', o: 'slashOath', k: 'slashGold' };

// slash silhouettes: each attack has its own shape, reach and weight; the colour variant is separate
// (n = frost steel, o = Oath crimson, k = King's Ruin gold)
export const ARC = {
  slash1:      { radius: 26, a0: -2.3, a1: 0.9,  sy: 0.55, rot: -0.2,  W: 7,  sweep: 0.05, hold: 0.03, trail: 0.16, sparksN: 5 },
  slash2:      { radius: 26, a0: 2.2,  a1: -0.9, sy: 0.55, rot: 0.2,   W: 7,  sweep: 0.05, hold: 0.03, trail: 0.16, sparksN: 5 },
  slash3:      { radius: 33, a0: -2.7, a1: 1.1,  sy: 0.7,  rot: -0.3,  W: 11, sweep: 0.06, hold: 0.04, trail: 0.2,  sparksN: 10 },
  slashHeavy:  { radius: 38, a0: -3.0, a1: 1.25, sy: 0.95, rot: -0.55, W: 15, sweep: 0.08, hold: 0.06, trail: 0.26, sparksN: 12 },
  slashAir:    { radius: 28, a0: -1.0, a1: 2.0,  sy: 0.6,  rot: 0.75,  W: 8,  sweep: 0.05, hold: 0.03, trail: 0.18, sparksN: 6 },
  kslash1:     { radius: 34, a0: -2.4, a1: 0.9,  sy: 0.6,  rot: -0.2,  W: 10, sweep: 0.07, hold: 0.05, trail: 0.22, sparksN: 8 },
  kslash2:     { radius: 38, a0: 2.3,  a1: -1.0, sy: 0.6,  rot: 0.2,   W: 12, sweep: 0.08, hold: 0.05, trail: 0.24, sparksN: 9 },
  kslashHeavy: { radius: 44, a0: -3.0, a1: 1.2,  sy: 0.95, rot: -0.55, W: 17, sweep: 0.09, hold: 0.07, trail: 0.3,  sparksN: 14 },
  kslashAir:   { radius: 34, a0: -1.0, a1: 2.1,  sy: 0.6,  rot: 0.75,  W: 11, sweep: 0.06, hold: 0.04, trail: 0.22, sparksN: 8 },
};

// seeds are visual-only variety; light < 1 keeps glow restrained (the brief says avoid excessive glow)
export const RECIPES = {
  // --- impacts (milestone 1)
  'hit.flesh':  { mod: hitSpark, ramp: 'crimson', seeds: [4, 9, 23], height: 16, light: 0.55, fps: 36 },
  'hit.heavy':  { mod: critHit,  ramp: 'crimson', seeds: [3],        height: 20, light: 0.5,  fps: 36 },
  'hit.armor':  { mod: hitSpark, ramp: 'gold',    seeds: [5],        height: 16, light: 0.5,  fps: 36 },
  'hit.frost':  { mod: hitSpark, ramp: 'frost',   seeds: [6],        height: 14, light: 0.5,  fps: 36 },
  'hit.ember':  { mod: hitSpark, ramp: 'ember',   seeds: [7],        height: 14, light: 0.5,  fps: 36 },
  'hit.hurt':   { mod: hitSpark, ramp: 'crimson', seeds: [8],        height: 16, light: 0.45, fps: 36 },
  'block':      { mod: hitSpark, ramp: 'steel',   seeds: [10],       height: 14, light: 0.4,  fps: 36 },
  'parry':      { mod: parry,    ramp: 'gold',    seeds: [11, 31],   height: 14, light: 0.6,  fps: 36 },
  'counter':    { mod: critHit,  ramp: 'gold',    seeds: [13],       height: 16, light: 0.6,  fps: 36 },
  'slam':       { mod: groundSlam, seeds: [5], anchor: 0, light: 0.6, fps: 24, maxT: 1.2, opts: { palette: RAMPS.ember, stone: '#4a3f69', reach: 90 } },
  // --- enemy deaths: the play point is the floor under the body
  'death.organic': { mod: deathOrganic, seeds: [21, 22, 23], anchor: 0, light: 0.5, fps: 30 },
  'death.armored': { mod: deathArmored, seeds: [33, 34],     anchor: 0, light: 0.5, fps: 30 },
  'death.undead':  { mod: deathUndead,  seeds: [45, 46],     anchor: 0, light: 0.5, fps: 30 },
  'soul.rise':     { mod: soulRise,     seeds: [8, 9],       anchor: 0, light: 0.6, fps: 30, opts: { height: 56 } },
  // --- Oath
  'oath.burst': { mod: oathBurst, seeds: [61], anchor: 0, light: 0.6, fps: 30 },
  'oath.fade':  { mod: oathFade,  seeds: [81], anchor: 0, light: 0.5, fps: 30 },
  'oath.aura':  { mod: oathAura,  seeds: [71], anchor: 0, light: 0.6, fps: 30, loop: true },
  // --- boss
  'boss.toll':  { mod: bellToll,   seeds: [91],  anchor: 0,  light: 0.6, fps: 30, opts: { height: 20 } },
  'boss.crack': { mod: phaseCrack, seeds: [101], anchor: 30, light: 0.6, fps: 24, opts: { height: 30 } },
  'boss.death': { mod: bossDeath,  seeds: [111], anchor: 0,  light: 0.6, fps: 20, opts: { height: 34 } },
  // --- Stage 03: the Hollow King and the Last Sanctuary
  'crown.burst':  { mod: crownBurst,  ramp: 'ivory', seeds: [121], anchor: 0, light: 0.6, fps: 30 },
  'seal.shatter': { mod: sealShatter, ramp: 'ivory', seeds: [151], anchor: 0, light: 0.6, fps: 24 },
  'pillar.light': { mod: pillarLight, ramp: 'ivory', seeds: [131, 132], anchor: 0, light: 0.5, fps: 30 },
  'king.aura':    { mod: kingAura,    ramp: 'violet', seeds: [141], anchor: 0, light: 0.4, fps: 30, loop: true },
  // --- thrust and spin (the arc recipes are added below); thrust starts at the play point, spin is centred on it
  'slash.spin.n':    { mod: slashSpin,   seeds: [7], anchor: 0, light: 0.5, fps: 36, maxT: 0.45, opts: { palette: RAMPS.slashFrost, sparks: SPARKS.n, radius: 36, W: 6 } },
  'slash.spin.o':    { mod: slashSpin,   seeds: [7], anchor: 0, light: 0.5, fps: 36, maxT: 0.45, opts: { palette: RAMPS.slashOath,  sparks: SPARKS.o, radius: 36, W: 6 } },
  'slash.thrust.n':  { mod: slashThrust, seeds: [5], anchor: 0, light: 0.5, fps: 36, maxT: 0.35, opts: { palette: RAMPS.slashFrost, sparks: SPARKS.n, len: 60, W: 3 } },
  'slash.thrust.o':  { mod: slashThrust, seeds: [5], anchor: 0, light: 0.5, fps: 36, maxT: 0.35, opts: { palette: RAMPS.slashOath,  sparks: SPARKS.o, len: 60, W: 3 } },
  'slash.kthrust.k': { mod: slashThrust, seeds: [5], anchor: 0, light: 0.5, fps: 36, maxT: 0.35, opts: { palette: RAMPS.slashGold,  sparks: SPARKS.k, len: 70, W: 4.5 } },
  'slash.kthrust.o': { mod: slashThrust, seeds: [5], anchor: 0, light: 0.5, fps: 36, maxT: 0.35, opts: { palette: RAMPS.slashOath,  sparks: SPARKS.o, len: 70, W: 4.5 } },
};
for (const [name, shape] of Object.entries(ARC)) {
  const variants = name.startsWith('k') ? ['k', 'o'] : ['n', 'o'];
  for (const v of variants) {
    RECIPES[`slash.${name}.${v}`] = { mod: slashArc, seeds: [3], anchor: 0, light: 0.5, fps: 36, maxT: 0.42, opts: { ...shape, palette: RAMPS[SLASH_RAMP[v]], sparks: SPARKS[v] } };
  }
}

// mirrored playback is done at draw time (ctx.scale(-1, 1)), so each clip is baked once, facing right
const clipKey = (name, seedIdx) => `${name}|${seedIdx}`;
const now = () => (typeof performance !== 'undefined' ? performance : Date).now();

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
    const t0 = now();
    const o = {
      seed: r.seeds[seedIdx], light: r.light,
      ...(r.ramp ? { palette: RAMPS[r.ramp] } : {}),
      ...(r.height !== undefined ? { height: r.height } : {}),
      ...(r.opts || {}),
    };
    let baked;
    try { baked = bakeEffect(r.mod, o, { fps: r.fps, maxT: r.maxT }); }
    catch (err) { console.warn('pixelfx bake failed:', name, err); return { name, fps: r.fps || 30, duration: 0.1, loop: false, frames: [{ x: 0, y: 0, w: 0, h: 0, canvas: null }], height: 0, fadeTail: 0 }; }
    this.bakeMs += now() - t0;
    this.bytes += frameBytes(baked);
    const frames = baked.frames.map((f) => {
      if (!f.data) return { x: 0, y: 0, w: 0, h: 0, canvas: null };
      const cv = this.makeCanvas(f.w, f.h), cx = cv.getContext('2d');
      cx.putImageData(new ImageData(f.data, f.w, f.h), 0, 0);
      return { x: f.x, y: f.y, w: f.w, h: f.h, canvas: cv };
    });
    // `height` is the anchor FxSystem.play uses: how far above the effect origin the play point sits
    return {
      name, fps: baked.fps, duration: baked.duration, loop: !!baked.loop, frames,
      height: r.anchor ?? r.height ?? 0, fadeTail: baked.loop ? 0 : (r.maxT ? 0.3 : 0.1),
    };
  }

  /** Bake queued clips until the time budget (ms) is spent. Returns true when everything is ready. */
  prewarm(msBudget = 4) {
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
