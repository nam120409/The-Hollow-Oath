// Procedural world art: tileset, decor (ruined houses, dead trees, chapel, gothic church) and parallax layers.
import { Pix, makeCanvas, artRng, PAL } from './pix.js';
import { TT } from '../game/collision.js';
import { TILE, VIEW_W, VIEW_H } from '../core/util.js';

const clearRect = (p, x, y, w, h) => p.g.clearRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));

// ============================================================================ TILES
export const THEMES = {
  1: { // earth: dead village ground, ash-grey soil with pale bone-dry grass
    top: '#463a30', topHi: '#6a5c48', body: '#2c221c', bodyHi: '#3c2f26', rock: '#52483c', deep: '#171210', tuft: '#5e5638', moss: '#3a4230', bone: '#a8a08a',
  },
  2: { // stone: church grounds
    top: '#464454', topHi: '#6b6980', body: '#2a2933', bodyHi: '#3a3945', rock: '#34333f', deep: '#15141b', tuft: '#3a3945', moss: '#34402f', bone: '#a8a08a',
  },
  3: { // ruin masonry
    top: '#545262', topHi: '#7a7788', body: '#3a3945', bodyHi: '#4a4658', rock: '#2a2933', deep: '#1a1920', tuft: '#3a4034', moss: '#3a4634', bone: '#a8a08a',
  },
  4: { top: '#6e4a38', topHi: '#8a6347', body: '#54382b', bodyHi: '#6e4a38', rock: '#3d2a22', deep: '#2a1c18', tuft: '#3d2a22', moss: '#3a4230', bone: '#a8a08a' },
  5: { top: '#6e5a4a', topHi: '#8a7260', body: '#4a3f36', bodyHi: '#5e5046', rock: '#3a322a', deep: '#241d18', tuft: '#3a322a', moss: '#3a4230', bone: '#a8a08a' },
};

/** Split 16 px into block widths (5..9) so rows tile seamlessly left to right. */
function partition(rng) {
  const out = []; let rem = TILE;
  while (rem > 0) { let w = Math.min(rem, 5 + ((rng() * 5) | 0)); if (rem - w > 0 && rem - w < 5) w = rem; out.push(w); rem -= w; }
  return out;
}

/** Ashlar masonry: irregular blocks, lit top-left edges, mortar, chips, cracks and moss. */
function ashlar(p, th, rng, y0, rows) {
  let y = y0;
  for (const h of rows) {
    let x = 0;
    for (const w of partition(rng)) {
      const s = rng(), col = s < 0.4 ? th.body : s < 0.75 ? th.bodyHi : th.rock;
      p.rect(x, y, w, h, col);
      p.rect(x, y, w, 1, th.bodyHi); p.rect(x, y, 1, h, th.bodyHi);               // lit top and left edges
      p.rect(x + w - 1, y, 1, h, th.deep); p.rect(x, y + h - 1, w, 1, th.deep);   // mortar right and below
      if (rng() < 0.45) p.px(x + 1 + ((rng() * (w - 3)) | 0), y + 1 + ((rng() * (h - 3)) | 0), th.deep);   // chip
      if (rng() < 0.14) { const cx = x + 2 + ((rng() * (w - 4)) | 0); p.px(cx, y + 1, th.deep); p.px(cx + 1, y + 2, th.deep); if (h > 4) p.px(cx, y + 3, th.deep); }
      if (rng() < 0.12) { const cx = x + 1 + ((rng() * (w - 3)) | 0); p.px(cx, y + 1, th.moss); p.px(cx + 1, y + 1, th.moss); p.px(cx, y + 2, th.moss); }
      x += w;
    }
    y += h;
  }
}

export function tileBody(th, rng, pattern) {
  const p = new Pix(TILE, TILE);
  if (pattern === 'brick') { p.rect(0, 0, TILE, TILE, th.deep); ashlar(p, th, rng, 0, [5, 5, 6]); }
  else {
    p.rect(0, 0, TILE, TILE, th.body);
    for (let i = 0; i < 3; i++) { const y = 2 + i * 5 + ((rng() * 3) | 0), x = (rng() * 8) | 0; p.rect(x, y, 5 + ((rng() * 7) | 0), 1, th.deep); }   // strata
    for (let i = 0; i < 6; i++) { const x = (rng() * 13) | 0, y = (rng() * 13) | 0, w = 2 + ((rng() * 3) | 0), h = 2 + ((rng() * 2) | 0); p.rect(x, y, w, h, th.rock); p.px(x, y, th.bodyHi); p.px(x + w - 1, y + h - 1, th.deep); }   // buried stones
    for (let i = 0; i < 4; i++) p.px((rng() * 16) | 0, (rng() * 16) | 0, th.deep);
    if (rng() < 0.22) { const x = 1 + ((rng() * 9) | 0), y = 3 + ((rng() * 9) | 0); p.rect(x, y, 4, 1, th.bone); p.px(x + 1, y + 1, th.bone); p.px(x + 3, y - 1, th.bone); }   // a buried rib: the village's dead
    if (rng() < 0.3) { const x = (rng() * 14) | 0; p.line(x, 0, x + 2, 6 + ((rng() * 5) | 0), th.tuft, 1); }                                                       // roots
  }
  return p.canvas;
}

export function tileTop(th, rng, pattern, id) {
  const p = new Pix(TILE, TILE);
  if (pattern === 'brick') {
    p.rect(0, 0, TILE, TILE, th.deep); ashlar(p, th, rng, 4, [4, 4, 4]);
    p.rect(0, 0, TILE, 4, th.top); p.rect(0, 0, TILE, 1, th.topHi); p.rect(0, 3, TILE, 1, th.deep);       // cap course
    let x = 0; for (const w of partition(rng)) { x += w; p.rect(x - 1, 1, 1, 2, th.deep); }               // cap joints
    p.px(0, 1, th.topHi);
    for (let i = 0; i < 2; i++) if (rng() < 0.5) { const mx = (rng() * 13) | 0; p.rect(mx, 0, 3, 1, th.moss); p.px(mx + 1, 1, th.moss); }
    if (rng() < 0.25) p.px((rng() * 15) | 0, 1, th.deep);
  } else {
    p.rect(0, 0, TILE, TILE, th.body);
    for (let i = 0; i < 3; i++) { const y = 6 + i * 4 + ((rng() * 2) | 0); p.rect((rng() * 6) | 0, y, 4 + ((rng() * 6) | 0), 1, th.deep); }
    for (let i = 0; i < 4; i++) { const x = (rng() * 13) | 0, y = 6 + ((rng() * 8) | 0); p.rect(x, y, 3, 2, th.rock); p.px(x, y, th.bodyHi); }
    for (let x = 0; x < TILE; x++) { const h = 3 + ((rng() * 3) | 0); p.rect(x, 0, 1, h, th.top); p.px(x, h, th.deep); }     // ragged turf edge
    p.rect(0, 0, TILE, 1, th.topHi);
    for (let i = 0; i < 4; i++) { const x = (rng() * 15) | 0; p.px(x, 0, th.tuft); if (rng() < 0.5) p.px(x + 1, 1, th.tuft); }   // dead grass
    if (id % 2 === 0) { const x = 2 + ((rng() * 11) | 0); p.px(x, 0, th.tuft); p.px(x + 1, 0, th.tuft); }
    if (rng() < 0.3) p.px((rng() * 16) | 0, 1, th.bone);                                                                      // a knucklebone in the topsoil
    for (let i = 0; i < 2; i++) p.px((rng() * 16) | 0, 1 + ((rng() * 2) | 0), th.rock);
  }
  return p.canvas;
}

export function buildTileset() {
  const rng = artRng(1234);
  const ts = { body: {}, top: {}, wood: [], spikes: null, fire: [], breakable: null, gate: null, crackedHint: null };
  for (const id of [1, 2, 3, 5]) {
    const th = THEMES[id], pat = id === 1 ? 'dirt' : 'brick';
    ts.body[id] = [0, 1, 2, 3].map(() => tileBody(th, rng, pat));
    ts.top[id] = [0, 1, 2, 3].map((k) => tileTop(th, rng, pat, k));
  }
  // wooden one-way platform: only the top 6px of the tile
  for (let v = 0; v < 2; v++) {
    const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, 5, '#6e4a38'); p.rect(0, 0, TILE, 1, '#8a6347'); p.rect(0, 4, TILE, 1, '#2a1c18');
    for (let x = 3 + v; x < TILE; x += 6) p.rect(x, 1, 1, 3, '#3d2a22');
    p.rect(0, 5, 2, 4, '#3d2a22'); p.rect(TILE - 2, 5, 2, 4, '#3d2a22');
    ts.wood.push(p.canvas);
  }
  // spikes
  { const p = new Pix(TILE, TILE);
    for (let i = 0; i < 4; i++) { const x = i * 4; p.tri(x, 16, x + 4, 16, x + 2, 6, '#a19eb0'); p.tri(x + 2, 16, x + 4, 16, x + 2, 6, '#545262'); p.px(x + 2, 6, '#cfcbd8'); }
    p.rect(0, 14, 16, 2, '#2a2933'); p.px(2, 12, '#7a0e1e'); p.px(9, 11, '#7a0e1e');
    ts.spikes = p.canvas; }
  // fire (3 frames): burning wreckage
  for (let f = 0; f < 3; f++) {
    const p = new Pix(TILE, TILE);
    p.rect(1, 12, 14, 4, '#2a1c18'); p.rect(3, 10, 3, 3, '#3d2a22'); p.rect(9, 11, 5, 2, '#3d2a22');
    for (let i = 0; i < 4; i++) {
      const h = 6 + ((i + f) % 3) * 3 + (i % 2 ? 2 : 0), x = 1 + i * 4;
      p.tri(x, 13, x + 5, 13, x + 2 + ((f + i) % 2), 13 - h, '#d42a3c');
      p.tri(x + 1, 13, x + 4, 13, x + 2, 13 - h + 3, '#ff9a3a');
      p.tri(x + 2, 13, x + 3, 13, x + 2, 13 - h + 6, '#fff1b0');
    }
    ts.fire.push(p.canvas);
  }
  // breakable wall: cracked brick with a faint warm glint
  { const p = new Pix(TILE, TILE); const th = THEMES[5];
    p.rect(0, 0, TILE, TILE, th.body);
    for (let y = 0; y < TILE; y += 4) { p.rect(0, y, TILE, 1, th.deep); const off = (y / 4) % 2 ? 4 : 0; for (let x = off; x < TILE; x += 8) p.rect(x, y, 1, 4, th.deep); }
    p.line(6, 0, 9, 6, '#0b0a10', 1); p.line(9, 6, 5, 11, '#0b0a10', 1); p.line(5, 11, 8, 16, '#0b0a10', 1); p.px(7, 6, '#e0a824'); p.px(6, 11, '#e0a824');
    p.rect(1, 1, 1, 2, '#8a7260');
    ts.breakable = p.canvas; }
  // boss gate: iron portcullis
  { const p = new Pix(TILE, TILE);
    p.rect(0, 0, TILE, TILE, '#16151c');
    for (let x = 1; x < TILE; x += 5) p.rect(x, 0, 2, TILE, '#545262');
    p.rect(0, 4, TILE, 1, '#777485'); p.rect(0, 11, TILE, 1, '#777485'); p.px(2, 2, '#a19eb0');
    for (let x = 1; x < TILE; x += 5) p.px(x, 0, '#a19eb0');
    ts.gate = p.canvas; }
  return ts;
}

export function hash(x, y) { let h = (x * 374761393 + y * 668265263) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return (h ^ (h >> 16)) >>> 0; }

/** Render all static (non-animated) tiles of the level into one canvas. */
export function renderTileLayer(level, ts, canvas) {
  const tm = level.tm;
  const c = canvas || makeCanvas(level.width, level.height);
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, c.width, c.height);
  const secret = level.secretIdx;
  for (let ty = 0; ty < tm.h; ty++) {
    for (let tx = 0; tx < tm.w; tx++) {
      let t = tm.t[ty * tm.w + tx];
      if (t === TT.BREAKABLE && secret && secret.has(ty * tm.w + tx)) t = TT.SOLID;   // an undiscovered secret wall is drawn as plain wall
      if (t === TT.EMPTY) continue;
      const th = tm.theme[ty * tm.w + tx] || 1, h = hash(tx, ty), v = h & 3;
      const x = tx * TILE, y = ty * TILE;
      if (t === TT.SOLID) {
        const above = tm.get(tx, ty - 1);
        const exposed = above !== TT.SOLID && above !== TT.BREAKABLE && above !== TT.GATE;
        const bank = th === 4 ? 1 : th;
        const set = exposed ? ts.top[bank] || ts.top[1] : ts.body[bank] || ts.body[1];
        g.drawImage(set[v], x, y);
        // soft edges where the neighbour is open
        if (!tm.solidAt(tx - 1, ty) && tx > 0) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, 1, TILE); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 1, y, 1, TILE); }
        if (!tm.solidAt(tx + 1, ty) && tx < tm.w - 1) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + TILE - 1, y, 1, TILE); }
        if (!tm.solidAt(tx, ty + 1) && ty < tm.h - 1) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x, y + TILE - 1, TILE, 1); }
        if (!exposed) { g.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(0.5, (ty - (level.data.shadeFrom ?? 12)) * 0.1 + 0.05))})`; g.fillRect(x, y, TILE, TILE); }
      } else if (t === TT.ONEWAY) g.drawImage(ts.wood[(tx + ty) & 1], x, y);
      else if (t === TT.SPIKES) g.drawImage(ts.spikes, x, y);
      else if (t === TT.BREAKABLE) g.drawImage(ts.breakable, x, y);
      else if (t === TT.GATE) g.drawImage(ts.gate, x, y);
    }
  }
  blendTerrain(g, level, tm);
  return c;
}

// ---------------------------------------------------------------------------- terrain blending (baked into the tile layer)
const normTh = (t) => (t === 4 || !t ? 1 : t);
const palOf = (t) => THEMES[normTh(t)] || THEMES[1];
const aoCache = new Map();

/** 16x16 contact-shadow tile for an open cell. mask: 1 floor below, 2 ceiling above, 4 wall left, 8 wall right. Dithered, ragged depth. */
function aoTile(mask, v) {
  const key = mask * 4 + v;
  let c = aoCache.get(key); if (c) return c;
  c = makeCanvas(TILE, TILE);
  const g = c.getContext('2d');
  let s = ((key + 1) * 2654435761) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const A = [0.34, 0.22, 0.13, 0.07];
  const dot = (x, y, a) => { if (x < 0 || y < 0 || x >= TILE || y >= TILE) return; g.fillStyle = `rgba(6,0,10,${a})`; g.fillRect(x, y, 1, 1); };
  const side = (bit, at) => {
    if (!(mask & bit)) return;
    for (let i = 0; i < TILE; i++) {
      const depth = 2 + ((rnd() * 3) | 0);
      for (let d = 0; d < depth; d++) { if (d > 0 && ((i + d) & 1)) continue; const [x, y] = at(i, d); dot(x, y, A[d]); }
    }
  };
  side(1, (i, d) => [i, TILE - 1 - d]); side(2, (i, d) => [i, d]); side(4, (i, d) => [d, i]); side(8, (i, d) => [TILE - 1 - d, i]);
  const corner = (a, b, cx, cy) => { if ((mask & a) && (mask & b)) for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) dot(cx < 0 ? i : TILE - 1 - i, cy < 0 ? j : TILE - 1 - j, 0.16); };
  corner(1, 4, -1, 1); corner(1, 8, 1, 1); corner(2, 4, -1, -1); corner(2, 8, 1, -1);
  aoCache.set(key, c);
  return c;
}

/** Everything that makes separate tiles read as one landmass. Visual only: never touches the tile map. */
function blendTerrain(g, level, tm) {
  const sec = level.secretIdx;
  const rockAt = (x, y) => { const t = tm.get(x, y); return t === TT.SOLID || (t === TT.BREAKABLE && !!sec && sec.has(y * tm.w + x)); };
  const openAt = (x, y) => y >= 0 && y < tm.h && tm.get(x, y) === TT.EMPTY;
  const thAt = (x, y) => tm.theme[y * tm.w + x];
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const rc = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  // 1. contact shadows in open cells beside terrain (floor-to-wall connections, ceilings, wall bases)
  for (let ty = 0; ty < tm.h; ty++) for (let tx = 0; tx < tm.w; tx++) {
    if (tm.t[ty * tm.w + tx] !== TT.EMPTY) continue;
    const m = (tm.solidAt(tx, ty + 1) ? 1 : 0) | (tm.solidAt(tx, ty - 1) ? 2 : 0) | (tx > 0 && tm.solidAt(tx - 1, ty) ? 4 : 0) | (tx < tm.w - 1 && tm.solidAt(tx + 1, ty) ? 8 : 0);
    if (m) g.drawImage(aoTile(m, hash(tx, ty) & 3), tx * TILE, ty * TILE);
  }

  // 2. material seams: where two wall materials meet, each side crumbles into the other in a ragged, dithered edge
  const intrude = (x0, y0, side, pal, tx, ty) => {
    for (let i = 0; i < TILE; i++) {
      const hh = hash(tx * 16 + i + side * 977, ty * 31 + side);
      const depth = hh % 4;
      for (let k = 0; k < depth; k++) {
        const c = k === depth - 1 ? (hh & 16 ? pal.rock : pal.deep) : pal.body;
        if (side === 0) px(x0 + TILE - 1 - k, y0 + i, c); else if (side === 1) px(x0 + k, y0 + i, c);
        else if (side === 2) px(x0 + i, y0 + TILE - 1 - k, c); else px(x0 + i, y0 + k, c);
      }
    }
  };
  for (let ty = 0; ty < tm.h; ty++) for (let tx = 0; tx < tm.w; tx++) {
    if (!rockAt(tx, ty)) continue;
    const a = normTh(thAt(tx, ty));
    for (const [dx, dy, sa, sb] of [[1, 0, 0, 1], [0, 1, 2, 3]]) {
      const nx = tx + dx, ny = ty + dy;
      if (nx >= tm.w || !rockAt(nx, ny)) continue;
      const b = normTh(thAt(nx, ny));
      if (a === b) continue;
      intrude(tx * TILE, ty * TILE, sa, palOf(b), tx, ty);       // b's stone crumbling into a
      intrude(nx * TILE, ny * TILE, sb, palOf(a), nx, ny);       // a's stone crumbling into b
    }
  }

  // 3. silhouettes and sparse, purposeful detail on exposed edges
  for (let ty = 0; ty < tm.h; ty++) for (let tx = 0; tx < tm.w; tx++) {
    if (!rockAt(tx, ty)) continue;
    const th = palOf(thAt(tx, ty)), earth = normTh(thAt(tx, ty)) === 1, x = tx * TILE, y = ty * TILE, h = hash(tx * 3 + 1, ty * 5 + 2);
    const up = openAt(tx, ty - 1), dn = openAt(tx, ty + 1), lf = tx > 0 && openAt(tx - 1, ty), rt = tx < tm.w - 1 && openAt(tx + 1, ty);
    if (up) {   // floor surface: broken crown, rubble, moss lip
      for (let i = 0; i < TILE; i++) { const r = hash(tx * 16 + i, ty * 7 + 3) % 100; if (r < 20) px(x + i, y - 1, earth ? th.tuft : th.rock); if (r < 5) px(x + i, y - 2, earth ? th.tuft : th.bodyHi); }
      if (h % 11 === 0) { const xo = 2 + (h >> 4) % 9; rc(x + xo, y - 2, 3, 2, th.rock); px(x + xo, y - 2, th.bodyHi); px(x + xo + 2, y - 1, th.deep); }
      if (h % 7 === 1) { const xo = 1 + (h >> 5) % 10; rc(x + xo, y, 4, 1, th.moss); px(x + xo + 1, y + 1, th.moss); px(x + xo + 3, y + 1, th.moss); if (h & 64) px(x + xo + 3, y + 2, th.moss); }
      if (lf) { g.clearRect(x, y, 2, 1); g.clearRect(x, y + 1, 1, 1); }          // rounded convex corners
      if (rt) { g.clearRect(x + TILE - 2, y, 2, 1); g.clearRect(x + TILE - 1, y + 1, 1, 1); }
      if (tx > 0 && rockAt(tx - 1, ty - 1)) { rc(x, y - 1, 4, 1, th.rock); rc(x, y - 2, 2, 1, th.rock); px(x, y - 3, th.deep); px(x + 3, y - 1, th.deep); px(x + 1, y - 2, th.bodyHi); }   // rubble heap where a wall meets the floor
      if (tx < tm.w - 1 && rockAt(tx + 1, ty - 1)) { rc(x + TILE - 4, y - 1, 4, 1, th.rock); rc(x + TILE - 2, y - 2, 2, 1, th.rock); px(x + TILE - 1, y - 3, th.deep); px(x + TILE - 4, y - 1, th.deep); px(x + TILE - 2, y - 2, th.bodyHi); }
    }
    if (dn) {   // ceiling underside: chipped lip, a few stalactites, rare roots
      for (let i = 0; i < TILE; i++) { const r = hash(tx * 16 + i, ty * 11 + 5) % 100; if (r < 22) rc(x + i, y + TILE, 1, 1 + (r % 3), r & 1 ? th.rock : th.deep); }
      if (h % 13 === 3) { const xo = 2 + (h >> 4) % 10, L = 4 + (h >> 8) % 5; for (let k = 0; k < L; k++) rc(x + xo + (k > L - 3 ? 1 : 0), y + TILE + k, k > L - 3 ? 1 : 3 - (k > L / 2 ? 1 : 0), 1, k > L - 2 ? th.deep : th.rock); }
      if (h % 9 === 4 && openAt(tx, ty + 2)) { const xo = 2 + (h >> 3) % 11, L = 3 + (h >> 7) % 5; for (let k = 0; k < L; k++) px(x + xo + (k > 2 && k % 3 === 0 ? 1 : 0), y + TILE + k, k === L - 1 ? th.moss : th.tuft); }
    }
    if (lf || rt) {   // wall faces: chips breaking the straight line, the odd hairline crack
      for (const [open, ox] of [[lf, -1], [rt, TILE]]) {
        if (!open) continue;
        for (let k = 0; k < 2; k++) { const r = hash(tx * 5 + k + (ox < 0 ? 0 : 99), ty * 17) % 100; if (r < 16) px(x + ox, y + 1 + ((r * 7) % 14), th.rock); }
      }
      if (h % 17 === 5) { const sx = lf ? x + 1 : x + TILE - 2; for (let j = 0; j < 5; j++) px(sx + (j % 2 ? (lf ? 1 : -1) : 0), y + 4 + j, th.deep); }
    }
  }
}

// ============================================================================ DECOR
const GROUND = 192;

export function brickRow(p, x, y, w, h, base, line, hi, rng) {
  p.rect(x, y, w, h, base);
  for (let yy = 0; yy < h; yy += 5) {
    p.rect(x, y + yy, w, 1, line);
    const off = (yy / 5) % 2 ? 5 : 0;
    for (let xx = off; xx < w; xx += 10) p.rect(x + xx, y + yy, 1, 5, line);
    if (rng() < 0.7) p.rect(x + ((rng() * (w - 6)) | 0), y + yy + 1, 5, 1, hi);
  }
}

function drawHouse(p, X, wt, v, rng) {
  const w = wt * TILE, hgt = 50 + (v % 3) * 12, gy = GROUND;
  // stone footing
  brickRow(p, X, gy - 16, w, 16, '#3a3945', '#22212a', '#545262', rng);
  // timber-and-plaster upper wall with jagged broken top
  const topEdge = [];
  for (let x = 0; x < w; x++) topEdge[x] = gy - hgt + ((x % 7 === 0) ? ((rng() * 8) | 0) : (topEdge[x - 1] - (gy - hgt)) + (rng() < 0.2 ? (rng() < 0.5 ? -1 : 1) : 0));
  for (let x = 0; x < w; x++) { const t = Math.max(gy - hgt, Math.min(gy - hgt + 14, topEdge[x])); p.rect(X + x, t, 1, gy - 16 - t, x % 16 < 2 || x % 16 > 13 ? '#2a1c18' : '#54483c'); }
  // beams (X braces)
  for (let bx = 0; bx < w - 14; bx += 24) { p.line(X + bx + 2, gy - hgt + 14, X + bx + 22, gy - 18, '#2a1c18', 2); p.line(X + bx + 22, gy - hgt + 14, X + bx + 2, gy - 18, '#2a1c18', 2); }
  p.rect(X, gy - 18, w, 2, '#2a1c18'); p.rect(X, gy - hgt + 18, w, 2, '#2a1c18');
  // windows (dark holes) and a door
  for (let wx = 10; wx < w - 22; wx += 30) { p.rect(X + wx, gy - hgt + 24, 10, 12, '#0b0a10'); p.rect(X + wx - 1, gy - hgt + 36, 12, 2, '#3d2a22'); if (rng() < 0.5) p.line(X + wx + 5, gy - hgt + 24, X + wx + 5, gy - hgt + 36, '#3d2a22', 1); }
  p.rect(X + w - 22, gy - 30, 12, 30, '#0b0a10'); p.rect(X + w - 22, gy - 32, 12, 3, '#1f1e27'); p.tri(X + w - 22, gy - 30, X + w - 10, gy - 30, X + w - 16, gy - 36, '#1f1e27');
  // broken gable roof: remaining rafters + slate patches
  const peak = gy - hgt - 22, rx0 = X - 4, rx1 = X + w + 4;
  const roofSeg = (ax, ay, bx, by, keep) => { if (keep) p.tri(ax, ay, bx, by, bx, ay, '#2a2933'); };
  p.tri(rx0, gy - hgt + 4, X + w / 2, peak, rx1, gy - hgt + 4, '#22212a');
  p.tri(rx0 + 5, gy - hgt + 4, X + w / 2, peak + 7, rx1 - 5, gy - hgt + 4, '#16151c');
  // rafters showing through holes
  clearRect(p, X + w * 0.25, peak + 8, w * 0.22, 14);
  for (let i = 0; i < 5; i++) p.line(X + w * 0.25 + i * 5, peak + 8, X + w * 0.25 + i * 5 + 3, gy - hgt + 4, '#3d2a22', 1);
  p.line(rx0, gy - hgt + 4, X + w / 2, peak, '#3d2a22', 2); p.line(X + w / 2, peak, rx1, gy - hgt + 4, '#3d2a22', 2);
  void roofSeg;
  // debris
  for (let i = 0; i < 6; i++) p.rect(X + ((rng() * w) | 0), gy - 3 - ((rng() * 3) | 0), 4 + ((rng() * 5) | 0), 3, rng() < 0.5 ? '#3d2a22' : '#3a3945');
  // scorch
  for (let i = 0; i < 5; i++) p.rect(X + ((rng() * w) | 0), gy - hgt + 20 + ((rng() * 20) | 0), 3 + ((rng() * 6) | 0), 2 + ((rng() * 5) | 0), '#16110d');
}

function branch(p, x, y, ang, len, th, depth, rng, col, hi) {
  if (depth <= 0 || len < 3) return;
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  p.line(x, y, x2, y2, col, th);
  if (th > 1) p.line(x - 1, y, x2 - 1, y2, hi, 1);
  const n = depth > 2 ? 2 : (rng() < 0.6 ? 2 : 1);
  for (let i = 0; i < n; i++) branch(p, x2, y2, ang + (rng() - 0.5) * 1.5 + (i ? 0.4 : -0.4), len * (0.66 + rng() * 0.15), Math.max(1, th - 1), depth - 1, rng, col, hi);
}
function drawTree(p, X, v, rng) {
  const gy = GROUND, col = v === 1 ? '#2a1c18' : '#1f1a1a', hi = '#3d2a22';
  const h = 34 + (v % 3) * 8;
  p.line(X + 8, gy, X + 8 + (v - 1) * 2, gy - h, col, 5); p.line(X + 6, gy, X + 6 + (v - 1) * 2, gy - h, hi, 1);
  p.rect(X + 3, gy - 3, 11, 3, col);
  branch(p, X + 8 + (v - 1) * 2, gy - h, -Math.PI / 2 - 0.3, 22, 3, 5, rng, col, hi);
  branch(p, X + 8 + (v - 1) * 2, gy - h + 8, -Math.PI / 2 + 0.7, 18, 2, 4, rng, col, hi);
  branch(p, X + 8 + (v - 1) * 2, gy - h + 12, -Math.PI / 2 - 1.0, 16, 2, 4, rng, col, hi);
  // a crow
  if (v === 0) { p.px(X + 22, gy - h - 6, '#0b0a10'); p.px(X + 23, gy - h - 7, '#0b0a10'); p.px(X + 21, gy - h - 7, '#0b0a10'); p.px(X + 24, gy - h - 6, '#545262'); }
}
function drawGrave(p, X, v) {
  const gy = GROUND;
  if (v === 0) { p.rect(X + 3, gy - 12, 8, 12, '#4a4658'); p.rect(X + 4, gy - 14, 6, 2, '#4a4658'); p.rect(X + 3, gy - 12, 1, 12, '#777485'); p.line(X + 7, gy - 10, X + 7, gy - 5, '#2a2933', 1); p.line(X + 5, gy - 8, X + 9, gy - 8, '#2a2933', 1); }
  else if (v === 1) { p.rect(X + 6, gy - 14, 2, 14, '#545262'); p.rect(X + 2, gy - 10, 10, 2, '#545262'); p.rect(X + 6, gy - 14, 1, 14, '#777485'); }
  else { p.rect(X + 2, gy - 8, 12, 8, '#3a3945'); p.rect(X + 4, gy - 10, 8, 2, '#3a3945'); p.px(X + 6, gy - 6, '#1f1e27'); p.px(X + 9, gy - 4, '#1f1e27'); }
  p.rect(X + 1, gy - 1, 14, 1, '#1c1511');
}
function drawSign(p, X, v) {
  const gy = GROUND;
  p.rect(X + 7, gy - 24, 3, 24, '#3d2a22'); p.rect(X + 7, gy - 24, 1, 24, '#6e4a38');
  p.rect(X + 1, gy - 26, 14, 10, '#54382b'); p.rect(X + 1, gy - 26, 14, 1, '#8a6347'); p.rect(X + 1, gy - 17, 14, 1, '#2a1c18');
  for (let i = 0; i < 3; i++) p.rect(X + 3, gy - 24 + i * 3, 10 - (i === 2 ? 4 : 0), 1, '#cfcbd8');
  if (v) { p.line(X + 2, gy - 25, X + 14, gy - 17, '#2a1c18', 1); }
}
function drawFence(p, X, wt, rng) {
  const gy = GROUND;
  for (let i = 0; i < wt * 2; i++) {
    if (rng() < 0.18) continue;
    const x = X + i * 8, h = 12 + ((rng() * 5) | 0);
    p.rect(x, gy - h, 3, h, '#3d2a22'); p.rect(x, gy - h, 1, h, '#6e4a38'); p.px(x + 1, gy - h - 1, '#3d2a22');
    if (rng() < 0.7) p.rect(x - 4, gy - 9, 9, 2, '#2a1c18');
  }
}
function drawLamp(p, X) {
  const gy = GROUND;
  p.rect(X + 6, gy - 44, 3, 44, '#2a2933'); p.rect(X + 4, gy - 4, 7, 4, '#3a3945'); p.rect(X + 2, gy - 48, 11, 2, '#3a3945');
  p.rect(X + 4, gy - 46, 7, 10, '#16151c'); p.rect(X + 5, gy - 45, 5, 8, '#3d2a22'); p.rect(X + 4, gy - 46, 7, 1, '#545262');
  p.px(X + 7, gy - 41, '#a8761a');
}
function drawCart(p, X) {
  const gy = GROUND;
  p.rect(X + 4, gy - 16, 28, 8, '#54382b'); p.rect(X + 4, gy - 16, 28, 1, '#8a6347'); p.rect(X + 6, gy - 18, 2, 4, '#3d2a22'); p.rect(X + 28, gy - 22, 2, 8, '#3d2a22');
  p.disc(X + 9, gy - 6, 6, '#3d2a22'); p.disc(X + 9, gy - 6, 4, '#16151c'); p.line(X + 4, gy - 6, X + 14, gy - 6, '#3d2a22', 1); p.line(X + 9, gy - 11, X + 9, gy - 1, '#3d2a22', 1);
  p.line(X + 32, gy - 10, X + 44, gy - 2, '#3d2a22', 2); // fallen shaft
  p.rect(X + 14, gy - 22, 8, 6, '#6e4a38'); p.rect(X + 22, gy - 20, 6, 4, '#54382b');
}
function drawWell(p, X) {
  const gy = GROUND;
  brickRow(p, X + 1, gy - 14, 22, 14, '#4a4658', '#2a2933', '#777485', Math.random);
  p.rect(X + 1, gy - 15, 22, 2, '#777485'); p.rect(X + 5, gy - 15, 14, 2, '#0b0a10');
  p.rect(X + 2, gy - 38, 3, 24, '#3d2a22'); p.rect(X + 19, gy - 38, 3, 24, '#3d2a22');
  p.tri(X - 3, gy - 36, X + 27, gy - 36, X + 12, gy - 48, '#2a2933'); p.rect(X - 3, gy - 37, 30, 2, '#3d2a22');
  p.line(X + 12, gy - 36, X + 12, gy - 24, '#8a6347', 1); p.rect(X + 10, gy - 24, 5, 4, '#54382b');
}
function drawBrazier(p, X) {
  const gy = GROUND;
  p.rect(X + 5, gy - 14, 3, 14, '#2a2933'); p.rect(X + 2, gy - 3, 9, 3, '#3a3945');
  p.rect(X + 1, gy - 20, 11, 6, '#3a3945'); p.rect(X + 1, gy - 20, 11, 1, '#777485'); p.rect(X + 3, gy - 14, 7, 1, '#16151c');
}

function drawChapel(p, X, wt, rng) {
  const w = wt * TILE, gy = GROUND, h = 84;
  brickRow(p, X, gy - h, w, h, '#3a3945', '#22212a', '#545262', rng);
  // buttresses
  for (const bx of [0, w - 8]) brickRow(p, X + bx - (bx ? 0 : 4), gy - h + 10, 12, h - 10, '#4a4658', '#22212a', '#777485', rng);
  // jagged broken roofline
  for (let x = 0; x < w; x += 4) clearRect(p, X + x, gy - h - 2, 4, (rng() < 0.45 ? 8 : 0) + ((x * 7) % 9));
  p.tri(X - 4, gy - h + 6, X + w / 2, gy - h - 34, X + w + 4, gy - h + 6, '#22212a');
  clearRect(p, X + w * 0.55, gy - h - 24, w * 0.3, 16);
  // pointed windows with stained glass
  for (const wx of [w * 0.22, w * 0.62]) {
    const x = X + wx, y = gy - h + 18;
    p.rect(x, y + 6, 14, 34, '#0b0a10'); p.tri(x, y + 6, x + 14, y + 6, x + 7, y - 6, '#0b0a10');
    for (let i = 0; i < 6; i++) { p.rect(x + 2 + (i % 2) * 5, y + 10 + ((i / 2) | 0) * 9, 4, 7, i % 3 === 0 ? '#7a0e1e' : i % 3 === 1 ? '#1b3a5a' : '#6b4a10'); }
    p.rect(x + 6, y - 2, 2, 42, '#2a2933');
  }
  // wheel cross on the gable and hanging banner
  p.rect(X + w / 2 - 1, gy - h - 44, 3, 10, '#777485'); p.rect(X + w / 2 - 4, gy - h - 40, 9, 2, '#777485'); drawBanner(p, X + 8, gy - h + 8, 24);
  // door
  p.rect(X + w / 2 - 8, gy - 30, 16, 30, '#0b0a10'); p.tri(X + w / 2 - 8, gy - 30, X + w / 2 + 8, gy - 30, X + w / 2, gy - 42, '#0b0a10');
  p.rect(X + w / 2 - 10, gy - 4, 20, 4, '#2a2933');
  for (let i = 0; i < 5; i++) p.rect(X + ((rng() * w) | 0), gy - 4, 6, 4, '#3a3945');
}

function drawChurch(p, X, wt, rng) {
  const W = wt * TILE, gy = GROUND, cx = X + W / 2;
  const stone = '#33323f', stoneHi = '#4a4658', stoneLo = '#1f1e27', line = '#1a1920';
  // flanking side towers with spires
  for (const [tx, tw, th] of [[X + 6, 44, 150], [X + W - 50, 44, 150]]) {
    brickRow(p, tx, gy - th, tw, th, stone, line, stoneHi, rng);
    p.rect(tx, gy - th, 4, th, stoneHi); p.rect(tx + tw - 4, gy - th, 4, th, stoneLo);
    p.tri(tx - 4, gy - th + 2, tx + tw + 4, gy - th + 2, tx + tw / 2, gy - th - 44, '#22212a');
    p.tri(tx + 2, gy - th + 2, tx + tw / 2, gy - th - 44, tx + tw / 2, gy - th + 2, '#2d2c38');
    p.px(tx + tw / 2, gy - th - 46, '#a19eb0'); p.rect(tx + tw / 2, gy - th - 52, 1, 8, '#a19eb0'); p.rect(tx + tw / 2 - 2, gy - th - 49, 5, 1, '#a19eb0');
    for (let k = 0; k < 2; k++) { const wy = gy - th + 24 + k * 44; p.rect(tx + tw / 2 - 4, wy, 8, 22, '#0b0a10'); p.tri(tx + tw / 2 - 4, wy, tx + tw / 2 + 4, wy, tx + tw / 2, wy - 8, '#0b0a10'); p.rect(tx + tw / 2 - 2, wy + 4, 4, 14, k ? '#1b3a5a' : '#7a0e1e'); }
  }
  // nave wall
  brickRow(p, X + 40, gy - 108, W - 80, 108, stone, line, stoneHi, rng);
  for (let i = 0; i < 4; i++) { const wx = X + 64 + i * 52; p.rect(wx, gy - 92, 14, 38, '#0b0a10'); p.tri(wx, gy - 92, wx + 14, gy - 92, wx + 7, gy - 106, '#0b0a10'); for (let r = 0; r < 4; r++) p.rect(wx + 2 + (r % 2) * 5, gy - 88 + r * 9, 4, 7, (r + i) % 3 === 0 ? '#7a0e1e' : (r + i) % 3 === 1 ? '#1b3a5a' : '#6b4a10'); p.rect(wx + 6, gy - 104, 2, 52, '#2a2933'); }
  // central tower facade
  const ft = 176, fw = 104;
  brickRow(p, cx - fw / 2, gy - ft, fw, ft, '#3a3947', line, stoneHi, rng);
  p.rect(cx - fw / 2, gy - ft, 5, ft, stoneHi); p.rect(cx + fw / 2 - 5, gy - ft, 5, ft, stoneLo);
  p.tri(cx - fw / 2 - 6, gy - ft + 2, cx + fw / 2 + 6, gy - ft + 2, cx, gy - ft - 40, '#22212a');
  p.tri(cx - fw / 2 + 2, gy - ft + 2, cx, gy - ft - 40, cx, gy - ft + 2, '#2d2c38');
  clearRect(p, cx + 18, gy - ft - 14, 18, 14); // broken gable
  // bell tower opening with the great bell's silhouette
  p.rect(cx - 16, gy - ft + 10, 32, 34, '#0b0a10'); p.tri(cx - 16, gy - ft + 10, cx + 16, gy - ft + 10, cx, gy - ft - 6, '#0b0a10');
  p.ellipse(cx, gy - ft + 30, 9, 11, '#3d2a22'); p.rect(cx - 10, gy - ft + 38, 20, 4, '#54382b'); p.line(cx, gy - ft, cx, gy - ft + 20, '#2a1c18', 1);
  // rose window (glowing crimson)
  const ry = gy - ft + 74;
  p.disc(cx, ry, 19, '#22212a'); p.disc(cx, ry, 16, '#0b0a10');
  for (let a = 0; a < 12; a++) { const ang = (a / 12) * Math.PI * 2; p.line(cx, ry, cx + Math.cos(ang) * 15, ry + Math.sin(ang) * 15, '#3a3945', 1); }
  for (let a = 0; a < 12; a++) { const ang = ((a + 0.5) / 12) * Math.PI * 2; p.disc(cx + Math.cos(ang) * 9, ry + Math.sin(ang) * 9, 2, a % 3 === 0 ? '#a8142a' : a % 3 === 1 ? '#2e5f8a' : '#a8761a'); }
  p.disc(cx, ry, 3, '#ff5a4a');
  // great pointed doorway
  const dw = 34, dh = 58;
  p.rect(cx - dw / 2, gy - dh, dw, dh, '#0b0a10'); p.tri(cx - dw / 2, gy - dh, cx + dw / 2, gy - dh, cx, gy - dh - 22, '#0b0a10');
  for (let i = 0; i < 4; i++) { p.line(cx - dw / 2 - i * 2, gy - dh + 4, cx - 1, gy - dh - 22 - i * 1, '#4a4658', 1); p.line(cx + dw / 2 + i * 2, gy - dh + 4, cx + 1, gy - dh - 22 - i * 1, '#4a4658', 1); }
  for (let y = 0; y < dh; y += 3) p.rect(cx - 3, gy - dh + y, 6, 2, y % 6 ? '#2a060c' : '#4a0a14'); // crimson light seeping from inside
  // lancet windows beside the doorway
  for (const sx of [-1, 1]) { const x = cx + sx * 36 - 5; p.rect(x, gy - 96, 10, 30, '#0b0a10'); p.tri(x, gy - 96, x + 10, gy - 96, x + 5, gy - 106, '#0b0a10'); p.rect(x + 3, gy - 90, 4, 20, '#1b3a5a'); p.px(x + 5, gy - 84, '#7ec0e8'); }
  // buttresses & steps
  for (const bx of [X + 28, X + W - 40]) brickRow(p, bx, gy - 70, 12, 70, '#3d3c4a', line, stoneHi, rng);
  for (let s = 0; s < 3; s++) p.rect(cx - 28 - s * 6, gy - 3 + s, 56 + s * 12, 3, '#3a3945');
  // tattered banners with the broken-ring sigil either side of the door, and a pinnacle cross over the facade
  drawBanner(p, cx - 56, gy - 128, 30); drawBanner(p, cx + 48, gy - 128, 26);
  p.rect(cx - 1, gy - ft - 52, 3, 12, '#a19eb0'); p.rect(cx - 4, gy - ft - 48, 9, 2, '#a19eb0');
  // gargoyles
  for (const gx of [cx - fw / 2 - 2, cx + fw / 2 - 6]) { p.rect(gx, gy - 118, 8, 5, '#545262'); p.px(gx + 6, gy - 120, '#a19eb0'); p.px(gx + 7, gy - 121, '#a19eb0'); p.px(gx + 6, gy - 117, '#d42a3c'); }
}

// ---------------------------------------------------------------------------- milestone 4: religious monuments + storytelling props
const STONE = { base: '#4a4658', hi: '#6b6980', lo: '#2a2933', deep: '#1a1920', moss: '#3a4634' };

/** Praying saint on a plinth. v0 headless (the head lies at its feet), v1 hooded and faceless, v2 winged with a snapped wing. */
function drawStatue(p, X, v) {
  const gy = GROUND, cx = X + 10, S = STONE;
  p.rect(X + 1, gy - 10, 18, 10, S.base); p.rect(X + 1, gy - 10, 18, 1, S.hi); p.rect(X + 1, gy - 1, 18, 1, S.deep); p.rect(X + 18, gy - 10, 1, 10, S.lo);
  p.rect(X, gy - 12, 20, 2, S.hi); p.rect(X, gy - 11, 20, 1, S.base);
  p.px(X + 5, gy - 6, S.deep); p.px(X + 6, gy - 5, S.deep); p.px(X + 14, gy - 7, S.moss); p.px(X + 15, gy - 7, S.moss);
  if (v === 2) { // one intact wing, one snapped stump
    for (let i = 0; i < 20; i++) { p.line(cx - 4, gy - 40 + i * 0.5, cx - 12 - (i > 6 ? 2 : 0), gy - 52 + i * 1.3, i % 3 ? S.lo : S.base, 1); }
    p.tri(cx - 5, gy - 38, cx - 14, gy - 54, cx - 4, gy - 52, S.lo);
    p.rect(cx + 3, gy - 38, 4, 3, S.lo); p.px(cx + 6, gy - 36, S.deep);
  }
  for (let r = 0; r < 27; r++) {                              // robe: wide hem narrowing to the shoulders, with vertical folds
    const w = Math.round(14 - r * 0.22), x0 = cx - (w >> 1), y = gy - 13 - r;
    p.rect(x0, y, w, 1, S.base); p.px(x0 + w - 1, y, S.hi); p.px(x0, y, S.lo);
    for (let f = 3; f < w - 2; f += 4) p.px(x0 + f, y, S.lo);
  }
  p.rect(cx - 5, gy - 42, 10, 3, S.base); p.rect(cx - 5, gy - 42, 10, 1, S.hi);   // shoulders
  p.rect(cx - 1, gy - 36, 3, 5, S.hi); p.px(cx, gy - 34, S.lo);                    // clasped hands
  if (v === 0) { p.rect(cx - 2, gy - 45, 4, 3, S.base); p.px(cx - 2, gy - 46, S.base); p.px(cx + 1, gy - 46, S.base); p.disc(X + 15, gy - 13, 2, S.hi); p.px(X + 15, gy - 13, S.lo); }   // neck stump, fallen head
  else { p.disc(cx, gy - 46, 3, S.base); p.rect(cx - 4, gy - 46, 2, 7, S.base); p.rect(cx - 1, gy - 47, 4, 4, S.deep); p.px(cx + 3, gy - 49, S.hi); }              // deep hood, void where the face was
  for (let i = 0; i < 3; i++) p.px(X + 2 + i * 6, gy - 13, i % 2 ? '#7a0e1e' : '#4a0a14');                                                                      // wilted offerings
}

/** Tall wayside cross: ringed head, stepped base, chain draped across the arms. v1 is snapped and leaning. */
function drawCross(p, X, v) {
  const gy = GROUND, cx = X + 11, S = STONE;
  for (let s = 0; s < 3; s++) { p.rect(cx - 10 + s * 3, gy - 4 - s * 3, 20 - s * 6, 3, s % 2 ? S.base : S.lo); p.rect(cx - 10 + s * 3, gy - 4 - s * 3, 20 - s * 6, 1, S.hi); }
  const top = v === 1 ? 26 : 48;
  for (let y = 0; y < top; y++) { p.rect(cx - 2, gy - 13 - y, 4, 1, S.base); p.px(cx + 1, gy - 13 - y, S.hi); p.px(cx - 2, gy - 13 - y, S.lo); }
  if (v === 1) { p.rect(cx - 2, gy - 40, 3, 2, S.base); p.px(cx - 1, gy - 41, S.base); p.rect(X + 14, gy - 12, 7, 3, S.base); p.px(X + 20, gy - 12, S.hi); return; }
  const ay = gy - 46;
  p.rect(cx - 11, ay, 22, 4, S.base); p.rect(cx - 11, ay, 22, 1, S.hi); p.rect(cx - 11, ay + 3, 22, 1, S.lo);
  p.ellipse(cx, ay + 2, 8, 8, S.base); p.ellipse(cx, ay + 2, 5, 5, '#0b0a10'); p.rect(cx - 2, ay - 6, 4, 16, S.base); p.rect(cx - 8, ay, 16, 4, S.base);   // ringed crossing, pierced
  p.px(cx - 7, ay - 5, S.hi); p.px(cx + 6, ay - 5, S.hi);
  for (let i = 0; i < 4; i++) p.px(cx - 1 + (i % 2), ay - 2 + i, S.deep);                                                                                 // engraved line
  for (let i = -10; i <= 10; i++) p.px(cx + i, ay + 4 + Math.round(Math.sin((i + 10) / 20 * Math.PI) * 4), i % 2 ? '#545262' : '#2a2933');                 // draped chain
  p.rect(cx - 1, ay + 8, 3, 4, '#3d2a22'); p.px(cx, ay + 9, '#a8761a');                                                                                  // hanging reliquary
  p.px(cx - 10, gy - 13, S.moss); p.px(cx - 9, gy - 13, S.moss);
}

/** Iron gibbet: chained cage holding a seated skeleton, a crow on the arm. */
function drawGibbet(p, X) {
  const gy = GROUND, W = '#2a1c18', Wh = '#54382b', I = '#545262';
  p.rect(X + 2, gy - 60, 4, 60, W); p.rect(X + 2, gy - 60, 1, 60, Wh); p.rect(X, gy - 3, 8, 3, '#3a3945');
  p.rect(X + 2, gy - 62, 28, 3, W); p.rect(X + 2, gy - 62, 28, 1, Wh); p.line(X + 5, gy - 44, X + 15, gy - 59, W, 2);
  for (let i = 0; i < 9; i++) p.px(X + 26 + (i % 2) * 0, gy - 59 + i, i % 2 ? I : '#2a2933');                    // chain
  const cx = X + 26, cy = gy - 49;
  p.ellipse(cx, cy + 8, 6, 9, '#0b0a10');                                                                       // dark inside the cage
  p.px(cx - 1, cy + 1, '#cfcbd8'); p.px(cx, cy + 1, '#cfcbd8'); p.px(cx - 1, cy + 2, '#cfcbd8'); p.px(cx, cy + 2, '#a19eb0');   // skull
  for (let i = 0; i < 3; i++) p.rect(cx - 2, cy + 4 + i * 2, 4, 1, '#a19eb0'); p.rect(cx, cy + 3, 1, 8, '#777485');                 // ribs and spine
  for (let a = -2; a <= 2; a++) p.line(cx + a * 3, cy - 1, cx + a * 2, cy + 17, I, 1);                                  // bars
  for (const y of [cy - 1, cy + 5, cy + 11, cy + 17]) p.rect(cx - 6, y, 13, 1, '#3a3945');
  p.rect(cx - 2, cy - 4, 5, 3, I); p.px(cx, cy - 5, I);                                                          // ring and cap
  p.px(X + 14, gy - 64, '#0b0a10'); p.px(X + 15, gy - 65, '#0b0a10'); p.rect(X + 13, gy - 63, 4, 1, '#0b0a10'); p.px(X + 17, gy - 64, '#545262'); // crow
}

/** Roadside shrine: pointed niche, a skull offering, candle stubs (animated glow registered by the caller). */
function drawShrine(p, X) {
  const gy = GROUND, S = STONE;
  brickRow(p, X + 2, gy - 22, 14, 22, S.base, S.deep, S.hi, Math.random);
  p.tri(X, gy - 22, X + 18, gy - 22, X + 9, gy - 36, S.lo); p.tri(X + 2, gy - 22, X + 16, gy - 22, X + 9, gy - 33, S.base);
  p.rect(X + 8, gy - 38, 2, 5, S.hi); p.rect(X + 6, gy - 36, 6, 1, S.hi);
  p.rect(X + 5, gy - 19, 8, 12, '#0b0a10'); p.tri(X + 5, gy - 19, X + 13, gy - 19, X + 9, gy - 25, '#0b0a10');
  p.disc(X + 9, gy - 11, 2, '#cfcbd8'); p.px(X + 8, gy - 11, '#0b0a10'); p.px(X + 10, gy - 11, '#0b0a10'); p.rect(X + 8, gy - 9, 3, 1, '#a19eb0');
  p.rect(X + 5, gy - 8, 2, 3, '#a19eb0'); p.rect(X + 12, gy - 9, 2, 4, '#a19eb0'); p.px(X + 6, gy - 9, '#ffd75a'); p.px(X + 13, gy - 10, '#ffd75a');   // candle stubs
  p.rect(X + 1, gy - 3, 16, 3, S.lo);
}

/** Broken gothic arch: two clustered piers, a pointed arch that stops half way. */
function drawRuinArch(p, X, wt, rng) {
  const gy = GROUND, w = wt * TILE, S = STONE, h = 84;
  for (const px_ of [X, X + w - 12]) { brickRow(p, px_, gy - h, 12, h, S.base, S.deep, S.hi, rng); p.rect(px_ - 2, gy - h - 3, 16, 4, S.hi); p.rect(px_ - 2, gy - 6, 16, 6, S.lo); p.rect(px_ + 11, gy - h, 1, h, S.deep); }
  const mid = X + w / 2, spring = gy - h - 3;
  for (let i = 0; i < 26; i++) { const t = i / 25; const lx = X + 12 + (mid - X - 12) * t, ly = spring - Math.sin(t * Math.PI / 2) * 18; p.rect(lx, ly, 3, 4, S.base); p.px(lx, ly, S.hi); }   // left voussoirs reach the apex
  for (let i = 0; i < 11; i++) { const t = i / 25; const rx = X + w - 12 - (X + w - 12 - mid) * t, ry = spring - Math.sin(t * Math.PI / 2) * 18; p.rect(rx - 3, ry, 3, 4, S.base); p.px(rx - 3, ry, S.hi); }   // right side snaps off
  for (let i = 0; i < 5; i++) p.rect(X + 14 + ((rng() * (w - 30)) | 0), gy - 4, 5 + ((rng() * 5) | 0), 4, i % 2 ? S.lo : S.base);                                         // fallen stones
  p.px(X + 4, gy - 40, S.moss); p.rect(X + 3, gy - 41, 3, 1, S.moss);
}

function drawRubble(p, X, wt, rng) {
  const gy = GROUND;
  for (let i = 0; i < wt * 5; i++) { const x = X + ((rng() * wt * TILE) | 0), h = 2 + ((rng() * 4) | 0), w = 3 + ((rng() * 5) | 0); p.rect(x, gy - h, w, h, rng() < 0.5 ? '#3a3945' : '#2a2933'); p.rect(x, gy - h, w, 1, '#545262'); }
  for (let i = 0; i < 3; i++) { const x = X + ((rng() * wt * TILE) | 0); p.rect(x, gy - 2, 5, 1, '#a8a08a'); p.px(x + 4, gy - 3, '#a8a08a'); }          // scattered bones
}

function drawBanner(p, x, y, len) {  // tattered crimson banner with a broken-ring sigil
  for (let i = 0; i < len; i++) { const w = i > len - 6 ? (i % 2 ? 8 : 6) : 8; p.rect(x, y + i, w, 1, i % 4 === 3 ? '#4a0a14' : '#7a0e1e'); p.px(x + w - 1, y + i, '#4a0a14'); }
  p.rect(x - 1, y - 1, 10, 2, '#3d2a22');
  for (const [dx, dy] of [[2, 6], [3, 6], [4, 6], [2, 7], [5, 7], [2, 8], [3, 8], [4, 8], [5, 8]]) p.px(x + dx, y + dy, '#a8761a');
}

export function renderDecor(level, canvas) {
  const W = level.width, H = level.height;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(99);
  const anim = [];
  for (const d of level.decor) {
    const X = d.x * TILE;
    const dy = d.y !== undefined ? d.y * TILE - GROUND : 0, an0 = anim.length;   // optional `y` (floor row) lifts a prop onto another floor, e.g. the catacombs
    if (dy) { p.g.save(); p.g.translate(0, dy); }
    switch (d.t) {
      case 'house': drawHouse(p, X, d.w, d.v || 0, rng); break;
      case 'tree': drawTree(p, X, d.v || 0, rng); break;
      case 'grave': drawGrave(p, X, d.v || 0); break;
      case 'sign': drawSign(p, X, d.v || 0); break;
      case 'fence': drawFence(p, X, d.w, rng); break;
      case 'lamp': drawLamp(p, X); anim.push({ t: 'lamp', x: X + 7, y: GROUND - 41 }); break;
      case 'cart': drawCart(p, X); break;
      case 'well': drawWell(p, X); break;
      case 'chapel': drawChapel(p, X, d.w, rng); break;
      case 'church': drawChurch(p, X, d.w, rng); anim.push({ t: 'rose', x: X + (d.w * TILE) / 2, y: GROUND - 176 + 74 }); break;
      case 'brazier': drawBrazier(p, X); anim.push({ t: 'brazier', x: X + 6, y: GROUND - 20 }); break;
      case 'statue': drawStatue(p, X, d.v || 0); break;
      case 'cross': drawCross(p, X, d.v || 0); break;
      case 'gibbet': drawGibbet(p, X); break;
      case 'shrine': drawShrine(p, X); anim.push({ t: 'lamp', x: X + 9, y: GROUND - 10 }); break;
      case 'ruin': drawRuinArch(p, X, d.w || 6, rng); break;
      case 'rubble': drawRubble(p, X, d.w || 3, rng); break;
    }
    if (dy) { p.g.restore(); for (let i = an0; i < anim.length; i++) anim[i].y += dy; }
  }
  return { canvas: c, anim };
}

// ============================================================================ FOREGROUND (drawn in front of the actors)
/** Sparse, dark, low silhouettes in front of the player: thorn brambles, leaning cenotaph crosses, snapped spears. Never above 12 px. */
export function renderForeground(level, canvas) {
  const W = level.width, H = level.height;
  const c = canvas || makeCanvas(W, H);
  const p = new Pix(W, H); p.canvas = c; p.g = c.getContext('2d'); p.g.imageSmoothingEnabled = false; p.g.clearRect(0, 0, W, H);
  const rng = artRng(777), gy = GROUND + 1, ink = '#0b0709', hi = '#2a1018';
  const arena = level.data && level.data.boss && level.data.boss.arena ? level.data.boss.arena[0] * TILE : W;
  let x = 7 * TILE;
  while (x < W - 6 * TILE) {
    const kind = rng();
    if (x > arena - 6 * TILE) break;                                                    // keep the boss arena clean
    if (kind < 0.5) { // thorn bramble
      const n = 5 + ((rng() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (rng() - 0.5) * 2.2, len = 5 + rng() * 7, sx = x + i * 3;
        p.line(sx, gy, sx + Math.cos(ang) * len, gy + Math.sin(ang) * len, ink, 1);
        p.px(sx + Math.cos(ang) * len, gy + Math.sin(ang) * len - 1, hi);
        if (rng() < 0.5) p.px(sx + Math.cos(ang) * len * 0.6 + 1, gy + Math.sin(ang) * len * 0.6, ink);
      }
      p.rect(x - 1, gy - 2, n * 3 + 2, 3, ink);
      if (rng() < 0.4) p.px(x + 4, gy - 4, '#7a0e1e');                                   // a single dark berry
    } else if (kind < 0.8) { // leaning cross
      const lean = rng() < 0.5 ? -1 : 1, h = 9 + ((rng() * 4) | 0);
      p.line(x, gy, x + lean * 2, gy - h, ink, 2); p.line(x - 3 + lean, gy - h + 3, x + 4 + lean * 2, gy - h + 2, ink, 2);
      p.px(x - 1, gy - h + 1, hi); p.rect(x - 3, gy - 2, 8, 3, ink);
    } else { // snapped spear and a rag
      p.line(x, gy, x + 3, gy - 12, ink, 1); p.px(x + 3, gy - 13, hi); p.rect(x + 1, gy - 8, 4, 3, '#2a0a10'); p.px(x + 5, gy - 7, '#2a0a10');
      p.rect(x - 2, gy - 2, 7, 3, ink);
    }
    x += (7 + ((rng() * 10) | 0)) * TILE * 0.8;
  }
  return c;
}

// ============================================================================ PARALLAX
function noise2(x, y, seed) { return (hash(x | 0, (y | 0) + seed * 977) & 1023) / 1023; }

export function buildSky() {
  const p = new Pix(VIEW_W, VIEW_H);
  const stops = [[0, '#12040a'], [0.35, '#2a0810'], [0.6, '#5a0f1c'], [0.82, '#8a2024'], [1, '#c4442c']];
  const lerpCol = (a, b, t) => { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < VIEW_H; y++) {
    const t = y / (VIEW_H - 1);
    let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
    const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let x = 0; x < VIEW_W; x++) {
      const th = bayer[y & 3][x & 3] / 16;
      const q = Math.round(k * 6 + (th - 0.5)) / 6; // 7 hard bands with ordered dithering between them
      p.px(x, y, lerpCol(c0, c1, Math.min(1, Math.max(0, q))));
    }
  }
  // blood moon
  const mx = 300, my = 62, mr = 30;
  p.disc(mx, my, mr + 6, '#4a0a14'); p.disc(mx, my, mr + 3, '#7a0e1e'); p.disc(mx, my, mr, '#b3282c'); p.disc(mx - 3, my - 3, mr - 5, '#c4442c');
  for (const [dx, dy, r] of [[-10, -8, 6], [8, 6, 8], [-4, 14, 4], [12, -12, 3]]) p.disc(mx + dx, my + dy, r, '#9a2024');
  // torn cloud streaks
  const rng = artRng(5);
  for (let i = 0; i < 16; i++) {
    const y = 20 + rng() * 130, x = rng() * VIEW_W, w = 40 + rng() * 120, col = rng() < 0.6 ? '#1c060c' : '#3a0a14';
    for (let k = 0; k < w; k++) { const yy = y + Math.sin(k * 0.08 + i) * 2; if (rng() < 0.92) p.rect((x + k) % VIEW_W, yy, 1, 1 + ((rng() * 2) | 0), col); }
  }
  // stars/ash flecks
  for (let i = 0; i < 40; i++) p.px(rng() * VIEW_W, rng() * 90, rng() < 0.5 ? '#7a2a30' : '#a8484a');
  return p.canvas;
}

function silhouetteLayer(width, height, color, drawFn, seed) {
  const p = new Pix(width, height);
  drawFn(p, artRng(seed), color);
  return p.canvas;
}

export function buildParallax(levelW) {
  const cam = levelW - VIEW_W;
  const mk = (f, h, color, fn, seed) => { const w = Math.ceil(VIEW_W + cam * f) + 8; return { f, w, h, canvas: silhouetteLayer(w, h, color, fn, seed) }; };
  // far: jagged hills + a distant castle with a lit window or two
  const far = mk(0.1, 150, '#240a14', (p, rng, col) => {
    const w = p.w, h = p.h;
    let y = h - 36;
    for (let x = 0; x < w; x++) { y += (rng() - 0.5) * 2.2; y = Math.max(h - 70, Math.min(h - 18, y)); p.rect(x, y, 1, h - y, col); }
    // castle
    const cx = Math.round(w * 0.62), by = h - 24;
    const body = '#1a0810', hi = '#2e0e1a';
    p.rect(cx - 50, by - 36, 100, 40, body);
    for (let x = cx - 50; x < cx + 50; x += 8) p.rect(x, by - 41, 5, 5, body);
    for (const [tx, th, tw] of [[cx - 62, 78, 22], [cx + 40, 90, 24], [cx - 12, 108, 26], [cx - 44, 56, 14], [cx + 68, 52, 14]]) {
      p.rect(tx, by - th, tw, th + 4, body); p.rect(tx, by - th, 2, th + 4, hi);
      p.tri(tx - 3, by - th, tx + tw + 3, by - th, tx + tw / 2, by - th - tw * 1.2, body);
      p.px(tx + tw / 2, by - th - tw * 1.2 - 3, '#2e0e1a'); p.rect(tx + tw / 2, by - th - tw * 1.2 - 8, 1, 6, body);
      for (let k = 0; k < 2; k++) p.rect(tx + tw / 2 - 1, by - th + 12 + k * 18, 2, 5, rng() < 0.5 ? '#a8461a' : '#4a1a14');
    }
    // distant ruined cathedral: nave, pier pinnacles, flying buttresses, a few lit lancets
    const kx = Math.round(w * 0.2);
    p.rect(kx - 44, by - 44, 88, 48, body); p.rect(kx - 44, by - 44, 88, 2, hi);
    for (let i = 0; i < 5; i++) {
      const bx = kx - 44 + i * 21;
      p.rect(bx, by - 58, 4, 62, body); p.rect(bx, by - 58, 1, 62, hi); p.tri(bx - 1, by - 58, bx + 5, by - 58, bx + 2, by - 72, body);
      if (i < 4) { p.line(bx + 4, by - 55, bx + 19, by - 46, body, 2); p.line(bx + 4, by - 50, bx + 19, by - 44, body, 1); p.rect(bx + 9, by - 34, 3, 10, rng() < 0.5 ? '#a8461a' : '#4a1a14'); p.tri(bx + 9, by - 34, bx + 12, by - 34, bx + 10, by - 38, '#4a1a14'); }
    }
    // fog line at base
    for (let y2 = h - 26; y2 < h; y2++) p.rect(0, y2, w, 1, `rgba(120,30,40,${(y2 - (h - 26)) / 26 * 0.55})`);
  }, 11);
  // mid: ruined village silhouettes + church spire
  const mid = mk(0.28, 180, '#1c0a12', (p, rng, col) => {
    const w = p.w, h = p.h, gy = h - 4;
    let x = 10;
    while (x < w - 40) {
      const kind = rng();
      if (kind < 0.45) { // house
        const bw = 36 + ((rng() * 36) | 0), bh = 26 + ((rng() * 26) | 0);
        p.rect(x, gy - bh, bw, bh, col);
        // broken roof
        const peak = gy - bh - 14 - ((rng() * 8) | 0);
        p.tri(x - 3, gy - bh, x + bw + 3, gy - bh, x + bw * (0.3 + rng() * 0.4), peak, col);
        clearRect(p, x + bw * 0.5, peak + 4, bw * 0.2, 8);
        for (let k = 0; k < 3; k++) p.rect(x + 6 + k * 12, gy - bh + 10, 4, 6, '#0d0508');
        if (rng() < 0.35) p.rect(x + ((rng() * (bw - 6)) | 0), gy - bh + 14, 3, 4, '#7a3018');
        x += bw + 8 + ((rng() * 40) | 0);
      } else if (kind < 0.62) { // spire
        const bw = 16 + ((rng() * 8) | 0), bh = 60 + ((rng() * 40) | 0);
        p.rect(x, gy - bh, bw, bh, col); p.tri(x - 2, gy - bh, x + bw + 2, gy - bh, x + bw / 2, gy - bh - 34, col);
        p.rect(x + bw / 2 - 1, gy - bh - 40, 2, 8, col); p.rect(x + bw / 2 - 3, gy - bh - 37, 6, 1, col);
        p.rect(x + bw / 2 - 2, gy - bh + 12, 4, 9, '#0d0508');
        x += bw + 30 + ((rng() * 50) | 0);
      } else if (kind < 0.82) { // gothic facade with a lancet and a rose
        const bw = 34 + ((rng() * 18) | 0), bh = 56 + ((rng() * 30) | 0), op = '#0d0508';
        p.rect(x, gy - bh, bw, bh, col);
        for (let k = 0; k < bw; k += 4) p.rect(x + k, gy - bh - ((k * 5) % 7), 4, 4 + ((k * 5) % 7), col);               // broken parapet
        p.rect(x + bw / 2 - 4, gy - bh + 22, 8, 26, op); p.tri(x + bw / 2 - 4, gy - bh + 22, x + bw / 2 + 4, gy - bh + 22, x + bw / 2, gy - bh + 10, op);
        p.disc(x + bw / 2, gy - bh + 8, 4, op); if (rng() < 0.4) p.px(x + bw / 2, gy - bh + 8, '#7a3018');
        p.rect(x - 3, gy - bh + 8, 4, bh - 8, col); p.rect(x + bw - 1, gy - bh + 8, 4, bh - 8, col);                       // buttresses
        x += bw + 26 + ((rng() * 40) | 0);
      } else { // ruined wall
        const bw = 24 + ((rng() * 30) | 0);
        for (let k = 0; k < bw; k += 3) p.rect(x + k, gy - 12 - ((rng() * 18) | 0), 3, 40, col);
        x += bw + 14;
      }
    }
    p.rect(0, gy, w, 6, col);
    for (let y2 = 0; y2 < 40; y2++) p.rect(0, h - 40 + y2, w, 1, `rgba(90,20,36,${y2 / 40 * 0.35})`);
  }, 21);
  // near: dead tree silhouettes and fence posts
  const near = mk(0.52, 200, '#12060c', (p, rng, col) => {
    const w = p.w, h = p.h, gy = h - 2;
    let x = 30 + rng() * 40;
    while (x < w - 20) {
      const nk = rng();
      if (nk < 0.55) {
        const th = 50 + rng() * 60, sx = x;
        p.line(sx, gy, sx + (rng() - 0.5) * 6, gy - th, col, 4);
        branch(p, sx, gy - th, -Math.PI / 2 - 0.4, 22 + rng() * 10, 3, 5, rng, col, col);
        branch(p, sx, gy - th * 0.6, -Math.PI / 2 + 0.8, 18, 2, 4, rng, col, col);
        branch(p, sx, gy - th * 0.7, -Math.PI / 2 - 1.1, 16, 2, 4, rng, col, col);
        x += 70 + rng() * 130;
      } else if (nk < 0.72) { // gibbet: post, arm, chain and a caged shape
        p.rect(x, gy - 70, 3, 72, col); p.rect(x, gy - 71, 26, 3, col); p.line(x + 2, gy - 52, x + 12, gy - 69, col, 2);
        p.rect(x + 22, gy - 68, 1, 8, col); p.ellipse(x + 22, gy - 52, 5, 9, col); p.rect(x + 18, gy - 61, 9, 1, '#1c0a12'); p.rect(x + 18, gy - 52, 9, 1, '#1c0a12');
        x += 120 + rng() * 120;
      } else if (nk < 0.86) { // leaning grave crosses
        for (let k = 0; k < 3; k++) { const cx0 = x + k * 14, ch = 22 + rng() * 14, ln = (rng() - 0.5) * 6; p.line(cx0, gy, cx0 + ln, gy - ch, col, 3); p.line(cx0 - 6 + ln, gy - ch + 7, cx0 + 6 + ln, gy - ch + 6, col, 3); }
        x += 110 + rng() * 100;
      } else { for (let k = 0; k < 6; k++) { p.rect(x + k * 9, gy - 16 - rng() * 6, 3, 22, col); } p.rect(x - 2, gy - 12, 56, 2, col); x += 90 + rng() * 80; }
    }
    p.rect(0, gy - 2, w, 4, col);
  }, 31);
  return { sky: buildSky(), layers: [far, mid, near] };
}

/** Tileable horizontal fog band (wraps) */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Snap a soft texture to 5 alpha steps with an ordered dither: reads as pixel-art mist, not a smooth gradient. */
function posterize(c, steps = 5) {
  try {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4 + 3, a = d[i] / 255;
      if (a <= 0) continue;
      d[i] = Math.round((Math.floor(a * steps + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / steps) * 255 * 1);
    }
    g.putImageData(im, 0, 0);
  } catch (e) { /* canvas readback blocked: keep the smooth texture */ }
  return c;
}

/** Tileable horizontal fog band (wraps). o: { n blobs, rx [min,span], ry [min,span], y0, ys } shape overrides. */
export function buildFog(seed, h = 70, alpha = 0.22, color = [150, 70, 80], o = {}) {
  const W = 512;
  const c = makeCanvas(W, h), g = c.getContext('2d');
  const rng = artRng(seed);
  const { n = 26, rx: [rx0, rxs] = [36, 70], ry: [ry0, rys] = [6, 14], y0 = 0.25, ys = 0.5 } = o;
  for (let i = 0; i < n; i++) {
    const x = rng() * W, y = h * y0 + rng() * h * ys, rx = rx0 + rng() * rxs, ry = ry0 + rng() * rys;
    for (const off of [-W, 0, W]) {
      const gr = g.createRadialGradient(x + off, y, 1, x + off, y, rx);
      gr.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},${alpha})`); gr.addColorStop(1, `rgba(${color[0]},${color[1]},${color[2]},0)`);
      g.save(); g.translate(x + off, y); g.scale(1, ry / rx); g.translate(-(x + off), -y); g.fillStyle = gr; g.beginPath(); g.arc(x + off, y, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  return posterize(c);
}

/** One free-floating wisp of mist (not tiled): two overlapping soft ellipses, dithered. Used for the slow foreground drifters. */
export function buildWisp(color, alpha) {
  const c = makeCanvas(256, 44), g = c.getContext('2d');
  for (const [x, y, rx, ry] of [[104, 22, 100, 15], [160, 24, 80, 11]]) {
    const gr = g.createRadialGradient(x, y, 1, x, y, rx);
    gr.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},${alpha})`); gr.addColorStop(1, `rgba(${color[0]},${color[1]},${color[2]},0)`);
    g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  return posterize(c);
}

export function buildVignette() {
  const c = makeCanvas(VIEW_W, VIEW_H), g = c.getContext('2d');
  const gr = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.62);
  gr.addColorStop(0, 'rgba(10,0,6,0)'); gr.addColorStop(0.7, 'rgba(14,0,8,0.28)'); gr.addColorStop(1, 'rgba(6,0,4,0.7)');
  g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
  return c;
}

export function glowSprite(color, r) {
  const c = makeCanvas(r * 2, r * 2), g = c.getContext('2d');
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, color); gr.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
  return c;
}
