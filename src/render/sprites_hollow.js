// Stage 02 procedural sprites: Ashen Penitent, Crypt Gargoyle, Hollow Bulwark, The Veiled Regent (two phases),
// plus the lore fragment, Regent's Seal and the crimson thorn orb. Same technique as sprites_actors: Pix primitives + outline.
import { Pix, outline, PAL, makeCanvas, rot90, padBottom } from './pix.js';

const INK = PAL.ink;
const mk = (W, H, fn) => { const p = new Pix(W, H); fn(p, W, H); outline(p.canvas, INK); return p.canvas; };
const hang = (c) => { const o = makeCanvas(c.width, c.height), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(flipV(c), 0, 12); return o; };   // upside down, claws at the ceiling line
const flipV = (c) => { const o = makeCanvas(c.width, c.height), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(0, c.height); g.scale(1, -1); g.drawImage(c, 0, 0); return o; };
const polar = (p, x, y, deg, len, c, th = 1) => { const a = deg * Math.PI / 180, x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len; p.line(x, y, x1, y1, c, th); return [x1, y1]; };

/** Build a frame list from poses; the string 'LYING' makes a collapsed corpse by rotating the last standing pose. */
function frames(W, H, draw, list, lyingPose, FW = 40, FH = 34) {
  let lying = null;
  return list.map((pose) => {
    if (pose !== 'LYING') return mk(W, H, (p) => draw(p, W, H, pose));
    if (!lying) { const c = mk(FW, FH, (p) => draw(p, FW, FH, lyingPose)); lying = padBottom(rot90(c, true), W, H); }
    return lying;
  });
}

// ======================================================================= ASHEN PENITENT (capirote hood, spiked chain flail)
const PEN = { robe: '#3a2a34', robeHi: '#54383f', robeLo: '#241820', hood: '#7a5a60', hoodHi: '#9a767a', chain: '#a19eb0', steel: '#cfcbd8', blood: '#7a0e1e' };
function drawPenitent(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, lean = o.lean ?? 1, bob = o.bob ?? 0, hunch = o.hunch ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]];
  // legs / bare feet
  legs.forEach(([fx, lift], i) => { const hx = cx - 2 + i * 4; p.line(hx, by - 8, hx + fx, by - lift, PEN.robeLo, 2); p.rect(hx + fx - 1, by - lift, 3, 1, '#6a5a58'); });
  // robe: wide hem narrowing to hunched shoulders
  for (let r = 0; r < 15; r++) {
    const y = by - 4 - r + bob * (r / 14), hw = Math.round(3 + (14 - r) * 0.28 + 1), xc = cx + lean * (r / 14) * 1.4 + hunch * (r / 14);
    p.rect(xc - hw, y, hw * 2, 1, r % 5 === 4 ? PEN.robeLo : PEN.robe);
    p.px(xc - hw, y, PEN.robeHi); p.px(xc + hw - 1, y, PEN.robeLo);
  }
  for (let i = 0; i < 4; i++) p.rect(cx - 7 + i * 4, by - 3, 2, 3, PEN.robeLo);                       // ragged hem
  p.line(cx - 3 + lean, by - 17 + bob, cx + 3, by - 7, PEN.chain, 1); p.px(cx, by - 12, PEN.steel); p.px(cx + 1, by - 11, PEN.blood);   // chain across the chest + stains
  // capirote: tall pointed hood with eye holes
  const hx = cx + lean * 1.4 + hunch + 1, hy = by - 19 + bob;
  p.disc(hx, hy, 3, PEN.hood); p.tri(hx - 3, hy - 1, hx + 3, hy - 1, hx + 0.5, hy - 12, PEN.hood); p.tri(hx - 1, hy - 1, hx + 3, hy - 1, hx + 0.5, hy - 12, PEN.hoodHi);
  p.rect(hx + 1, hy - 1, 3, 2, INK); p.px(hx + 2, hy - 1, '#ff5a4a');
  // flail arm
  const arm = o.arm || 'idle';
  const hand = { idle: [cx + 4, by - 11], raise: [cx - 2, by - 22], back: [cx - 4, by - 16], lash: [cx + 5, by - 17], spin: [cx + 1, by - 13] }[arm] || [cx + 4, by - 11];
  p.line(cx + 1 + lean, by - 16 + bob, hand[0], hand[1], PEN.robeHi, 2);
  const ball = (bx, by2) => { p.disc(bx, by2, 2, PEN.chain); for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [2, 2], [-2, -2]]) p.px(bx + dx, by2 + dy, PEN.steel); };
  const chainTo = (x1, y1, sag = 0) => { const n = 9; for (let i = 1; i < n; i++) { const t = i / n; p.px(hand[0] + (x1 - hand[0]) * t, hand[1] + (y1 - hand[1]) * t + Math.sin(t * Math.PI) * sag, i % 2 ? PEN.chain : PEN.chainLo || '#777485'); } };
  if (arm === 'idle') { chainTo(cx + 7, by - 3, 2); ball(cx + 7, by - 2); }
  else if (arm === 'raise') { chainTo(cx - 14 - (o.draw || 0) * 4, by - 24 - (o.draw || 0) * 2, -3); ball(cx - 14 - (o.draw || 0) * 4, by - 24 - (o.draw || 0) * 2); }
  else if (arm === 'back') { chainTo(cx - 20, by - 12, 3); ball(cx - 20, by - 12); }
  else if (arm === 'lash') { const L = o.reach ?? 48; chainTo(cx + 5 + L, by - 15 + (o.rise ?? 0), 1); ball(cx + 5 + L, by - 15 + (o.rise ?? 0)); }
  else if (arm === 'spin') { // the chain whips full circle: two arcs, ball on both sides
    const R = o.R ?? 26; chainTo(cx + R, by - 13, -2); ball(cx + R, by - 13);
    for (let i = 0; i < 9; i++) { const t = i / 9; p.px(hand[0] - (R + 1) * t, hand[1] + Math.sin(t * Math.PI) * 2, PEN.chain); } ball(cx - R, by - 12);
  }
}
const PEN_POSE = (a) => ({ lean: 1, ...a });
function buildPenitent(bank) {
  const W = 128, H = 44, d = (p, w, h, o) => drawPenitent(p, w, h, o);
  const walk = [0, 1, 2, 3, 4, 5].map((i) => { const s = Math.sin(i / 6 * Math.PI * 2); return PEN_POSE({ legs: [[s * 3, Math.max(0, s * 2)], [-s * 3, Math.max(0, -s * 2)]], bob: i % 3 === 0 ? 1 : 0 }); });
  const set = {
    idle: [0, 1, 2, 3].map((i) => PEN_POSE({ bob: i % 2, hunch: i % 2 })),
    walk,
    windupLash: [{ arm: 'back', lean: -1 }, { arm: 'raise', draw: 0, lean: -1 }, { arm: 'raise', draw: 1, lean: -2 }],
    attackLash: [{ arm: 'lash', reach: 26, rise: -9, lean: 2 }, { arm: 'lash', reach: 50, rise: -1, lean: 3 }, { arm: 'lash', reach: 44, rise: 2, lean: 2 }],
    windupSpin: [{ arm: 'back', hunch: -1, bob: 1 }, { arm: 'back', hunch: -2, bob: 2 }, { arm: 'spin', R: 14, hunch: -2, bob: 2 }],
    attackSpin: [{ arm: 'spin', R: 30 }, { arm: 'spin', R: 28, lean: -1 }, { arm: 'spin', R: 22 }],
    recover: [{ lean: 3, arm: 'lash', reach: 20, rise: 4 }, { lean: 2, bob: 1 }],
    hurt: [{ lean: -2, hunch: -2, bob: 2 }],
    stagger: [{ lean: -1, hunch: -3, bob: 3, arm: 'idle' }, { lean: -1, hunch: -3, bob: 4 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`penitent.${name}`, frames(W, H, d, list.map((o) => ({ lean: 1, ...o })), null));
  bank.add('penitent.dead', frames(W, H, d, [{ lean: -2, hunch: -2, bob: 2 }, { lean: -3, hunch: -3, bob: 5, legs: [[-2, 0], [-3, 0]] }, 'LYING', 'LYING'], { lean: -3, hunch: -3, bob: 3 }, 30, 34));
}

// ======================================================================= CRYPT GARGOYLE (winged stone ambusher; hangs from the ceiling)
const GAR = { stone: '#5a5666', hi: '#7a7788', lo: '#34333f', deep: '#222029', eye: '#ff5a4a' };
function drawGargoyle(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, crouch = o.crouch ?? 0, wing = o.wing ?? 0, reach = o.reach ?? 0, bob = o.bob ?? 0;
  const legs = o.legs ?? [[0, 0], [0, 0]];
  // wings (behind the body): folded spikes, half open, or spread
  const ws = [[-4, -32 + crouch, -18, -40 + crouch], [-4, -28 + crouch, -26, -30 + crouch], [-3, -26 + crouch, -22, -18 + crouch]];
  const wl = wing === 0 ? [ws[0]] : wing === 1 ? [ws[0], ws[1]] : ws;
  for (const [x0, y0, x1, y1] of wl) { p.tri(cx + x0, by + y0 + 12, cx + x1 - 2 + (wing === 2 ? -4 : 0), by + y1 + 12, cx + x0 - 6, by + y0 + 22 - crouch * 0.5, GAR.lo); p.line(cx + x0, by + y0 + 12, cx + x1, by + y1 + 12, GAR.hi, 1); }
  // tail
  p.line(cx - 6, by - 7 - crouch, cx - 13, by - 4, GAR.lo, 2); p.px(cx - 14, by - 4, GAR.stone); p.px(cx - 15, by - 5, GAR.hi);
  // haunches / legs
  legs.forEach(([fx, lift], i) => { const hx = cx - 3 + i * 5; p.line(hx, by - 8 - crouch, hx + fx, by - lift, GAR.stone, 3); p.rect(hx + fx - 1, by - lift, 4, 1, GAR.deep); });
  // body: hunched torso
  p.ellipse(cx, by - 12 - crouch + bob, 6, 5, GAR.stone); p.ellipse(cx + 1, by - 13 - crouch + bob, 4, 3, GAR.hi); p.rect(cx - 5, by - 8 - crouch + bob, 10, 2, GAR.lo);
  for (let i = 0; i < 4; i++) p.px(cx - 4 + i * 2, by - 16 - crouch + bob - (i % 2), GAR.deep);                                  // spine ridge
  // arms with claws
  const ax = cx + 5 + reach, ay = by - 11 - crouch + bob;
  p.line(cx + 3, by - 12 - crouch + bob, ax, ay + (o.armDy ?? 0), GAR.stone, 2); for (let k = 0; k < 3; k++) p.px(ax + 1 + (k > 1 ? 0 : k), ay + (o.armDy ?? 0) + k - 1, GAR.steel || '#cfcbd8');
  // head with horns and glowing eyes
  const hx = cx + 6 + (o.headFwd ?? 0), hy = by - 17 - crouch + bob + (o.headDy ?? 0);
  p.ellipse(hx, hy, 4, 3, GAR.stone); p.rect(hx - 1, hy - 4, 1, 3, GAR.hi); p.px(hx - 1, hy - 5, GAR.hi); p.rect(hx + 2, hy - 4, 1, 3, GAR.hi); p.px(hx + 2, hy - 5, GAR.hi);
  p.rect(hx + 1, hy - 1, 2, 1, GAR.eye); p.rect(hx + 3, hy + 1, 2, 1, GAR.deep); if (o.maw) p.rect(hx + 1, hy + 1, 4, 2, '#7a0e1e');
  p.px(cx + 1, by - 11 - crouch + bob, GAR.eye);                                                                                // a crack of crimson in the chest
}
function buildGargoyle(bank) {
  const W = 52, H = 44;
  const crawl = [0, 1, 2, 3, 4, 5].map((i) => { const s = Math.sin(i / 6 * Math.PI * 2); return { crouch: 5, legs: [[s * 3, Math.max(0, s * 2)], [-s * 3, Math.max(0, -s * 2)]], reach: s * 2, bob: i % 2 }; });
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ crouch: 4, bob: i % 2, wing: 0 })),
    walk: crawl,
    windup: [{ crouch: 6, wing: 0 }, { crouch: 8, wing: 1, legs: [[-1, 0], [-1, 0]] }, { crouch: 9, wing: 1, legs: [[-2, 0], [-2, 0]], headDy: 1 }],
    air: [{ crouch: 1, wing: 2, reach: 3, armDy: -2, headFwd: 2, legs: [[-2, 3], [-3, 4]] }, { crouch: 0, wing: 2, reach: 4, armDy: 3, headFwd: 3, legs: [[1, 6], [-1, 6]], maw: true }],
    crash: [{ crouch: 9, wing: 1, headDy: 3, legs: [[-1, 0], [-1, 0]] }, { crouch: 10, wing: 0, headDy: 4, legs: [[-1, 0], [-2, 0]] }],
    windupRake: [{ crouch: 5, reach: -3 }, { crouch: 6, reach: -5, armDy: -4 }, { crouch: 6, reach: -6, armDy: -6, wing: 1 }],
    attackRake: [{ crouch: 4, reach: 6, armDy: -2, maw: true, headFwd: 2 }, { crouch: 3, reach: 11, armDy: 1, maw: true, headFwd: 3 }, { crouch: 4, reach: 9, armDy: 3, headFwd: 2 }],
    recover: [{ crouch: 7, wing: 1 }, { crouch: 5 }],
    hurt: [{ crouch: 7, headDy: 3, wing: 1, legs: [[-2, 0], [-2, 0]] }],
    stagger: [{ crouch: 9, headDy: 3, wing: 0 }, { crouch: 10, headDy: 4, wing: 0 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`gargoyle.${name}`, frames(W, H, drawGargoyle, list, null));
  // perched: the whole figure upside down, hanging from the ceiling line (anchored at the sprite's bottom edge = ceiling)
  bank.add('gargoyle.perch', [0, 1].map((i) => hang(mk(W, H, (p, w, h) => drawGargoyle(p, w, h, { crouch: 4, wing: i, legs: [[0, 0], [0, 0]], bob: i })))));
  bank.add('gargoyle.windupDrop', [0, 1].map((i) => hang(mk(W, H, (p, w, h) => drawGargoyle(p, w, h, { crouch: 5 + i, wing: 1, headDy: 1, bob: i, legs: [[-1 + i, 0], [1 - i, 0]] })))));
  bank.add('gargoyle.dead', frames(W, H, drawGargoyle, [{ crouch: 8, headDy: 3, wing: 1 }, { crouch: 10, headDy: 4, wing: 0 }, 'LYING', 'LYING'], { crouch: 9, headDy: 4, wing: 0 }, 34, 30));
}

// ======================================================================= HOLLOW BULWARK (tower shield, crimson-plumed helm, flanged mace)
const BUL = { plate: '#4a4658', hi: '#7a7788', lo: '#2a2933', deep: '#1a1920', shield: '#3a3945', rim: '#a19eb0', crest: '#a8142a', gold: '#a8761a' };
function drawBulwark(p, W, H, o = {}) {
  const cx = Math.floor(W / 2), by = H - 1, bob = o.bob ?? 0, lean = o.lean ?? 0, sx = o.shield ?? 10;
  const legs = o.legs ?? [[0, 0], [0, 0]];
  legs.forEach(([fx, lift], i) => { const hx = cx - 3 + i * 5; p.line(hx, by - 12, hx + fx, by - lift, BUL.lo, 3); p.rect(hx + fx - 1, by - lift - 1, 5, 2, BUL.deep); });
  p.rect(cx - 6, by - 20 + bob, 12, 9, BUL.plate); p.rect(cx - 6, by - 20 + bob, 12, 1, BUL.hi); p.rect(cx - 6, by - 12 + bob, 12, 1, BUL.lo);        // tasset skirt
  p.rect(cx - 5 + lean, by - 28 + bob, 11, 10, BUL.plate); p.rect(cx - 5 + lean, by - 28 + bob, 11, 1, BUL.hi); p.rect(cx + 5 + lean, by - 28 + bob, 1, 10, BUL.lo);   // breastplate
  p.rect(cx - 6 + lean, by - 29 + bob, 4, 4, BUL.hi); p.rect(cx + 3 + lean, by - 29 + bob, 4, 4, BUL.hi);                                            // pauldrons
  // great helm with a slit and a crimson plume
  const hx = cx + lean + 1, hy = by - 34 + bob;
  p.rect(hx - 4, hy - 1, 8, 8, BUL.plate); p.rect(hx - 4, hy - 1, 8, 1, BUL.hi); p.rect(hx - 1, hy + 2, 5, 1, INK); p.px(hx + 1, hy + 2, '#ff5a4a');
  p.tri(hx - 1, hy - 1, hx + 3, hy - 1, hx - 4 - (o.plume ?? 0), hy - 6, BUL.crest); p.rect(hx - 4, hy - 5, 2, 1, '#4a0a14');
  // mace arm (rear): angle set by pose
  const mx = cx - 3 + lean, my = by - 25 + bob, ang = o.mace ?? 60;
  const [tx, ty] = polar(p, mx, my, ang, 15, '#3d2a22', 2);
  p.disc(tx, ty, 3, BUL.plate); for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) p.px(tx + dx, ty + dy, BUL.rim);
  // tower shield: tall kite plate with a rim and a broken-ring crest, held forward
  const shx = cx + sx + lean, top = by - 32 + bob + (o.shieldDy ?? 0);
  p.rect(shx - 2, top, 9, 28, BUL.shield); p.rect(shx - 2, top, 9, 1, BUL.rim); p.rect(shx - 2, top, 1, 28, BUL.rim); p.rect(shx + 6, top, 1, 28, BUL.lo); p.rect(shx - 2, top + 27, 9, 1, BUL.rim);
  p.tri(shx - 2, top + 28, shx + 7, top + 28, shx + 2, top + 33, BUL.shield);
  for (const [dx, dy] of [[1, 8], [2, 8], [3, 8], [1, 9], [4, 9], [1, 10], [2, 10], [3, 10], [4, 10]]) p.px(shx + dx, top + dy + 3, BUL.gold);
  p.rect(shx + 1, top + 17, 3, 5, BUL.lo); p.px(shx + 2, top + 18, '#7a0e1e');                                                                     // old wound in the plate
}
function buildBulwark(bank) {
  const W = 64, H = 44;
  const walk = [0, 1, 2, 3, 4, 5].map((i) => { const s = Math.sin(i / 6 * Math.PI * 2); return { legs: [[s * 2, Math.max(0, s * 2)], [-s * 2, Math.max(0, -s * 2)]], bob: i % 3 === 0 ? 1 : 0 }; });
  const set = {
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, mace: 62 + (i % 2) * 3 })),
    walk,
    windupBash: [{ shield: 5, lean: -1, mace: 90 }, { shield: 1, lean: -2, mace: 100 }, { shield: -2, lean: -3, mace: 105 }],
    attackBash: [{ shield: 16, lean: 3, mace: 70 }, { shield: 22, lean: 4, mace: 65 }, { shield: 19, lean: 3, mace: 65 }],
    windupCrush: [{ mace: -40, lean: -1, shieldDy: 1 }, { mace: -85, lean: -2, shield: 8, bob: -1 }, { mace: -115, lean: -3, shield: 7, bob: -2 }],
    attackCrush: [{ mace: -20, lean: 2, shield: 9 }, { mace: 22, lean: 4, shield: 8, bob: 1 }, { mace: 30, lean: 4, shield: 8, bob: 1 }],
    recover: [{ mace: 55, lean: 2, shield: 8 }, { mace: 62, shield: 9 }],
    hurt: [{ lean: -2, shield: 8, bob: 1 }],
    stagger: [{ lean: -3, shield: 3, bob: 2, mace: 100 }, { lean: -3, shield: 2, bob: 3, mace: 105, shieldDy: 3 }],
  };
  for (const [name, list] of Object.entries(set)) bank.add(`bulwark.${name}`, frames(W, H, drawBulwark, list, null));
  bank.add('bulwark.dead', frames(W, H, drawBulwark, [{ lean: -3, shield: 2, bob: 3, mace: 100 }, { lean: -4, shield: 1, bob: 6, mace: 110, legs: [[-2, 0], [-3, 0]] }, 'LYING', 'LYING'], { lean: -4, shield: 3, bob: 4, mace: 100 }, 40, 40));
}

// ======================================================================= THE VEILED REGENT
const RG = { cloak: '#7a0e1e', cloakLo: '#4a0a14', cloakHi: '#a8142a', robe: '#241620', robeHi: '#3a2430', plate: '#545262', plateHi: '#7a7788', plateLo: '#2a2933', bone: '#cfcbd8', gold: '#a8761a', crown: '#a19eb0', glow: '#ff5a4a', steel: '#a19eb0', edge: '#ff9a8a' };
function drawRegent(p, W, H, o = {}, phase = 1) {
  const cx = 85, by = H - 1, kneel = o.kneel ?? 0, lean = o.lean ?? 0, bob = o.bob ?? 0, sway = o.sway ?? 0, tear = phase === 2;
  const sink = kneel;                                  // pixels the body is lowered when kneeling
  const legs = o.legs ?? [[0, 0], [0, 0]];
  // cloak behind
  p.tri(cx - 3 + lean, by - 48 + sink + bob, cx - 20 - sway, by - 4, cx - 2, by - 4, RG.cloakLo);
  p.tri(cx - 3 + lean, by - 48 + sink + bob, cx - 15 - sway * 0.6, by - 5, cx + 1, by - 5, RG.cloak);
  for (let i = 0; i < 5; i++) p.px(cx - 18 + i * 4 - sway, by - 3 + (i % 2), RG.cloakLo);
  if (tear) for (let i = 0; i < 4; i++) p.line(cx - 6 + lean, by - 44 + sink + i * 6, cx - 14 - sway - i * 2, by - 40 + sink + i * 8, RG.cloakHi, 1);
  // robe + legs
  legs.forEach(([fx, lift], i) => { const hx = cx - 4 + i * 6; p.line(hx, by - 14 + sink, hx + fx, by - lift, RG.robe, 4); p.rect(hx + fx - 2, by - lift - 1, 6, 2, '#16101a'); });
  for (let r = 0; r < 24; r++) { const y = by - 4 - r + sink * (r / 23) * 0, hw = Math.round(5 + (23 - r) * 0.14), xc = cx + lean * (r / 24); if (y > by - sink - 6 && sink) continue; p.rect(xc - hw, y, hw * 2, 1, r % 6 === 5 ? RG.cloakLo : RG.robe); p.px(xc - hw, y, RG.robeHi); p.px(xc + hw - 1, y, '#16101a'); }
  p.rect(cx - 8 + lean, by - 6, 16, 1, RG.cloak); p.rect(cx - 7 + lean, by - 9, 14, 1, RG.cloakLo);                                       // hem bands
  // cuirass: ribbed plate over a gaunt torso
  const ty = by - 46 + sink + bob;
  p.rect(cx - 6 + lean, ty, 13, 17, RG.plate); p.rect(cx - 6 + lean, ty, 13, 1, RG.plateHi); p.rect(cx + 6 + lean, ty, 1, 17, RG.plateLo);
  for (let i = 0; i < 4; i++) p.rect(cx - 5 + lean, ty + 4 + i * 3, 11, 1, RG.plateLo);
  p.rect(cx - 1 + lean, ty + 1, 2, 15, RG.gold); p.px(cx + lean, ty + 8, RG.glow);                                                         // sternum plate with a bleeding gem
  for (const sx of [-8, 7]) { p.disc(cx + sx + lean, ty + 1, 4, RG.plate); p.px(cx + sx + lean - 1, ty - 1, RG.plateHi); p.tri(cx + sx + lean - 2, ty - 2, cx + sx + lean + 2, ty - 2, cx + sx + lean, ty - 8, RG.plateLo); }   // spiked pauldrons
  // head, veil, crown
  const hx = cx + lean + 1 + (o.headDx ?? 0), hy = ty - 5 + (o.headDy ?? 0);
  if (tear) {
    p.disc(hx, hy, 4, RG.bone); p.rect(hx - 2, hy - 1, 2, 2, INK); p.rect(hx + 1, hy - 1, 2, 2, INK); p.px(hx - 1, hy, RG.glow); p.px(hx + 2, hy, RG.glow); p.rect(hx - 1, hy + 2, 3, 1, INK);
    p.tri(hx - 5, hy - 2, hx - 3, hy - 2, hx - 8, hy + 14, RG.cloakHi); p.tri(hx + 4, hy - 2, hx + 6, hy - 2, hx + 9, hy + 12, RG.cloak);    // veil in shreds
  } else {
    p.disc(hx, hy, 4, '#3a2a34'); p.tri(hx - 5, hy - 3, hx + 6, hy - 3, hx + 0.5, hy + 17, RG.cloak); p.tri(hx - 3, hy - 3, hx + 5, hy - 3, hx + 1, hy + 14, RG.cloakHi);
    p.px(hx - 1, hy - 1, '#ffd75a'); p.px(hx + 2, hy - 1, '#ffd75a');                                                                       // two points of light behind the cloth
  }
  p.rect(hx - 5, hy - 5, 11, 2, RG.gold);                                                                                                // crown band
  for (let i = 0; i < 5; i++) { const x = hx - 5 + i * 2.5; p.tri(x - 1, hy - 5, x + 1, hy - 5, x, hy - 11 - (i % 2 ? 0 : 3), RG.crown); p.px(x, hy - 11 - (i % 2 ? 0 : 3), RG.bone); }   // crown of nails
  if (tear || o.halo) { // floating thorn shards ring the head
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + (o.spin ?? 0), x = hx + Math.cos(a) * 13, y = hy - 4 + Math.sin(a) * 9; p.tri(x - 1, y + 2, x + 1, y + 2, x, y - 3, RG.glow); p.px(x, y - 3, RG.edge); }
  }
  // off-hand
  if (o.raise) { p.line(cx - 4 + lean, ty + 3, cx - 12, ty - 12 - (o.raiseH ?? 0), RG.plate, 3); p.disc(cx - 13, ty - 14 - (o.raiseH ?? 0), 3 + (o.orb ?? 0), RG.glow); p.px(cx - 13, ty - 15 - (o.raiseH ?? 0), RG.edge); }
  else p.line(cx - 4 + lean, ty + 3, cx - 7, ty + 15, RG.plate, 3);
  // glaive: grip hand, long shaft, curved blade with a glowing edge
  if (o.glaive !== false) {
    const g = o.g || { x: 10, y: -26, a: -78, len: 52 };
    const gx = cx + g.x + lean, gy = by + g.y + sink * 0.6 + bob;
    p.line(cx + 4 + lean, ty + 4, gx, gy, RG.plate, 3); p.disc(gx, gy, 2, RG.plateHi);
    const [bx, byy] = polar(p, gx, gy, g.a, g.len, '#3a2a22', 2);
    polar(p, gx, gy, g.a + 180, 14, '#3a2a22', 2);
    // blade: long leaf with a bright edge and crimson glow trailing off it
    const a = g.a * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a), ux = Math.cos(a), uy = Math.sin(a);
    p.tri(bx - nx * 3, byy - ny * 3, bx + nx * 3, byy + ny * 3, bx + ux * 16, byy + uy * 16, RG.steel);
    p.tri(bx, byy, bx + nx * 3, byy + ny * 3, bx + ux * 16, byy + uy * 16, RG.bone);
    p.line(bx + nx * 3, byy + ny * 3, bx + ux * 16, byy + uy * 16, RG.edge, 1);
    p.px(bx + ux * 17, byy + uy * 17, '#ffffff');
    if (o.trail) for (let i = 1; i <= o.trail; i++) p.px(bx + ux * (16 + i * 2) - ux * 0, byy + uy * (16 + i * 2) + i % 2, i % 2 ? RG.glow : RG.cloakHi);
  }
}
function buildRegent(bank) {
  const W = 170, H = 104;
  const G = (x, y, a, len = 52) => ({ x, y, a, len });
  const walk = [0, 1, 2, 3, 4, 5].map((i) => { const s = Math.sin(i / 6 * Math.PI * 2); return { legs: [[s * 3, Math.max(0, s * 2)], [-s * 3, Math.max(0, -s * 2)]], bob: i % 3 === 0 ? 1 : 0, sway: 2 + s * 2, g: G(10, -26, -74 + s * 3) }; });
  const set = {
    kneel: [{ kneel: 12, lean: 4, headDy: 5, g: G(10, -10, -88, 48), sway: 0 }, { kneel: 13, lean: 4, headDy: 6, g: G(10, -10, -88, 48), sway: 1 }],
    idle: [0, 1, 2, 3].map((i) => ({ bob: i === 2 ? 1 : 0, sway: 2 + (i % 2) * 2, g: G(10, -26, -76 + (i % 2) * 2) })),
    walk,
    thrustWind: [{ lean: -2, g: G(2, -28, -12, 52), sway: 3 }, { lean: -4, g: G(-6, -28, -4, 52), sway: 4 }, { lean: -5, g: G(-10, -27, 0, 54), sway: 5, trail: 0 }],
    thrust: [{ lean: 4, g: G(18, -28, 0, 56), sway: 6, trail: 2 }, { lean: 6, g: G(30, -28, 0, 56), sway: 8, trail: 4 }, { lean: 5, g: G(26, -28, 2, 56), sway: 7, trail: 2 }],
    sweepWind: [{ lean: -2, g: G(2, -34, -120, 50), sway: 3 }, { lean: -4, g: G(-6, -42, -150, 50), sway: 4 }, { lean: -5, g: G(-10, -44, -165, 52), sway: 5 }],
    sweep: [{ lean: 2, g: G(10, -30, -70, 54), sway: 5, trail: 2 }, { lean: 5, g: G(22, -16, 10, 56), sway: 8, trail: 5 }, { lean: 5, g: G(24, -12, 28, 56), sway: 7, trail: 3 }],
    rendWind: [{ lean: -3, g: G(-4, -36, -130, 50), sway: 4 }, { lean: -4, g: G(-8, -42, -112, 52), sway: 5 }, { lean: -5, g: G(-10, -46, -100, 54), sway: 6 }],
    rend: [{ lean: 3, g: G(8, -36, -40, 54), sway: 6, trail: 2 }, { lean: 6, g: G(18, -24, 25, 56), sway: 8, trail: 4 }, { lean: 6, g: G(20, -16, 50, 56), sway: 7, trail: 2 }],
    castWind: [{ raise: true, raiseH: 0, g: G(12, -20, 90, 44), lean: -1, sway: 3 }, { raise: true, raiseH: 6, orb: 1, g: G(12, -20, 90, 44), lean: -2, sway: 4 }, { raise: true, raiseH: 10, orb: 2, g: G(12, -20, 90, 44), lean: -2, sway: 5 }],
    cast: [{ raise: true, raiseH: 12, orb: 2, g: G(12, -20, 90, 44), lean: 2, sway: 6 }, { raise: true, raiseH: 8, orb: 1, g: G(12, -20, 90, 44), lean: 1, sway: 5 }],
    phase: [{ raise: true, raiseH: 10, orb: 2, halo: true, spin: 0, g: G(12, -30, -60, 48), sway: 7 }, { raise: true, raiseH: 12, orb: 3, halo: true, spin: 0.4, g: G(12, -30, -60, 48), sway: 9 }],
    stagger: [{ lean: -4, headDy: 4, kneel: 3, g: G(8, -12, 25, 46), sway: 1 }, { lean: -5, headDy: 5, kneel: 4, g: G(8, -10, 30, 46), sway: 0 }],
    recover: [{ lean: 3, g: G(16, -28, 0, 56), sway: 5 }, { lean: 1, g: G(12, -26, -50, 54), sway: 3 }],
    dying: [{ kneel: 8, lean: -2, headDy: 3, g: G(8, -10, 40, 46), sway: 1 }, { kneel: 14, lean: -4, headDy: 6, g: G(8, -6, 60, 46), sway: 0 }, { kneel: 16, lean: -6, headDy: 8, g: G(6, -4, 80, 46), sway: 0 }, 'LYING'],
  };
  for (const ph of [1, 2]) {
    const pre = ph === 1 ? 'regent' : 'regent2';
    for (const [name, list] of Object.entries(set)) {
      if (ph === 2 && name === 'kneel') continue;
      const out = list.map((o) => {
        if (o === 'LYING') return mk(W, H, (p) => { // the Regent's remains: a heap of robe, his crown beside it, the glaive fallen
          const cx = 85, by = H - 1;
          p.tri(cx - 26, by, cx + 22, by, cx - 2, by - 12, RG.cloakLo); p.tri(cx - 18, by, cx + 14, by, cx - 2, by - 9, RG.cloak);
          p.rect(cx - 10, by - 4, 18, 3, RG.plate); p.rect(cx - 10, by - 4, 18, 1, RG.plateHi); p.disc(cx + 18, by - 2, 2, RG.bone);
          p.rect(cx + 24, by - 3, 8, 1, RG.gold); for (let i = 0; i < 4; i++) p.tri(cx + 24 + i * 2, by - 3, cx + 26 + i * 2, by - 3, cx + 25 + i * 2, by - 7, RG.crown);
          polar(p, cx - 36, by - 1, 0, 50, '#3a2a22', 2); p.tri(cx + 12, by - 3, cx + 12, by + 0, cx + 30, by - 1, RG.steel); p.line(cx + 12, by - 3, cx + 30, by - 1, RG.edge, 1);
        });
        return mk(W, H, (p, w, h) => drawRegent(p, w, h, o, ph));
      });
      bank.add(`${pre}.${name}`, out);
    }
  }
}

// ======================================================================= pickups + projectile
function buildHollowMisc(bank) {
  bank.add('pick.fragment', [0, 1, 2].map((f) => { const p = new Pix(12, 14);
    p.rect(2, 2 + (f === 1 ? 0 : 0), 8, 10, '#cfbf9a'); p.rect(2, 2, 8, 1, '#efe2b8'); p.rect(2, 11, 8, 1, '#8a7a5a');
    p.rect(1, 1, 10, 2, '#8a6347'); p.rect(1, 11, 10, 2, '#8a6347');
    for (let i = 0; i < 3; i++) p.rect(3, 5 + i * 2, 5 - (i % 2), 1, '#54382b');
    p.disc(8, 10, 1, '#a8142a'); p.px(f, 0, '#ffd75a'); outline(p.canvas); return p.canvas; }));
  bank.add('pick.sigil', [0, 1, 2, 3].map((f) => { const p = new Pix(18, 18);
    p.disc(9, 9, 7, '#4a0a14'); p.disc(9, 9, 5, '#a8142a'); p.disc(9, 9, 3, '#2a060c');
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + f * 0.2; p.tri(9 + Math.cos(a) * 5 - 1, 9 + Math.sin(a) * 5, 9 + Math.cos(a) * 5 + 1, 9 + Math.sin(a) * 5, 9 + Math.cos(a) * 9, 9 + Math.sin(a) * 9, '#ffd75a'); }
    p.px(9, 9, '#ff5a4a'); p.px(8, 9, '#ff9a8a'); outline(p.canvas); return p.canvas; }));
  bank.add('proj.orbC', [0, 1, 2].map((f) => { const p = new Pix(12, 12);
    p.disc(6, 6, 4, '#7a0e1e'); p.disc(6, 6, 3, '#d42a3c'); p.disc(6, 6, 1, '#ffd0c0');
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + f * 0.6; p.px(6 + Math.cos(a) * 5, 6 + Math.sin(a) * 5, '#ff5a4a'); p.px(6 + Math.cos(a) * 6, 6 + Math.sin(a) * 6, '#a8142a'); }
    return p.canvas; }));
}

export function buildHollow(bank) {
  buildPenitent(bank); buildGargoyle(bank); buildBulwark(bank); buildRegent(bank); buildHollowMisc(bank);
}

// ======================================================================= frame selection (renderer calls these for the new types)
const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));

export function hollowEnemyFrame(e, time) {
  const t = e.type, st = e.state, atk = e.atk, pick = (name, idx) => ({ key: `${t}.${name}`, idx });
  const loop = (fps, n) => Math.floor(time * fps + e.bob) % n, moving = Math.abs(e.vx) > 8;
  if (st === 'dead') { const d = e.deadT; return pick('dead', d < 0.12 ? 0 : d < 0.32 ? 1 : d < 0.7 ? 2 : 3); }
  if (st === 'stagger') return pick('stagger', Math.floor(time * 6) % 2);
  if (st === 'hurt') return pick('hurt', 0);
  if (t === 'penitent') {
    const nm = atk && atk.name === 'spin' ? 'Spin' : 'Lash';
    if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
    if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
    if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    return moving ? pick('walk', loop(9, 6)) : pick('idle', Math.floor(time * 3 + e.bob) % 4);
  }
  if (t === 'bulwark') {
    const nm = atk && atk.name === 'crush' ? 'Crush' : 'Bash';
    if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
    if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
    if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    return moving ? pick('walk', loop(8, 6)) : pick('idle', Math.floor(time * 3 + e.bob) % 4);
  }
  // gargoyle
  if (st === 'perched') return pick('perch', Math.floor(time * 1.3 + e.bob) % 2);
  if (st === 'windup' && e.leap) return e.leap.kind === 'drop' ? pick('windupDrop', Math.floor(time * 16) % 2) : pick('windup', prog(e.leap.t, e.leap.win, 3));
  if (st === 'air') return pick('air', e.vy < 0 ? 0 : 1);
  if (st === 'crash') return pick('crash', e.stateT < 0.25 ? 0 : 1);
  if (st === 'windup' && atk) return pick('windupRake', prog(atk.t, atk.def.windup, 3));
  if (st === 'attack' && atk) return pick('attackRake', prog(atk.t, atk.def.active, 3));
  if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
  return moving ? pick('walk', loop(11, 6)) : pick('idle', Math.floor(time * 3 + e.bob) % 4);
}

export function regentFrame(b, time) {
  const k = b.phase === 2 ? 'regent2' : 'regent', m = b.move, atk = b.atk, st = b.state;
  const pick = (name, idx) => ({ key: `${k}.${name}`, idx });
  switch (st) {
    case 'dormant': return { key: 'regent.kneel', idx: Math.floor(time * 1.5) % 2 };
    case 'intro': return b.stateT < 1.0 ? { key: 'regent.kneel', idx: 0 } : b.stateT < 1.5 ? { key: 'regent.idle', idx: 0 } : { key: 'regent.thrust', idx: b.stateT < 1.65 ? 0 : 1 };
    case 'phase': return pick('phase', Math.floor(time * 8) % 2);
    case 'stagger': return pick('stagger', Math.floor(time * 5) % 2);
    case 'dying': return { key: `${k}.dying`, idx: Math.min(3, Math.floor(b.dyingT / 0.95)) };
    case 'dead': return { key: `${k}.dying`, idx: 3 };
    case 'windup':
      if (m) { if (m.name === 'veil' || (m.name === 'cross' && m.phase !== 'cast')) return pick('idle', 0); const w = b.def.attacks[m.name].windup * (b.phase === 2 ? 0.9 : 1); return pick('castWind', prog(m.t, w, 3)); }
      return pick((atk ? atk.name : 'thrust') + 'Wind', atk ? prog(atk.t, atk.def.windup, 3) : 0);
    case 'attack':
      if (m) return pick('cast', m.t < 0.15 ? 0 : 1);
      return pick(atk ? atk.name : 'thrust', atk ? prog(atk.t, atk.def.active, 3) : 1);
    case 'recover':
      if (m) return pick('cast', 1);
      return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    default: return Math.abs(b.vx) > 8 ? pick('walk', Math.floor(time * 7) % 6) : pick('idle', Math.floor(time * 3) % 4);
  }
}
