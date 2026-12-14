// The Ashen Foundry (Stage 03 in play order): forge-palette variants of the Sanctuary enemy bodies (Forgehand = Warden build,
// Slagbrute = Mourner build, both re-coloured to soot, iron and ember) and THE CROWNSMITH, a new hulking hammer-wielder drawn from scratch.
import { Pix, outline, PAL, padBottom, rot90 } from './pix.js';
import { sanctuaryEnemyFrame } from './sprites_sanctuary.js';

const INK = PAL.ink;
const mk = (W, H, fn) => { const p = new Pix(W, H); fn(p, W, H); outline(p.canvas, INK); return p.canvas; };
const polar = (x, y, deg, len) => { const a = deg * Math.PI / 180; return [x + Math.cos(a) * len, y + Math.sin(a) * len]; };
const sinw = (i, n) => Math.sin(i / n * Math.PI * 2);
const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---- forge palette remap: luminance -> soot / rust / ember ramp (alpha untouched)
const RAMP = [[0, [8, 5, 6]], [0.18, [34, 20, 18]], [0.38, [74, 38, 28]], [0.6, [140, 68, 34]], [0.82, [226, 136, 52]], [1, [255, 226, 150]]];
export function forgeMap(r, g, b) {
  let l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  l = Math.min(1, Math.pow(l, 0.9) * 0.92);
  for (let i = 1; i < RAMP.length; i++) if (l <= RAMP[i][0]) {
    const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i], k = (l - t0) / (t1 - t0);
    return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
  }
  return RAMP[RAMP.length - 1][1];
}
export function recolor(src, fn = forgeMap) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const [r, gg, b] = fn(d[i], d[i + 1], d[i + 2]); d[i] = r; d[i + 1] = gg; d[i + 2] = b; }
  g.putImageData(im, 0, 0);
  return c;
}
/** Recolour every canvas reachable from an art object (tileset, parallax layers, decor) in place. */
export function recolorDeep(o, seen = new Set()) {
  if (!o || typeof o !== 'object' || seen.has(o)) return o;
  seen.add(o);
  if (typeof HTMLCanvasElement !== 'undefined' && o instanceof HTMLCanvasElement) { const r = recolor(o); const g = o.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(r, 0, 0); g.globalCompositeOperation = 'source-over'; return o; }
  for (const k of Object.keys(o)) if (typeof o[k] === 'object') recolorDeep(o[k], seen);
  return o;
}

// ======================================================================= THE CROWNSMITH
const SM = { iron: '#4c4852', hi: '#85808f', lo: '#26232c', soot: '#5c4a44', sootHi: '#826a5e', sootLo: '#32261f', apron: '#6a4128', apronLo: '#3c2416', ember: '#ff7a2a', hot: '#ffd070', white: '#fff4c8', crown: '#d29a32', crownHi: '#ffe08a', glow: '#c8421a' };
function drawSmith(p, W, H, o = {}) {
  const ph2 = !!o.ph2, cx = Math.floor(W / 2) - 6, by = H - 1, bob = o.bob ?? 0, lean = o.lean ?? 0, cr = o.crouch ?? 0, bow = o.bow ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]], heat = o.heat ?? (ph2 ? 0.8 : 0.35);
  const top = by - 56 + cr + bob;
  // legs
  legs.forEach(([fx, lift], i) => { const hx = cx - 6 + i * 11; p.line(hx, by - 24 + cr, hx + fx, by - lift, SM.iron, 8); p.rect(hx + fx - 4, by - lift - 2, 10, 3, SM.lo); p.rect(hx + fx - 4, by - lift - 2, 10, 1, SM.hi); });
  // apron (burnt away in phase 2) and belt
  if (!ph2) { p.tri(cx - 11, by - 27 + cr, cx + 11, by - 27 + cr, cx + lean * 0.4, by - 4, SM.apron); p.tri(cx - 11, by - 27 + cr, cx - 1, by - 27 + cr, cx + lean * 0.4 - 1, by - 5, SM.apronLo); for (let i = 0; i < 3; i++) p.px(cx - 4 + i * 4, by - 14 + i % 2, SM.apronLo); }
  else { for (let i = 0; i < 4; i++) p.line(cx - 8 + i * 5, by - 27 + cr, cx - 9 + i * 5, by - 14 + (i % 2) * 4, SM.apronLo, 2); }
  // torso: massive, sooty, forge-glow in the chest
  p.rect(cx - 13 + lean, top + 8, 26, 24, SM.soot); p.rect(cx - 13 + lean, top + 8, 26, 2, SM.sootHi); p.rect(cx + 11 + lean, top + 8, 2, 24, SM.sootLo);
  p.rect(cx - 6 + lean, top + 13, 12, 12, SM.glow); p.rect(cx - 4 + lean, top + 15, 8, 8, heat > 0.5 ? SM.hot : SM.ember); p.rect(cx - 2 + lean, top + 17, 4, 4, heat > 0.5 ? SM.white : SM.hot);
  if (ph2) for (let i = 0; i < 4; i++) { p.line(cx - 12 + lean + i * 7, top + 10, cx - 9 + lean + i * 6, top + 30, SM.ember, 1); }
  p.rect(cx - 13 + lean, top + 30, 26, 3, SM.lo); p.rect(cx - 2 + lean, top + 30, 4, 3, SM.crown);                    // belt + buckle
  // pauldrons
  p.disc(cx - 14 + lean, top + 9, 5, SM.iron); p.disc(cx + 14 + lean, top + 9, 5, SM.iron); p.px(cx - 16 + lean, top + 6, SM.hi); p.px(cx + 12 + lean, top + 6, SM.hi); p.rect(cx - 19 + lean, top + 12, 11, 1, SM.lo);
  // head: sooty skull with a crown cast straight onto it
  const hx = cx + lean + 1, hy = top + 1 + bow;
  p.disc(hx, hy, 7, SM.soot); p.px(hx - 3, hy - 4, SM.sootHi); p.rect(hx - 6, hy - 8, 13, 3, SM.crown); p.rect(hx - 6, hy - 8, 13, 1, SM.crownHi);
  for (let i = 0; i < 4; i++) p.rect(hx - 6 + i * 4, hy - 12 + (i % 2), 2, 4, i % 2 ? SM.crownHi : SM.crown);
  p.rect(hx + 1, hy - 1, 5, 2, ph2 ? SM.white : SM.ember); p.rect(hx - 4, hy + 4, 9, 3, SM.sootLo);                       // eye slit and jaw soot
  if (o.roar) { p.rect(hx - 1, hy + 3, 6, 3, '#1a0d0a'); p.px(hx, hy + 3, SM.hot); }
  // off arm: braced against the body / balled fist
  const sx2 = cx - 13 + lean, sy2 = top + 12;
  p.line(sx2, sy2, sx2 - 4 + (o.off ?? 0), sy2 + 16, SM.soot, 6); p.disc(sx2 - 4 + (o.off ?? 0), sy2 + 17, 4, SM.sootLo);
  // hammer arm + hammer (the whole silhouette hangs on this)
  const a = o.a ?? 60, sx = cx + 14 + lean, sy = top + 12;
  const [gx, gy] = polar(sx, sy, a, 13);
  p.line(sx, sy, gx, gy, SM.soot, 6); p.disc(gx, gy, 4, SM.sootLo);
  const [bx, by2] = polar(gx, gy, a + 180, 6), [hx2, hy2] = polar(gx, gy, a, 30);
  p.line(bx, by2, hx2, hy2, '#5a3a22', 3);
  const pa = a + 90, [p1x, p1y] = polar(hx2, hy2, pa, 8), [p2x, p2y] = polar(hx2, hy2, pa + 180, 8);
  p.line(p1x, p1y, p2x, p2y, o.hot ? SM.ember : SM.iron, 10);
  const [q1x, q1y] = polar(hx2, hy2, a, 5); p.line(q1x + (p1x - hx2) * 0.9, q1y + (p1y - hy2) * 0.9, q1x + (p2x - hx2) * 0.9, q1y + (p2y - hy2) * 0.9, o.hot ? SM.hot : SM.hi, 2);
  if (o.hot) p.disc(hx2, hy2, 3, SM.white);
}
const SP = (o) => ({ ...o });
function buildSmith(bank) {
  const W = 104, H = 76;
  for (const [pre, ph2] of [['sm', false], ['sm2', true]]) {
    const hot = ph2 ? 1 : 0;
    const d = (p, w, h, pose) => drawSmith(p, w, h, { ph2, ...pose });
    const set = {
      idle: [0, 1, 2, 3].map((i) => SP({ bob: i === 2 ? 1 : 0, a: 62 + (i % 2) * 3 })),
      walk: [0, 1, 2, 3, 4, 5].map((i) => SP({ legs: [[sinw(i, 6) * 3, Math.max(0, sinw(i, 6) * 3)], [-sinw(i, 6) * 3, Math.max(0, -sinw(i, 6) * 3)]], bob: i % 3 === 0 ? 1 : 0, a: 64 })),
      hammerWind: [{ lean: -1, a: -40 }, { lean: -3, a: -120, crouch: 1 }, { lean: -5, a: -158, crouch: 2, hot: hot }],
      hammer: [{ lean: 3, a: -40, hot }, { lean: 6, a: 40, crouch: 2, hot: 1 }, { lean: 6, a: 78, crouch: 3, hot: 1 }],
      rushWind: [{ lean: -2, a: 150, crouch: 2 }, { lean: -4, a: 165, crouch: 3 }, { lean: -5, a: 172, crouch: 4, heat: 1 }],
      rush: [{ lean: 8, a: 168, crouch: 2, legs: [[6, 0], [-4, 3]], heat: 1 }, { lean: 9, a: 172, crouch: 3, legs: [[-5, 3], [6, 0]], heat: 1 }, { lean: 7, a: 160, crouch: 2, heat: 1 }],
      quenchWind: [{ lean: -1, a: -70 }, { lean: -2, a: -105, crouch: 1 }, { lean: -3, a: -130, crouch: 2, hot: 1 }],
      quench: [{ lean: 4, a: 60, crouch: 3, hot: 1 }, { lean: 3, a: 80, crouch: 4, hot: 1 }],
      cinderWind: [{ a: -80, off: -2 }, { a: -110, off: -4, roar: 1 }, { a: -125, off: -5, roar: 1, heat: 1 }],
      cinder: [{ a: -135, roar: 1, heat: 1, hot: 1 }, { a: -120, roar: 1, heat: 1, hot: 1 }],
      recover: [{ lean: 4, a: 76, crouch: 2 }, { lean: 2, a: 70, crouch: 1 }],
      hurt: [{ lean: -3, bob: 1, a: 50 }],
      stagger: [{ lean: -4, bob: 2, crouch: 3, a: 82, bow: 2, roar: 1 }, { lean: -5, bob: 3, crouch: 5, a: 88, bow: 3 }],
      phase: [{ a: -100, roar: 1, heat: 1, hot: 1, bob: -1 }, { a: -130, roar: 1, heat: 1, hot: 1, bob: 1 }],
    };
    for (const [name, list] of Object.entries(set)) bank.add(`${pre}.${name}`, list.map((pose) => mk(W, H, (p) => d(p, W, H, pose))));
    const lying = mk(60, 52, (p) => d(p, 60, 52, { lean: -4, bob: 3, a: 80, roar: 1 })), L = padBottom(rot90(lying, true), W, H);
    bank.add(`${pre}.dying`, [mk(W, H, (p) => d(p, W, H, { lean: -4, crouch: 3, bob: 2, a: 84, roar: 1 })), mk(W, H, (p) => d(p, W, H, { lean: -6, crouch: 8, bob: 4, a: 88, bow: 3, legs: [[-3, 0], [3, 0]] })), L, L]);
  }
}

export function smithFrame(b, time) {
  const pre = b.phase >= 2 ? 'sm2' : 'sm', m = b.move, atk = b.atk, st = b.state, pick = (name, idx) => ({ key: `${pre}.${name}`, idx });
  switch (st) {
    case 'dormant': return pick('idle', 0);
    case 'intro': return b.stateT > 1.3 ? pick('cinder', Math.floor(time * 6) % 2) : pick('idle', Math.floor(time * 3) % 4);
    case 'phase': return pick('phase', Math.floor(time * 8) % 2);
    case 'stagger': return pick('stagger', Math.floor(time * 5) % 2);
    case 'dying': return pick('dying', Math.min(3, Math.floor(b.dyingT / 0.95)));
    case 'dead': return pick('dying', 3);
    case 'windup':
      if (m) return pick(m.name === 'quench' ? 'quenchWind' : 'cinderWind', prog(m.t, b.def.attacks[m.name].windup * (b.phase >= 2 ? 0.85 : 1), 3));
      return pick((atk && atk.name === 'rush' ? 'rush' : 'hammer') + 'Wind', atk ? prog(atk.t, atk.def.windup, 3) : 0);
    case 'attack':
      if (m) return pick(m.name === 'quench' ? 'quench' : 'cinder', m.t < 0.15 ? 0 : 1);
      return pick(atk && atk.name === 'rush' ? 'rush' : 'hammer', atk ? prog(atk.t, atk.def.active, 3) : 1);
    case 'recover':
      if (m) return pick(m.name === 'quench' ? 'quench' : 'cinder', 1);
      return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    default: return Math.abs(b.vx) > 8 ? pick('walk', Math.floor(time * 7) % 6) : pick('idle', Math.floor(time * 3) % 4);
  }
}

// ======================================================================= forge-recoloured enemy bodies
const CLONES = { forgehand: 'warden', slagbrute: 'mourner' };
export function buildFoundry(bank) {
  for (const [nu, old] of Object.entries(CLONES)) {
    for (const [key, list] of [...bank.sets.entries()]) if (key.startsWith(old + '.')) bank.add(nu + key.slice(old.length), list.map((c) => recolor(c)));
  }
  buildSmith(bank);
  const npc = (look, cloak, hi, trim, prop) => bank.add('npc.' + look, [0, 1].map((f) => mk(22, 34, (p) => {
    const cx = 11, by = 33, b = f;
    p.tri(cx - 7, by, cx + 7, by, cx, by - 24 + b, cloak); p.tri(cx - 7, by, cx - 1, by, cx - 1, by - 24 + b, hi);
    p.rect(cx - 6, by - 1, 12, 1, trim);
    p.disc(cx, by - 26 + b, 5, cloak); p.rect(cx - 2, by - 26 + b, 4, 3, '#1a1210'); p.px(cx - 1, by - 25 + b, '#ffcf7a'); p.px(cx + 1, by - 25 + b, '#ffcf7a');
    p.rect(cx - 5, by - 31 + b, 10, 2, hi);
    if (prop === 'shovel') { p.line(cx + 7, by - 4, cx + 9, by - 28 + b, '#5a3a22', 2); p.rect(cx + 7, by - 5, 5, 4, '#8a8498'); }
    if (prop === 'hammer') { p.line(cx + 7, by - 6, cx + 8, by - 22 + b, '#5a3a22', 2); p.rect(cx + 5, by - 26 + b, 7, 5, '#4c4852'); }
    if (prop === 'lamp') { p.line(cx + 7, by - 12, cx + 7, by - 22 + b, '#5a3a22', 1); p.disc(cx + 7, by - 12, 2, '#ffd070'); }
  })));
  npc('gravedigger', '#4a4658', '#6e6a82', '#2a2638', 'shovel');
  npc('apprentice', '#5a3a26', '#8a5a38', '#2a1a10', 'hammer');
  npc('hermit', '#3a4a4a', '#5a7070', '#1c2828', 'lamp');
  npc('pilgrim', '#6a6272', '#9a92a6', '#34303c', 'lamp');
  bank.add('pick.vessel', [0, 1, 2, 3].map((f) => { const p = new Pix(16, 18);
    p.rect(6, 1, 4, 3, '#8a8498'); p.disc(8, 11, 6, '#1c3a5a'); p.disc(8, 11, 5, '#3a78b8'); p.rect(5, 8, 2, 5, '#9ad8ff'); p.px(11 + (f % 2), 14, '#d8f4ff');
    p.rect(6, 6 + (f % 2), 4, 1, '#d8f4ff'); outline(p.canvas, INK); return p.canvas; }));
  bank.add('pick.smithEmber', [0, 1, 2, 3].map((f) => { const p = new Pix(18, 18);
    p.disc(9, 10, 6, '#5a1608'); p.disc(9, 10, 4, '#d2501c'); p.disc(9, 10, 2, f % 2 ? '#fff0b0' : '#ffd070');
    for (let i = 0; i < 4; i++) p.px(9 + Math.sin(f * 1.3 + i * 1.7) * 6, 3 - ((f + i) % 3) * 2 + 4, i % 2 ? '#ffb04a' : '#ff7a2a');
    outline(p.canvas, INK); return p.canvas; }));
}
export function foundryEnemyFrame(e, time) {
  const base = CLONES[e.type] || 'warden';
  const proxy = Object.create(e, { type: { value: base } });
  const r = sanctuaryEnemyFrame(proxy, time);
  return { key: e.type + r.key.slice(base.length), idx: r.idx };
}
void cap;
