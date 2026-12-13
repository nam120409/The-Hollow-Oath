// Stage 03 (THE LAST SANCTUARY) world art: tileset, decor landmarks, foreground and parallax. Procedural, like world_art_hollow.js.
// Palette: cold ivory marble, blue-grey and violet shadow, black basalt veined with tarnished gold, ghost-gold light.
// Decor entries carry their own floor row (`y`, in tiles): floor pieces stand on it, hanging pieces (banner, chains, censer) hang from it,
// windows and light shafts END on it (y = sill / bottom row). Unknown decor types are skipped silently.
// Animated decor is returned in `anim` as { t, x, y } (px). The renderer knows 'brazier', 'candle', 'ember'; this file also emits
// 'window' (ghost-gold back-light) and 'seal' (the seven-pointed seal) which need a glow case in Renderer.drawDecorAnim.
import { Pix, makeCanvas, artRng } from './pix.js';
import { TT } from '../game/collision.js';
import { TILE, VIEW_W, VIEW_H } from '../core/util.js';
import { buildTileset, tileBody, tileTop, THEMES } from './world_art.js';

// ============================================================================ TILES
const MARBLE_THEME = { // 8: pale nave marble, cold and veined with blue-grey
  top: '#8a88a2', topHi: '#cfcde2', body: '#4c4c62', bodyHi: '#6c6c88', rock: '#3a3a50', deep: '#1a1a2a', tuft: '#6a6488', moss: '#3e4c5c', bone: '#d8d2c4',
};
const BASALT_THEME = { // 9: black basalt, gold veins
  top: '#3a3852', topHi: '#6e6086', body: '#1e1c2c', bodyHi: '#2e2c42', rock: '#262438', deep: '#0c0b14', tuft: '#8a6a22', moss: '#6a5220', bone: '#a89a80',
};
THEMES[8] = MARBLE_THEME; THEMES[9] = BASALT_THEME;   // lets the shared terrain-blending pass read these palettes

const GOLD = '#a8812a', GOLD_HI = '#d8b860';

/** A thin wandering vein baked into a tile canvas (gold in basalt, cold blue-grey in marble). */
function vein(c, rng, y0, col, colHi) {
  const g = c.getContext('2d');
  let x = 1 + ((rng() * 13) | 0), y = y0 + ((rng() * 3) | 0);
  const len = 6 + ((rng() * 8) | 0);
  for (let k = 0; k < len && y < TILE; k++) {
    g.fillStyle = k % 4 === 3 ? colHi : col; g.fillRect(x, y, 1, 1);
    const r = rng();
    x = Math.max(0, Math.min(TILE - 1, x + (r < 0.5 ? 1 : r < 0.62 ? -1 : 0)));
    if (rng() < 0.75) y++;
  }
}

export function buildSanctuaryTileset() {
  const ts = buildTileset();
  const rng = artRng(9090);
  for (const [id, th] of [[8, MARBLE_THEME], [9, BASALT_THEME]]) {
    ts.body[id] = [0, 1, 2, 3].map(() => tileBody(th, rng, 'brick'));
    ts.top[id] = [0, 1, 2, 3].map((k) => tileTop(th, rng, 'brick', k));
  }
  for (const c of ts.body[9]) { vein(c, rng, 0, GOLD, GOLD_HI); if (rng() < 0.5) vein(c, rng, 2, '#6a5220', GOLD); }
  for (const c of ts.top[9]) vein(c, rng, 5, GOLD, GOLD_HI);
  for (const c of ts.body[8]) vein(c, rng, 0, '#5a5a76', '#8a8aa8');
  // one-way ledges: carved pale stone slabs with a tarnished gold edge
  ts.wood = [0, 1].map((v) => {
    const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, 5, '#7a7892'); p.rect(0, 0, TILE, 1, '#c8a040'); p.rect(0, 1, TILE, 1, '#cfcde2'); p.rect(0, 4, TILE, 1, '#1c1c2c');
    for (let x = 3 + v; x < TILE; x += 6) p.rect(x, 2, 1, 2, '#4a4862');
    p.px(1, 0, GOLD_HI); p.px(TILE - 2, 0, GOLD_HI);
    p.rect(0, 5, 2, 3, '#3a3850'); p.rect(TILE - 2, 5, 2, 3, '#3a3850'); p.px(1, 7, '#1c1c2c'); p.px(TILE - 2, 7, '#1c1c2c');
    return p.canvas;
  });
  return ts;
}

// ============================================================================ DECOR
const S = {
  base: '#4a4a62', hi: '#7c7c9a', lo: '#32324a', deep: '#161624', pale: '#a8a6c0', gold: GOLD, goldHi: GOLD_HI, ghost: '#cfc08a',
  violet: '#4a3c68', violetLo: '#2a2142', cloth: '#8e8aa8', clothLo: '#6a6684', bone: '#d0cab8',
};
const GL = ['#221c3a', '#2e2650', '#3a3260', '#4a4272', '#6a5e62', '#8a7a52', '#b8a460'];   // stained glass, dark violet to ghost-gold
const NIGHT = '#0a0812';

const pointedHW = (r, rise, hw) => (r >= rise ? hw : Math.max(0, Math.round(hw * Math.pow(Math.max(0, r) / rise, 0.62))));

/** The seven-pointed seal: seven kings, seven points. */
function star7(p, cx, cy, R, col, hi) {
  const pts = [];
  for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + i * Math.PI / 7, r = i % 2 === 0 ? R : R * 0.48; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  for (let i = 0; i < 14; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % 14]; p.tri(cx, cy, x1, y1, x2, y2, col); }
  if (hi) for (let i = 0; i < 14; i += 2) p.px(pts[i][0], pts[i][1], hi);
}
/** A one-pixel ring (outline only). */
function ring(p, cx, cy, rx, ry, col, step = 0.12) { for (let a = 0; a < Math.PI * 2; a += step) p.px(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, col); }

function column(p, X, gy, h, v, rng) {
  const H = h * TILE, W = 20, top = gy - H;
  p.rect(X - 3, gy - 8, W + 6, 8, S.lo); p.rect(X - 3, gy - 8, W + 6, 1, S.hi); p.rect(X - 1, gy - 12, W + 2, 4, S.base);              // plinth
  const cut = v === 2 ? top + 16 + ((rng() * 12) | 0) : top + 10;                                                                   // v2: snapped off
  p.rect(X, cut, W, gy - 12 - cut, S.base);                                                                                          // shaft
  for (let x = 2; x < W - 1; x += 4) { p.rect(X + x, cut, 1, gy - 12 - cut, S.lo); p.rect(X + x + 1, cut, 1, gy - 12 - cut, S.hi); }    // fluting
  if (v === 2) {
    for (let x = 0; x < W; x += 2) { const j = (rng() * 6) | 0; p.rect(X + x, cut - j, 2, j + 1, x % 4 ? S.base : S.hi); }          // ragged break
    p.rect(X + W + 5, gy - 6, 12, 6, S.base); p.rect(X + W + 5, gy - 6, 12, 1, S.hi); p.rect(X + W + 8, gy - 10, 9, 4, S.lo);          // fallen drum
  } else {
    p.rect(X - 2, top + 4, W + 4, 6, S.hi); p.rect(X - 2, top + 9, W + 4, 1, S.deep); p.rect(X - 4, top, W + 8, 4, S.base); p.rect(X - 4, top, W + 8, 1, S.hi);   // capital
    if (v === 0) { p.rect(X - 1, top + 24, W + 2, 2, S.gold); p.rect(X - 1, top + 24, W + 2, 1, S.goldHi); }                          // tarnished collar
    if (v === 1) { let x = X + 6; for (let y = top + 24; y < top + 80; y += 3) { x += (rng() - 0.5) * 3; p.px(x, y, S.deep); p.px(x + 1, y + 1, S.deep); } }   // crack
  }
  for (let i = 0; i < 6; i++) p.px(X + 1 + ((rng() * 18) | 0), cut + 4 + ((rng() * Math.max(1, gy - 20 - cut)) | 0), S.deep);
}

function arch(p, X, gy, w, h) {
  const Wp = w * TILE, top = gy - h * TILE, pier = 14;
  for (const px of [X, X + Wp - pier]) {
    p.rect(px, top, pier, h * TILE, S.base); p.rect(px, top, 1, h * TILE, S.hi); p.rect(px + pier - 1, top, 1, h * TILE, S.deep);
    for (let y = top + 6; y < gy; y += 8) p.rect(px, y, pier, 1, S.lo);
    p.rect(px - 2, gy - 6, pier + 4, 6, S.lo); p.rect(px - 2, gy - 6, pier + 4, 1, S.hi);
  }
  const mid = X + Wp / 2, rise = Wp * 0.42;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, ax = X + pier + (mid - X - pier) * t, ay = top - Math.sin(t * Math.PI / 2) * rise * (0.45 + 0.55 * t);
    p.rect(ax, ay, 4, 6, i % 2 ? S.base : S.hi); p.px(ax, ay + 5, S.deep);
    if (i < 32) { const bx = X + Wp - pier - (X + Wp - pier - mid) * t; p.rect(bx - 4, ay, 4, 6, i % 2 ? S.hi : S.base); }       // the far side crumbles near the apex
  }
  p.rect(mid - 4, top - rise - 4, 8, 3, S.gold); p.px(mid - 3, top - rise - 4, S.goldHi);                                          // keystone
}

function brazier(p, X, gy, anim) {
  p.rect(X + 2, gy - 4, 8, 4, S.lo); p.line(X + 3, gy - 4, X + 5, gy - 14, S.deep, 2); p.line(X + 9, gy - 4, X + 7, gy - 14, S.deep, 2);
  p.rect(X, gy - 18, 12, 4, '#5a5870'); p.rect(X, gy - 18, 12, 1, S.gold); p.rect(X + 1, gy - 14, 10, 2, S.deep);
  anim.push({ t: 'brazier', x: X + 6, y: gy - 20 });
}

function banner(p, X, top, len) {
  const L = len * 10;
  p.rect(X - 1, top, 12, 2, S.gold); p.px(X - 1, top, S.goldHi);
  for (let i = 0; i < L; i++) {
    const w = i > L - 8 ? (i % 3 ? 10 : 6) : 10;
    p.rect(X, top + 2 + i, w, 1, i % 5 === 4 ? S.clothLo : S.cloth); p.px(X + w - 1, top + 2 + i, '#56526e'); p.px(X, top + 2 + i, '#aeaac4');
  }
  star7(p, X + 5, top + 14, 3.6, S.gold, S.goldHi);
}

function chains(p, X, top, len) {
  const L = len * TILE * 0.8;
  for (let y = 0; y < L; y += 3) { p.px(X + (y % 6 < 3 ? 0 : 1), top + y, y % 6 < 3 ? '#9a98b4' : '#4a4860'); p.px(X + 1, top + y + 1, '#2a2840'); }
  p.rect(X - 2, top + L, 6, 2, '#6a6884'); p.rect(X - 1, top + L + 2, 4, 3, '#2a2840');
}

function censer(p, X, top, len, anim) {
  const L = Math.round(len * TILE * 0.8);
  for (let y = 0; y < L; y += 3) { p.px(X + 6 + (y % 6 < 3 ? 0 : 1), top + y, y % 6 < 3 ? '#9a98b4' : '#4a4860'); }
  const cy = top + L;
  p.rect(X + 2, cy, 9, 2, S.gold); p.tri(X + 1, cy + 2, X + 12, cy + 2, X + 6, cy + 11, '#5a5870'); p.tri(X + 3, cy + 2, X + 12, cy + 2, X + 7, cy + 11, '#3a3850');
  p.px(X + 4, cy + 5, S.deep); p.px(X + 7, cy + 6, S.deep); p.px(X + 6, cy + 9, S.deep); p.px(X + 6, cy + 11, S.goldHi); p.rect(X + 4, cy - 1, 5, 1, S.goldHi);
  anim.push({ t: 'candle', x: X + 6, y: cy + 5 });
}

function statue(p, X, gy, v) {
  p.rect(X, gy - 8, 22, 8, S.lo); p.rect(X, gy - 8, 22, 1, S.hi); p.rect(X + 2, gy - 10, 18, 2, S.base);
  for (let r = 0; r < 30; r++) {
    const hw = r < 24 ? Math.round(9 - r * 0.1) : 9;
    p.rect(X + 11 - hw, gy - 11 - r, hw * 2, 1, r % 6 === 5 ? S.lo : S.base); p.px(X + 11 - hw, gy - 11 - r, S.hi); p.px(X + 10 + hw, gy - 11 - r, S.deep);
  }
  p.rect(X + 10, gy - 28, 2, 18, S.pale); p.rect(X + 7, gy - 24, 8, 2, S.hi); p.rect(X + 9, gy - 11 - 30, 4, 0, S.base);        // a sword held point-down, hands folded
  star7(p, X + 11, gy - 33, 2.6, S.gold, S.goldHi);                                                                            // the seal on the chest
  if (v === 0) { // headless: a ragged stump, the head rolled onto the plinth
    p.rect(X + 8, gy - 44, 6, 3, S.base); p.px(X + 8, gy - 45, S.base); p.px(X + 12, gy - 46, S.base); p.px(X + 13, gy - 45, S.lo);
    p.disc(X + 28, gy - 3, 3, S.base); p.px(X + 27, gy - 3, S.deep); p.px(X + 29, gy - 3, S.deep);
  } else { // crownless: the face intact, a pale scar of stone where the crown sat
    p.disc(X + 11, gy - 46, 4, S.base); p.px(X + 9, gy - 46, S.deep); p.px(X + 13, gy - 46, S.deep); p.rect(X + 7, gy - 51, 9, 2, S.hi); p.px(X + 8, gy - 51, S.deep); p.px(X + 13, gy - 51, S.deep);
    p.px(X + 12, gy - 42, S.deep);
  }
}

/** A tall gothic throne. v 0..5: empty, a crown-sized dark notch in the backrest. v 6: larger, darker, the seven-pointed notch. */
function throne(p, X, gy, v, anim) {
  const big = v === 6, k = big ? 1.35 : 1, s = (n) => Math.round(n * k);
  const base = big ? '#26223a' : S.base, hi = big ? '#4a4468' : S.hi, lo = big ? '#14121f' : S.lo;
  p.rect(X - s(14), gy - s(6), s(78), s(6), lo); p.rect(X - s(14), gy - s(6), s(78), 1, hi);                                       // dais steps
  p.rect(X - s(8), gy - s(12), s(66), s(6), base); p.rect(X - s(8), gy - s(12), s(66), 1, hi);
  p.rect(X + s(2), gy - s(36), s(46), s(24), base); p.rect(X + s(2), gy - s(36), s(46), 2, hi); p.rect(X + s(2), gy - s(14), s(46), 2, lo);   // seat
  p.rect(X - s(2), gy - s(42), s(8), s(8), base); p.rect(X + s(44), gy - s(42), s(8), s(8), base); p.rect(X - s(2), gy - s(42), s(8), 1, hi); p.rect(X + s(44), gy - s(42), s(8), 1, hi);   // armrests
  p.rect(X + s(8), gy - s(128), s(34), s(92), base); p.rect(X + s(8), gy - s(128), 2, s(92), hi); p.rect(X + s(40), gy - s(128), 2, s(92), lo);   // backrest
  p.tri(X + s(6), gy - s(128), X + s(44), gy - s(128), X + s(25), gy - s(168), base); p.tri(X + s(6), gy - s(128), X + s(25), gy - s(128), X + s(25), gy - s(168), hi);
  for (const sx of [-1, 1]) {                                                                                                     // flanking finials
    const fx = X + s(25) + sx * s(23);
    p.rect(fx - 2, gy - s(120), 4, s(84), lo); p.tri(fx - 4, gy - s(120), fx + 4, gy - s(120), fx, gy - s(142), base); p.px(fx, gy - s(142), hi);
  }
  const nx = X + s(25), ny = gy - s(110);                                                                                          // the notch where a crown belongs
  if (big) { star7(p, nx, ny, 10, S.deep, null); ring(p, nx, ny, 13, 13, '#7a6628'); star7(p, nx, ny, 5, '#2a2442', null); }
  else { p.rect(nx - 5, ny - 2, 10, 6, S.deep); p.tri(nx - 5, ny - 2, nx - 3, ny - 2, nx - 4, ny - 6, S.deep); p.tri(nx - 1, ny - 2, nx + 1, ny - 2, nx, ny - 7, S.deep); p.tri(nx + 3, ny - 2, nx + 5, ny - 2, nx + 4, ny - 6, S.deep); ring(p, nx, ny, 8, 7, '#6a5a2a', 0.2); }
  for (let y = gy - s(120); y < gy - s(40); y += 7) p.px(nx + ((y * 7) % 13) - 6, y, lo);                                           // worn carving
  if (big) anim.push({ t: 'seal', x: nx, y: ny });
}

function windowArt(p, X, gy, w, h, v, anim, rng) {
  const W = w * TILE, H = h * TILE, cx = X + Math.round(W / 2), top = gy - H;
  if (v === 1) { // broken rose window
    const R = Math.round(Math.min(W, H) / 2), cy = top + R;
    const pane = Array.from({ length: 36 }, () => { const r = rng(); return r < 0.16 ? -1 : r < 0.5 ? 0 : r < 0.7 ? 1 : r < 0.82 ? 2 : r < 0.9 ? 3 : r < 0.95 ? 5 : 6; });
    for (let dy = -R - 3; dy <= R + 3; dy++) for (let dx = -R - 3; dx <= R + 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > R + 3) continue;
      if (d > R) { p.px(cx + dx, cy + dy, dx + dy < 0 ? S.hi : d > R + 2 ? S.lo : S.base); continue; }
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 12, sec = Math.floor(a) % 12, f = a - Math.floor(a), arcw = d * Math.PI * 2 / 12;
      if (d < R * 0.1) { p.px(cx + dx, cy + dy, S.gold); continue; }
      if (Math.abs(d - R * 0.22) < 0.9 || Math.abs(d - R * 0.55) < 0.9 || f * arcw < 0.9 || (1 - f) * arcw < 0.9) { p.px(cx + dx, cy + dy, S.base); continue; }
      const ri = d < R * 0.22 ? 0 : d < R * 0.55 ? 1 : 2, pi = pane[sec * 3 + ri];
      p.px(cx + dx, cy + dy, pi < 0 ? NIGHT : GL[pi]);
    }
    p.rect(cx - R - 6, top + 2 * R + 4, 2 * R + 12, 4, S.lo); p.rect(cx - R - 6, top + 2 * R + 4, 2 * R + 12, 1, S.hi);
    anim.push({ t: 'window', x: cx, y: cy });
    return;
  }
  // lancet: pointed arch, stained panes, muntins and transoms; v 2 loses many panes
  const hw = Math.round(W / 2), rise = Math.round(W * 0.95), cols = Math.max(2, Math.round(W / 14)), rows = Math.ceil(H / 18);
  const pane = Array.from({ length: cols * rows }, () => {
    const r = rng(), c = r < 0.4 ? 0 : r < 0.68 ? 1 : r < 0.84 ? 2 : r < 0.92 ? 3 : r < 0.97 ? 5 : 6;
    return v === 2 && rng() < 0.32 ? -1 : c;
  });
  for (let r = 0; r < H; r++) {
    const hf = pointedHW(r + 3, rise, hw) + 3;
    p.rect(cx - hf, top + r, hf * 2, 1, S.base); p.px(cx - hf, top + r, S.hi); p.px(cx + hf - 1, top + r, S.lo);
  }
  for (let r = 0; r < H; r++) {
    const g = pointedHW(r, rise, hw);
    if (g <= 0) continue;
    const row = Math.min(rows - 1, Math.floor(r / 18));
    for (let c = 0; c < cols; c++) {
      const x0 = cx - g + Math.round(c * 2 * g / cols), x1 = cx - g + Math.round((c + 1) * 2 * g / cols), idx = pane[row * cols + c];
      if (x1 > x0) p.rect(x0, top + r, x1 - x0, 1, idx < 0 ? NIGHT : GL[idx]);
      if (c < cols - 1) p.px(x1, top + r, S.base);
    }
    if (r % 18 === 0) p.rect(cx - g, top + r, g * 2, 1, S.base);
  }
  p.rect(cx - hw - 5, gy, W + 10, 4, S.lo); p.rect(cx - hw - 5, gy, W + 10, 1, S.hi);
  for (let i = 0; i < 6; i++) { const sx = cx - hw + ((rng() * (W - 4)) | 0); p.tri(sx, gy, sx + 3, gy, sx + 1, gy - 2 - (i % 3), GL[2 + (i % 4)]); }   // shards on the sill
  anim.push({ t: 'window', x: cx, y: top + Math.round(H * 0.45) });
}

function buttress(p, X, gy, h) {
  const H = h * TILE;
  for (let r = 0; r < H; r++) {
    const w = 8 + Math.round(r * 0.3);
    p.rect(X, gy - H + r, w, 1, r % 14 === 13 ? S.lo : S.base); p.px(X, gy - H + r, S.hi); p.px(X + w - 1, gy - H + r, S.deep);
    if (r % 24 === 23) { p.rect(X - 2, gy - H + r, w + 4, 2, S.hi); p.rect(X - 2, gy - H + r + 2, w + 4, 1, S.deep); }   // weathered offsets
  }
  p.tri(X - 1, gy - H, X + 9, gy - H, X + 4, gy - H - 12, S.hi); p.tri(X + 4, gy - H, X + 9, gy - H, X + 4, gy - H - 12, S.base);   // pinnacle
}

function pedestal(p, X, gy, v, rng) {
  const hh = 20 + v * 2;
  p.rect(X + 1, gy - 6, 18, 6, S.lo); p.rect(X + 1, gy - 6, 18, 1, S.hi);
  p.rect(X + 4, gy - hh, 12, hh - 6, S.base); p.rect(X + 4, gy - hh, 1, hh - 6, S.hi); p.rect(X + 15, gy - hh, 1, hh - 6, S.deep);
  p.rect(X, gy - hh - 4, 20, 4, S.hi); p.rect(X + 2, gy - hh - 6, 16, 2, S.lo); p.rect(X, gy - hh - 1, 20, 1, S.deep);
  p.rect(X + 5, gy - hh - 8, 10, 2, S.deep); p.tri(X + 5, gy - hh - 8, X + 7, gy - hh - 8, X + 6, gy - hh - 11, S.deep); p.tri(X + 9, gy - hh - 8, X + 11, gy - hh - 8, X + 10, gy - hh - 12, S.deep); p.tri(X + 13, gy - hh - 8, X + 15, gy - hh - 8, X + 14, gy - hh - 11, S.deep);   // the crown's empty imprint
  ring(p, X + 10, gy - hh - 7, 10, 4, '#7a6628', 0.2);                                                                              // faint gold ring
  for (let i = 0; i < v; i++) p.px(X + 3 + ((rng() * 14) | 0), gy - hh - 5 - ((rng() * 5) | 0), S.goldHi);                          // gold dust
  if (v === 4) { p.tri(X + 16, gy - hh - 4, X + 20, gy - hh - 4, X + 20, gy - hh + 3, '#00000000'); p.px(X + 18, gy - hh - 2, S.deep); }
}

function organ(p, X, gy, w, rng) {
  const W = w * TILE, n = Math.floor((W - 4) / 5);
  p.rect(X, gy - 30, W, 30, S.lo); p.rect(X, gy - 30, W, 2, S.hi); p.rect(X, gy - 2, W, 2, S.deep);
  for (let i = 0; i < n; i++) {
    const x = X + 2 + i * 5, k = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2 || 1), full = Math.round(86 - k * 40);
    const broken = rng() < 0.3, ph = broken ? Math.round(full * (0.3 + rng() * 0.4)) : full;
    p.rect(x, gy - 30 - ph, 4, ph, '#7a7896'); p.rect(x, gy - 30 - ph, 1, ph, '#b0aec8'); p.rect(x + 3, gy - 30 - ph, 1, ph, S.lo);
    if (broken) { p.px(x, gy - 31 - ph, '#7a7896'); p.px(x + 2, gy - 32 - ph, S.lo); p.px(x + 3, gy - 31 - ph, S.deep); }
    else { p.px(x + 1, gy - 30 - ph, S.goldHi); p.px(x + 2, gy - 30 - ph, S.gold); }
    p.rect(x, gy - 30 - Math.round(ph * 0.45), 4, 2, S.deep);                                                                        // the pipe's mouth
  }
  const mx = X + Math.round(W / 2);
  p.rect(mx - 12, gy - 16, 24, 7, '#241f36'); p.rect(mx - 12, gy - 16, 24, 1, S.hi); p.rect(mx - 10, gy - 11, 20, 2, S.bone);
  for (let x = mx - 10; x < mx + 10; x += 2) p.px(x, gy - 11, S.deep);
  p.line(X + W + 3, gy - 2, X + W + 24, gy - 4, '#7a7896', 3); p.px(X + W + 24, gy - 4, S.deep);                                     // a pipe fallen across the floor
}

function sarcophagus(p, X, gy, v) {
  p.rect(X, gy - 12, 38, 12, S.base); p.rect(X, gy - 12, 38, 1, S.hi); p.rect(X, gy - 1, 38, 1, S.deep);
  p.rect(X - 1, gy - 17, 40, 5, S.hi); p.rect(X - 1, gy - 13, 40, 1, S.deep);
  if (v === 1) { p.tri(X + 20, gy - 17, X + 40, gy - 17, X + 40, gy - 11, NIGHT); p.rect(X + 26, gy - 17, 12, 1, S.deep); }
  p.rect(X + 17, gy - 11, 4, 8, S.lo); p.rect(X + 14, gy - 9, 10, 2, S.lo); p.px(X + 3, gy - 8, S.gold); p.px(X + 33, gy - 6, S.gold);
}

function bones(p, X, gy, rng) {
  for (let i = 0; i < 9; i++) { const x = X + ((rng() * 26) | 0), h = 1 + ((rng() * 3) | 0); p.rect(x, gy - h, 4 + ((rng() * 3) | 0), h, rng() < 0.5 ? S.bone : '#7a7488'); }
  p.disc(X + 12, gy - 3, 3, S.bone); p.px(X + 11, gy - 3, S.deep); p.px(X + 13, gy - 3, S.deep);
}

/** A colossal sealed double door under a pointed arch, a seven-pointed seal across the leaves. */
function giantdoor(p, X, gy, w, h, anim) {
  const W = w * TILE, H = h * TILE, cx = X + Math.round(W / 2), top = gy - H, hw = Math.round(W / 2), rise = Math.round(W * 0.5);
  p.rect(X - 8, gy - 4, W + 16, 4, S.lo); p.rect(X - 8, gy - 4, W + 16, 1, S.hi); p.rect(X - 4, gy - 8, W + 8, 4, S.base);
  for (let r = 0; r < H - 8; r++) {                                                                                                // frame
    const hf = pointedHW(r + 4, rise, hw) + 6;
    p.rect(cx - hf, top + r, hf * 2, 1, S.base); p.px(cx - hf, top + r, S.hi); p.px(cx - hf + 1, top + r, S.hi); p.px(cx + hf - 1, top + r, S.deep);
  }
  for (let r = 0; r < H - 8; r++) {                                                                                                // the two leaves
    const g = pointedHW(r, rise, hw);
    if (g <= 0) continue;
    p.rect(cx - g, top + r, g - 1, 1, '#1a1828'); p.rect(cx + 1, top + r, g - 1, 1, '#1a1828');
    p.px(cx - g, top + r, '#2e2a44'); p.px(cx + g - 1, top + r, S.deep);
    if (r % 22 === 0 && r > rise) { p.rect(cx - g, top + r, g * 2, 3, '#3a3850'); p.px(cx - g + 2, top + r + 1, S.goldHi); p.px(cx + g - 3, top + r + 1, S.goldHi); }   // iron bands and studs
  }
  p.rect(cx - 1, top + rise, 2, H - rise - 8, NIGHT);                                                                              // the seam
  const sy = top + rise + Math.round((H - rise - 8) * 0.32), R = Math.min(Math.round(W * 0.26), 26);
  p.disc(cx, sy, R + 4, '#2a2442'); p.disc(cx, sy, R + 2, S.deep); ring(p, cx, sy, R + 3, R + 3, S.gold, 0.08);
  star7(p, cx, sy, R, S.gold, S.goldHi); star7(p, cx, sy, Math.round(R * 0.5), '#3a2e14', null); p.disc(cx, sy, 3, '#161224');
  p.rect(cx - hw + 2, sy + R + 10, hw * 2 - 4, 4, '#3a3850'); p.rect(cx - hw + 2, sy + R + 10, hw * 2 - 4, 1, '#6a6884');          // a crossbar sealing it
  anim.push({ t: 'seal', x: cx, y: sy });
}

function rubble(p, X, gy, w, rng) {
  const W = w * TILE, mid = X + W / 2;
  for (let i = 0; i < w * 4; i++) {
    const x = X + ((rng() * (W - 8)) | 0), cap = Math.round((1 - Math.abs(x - mid) / (W / 2)) * 14) + 3;
    const sw = 3 + ((rng() * 5) | 0), sh = 2 + ((rng() * 4) | 0), y = gy - Math.min(cap, sh + ((rng() * cap) | 0));
    p.rect(x, y, sw, sh, rng() < 0.5 ? S.base : S.lo); p.rect(x, y, sw, 1, S.hi); p.px(x + sw - 1, y + sh - 1, S.deep);
  }
  p.rect(X, gy - 2, W, 2, S.lo);
}

function candles(p, X, gy, w, rng, anim) {
  const n = Math.max(2, w * 2);
  p.rect(X - 2, gy - 3, w * TILE + 4, 3, S.lo); p.rect(X - 2, gy - 3, w * TILE + 4, 1, S.hi);
  for (let i = 0; i < n; i++) {
    const x = X + 1 + Math.round(i * (w * TILE - 4) / n) + ((rng() * 3) | 0), h = 4 + ((rng() * 6) | 0);
    p.rect(x, gy - 3 - h, 3, h, '#d8d0b8'); p.px(x, gy - 3 - h, '#f0e8d0'); p.px(x + 2, gy - 3 - h + 2, '#a8a08c');
    p.px(x + 1, gy - 5 - h, '#ffd75a'); p.px(x + 1, gy - 6 - h, '#fff1b0');
    anim.push({ t: 'candle', x: x + 1, y: gy - 5 - h });
  }
}

/** A translucent shaft of pale gold light falling from above; y is its bottom row. Low alpha, dithered row by row. */
function lightshaft(p, X, gy, w, h, rng) {
  const W = w * TILE, H = h * TILE, top = gy - H;
  for (let y = 0; y < H; y++) {
    const off = Math.round(y * 0.28), a = (0.05 + 0.08 * (1 - y / H)) * (y & 1 ? 0.6 : 1);
    p.rect(X + off, top + y, W, 1, `rgba(230,210,140,${a.toFixed(3)})`);
    p.rect(X + off, top + y, 2, 1, `rgba(240,225,160,${(a + 0.05).toFixed(3)})`);
  }
  for (let i = 0; i < Math.max(3, w * 2); i++) { const y = (rng() * H) | 0; p.px(X + Math.round(y * 0.28) + 3 + ((rng() * (W - 6)) | 0), top + y, 'rgba(240,228,170,0.55)'); }
}

export function renderSanctuaryDecor(level, canvas) {
  const W = level.width, H = level.height;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(1, 1); p.canvas = c; p.w = W; p.h = H; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(3030), anim = [];
  // backdrops first (windows, doors), then light, then the big furniture, columns, and small clutter in front
  const order = { window: 0, giantdoor: 0, lightshaft: 0.5, buttress: 1, arch: 1, throne: 1, organ: 1, column: 2 };
  const list = [...level.decor].sort((a, b) => (order[a.t] ?? 3) - (order[b.t] ?? 3));
  for (const d of list) {
    const X = d.x * TILE, gy = d.y * TILE;
    switch (d.t) {
      case 'column': column(p, X, gy, d.h || 9, d.v || 0, rng); break;
      case 'arch': arch(p, X, gy, d.w || 9, d.h || 8); break;
      case 'brazier': brazier(p, X, gy, anim); break;
      case 'banner': banner(p, X, gy, d.len || 8); break;
      case 'chains': chains(p, X, gy, d.len || 6); break;
      case 'statue': statue(p, X, gy, d.v || 0); break;
      case 'throne': throne(p, X, gy, d.v || 0, anim); break;
      case 'window': windowArt(p, X, gy, d.w || 3, d.h || 8, d.v || 0, anim, rng); break;
      case 'buttress': buttress(p, X, gy, d.h || 8); break;
      case 'censer': censer(p, X, gy, d.len || 5, anim); break;
      case 'pedestal': pedestal(p, X, gy, d.v || 0, rng); break;
      case 'organ': organ(p, X, gy, d.w || 6, rng); break;
      case 'sarcophagus': sarcophagus(p, X, gy, d.v || 0); break;
      case 'bones': bones(p, X, gy, rng); break;
      case 'giantdoor': giantdoor(p, X, gy, d.w || 8, d.h || 12, anim); break;
      case 'rubble': rubble(p, X, gy, d.w || 3, rng); break;
      case 'candles': candles(p, X, gy, d.w || 2, rng, anim); break;
      case 'lightshaft': lightshaft(p, X, gy, d.w || 3, d.h || 10, rng); break;
      default: break;
    }
  }
  return { canvas: c, anim };
}

// ============================================================================ FOREGROUND
/** Low dark clutter on floor surfaces and a few dripping stalactites; nothing in the boss arena. */
export function renderSanctuaryForeground(level, canvas) {
  const W = level.width, H = level.height, tm = level.tm;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(1, 1); p.canvas = c; p.w = W; p.h = H; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(909), ink = '#07060d', hi = '#26243a';
  const arena = level.data.boss ? level.data.boss.arena[0] : tm.w;
  for (let tx = 5; tx < tm.w - 2; tx += 3 + ((rng() * 5) | 0)) {
    if (tx > arena - 3) break;
    for (let ty = 1; ty < tm.h; ty++) {
      const t = tm.get(tx, ty), above = tm.get(tx, ty - 1);
      const solid = t === TT.SOLID;
      if (solid && above === TT.EMPTY && rng() < 0.6) {                // a floor surface
        const x = tx * TILE, gy = ty * TILE + 1, k = rng();
        if (k < 0.4) { p.rect(x, gy - 3, 7, 4, ink); p.rect(x + 5, gy - 6, 6, 7, ink); p.px(x + 6, gy - 6, hi); p.px(x + 1, gy - 3, hi); }              // broken block
        else if (k < 0.75) { p.rect(x - 1, gy - 2, 14, 3, ink); for (let i = 0; i < 5; i++) { const sx = x + i * 3 - 1, sh = 2 + ((rng() * 4) | 0); p.rect(sx, gy - 2 - sh, 2, sh, ink); } p.px(x + 4, gy - 8, '#8a6a22'); }   // splintered pews and a glint of gold
        else { p.rect(x - 2, gy - 3, 9, 4, ink); p.line(x + 1, gy - 3, x + 3, gy - 10, ink, 2); p.tri(x - 1, gy - 10, x + 6, gy - 10, x + 3, gy - 15, ink); p.px(x + 3, gy - 14, hi); }   // a fallen finial
      } else if (solid && tm.get(tx, ty + 1) === TT.EMPTY && ty < tm.h - 1 && rng() < 0.5) {   // a ceiling underside
        const x = tx * TILE, y = (ty + 1) * TILE;
        p.tri(x + 2, y - 1, x + 9, y - 1, x + 5, y + 8 + ((rng() * 6) | 0), ink); if (rng() < 0.4) p.px(x + 5, y + 6, '#b8a460');
      }
    }
  }
  return c;
}

// ============================================================================ PARALLAX
function lerpHex(a, b, t) { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

function buildSanctuarySky() {
  const p = new Pix(VIEW_W, VIEW_H);
  const stops = [[0, '#05030c'], [0.35, '#0e0820'], [0.62, '#241440'], [0.82, '#4a2c58'], [1, '#8a6a5a']];   // deep indigo to bruised violet, a pale gold glow at the horizon
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < VIEW_H; y++) {
    const t = y / (VIEW_H - 1); let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [t0, c0] = stops[i], [t1, c1] = stops[i + 1], k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let x = 0; x < VIEW_W; x++) p.px(x, y, lerpHex(c0, c1, Math.min(1, Math.max(0, Math.round(k * 5 + (bayer[y & 3][x & 3] / 16 - 0.5)) / 5))));
  }
  const rng = artRng(23);
  for (let i = 0; i < 60; i++) p.px(rng() * VIEW_W, rng() * VIEW_H * 0.7, rng() < 0.6 ? '#2a2448' : '#5a5478');   // faint, cold stars
  for (let i = 0; i < 4; i++) { const x0 = 60 + i * 110 + rng() * 40, w = 6 + rng() * 8; for (let y = 0; y < VIEW_H; y++) { const x = x0 + y * 0.3, a = 0.025 + 0.04 * (y / VIEW_H); p.g.fillStyle = `rgba(214,196,140,${a})`; p.g.fillRect(Math.round(x), y, Math.round(w), 1); } }   // distant pale shafts
  return p.canvas;
}

function layer(levelW, f, h, color, fn, seed) {
  const w = Math.ceil(VIEW_W + (levelW - VIEW_W) * f) + 8, p = new Pix(w, h);
  fn(p, artRng(seed), color, w, h);
  return { f, w, h, canvas: p.canvas };
}

/** Pointed arch outline (two arcs meeting in a point); `broken` drops the right half past its midpoint. */
function pointedArch(p, x0, x1, baseY, rise, thick, col, broken) {
  const mid = (x0 + x1) / 2;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, y = baseY - rise * Math.pow(t, 0.55);
    p.rect(x0 + (mid - x0) * t, y, 3, thick, col);
    if (!broken || t < 0.55) p.rect(x1 - (x1 - mid) * t - 3, y, 3, thick, col);
  }
}

const hazeBand = (p, w, h, n, rgb, k) => { for (let y = 0; y < n; y++) p.rect(0, h - n + y, w, 1, `rgba(${rgb},${((y / n) * k).toFixed(3)})`); };

export function buildSanctuaryParallax(levelW) {
  // far: colossal cathedral massifs with pierced lancets, spires, flying buttresses, a broken rose window and seven empty thrones
  const far = layer(levelW, 0.1, 160, '#190f2c', (p, rng, col, w, h) => {
    const hi = '#2a1c46', glow = '#5a4a48';
    const blocks = [];
    let x = 4;
    while (x < w - 70) {
      const bw = 60 + ((rng() * 70) | 0), bh = 70 + ((rng() * 70) | 0);
      blocks.push({ x, bw, bh });
      p.rect(x, h - bh, bw, bh, col); p.rect(x, h - bh, 2, bh, hi);
      const n = Math.max(1, ((bw - 10) / 16) | 0);
      for (let i = 0; i < n; i++) {                                                                                                 // lancets pierced through the silhouette
        const wx = Math.round(x + 6 + i * ((bw - 12) / n) + 3), wh = 24 + ((rng() * 22) | 0), y0 = h - bh + 14;
        p.g.clearRect(wx, y0 + 3, 5, wh - 3); p.g.clearRect(wx + 1, y0 + 1, 3, 3); p.g.clearRect(wx + 2, y0, 1, 1);
        p.rect(wx + 1, y0 + wh - 9, 3, 7, glow);
      }
      if (rng() < 0.7) { const sh = 20 + ((rng() * 40) | 0); p.tri(x + bw * 0.25, h - bh, x + bw * 0.75, h - bh, x + bw / 2, h - bh - sh, col); p.px(x + bw / 2, h - bh - sh - 1, hi); }
      x += bw + 8 + ((rng() * 30) | 0);
    }
    for (let i = 0; i < blocks.length - 1; i++) {                                                                                      // flying buttresses
      const a = blocks[i], b = blocks[i + 1], x0 = a.x + a.bw, x1 = b.x, y0 = h - a.bh + 18, y1 = h - b.bh + 30, span = x1 - x0;
      if (span < 3 || span > 70) continue;
      for (let s = 0; s <= 16; s++) { const t = s / 16; p.rect(x0 + t * span, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 10, 3, 4, col); }
    }
    if (blocks.length) {                                                                                                               // the broken rose window in the widest massif
      const big = blocks.reduce((m, b) => (b.bw > m.bw ? b : m), blocks[0]), cx = Math.round(big.x + big.bw / 2), cy = h - big.bh + 36, R = Math.min(22, Math.floor(big.bw / 2) - 4);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy); if (d > R) continue;
        const a = Math.atan2(dy, dx), spoke = Math.abs(((a + Math.PI) / (Math.PI * 2) * 8) % 1 - 0.5) > 0.44, broken = dx > R * 0.2 && dy < -R * 0.1;
        if (spoke || Math.abs(d - R * 0.5) < 0.8 || d < 2) continue;
        p.g.clearRect(cx + dx, cy + dy, 1, 1);
        if (!broken && ((dx + dy) & 3) === 0 && d > R * 0.5) p.rect(cx + dx, cy + dy, 1, 1, glow);
      }
    }
    const cx0 = Math.max(10, Math.round(w * 0.55 - 120)), col2 = '#0f0a1e';                                                            // seven huge empty thrones on a long dais
    p.rect(cx0 - 10, h - 8, 250, 8, col2);
    for (let i = 0; i < 7; i++) {
      const k = i === 3 ? 1.25 : 1, tx = cx0 + i * 34, th = Math.round(92 * k), tw = Math.round(20 * k);
      p.rect(tx, h - 8 - th, tw, th, col2); p.tri(tx - 2, h - 8 - th, tx + tw + 2, h - 8 - th, tx + tw / 2, h - 8 - th - Math.round(26 * k), col2);
      p.rect(tx - 4, h - 8 - 24, tw + 8, 16, col2); p.rect(tx, h - 8 - th, 1, th, hi); p.px(tx + tw / 2, h - 8 - th - Math.round(26 * k), '#6a5a48');
    }
    for (let i = 0; i < 6; i++) { const cxp = 20 + rng() * (w - 40), cl = 24 + rng() * 40; p.rect(cxp, 0, 1, cl, hi); for (let y = 0; y < cl; y += 3) p.px(cxp + (y % 6 < 3 ? 0 : 1), y, hi); }   // hanging chains
    hazeBand(p, w, h, 36, '138,106,90', 0.4);
  }, 61);
  // mid: a broken arcade of piers and pointed arches, stumps, tattered banners, lancet ghosts
  const mid = layer(levelW, 0.28, 180, '#1e1334', (p, rng, col, w, h) => {
    const hi = '#2e2048';
    let x = 10;
    while (x < w - 60) {
      const k = rng();
      if (k < 0.45) {
        const span = 54 + ((rng() * 26) | 0), ph = 78 + ((rng() * 20) | 0);
        p.rect(x, h - ph, 11, ph, col); p.rect(x + 1, h - ph, 1, ph, hi); p.rect(x - 3, h - ph - 4, 17, 5, col);
        p.rect(x + span, h - ph, 11, ph, col); p.rect(x + span - 3, h - ph - 4, 17, 5, col);
        pointedArch(p, x + 11, x + span, h - ph - 4, 26 + ((rng() * 10) | 0), 6, col, rng() < 0.5);
        x += span + 20 + ((rng() * 30) | 0);
      } else if (k < 0.7) {
        const sh = 30 + ((rng() * 40) | 0); p.rect(x, h - sh, 13, sh, col); for (let i = 0; i < 13; i += 2) p.rect(x + i, h - sh - ((rng() * 5) | 0), 2, 5, col);
        p.rect(x + 18, h - 8, 12, 8, col); x += 44 + ((rng() * 40) | 0);
      } else if (k < 0.88) {
        const bl = 36 + ((rng() * 44) | 0); p.rect(x, 0, 12, 2, col); for (let i = 0; i < bl; i++) p.rect(x, 2 + i, i > bl - 8 ? (i % 3 ? 12 : 7) : 12, 1, i % 5 === 4 ? hi : col);
        x += 40 + ((rng() * 40) | 0);
      } else {
        const wh = 36 + ((rng() * 20) | 0); p.rect(x, h - wh - 40, 14, wh + 40, col);
        p.g.clearRect(x + 4, h - wh - 28, 6, wh - 4); p.g.clearRect(x + 5, h - wh - 31, 4, 3); p.g.clearRect(x + 6, h - wh - 33, 2, 2); p.rect(x + 5, h - 24, 4, 10, '#4a3e44');
        x += 36 + ((rng() * 40) | 0);
      }
    }
    p.rect(0, h - 4, w, 4, col);
    hazeBand(p, w, h, 44, '120,98,120', 0.3);
  }, 71);
  // near: dark fallen tracery, spiked finials, heavy chains with censers, rubble mounds
  const near = layer(levelW, 0.52, 200, '#0c0818', (p, rng, col, w, h) => {
    let x = 20 + rng() * 40;
    while (x < w - 30) {
      const k = rng();
      if (k < 0.4) { const sh = 26 + rng() * 50, sw = 12 + rng() * 10; p.tri(x, h, x + sw, h, x + sw / 2 + (rng() - 0.5) * 4, h - sh, col); p.px(x + sw / 2, h - sh - 1, col); x += 40 + rng() * 80; }
      else if (k < 0.65) { const fh = 36 + rng() * 40; p.rect(x, h - fh, 6, fh, col); p.tri(x - 3, h - fh, x + 9, h - fh, x + 3, h - fh - 14, col); p.rect(x - 4, h - fh * 0.5, 14, 3, col); x += 50 + rng() * 80; }
      else if (k < 0.85) { const mh = 10 + rng() * 14, mw = 36 + rng() * 40; p.ellipse(x + mw / 2, h, mw / 2, mh, col); for (let i = 0; i < 4; i++) p.rect(x + rng() * mw, h - mh - 3 - rng() * 4, 4, 5, col); x += mw + 40 + rng() * 80; }
      else { const cl = 50 + rng() * 60; for (let y = 0; y < cl; y += 4) p.rect(x + (y % 8 < 4 ? 0 : 1), y, 2, 3, col); p.disc(x + 1, cl + 5, 5, col); p.rect(x - 3, cl, 9, 2, col); x += 70 + rng() * 90; }
    }
    p.rect(0, h - 3, w, 3, col);
  }, 81);
  return { sky: buildSanctuarySky(), layers: [far, mid, near] };
}
