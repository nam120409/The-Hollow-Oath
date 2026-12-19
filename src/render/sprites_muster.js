// THE WINTER MUSTER sprites (stage 5), all drawn from scratch with the Pix primitives (no recolours of other regions):
//   FROSTBOUND SOLDIER  - hunched, helm like a frozen cone, level spear, round shield frozen to the arm. Statues crack free (frozen / waking sets).
//   ICEBOUND EXECUTIONER - wide and low, bucket helm, shoulder-spikes of ice, a maul with an ice-block head; the maul sticks in the floor on recovery.
//   WINTER LONGBOW      - tall, thin, hooded; a recurve bow taller than he is. Aims level for an arrow, aims UP for an arrow rain.
//   THE STANDING MARSHAL - colossal, plumed greathelm, rimed plate, tattered tabard, halberd with a pennant; the Standard is raised for his spells.
// Frame functions (musterEnemyFrame, marshalFrame) return {key, idx} like every region. All sprites face RIGHT and are anchored bottom-centre.
import { Pix, outline, PAL, padBottom, rot90 } from './pix.js';

const INK = PAL.ink;
const mk = (W, H, fn) => { const p = new Pix(W, H); fn(p, W, H); outline(p.canvas, INK); return p.canvas; };
const polar = (x, y, deg, len) => { const a = deg * Math.PI / 180; return [x + Math.cos(a) * len, y + Math.sin(a) * len]; };
const sinw = (i, n) => Math.sin(i / n * Math.PI * 2);
const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));

const C = { iron: '#56647a', hi: '#a6b8cc', lo: '#27303f', deep: '#171c27', cloth: '#46556f', clothLo: '#2c3650', rag: '#6a3a48', ragLo: '#42222c', rime: '#d6e8f4', white: '#ffffff', ice: '#7ec0e8', iceLo: '#3a6a96', iceHi: '#c4ecff', eye: '#9ad8ff', skin: '#8e9aae', wood: '#5a4a3e', woodHi: '#8a745c', gold: '#a8894a' };
const lim = (p, x0, y0, x1, y1, w, c) => p.line(x0, y0, x1, y1, c, w);
const icicles = (p, x, y, n, step, len, rng = 0) => { for (let i = 0; i < n; i++) p.tri(x + i * step, y, x + i * step + 2, y, x + i * step + 1, y + len - ((i + rng) % 3), C.iceHi); };

// ======================================================================= FROSTBOUND SOLDIER
function drawSoldier(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, lean = o.lean ?? 0, cr = o.crouch ?? 0, bob = o.bob ?? 0, legs = o.legs ?? [[0, 0], [0, 0]], ice = o.ice ?? 0.25;
  const top = by - 28 + cr + bob;
  legs.forEach(([fx, lift], i) => { const hx = cx - 3 + i * 5; lim(p, hx, by - 12 + cr, hx + fx, by - lift - 2, 5, i ? C.iron : C.lo); p.rect(hx + fx - 3, by - lift - 2, 8, 3, C.deep); p.rect(hx + fx - 3, by - lift - 2, 8, 1, C.hi); });
  // tattered tabard + mail
  p.rect(cx - 7 + lean, top + 9, 14, 17, C.cloth); p.rect(cx - 7 + lean, top + 9, 14, 2, C.hi); p.rect(cx + 5 + lean, top + 9, 2, 17, C.clothLo);
  p.tri(cx - 6 + lean, top + 24, cx + 7 + lean, top + 24, cx + 1 + lean, top + 32 + (o.sway ?? 0), C.rag); p.px(cx - 2 + lean, top + 28, C.ragLo);
  p.rect(cx - 7 + lean, top + 20, 14, 2, C.lo); p.px(cx + lean, top + 21, C.gold);
  p.disc(cx - 7 + lean, top + 10, 3, C.iron); p.disc(cx + 7 + lean, top + 10, 3, C.iron); p.px(cx - 8 + lean, top + 8, C.hi);
  // frozen shield on the near arm
  const sx = cx - 9 + lean + (o.shield ?? 0), sy = top + 17;
  p.disc(sx, sy, 7, C.lo); p.disc(sx, sy, 6, C.iron); p.disc(sx, sy, 2, C.hi); p.px(sx - 3, sy - 3, C.rime); p.px(sx + 3, sy - 4, C.rime); icicles(p, sx - 5, sy + 5, 4, 3, 5);
  // conical helm, dead eyes, icicle beard
  const hx = cx + 1 + lean, hy = top + 3 + (o.bow ?? 0);
  p.rect(hx - 4, hy - 3, 9, 10, C.iron); p.tri(hx - 5, hy - 2, hx + 6, hy - 2, hx + 1, hy - 12, C.iron); p.tri(hx - 1, hy - 2, hx + 6, hy - 2, hx + 1, hy - 12, C.hi);
  p.rect(hx - 2, hy + 1, 7, 2, C.deep); p.px(hx + 3, hy + 1, o.glow ? C.white : C.eye); p.px(hx, hy + 1, C.eye);
  p.rect(hx - 3, hy + 6, 7, 1, C.lo); icicles(p, hx - 3, hy + 7, 4, 2, 5, 1);
  p.rect(hx - 4, hy - 3, 9, 1, C.rime);
  // spear (the silhouette: long, level, with a rimed pennant)
  const a = o.a ?? 0, g = o.grip ?? 0, sh = [cx + 5 + lean, top + 14], [gx, gy] = polar(sh[0], sh[1], a, 8 + g);
  lim(p, sh[0], sh[1], gx, gy, 3, C.skin);
  const [t0x, t0y] = polar(gx, gy, a + 180, 14 - g * 0.4), [t1x, t1y] = polar(gx, gy, a, 30 + g * 0.2);
  lim(p, t0x, t0y, t1x, t1y, 2, C.wood); p.line(t0x, t0y, t1x, t1y, C.woodHi, 1);
  const [tpx, tpy] = polar(t1x, t1y, a, 9), [n1x, n1y] = polar(t1x, t1y, a + 90, 3), [n2x, n2y] = polar(t1x, t1y, a - 90, 3);
  p.tri(n1x, n1y, n2x, n2y, tpx, tpy, C.hi); p.disc(t1x, t1y, 1, C.rime);
  const [fx2, fy2] = polar(t1x, t1y, a + 180, 5); lim(p, fx2, fy2, fx2 - 5, fy2 + 7 + (o.sway ?? 0), 2, C.rag);
  if (o.two) { const [g2x, g2y] = polar(sh[0], sh[1], a, 4); lim(p, cx - 4 + lean, top + 15, g2x, g2y + 1, 3, C.skin); }
  // rime crust over everything (the more `ice`, the more of him is ice)
  for (let i = 0; i < Math.round(ice * 14); i++) { const rx = cx - 8 + lean + ((i * 7) % 15), ry = top + 6 + ((i * 5) % 22); p.rect(rx, ry, 2, 1, C.rime); }
  if (ice > 0.5) { p.rect(cx - 8 + lean, top + 9, 16, 22, 'rgba(126,192,232,0.35)'); icicles(p, cx - 6 + lean, top + 30, 5, 3, 4); }
  if (o.crack) for (let i = 0; i < o.crack * 6; i++) p.line(cx - 6 + lean + i * 2, top + 6 + (i * 5) % 20, cx - 3 + lean + i * 2, top + 12 + (i * 3) % 18, C.white, 1);
}

function buildSoldier(bank) {
  const W = 160, H = 42, B = (list) => list.map((pose) => mk(W, H, (p) => drawSoldier(p, W, H, pose)));
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, a: -4 + (i % 2) * 2, sway: i % 2 })),
    walk: [0, 1, 2, 3, 4, 5].map((i) => ({ legs: [[sinw(i, 6) * 3, Math.max(0, sinw(i, 6) * 3)], [-sinw(i, 6) * 3, Math.max(0, -sinw(i, 6) * 3)]], bob: i % 3 === 0 ? 1 : 0, lean: 1, a: -3, sway: i % 2 })),
    windupThrust: [{ lean: -1, a: -2, grip: -8 }, { lean: -3, a: -3, grip: -14, crouch: 1 }, { lean: -4, a: -4, grip: -18, crouch: 1, glow: 1 }],
    attackThrust: [{ lean: 3, a: -2, grip: 6, crouch: 1 }, { lean: 5, a: -2, grip: 14, crouch: 2, legs: [[4, 0], [-3, 0]] }, { lean: 4, a: -2, grip: 12, crouch: 2 }],
    windupOverhead: [{ lean: -1, a: -60, two: 1, grip: -2 }, { lean: -3, a: -105, two: 1, crouch: 1 }, { lean: -4, a: -128, two: 1, crouch: 2, glow: 1 }],
    attackOverhead: [{ lean: 3, a: -60, two: 1, crouch: 1 }, { lean: 5, a: 20, two: 1, crouch: 3 }, { lean: 5, a: 52, two: 1, crouch: 3 }],
    recover: [{ lean: 3, a: 40, two: 1, crouch: 2 }, { lean: 1, a: 14, crouch: 1 }],
    hurt: [{ lean: -3, bob: 1, a: -10, ice: 0.1, crack: 1 }],
    stagger: [{ lean: -4, bob: 2, crouch: 3, a: 30, bow: 2, crack: 2 }, { lean: -5, bob: 3, crouch: 5, a: 40, bow: 3, crack: 3 }],
    frozen: [{ lean: 0, a: -6, ice: 1, bob: 0 }],
    waking: [{ ice: 0.9, crack: 2 }, { ice: 0.7, crack: 4, lean: -1 }, { ice: 0.4, crack: 6, lean: -2, bob: 1 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add('frostsoldier.' + name, B(list));
  const lying = mk(44, 36, (p) => drawSoldier(p, 44, 36, { lean: -4, bob: 3, a: 40, ice: 0.1, crack: 3 })), L = padBottom(rot90(lying, true), W, H);
  const shards = mk(W, H, (p) => { drawSoldier(p, W, H, { lean: -4, crouch: 12, a: 60, ice: 0, crack: 6 }); });
  bank.add('frostsoldier.dead', [mk(W, H, (p) => drawSoldier(p, W, H, { lean: -4, bob: 1, a: 20, ice: 0.1, crack: 3 })), mk(W, H, (p) => drawSoldier(p, W, H, { lean: -6, crouch: 6, a: 50, bow: 3, crack: 5, legs: [[-2, 0], [3, 0]] })), L, L]);
  void shards;
}

// ======================================================================= ICEBOUND EXECUTIONER
const EX = { plate: '#4a5870', plateHi: '#8ea4bc', plateLo: '#232b3a', chain: '#7a8aa0', hood: '#1c2230', ice: '#9fd6f2' };
function drawExecutioner(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, lean = o.lean ?? 0, cr = o.crouch ?? 0, bob = o.bob ?? 0, legs = o.legs ?? [[0, 0], [0, 0]];
  const top = by - 33 + cr + bob;
  legs.forEach(([fx, lift], i) => { const hx = cx - 5 + i * 9; lim(p, hx, by - 14 + cr, hx + fx, by - lift - 2, 7, i ? EX.plate : EX.plateLo); p.rect(hx + fx - 4, by - lift - 2, 11, 4, EX.hood); p.rect(hx + fx - 4, by - lift - 2, 11, 1, EX.plateHi); });
  p.rect(cx - 10 + lean, top + 10, 21, 20, EX.plate); p.rect(cx - 10 + lean, top + 10, 21, 2, EX.plateHi); p.rect(cx + 8 + lean, top + 10, 3, 20, EX.plateLo);   // cuirass
  p.rect(cx - 10 + lean, top + 24, 21, 3, EX.plateLo); p.rect(cx - 2 + lean, top + 24, 4, 3, C.gold);
  for (let i = 0; i < 4; i++) p.line(cx - 9 + lean + i * 5, top + 12, cx - 6 + lean + i * 5, top + 28, EX.chain, 1);   // chains wound round the chest
  p.tri(cx - 9 + lean, top + 27, cx + 10 + lean, top + 27, cx + 1 + lean, top + 36 + (o.sway ?? 0), C.ragLo);           // tattered apron
  // huge pauldrons with ice spikes
  for (const sx of [-1, 1]) { const px = cx + sx * 12 + lean; p.disc(px, top + 10, 6, EX.plate); p.disc(px, top + 9, 4, EX.plateHi); for (let k = 0; k < 3; k++) p.tri(px - 3 + k * 3, top + 5, px - 1 + k * 3, top + 5, px - 2 + k * 3 + sx, top - 3 - k % 2 * 3, EX.ice); }
  // bucket helm (eyeslit glow), hunched forward
  const hx = cx + 2 + lean + (o.bow ?? 0) * 0.5, hy = top + 3 + (o.bow ?? 0);
  p.rect(hx - 6, hy - 6, 13, 13, EX.plate); p.rect(hx - 6, hy - 6, 13, 2, EX.plateHi); p.rect(hx - 6, hy + 4, 13, 3, EX.plateLo);
  p.rect(hx - 3, hy - 1, 9, 2, EX.hood); p.px(hx + 3, hy - 1, o.glow ? C.white : C.eye); p.px(hx + 1, hy - 1, C.eye); p.rect(hx - 1, hy - 8, 3, 3, C.rime);
  icicles(p, hx - 5, hy + 7, 5, 3, 5, 2);
  // the maul: two-handed, ice-block head. angle a (deg), reach along it
  const a = o.a ?? 70, sh = [cx + 8 + lean, top + 14], [g1x, g1y] = polar(sh[0], sh[1], a, 6), [g2x, g2y] = polar(sh[0], sh[1], a, 14);
  lim(p, sh[0], sh[1], g1x, g1y, 5, EX.plate); lim(p, cx - 4 + lean, top + 16, g2x, g2y, 4, EX.plateLo);
  const [bx, by2] = polar(g1x, g1y, a + 180, 6), [hx2, hy2] = polar(g1x, g1y, a, 34);
  lim(p, bx, by2, hx2, hy2, 3, C.wood); p.line(bx, by2, hx2, hy2, C.woodHi, 1);
  const pa = a + 90, [p1x, p1y] = polar(hx2, hy2, pa, 10), [p2x, p2y] = polar(hx2, hy2, pa + 180, 10), [m1x, m1y] = polar(hx2, hy2, a, 7);
  p.line(p1x, p1y, p2x, p2y, EX.plateLo, 12); p.line(p1x + (m1x - hx2), p1y + (m1y - hy2), p2x + (m1x - hx2), p2y + (m1y - hy2), o.glow ? C.white : EX.ice, 5);
  p.line(p1x, p1y, p2x, p2y, EX.ice, 6); p.line(p1x, p1y, p2x, p2y, C.iceHi, 2);
  if (o.crack) for (let i = 0; i < o.crack * 5; i++) p.line(cx - 8 + lean + i * 3, top + 11 + (i * 5) % 14, cx - 6 + lean + i * 3, top + 20 + (i * 3) % 10, C.white, 1);
}
function buildExecutioner(bank) {
  const W = 136, H = 64, B = (list) => list.map((pose) => mk(W, H, (p) => drawExecutioner(p, W, H, pose)));
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, a: 74 + (i % 2) * 2, sway: i % 2 })),
    walk: [0, 1, 2, 3, 4, 5].map((i) => ({ legs: [[sinw(i, 6) * 3, Math.max(0, sinw(i, 6) * 2)], [-sinw(i, 6) * 3, Math.max(0, -sinw(i, 6) * 2)]], bob: i % 3 === 0 ? 1 : 0, lean: 2, a: 70, bow: 1 })),
    windupMaul: [{ lean: -1, a: 20, bow: 1 }, { lean: -3, a: -70, crouch: 1 }, { lean: -5, a: -118, crouch: 2, glow: 1 }],
    attackMaul: [{ lean: 3, a: -40, crouch: 2 }, { lean: 7, a: 40, crouch: 4, bow: 3 }, { lean: 8, a: 74, crouch: 5, bow: 4 }],
    recover: [{ lean: 9, a: 78, crouch: 5, bow: 5 }, { lean: 8, a: 78, crouch: 4, bow: 4 }],
    windupBackhand: [{ lean: -1, a: 120 }, { lean: -3, a: 160, crouch: 1 }, { lean: -4, a: 176, crouch: 1, glow: 1 }],
    attackBackhand: [{ lean: 4, a: 150, crouch: 1 }, { lean: 6, a: 70, crouch: 2 }, { lean: 5, a: 20, crouch: 2 }],
    hurt: [{ lean: -3, bob: 1, a: 76, crack: 1 }],
    stagger: [{ lean: -4, bob: 2, crouch: 3, a: 85, bow: 3, crack: 2 }, { lean: -5, bob: 3, crouch: 5, a: 88, bow: 4, crack: 3 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add('icebound.' + name, B(list));
  const lying = mk(52, 44, (p) => drawExecutioner(p, 52, 44, { lean: -4, bob: 3, a: 80, crack: 3 })), L = padBottom(rot90(lying, true), W, H);
  bank.add('icebound.dead', [mk(W, H, (p) => drawExecutioner(p, W, H, { lean: -4, bob: 1, a: 80, crack: 2 })), mk(W, H, (p) => drawExecutioner(p, W, H, { lean: -6, crouch: 8, a: 84, bow: 5, crack: 5, legs: [[-3, 0], [3, 0]] })), L, L]);
}

// ======================================================================= WINTER LONGBOW
function drawLongbow(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, lean = o.lean ?? 0, cr = o.crouch ?? 0, bob = o.bob ?? 0, legs = o.legs ?? [[0, 0], [0, 0]];
  const top = by - 27 + cr + bob;
  legs.forEach(([fx, lift], i) => { const hx = cx - 2 + i * 4; lim(p, hx, by - 11 + cr, hx + fx, by - lift - 2, 3, i ? C.iron : C.lo); p.rect(hx + fx - 2, by - lift - 2, 5, 2, C.deep); });
  // long hooded cloak
  p.tri(cx - 6 + lean, top + 10, cx + 6 + lean, top + 10, cx + lean - 1, by - 2 + (o.sway ?? 0), C.cloth); p.tri(cx - 6 + lean, top + 10, cx + lean, top + 10, cx + lean - 3, by - 2, C.clothLo);
  p.rect(cx - 5 + lean, top + 8, 11, 12, C.cloth); p.rect(cx + 3 + lean, top + 8, 3, 12, C.clothLo); p.rect(cx - 5 + lean, top + 8, 11, 1, C.hi);
  p.rect(cx - 5 + lean, top + 19, 11, 2, C.lo); p.rect(cx - 8 + lean, top + 10, 3, 9, C.wood); p.rect(cx - 8 + lean, top + 10, 1, 9, C.woodHi);   // quiver on the back
  for (let i = 0; i < 3; i++) p.px(cx - 8 + lean + i, top + 8, C.rime);
  const hx = cx + 1 + lean, hy = top + 3;
  p.tri(hx - 5, hy + 4, hx + 6, hy + 4, hx - 1, hy - 8, C.cloth); p.tri(hx - 1, hy + 4, hx + 6, hy + 4, hx - 1, hy - 8, C.clothLo);
  p.rect(hx - 1, hy - 1, 6, 5, C.deep); p.px(hx + 3, hy + 1, o.glow ? C.white : C.eye); p.px(hx + 1, hy + 1, C.eye); p.rect(hx - 4, hy + 4, 9, 1, C.rime);
  icicles(p, hx - 3, hy + 5, 3, 3, 4);
  // bow: a tall recurve held out front; `aim` angle (deg), `draw` 0..1 pulls the string back
  const a = o.a ?? 0, dr = o.draw ?? 0, sh = [cx + 4 + lean, top + 12], [bx, by2] = polar(sh[0], sh[1], a, 15), len = 17;
  const [t1x, t1y] = polar(bx, by2, a - 90, len), [t2x, t2y] = polar(bx, by2, a + 90, len), [tipx, tipy] = polar(bx, by2, a, 5);
  lim(p, sh[0], sh[1], bx, by2, 2, C.skin);
  p.line(t1x, t1y, bx + (tipx - bx) * 0.2, by2 + (tipy - by2) * 0.2, C.woodHi, 2); p.line(t2x, t2y, bx + (tipx - bx) * 0.2, by2 + (tipy - by2) * 0.2, C.woodHi, 2);
  p.px(t1x, t1y, C.rime); p.px(t2x, t2y, C.rime);
  const [nx, ny] = polar(bx, by2, a + 180, 3 + dr * 15);
  p.line(t1x, t1y, nx, ny, C.hi, 1); p.line(t2x, t2y, nx, ny, C.hi, 1);
  if (dr > 0.1 || o.nock) { const [ex, ey] = polar(nx, ny, a, 22); p.line(nx, ny, ex, ey, C.rime, 1); const [h1x, h1y] = polar(ex, ey, a, 3); p.tri(ex, ey - 1, ex, ey + 1, h1x, h1y, C.iceHi); lim(p, cx + 1 + lean, top + 13, nx, ny, 2, C.skin); }
}
function buildLongbow(bank) {
  const W = 72, H = 42, B = (list) => list.map((pose) => mk(W, H, (p) => drawLongbow(p, W, H, pose)));
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, a: -4, sway: i % 2 })),
    walk: [0, 1, 2, 3, 4, 5].map((i) => ({ legs: [[sinw(i, 6) * 3, Math.max(0, sinw(i, 6) * 3)], [-sinw(i, 6) * 3, Math.max(0, -sinw(i, 6) * 3)]], bob: i % 3 === 0 ? 1 : 0, a: -4, sway: i % 2 })),
    aim: [{ a: -2, draw: 0.3, nock: 1, lean: -1 }, { a: -2, draw: 0.7, nock: 1, lean: -2 }, { a: -2, draw: 1, nock: 1, lean: -3, glow: 1 }],
    aimUp: [{ a: -40, draw: 0.3, nock: 1, lean: -1 }, { a: -62, draw: 0.7, nock: 1, lean: -2, crouch: 1 }, { a: -72, draw: 1, nock: 1, lean: -4, crouch: 1, glow: 1 }],
    shoot: [{ a: -2, draw: 0, lean: 2 }],
    recover: [{ a: -2, lean: 1 }, { a: 8, lean: 0 }],
    hop: [{ lean: -4, a: -10, legs: [[-3, 5], [-4, 6]] }],
    hurt: [{ lean: -3, bob: 1, a: 4 }],
    stagger: [{ lean: -4, bob: 2, crouch: 3, a: 20 }, { lean: -5, bob: 3, crouch: 5, a: 30 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add('longbow.' + name, B(list));
  const lying = mk(38, 34, (p) => drawLongbow(p, 38, 34, { lean: -4, bob: 3, a: 40 })), L = padBottom(rot90(lying, true), W, H);
  bank.add('longbow.dead', [mk(W, H, (p) => drawLongbow(p, W, H, { lean: -4, a: 20 })), mk(W, H, (p) => drawLongbow(p, W, H, { lean: -6, crouch: 6, a: 40, legs: [[-2, 0], [3, 0]] })), L, L]);
}

export function musterEnemyFrame(e, time) {
  const t = e.type, st = e.state, atk = e.atk, pick = (name, idx) => ({ key: `${t}.${name}`, idx });
  const loop = (fps, n) => Math.floor(time * fps + e.bob) % n, moving = Math.abs(e.vx) > 8;
  if (st === 'dead') { const d = e.deadT; return pick('dead', d < 0.12 ? 0 : d < 0.32 ? 1 : d < 0.7 ? 2 : 3); }
  if (st === 'banked') return pick('frozen', 0);
  if (st === 'waking') return pick('waking', prog(e.stateT, e.def.wake, 3));
  if (st === 'stagger') return pick('stagger', Math.floor(time * 6) % 2);
  if (st === 'hurt') return pick('hurt', 0);
  if (t === 'frostsoldier') {
    const nm = atk && atk.name === 'overhead' ? 'Overhead' : 'Thrust';
    if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
    if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
    if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
  } else if (t === 'icebound') {
    const nm = atk && atk.name === 'backhand' ? 'Backhand' : 'Maul';
    if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
    if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
    if (st === 'recover') return atk && atk.name === 'maul' ? pick('recover', atk.t > atk.def.recover * 0.8 ? 1 : 0) : pick('attackBackhand', 2);
  } else {
    if (st === 'windup' && atk) return pick(e.mode === 'rain' ? 'aimUp' : 'aim', prog(atk.t, atk.def.windup, 3));
    if (st === 'attack') return pick('shoot', 0);
    if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    if (st === 'retreat') return pick('hop', 0);
  }
  return moving ? pick('walk', loop(t === 'icebound' ? 7 : 9, 6)) : pick('idle', Math.floor(time * 3.5 + e.bob) % 4);
}

// ======================================================================= THE STANDING MARSHAL
const M = { plate: '#5d6c84', hi: '#b4c6da', lo: '#29313f', deep: '#151a24', rime: '#dcecf6', ice: '#7ec0e8', iceHi: '#cdeeff', iceLo: '#3a6a96', tab: '#556178', tabLo: '#2f384c', rag: '#6e3c4a', ragLo: '#40222c', gold: '#b79a52', goldHi: '#e8d08a', haft: '#5a4a3e', haftHi: '#8a745c', steel: '#94a6bc' };
function drawMarshal(p, W, H, o = {}) {
  const ph = o.ph ?? 1, cx = Math.floor(W / 2), by = H - 1, lean = o.lean ?? 0, cr = o.crouch ?? 0, bob = o.bob ?? 0, legs = o.legs ?? [[0, 0], [0, 0]];
  const top = by - 74 + cr + bob, eye = ph === 3 ? '#ffffff' : '#9ad8ff';
  // standard planted behind him (raised for his spells)
  const std = o.std ?? 0;
  if (std > 0) {
    const sx = cx - 18 + lean, sy = top + 26 - std * 20;
    p.rect(sx, sy - 30, 3, 66, M.haft); p.rect(sx, sy - 30, 1, 66, M.haftHi);
    p.tri(sx - 3, sy - 32, sx + 6, sy - 32, sx + 1, sy - 42, M.gold);
    for (let i = 0; i < 24; i++) { const w = 22 - (i > 14 ? (i - 14) : 0) + Math.round(Math.sin(i * 0.7 + (o.flap ?? 0)) * 2); p.rect(sx + 3, sy - 28 + i, w, 1, i % 6 === 5 ? M.ragLo : M.rag); p.px(sx + 3 + w - 1, sy - 28 + i, M.deep); }
    p.disc(sx + 12, sy - 18, 3, M.gold); p.px(sx + 12, sy - 18, M.goldHi);
  }
  // cloak / tabard tails behind
  p.tri(cx - 14 + lean, top + 24, cx + 8 + lean, top + 24, cx - 22 + lean - (o.trail ?? 0), by - 2, M.ragLo); p.tri(cx - 12 + lean, top + 24, cx + 2 + lean, top + 24, cx - 16 + lean - (o.trail ?? 0), by - 6, M.rag);
  for (let i = 0; i < 5; i++) p.tri(cx - 22 + lean - (o.trail ?? 0) + i * 4, by - 4, cx - 20 + lean - (o.trail ?? 0) + i * 4, by - 4, cx - 21 + lean - (o.trail ?? 0) + i * 4, by + 1 - (i % 2), M.rag);
  // legs: greaves, heavy
  legs.forEach(([fx, lift], i) => { const hx = cx - 6 + i * 12; lim(p, hx, by - 34 + cr, hx + fx, by - lift - 4, 11, i ? M.plate : M.lo); p.rect(hx + fx - 7, by - lift - 5, 16, 6, M.deep); p.rect(hx + fx - 7, by - lift - 5, 16, 1, M.hi); p.rect(hx - 5, by - 24 + cr, 11, 5, M.plate); p.rect(hx - 5, by - 24 + cr, 11, 1, M.hi); });
  // tassets and cuirass
  p.rect(cx - 15 + lean, top + 34, 30, 9, M.tab); for (let i = 0; i < 5; i++) p.rect(cx - 14 + lean + i * 6, top + 34, 1, 9, M.tabLo);
  p.rect(cx - 16 + lean, top + 14, 32, 22, M.plate); p.rect(cx - 16 + lean, top + 14, 32, 2, M.hi); p.rect(cx + 12 + lean, top + 14, 4, 22, M.lo); p.rect(cx - 4 + lean, top + 16, 8, 16, M.hi); p.rect(cx - 1 + lean, top + 16, 2, 16, M.lo);
  p.rect(cx - 16 + lean, top + 30, 32, 3, M.lo); p.rect(cx - 3 + lean, top + 30, 6, 3, M.gold);
  p.disc(cx + lean, top + 23, 3, ph === 1 ? M.iceLo : M.ice);   // the sworn-name seal on his breastplate
  if (ph === 3) for (let i = 0; i < 6; i++) p.tri(cx - 14 + lean + i * 5, top + 16, cx - 12 + lean + i * 5, top + 16, cx - 13 + lean + i * 5, top + 8 - (i % 3) * 3, M.iceHi);   // ice sprouts through the plate
  // pauldrons: one huge, both iced
  for (const s of [-1, 1]) { const px = cx + s * 18 + lean; p.disc(px, top + 15, 9, M.plate); p.disc(px, top + 14, 6, M.hi); p.rect(px - 9, top + 20, 18, 3, M.lo); for (let k = 0; k < 4; k++) p.tri(px - 6 + k * 4, top + 8, px - 3 + k * 4, top + 8, px - 4 + k * 4 + s, top - 2 - (k % 2) * 4 - (ph === 3 ? 4 : 0), M.ice); }
  // off arm: clenched on the breast (or raising the standard)
  const ox = cx - 17 + lean, oy = top + 17;
  if (std > 0) { lim(p, ox, oy, ox - 6, oy - 10 - std * 8, 7, M.plate); p.disc(ox - 6, oy - 12 - std * 8, 4, M.lo); } else { lim(p, ox, oy, ox - 2, oy + 14, 7, M.plate); p.disc(ox - 2, oy + 16, 4, M.lo); }
  // greathelm: tall, with a visor slit, a frozen horsehair plume and a cracked brow
  const hx = cx + 1 + lean + (o.bow ?? 0) * 0.4, hy = top + 4 + (o.bow ?? 0);
  p.rect(hx - 8, hy - 10, 17, 21, M.plate); p.rect(hx - 8, hy - 10, 17, 3, M.hi); p.rect(hx + 5, hy - 10, 4, 21, M.lo); p.rect(hx - 8, hy + 6, 17, 5, M.lo);
  p.rect(hx - 4, hy - 1, 12, 3, M.deep); p.rect(hx + 1, hy - 1, 6, 2, eye); if (o.roar) p.rect(hx - 4, hy + 4, 12, 4, M.deep);
  p.rect(hx - 8, hy - 11, 17, 2, M.gold); p.rect(hx - 1, hy - 10, 3, 17, M.lo);
  for (let i = 0; i < 9; i++) { const sw = Math.sin(i * 0.8 + (o.flap ?? 0)) * 2; p.line(hx - 4 - i * 2 + sw, hy - 11 - i * 0.6, hx - 8 - i * 2.4 + sw, hy - 10 + i * 1.4, i % 2 ? M.rime : M.iceHi, 2); }   // plume streaming backward
  if (ph === 3) { for (let i = 0; i < 4; i++) p.line(hx - 6 + i * 4, hy - 9, hx - 3 + i * 3, hy + 4, M.iceHi, 1); p.tri(hx - 3, hy - 12, hx + 1, hy - 12, hx - 1, hy - 24, M.iceHi); p.tri(hx + 3, hy - 12, hx + 6, hy - 12, hx + 5, hy - 21, M.ice); }
  // halberd: haft, axe blade, spear tip, pennant. a = angle of the haft (deg, 0 = forward, -90 = up)
  const a = o.a ?? 40, g = o.grip ?? 0, sx = cx + 17 + lean, sy = top + 19, [gx, gy] = polar(sx, sy, a, 10 + g);
  lim(p, sx, sy, gx, gy, 7, M.plate); p.disc(gx, gy, 4, M.lo);
  const [bx, by2] = polar(gx, gy, a + 180, 22 - g * 0.3), [hx2, hy2] = polar(gx, gy, a, 56 + g * 0.3);
  lim(p, bx, by2, hx2, hy2, 4, M.haft); p.line(bx, by2, hx2, hy2, M.haftHi, 1);
  const [ex, ey] = polar(hx2, hy2, a, 4), [t1x, t1y] = polar(ex, ey, a + 90, 11), [t2x, t2y] = polar(ex, ey, a + 90, 3), [t3x, t3y] = polar(ex, ey, a - 90, 5);
  p.tri(ex, ey, t1x, t1y, t2x + Math.cos((a) * Math.PI / 180) * 12, t2y + Math.sin((a) * Math.PI / 180) * 12, M.steel); p.tri(ex, ey, t1x, t1y, t2x, t2y, M.hi);   // axe blade
  const [tpx, tpy] = polar(ex, ey, a, 17); p.tri(ex + (t3x - ex) * 0.5, ey + (t3y - ey) * 0.5, t2x, t2y, tpx, tpy, M.hi); p.px(tpx, tpy, M.white);
  const [px1, py1] = polar(hx2, hy2, a + 180, 6); lim(p, px1, py1, px1 - 9, py1 + 9 + Math.round(Math.sin((o.flap ?? 0) * 2) * 2), 3, M.rag); lim(p, px1 - 4, py1 + 4, px1 - 13, py1 + 10, 2, M.ragLo);
  if (o.glow) p.disc(hx2, hy2, 5, 'rgba(205,238,255,0.6)');
  if (o.crack) for (let i = 0; i < o.crack * 4; i++) p.line(cx - 12 + lean + i * 4, top + 16 + (i * 7) % 16, cx - 9 + lean + i * 4, top + 26 + (i * 3) % 9, M.white, 1);
}
function buildMarshal(bank) {
  const W = 256, H = 108;
  for (const [pre, ph] of [['ma', 1], ['ma3', 3]]) {
    const set = {
      idle: [0, 1].map((i) => ({ bob: i, a: 46 + i * 2, flap: i * 1.6 })),
      walk: [0, 1, 2, 3].map((i) => ({ legs: [[sinw(i, 4) * 5, Math.max(0, sinw(i, 4) * 4)], [-sinw(i, 4) * 5, Math.max(0, -sinw(i, 4) * 4)]], bob: i % 2, lean: 2, a: 48, flap: i * 1.2, trail: 3 })),
      thrustWind: [{ lean: -2, a: 8, grip: -20, flap: 1 }, { lean: -5, a: 4, grip: -30, crouch: 2, glow: 1, flap: 2 }],
      thrust: [{ lean: 6, a: -2, grip: 10, crouch: 3, legs: [[8, 0], [-6, 0]] }, { lean: 8, a: -2, grip: 20, crouch: 4, legs: [[10, 0], [-7, 0]], trail: 5 }],
      sweepWind: [{ lean: -3, a: 130, grip: -4, crouch: 2 }, { lean: -6, a: 158, grip: -6, crouch: 4, glow: 1 }],
      sweep: [{ lean: 6, a: 90, grip: 8, crouch: 5, legs: [[6, 0], [-5, 0]] }, { lean: 9, a: 30, grip: 14, crouch: 6, legs: [[8, 0], [-6, 0]], trail: 5 }],
      slamWind: [{ lean: -2, a: -70, grip: -4 }, { lean: -4, a: -118, grip: -6, crouch: 1, glow: 1 }],
      slam: [{ lean: 4, a: -30, crouch: 3 }, { lean: 8, a: 74, crouch: 6, grip: 4, bow: 4, legs: [[4, 0], [-3, 0]] }],
      standWind: [{ std: 0.6, a: 70, flap: 1, lean: -1 }, { std: 1, a: 74, flap: 2.4, lean: -2, glow: 1 }],
      stand: [{ std: 1, a: 78, flap: 4, crouch: 2, roar: 1 }],
      chargeWind: [{ lean: -4, a: 150, crouch: 4, std: 0.4, glow: 1 }, { lean: -7, a: 165, crouch: 7, std: 0.5, glow: 1, flap: 2 }],
      run: [{ lean: 12, a: 168, crouch: 6, legs: [[9, 0], [-6, 5]], trail: 9, flap: 0 }, { lean: 13, a: 172, crouch: 7, legs: [[-6, 5], [9, 0]], trail: 10, flap: 2 }],
      recover: [{ lean: 4, a: 60, crouch: 3 }],
      hurt: [{ lean: -3, bob: 1, a: 50, crack: 1 }],
      stagger: [{ lean: -6, bob: 3, crouch: 7, a: 80, bow: 4, roar: 1, crack: 2 }, { lean: -7, bob: 4, crouch: 10, a: 86, bow: 6, crack: 3 }],
      phase: [{ std: 1, a: -90, roar: 1, glow: 1, flap: 1 }, { std: 1, a: -100, roar: 1, glow: 1, flap: 3, bob: -1 }],
    };
    for (const [name, list] of Object.entries(set)) bank.add(`${pre}.${name}`, list.map((pose) => mk(W, H, (p) => drawMarshal(p, W, H, { ph, ...pose }))));
    const lying = mk(110, 84, (p) => drawMarshal(p, 110, 84, { ph, lean: -6, bob: 4, crouch: 9, a: 86, roar: 1, crack: 5 })), L = padBottom(rot90(lying, true), W, H);
    bank.add(`${pre}.dying`, [mk(W, H, (p) => drawMarshal(p, W, H, { ph, lean: -5, crouch: 5, bob: 2, a: 84, roar: 1, crack: 3 })), mk(W, H, (p) => drawMarshal(p, W, H, { ph, lean: -7, crouch: 14, bob: 4, a: 88, bow: 6, crack: 5, legs: [[-3, 0], [4, 0]] })), L, L]);
  }
  // the Standard: pickup + portal artwork share its look
  const std = (f) => { const p = new Pix(20, 26);
    p.rect(9, 2, 2, 22, M.haft); p.px(9, 2, M.haftHi); p.tri(7, 3, 13, 3, 10, -1, M.gold);
    for (let i = 0; i < 12; i++) { const w = 10 - (i > 7 ? i - 7 : 0) + (f % 2 ? 0 : (i % 3 === 0 ? 1 : 0)); p.rect(11, 4 + i, w, 1, i % 5 === 4 ? M.ragLo : M.rag); }
    p.disc(15, 8, 2, M.gold); p.px(15, 8, M.goldHi); p.px(5 + (f % 2), 20, M.iceHi); p.px(14, 22 - (f % 3), M.rime);
    outline(p.canvas, INK); return p.canvas; };
  bank.add('pick.standard', [0, 1, 2, 3].map(std));
}

export function marshalFrame(b, time) {
  const pre = b.phase === 3 ? 'ma3' : 'ma', m = b.move, atk = b.atk, st = b.state, pick = (name, idx) => ({ key: `${pre}.${name}`, idx });
  switch (st) {
    case 'dormant': return pick('idle', Math.floor(time * 1.5) % 2);
    case 'intro': return b.stateT > 1.3 ? pick('stand', 0) : pick('idle', Math.floor(time * 2) % 2);
    case 'phase': return pick('phase', Math.floor(time * 8) % 2);
    case 'stagger': return pick('stagger', Math.floor(time * 5) % 2);
    case 'dying': return pick('dying', Math.min(3, Math.floor(b.dyingT / 1.1)));
    case 'dead': return pick('dying', 3);
    case 'windup':
      if (m) { const nm = m.name === 'charge' ? 'chargeWind' : 'standWind', w = b.def.attacks[m.name].windup * b.windMul; return pick(nm, prog(m.t, w, 2)); }
      if (atk) return pick((atk.name === 'thrust' ? 'thrust' : atk.name === 'sweep' ? 'sweep' : 'slam') + 'Wind', prog(atk.t, atk.def.windup, 2));
      return pick('idle', 0);
    case 'attack':
      if (m) return m.phase === 'run' ? pick('run', Math.floor(time * 12) % 2) : pick('stand', 0);
      if (atk) return pick(atk.name, prog(atk.t, atk.def.active, 2));
      return pick('idle', 0);
    case 'recover':
      if (m) return m.name === 'charge' ? pick('recover', 0) : pick('stand', 0);
      if (atk && atk.name !== 'parried') return pick(atk.name === 'slam' ? 'slam' : 'recover', 1);
      return pick('recover', 0);
    default: return Math.abs(b.vx) > 8 ? pick('walk', Math.floor(time * 6) % 4) : pick('idle', Math.floor(time * 1.5) % 2);
  }
}

export function buildMuster(bank) {
  buildSoldier(bank); buildExecutioner(bank); buildLongbow(bank); buildMarshal(bank);
}
