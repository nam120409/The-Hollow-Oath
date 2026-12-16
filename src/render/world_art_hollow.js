// Stage 02 (THE HOLLOW) world art: tileset, decor landmarks, foreground and parallax. Procedural, like world_art.js.
// Decor entries carry their own floor row (`y`), because this stage has several floor heights.
import { Pix, makeCanvas, artRng } from './pix.js';
import { TT } from '../game/collision.js';
import { TILE, VIEW_W, VIEW_H } from '../core/util.js';
import { buildTileset, tileBody, tileTop, brickRow, THEMES } from './world_art.js';

// ============================================================================ TILES
const HOLLOW_THEME = { // 6: dark obsidian rock veined with blood-lichen
  top: '#3a2e3c', topHi: '#6a4a58', body: '#1e1822', bodyHi: '#2e2230', rock: '#261c2a', deep: '#0e0a12', tuft: '#5a1420', moss: '#5a1420', bone: '#8a7c78',
};
const CRYPT_THEME = { // 7: ancient crypt masonry, rust-red mortar stains
  top: '#5a4a56', topHi: '#8a6a74', body: '#3a2e3a', bodyHi: '#54424e', rock: '#2e2430', deep: '#130d16', tuft: '#4a1a22', moss: '#6a1824', bone: '#a89a90',
};

THEMES[6] = HOLLOW_THEME; THEMES[7] = CRYPT_THEME;   // lets the shared terrain-blending pass read these palettes

export function buildHollowTileset() {
  const ts = buildTileset();
  const rng = artRng(4242);
  for (const [id, th] of [[6, HOLLOW_THEME], [7, CRYPT_THEME]]) {
    ts.body[id] = [0, 1, 2, 3].map(() => tileBody(th, rng, 'brick'));
    ts.top[id] = [0, 1, 2, 3].map((k) => tileTop(th, rng, 'brick', k));
  }
  // one-way ledges: bone-pale iron-banded planks
  ts.wood = [0, 1].map((v) => {
    const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, 5, '#4a3a40'); p.rect(0, 0, TILE, 1, '#8a7078'); p.rect(0, 4, TILE, 1, '#16101a');
    for (let x = 2 + v; x < TILE; x += 5) p.rect(x, 1, 1, 3, '#2a1c22');
    p.rect(0, 1, TILE, 1, '#6a5058'); p.px(1, 2, '#a8142a'); p.px(TILE - 3, 3, '#a8142a');
    p.rect(0, 5, 2, 3, '#2a1c22'); p.rect(TILE - 2, 5, 2, 3, '#2a1c22');
    return p.canvas;
  });
  return ts;
}

// ============================================================================ DECOR
const S = { base: '#3a3340', hi: '#5a5062', lo: '#241e2a', deep: '#15111a', stain: '#7a0e1e', bone: '#a89a90', moss: '#4a1a22', gold: '#a8761a' };

function column(p, X, gy, h, v, rng) {
  const H = h * TILE, W = 20, top = gy - H;
  p.rect(X - 3, gy - 8, W + 6, 8, S.lo); p.rect(X - 3, gy - 8, W + 6, 1, S.hi); p.rect(X - 1, gy - 12, W + 2, 4, S.base);            // plinth
  p.rect(X, top + 10, W, H - 22, S.base);                                                                                              // shaft
  for (let x = 2; x < W - 1; x += 4) { p.rect(X + x, top + 10, 1, H - 22, S.lo); p.rect(X + x + 1, top + 10, 1, H - 22, S.hi); }     // fluting
  p.rect(X - 2, top + 4, W + 4, 6, S.hi); p.rect(X - 2, top + 9, W + 4, 1, S.deep); p.rect(X - 4, top, W + 8, 4, S.base); p.rect(X - 4, top, W + 8, 1, S.hi);   // capital
  if (v === 1) { let x = X + 6; for (let y = top + 24; y < top + 70; y += 3) { x += (rng() - 0.5) * 3; p.px(x, y, S.deep); p.px(x + 1, y + 1, S.deep); } }   // crack
  if (v === 2) { p.rect(X + 3, top + 30, 3, H - 52, S.stain); p.px(X + 4, top + H - 22, S.stain); }                                     // old blood trail
  for (let i = 0; i < 6; i++) p.px(X + 1 + ((rng() * 18) | 0), top + 12 + ((rng() * (H - 26)) | 0), S.deep);
}

function arch(p, X, gy, w, h) {
  const Wp = w * TILE, top = gy - h * TILE, pier = 14;
  for (const px of [X, X + Wp - pier]) { p.rect(px, top, pier, h * TILE, S.base); p.rect(px, top, 1, h * TILE, S.hi); p.rect(px + pier - 1, top, 1, h * TILE, S.deep); for (let y = top + 6; y < gy; y += 8) p.rect(px, y, pier, 1, S.lo); p.rect(px - 2, gy - 6, pier + 4, 6, S.lo); }
  const mid = X + Wp / 2, rise = Wp * 0.42;                                              // pointed gothic arch from both piers up to an apex
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, ax = X + pier + (mid - X - pier) * t, ay = top - Math.sin(t * Math.PI / 2) * rise * (0.45 + 0.55 * t);
    p.rect(ax, ay, 4, 6, i % 2 ? S.base : S.hi); p.px(ax, ay + 5, S.deep);
    if (i < 30) { const bx = X + Wp - pier - (X + Wp - pier - mid) * t; p.rect(bx - 4, ay, 4, 6, i % 2 ? S.hi : S.base); }          // right side snaps off near the apex
  }
  p.rect(mid - 4, top - rise - 4, 8, 3, S.stain);
}

function brazier(p, X, gy, anim) {
  p.rect(X + 2, gy - 4, 8, 4, S.lo); p.line(X + 3, gy - 4, X + 5, gy - 14, S.deep, 2); p.line(X + 9, gy - 4, X + 7, gy - 14, S.deep, 2);
  p.rect(X, gy - 18, 12, 4, '#3a3036'); p.rect(X, gy - 18, 12, 1, '#7a6a70'); p.rect(X + 1, gy - 14, 10, 2, '#16101a');
  anim.push({ t: 'brazier', x: X + 6, y: gy - 20 });
}

function altar(p, X, gy, anim, rng) {
  p.rect(X, gy - 12, 32, 12, S.base); p.rect(X - 2, gy - 15, 36, 3, S.hi); p.rect(X + 2, gy - 12, 28, 1, S.deep); p.rect(X, gy - 2, 32, 2, S.lo);
  for (let i = 0; i < 3; i++) p.px(X + 6 + i * 9, gy - 8, S.stain);
  p.rect(X + 4, gy - 16, 3, 8 - 4, '#cfbf9a'); p.rect(X + 24, gy - 20, 3, 5, '#cfbf9a'); p.px(X + 5, gy - 17, '#ffd75a'); p.px(X + 25, gy - 21, '#ffd75a');
  anim.push({ t: 'candle', x: X + 5, y: gy - 20 }, { t: 'candle', x: X + 25, y: gy - 24 });
  p.disc(X + 15, gy - 18, 2, S.bone); p.px(X + 14, gy - 18, S.deep); p.px(X + 16, gy - 18, S.deep);
  void rng;
}

function banner(p, X, top, len) {
  const L = len * 10;
  p.rect(X - 1, top, 12, 2, '#3d2a22');
  for (let i = 0; i < L; i++) { const w = i > L - 8 ? (i % 3 ? 10 : 6) : 10; p.rect(X, top + 2 + i, w, 1, i % 5 === 4 ? '#4a0a14' : '#6a0c1c'); p.px(X + w - 1, top + 2 + i, '#3a0610'); }
  for (const [dx, dy] of [[3, 12], [4, 12], [5, 12], [3, 13], [6, 13], [3, 14], [4, 14], [5, 14], [6, 14]]) p.px(X + dx, top + 2 + dy, '#a8761a');
}

function chains(p, X, top, len) {
  const L = len * TILE * 0.8;
  for (let y = 0; y < L; y += 3) { p.px(X + (y % 6 < 3 ? 0 : 1), top + y, y % 6 < 3 ? '#777485' : '#3a3945'); p.px(X + 1, top + y + 1, '#2a2933'); }
  p.rect(X - 2, top + L, 6, 2, '#545262'); p.rect(X - 1, top + L + 2, 4, 3, '#2a2933');                      // empty shackle
}

function shelves(p, X, gy, w, rng) {
  const W = w * TILE, H = 52;
  p.rect(X, gy - H, W, H, '#2a1c22'); p.rect(X, gy - H, W, 2, '#54382b'); p.rect(X, gy - H, 2, H, '#54382b'); p.rect(X + W - 2, gy - H, 2, H, '#16101a');
  for (let r = 0; r < 3; r++) {
    const y = gy - H + 4 + r * 16; p.rect(X + 2, y + 13, W - 4, 2, '#54382b');
    let x = X + 4; while (x < X + W - 6) { const bw = 2 + ((rng() * 3) | 0), bh = 7 + ((rng() * 6) | 0); if (rng() < 0.18) { x += bw + 4; continue; } p.rect(x, y + 13 - bh, bw, bh, ['#6a0c1c', '#54382b', '#8a7a5a', '#3a2a22'][(rng() * 4) | 0]); x += bw + 1; }
  }
  p.rect(X + 6, gy - 3, 7, 2, '#cfbf9a'); p.rect(X + W - 14, gy - 2, 9, 1, '#cfbf9a');                       // spilled scrolls
}

function sarcophagus(p, X, gy, v) {
  p.rect(X, gy - 12, 38, 12, S.base); p.rect(X, gy - 12, 38, 1, S.hi); p.rect(X, gy - 1, 38, 1, S.deep);
  p.rect(X - 1, gy - 17, 40, 5, S.hi); p.rect(X - 1, gy - 13, 40, 1, S.deep);
  if (v === 1) { p.tri(X + 20, gy - 17, X + 40, gy - 17, X + 40, gy - 11, '#0b0709'); p.rect(X + 26, gy - 17, 12, 1, S.deep); }     // lid pushed aside: something left
  p.rect(X + 17, gy - 11, 4, 8, S.lo); p.rect(X + 14, gy - 9, 10, 2, S.lo); p.px(X + 3, gy - 8, S.stain); p.px(X + 33, gy - 6, S.stain);
}

function statue(p, X, gy, v) {
  p.rect(X, gy - 8, 20, 8, S.base); p.rect(X, gy - 8, 20, 1, S.hi);
  for (let r = 0; r < 24; r++) { const hw = Math.round(8 - r * 0.15); p.rect(X + 10 - hw, gy - 9 - r, hw * 2, 1, r % 5 === 4 ? S.lo : S.base); p.px(X + 10 - hw, gy - 9 - r, S.hi); }
  p.rect(X + 5, gy - 36, 10, 3, S.hi);
  if (v === 0) p.disc(X + 17, gy - 10, 3, S.base); else { p.disc(X + 10, gy - 40, 3, S.base); p.rect(X + 9, gy - 41, 3, 3, S.deep); }
  p.px(X + 3, gy - 9, S.stain); p.px(X + 4, gy - 9, S.stain);
}

function bones(p, X, gy, rng) {
  for (let i = 0; i < 9; i++) { const x = X + ((rng() * 26) | 0), h = 1 + ((rng() * 3) | 0); p.rect(x, gy - h, 4 + ((rng() * 3) | 0), h, rng() < 0.5 ? S.bone : '#6a5e5a'); }
  p.disc(X + 12, gy - 3, 3, S.bone); p.px(X + 11, gy - 3, S.deep); p.px(X + 13, gy - 3, S.deep);
}

/** The fallen king's head, half-sunk in the chasm wall: the stage's first great landmark. */
function colossus(p, X, gy, anim) {
  const cx = X + 62, cy = gy + 38, rx = 46, ry = 58;
  p.ellipse(cx, cy, rx, ry, '#2a2230'); p.ellipse(cx - 4, cy - 4, rx - 6, ry - 6, '#34293a'); p.ellipse(cx - 8, cy - 8, rx - 18, ry - 18, '#3e3244');
  p.rect(cx - 56, cy - 4, 14, 80, '#241c2a');                                                    // the jaw sinks into the wall
  for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / 8), x = cx + Math.cos(a) * 44, y = cy + Math.sin(a) * 52; p.tri(x - 4, y + 3, x + 4, y + 3, x + Math.cos(a) * 6, y - 16 - (i % 2) * 8, '#4a3e50'); p.px(x, y - 8, '#a8761a'); }   // crown spikes
  p.rect(cx - 30, cy - 12, 22, 8, '#0b0709'); p.rect(cx + 8, cy - 12, 22, 8, '#0b0709');         // eye sockets
  p.rect(cx - 6, cy - 4, 12, 22, '#241c2a'); p.rect(cx - 14, cy + 22, 28, 5, '#0b0709');         // nose, slack mouth
  for (let i = 0; i < 6; i++) p.rect(cx - 12 + i * 5, cy + 27, 3, 6, '#8a7c78');
  let x = cx - 18; for (let y = cy - 40; y < cy + 6; y += 3) { x += (y % 2 ? 1 : -1); p.px(x, y, '#0b0709'); }   // a crack across the brow
  for (const sx of [-1, 1]) { p.rect(cx + sx * 19 - 1, cy - 4, 3, 40, '#5a0c18'); p.rect(cx + sx * 19, cy + 36, 1, 10, '#7a0e1e'); }   // tears of old blood
  anim.push({ t: 'eyes', x: cx - 19, y: cy - 8 }, { t: 'eyes', x: cx + 19, y: cy - 8 });
}

/** The Weeping Mask: a carved face on the antechamber wall, bleeding stone tears to the floor. */
function giantface(p, X, gy, w, anim) {
  const W = w * TILE, cx = X + W / 2, top = gy - 128;
  p.ellipse(cx, top + 56, W * 0.34, 58, '#2e2634'); p.ellipse(cx - 3, top + 52, W * 0.3, 54, '#3a303e'); p.ellipse(cx - 8, top + 46, W * 0.2, 40, '#44384a');
  p.rect(cx - W * 0.34, top + 8, W * 0.68, 6, '#a8761a'); for (let i = 0; i < 7; i++) p.tri(cx - W * 0.32 + i * (W * 0.64 / 6) - 3, top + 8, cx - W * 0.32 + i * (W * 0.64 / 6) + 3, top + 8, cx - W * 0.32 + i * (W * 0.64 / 6), top - 6 - (i % 2) * 6, '#6a5a3a');
  for (const sx of [-1, 1]) { const ex = cx + sx * 20; p.rect(ex - 9, top + 44, 18, 4, '#0b0709'); p.rect(ex - 7, top + 48, 14, 1, '#7a0e1e'); p.rect(ex - 1, top + 49, 3, 78, '#5a0c18'); p.rect(ex, top + 126, 1, 4, '#7a0e1e'); p.px(ex, top + 80, '#a8142a'); }
  p.rect(cx - 3, top + 52, 6, 24, '#2a2230'); p.rect(cx - 12, top + 86, 24, 3, '#0b0709'); p.rect(cx - 8, top + 89, 16, 1, '#7a0e1e');
  anim.push({ t: 'eyes', x: cx - 20, y: top + 47 }, { t: 'eyes', x: cx + 20, y: top + 47 });
}

function throne(p, X, gy, anim) {
  p.rect(X - 14, gy - 6, 78, 6, S.lo); p.rect(X - 8, gy - 12, 66, 6, S.base); p.rect(X - 8, gy - 12, 66, 1, S.hi);                      // dais steps
  p.rect(X + 2, gy - 36, 46, 24, '#2a1c28'); p.rect(X + 2, gy - 36, 46, 2, S.hi);                                                       // seat
  p.rect(X + 8, gy - 128, 34, 92, '#2e2432'); p.rect(X + 8, gy - 128, 34, 2, S.hi); p.rect(X + 8, gy - 128, 2, 92, S.hi); p.rect(X + 40, gy - 128, 2, 92, S.deep);
  p.tri(X + 6, gy - 128, X + 44, gy - 128, X + 25, gy - 168, '#2e2432'); p.tri(X + 12, gy - 128, X + 38, gy - 128, X + 25, gy - 160, '#3a2e3e');
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) p.tri(X + 25 + sx * (22 + i * 3) - 2, gy - 36 - i * 20, X + 25 + sx * (22 + i * 3) + 2, gy - 36 - i * 20, X + 25 + sx * (30 + i * 3), gy - 52 - i * 20, '#4a3e50');   // thorn arms
  p.rect(X + 14, gy - 120, 22, 70, '#4a0a14'); for (let i = 0; i < 10; i++) p.rect(X + 14 + (i % 2) * 2, gy - 50 + i, 22 - (i % 2) * 4, 1, '#3a0610');   // draped veil
  for (const [dx, dy] of [[9, 28], [10, 28], [11, 28], [9, 30], [12, 30], [9, 32], [10, 32], [11, 32]]) p.px(X + 18 + dx - 6, gy - 108 + dy - 20, '#a8761a');
  anim.push({ t: 'ember', x: X + 25, y: gy - 90 });
}


/** A broken royal statue: one of the six kings. v: 0 headless, 1 armless, 2 toppled crown, 3 half-sunk, 4 weeping, 5 an empty plinth wrapped in chain. */
function kingstatue(p, X, gy, v) {
  p.rect(X - 2, gy - 7, 26, 7, S.lo); p.rect(X - 2, gy - 7, 26, 1, S.hi); p.rect(X + 1, gy - 10, 20, 3, S.base);                    // plinth
  if (v === 5) { for (let i = 0; i < 7; i++) { p.line(X + 3, gy - 11 - i * 3, X + 19, gy - 8 - i * 3 + (i % 2) * 2, '#7a7788', 1); } p.rect(X + 9, gy - 30, 5, 3, '#545262'); return; }
  const sink = v === 3 ? 12 : 0, g = gy - 10 + sink;
  p.rect(X + 4, g - 26, 14, 26, S.base); p.rect(X + 4, g - 26, 14, 2, S.hi); p.rect(X + 15, g - 24, 3, 24, S.lo);                       // robed body
  p.rect(X + 1, g - 24, 6, 5, S.base); p.rect(X + 15, g - 24, 6, 5, S.base);                                                          // shoulders
  p.rect(X + 6, g - 12, 10, 2, S.gold); p.px(X + 10, g - 12, '#ffd070');                                                              // a belt of gold, long since pawned
  if (v !== 0) { p.rect(X + 8, g - 36, 7, 10, S.base); p.rect(X + 7, g - 38, 9, 3, S.gold); p.px(X + 8, g - 40, S.gold); p.px(X + 11, g - 41, S.gold); p.px(X + 14, g - 40, S.gold); }   // head + crown
  else { p.rect(X + 9, g - 29, 4, 3, S.deep); }                                                                                       // snapped neck
  if (v === 1) { p.rect(X + 1, g - 22, 4, 9, S.deep); p.rect(X + 17, g - 20, 3, 4, S.deep); }
  else p.rect(X + 1, g - 19, 3, 14, S.base);
  if (v === 2) { p.rect(X + 22, gy - 4, 8, 3, S.gold); p.px(X + 24, gy - 6, S.gold); p.px(X + 27, gy - 6, S.gold); }                // the crown, rolled to the floor
  if (v === 4) for (const ex of [X + 9, X + 13]) { p.rect(ex, g - 33, 1, 20, S.stain); p.px(ex, g - 13, '#a8142a'); }
  for (let i = 0; i < 4; i++) p.px(X + 5 + ((i * 7) % 12), g - 6 - i * 5, S.deep);                                                    // cracks
}

/** A wall of archive shelves: dense spines, some burning crimson from inside. w,h in tiles. */
function bookwall(p, X, gy, w, h, rng) {
  const W = w * TILE, H = h * TILE, top = gy - H;
  p.rect(X, top, W, H, '#1c1218'); p.rect(X, top, W, 2, '#54382b'); p.rect(X, top, 2, H, '#54382b'); p.rect(X + W - 2, top, 2, H, '#0e080c');
  for (let r = 0; r < h * 2; r++) {
    const y = top + 5 + r * 8; p.rect(X + 2, y + 6, W - 4, 2, '#54382b');
    let x = X + 4;
    while (x < X + W - 6) {
      const bw = 2 + ((rng() * 3) | 0), bh = 4 + ((rng() * 3) | 0);
      if (rng() < 0.12) { x += bw + 3; continue; }
      const k = rng(), c = k < 0.18 ? '#a8142a' : k < 0.3 ? '#d42a3c' : ['#4a1a22', '#54382b', '#8a7a5a', '#2e2230', '#3a2a22'][(rng() * 5) | 0];
      p.rect(x, y + 6 - bh, bw, bh, c); if (k < 0.18) { p.px(x, y + 6 - bh, '#ff7a6a'); }
      x += bw + 1;
    }
  }
  const g = p.g; g.fillStyle = 'rgba(190,24,48,0.10)'; g.fillRect(X, top, W, H);                                                       // faint red glow over the stacks
}

function desk(p, X, gy, anim) {
  p.rect(X, gy - 11, 30, 3, '#54382b'); p.rect(X, gy - 11, 30, 1, '#8a6347'); p.rect(X + 2, gy - 8, 3, 8, '#2a1c22'); p.rect(X + 25, gy - 8, 3, 8, '#2a1c22'); p.rect(X + 4, gy - 8, 22, 1, '#16101a');
  p.rect(X + 6, gy - 14, 9, 3, '#cfbf9a'); p.rect(X + 6, gy - 14, 9, 1, '#fff1c8'); p.rect(X + 10, gy - 14, 1, 3, '#8a7a5a');         // open book
  p.rect(X + 20, gy - 16, 3, 5, '#cfbf9a'); p.px(X + 21, gy - 17, '#ffd75a'); anim.push({ t: 'candle', x: X + 21, y: gy - 20 });      // candle
  p.rect(X + 24, gy - 13, 2, 2, '#7a0e1e');                                                                                           // ink
}
function lectern(p, X, gy) {
  p.rect(X + 4, gy - 3, 10, 3, S.lo); p.rect(X + 8, gy - 16, 3, 13, S.base); p.tri(X + 1, gy - 20, X + 18, gy - 20, X + 9, gy - 15, S.hi); p.rect(X + 2, gy - 21, 15, 2, '#cfbf9a'); p.px(X + 9, gy - 21, '#7a0e1e');
}
function lightshaft(p, X, top, w, h) {
  const g = p.g;
  for (let i = 0; i < h; i++) { const a = 0.07 * (1 - i / h); g.fillStyle = `rgba(190,60,80,${a})`; g.fillRect(X + i * 0.3, top + i * TILE * 0.5, w * TILE * (0.7 + i / h * 0.6), TILE * 0.5 + 1); }
}

export function renderHollowDecor(level, canvas) {
  const W = level.width, H = level.height;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(2024), anim = [];
  // landmark pieces first (they sit furthest back), then ordinary furniture
  const order = { colossus: 0, giantface: 0, lightshaft: 0, bookwall: 1, throne: 1, arch: 1, column: 2 };
  const list = [...level.decor].sort((a, b) => (order[a.t] ?? 3) - (order[b.t] ?? 3));
  for (const d of list) {
    const X = d.x * TILE, gy = d.y * TILE;
    switch (d.t) {
      case 'column': column(p, X, gy, d.h || 9, d.v || 0, rng); break;
      case 'arch': arch(p, X, gy, d.w || 9, d.h || 8); break;
      case 'brazier': brazier(p, X, gy, anim); break;
      case 'altar': altar(p, X, gy, anim, rng); break;
      case 'banner': banner(p, X, gy, d.len || 8); break;
      case 'chains': chains(p, X, gy, d.len || 6); break;
      case 'shelves': shelves(p, X, gy, d.w || 5, rng); break;
      case 'sarcophagus': sarcophagus(p, X, gy, d.v || 0); break;
      case 'statue': statue(p, X, gy, d.v || 0); break;
      case 'bones': bones(p, X, gy, rng); break;
      case 'colossus': colossus(p, X, gy, anim); break;
      case 'giantface': giantface(p, X, gy, d.w || 10, anim); break;
      case 'throne': throne(p, X, gy, anim); break;
      case 'kingstatue': kingstatue(p, X, gy, d.v || 0); break;
      case 'bookwall': bookwall(p, X, gy, d.w || 5, d.h || 6, rng); break;
      case 'desk': desk(p, X, gy, anim); break;
      case 'lectern': lectern(p, X, gy); break;
      case 'lightshaft': lightshaft(p, X, gy, d.w || 4, d.h || 10); break;
      default: break;
    }
  }
  return { canvas: c, anim };
}

// ============================================================================ FOREGROUND
/** Low dark clutter on every floor surface and a few dripping stalactite tips under ceilings. Nothing tall, nothing in the boss arena. */
export function renderHollowForeground(level, canvas) {
  const W = level.width, H = level.height, tm = level.tm;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(808), ink = '#09050a', hi = '#2a1018';
  const arena = level.data.boss ? level.data.boss.arena[0] : tm.w;
  for (let tx = 5; tx < tm.w - 2; tx += 3 + ((rng() * 5) | 0)) {
    if (tx > arena - 3) break;
    for (let ty = 1; ty < tm.h; ty++) {
      const t = tm.get(tx, ty), above = tm.get(tx, ty - 1);
      const solid = t === TT.SOLID;
      if (solid && above === TT.EMPTY && rng() < 0.6) {            // a floor surface
        const x = tx * TILE, gy = ty * TILE + 1, k = rng();
        if (k < 0.45) { for (let i = 0; i < 6; i++) { const ang = -Math.PI / 2 + (rng() - 0.5) * 2, len = 4 + rng() * 6; p.line(x + i * 2, gy, x + i * 2 + Math.cos(ang) * len, gy + Math.sin(ang) * len, ink, 1); } p.rect(x - 1, gy - 2, 14, 3, ink); }
        else if (k < 0.8) { p.rect(x, gy - 3, 7, 4, ink); p.rect(x + 5, gy - 6, 6, 7, ink); p.px(x + 6, gy - 6, hi); }
        else { p.line(x, gy, x + 2, gy - 9, ink, 2); p.line(x - 2, gy - 6, x + 5, gy - 7, ink, 2); p.rect(x - 2, gy - 2, 8, 3, ink); }
      } else if (solid && tm.get(tx, ty + 1) === TT.EMPTY && ty < tm.h - 1 && rng() < 0.5) {   // a ceiling underside
        const x = tx * TILE, y = (ty + 1) * TILE;
        p.tri(x + 2, y - 1, x + 9, y - 1, x + 5, y + 8 + ((rng() * 6) | 0), ink); if (rng() < 0.4) p.px(x + 5, y + 6, '#7a0e1e');
      }
    }
  }
  // drowned chambers: a translucent crimson flood over the lower hall, brighter at the surface
  for (const d of level.decor) {
    if (d.t !== 'water') continue;
    const X = d.x * TILE, top = d.y * TILE, Wd = (d.w || 10) * TILE, Hd = (d.h || 4) * TILE, g = p.g;
    for (let y = 0; y < Hd; y += 2) { g.fillStyle = `rgba(${96 - y * 0.2 | 0},12,34,${0.30 + Math.min(0.28, y / Hd * 0.3)})`; g.fillRect(X, top + y, Wd, 2); }
    g.fillStyle = 'rgba(255,120,130,0.35)'; g.fillRect(X, top, Wd, 1);
    const wr = artRng(d.x * 7 + 3);
    for (let i = 0; i < Wd / 10; i++) { g.fillStyle = 'rgba(255,150,160,0.25)'; g.fillRect(X + ((wr() * Wd) | 0), top + 2 + ((wr() * 5) | 0), 5 + ((wr() * 6) | 0), 1); }
  }
  return c;
}

// ============================================================================ PARALLAX
function lerpHex(a, b, t) { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

function buildHollowSky() {
  const p = new Pix(VIEW_W, VIEW_H);
  const stops = [[0, '#07030a'], [0.4, '#16060e'], [0.75, '#34091a'], [1, '#5a1022']];
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < VIEW_H; y++) {
    const t = y / (VIEW_H - 1); let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [t0, c0] = stops[i], [t1, c1] = stops[i + 1], k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let x = 0; x < VIEW_W; x++) p.px(x, y, lerpHex(c0, c1, Math.min(1, Math.max(0, Math.round(k * 5 + (bayer[y & 3][x & 3] / 16 - 0.5)) / 5))));
  }
  // slanting shafts of dull crimson light falling through the cavern roof
  const rng = artRng(17);
  for (let i = 0; i < 5; i++) { const x0 = 40 + i * 86 + rng() * 30, w = 10 + rng() * 14; for (let y = 0; y < VIEW_H; y++) { const x = x0 + y * 0.35, a = 0.05 + 0.06 * (1 - y / VIEW_H); p.g.fillStyle = `rgba(190,50,70,${a})`; p.g.fillRect(Math.round(x), y, Math.round(w), 1); } }
  for (let i = 0; i < 50; i++) p.px(rng() * VIEW_W, rng() * VIEW_H, rng() < 0.5 ? '#3a1220' : '#5a1c2c');   // drifting ash
  return p.canvas;
}

function layer(levelW, f, h, color, fn, seed) {
  const w = Math.ceil(VIEW_W + (levelW - VIEW_W) * f) + 8, p = new Pix(w, h);
  fn(p, artRng(seed), color, w, h);
  return { f, w, h, canvas: p.canvas };
}

export function buildHollowParallax(levelW) {
  // far: enormous colonnade and sleeping colossi
  const far = layer(levelW, 0.1, 160, '#1a0a14', (p, rng, col, w, h) => {
    const hi = '#2a1220';
    for (let x = 6; x < w - 30; x += 46 + ((rng() * 40) | 0)) {
      const ph = 80 + ((rng() * 60) | 0), pw = 16 + ((rng() * 8) | 0);
      p.rect(x, h - ph, pw, ph, col); p.rect(x, h - ph, 2, ph, hi); p.rect(x - 4, h - ph - 6, pw + 8, 6, col);
      if (rng() < 0.6) { const span = 50 + ((rng() * 30) | 0); for (let i = 0; i <= 30; i++) { const t = i / 30; p.rect(x + pw + t * span, h - ph - 6 - Math.sin(t * Math.PI) * 22, 3, 5, col); } }   // arches between piers
    }
    for (let i = 0; i < 2; i++) { const gx = w * (0.25 + i * 0.45), gh = 110; p.ellipse(gx, h - gh, 18, 22, col); p.rect(gx - 34, h - gh + 14, 68, gh, col); p.rect(gx - 8, h - gh - 22, 3, 12, col); p.rect(gx + 5, h - gh - 24, 3, 14, col); p.px(gx - 6, h - gh - 2, '#7a0e1e'); p.px(gx + 6, h - gh - 2, '#7a0e1e'); }   // seated giants with crowns
    for (let y = h - 30; y < h; y++) p.rect(0, y, w, 1, `rgba(90,16,34,${(y - (h - 30)) / 30 * 0.5})`);
  }, 61);
  // mid: broken arcades, hanging chains, shattered pillars
  const mid = layer(levelW, 0.28, 180, '#210c18', (p, rng, col, w, h) => {
    let x = 10;
    while (x < w - 40) {
      const k = rng();
      if (k < 0.5) { const ph = 60 + ((rng() * 50) | 0); p.rect(x, h - ph, 12, ph, col); p.rect(x - 3, h - ph - 4, 18, 5, col); p.rect(x + 2, h - ph + 8, 2, ph - 16, '#2e1020'); x += 50 + ((rng() * 50) | 0); }
      else if (k < 0.75) { const span = 54 + ((rng() * 24) | 0), ph = 70; p.rect(x, h - ph, 11, ph, col); p.rect(x + span, h - ph, 11, ph, col); for (let i = 0; i <= 24; i++) { const t = i / 24; p.rect(x + 11 + t * (span - 11), h - ph - 3 - Math.sin(t * Math.PI) * 24, 3, 5, col); } x += span + 40; }
      else { const cl = 40 + ((rng() * 60) | 0); p.rect(x, 0, 1, cl, '#2e1020'); for (let y = 0; y < cl; y += 3) p.px(x + (y % 6 < 3 ? 0 : 1), y, '#3a1426'); x += 30 + ((rng() * 40) | 0); }
    }
    p.rect(0, h - 4, w, 4, col);
    for (let y = 0; y < 40; y++) p.rect(0, h - 40 + y, w, 1, `rgba(120,20,40,${y / 40 * 0.3})`);
  }, 71);
  // near: stalagmites and thorned roots
  const near = layer(levelW, 0.52, 200, '#10050b', (p, rng, col, w, h) => {
    let x = 20 + rng() * 40;
    while (x < w - 20) {
      if (rng() < 0.6) { const sh = 24 + rng() * 50, sw = 10 + rng() * 10; p.tri(x, h, x + sw, h, x + sw / 2 + (rng() - 0.5) * 5, h - sh, col); x += 40 + rng() * 80; }
      else { const th = 30 + rng() * 40; p.line(x, h, x + (rng() - 0.5) * 8, h - th, col, 3); for (let i = 0; i < 4; i++) p.line(x, h - th * (0.3 + i * 0.18), x + (i % 2 ? 9 : -9), h - th * (0.4 + i * 0.18) - 5, col, 2); x += 60 + rng() * 90; }
    }
    p.rect(0, h - 3, w, 3, col);
  }, 81);
  return { sky: buildHollowSky(), layers: [far, mid, near] };
}

void brickRow;
