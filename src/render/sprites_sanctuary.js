// Stage 03 (THE LAST SANCTUARY) procedural sprites: Sanctum Warden, Weeping Mourner, Echo Chorister, THE HOLLOW KING (three phases),
// plus the Oathbreaker's crown pickup and the shard / crown / seal projectiles. Same technique as sprites_hollow: Pix primitives + outline.
// Palette family: ivory and bone, tarnished gold, black basalt, ghost-violet. Each role keeps its own accent
// (warden = gold + violet slit, mourner = grey stone + dark tears, chorister = pale glass + lavender, king = gold -> violet void -> white-crimson fire).
import { Pix, outline, PAL, makeCanvas, rot90, padBottom, artRng } from './pix.js';

const INK = PAL.ink;
const mk = (W, H, fn) => { const p = new Pix(W, H); fn(p, W, H); outline(p.canvas, INK); return p.canvas; };
const polar = (p, x, y, deg, len, c, th = 1) => { const a = deg * Math.PI / 180, x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len; p.line(x, y, x1, y1, c, th); return [x1, y1]; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const sinw = (i, n) => Math.sin(i / n * Math.PI * 2);
const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));

/** Build a frame list from poses; the string 'LYING' makes a collapsed corpse by rotating the last standing pose. */
function frames(W, H, draw, list, lyingPose, FW = 40, FH = 34) {
  let lying = null;
  return list.map((pose) => {
    if (pose !== 'LYING') return mk(W, H, (p) => draw(p, W, H, pose));
    if (!lying) { const c = mk(FW, FH, (p) => draw(p, FW, FH, lyingPose)); lying = padBottom(rot90(c, true), W, H); }
    return lying;
  });
}
const walkLegs = (i, amp = 3, n = 6) => { const s = sinw(i, n); return [[s * amp, Math.max(0, s * 2)], [-s * amp, Math.max(0, -s * 2)]]; };

// ======================================================================= SANCTUM WARDEN (ivory halberdier)
const WD = { plate: '#d6cdb8', hi: '#f1ead8', lo: '#9a917c', deep: '#4f4a3c', gold: '#b8892a', goldHi: '#e6c25a', tab: '#3b3354', tabLo: '#241f36', cape: '#5a5070', eye: '#c9a8ff', shaft: '#4a3a2c', steel: '#cfcbd8', steelLo: '#7a7788' };
function halberd(p, gx, gy, a, len, back) {
  const r = a * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), nx = -uy, ny = ux;
  const x0 = gx - ux * back, y0 = gy - uy * back, x1 = gx + ux * len, y1 = gy + uy * len;
  p.line(x0, y0, x1, y1, WD.shaft, 2);
  p.line(x0, y0, x1, y1, '#6a5240', 1);
  p.disc(x0, y0, 1, WD.gold);
  for (const k of [0.3, 0.64]) p.rect(x0 + (x1 - x0) * k - 1, y0 + (y1 - y0) * k - 1, 2, 2, WD.gold);
  p.tri(x1 - nx * 1.5, y1 - ny * 1.5, x1 + nx * 1.5, y1 + ny * 1.5, x1 + ux * 7, y1 + uy * 7, WD.steel);                         // spear point
  p.tri(x1 - ux * 9, y1 - uy * 9, x1 - ux * 1, y1 - uy * 1, x1 - ux * 2 + nx * 8, y1 - uy * 2 + ny * 8, WD.steelLo);              // axe blade
  p.tri(x1 - ux * 8, y1 - uy * 8, x1 - ux * 1, y1 - uy * 1, x1 - ux * 3 + nx * 5, y1 - uy * 3 + ny * 5, WD.steel);
  p.line(x1 - ux * 1, y1 - uy * 1, x1 - ux * 2 + nx * 8, y1 - uy * 2 + ny * 8, '#ffffff', 1);
  p.tri(x1 - ux * 6, y1 - uy * 6, x1 - ux * 3, y1 - uy * 3, x1 - ux * 5 - nx * 5, y1 - uy * 5 - ny * 5, WD.steelLo);              // back spike
  p.rect(x1 - ux * 9 - 1, y1 - uy * 9 - 1, 2, 2, WD.gold);
}
function drawWarden(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, bob = o.bob ?? 0, lean = o.lean ?? 0, crouch = o.crouch ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]], g = o.g || { x: 6, y: -22, a: -84, len: 24, back: 16 };
  // short violet-grey cape behind
  p.tri(cx - 3 + lean, by - 33 + bob + crouch, cx - 15, by - 7, cx - 1, by - 8, WD.cape);
  legs.forEach(([fx, lift], i) => { const hx = cx - 3 + i * 5; p.line(hx, by - 13 + crouch, hx + fx, by - lift, WD.lo, 3); p.rect(hx + fx - 1, by - lift - 1, 5, 2, WD.deep); });
  // tabard: dark violet with gold trim, pointed hem
  p.rect(cx - 5 + lean * 0.4, by - 22 + bob + crouch, 11, 10, WD.tab); p.tri(cx - 5 + lean * 0.4, by - 12 + bob + crouch, cx + 6 + lean * 0.4, by - 12 + bob + crouch, cx + 0.5 + lean * 0.4, by - 5 + crouch, WD.tabLo);
  p.rect(cx + lean * 0.4, by - 22 + bob + crouch, 1, 12, WD.gold); p.rect(cx - 5 + lean * 0.4, by - 22 + bob + crouch, 11, 1, WD.gold); p.px(cx + lean * 0.4, by - 8 + crouch, WD.goldHi);
  // cuirass
  p.rect(cx - 5 + lean, by - 33 + bob + crouch, 11, 12, WD.plate); p.rect(cx - 5 + lean, by - 33 + bob + crouch, 11, 1, WD.hi); p.rect(cx + 5 + lean, by - 33 + bob + crouch, 1, 12, WD.lo);
  p.rect(cx - 5 + lean, by - 23 + bob + crouch, 11, 1, WD.gold); p.px(cx + lean, by - 28 + bob + crouch, WD.goldHi);
  for (const sx of [-6, 6]) { p.disc(cx + sx + lean, by - 32 + bob + crouch, 3, WD.plate); p.px(cx + sx + lean - 1, by - 33 + bob + crouch, WD.hi); }
  // great helm: narrow slit with a ghost-violet glint, gold crest and a plume
  const hx = cx + lean + 0.5, hy = by - 38 + bob + crouch;
  p.rect(hx - 3, hy - 3, 7, 8, WD.plate); p.rect(hx - 3, hy - 3, 7, 1, WD.hi); p.rect(hx + 3, hy - 3, 1, 8, WD.lo);
  p.rect(hx, hy, 4, 1, INK); p.px(hx + 2, hy, WD.eye); p.rect(hx - 3, hy - 3, 7, 1, WD.gold);
  p.tri(hx - 2, hy - 3, hx + 3, hy - 3, hx - 5 - (o.plume ?? 0), hy - 8, WD.cape); p.px(hx - 1, hy - 4, WD.goldHi);
  // arms to the halberd
  const gx = cx + g.x + lean, gy = by + g.y + bob + crouch, r = g.a * Math.PI / 180;
  p.line(cx + 4 + lean, by - 31 + bob + crouch, gx, gy, WD.plate, 2);
  p.line(cx - 4 + lean, by - 31 + bob + crouch, gx - Math.cos(r) * 7, gy - Math.sin(r) * 7, WD.lo, 2);
  halberd(p, gx, gy, g.a, g.len, g.back ?? 14);
  p.disc(gx, gy, 1, WD.hi);
}
const GW = (x, y, a, len = 30, back = 14) => ({ x, y, a, len, back });
function buildWarden(bank) {
  const W = 112, H = 56;
  const walk = [0, 1, 2, 3, 4, 5].map((i) => ({ legs: walkLegs(i, 3), bob: i % 3 === 0 ? 1 : 0, g: GW(6, -22, -84 + sinw(i, 6) * 2, 24, 16) }));
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, g: GW(6, -22, -84 - (i % 2) * 2, 24, 16) })),
    walk,
    windupThrust: [{ lean: -1, g: GW(2, -22, -40, 30) }, { lean: -2, g: GW(-3, -21, -14, 34) }, { lean: -3, crouch: 1, g: GW(-7, -20, -2, 36, 12) }],
    attackThrust: [{ lean: 3, g: GW(6, -20, 0, 34) }, { lean: 5, g: GW(12, -20, 0, 34) }, { lean: 4, g: GW(9, -20, 1, 34) }],
    windupSweep: [{ lean: -1, g: GW(-2, -28, -130, 30, 12) }, { lean: -2, g: GW(-6, -30, -155, 32, 12) }, { lean: -3, crouch: 1, g: GW(-8, -30, -170, 34, 12) }],
    attackSweep: [{ lean: 1, g: GW(4, -24, -40, 34, 12) }, { lean: 4, crouch: 2, g: GW(10, -14, 8, 36, 12) }, { lean: 4, crouch: 2, g: GW(12, -13, 12, 36, 12) }],
    recover: [{ lean: 2, g: GW(10, -18, 6, 34) }, { lean: 1, g: GW(8, -20, -50, 30) }],
    hurt: [{ lean: -2, bob: 1, g: GW(4, -20, -70, 26) }],
    stagger: [{ lean: -3, bob: 2, g: GW(2, -16, -30, 26) }, { lean: -3, bob: 3, crouch: 2, g: GW(2, -12, -10, 26) }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`warden.${name}`, frames(W, H, drawWarden, list, null));
  const L = { lean: -4, bob: 3, g: GW(0, -18, -90, 24, 16) };
  bank.add('warden.dead', frames(W, H, drawWarden, [{ lean: -3, bob: 2, g: GW(4, -20, -70, 26) }, { lean: -4, bob: 5, legs: [[-2, 0], [-3, 0]], g: GW(0, -14, -80, 24, 16) }, 'LYING', 'LYING'], L, 36, 56));
}

// ======================================================================= WEEPING MOURNER (stone statue that walks)
const MN = { stone: '#9c98aa', hi: '#c8c4d6', lo: '#625e72', deep: '#383546', crack: '#1c1a26', tear: '#3a3a78', tearHi: '#8a8ae8', moss: '#4a5a4a' };
function drawMourner(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1 + (o.sink ?? 0), bob = o.bob ?? 0, lean = o.lean ?? 0, bow = o.bow ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]];
  const h1 = o.clasp ? { x: 2, y: -27 } : (o.h1 || { x: 7, y: -13 }), h2 = o.clasp ? { x: -1, y: -26 } : (o.h2 || { x: -5, y: -13 });
  // legs: heavy blocks
  legs.forEach(([fx, lift], i) => { const hx = cx - 4 + i * 8; p.line(hx, by - 14, hx + fx, by - lift, MN.lo, 6); p.rect(hx + fx - 3, by - lift - 1, 7, 2, MN.deep); });
  // shroud skirt (stone drapery)
  p.tri(cx - 10, by - 1, cx + 10, by - 1, cx + lean * 0.5, by - 25 + bob, MN.stone);
  p.tri(cx - 10, by - 1, cx - 2, by - 1, cx + lean * 0.5 - 1, by - 25 + bob, MN.lo);
  for (let i = 0; i < 4; i++) p.line(cx - 7 + i * 4, by - 2, cx - 3 + i, by - 18 + bob, MN.deep, 1);
  // torso
  p.rect(cx - 7 + lean, by - 37 + bob, 15, 15, MN.stone); p.rect(cx - 7 + lean, by - 37 + bob, 15, 1, MN.hi); p.rect(cx + 7 + lean, by - 37 + bob, 1, 15, MN.lo);
  p.rect(cx - 7 + lean, by - 24 + bob, 15, 1, MN.deep);
  p.disc(cx - 8 + lean, by - 35 + bob, 3, MN.stone); p.disc(cx + 8 + lean, by - 35 + bob, 3, MN.stone); p.px(cx - 9 + lean, by - 37 + bob, MN.hi);
  // rear arm (darker), then the veiled head, then the front arm
  const sxB = cx - 7 + lean, syB = by - 34 + bob;
  p.line(sxB, syB, cx + h2.x, by + h2.y, MN.lo, 4); p.disc(cx + h2.x, by + h2.y, 3, MN.lo);
  const hx = cx + lean + 1, hy = by - 42 + bob + bow;
  p.disc(hx, hy, 5, MN.stone); p.px(hx - 3, hy - 3, MN.hi); p.px(hx - 2, hy - 4, MN.hi);
  p.rect(hx - 4, hy - 5, 9, 1, MN.hi);                                                       // circlet
  p.tri(hx - 6, hy - 2, hx + 6, hy - 2, hx + 0.5, hy + 10, MN.hi); p.tri(hx - 6, hy - 2, hx, hy - 2, hx - 2, hy + 10, MN.stone);   // stone veil
  p.rect(hx - 3, hy - 1, 7, 2, MN.deep);                                                     // shadowed brow
  for (const tx of [hx - 2, hx + 2]) { p.px(tx, hy + 1, MN.tearHi); for (let k = 2; k < 9; k++) p.px(tx, hy + k, k % 3 === 2 ? MN.tearHi : MN.tear); }   // weeping trails
  const sxF = cx + 7 + lean;
  p.line(sxF, syB, cx + h1.x, by + h1.y, MN.stone, 4); p.line(sxF, syB - 1, cx + h1.x, by + h1.y - 1, MN.hi, 1);
  p.disc(cx + h1.x, by + h1.y, 3, MN.stone); p.px(cx + h1.x - 1, by + h1.y - 1, MN.hi);
  if (o.clasp) p.disc(cx + 1, by - 27, 3, MN.stone);
  const cracks = [[cx - 2, by - 36, cx + 1, by - 29], [cx + 1, by - 29, cx - 1, by - 24], [cx + 4, by - 34, cx + 5, by - 27], [cx - 6, by - 21, cx - 3, by - 14], [cx + 3, by - 20, cx + 6, by - 11]];
  for (let i = 0; i < Math.min(cracks.length, o.cracks ?? 0); i++) p.line(cracks[i][0] + lean, cracks[i][1] + bob, cracks[i][2] + lean, cracks[i][3] + bob, MN.crack, 1);
  if (o.sh !== undefined) { const gl = [[cx - 4, by - 33], [cx + 5, by - 30], [cx - 5, by - 20]][o.sh % 3]; p.px(gl[0] + lean, gl[1] + bob, '#ffffff'); }
  if (o.trail) for (let i = 1; i <= o.trail; i++) p.px(cx + h1.x + 4 + i * 2, by + h1.y + (i % 2), i % 2 ? MN.hi : MN.stone);
}
function mournerRubble(p, W, H) {
  const cx = Math.floor(W / 2), by = H - 1;
  p.tri(cx - 17, by, cx + 17, by, cx - 2, by - 13, MN.lo); p.tri(cx - 12, by, cx + 14, by, cx + 2, by - 10, MN.stone);
  p.disc(cx - 11, by - 3, 4, MN.stone); p.disc(cx + 12, by - 2, 3, MN.hi); p.disc(cx + 2, by - 11, 3, MN.stone); p.disc(cx - 4, by - 8, 2, MN.hi);
  p.rect(cx - 19, by - 1, 38, 1, MN.tear); p.px(cx - 6, by - 1, MN.tearHi); p.px(cx + 9, by - 1, MN.tearHi);
  p.line(cx + 13, by - 4, cx + 23, by - 2, MN.stone, 3); p.disc(cx + 24, by - 2, 2, MN.stone);                // a hand
  p.tri(cx - 14, by - 4, cx - 5, by - 4, cx - 9, by - 12, MN.hi);                                          // a veil shard
  for (const [x, y] of [[cx - 8, by - 6], [cx + 6, by - 7], [cx, by - 3]]) p.px(x, y, MN.crack);
}
function buildMourner(bank) {
  const W = 64, H = 52, d = (p, w, h, o) => drawMourner(p, w, h, o);
  const walk = [0, 1, 2, 3, 4, 5].map((i) => { const s = sinw(i, 6); return { legs: walkLegs(i, 2), bob: i % 3 === 0 ? 1 : 0, h1: { x: 7 + s * 2, y: -13 }, h2: { x: -5 - s * 2, y: -13 } }; });
  const set = {
    statue: [{ clasp: true, bow: 2, cracks: 1, sh: 0 }, { clasp: true, bow: 2, cracks: 1, sh: 1 }],
    wake: [{ clasp: true, bow: 1, cracks: 2, sh: 2 }, { bow: 0, cracks: 3, h1: { x: 7, y: -21 }, h2: { x: -6, y: -21 } }, { bow: 0, bob: -1, cracks: 3, h1: { x: 9, y: -14 }, h2: { x: -5, y: -13 } }],
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, cracks: 2, h1: { x: 7, y: -13 + (i % 2) }, h2: { x: -5, y: -13 - (i % 2) } })),
    walk,
    windupSlam: [{ lean: -1, cracks: 2, h1: { x: 4, y: -32 }, h2: { x: 0, y: -31 } }, { lean: -2, bob: -1, cracks: 2, h1: { x: 2, y: -42 }, h2: { x: -2, y: -41 } }, { lean: -3, bob: -2, cracks: 3, h1: { x: 1, y: -48 }, h2: { x: -3, y: -47 } }],
    attackSlam: [{ lean: 3, bob: 1, cracks: 3, h1: { x: 14, y: -10 }, h2: { x: 10, y: -12 } }, { lean: 4, bob: 2, cracks: 3, h1: { x: 19, y: -3 }, h2: { x: 15, y: -5 } }, { lean: 4, bob: 2, cracks: 4, h1: { x: 18, y: -4 }, h2: { x: 14, y: -6 } }],
    windupBackhand: [{ lean: -1, cracks: 2, h1: { x: -10, y: -24 }, h2: { x: -2, y: -14 } }, { lean: -2, cracks: 2, h1: { x: -15, y: -27 }, h2: { x: -3, y: -14 } }, { lean: -3, cracks: 3, h1: { x: -18, y: -28 }, h2: { x: -3, y: -15 } }],
    attackBackhand: [{ lean: 2, cracks: 3, h1: { x: 8, y: -27 }, h2: { x: -3, y: -14 }, trail: 2 }, { lean: 4, cracks: 3, h1: { x: 20, y: -25 }, h2: { x: -2, y: -14 }, trail: 3 }, { lean: 3, cracks: 3, h1: { x: 17, y: -22 }, h2: { x: -3, y: -14 } }],
    recover: [{ lean: 3, cracks: 3, h1: { x: 14, y: -16 }, h2: { x: 6, y: -14 } }, { lean: 1, bob: 1, cracks: 3, h1: { x: 9, y: -14 } }],
    hurt: [{ lean: -2, bow: 2, cracks: 3 }],
    stagger: [{ lean: -3, bow: 3, bob: 1, cracks: 4, h1: { x: 5, y: -10 } }, { lean: -3, bow: 4, bob: 2, cracks: 4, h1: { x: 4, y: -8 }, h2: { x: -5, y: -9 } }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`mourner.${name}`, list.map((o) => mk(W, H, (p) => d(p, W, H, o))));
  bank.add('mourner.dead', [
    mk(W, H, (p) => d(p, W, H, { lean: -2, bow: 2, cracks: 4, h1: { x: 6, y: -12 } })),
    mk(W, H, (p) => d(p, W, H, { lean: -3, bow: 4, cracks: 5, sink: 5, h1: { x: 5, y: -8 }, h2: { x: -6, y: -9 } })),
    mk(W, H, (p) => d(p, W, H, { lean: -4, bow: 6, cracks: 5, sink: 14, h1: { x: 4, y: -6 }, h2: { x: -6, y: -7 } })),
    mk(W, H, mournerRubble),
  ]);
}

// ======================================================================= ECHO CHORISTER (floating glass-crowned singer)
const CH = { robe: '#e3dcf2', robeMid: '#a898cc', robeLo: '#5e5088', deep: '#2c2448', glass: '#c8f0ff', glassHi: '#ffffff', glassLo: '#7ab8e0', face: '#f2ecf8', mouth: '#150c24', glow: '#bfe0ff', tear: '#8a7ad0' };
function drawChorister(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, bob = o.bob ?? 0, lean = o.lean ?? 0, sway = o.sway ?? 0;
  const hl = o.hl || { x: -8, y: -14 }, hr = o.hr || { x: 8, y: -14 };
  // hem wisps trailing below the robe: no legs
  for (let i = 0; i < 4; i++) { const x = cx - 7 + i * 5; p.tri(x - 2, by - 12 + bob, x + 3, by - 12 + bob, x + 0.5 + Math.sin(i * 1.7 + sway) * 2, by - (i % 2 ? 0 : 3), i % 2 ? CH.robeMid : CH.robe); }
  for (let r = 0; r < 18; r++) {
    const y = by - 8 - r + bob, hw = Math.round(4 + (17 - r) * 0.28), xc = cx + lean * (r / 17) + (r < 6 ? Math.sin(sway + r) * 0.6 : 0);
    p.rect(xc - hw, y, hw * 2, 1, r % 5 === 4 ? CH.robeLo : r % 2 ? CH.robe : CH.robeMid);
    p.px(xc - hw, y, CH.robe); p.px(xc + hw - 1, y, CH.robeLo);
  }
  p.rect(cx - 4 + lean, by - 18 + bob, 9, 1, CH.glassLo); p.px(cx + lean, by - 18 + bob, CH.glassHi);                    // glass-bead sash
  // arms: wide sleeves
  const hlx = cx + hl.x, hly = by + hl.y + bob, hrx = cx + hr.x, hry = by + hr.y + bob;
  p.line(cx - 4 + lean, by - 24 + bob, hlx, hly, CH.robeMid, 3); p.line(cx + 4 + lean, by - 24 + bob, hrx, hry, CH.robe, 3);
  p.px(hlx, hly, CH.face); p.px(hrx, hry, CH.face);
  // head: closed weeping eyes, open mouth
  const hx = cx + lean + 0.5, hy = by - 30 + bob, m = o.mouth ?? 1;
  p.disc(hx, hy, 4, CH.face); p.rect(hx - 3, hy - 1, 2, 1, CH.robeLo); p.rect(hx + 1, hy - 1, 2, 1, CH.robeLo);
  p.px(hx - 3, hy + 1, CH.tear); p.px(hx + 2, hy + 1, CH.tear); p.px(hx - 3, hy + 2, CH.tear);
  p.rect(hx - 1, hy + 1, 3, 1 + m, CH.mouth);
  // crown of glass shards
  for (let i = 0; i < 5; i++) { const x = hx - 5 + i * 2.5, h = 5 + (i % 2 ? 3 : 0) + (i === 2 ? 3 : 0), tx = x + (i - 2) * 0.7; p.tri(x - 1, hy - 3, x + 1, hy - 3, tx, hy - 3 - h, i % 2 ? CH.glass : CH.glassLo); p.px(tx, hy - 3 - h, CH.glassHi); }
  // spell effects
  if (o.orb) { p.disc(hrx + 2, hry, 1 + o.orb, CH.glowLo || CH.glassLo); p.disc(hrx + 2, hry, Math.max(1, o.orb - 0.5), CH.glass); p.px(hrx + 2, hry, CH.glassHi); }
  if (o.orbs) for (const [ox, oy] of [[hlx, hly], [hrx, hry]]) { p.disc(ox, oy - 2, 2, CH.glassLo); p.disc(ox, oy - 2, 1, CH.glassHi); }
  if (o.fan) for (const a of [-24, 0, 24]) { const L = 4 + o.fan * 3, [sx, sy] = [hrx + 3, hry]; const [ex, ey] = polar(p, sx, sy, a, L, CH.glassLo, 1); p.tri(ex - 1, ey - 1, ex + 1, ey + 1, ex + Math.cos(a * Math.PI / 180) * 3, ey + Math.sin(a * Math.PI / 180) * 3, CH.glassHi); }
  if (o.rays) for (const [ox, oy, d] of [[hlx, hly, -1], [hrx, hry, 1]]) for (let k = 0; k < o.rays; k++) p.line(ox, oy, ox + d * (4 + k * 3), oy + 8 + k * 4, k ? CH.glassLo : CH.glass, 1);
}
function buildChorister(bank) {
  const W = 64, H = 52;
  const d = (p, w, h, o) => drawChorister(p, w, h, o);
  const idle = [0, 1, 2, 3].map((i) => ({ bob: -Math.round(1 + sinw(i, 4)), sway: i, mouth: 1 }));
  const walk = [0, 1, 2, 3, 4, 5].map((i) => ({ bob: -Math.round(1 + sinw(i, 6)), lean: Math.round(sinw(i, 6) * 1.2), sway: i, mouth: 1 }));
  const set = {
    idle, walk,
    windupOrb: [{ hr: { x: 9, y: -18 }, orb: 1, mouth: 1, bob: -1 }, { hr: { x: 11, y: -20 }, orb: 2, mouth: 2, bob: -1 }, { hr: { x: 13, y: -22 }, orb: 3, mouth: 3, lean: -1, bob: -2 }],
    attackOrb: [{ hr: { x: 15, y: -22 }, fan: 1, mouth: 3, lean: 2, bob: -1 }, { hr: { x: 17, y: -22 }, fan: 2, mouth: 3, lean: 3, bob: -1 }, { hr: { x: 15, y: -21 }, fan: 3, mouth: 2, lean: 2 }],
    windupPillars: [{ hl: { x: -9, y: -22 }, hr: { x: 9, y: -22 }, mouth: 2, bob: -1 }, { hl: { x: -10, y: -30 }, hr: { x: 10, y: -30 }, mouth: 2, sway: 1, bob: -2 }, { hl: { x: -9, y: -38 }, hr: { x: 9, y: -38 }, mouth: 3, orbs: true, bob: -2 }],
    attackPillars: [{ hl: { x: -8, y: -40 }, hr: { x: 8, y: -40 }, rays: 1, mouth: 3, orbs: true, bob: -2 }, { hl: { x: -8, y: -40 }, hr: { x: 8, y: -40 }, rays: 2, mouth: 3, orbs: true, bob: -2 }, { hl: { x: -8, y: -38 }, hr: { x: 8, y: -38 }, rays: 3, mouth: 2, bob: -1 }],
    recover: [{ hl: { x: -7, y: -16 }, hr: { x: 7, y: -16 }, mouth: 1 }, { mouth: 0 }],
    hurt: [{ lean: -2, mouth: 3, bob: 1 }],
    stagger: [{ lean: -3, mouth: 3, bob: 1, hl: { x: -6, y: -10 }, hr: { x: 6, y: -10 } }, { lean: -3, mouth: 2, bob: 2, hl: { x: -6, y: -8 }, hr: { x: 6, y: -8 } }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`chorister.${name}`, list.map((o) => mk(W, H, (p) => d(p, W, H, o))));
  // dissolving death: the figure frays away from the hem upward into rising glass motes
  const rng = artRng(5511);
  bank.add('chorister.dead', [0.12, 0.42, 0.72, 0.94].map((dis, i) => mk(W, H, (p) => {
    d(p, W, H, { mouth: 3, lean: -2 - i, bob: i, sway: i * 2, hl: { x: -7, y: -12 }, hr: { x: 7, y: -12 } });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rng() < dis * (0.35 + 0.9 * (y / H))) p.g.clearRect(x, y, 1, 1);
    for (let k = 0; k < 6 + i * 2; k++) p.px(14 + rng() * 36, 10 + rng() * 34 - i * 3, k % 3 ? CH.glass : CH.glassHi);
  })));
}

// ======================================================================= pickups + projectiles
function diamond(p, x, y, len, wid, deg, c1, c2) {
  const a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  p.tri(x - ux * len, y - uy * len, x + ux * len, y + uy * len, x + nx * wid, y + ny * wid, c1);
  p.tri(x - ux * len, y - uy * len, x + ux * len, y + uy * len, x - nx * wid, y - ny * wid, c2);
}
function buildSanctuaryMisc(bank) {
  // the Oathbreaker's crown: the final boss reward, a gold circlet with a violet gem and a turning glint
  bank.add('pick.crown', [0, 1, 2, 3].map((f) => { const p = new Pix(18, 18);
    p.disc(9, 11, 7, '#7a5a1e'); p.disc(9, 11, 5, '#150c24');
    p.rect(2, 9, 14, 5, '#c9a24a'); p.rect(2, 9, 14, 1, '#f2dc92'); p.rect(2, 13, 14, 1, '#7a5a1e');
    for (let i = 0; i < 5; i++) { const x = 2 + i * 3; p.tri(x, 9, x + 3, 9, x + 1.5, 3 + (i % 2 ? 1 : 0) + (i === 2 ? -1 : 0), '#c9a24a'); p.px(x + 1, 4 + (i % 2), '#fff1b0'); }
    p.px(9, 11, '#b79cff'); p.px(8, 11, '#e0c8ff'); p.px(10, 11, '#7a4fe0');
    const gx = 3 + f * 4; p.px(gx, 9, '#ffffff'); p.px(gx, 10, '#fff1b0'); if (f % 2) p.px(gx + 1, 9, '#fff1b0');
    outline(p.canvas); return p.canvas; }));
  // pale glass shard of the Chorister
  bank.add('proj.shardW', [0, 1, 2].map((f) => { const p = new Pix(10, 10);
    diamond(p, 5, 5, 4.4, 1.8, f * 28 - 10, '#f4eeff', '#9a84e0'); p.px(5, 5, '#ffffff');
    return p.canvas; }));
  // spinning broken crown (parryable gold)
  bank.add('proj.crownK', [11, 7, 3, 7].map((w, f) => { const p = new Pix(14, 14), x0 = 7 - w / 2;
    p.rect(x0, 8, w, 3, '#c9a24a'); p.rect(x0, 8, w, 1, '#f2dc92'); p.rect(x0, 10, w, 1, '#7a5a1e');
    for (let i = 0; i < 3; i++) { const sx = x0 + (i + 0.5) * (w / 3); if (i === 2) p.rect(sx - 0.5, 6, 1, 2, '#7a5a1e'); else p.tri(sx - Math.max(1, w / 7), 8, sx + Math.max(1, w / 7), 8, sx, 3 + i, '#e6c25a'); }
    p.px(7 + (f - 1) * 1, 8, '#ffffff'); if (w > 6) p.px(x0 + 1, 9, '#b79cff');
    return p.canvas; }));
  // violet-crimson seal orb with a dark core
  bank.add('proj.sealK', [0, 1, 2].map((f) => { const p = new Pix(12, 12);
    p.disc(6, 6, 5, '#3a1060'); p.disc(6, 6, 4, '#7a3ae0'); p.disc(6, 6, 3, '#a8142a'); p.disc(6, 6, 2, '#0a0414');
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + f * 0.7; p.px(6 + Math.cos(a) * 5, 6 + Math.sin(a) * 5, '#ff7a6a'); p.px(6 + Math.cos(a) * 4, 6 + Math.sin(a) * 4, '#ffd0c0'); }
    p.px(5, 5, '#e0c8ff');
    return p.canvas; }));
}

// ======================================================================= THE HOLLOW KING
const KP = {
  1: { plate: '#33303f', hi: '#555066', lo: '#1c1a24', deep: '#0f0e15', gold: '#c9a24a', goldHi: '#f2dc92', goldLo: '#7a5c1e', mantle: '#d9d0ba', mantleLo: '#a59c86', mantleDeep: '#5e5746', glow: '#b79cff', blade: '#8d8aa0', bladeLo: '#4a485a' },
  2: { plate: '#2e2b3a', hi: '#4d4960', lo: '#181620', deep: '#0c0b12', gold: '#c9a24a', goldHi: '#f2dc92', goldLo: '#7a5c1e', mantle: '#b8ad96', mantleLo: '#7a7260', mantleDeep: '#443e32', glow: '#c8a8ff', blade: '#8d8aa0', bladeLo: '#4a485a', void: '#150826', voidHi: '#e0c8ff' },
  3: { plate: '#d8cfbd', hi: '#efe7d6', lo: '#4a4438', deep: '#2a2620', gold: '#d8c8b0', goldHi: '#ffffff', goldLo: '#8a7a68', bone: '#d8cfbd', boneLo: '#8e8574', boneDeep: '#4a4438', flame: ['#6a0a1a', '#c01c30', '#ff7a6a', '#ffd0c0', '#ffffff'], chain: '#a19eb0', chainLo: '#545262', glow: '#ffd0c0', blade: '#fff0e8', bladeLo: '#ffb0a0' },
};
const TH = { base: '#2a2733', hi: '#47435a', lo: '#16141c' };
const TAU = Math.PI * 2;

function kingCrownSmall(p, x, y, P) {
  p.rect(x - 3, y, 7, 2, P.gold); p.rect(x - 3, y, 7, 1, P.goldHi);
  for (let i = 0; i < 3; i++) p.tri(x - 3 + i * 3, y, x - 1 + i * 3, y, x - 2 + i * 3, y - 3 - (i === 1 ? 1 : 0), P.gold);
  p.px(x, y - 4, P.goldHi);
}
/** Head: great helm and a seven-spike crown (five broken) / cracked helm and a violet void / skull with a crown of white fire. */
function drawKingHead(p, hx, hy, phase, o, P) {
  if (phase === 3) {
    p.disc(hx, hy, 6, P.bone); p.rect(hx - 4, hy - 2, 3, 3, INK); p.rect(hx + 1, hy - 2, 3, 3, INK); p.px(hx - 3, hy - 1, P.flame[4]); p.px(hx + 2, hy - 1, P.flame[4]);
    p.px(hx - 3, hy - 2, P.flame[2]); p.px(hx + 2, hy - 2, P.flame[2]); p.px(hx, hy + 1, P.boneDeep);
    p.rect(hx - 4, hy + 3, 9, 3, P.bone); for (let i = 0; i < 4; i++) p.px(hx - 3 + i * 2, hy + 4, INK);
    for (let i = 0; i < 7; i++) { const x = hx - 6 + i * 2, h = 6 + ((i * 5) % 6); p.tri(x - 1, hy - 5, x + 1, hy - 5, x, hy - 5 - h, P.bone); p.px(x, hy - 6 - h, P.flame[4]); p.px(x, hy - 7 - h - (o.fire ?? 0) % 2, P.flame[2]); }
    for (let i = 0; i < 5; i++) { const fx = hx - 8 + i * 4; p.tri(fx - 2, hy - 4, fx + 2, hy - 4, fx + ((i + (o.fire ?? 0)) % 2 ? 1 : -1), hy - 14 - ((i * 3) % 5) - (o.big ? 4 : 0), P.flame[1 + (i % 3)]); }
    return;
  }
  p.rect(hx - 6, hy - 8, 13, 15, P.plate); p.rect(hx - 6, hy - 8, 13, 1, P.hi); p.rect(hx + 6, hy - 8, 1, 15, P.lo); p.rect(hx, hy + 2, 1, 5, P.lo);
  p.rect(hx - 4, hy - 1, 9, 2, INK); p.rect(hx - 3, hy - 1, 2, 1, P.glow); p.rect(hx + 1, hy - 1, 2, 1, P.glow);
  p.rect(hx - 6, hy - 8, 13, 2, P.gold); p.px(hx, hy - 8, P.goldHi);
  for (let i = 0; i < 7; i++) {
    const x = hx - 6 + i * 2;
    if (i === 1 || i === 5) { p.tri(x - 1, hy - 8, x + 2, hy - 8, x + 0.5, hy - 19, P.gold); p.px(x + 0.5, hy - 19, P.goldHi); }
    else p.rect(x, hy - 10 - (i % 2), 1, 2 + (i % 2), P.goldLo);                                  // broken stumps
  }
  if (phase === 2) {
    p.g.clearRect(Math.round(hx - 6), Math.round(hy - 7), 6, 10);                                       // the helm has split open
    p.rect(hx - 6, hy - 6, 6, 9, P.void); p.rect(hx - 5, hy - 3, 3, 2, P.voidHi); p.px(hx - 4, hy - 3, '#ffffff');
    p.line(hx - 1, hy - 7, hx + 2, hy - 1, INK, 1); p.line(hx + 2, hy - 1, hx + 1, hy + 5, INK, 1);
  }
}
function drawGreatsword(p, gx, gy, a, len, phase, P, trail = 0) {
  const r = a * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), nx = -uy, ny = ux, hw = 3.5;
  const bx = gx + ux * 9, bY = gy + uy * 9, tx = gx + ux * (9 + len), tY = gy + uy * (9 + len);
  p.line(gx - ux * 10, gy - uy * 10, gx + ux * 9, gy + uy * 9, P.deep, 3);
  const px0 = gx - ux * 11, py0 = gy - uy * 11; p.disc(px0, py0, 2, P.gold);
  if (phase < 3) for (let k = 1; k < 8; k++) p.px(px0 + (k % 2 ? 1 : -1), py0 + k * 2, k % 2 ? '#a19eb0' : '#545262');   // the chain hanging from the pommel
  else for (let k = 1; k < 4; k++) p.px(px0 + (k % 2 ? 1 : -1), py0 + k * 2, k % 2 ? P.chain : P.chainLo);
  p.line(bx - nx * 9, bY - ny * 9, bx + nx * 9, bY + ny * 9, P.gold, 3); p.px(bx - nx * 9, bY - ny * 9, P.goldHi); p.px(bx + nx * 9, bY + ny * 9, P.goldHi);
  p.tri(bx - nx * hw, bY - ny * hw, bx + nx * hw, bY + ny * hw, tx, tY, P.bladeLo);
  p.tri(bx, bY, bx + nx * hw, bY + ny * hw, tx, tY, P.blade);
  p.line(bx + nx * hw, bY + ny * hw, tx, tY, phase === 3 ? '#ffffff' : P.goldHi, 1);
  p.line(bx + ux * 3, bY + uy * 3, tx - ux * 8, tY - uy * 8, phase === 3 ? P.bladeLo : P.deep, 1);
  p.px(tx + ux, tY + uy, '#ffffff');
  if (phase === 3) for (let k = 0; k < len; k += 3) { const j = (k / 3) | 0; p.px(bx + ux * k + nx * (hw + 1 + (j % 2)), bY + uy * k + ny * (hw + 1 + (j % 2)), P.flame[2 + (j % 3 === 0 ? 1 : 0)]); p.px(bx + ux * k - nx * (hw + 1), bY + uy * k - ny * (hw + 1), P.flame[1 + (j % 2)]); }
  for (let i = 1; i <= trail; i++) p.px(tx + ux * (i * 2), tY + uy * (i * 2) + (i % 2), i % 2 ? P.glow : P.goldHi);
}
function drawKing(p, W, H, o = {}, phase = 1) {
  const P = KP[phase], cx = 100, by = H - 1, bone = phase === 3;
  const kneel = o.kneel ?? 0, lean = o.lean ?? 0, bob = o.bob ?? 0, sway = o.sway ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]], g = o.g || { x: 14, y: -36, a: -78, len: 50 };
  const hipY = by - 28 + kneel, ty = by - 62 + kneel + bob;
  // mantle (phase 1 whole, phase 2 shredded) / trailing fire and broken chains (phase 3)
  if (!bone) {
    p.tri(cx - 4 + lean, ty + 2, cx - 42 - sway, by - 3, cx - 2, by - 3, P.mantleLo);
    p.tri(cx - 4 + lean, ty + 2, cx - 32 - sway * 0.7, by - 4, cx + 2, by - 4, P.mantle);
    for (let i = 0; i < 8; i++) p.rect(cx - 42 + i * 5 - sway, by - 3 + (i % 2), 3, 2, P.mantleDeep);
    if (phase === 2) for (let i = 0; i < 7; i++) p.g.clearRect(Math.round(cx - 38 + i * 5 - sway), Math.round(by - 9 - ((i * 7) % 19)), 2, 6);
  } else {
    for (let i = 0; i < 6; i++) p.line(cx - 6 + lean, ty + 3 + i * 3, cx - 24 - sway - i * 5, ty + 10 + i * 7 + ((o.fire ?? 0) % 2), P.flame[1 + (i % 3)], 2);
    for (let k = 0; k < 5; k++) p.px(cx - 14 - k * 3 - sway, ty + 14 + k * 5, k % 2 ? P.chain : P.chainLo);
  }
  // legs and skirt / pelvis
  legs.forEach(([fx, lift], i) => {
    const hx = cx - 7 + i * 13;
    if (bone) { p.line(hx, hipY, hx + fx, by - lift, P.bone, 3); p.rect(hx + fx - 3, by - lift - 1, 8, 2, P.boneLo); p.px(hx + fx, by - lift - 2, P.flame[3]); }
    else { p.line(hx, hipY, hx + fx, by - lift, P.lo, 7); p.line(hx + 1, hipY, hx + fx + 1, by - lift, P.plate, 3); p.rect(hx + fx - 5, by - lift - 2, 12, 3, P.deep); p.rect(hx + fx - 5, by - lift - 2, 12, 1, P.hi); }
  });
  if (!bone) {
    p.rect(cx - 14 + lean * 0.3, hipY - 9, 29, 13, P.lo); p.rect(cx - 14 + lean * 0.3, hipY - 9, 29, 2, P.gold);
    for (let i = 0; i < 5; i++) { p.rect(cx - 13 + i * 6 + lean * 0.3, hipY - 6, 5, 10, P.plate); p.rect(cx - 13 + i * 6 + lean * 0.3, hipY - 6, 5, 1, P.hi); p.px(cx - 11 + i * 6 + lean * 0.3, hipY + 3, P.gold); }
  } else {
    p.rect(cx - 9 + lean * 0.3, hipY - 7, 19, 7, P.bone); p.rect(cx - 9 + lean * 0.3, hipY - 7, 19, 1, P.hi); p.rect(cx - 2 + lean * 0.3, hipY - 3, 5, 3, INK);
    for (let i = 0; i < 4; i++) p.tri(cx - 8 + i * 5, hipY, cx - 5 + i * 5, hipY, cx - 6.5 + i * 5, hipY + 7 + ((i + (o.fire ?? 0)) % 2) * 2, P.flame[1 + (i % 3)]);
  }
  // torso
  if (!bone) {
    p.rect(cx - 12 + lean, ty, 25, 26, P.plate); p.rect(cx - 12 + lean, ty, 25, 1, P.hi); p.rect(cx + 12 + lean, ty, 1, 26, P.lo);
    for (const yy of [8, 14, 20]) p.rect(cx - 11 + lean, ty + yy, 23, 1, P.lo);
    p.rect(cx - 12 + lean, ty, 25, 2, P.gold); p.rect(cx - 12 + lean, ty + 24, 25, 2, P.gold);
    if (phase === 1) { p.rect(cx - 1 + lean, ty + 2, 3, 22, P.gold); p.px(cx + lean, ty + 11, P.glow); p.px(cx + lean, ty + 12, P.goldHi); }
    else {   // the cuirass split open: a hollow void glowing violet
      const big = o.big ? 2 : 0;
      p.rect(cx - 5 - big + lean, ty + 3, 10 + big * 2, 19, P.void); p.rect(cx - 4 + lean, ty + 4, 8, 17, '#05020c');
      p.disc(cx + lean, ty + 12, 3 + big, P.glow); p.disc(cx + lean, ty + 12, 1 + (big ? 1 : 0), P.voidHi);
      for (const [dx, dy, ex, ey] of [[-5, 3, -9, 0], [5, 3, 9, 1], [-5, 21, -8, 25], [5, 21, 8, 24]]) p.line(cx + dx + lean, ty + dy, cx + ex + lean, ty + ey, INK, 1);
      for (let i = 0; i < 3; i++) p.px(cx - 2 + i * 2 + lean, ty + 7 + i * 4, P.voidHi);
    }
  } else {
    p.rect(cx - 1 + lean, ty + 2, 2, 24, P.bone);
    for (let i = 0; i < 5; i++) { const yy = ty + 4 + i * 4; p.line(cx + lean, yy, cx - 10 + lean, yy + 3, P.bone, 1); p.line(cx + lean, yy, cx + 10 + lean, yy + 3, P.bone, 1); p.px(cx - 10 + lean, yy + 3, P.boneLo); p.px(cx + 10 + lean, yy + 3, P.boneLo); }
    p.disc(cx + lean, ty + 12, 4, P.flame[2]); p.disc(cx + lean, ty + 12, 2, P.flame[4]);
    for (let i = 0; i < 4; i++) p.tri(cx - 6 + i * 4 + lean, ty + 18, cx - 3 + i * 4 + lean, ty + 18, cx - 4.5 + i * 4 + lean + (((o.fire ?? 0) + i) % 2), ty + 6 - (i % 2) * 3, P.flame[1 + (i % 2)]);
  }
  // pauldrons
  for (const sx of [-16, 15]) {
    if (!bone) { p.disc(cx + sx + lean, ty + 3, 7, P.plate); p.disc(cx + sx + lean - 1, ty + 2, 4, P.hi); p.tri(cx + sx + lean - 3, ty - 3, cx + sx + lean + 3, ty - 3, cx + sx + lean, ty - 12, P.lo); p.px(cx + sx + lean, ty - 12, P.goldHi); p.rect(cx + sx + lean - 6, ty + 8, 12, 1, P.gold); }
    else { p.disc(cx + sx + lean, ty + 3, 4, P.bone); p.tri(cx + sx + lean - 2, ty, cx + sx + lean + 2, ty, cx + sx + lean, ty - 8 - ((o.fire ?? 0) % 2), P.flame[2]); }
  }
  // head
  const hx = cx + lean + 1 + (o.headDx ?? 0), hy = ty - 8 + (o.headDy ?? 0);
  drawKingHead(p, hx, hy, phase, o, P);
  // the five broken crowns of the other kings, orbiting (phase 2)
  if (phase === 2) {
    const spin = o.spin ?? 0, R = o.big ? 32 : 26;
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + spin; kingCrownSmall(p, Math.round(hx + Math.cos(a) * R), Math.round(hy - 4 + Math.sin(a) * 10), P); }
  }
  // arms and the colossal chained greatsword
  const gx = cx + g.x + lean, gy = by + g.y + kneel * 0.6 + bob, ar = g.a * Math.PI / 180, ath = bone ? 3 : 5;
  p.line(cx + 13 + lean, ty + 5, gx, gy, bone ? P.bone : P.plate, ath);
  if (o.raise) {
    const rx = cx - 24, ry = ty - 16 - (o.raiseH ?? 0);
    p.line(cx - 13 + lean, ty + 5, rx, ry, bone ? P.bone : P.plate, ath); p.disc(rx, ry, 3, bone ? P.bone : P.hi);
    const orb = o.orb ?? 0; if (orb) { p.disc(rx, ry - 6, 2 + orb, phase === 3 ? P.flame[2] : P.glow); p.disc(rx, ry - 6, 1 + (orb > 2 ? 1 : 0), '#ffffff'); }
  } else p.line(cx - 13 + lean, ty + 6, gx - Math.cos(ar) * 10, gy - Math.sin(ar) * 10, bone ? P.bone : P.lo, ath);
  drawGreatsword(p, gx, gy, g.a, g.len, phase, P, o.trail ?? 0);
  if (o.halo && phase === 3) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + (o.spin ?? 0); p.px(hx + Math.cos(a) * 18, hy - 4 + Math.sin(a) * 12, P.flame[2 + (i % 3 === 0 ? 1 : 0)]); }
}
function kingRemains(p, W, H, phase) {
  const P = KP[phase], cx = 100, by = H - 1;
  if (phase === 3) {
    p.tri(cx - 24, by, cx + 24, by, cx, by - 8, P.boneLo); p.rect(cx - 16, by - 4, 30, 2, P.bone);
    for (let i = 0; i < 4; i++) p.line(cx - 12 + i * 7, by - 3, cx - 9 + i * 7, by - 9, P.bone, 1);
    p.disc(cx + 26, by - 3, 4, P.bone); p.rect(cx + 24, by - 4, 2, 2, INK); p.rect(cx + 28, by - 4, 2, 2, INK);
    for (let i = 0; i < 7; i++) p.px(cx - 18 + i * 6, by - 8 - (i % 3), P.flame[1 + (i % 3)]);
  } else {
    p.tri(cx - 40, by, cx + 28, by, cx - 4, by - 18, P.mantleLo); p.tri(cx - 30, by, cx + 18, by, cx - 4, by - 12, P.mantle);
    p.rect(cx - 14, by - 6, 28, 4, P.plate); p.rect(cx - 14, by - 6, 28, 1, P.hi); p.rect(cx - 6, by - 9, 14, 3, P.lo);
    if (phase === 1) kingCrownSmall(p, cx + 34, by - 3, P);
    else for (let i = 0; i < 5; i++) kingCrownSmall(p, cx + 18 + i * 9, by - 3 - (i % 2), P);
    p.disc(cx + 1, by - 8, 3, P.void ? P.void : P.lo); if (phase === 2) p.px(cx + 1, by - 8, P.glow);
  }
  p.line(cx - 78, by - 2, cx + 10, by - 4, P.bladeLo, 4); p.line(cx - 78, by - 3, cx + 10, by - 5, P.blade, 1);     // the toppled greatsword
  p.tri(cx - 96, by - 1, cx - 78, by - 5, cx - 78, by + 0, P.blade); p.line(cx + 6, by - 12, cx + 8, by + 3, P.gold, 3);
}
function drawSeat(p, W, H, o = {}) {
  const cx = 100, by = H - 1, P = KP[1], up = o.head ?? 0;
  p.rect(cx - 44, by - 10, 88, 10, TH.lo); p.rect(cx - 36, by - 18, 72, 8, TH.base); p.rect(cx - 36, by - 18, 72, 1, TH.hi);          // steps
  p.rect(cx - 24, by - 92, 48, 80, TH.base); p.tri(cx - 24, by - 92, cx + 24, by - 92, cx, by - 110, TH.base);                      // throne back
  p.rect(cx - 24, by - 92, 2, 80, TH.hi); p.rect(cx + 22, by - 92, 2, 80, TH.lo); p.line(cx - 22, by - 92, cx, by - 109, TH.hi, 1);
  p.rect(cx - 1, by - 104, 2, 70, P.goldLo); p.tri(cx - 5, by - 96, cx + 5, by - 96, cx, by - 104, P.goldLo); for (let i = 0; i < 4; i++) p.px(cx - 12 + i * 8, by - 82, P.gold);
  p.rect(cx - 34, by - 44, 12, 6, TH.hi); p.rect(cx + 22, by - 44, 12, 6, TH.hi); p.rect(cx - 34, by - 38, 6, 22, TH.base); p.rect(cx + 28, by - 38, 6, 22, TH.base);   // arms
  p.tri(cx - 18, by - 70, cx - 36, by - 18, cx - 6, by - 18, P.mantleLo); p.tri(cx - 16, by - 70, cx - 28, by - 18, cx - 8, by - 18, P.mantle);        // mantle over the throne
  const ty = by - 66;
  p.rect(cx - 11, ty, 23, 24, P.plate); p.rect(cx - 11, ty, 23, 1, P.hi); p.rect(cx + 11, ty, 1, 24, P.lo); p.rect(cx - 1, ty + 2, 3, 20, P.gold); p.rect(cx - 11, ty + 22, 23, 2, P.gold);
  for (const sx of [-14, 13]) { p.disc(cx + sx, ty + 3, 6, P.plate); p.px(cx + sx - 1, ty + 1, P.hi); p.tri(cx + sx - 2, ty - 2, cx + sx + 2, ty - 2, cx + sx, ty - 9, P.lo); }
  p.rect(cx - 12, by - 42, 34, 9, P.lo); p.rect(cx - 12, by - 42, 34, 1, P.hi); p.disc(cx + 22, by - 38, 5, P.plate);
  p.rect(cx + 17, by - 38, 8, 22, P.plate); p.rect(cx + 17, by - 38, 1, 22, P.hi); p.rect(cx + 14, by - 18, 14, 4, P.deep); p.rect(cx + 14, by - 18, 14, 1, P.hi);
  // the greatsword planted point-down, both hands on the pommel
  p.tri(cx + 28, by - 66, cx + 35, by - 66, cx + 31.5, by - 20, P.blade); p.tri(cx + 28, by - 66, cx + 31.5, by - 66, cx + 31.5, by - 20, P.bladeLo);
  p.line(cx + 23, by - 70, cx + 40, by - 70, P.gold, 3); p.rect(cx + 30, by - 78, 3, 8, P.deep); p.disc(cx + 31, by - 80, 2, P.gold);
  p.line(cx + 11, ty + 6, cx + 30, by - 74, P.plate, 5); p.line(cx - 11, ty + 8, cx + 32, by - 72, P.lo, 5);
  drawKingHead(p, cx + 1, ty - 8 + (up ? -2 : 3), 1, {}, P);
  if (up) { p.px(cx - 2, ty - 9, '#ffffff'); p.px(cx + 3, ty - 9, '#ffffff'); }
}
function buildKing(bank) {
  const W = 200, H = 116;
  const G = (x, y, a, len = 50) => ({ x, y, a, len });
  const walk = [0, 1, 2, 3, 4, 5].map((i) => { const s = sinw(i, 6); return { legs: [[s * 4, Math.max(0, s * 3)], [-s * 4, Math.max(0, -s * 3)]], bob: i % 3 === 0 ? 1 : 0, sway: 3 + s * 2, g: G(14, -36, -78 + s * 3, 50) }; });
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, sway: 3 + (i % 2) * 2, g: G(14, -36, -80 + (i % 2) * 3, 50) })),
    walk,
    cleaveWind: [{ lean: -2, g: G(4, -48, -100, 46) }, { lean: -4, g: G(-4, -62, -125, 46), sway: 4 }, { lean: -6, g: G(-8, -70, -140, 44), sway: 5 }],
    cleave: [{ lean: 3, g: G(10, -62, -70, 48), trail: 2, sway: 5 }, { lean: 6, g: G(22, -56, -5, 52), trail: 5, sway: 7 }, { lean: 7, g: G(24, -48, 48, 50), trail: 3, sway: 7 }],
    sunderWind: [{ lean: -2, kneel: 2, g: G(0, -36, -170, 48) }, { lean: -4, kneel: 4, g: G(-6, -28, 175, 50), sway: 4 }, { lean: -6, kneel: 6, g: G(-10, -24, 170, 50), sway: 5 }],
    sunder: [{ lean: 3, kneel: 3, g: G(12, -32, 25, 50), trail: 3, sway: 5 }, { lean: 6, kneel: 5, g: G(16, -20, 8, 52), trail: 5, sway: 7 }, { lean: 6, kneel: 5, g: G(16, -18, 5, 52), trail: 3, sway: 7 }],
    castWind: [{ raise: true, raiseH: 0, g: G(10, -30, -60, 48), lean: -1, sway: 3 }, { raise: true, raiseH: 6, orb: 1, g: G(10, -30, -60, 48), lean: -2, sway: 4 }, { raise: true, raiseH: 12, orb: 2, g: G(10, -30, -60, 48), lean: -2, sway: 5 }],
    cast: [{ raise: true, raiseH: 14, orb: 3, g: G(12, -30, -40, 48), lean: 2, sway: 6 }, { raise: true, raiseH: 10, orb: 2, g: G(12, -30, -40, 48), lean: 1, sway: 5 }],
    slamWind: [{ kneel: 4, lean: -2, g: G(2, -52, -110, 46) }, { kneel: 7, lean: -3, g: G(-4, -62, -130, 46), sway: 4 }, { kneel: 9, lean: -4, g: G(-8, -70, -145, 44), sway: 5 }],
    slamAir: [{ lean: -1, legs: [[3, 8], [-3, 10]], g: G(0, -68, -120, 46), sway: 6 }, { lean: 4, legs: [[4, 6], [-2, 8]], g: G(18, -48, 50, 50), sway: 8, trail: 3 }],
    slamLand: [{ kneel: 10, lean: 7, legs: [[5, 0], [-5, 0]], g: G(24, -30, 25, 50), sway: 8 }, { kneel: 6, lean: 4, legs: [[3, 0], [-3, 0]], g: G(22, -32, 20, 50), sway: 5 }],
    phase: [{ raise: true, raiseH: 10, orb: 3, halo: true, big: 1, g: G(10, -34, -70, 48), sway: 7 }, { raise: true, raiseH: 12, orb: 4, halo: true, big: 1, g: G(10, -34, -70, 48), sway: 9 }],
    stagger: [{ lean: -5, kneel: 6, headDy: 4, g: G(8, -26, 15, 46), sway: 1 }, { lean: -6, kneel: 8, headDy: 6, g: G(6, -22, 12, 46), sway: 0 }],
    recover: [{ lean: 3, g: G(16, -34, 10, 50), sway: 5 }, { lean: 1, g: G(14, -36, -60, 48), sway: 3 }],
    dying: [{ kneel: 10, lean: -3, headDy: 3, g: G(8, -22, 20, 46) }, { kneel: 18, lean: -5, headDy: 6, g: G(8, -14, 10, 46) }, { kneel: 24, lean: -7, headDy: 9, g: G(6, -10, 8, 46) }, 'LYING'],
  };
  for (const ph of [1, 2, 3]) {
    const pre = ph === 1 ? 'hk' : `hk${ph}`;
    for (const [name, list] of Object.entries(set)) {
      bank.add(`${pre}.${name}`, list.map((o, idx) => (o === 'LYING'
        ? mk(W, H, (p) => kingRemains(p, W, H, ph))
        : mk(W, H, (p, w, h) => drawKing(p, w, h, { spin: idx * 0.9 + name.length * 0.3, fire: idx, ...o }, ph)))));
    }
  }
  bank.add('hk.seat', [0, 1].map((i) => mk(W, H, (p, w, h) => drawSeat(p, w, h, { head: i }))));
}

export function buildSanctuary(bank) {
  buildWarden(bank); buildMourner(bank); buildChorister(bank); buildSanctuaryMisc(bank); buildKing(bank);
}

// ======================================================================= frame selection (renderer calls these for the new types)
const ATTACKS = { warden: ['thrust', 'sweep'], mourner: ['slam', 'backhand'], chorister: ['orb', 'pillars'] };

export function sanctuaryEnemyFrame(e, time) {
  const t = e.type, st = e.state, atk = e.atk, pick = (name, idx) => ({ key: `${t}.${name}`, idx });
  const loop = (fps, n) => Math.floor(time * fps + e.bob) % n, moving = Math.abs(e.vx) > 8;
  const names = ATTACKS[t] || ATTACKS.warden, nm = cap(atk && names.includes(atk.name) ? atk.name : names[0]);
  if (st === 'dead') { const d = e.deadT; return pick('dead', d < 0.12 ? 0 : d < 0.32 ? 1 : d < 0.7 ? 2 : 3); }
  if (st === 'stagger') return pick('stagger', Math.floor(time * 6) % 2);
  if (st === 'hurt') return pick('hurt', 0);
  if (t === 'mourner') {
    if (st === 'statue') return pick('statue', Math.floor(time * 1.5) % 2);
    if (st === 'waking') return pick('wake', prog(e.stateT, 0.9, 3));
  }
  if (t === 'chorister' && st === 'blink') return pick('idle', loop(5, 4));
  if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
  if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
  if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
  if (t === 'chorister') return moving ? pick('walk', loop(8, 6)) : pick('idle', Math.floor(time * 3 + e.bob) % 4);
  return moving ? pick('walk', loop(t === 'mourner' ? 7 : 9, 6)) : pick('idle', Math.floor(time * 3 + e.bob) % 4);
}

export function kingFrame(b, time) {
  const pre = b.phase === 3 ? 'hk3' : b.phase === 2 ? 'hk2' : 'hk', m = b.move, atk = b.atk, st = b.state;
  const pick = (name, idx) => ({ key: `${pre}.${name}`, idx });
  switch (st) {
    case 'dormant': return { key: 'hk.seat', idx: Math.floor(time * 0.5) % 2 };
    case 'intro': return b.stateT < 1.6 ? { key: 'hk.seat', idx: 1 } : pick('idle', Math.floor(time * 3) % 4);
    case 'phase': return pick('phase', Math.floor(time * 8) % 2);
    case 'stagger': return pick('stagger', Math.floor(time * 5) % 2);
    case 'dying': return pick('dying', Math.min(3, Math.floor(b.dyingT / 0.95)));
    case 'dead': return pick('dying', 3);
    case 'windup':
      if (m) {
        if (m.name === 'slam') return pick('slamWind', prog(m.t, b.def.attacks.slam?.windup ?? 0.9, 3));
        return pick('castWind', prog(m.t, b.def.attacks[m.name]?.windup ?? 0.9, 3));
      }
      return pick((atk && atk.name === 'sunder' ? 'sunder' : 'cleave') + 'Wind', atk ? prog(atk.t, atk.def.windup, 3) : 0);
    case 'attack':
      if (m) return m.name === 'slam' ? pick('slamAir', b.vy < 0 ? 0 : 1) : pick('cast', m.t < 0.15 ? 0 : 1);
      return pick(atk && atk.name === 'sunder' ? 'sunder' : 'cleave', atk ? prog(atk.t, atk.def.active, 3) : 1);
    case 'recover':
      if (m) return m.name === 'slam' ? pick('slamLand', m.t < 0.25 ? 0 : 1) : pick('cast', 1);
      return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    default: return Math.abs(b.vx) > 8 ? pick('walk', Math.floor(time * 7) % 6) : pick('idle', Math.floor(time * 3) % 4);
  }
}
