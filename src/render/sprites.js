// Sprite bank: holds every generated frame, with cached mirrored and flash variants.
import { flipH, tinted } from './pix.js';
import { buildActors } from './sprites_actors.js';
import { buildBoss } from './sprites_boss.js';
import { buildMisc } from './sprites_misc.js';
import { buildHollow } from './sprites_hollow.js';
import { buildSanctuary } from './sprites_sanctuary.js';
import { buildFoundry } from './sprites_foundry.js';
import { buildWarden } from './sprites_warden.js';
import { buildMuster } from './sprites_muster.js';

export class SpriteBank {
  constructor() { this.sets = new Map(); this.cache = new Map(); this.warned = new Set(); }
  add(key, frames) { this.sets.set(key, frames); }
  has(key) { return this.sets.has(key); }
  count(key) { const s = this.sets.get(key); return s ? s.length : 0; }
  frame(key, idx = 0, flip = false) {
    const s = this.sets.get(key);
    if (!s) {
      if (!this.warned.has(key)) { this.warned.add(key); console.warn('[sprites] missing set', key); }
      return null;
    }
    const i = Math.max(0, Math.min(s.length - 1, idx | 0));
    if (!flip) return s[i];
    const k = key + '|' + i + '|f';
    let c = this.cache.get(k);
    if (!c) { c = flipH(s[i]); this.cache.set(k, c); }
    return c;
  }
  /** Solid colour silhouette of a frame (hit flash). */
  flash(key, idx, flip, color = '#ffffff') {
    const k = key + '|' + idx + '|' + flip + '|' + color;
    let c = this.cache.get(k);
    if (!c) { const f = this.frame(key, idx, flip); if (!f) return null; c = tinted(f, color, 0.85); this.cache.set(k, c); }
    return c;
  }
}

export function buildAllSprites() {
  const bank = new SpriteBank();
  buildActors(bank);
  buildBoss(bank);
  buildMisc(bank);
  buildHollow(bank);
  buildSanctuary(bank);
  buildFoundry(bank);
  buildWarden(bank);
  buildMuster(bank);
  return bank;
}
