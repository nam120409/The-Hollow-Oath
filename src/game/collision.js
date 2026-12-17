// Tile collision. Pure logic, no DOM: usable from Node tests and bots.
import { TILE } from '../core/util.js';

export const TT = { EMPTY: 0, SOLID: 1, ONEWAY: 2, SPIKES: 3, FIRE: 4, BREAKABLE: 5, GATE: 6 };
export const THEME = { none: 0, earth: 1, stone: 2, ruin: 3, wood: 4, brick: 5, hollow: 6, crypt: 7, sanctum: 8, basalt: 9, rime: 10, frostiron: 11, slag: 12, furnace: 13 };   // 10-11: Winter Muster, 12-13: Ashen Foundry (palettes registered by their art modules)

export class TileMap {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.t = new Uint8Array(w * h);
    this.theme = new Uint8Array(w * h);
    this.version = 0; // bumped when tiles change so the renderer can rebuild its cache
  }
  idx(x, y) { return y * this.w + x; }
  get(x, y) {
    if (x < 0 || x >= this.w) return TT.SOLID; // world side walls
    if (y < 0 || y >= this.h) return TT.EMPTY;  // open above and below (pits)
    return this.t[y * this.w + x];
  }
  set(x, y, type, theme = 0) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.t[y * this.w + x] = type;
    if (theme) this.theme[y * this.w + x] = theme;
    this.version++;
  }
  fillRect(x, y, w, h, type, theme = 0) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, type, theme);
  }
  isSolidType(t) { return t === TT.SOLID || t === TT.BREAKABLE || t === TT.GATE; }
  solidAt(tx, ty) { return this.isSolidType(this.get(tx, ty)); }
  solidAtPx(px, py) { return this.solidAt(Math.floor(px / TILE), Math.floor(py / TILE)); }

  /** Is there solid ground (or a one-way platform) under world pixel x at row below y? */
  groundBelow(px, py) {
    const t = this.get(Math.floor(px / TILE), Math.floor(py / TILE));
    return this.isSolidType(t) || t === TT.ONEWAY;
  }

  /** Move entity on X, resolving against solid tiles. Returns true if blocked. */
  moveX(e, dx) {
    if (dx === 0) return false;
    e.x += dx;
    const ty0 = Math.floor(e.y / TILE), ty1 = Math.floor((e.y + e.h - 0.01) / TILE);
    if (dx > 0) {
      const tx = Math.floor((e.x + e.w - 0.001) / TILE);
      for (let ty = ty0; ty <= ty1; ty++) {
        if (this.solidAt(tx, ty)) { e.x = tx * TILE - e.w; return true; }
      }
    } else {
      const tx = Math.floor(e.x / TILE);
      for (let ty = ty0; ty <= ty1; ty++) {
        if (this.solidAt(tx, ty)) { e.x = (tx + 1) * TILE; return true; }
      }
    }
    return false;
  }

  /**
   * Move entity on Y. Returns 1 if landed on ground (moving down), -1 if bumped ceiling, 0 otherwise.
   * dropThrough lets the entity fall through one-way platforms.
   */
  moveY(e, dy, dropThrough = false) {
    const prevBottom = e.y + e.h;
    e.y += dy;
    const tx0 = Math.floor(e.x / TILE), tx1 = Math.floor((e.x + e.w - 0.01) / TILE);
    if (dy >= 0) {
      const ty = Math.floor((e.y + e.h - 0.001) / TILE);
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = this.get(tx, ty);
        if (this.isSolidType(t) || (t === TT.ONEWAY && !dropThrough && prevBottom <= ty * TILE + 0.5)) {
          e.y = ty * TILE - e.h;
          return 1;
        }
      }
    } else {
      const ty = Math.floor(e.y / TILE);
      for (let tx = tx0; tx <= tx1; tx++) {
        if (this.solidAt(tx, ty)) { e.y = (ty + 1) * TILE; return -1; }
      }
    }
    return 0;
  }

  /** Cheap check: is the entity standing on something right now? */
  onGround(e, dropThrough = false) {
    const ty = Math.floor((e.y + e.h + 0.5) / TILE);
    const tx0 = Math.floor(e.x / TILE), tx1 = Math.floor((e.x + e.w - 0.01) / TILE);
    for (let tx = tx0; tx <= tx1; tx++) {
      const t = this.get(tx, ty);
      if (this.isSolidType(t)) return true;
      if (t === TT.ONEWAY && !dropThrough && Math.abs(e.y + e.h - ty * TILE) < 1.01) return true;
    }
    return false;
  }

  /** Returns the hazard type overlapping the box, or 0. Spikes only hurt in the lower half-tile. */
  hazardAt(x, y, w, h) {
    const tx0 = Math.floor(x / TILE), tx1 = Math.floor((x + w - 0.01) / TILE);
    const ty0 = Math.floor(y / TILE), ty1 = Math.floor((y + h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = this.get(tx, ty);
        if (t === TT.FIRE) return t;
        if (t === TT.SPIKES && y + h > ty * TILE + 8) return t;
      }
    }
    return 0;
  }

  /** Line of sight test at coarse step; true when no solid tile lies between the points. */
  clearLine(x0, y0, x1, y1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.solidAtPx(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }
}
