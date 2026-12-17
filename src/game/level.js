// Builds a TileMap and entity spawn lists from stage JSON.
import { TileMap, TT, THEME } from './collision.js';
import { TILE } from '../core/util.js';

const CHIP = { 1: '#3c2f26', 2: '#3a3945', 3: '#4a4658', 5: '#6e4a38', 6: '#2e2230', 7: '#54424e', 8: '#8a8498', 9: '#26222e', 10: '#9db4c8', 11: '#4a5668', 12: '#3a2620', 13: '#6a3a24' };   // debris colour per wall theme

/** Most common solid theme touching a rect: a secret wall borrows it so it is built from the same stone as its surroundings. */
function surroundTheme(tm, x, y, w, h) {
  const n = {};
  const add = (i, j) => { if (i < 0 || j < 0 || i >= tm.w || j >= tm.h || tm.t[j * tm.w + i] !== TT.SOLID) return; const th = tm.theme[j * tm.w + i]; if (th) n[th] = (n[th] || 0) + 1; };
  for (let i = x; i < x + w; i++) { add(i, y - 1); add(i, y + h); }
  for (let j = y; j < y + h; j++) { add(x - 1, j); add(x + w, j); }
  let best = THEME.brick, c = 0;
  for (const k in n) if (n[k] > c) { c = n[k]; best = +k; }
  return best === 4 ? 1 : best;
}

export function buildLevel(data) {
  const tm = new TileMap(data.width, data.height);
  for (const s of data.solids) {
    const [x, y, w, h] = s.r;
    tm.fillRect(x, y, w, h, TT.SOLID, THEME[s.theme] || THEME.earth);
  }
  for (const s of data.oneway || []) {
    const [x, y, w] = s.r;
    tm.fillRect(x, y, w, 1, TT.ONEWAY, THEME[s.theme] || THEME.wood);
  }
  for (const hz of data.hazards || []) {
    const [x, y, w, h] = hz.r;
    if (w > 0 && h > 0) tm.fillRect(x, y, w, h, hz.type === 'fire' ? TT.FIRE : TT.SPIKES, 0);
  }
  const breakables = (data.breakables || []).map((b) => {
    const [x, y, w, h] = b.r;
    const secret = !!b.secret, th = secret ? surroundTheme(tm, x, y, w, h) : THEME.brick;
    tm.fillRect(x, y, w, h, TT.BREAKABLE, th);
    return { id: b.id, x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, tiles: [x, y, w, h], hp: b.hp, maxHp: b.hp, broken: false, shake: 0, secret, revealed: false, chip: CHIP[th] || '#6e4a38' };
  });
  const secretIdx = new Set();   // tile indices drawn as plain wall until broken
  for (const b of breakables) if (b.secret) { const [x, y, w, h] = b.tiles; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) secretIdx.add(j * tm.w + i); }
  const gate = data.gate
    ? { id: data.gate.id, tiles: data.gate.r, closed: false, anim: 0 }
    : null;
  const miniGate = data.miniGate ? { id: data.miniGate.id, tiles: data.miniGate.r, closed: false, anim: 0 } : null;
  const px = (t) => t * TILE;
  return {
    data, tm, breakables, gate, miniGate, secretIdx,
    width: data.width * TILE, height: data.height * TILE,
    start: { x: px(data.playerStart.x) + 3, y: px(data.playerStart.y) - 24 },
    checkpoints: data.checkpoints.map((c, i) => ({ ...c, index: i, px: px(c.x) + 8, py: px(c.y), lit: false, litT: 0 })),
    pickups: (data.pickups || []).map((p) => ({ ...p, px: px(p.x) + 8, py: px(p.y) })),
    prompts: data.prompts || [],
    lore: data.lore || [],
    decor: data.decor || [],
  };
}

export function setGate(level, closed) {
  if (!level.gate) return;
  const [x, y, w, h] = level.gate.tiles;
  level.gate.closed = closed;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) level.tm.set(i, j, closed ? TT.GATE : TT.EMPTY, THEME.brick);
}

export function setMiniGate(level, closed) {
  const g = level.miniGate; if (!g) return;
  const [x, y, w, h] = g.tiles;
  g.closed = closed;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) level.tm.set(i, j, closed ? TT.GATE : TT.EMPTY, THEME.brick);
}

export function breakWall(level, br) {
  if (br.broken) return;
  br.broken = true;
  const [x, y, w, h] = br.tiles;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) level.tm.set(i, j, TT.EMPTY);
}

/** ASCII dump for design review (tools/ascii-level.mjs). */
export function levelToAscii(level, x0 = 0, x1 = level.data.width) {
  const ch = { [TT.EMPTY]: '.', [TT.SOLID]: '#', [TT.ONEWAY]: '=', [TT.SPIKES]: '^', [TT.FIRE]: 'f', [TT.BREAKABLE]: 'B', [TT.GATE]: 'G' };
  const rows = [];
  for (let y = 0; y < level.tm.h; y++) {
    let s = '';
    for (let x = x0; x < x1; x++) s += ch[level.tm.get(x, y)] ?? '?';
    rows.push(s);
  }
  return rows.join('\n');
}
