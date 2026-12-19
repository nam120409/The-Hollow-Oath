// THE WINTER MUSTER world art (stage 5): tileset (rimed earth, frost-iron masonry, ice), decor landmarks, foreground and parallax. All procedural.
// Palette: desaturated steel-blue and grey with snow whites; the only warm notes are old rag-red banners and tarnished gold.
// Decor entries carry their own floor row (`y`). Animated decor (banner cloth, cold fires) is returned in `anim` and drawn by the renderer.
import { Pix, makeCanvas, artRng } from './pix.js';
import { TT } from '../game/collision.js';
import { TILE, VIEW_W, VIEW_H } from '../core/util.js';
import { buildTileset, tileBody, tileTop, THEMES, hash } from './world_art.js';

export const MUSTER_FOG = { far: [120, 140, 164], back: [150, 170, 192], front: [200, 214, 228], ground: [176, 192, 210], wisp: [210, 224, 238] };

// ============================================================================ TILES
const RIME = { top: '#e4edf5', topHi: '#ffffff', body: '#4d5d72', bodyHi: '#667a92', rock: '#38475b', deep: '#18202c', tuft: '#c4d6e6', moss: '#8db4d0', bone: '#cfd8e0' };
const FROST = { top: '#7d8da6', topHi: '#c0d0e2', body: '#364458', bodyHi: '#4c5c74', rock: '#2a3546', deep: '#131a25', tuft: '#9fb8cf', moss: '#8db4d0', bone: '#cfd8e0' };
THEMES[10] = RIME; THEMES[11] = FROST;   // lets the shared terrain-blending pass read these palettes

function frozenBody(th, rng) {
  const p = new Pix(TILE, TILE);
  p.rect(0, 0, TILE, TILE, th.body);
  for (let i = 0; i < 3; i++) { const y = 2 + i * 5 + ((rng() * 3) | 0), x = (rng() * 8) | 0; p.rect(x, y, 5 + ((rng() * 7) | 0), 1, th.deep); }
  for (let i = 0; i < 5; i++) { const x = (rng() * 13) | 0, y = (rng() * 13) | 0, w = 2 + ((rng() * 3) | 0), h = 2 + ((rng() * 2) | 0); p.rect(x, y, w, h, th.rock); p.px(x, y, th.bodyHi); p.px(x + w - 1, y + h - 1, th.deep); }
  for (let i = 0; i < 3; i++) { const x = (rng() * 12) | 0, y = (rng() * 14) | 0; p.line(x, y, x + 2 + ((rng() * 3) | 0), y + 1 + ((rng() * 3) | 0), th.moss, 1); }   // ice veins
  for (let i = 0; i < 4; i++) p.px((rng() * 16) | 0, (rng() * 16) | 0, th.deep);
  if (rng() < 0.18) { const x = 1 + ((rng() * 10) | 0), y = 3 + ((rng() * 9) | 0); p.rect(x, y, 4, 1, th.bone); p.px(x + 1, y + 1, th.bone); }   // a buried bone: the army, under its own snow
  return p.canvas;
}
function snowTop(th, rng, k) {
  const p = new Pix(TILE, TILE);
  p.rect(0, 0, TILE, TILE, th.body);
  for (let i = 0; i < 3; i++) { const y = 8 + i * 3 + ((rng() * 2) | 0); p.rect((rng() * 6) | 0, y, 4 + ((rng() * 6) | 0), 1, th.deep); }
  for (let i = 0; i < 3; i++) { const x = (rng() * 13) | 0, y = 8 + ((rng() * 7) | 0); p.rect(x, y, 3, 2, th.rock); p.px(x, y, th.bodyHi); }
  // packed snow cap: ragged drift edge, lit top, blue shadow under it
  for (let x = 0; x < TILE; x++) {
    const h = 4 + ((rng() * 3) | 0) + (Math.sin((x + k * 5) * 0.55) > 0.5 ? 1 : 0);
    p.rect(x, 0, 1, h, th.top); p.px(x, h, '#9fb4c8'); if (rng() < 0.4) p.px(x, h + 1, '#6a7f96');
  }
  p.rect(0, 0, TILE, 1, th.topHi); p.rect(0, 1, TILE, 1, '#f4f9ff');
  for (let i = 0; i < 4; i++) p.px((rng() * 16) | 0, 2 + ((rng() * 3) | 0), '#cadbe9');
  for (let i = 0; i < 2; i++) { const x = (rng() * 14) | 0; p.px(x, 1, '#ffffff'); p.px(x + 1, 2, '#bcd2e6'); }   // sparkle
  if (rng() < 0.22) p.px((rng() * 16) | 0, 3, '#7aa8c8');
  return p.canvas;
}
function frostTop(th, rng, k) {
  const p = tileTop(th, rng, 'brick', k);
  const g = p.getContext('2d');
  g.fillStyle = '#eef6fc'; for (let x = 0; x < TILE; x++) { const h = ((rng() * 2) | 0) + (x % 5 === 0 ? 2 : 1); g.fillRect(x, 0, 1, h); }
  g.fillStyle = '#9fb4c8'; for (let i = 0; i < 4; i++) g.fillRect((rng() * 15) | 0, 3, 2, 1);
  return p;
}

export function buildMusterTileset() {
  const ts = buildTileset();
  const rng = artRng(5151);
  ts.body[10] = [0, 1, 2, 3].map(() => frozenBody(RIME, rng));
  ts.top[10] = [0, 1, 2, 3].map((k) => snowTop(RIME, rng, k));
  ts.body[11] = [0, 1, 2, 3].map(() => { const c = tileBody(FROST, rng, 'brick'), g = c.getContext('2d'); g.fillStyle = 'rgba(190,225,250,0.18)'; for (let i = 0; i < 6; i++) g.fillRect((rng() * 14) | 0, (rng() * 15) | 0, 3, 1); return c; });
  ts.top[11] = [0, 1, 2, 3].map((k) => frostTop(FROST, rng, k));
  // one-way ledges: frozen planks with icicles; (lake floes are covered with ice by the foreground pass)
  ts.wood = [0, 1].map((v) => {
    const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, 5, '#4a4640'); p.rect(0, 0, TILE, 1, '#e8f2fa'); p.rect(0, 1, TILE, 1, '#9fb4c8'); p.rect(0, 4, TILE, 1, '#14181f');
    for (let x = 3 + v; x < TILE; x += 5) p.rect(x, 2, 1, 2, '#2a2824');
    p.rect(0, 5, 2, 3, '#2c2a26'); p.rect(TILE - 2, 5, 2, 3, '#2c2a26');
    for (let x = 2 + v; x < TILE; x += 5) p.tri(x, 5, x + 2, 5, x + 1, 9 + ((x + v) % 3), '#cdeeff');
    return p.canvas;
  });
  // spikes: jagged ice crystals
  { const p = new Pix(TILE, TILE);
    for (let i = 0; i < 4; i++) { const x = i * 4, h = 8 + ((i * 5) % 4); p.tri(x, 16, x + 4, 16, x + 2, 16 - h, '#8cc8ec'); p.tri(x + 2, 16, x + 4, 16, x + 2, 16 - h, '#3f78a4'); p.px(x + 2, 16 - h, '#ffffff'); p.px(x + 1, 16 - h / 2, '#d6f2ff'); }
    p.rect(0, 14, 16, 2, '#1e2a3a'); ts.spikes = p.canvas; }
  // breakable: a cracked slab of ice
  { const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, TILE, '#5d86a8'); p.rect(0, 0, TILE, 2, '#a8d4f0'); p.rect(0, 0, 2, TILE, '#8cc0e0'); p.rect(TILE - 2, 0, 2, TILE, '#34587a'); p.rect(0, TILE - 2, TILE, 2, '#2a4866');
    p.line(6, 0, 9, 6, '#10202e', 1); p.line(9, 6, 5, 11, '#10202e', 1); p.line(5, 11, 8, 16, '#10202e', 1); p.px(7, 6, '#ffffff'); p.px(6, 11, '#ffffff');
    p.rect(3, 3, 2, 1, '#e8f6ff'); ts.breakable = p.canvas; }
  // boss gate: a portcullis of frost-black iron
  { const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, TILE, '#10151e');
    for (let x = 1; x < TILE; x += 5) { p.rect(x, 0, 2, TILE, '#4c5c74'); p.px(x, 0, '#c0d0e2'); }
    p.rect(0, 4, TILE, 1, '#8fa3ba'); p.rect(0, 11, TILE, 1, '#8fa3ba'); p.px(2, 2, '#dcecf6'); for (let x = 2; x < TILE; x += 5) p.tri(x, 12, x + 2, 12, x + 1, 16, '#cdeeff');
    ts.gate = p.canvas; }
  return ts;
}

// ============================================================================ DECOR
const S = { snow: '#e6eef6', snowHi: '#ffffff', snowSh: '#9fb4c8', ice: '#8cc8ec', iceHi: '#d6f2ff', iceLo: '#3f78a4', iron: '#4a586e', ironHi: '#8fa3ba', ironLo: '#232c3b', deep: '#121823', wood: '#4a3e36', woodHi: '#76624e', rag: '#6e3c4a', ragLo: '#40222c', pale: '#9aa6b8', gold: '#b79a52', stone: '#56627a', stoneHi: '#7a88a2', stoneLo: '#323c50' };

function drift(p, X, gy, w, rng) {
  for (let x = 0; x < w * TILE; x++) { const k = Math.sin(x / (w * TILE) * Math.PI), h = Math.round(k * (6 + 3 * Math.sin(x * 0.4 + rng() * 2))); if (h > 0) { p.rect(X + x, gy - h, 1, h, S.snow); p.px(X + x, gy - h, S.snowHi); p.px(X + x, gy - 1, S.snowSh); } }
}
function snowCap(p, x, y, w, rng) {
  p.rect(x, y - 2, w, 2, S.snow); p.rect(x, y - 3, w, 1, S.snowHi);
  for (let i = 0; i < w; i += 3) if (rng() < 0.7) p.px(x + i, y - 4, S.snowHi);
  for (let i = 0; i < w; i += 4) if (rng() < 0.5) p.tri(x + i, y, x + i + 2, y, x + i + 1, y + 3 + ((rng() * 4) | 0), S.iceHi);
}

function standard(p, X, gy, h, v, anim, rng) {
  const top = gy - h * TILE;
  drift(p, X - 9, gy, 1.6, rng);
  p.rect(X, top, 3, h * TILE, S.wood); p.rect(X, top, 1, h * TILE, S.woodHi);
  p.rect(X - 7, top + 3, 17, 2, S.wood); p.tri(X - 2, top, X + 5, top, X + 1, top - 12, S.gold); p.px(X + 1, top - 11, '#e8d08a');
  for (let y = top + 6; y < gy - 8; y += 7) p.px(X + 1, y, S.snowHi);                                                  // rime along the pole
  p.rect(X - 1, gy - 6, 5, 6, S.snow); p.px(X, gy - 6, S.snowHi);
  anim.push({ t: 'flag', x: X, y: top + 6, len: 20 + ((rng() * 10) | 0) + h, hh: 9 + ((h / 2) | 0), v, ph: rng() * 6 });
}

function frozenSoldier(p, x, gy, k, rng, s = 1) {
  const slump = k === 2, tall = 22 * s;
  p.rect(x - 1, gy - 4, 8, 4, S.snow);                                                                            // snow to the knees
  p.rect(x, gy - tall * 0.5, 6, tall * 0.5 - 3, S.ironLo); p.rect(x - 1, gy - tall, 8, tall * 0.5, S.iron); p.rect(x - 1, gy - tall, 8, 1, S.ironHi);
  p.rect(x + 5, gy - tall, 2, tall * 0.5, S.ironLo); p.rect(x - 2, gy - tall + 7, 10, 2, S.ragLo);
  const hy = gy - tall - (slump ? 1 : 3);
  p.tri(x - 1, hy + 4, x + 7, hy + 4, x + 3, hy - 6, S.ironHi); p.rect(x, hy + 2, 7, 4, S.iron); p.px(x + 5, hy + 3, '#9ad8ff');
  p.disc(x - 3, gy - tall * 0.7, 4, S.iron); p.disc(x - 3, gy - tall * 0.7, 2, S.ironHi);                           // shield
  const tilt = slump ? 8 : 2; p.line(x + 6, gy - tall * 0.65, x + 6 + 18 * s, gy - tall * 0.65 - tilt * 3 - 8 * s, S.wood, 1); p.tri(x + 6 + 18 * s, gy - tall * 0.65 - tilt * 3 - 8 * s - 1, x + 6 + 18 * s, gy - tall * 0.65 - tilt * 3 - 8 * s + 2, x + 6 + 23 * s, gy - tall * 0.65 - tilt * 3 - 10 * s, S.ironHi);
  p.rect(x - 2, gy - tall, 10, tall - 2, 'rgba(140,200,240,0.26)');                                               // the ice sheet over him
  p.px(x, gy - tall + 2, S.snowHi); for (let i = 0; i < 3; i++) p.tri(x + i * 3, gy - tall * 0.2, x + i * 3 + 2, gy - tall * 0.2, x + i * 3 + 1, gy - tall * 0.2 + 4, S.iceHi);
}
function rank(p, X, gy, n, big, rng) {
  const s = big ? 1.35 : 1;
  for (let i = 0; i < n; i++) frozenSoldier(p, X + i * Math.round(13 * s), gy - (i % 2), (i * 7 + X) % 3, rng, s);
}

function spear(p, X, gy, h, rng) {
  const top = gy - h * TILE, lean = 7;
  drift(p, X - 14, gy, 2.2, rng);
  p.line(X, gy - 2, X + lean, top, S.wood, 4); p.line(X + 1, gy - 2, X + lean + 1, top, S.woodHi, 1);
  const hx = X + lean; p.tri(hx - 7, top + 4, hx + 8, top + 4, hx + 1, top - 30, S.ironHi); p.tri(hx + 1, top + 4, hx + 8, top + 4, hx + 1, top - 30, S.iron); p.rect(hx - 1, top - 20, 2, 22, S.iceHi);
  p.rect(hx - 4, top + 4, 10, 3, S.ironLo); for (let i = 0; i < 5; i++) p.line(hx + 1, top + 7, hx - 6 + i * 3, top + 21 + (i % 2) * 6, S.rag, 1);   // rags tied under the head
  for (let y = top + 14; y < gy - 14; y += 11) p.px(X + (y - top) * lean / (gy - top), y, S.snowHi);
}

function siege(p, X, gy, v, rng) {
  drift(p, X - 6, gy, 4, rng);
  if (v === 0) {   // trebuchet, arm snapped, frozen mid-throw
    p.line(X + 6, gy - 2, X + 30, gy - 66, S.wood, 5); p.line(X + 54, gy - 2, X + 30, gy - 66, S.wood, 5); p.line(X + 3, gy - 2, X + 20, gy - 40, S.woodHi, 1);
    p.rect(X + 26, gy - 70, 10, 5, S.ironLo); p.line(X + 30, gy - 66, X - 10, gy - 34, S.wood, 4); p.line(X + 30, gy - 66, X + 70, gy - 90, S.wood, 4);
    p.rect(X + 66, gy - 88, 10, 12, S.stoneLo); p.rect(X + 66, gy - 88, 10, 2, S.stoneHi); p.line(X + 70, gy - 90, X + 70, gy - 84, S.ironHi, 1);
    p.rect(X + 2, gy - 8, 56, 8, S.wood); p.rect(X + 2, gy - 8, 56, 1, S.woodHi); p.disc(X + 10, gy - 5, 6, S.wood); p.disc(X + 52, gy - 5, 6, S.wood); p.disc(X + 10, gy - 5, 2, S.ironLo); p.disc(X + 52, gy - 5, 2, S.ironLo);
    for (let i = 0; i < 6; i++) p.px(X + 30 + ((rng() * 36) | 0), gy - 20 - ((rng() * 40) | 0), S.snowHi);
    snowCap(p, X + 20, gy - 68, 22, rng); icicles(p, X + 4, gy - 8, 7, 8, 8);
  } else {   // ballista on a frozen cart
    p.rect(X, gy - 10, 40, 5, S.wood); p.rect(X, gy - 10, 40, 1, S.woodHi); p.disc(X + 8, gy - 6, 6, S.wood); p.disc(X + 32, gy - 6, 6, S.wood); p.disc(X + 8, gy - 6, 2, S.ironLo); p.disc(X + 32, gy - 6, 2, S.ironLo);
    p.line(X + 20, gy - 10, X + 20, gy - 26, S.wood, 4); p.line(X + 8, gy - 38, X + 20, gy - 24, S.woodHi, 3); p.line(X + 8, gy - 12, X + 20, gy - 24, S.woodHi, 3); p.line(X + 9, gy - 38, X + 9, gy - 12, S.ironHi, 1);
    p.line(X + 20, gy - 25, X + 54, gy - 30, S.wood, 3); p.tri(X + 54, gy - 33, X + 54, gy - 27, X + 64, gy - 31, S.ironHi);
    snowCap(p, X + 4, gy - 10, 34, rng); icicles(p, X + 2, gy - 6, 6, 6, 6);
  }
}
function icicles(p, x, y, n, step, len) { for (let i = 0; i < n; i++) p.tri(x + i * step, y, x + i * step + 2, y, x + i * step + 1, y + len - (i % 3) * 2, S.iceHi); }

function palisade(p, X, top, w, rng) {   // sharpened stakes jutting from the block tops (y is the block's top row)
  for (let x = 0; x < w * TILE - 2; x += 4) { const h = 14 + ((rng() * 8) | 0); p.rect(X + x, top - h, 3, h, S.wood); p.px(X + x, top - h + 1, S.woodHi); p.tri(X + x - 0.5, top - h, X + x + 3.5, top - h, X + x + 1.5, top - h - 5, S.woodHi); p.px(X + x + 1, top - h - 3, S.snowHi); if (rng() < 0.4) p.rect(X + x, top - h + 3, 3, 1, S.snow); }
  p.rect(X, top - 8, w * TILE, 2, S.ironLo);
}
function ram(p, X, gy, rng) {
  p.rect(X, gy - 14, 48, 8, S.wood); p.rect(X, gy - 14, 48, 1, S.woodHi); p.rect(X + 44, gy - 16, 8, 12, S.ironLo); p.rect(X + 44, gy - 16, 8, 2, S.ironHi); p.tri(X + 52, gy - 16, X + 52, gy - 4, X + 58, gy - 10, S.ironHi);
  p.disc(X + 10, gy - 5, 6, S.wood); p.disc(X + 36, gy - 5, 6, S.wood); p.disc(X + 10, gy - 5, 2, S.ironLo); p.disc(X + 36, gy - 5, 2, S.ironLo);
  p.rect(X + 2, gy - 22, 44, 3, S.ragLo); snowCap(p, X, gy - 14, 48, rng); icicles(p, X + 4, gy - 6, 9, 5, 5);
}
function tent(p, X, gy, v, rng) {
  const W = 62, H = 38, col = v === 1 ? '#7a4a58' : '#6a7a92', colLo = v === 1 ? '#4a2a34' : '#3e4a5e', colHi = v === 1 ? '#9a6474' : '#8c9cb4';
  drift(p, X - 6, gy, 5, rng);
  p.tri(X, gy, X + W, gy, X + W / 2, gy - H, col); p.tri(X + W / 2, gy, X + W, gy, X + W / 2, gy - H, colLo); p.tri(X, gy, X + W / 2 - 4, gy, X + W / 2 - 2, gy - H, colHi);
  for (let i = 0; i < 4; i++) p.line(X + W / 2, gy - H, X + 6 + i * 14, gy, colLo, 1);
  p.tri(X + W / 2 - 7, gy, X + W / 2 + 7, gy, X + W / 2, gy - 18, S.deep); p.tri(X + W / 2 - 3, gy, X + W / 2 + 7, gy, X + W / 2, gy - 18, '#0a0e14');   // the flap, open on dark
  p.tri(X + 8, gy - H * 0.55, X + W - 8, gy - H * 0.55, X + W / 2, gy - H - 1, S.snow); p.tri(X + 14, gy - H * 0.55, X + W - 14, gy - H * 0.55, X + W / 2, gy - H - 1, S.snowHi);
  p.line(X + W / 2, gy - H, X + W / 2, gy - H - 10, S.wood, 2);
  p.rect(X + W / 2 + 1, gy - H - 10, 8, 5, v === 1 ? S.gold : S.rag); icicles(p, X + 6, gy - 2, 10, 5, 5);
  for (let i = 0; i < 3; i++) p.line(X + 3 + i * 18, gy - 1, X - 8 + i * 18, gy - 3, S.wood, 1);
}
function campfire(p, X, gy, dead, anim) {
  p.disc(X + 8, gy - 2, 7, S.stoneLo); p.rect(X, gy - 2, 17, 3, S.stoneLo); for (let i = 0; i < 6; i++) p.disc(X + 2 + i * 2.6, gy - 3 + (i % 2), 2, i % 2 ? S.stone : S.stoneHi);
  p.line(X + 4, gy - 5, X + 12, gy - 9, '#1a1410', 3); p.line(X + 12, gy - 5, X + 5, gy - 9, '#241c16', 3); p.rect(X + 3, gy - 8, 10, 2, S.snow);
  if (!dead) anim.push({ t: 'coldfire', x: X + 8, y: gy - 10 }); else for (let i = 0; i < 6; i++) p.px(X + 3 + i * 2, gy - 9, S.snowHi);
}
function crates(p, X, gy, rng) {
  p.rect(X, gy - 14, 16, 14, S.wood); p.rect(X, gy - 14, 16, 1, S.woodHi); p.rect(X, gy - 8, 16, 1, S.deep); p.line(X, gy - 14, X + 15, gy - 1, S.deep, 1); p.line(X + 15, gy - 14, X, gy - 1, '#2a2218', 1);
  p.rect(X + 14, gy - 9, 14, 9, '#54463a'); p.rect(X + 14, gy - 9, 14, 1, S.woodHi); p.rect(X + 14, gy - 5, 14, 1, S.deep);
  p.disc(X + 38, gy - 6, 6, S.wood); p.disc(X + 38, gy - 6, 6, S.wood); p.rect(X + 32, gy - 6, 12, 1, S.ironLo); p.rect(X + 32, gy - 10, 12, 1, S.ironLo);          // a barrel
  snowCap(p, X, gy - 14, 16, rng); snowCap(p, X + 14, gy - 9, 14, rng); snowCap(p, X + 32, gy - 12, 12, rng);
}
function well(p, X, gy, anim) {   // the quartermaster's well: a timber frame over a shaft in the floor (gy = shaft floor; the surface is 4 tiles up)
  const sf = gy - 4 * TILE;
  p.rect(X - 6, sf - 46, 4, 46, S.wood); p.rect(X + 3 * TILE + 2, sf - 46, 4, 46, S.wood); p.rect(X - 8, sf - 50, 3 * TILE + 18, 4, S.woodHi); p.rect(X - 8, sf - 50, 3 * TILE + 18, 1, S.snowHi);
  p.line(X - 6, sf - 22, X + 8, sf - 46, S.wood, 2); p.line(X + 3 * TILE + 4, sf - 22, X + 3 * TILE - 8, sf - 46, S.wood, 2);
  p.rect(X + 22, sf - 46, 1, 40, S.pale);                                                                                  // frozen rope
  p.rect(X + 18, sf - 6, 9, 8, S.wood); p.rect(X + 18, sf - 6, 9, 1, S.ironHi); p.rect(X + 19, sf - 7, 7, 1, S.snow);        // the bucket
  icicles(p, X - 6, sf - 46, 4, 20, 8); void anim;
}
function iceform(p, X, gy, h, v, rng) {
  const n = 3 + (v % 3);
  for (let i = 0; i < n; i++) {
    const bx = X + i * (7 + v) + ((rng() * 4) | 0), H = Math.max(10, h * TILE * (0.45 + 0.55 * Math.sin((i + 0.6) / (n + 0.2) * Math.PI))) | 0, w = 6 + ((rng() * 6) | 0), lean = (rng() - 0.5) * 8;
    p.tri(bx, gy, bx + w, gy, bx + w / 2 + lean, gy - H, S.ice); p.tri(bx + w / 2, gy, bx + w, gy, bx + w / 2 + lean, gy - H, S.iceLo); p.tri(bx, gy, bx + w / 2 - 1, gy, bx + w / 2 + lean, gy - H, S.iceHi);
    p.line(bx + w / 2, gy - 2, bx + w / 2 + lean, gy - H + 4, '#ffffff', 1);
  }
  p.rect(X - 2, gy - 3, n * (8 + v) + 4, 3, S.snow); p.rect(X - 2, gy - 3, n * (8 + v) + 4, 1, S.snowHi);
}
function frozenlake(p, X, gy, w, rng) {   // the dark water under the floes: a bruise-blue abyss with cracks and the shapes of fish held in the ice
  const abyssX = 161 * TILE, abyssW = 15 * TILE;
  for (let y = gy; y < p.h; y += 2) { const t = (y - gy) / (p.h - gy); p.rect(abyssX, y, abyssW, 2, `rgb(${12 + t * 6 | 0},${24 + t * 10 | 0},${44 + t * 14 | 0})`); }
  for (let i = 0; i < 18; i++) { const x = abyssX + ((rng() * abyssW) | 0), y = gy + ((rng() * (p.h - gy - 8)) | 0); p.line(x, y, x + 4 + ((rng() * 10) | 0), y + ((rng() * 6) | 0) - 3, '#3f78a4', 1); }
  for (let i = 0; i < 5; i++) { const x = abyssX + 10 + i * 40 + ((rng() * 12) | 0), y = gy + 24 + ((rng() * 50) | 0); p.rect(x, y, 9, 3, '#5a7c9c'); p.tri(x + 9, y, x + 9, y + 3, x + 13, y + 1.5, '#5a7c9c'); p.px(x + 2, y + 1, '#d6f2ff'); }
  void X; void w;
}

function tower(p, X, gy, w, h, anim, rng) {   // the Last Watchtower: a gutted stone shaft over the platform, roofless, with a lamp that never lit
  const W = w * TILE, top = gy - h * TILE;
  p.rect(X, top + 40, 26, h * TILE - 40, S.stone); p.rect(X + W - 26, top + 40, 26, h * TILE - 40, S.stone);
  for (let y = top + 44; y < gy; y += 9) { p.rect(X, y, 26, 1, S.stoneLo); p.rect(X + W - 26, y, 26, 1, S.stoneLo); for (let x = (y / 9) % 2 ? 8 : 16; x < 26; x += 18) { p.rect(X + x, y, 1, 9, S.stoneLo); p.rect(X + W - 26 + x, y, 1, 9, S.stoneLo); } }
  p.rect(X, top + 40, 2, h * TILE - 40, S.stoneHi); p.rect(X + W - 26, top + 40, 2, h * TILE - 40, S.stoneHi);
  p.rect(X + 6, top + 70, 6, 14, S.deep); p.tri(X + 6, top + 70, X + 12, top + 70, X + 9, top + 64, S.deep); p.rect(X + W - 18, top + 90, 6, 14, S.deep);   // arrow slits
  p.rect(X - 4, top + 30, 34, 12, S.stoneLo); p.rect(X + W - 30, top + 36, 34, 8, S.stoneLo);                       // broken battlements
  for (let i = 0; i < 4; i++) p.rect(X - 4 + i * 9, top + 24 + (i % 2) * 4, 6, 8, S.stone);
  p.rect(X + 18, top + 40, W - 36, 7, S.wood); p.rect(X + 18, top + 40, W - 36, 1, S.woodHi);                          // the back beam, broken in the middle
  p.rect(X + W / 2 - 6, top + 40, 14, 7, 'rgba(0,0,0,0)'); p.tri(X + W / 2 - 6, top + 47, X + W / 2 + 8, top + 47, X + W / 2, top + 56, S.wood);
  p.rect(X + W / 2 - 1, top + 47, 2, 22, S.ironHi); p.rect(X + W / 2 - 4, top + 69, 8, 9, S.ironLo); p.rect(X + W / 2 - 3, top + 70, 6, 6, S.iceLo); p.rect(X + W / 2 - 2, top + 71, 3, 3, S.iceHi);   // the lamp: dead, full of ice
  for (const sx of [X, X + W - 26]) snowCap(p, sx - 2, top + 40, 30, rng);
  icicles(p, X + 28, top + 47, 12, 7, 12); icicles(p, X + 18, gy - 6 * TILE, 2, 4, 6);
  // the watchman: a frozen figure at the window, facing the road home
  const wx = X + W - 40, wy = gy - 4 * TILE; p.rect(wx, wy - 20, 7, 20, S.ironLo); p.disc(wx + 3, wy - 23, 4, S.iron); p.px(wx + 5, wy - 23, '#9ad8ff'); p.rect(wx - 1, wy - 20, 9, 20, 'rgba(140,200,240,0.28)');
  void anim;
}
function gatehall(p, X, gy, w, h, anim, rng) {   // the Marshal's Gate: carved pillars of soldiers, a lintel, a great frost-sealed double door
  const W = w * TILE, top = gy - h * TILE;
  for (const px of [X, X + W - 30]) {
    p.rect(px, top + 8, 30, h * TILE - 8, S.stone); p.rect(px, top + 8, 3, h * TILE - 8, S.stoneHi); p.rect(px + 27, top + 8, 3, h * TILE - 8, S.stoneLo);
    for (let y = top + 24; y < gy - 20; y += 24) { p.rect(px + 8, y, 14, 18, S.stoneLo); p.disc(px + 15, y + 4, 4, S.stoneHi); p.rect(px + 12, y + 8, 6, 9, S.stoneHi); p.line(px + 21, y + 4, px + 24, y + 17, S.ironHi, 1); }   // carved sentinels
    p.rect(px - 4, top, 38, 10, S.stoneHi); p.rect(px - 4, top + 8, 38, 2, S.stoneLo); snowCap(p, px - 4, top, 38, rng);
  }
  p.rect(X + 24, top + 4, W - 48, 18, S.stone); p.rect(X + 24, top + 4, W - 48, 2, S.stoneHi); snowCap(p, X + 24, top + 4, W - 48, rng);
  for (let i = 0; i < 7; i++) { const sx = X + 40 + i * ((W - 80) / 6); p.tri(sx - 4, top + 22, sx + 4, top + 22, sx, top + 12, S.gold); }   // seven crowns on the lintel
  const dx = X + 38, dw = W - 76, dt = top + 30;
  p.rect(dx, dt, dw, gy - dt, '#161c28'); p.rect(dx + dw / 2 - 1, dt, 2, gy - dt, S.deep);
  for (let y = dt + 12; y < gy; y += 22) { p.rect(dx, y, dw, 2, S.ironLo); for (let x = dx + 8; x < dx + dw - 6; x += 16) p.px(x, y, S.ironHi); }
  p.rect(dx - 2, dt - 2, dw + 4, 3, S.ironHi);
  for (let i = 0; i < 20; i++) { const x = dx + ((rng() * dw) | 0), y = dt + ((rng() * (gy - dt - 20)) | 0); p.line(x, y, x + 3, y + 6 + ((rng() * 8) | 0), S.iceHi, 1); }   // frost over the doors
  p.rect(dx, gy - 14, dw, 14, S.snow); icicles(p, dx, dt, 16, (dw / 16) | 0, 12);
  void anim;
}
function throne(p, X, gy, anim, rng) {   // the Frozen Throne: an empty seat of ice and iron the Marshal stands guard before
  p.rect(X - 14, gy - 6, 80, 6, S.stoneLo); p.rect(X - 8, gy - 12, 68, 6, S.stone); p.rect(X - 8, gy - 12, 68, 1, S.stoneHi); p.rect(X - 14, gy - 6, 80, 1, S.snowHi);
  p.rect(X + 4, gy - 38, 44, 26, '#1f2838'); p.rect(X + 4, gy - 38, 44, 2, S.ironHi);
  p.rect(X + 8, gy - 130, 36, 94, '#27324a'); p.rect(X + 8, gy - 130, 2, 94, S.ironHi); p.rect(X + 42, gy - 130, 2, 94, S.deep);
  p.tri(X + 6, gy - 130, X + 46, gy - 130, X + 26, gy - 176, '#27324a'); p.tri(X + 12, gy - 130, X + 40, gy - 130, X + 26, gy - 166, '#33425e');
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const bx = X + 26 + sx * (24 + i * 3); p.tri(bx - 3, gy - 38 - i * 18, bx + 3, gy - 38 - i * 18, bx + sx * 9, gy - 60 - i * 18, S.ice); p.tri(bx, gy - 38 - i * 18, bx + 3, gy - 38 - i * 18, bx + sx * 9, gy - 60 - i * 18, S.iceLo); }   // ice thorns as arms
  p.rect(X + 14, gy - 120, 24, 70, '#40222c'); for (let i = 0; i < 10; i++) p.rect(X + 14 + (i % 2) * 2, gy - 50 + i, 24 - (i % 2) * 4, 1, '#2a1620');
  p.px(X + 26, gy - 100, S.gold); p.rect(X + 24, gy - 98, 5, 1, S.gold); p.rect(X + 26, gy - 97, 1, 6, S.gold);
  snowCap(p, X + 8, gy - 130, 36, rng); snowCap(p, X + 4, gy - 38, 44, rng); icicles(p, X + 10, gy - 38, 10, 4, 8);
  anim.push({ t: 'coldfire', x: X + 26, y: gy - 60 });
}

export function renderMusterDecor(level, canvas) {
  const W = level.width, H = level.height;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(5005), anim = [];
  const order = { frozenlake: 0, gatehall: 0, tower: 0, throne: 0, spear: 1, siege: 1, tent: 2, rank: 3, standard: 4 };
  const list = [...level.decor].sort((a, b) => (order[a.t] ?? 3) - (order[b.t] ?? 3));
  for (const d of list) {
    const X = d.x * TILE, gy = d.y * TILE;
    switch (d.t) {
      case 'standard': standard(p, X, gy, d.h || 7, d.v || 0, anim, rng); break;
      case 'rank': rank(p, X, gy, d.n || 3, !!d.big, rng); break;
      case 'spear': spear(p, X, gy, d.h || 11, rng); break;
      case 'rubble': { for (let i = 0; i < (d.w || 3) * 3; i++) { const x = X + ((rng() * (d.w || 3) * TILE) | 0), s = 2 + ((rng() * 4) | 0); p.rect(x, gy - s, s + 1, s, rng() < 0.5 ? S.stone : S.stoneLo); p.px(x, gy - s, S.snowHi); } p.rect(X, gy - 1, (d.w || 3) * TILE, 1, S.snow); break; }
      case 'drift': drift(p, X, gy, d.w || 4, rng); break;
      case 'siege': siege(p, X, gy, d.v || 0, rng); break;
      case 'palisade': palisade(p, X, gy, d.w || 3, rng); break;
      case 'ram': ram(p, X, gy, rng); break;
      case 'tent': tent(p, X, gy, d.v || 0, rng); break;
      case 'campfire': campfire(p, X, gy, !!d.dead, anim); break;
      case 'crates': crates(p, X, gy, rng); break;
      case 'well': well(p, X, gy, anim); break;
      case 'iceform': iceform(p, X, gy, d.h || 5, d.v || 0, rng); break;
      case 'frozenlake': frozenlake(p, X, gy, d.w || 40, rng); break;
      case 'tower': tower(p, X, gy, d.w || 15, d.h || 12, anim, rng); break;
      case 'gatehall': gatehall(p, X, gy, d.w || 16, d.h || 12, anim, rng); break;
      case 'throne': throne(p, X, gy, anim, rng); break;
      default: break;
    }
  }
  return { canvas: c, anim };
}

// ============================================================================ FOREGROUND
/** Low snow clutter on floor surfaces, glossy blue ice over the lake shelves and floes, hanging icicles under ceilings. Nothing tall, nothing in the boss arena. */
export function renderMusterForeground(level, canvas) {
  const W = level.width, H = level.height, tm = level.tm;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(909), g = p.g;
  const arena = level.data.boss ? level.data.boss.arena[0] : tm.w;
  const lakes = level.decor.filter((d) => d.t === 'frozenlake').map((d) => [d.x, d.x + (d.w || 40)]);
  const inLake = (tx) => lakes.some(([a, b]) => tx >= a && tx < b);
  for (let tx = 2; tx < tm.w - 2; tx++) {
    for (let ty = 1; ty < tm.h; ty++) {
      const t = tm.get(tx, ty), above = tm.get(tx, ty - 1), x = tx * TILE, y = ty * TILE;
      if (inLake(tx) && ((t === TT.SOLID && above === TT.EMPTY) || t === TT.ONEWAY)) {   // glossy ice over the snow
        g.fillStyle = 'rgba(120,184,226,0.94)'; g.fillRect(x, y, TILE, t === TT.ONEWAY ? 5 : 6);
        g.fillStyle = '#d6f2ff'; g.fillRect(x, y, TILE, 1); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + ((hash(tx, ty) & 7)), y + 2, 5, 1);
        g.fillStyle = '#2f5f88'; g.fillRect(x, y + (t === TT.ONEWAY ? 5 : 6), TILE, 1);
        if ((hash(tx, ty) & 3) === 0) { g.fillStyle = '#1d3d5c'; g.fillRect(x + 3, y + 1, 1, 2); g.fillRect(x + 4, y + 3, 1, 2); g.fillRect(x + 6, y + 4, 2, 1); }   // hairline cracks
        if (t === TT.ONEWAY) { g.fillStyle = 'rgba(180,226,250,0.9)'; for (let k = 0; k < 3; k++) g.fillRect(x + 2 + k * 5, y + 5, 2, 2 + ((tx + k) & 3)); }   // floe underside
      }
      if (tx > arena - 2 && tx < arena + 1) continue;
      if (t === TT.SOLID && above === TT.EMPTY && tx % 3 === 1 && rng() < 0.55 && tx < arena - 3 && !inLake(tx)) {   // a snow lump or frozen shard on the floor
        const gy = y + 1, k = rng();
        if (k < 0.5) { p.rect(x, gy - 3, 8, 3, '#cadbe9'); p.rect(x + 1, gy - 5, 5, 2, '#f4f9ff'); p.px(x + 2, gy - 5, '#ffffff'); }
        else if (k < 0.8) { p.tri(x + 1, gy, x + 6, gy, x + 3, gy - 8 - ((rng() * 4) | 0), '#8cc8ec'); p.tri(x + 3, gy, x + 6, gy, x + 3, gy - 8, '#3f78a4'); p.rect(x - 1, gy - 2, 9, 2, '#e6eef6'); }
        else { p.line(x, gy, x + 1, gy - 7, '#2a2824', 1); p.line(x + 4, gy, x + 3, gy - 9, '#2a2824', 1); p.rect(x - 1, gy - 2, 8, 2, '#e6eef6'); p.px(x + 1, gy - 8, '#f4f9ff'); }   // a snapped spear stub poking out of the drift
      } else if (t === TT.SOLID && tm.get(tx, ty + 1) === TT.EMPTY && ty < tm.h - 2 && rng() < 0.22) {   // underside: icicles
        const iy = (ty + 1) * TILE; p.tri(x + 2, iy - 1, x + 9, iy - 1, x + 5, iy + 6 + ((rng() * 7) | 0), '#cdeeff'); p.tri(x + 5, iy - 1, x + 9, iy - 1, x + 5, iy + 6, '#7ec0e8');
      }
    }
  }
  return c;
}

// ============================================================================ PARALLAX
function lerpHex(a, b, t) { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

function buildMusterSky() {
  const p = new Pix(VIEW_W, VIEW_H);
  const stops = [[0, '#0b121b'], [0.35, '#1a2736'], [0.7, '#46586c'], [1, '#8296aa']];
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < VIEW_H; y++) {
    const t = y / (VIEW_H - 1); let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [t0, c0] = stops[i], [t1, c1] = stops[i + 1], k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let x = 0; x < VIEW_W; x++) p.px(x, y, lerpHex(c0, c1, Math.min(1, Math.max(0, Math.round(k * 5 + (bayer[y & 3][x & 3] / 16 - 0.5)) / 5))));
  }
  const rng = artRng(31), g = p.g;
  p.disc(VIEW_W * 0.72, VIEW_H * 0.46, 15, 'rgba(210,226,240,0.22)'); p.disc(VIEW_W * 0.72, VIEW_H * 0.46, 9, 'rgba(236,244,252,0.35)');   // a pale low sun behind the cloud
  for (let i = 0; i < 9; i++) { const y = 20 + i * 15 + rng() * 8, x = rng() * VIEW_W, w = 90 + rng() * 140; g.fillStyle = `rgba(${150 + i * 6},${168 + i * 5},${190 + i * 4},${0.07 + (i % 3) * 0.03})`; g.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), 2 + (i % 3)); g.fillRect(Math.round(x - w / 3), Math.round(y - 2), Math.round(w * 0.6), 2); }
  for (let i = 0; i < 40; i++) p.px(rng() * VIEW_W, rng() * VIEW_H * 0.5, rng() < 0.5 ? '#2a3a4e' : '#3a4c62');
  return p.canvas;
}
function layer(levelW, f, h, color, fn, seed) {
  const w = Math.ceil(VIEW_W + (levelW - VIEW_W) * f) + 8, p = new Pix(w, h);
  fn(p, artRng(seed), color, w, h);
  return { f, w, h, canvas: p.canvas };
}
/** The great fortress: curtain wall, five towers of different height, a gate arch, spires, frozen banners. Drawn as one dark silhouette with a few ice-lit edges. */
function fortress(p, cx, h, col, hi) {
  const base = h, W = 330;
  p.rect(cx - W / 2, base - 62, W, 62, col); p.rect(cx - W / 2, base - 62, W, 2, hi);
  for (let x = cx - W / 2; x < cx + W / 2; x += 9) p.rect(x, base - 68, 5, 6, col);                                             // crenellations
  const towers = [[-150, 36, 118], [-96, 30, 150], [-30, 44, 190], [40, 34, 156], [100, 30, 132], [152, 26, 108]];
  for (const [dx, w, th] of towers) {
    const x = cx + dx - w / 2; p.rect(x, base - th, w, th, col); p.rect(x, base - th, 2, th, hi);
    p.tri(x - 3, base - th, x + w + 3, base - th, x + w / 2, base - th - w * 0.9, col); p.tri(x - 3, base - th, x + w / 2, base - th, x + w / 2, base - th - w * 0.9, hi);
    p.rect(x + w / 2 - 1, base - th - w * 0.9 - 14, 2, 14, col); p.rect(x + w / 2 + 1, base - th - w * 0.9 - 14, 9, 5, '#3a2a34');   // a banner, frozen stiff
    for (let y = base - th + 16; y < base - 30; y += 22) p.rect(x + w / 2 - 2, y, 4, 8, '#0a0e14');
  }
  p.rect(cx - 22, base - 56, 44, 56, '#0a0e14'); p.tri(cx - 22, base - 56, cx + 22, base - 56, cx, base - 78, '#0a0e14');   // the Marshal's gate, a great dark arch
  for (let i = 0; i < 14; i++) p.px(cx - W / 2 + ((i * 53) % W), base - 40 - ((i * 17) % 90), '#9fb4c8');
}
export function buildMusterParallax(levelW) {
  // far: ridges of ice-capped mountains and the massive fortress, which stands over the far end of the road
  const far = layer(levelW, 0.1, 190, '#27364a', (p, rng, col, w, h) => {
    const hi = '#4a5f78';
    let x = 0; const ridge = [];
    while (x < w + 20) { const pk = 50 + rng() * 80, ww = 60 + rng() * 80; for (let i = 0; i < ww; i++) { const t = i / ww, hh = pk * (1 - Math.abs(t * 2 - 1)) ** 0.8 + 6 * Math.sin(i * 0.9); ridge[x + i] = Math.max(ridge[x + i] || 0, hh); } x += ww * 0.7; }
    for (let i = 0; i < w; i++) { const hh = ridge[i] || 10; p.rect(i, h - hh, 1, hh, col); if (hh > 70 && i > 0) p.rect(i, h - hh, 1, 3, '#a8bccf'); else p.rect(i, h - hh, 1, 1, hi); }
    fortress(p, Math.round(w - VIEW_W * 0.42), h, '#1c2a3c', '#5a7490');
    for (let y = h - 24; y < h; y++) p.rect(0, y, w, 1, `rgba(150,170,194,${(y - (h - 24)) / 24 * 0.45})`);
  }, 91);
  // mid: ranks of the dead army on a long white slope, siege towers, banners
  const mid = layer(levelW, 0.28, 180, '#1b2736', (p, rng, col, w, h) => {
    const hi = '#34485f';
    let x = 8;
    while (x < w - 40) {
      const k = rng();
      if (k < 0.45) { const n = 5 + ((rng() * 6) | 0); for (let i = 0; i < n; i++) { const sx = x + i * 7, sh = 18 + ((rng() * 4) | 0); p.rect(sx, h - sh, 5, sh, col); p.tri(sx - 1, h - sh, sx + 6, h - sh, sx + 2, h - sh - 6, col); p.line(sx + 5, h - sh * 0.7, sx + 6, h - sh - 22 - ((rng() * 8) | 0), col, 1); } x += n * 7 + 30 + ((rng() * 40) | 0); }
      else if (k < 0.65) { const th = 70 + ((rng() * 30) | 0); p.rect(x, h - th, 26, th, col); p.rect(x, h - th, 2, th, hi); p.rect(x - 3, h - th - 4, 32, 5, col); p.rect(x + 8, h - th + 14, 8, 10, '#0e1520'); p.rect(x + 3, h - 14, 8, 14, '#0e1520'); p.line(x + 13, h - th - 4, x + 13, h - th - 20, col, 1); p.rect(x + 14, h - th - 20, 11, 6, '#3a2a34'); x += 70 + ((rng() * 50) | 0); }   // siege tower
      else if (k < 0.82) { const span = 50 + ((rng() * 24) | 0), ph = 54; p.rect(x, h - ph, 10, ph, col); p.rect(x + span, h - ph, 10, ph, col); for (let i = 0; i <= 20; i++) { const t = i / 20; p.rect(x + 10 + t * (span - 10), h - ph - 2 - Math.sin(t * Math.PI) * 18, 3, 4, col); } x += span + 50; }
      else { p.line(x, h, x + 4, h - 54, col, 2); p.line(x + 4, h - 54, x + 24, h - 70, col, 2); p.line(x + 4, h - 54, x - 14, h - 62, col, 2); x += 50 + ((rng() * 40) | 0); }   // a dead tree
    }
    p.rect(0, h - 4, w, 4, col);
    for (let y = 0; y < 44; y++) p.rect(0, h - 44 + y, w, 1, `rgba(170,190,214,${y / 44 * 0.34})`);
  }, 101);
  // near: snapped spears, wrecked carts, drifts and tall ice, pure silhouette
  const near = layer(levelW, 0.52, 200, '#0e1520', (p, rng, col, w, h) => {
    let x = 20 + rng() * 40;
    while (x < w - 20) {
      const k = rng();
      if (k < 0.45) { const sh = 30 + rng() * 60, a = (rng() - 0.5) * 14; p.line(x, h, x + a, h - sh, col, 2); p.tri(x + a - 3, h - sh, x + a + 3, h - sh, x + a, h - sh - 12, col); x += 36 + rng() * 80; }
      else if (k < 0.7) { const sh = 20 + rng() * 44, sw = 9 + rng() * 10; p.tri(x, h, x + sw, h, x + sw / 2 + (rng() - 0.5) * 5, h - sh, col); p.tri(x + sw * 0.7, h, x + sw * 1.5, h, x + sw, h - sh * 0.6, col); x += 50 + rng() * 80; }
      else { const dw = 40 + rng() * 70; for (let i = 0; i < dw; i++) p.rect(x + i, h - Math.sin(i / dw * Math.PI) * (7 + rng() * 2), 1, 14, col); x += dw + 30 + rng() * 60; }
    }
    p.rect(0, h - 3, w, 3, col);
  }, 111);
  return { sky: buildMusterSky(), layers: [far, mid, near] };
}
