// 5x7 bitmap font. Each glyph = 7 rows of 5 bits. Drawn from per-colour cached atlases (crisp at any scale).
import { makeCanvas } from './pix.js';

const G = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
  4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4], '-': [0, 0, 0, 31, 0, 0, 0], '+': [0, 4, 4, 31, 4, 4, 0], '/': [1, 1, 2, 4, 8, 16, 16],
  '%': [24, 25, 2, 4, 8, 19, 3], "'": [4, 4, 8, 0, 0, 0, 0], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
  '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8], '=': [0, 0, 31, 0, 31, 0, 0], '*': [0, 4, 21, 14, 21, 4, 0],
  '_': [0, 0, 0, 0, 0, 0, 31], '"': [10, 10, 0, 0, 0, 0, 0],
};
const CHARS = Object.keys(G).join('');
export const CHAR_W = 6, CHAR_H = 7;

export class Font {
  constructor() { this.atlas = new Map(); }
  _atlas(color) {
    let a = this.atlas.get(color);
    if (a) return a;
    const c = makeCanvas(CHARS.length * CHAR_W, CHAR_H), g = c.getContext('2d');
    g.fillStyle = color;
    for (let i = 0; i < CHARS.length; i++) {
      const rows = G[CHARS[i]];
      for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y] & (16 >> x)) g.fillRect(i * CHAR_W + x, y, 1, 1);
    }
    this.atlas.set(color, c);
    return c;
  }
  width(text) { return Math.max(0, text.length * CHAR_W - 1); }
  /** opts: align 'left'|'center'|'right', shadow colour, outline colour, alpha */
  draw(ctx, text, x, y, color = '#cfcbd8', opts = {}) {
    text = String(text).toUpperCase();
    const w = this.width(text);
    if (opts.align === 'center') x -= Math.floor(w / 2); else if (opts.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.outline) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this._run(ctx, text, x + dx, y + dy, opts.outline); }
    else if (opts.shadow) this._run(ctx, text, x + 1, y + 1, opts.shadow);
    this._run(ctx, text, x, y, color);
    if (opts.alpha !== undefined) ctx.globalAlpha = 1;
    return w;
  }
  _run(ctx, text, x, y, color) {
    const a = this._atlas(color);
    for (let i = 0; i < text.length; i++) {
      const idx = CHARS.indexOf(text[i]);
      const j = idx < 0 ? CHARS.indexOf('?') : idx;
      if (text[i] === ' ') continue;
      ctx.drawImage(a, j * CHAR_W, 0, 5, 7, x + i * CHAR_W, y, 5, 7);
    }
  }
}
