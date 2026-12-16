// THE CHAINWARDEN (Hollow miniboss): a hunched gaoler in a cage-helm, wrapped in chains, carrying a lantern-cage on a long pole.
// Silhouette: wide hunched shoulders, a pole rising behind the head with a hanging cage and ember inside, one chain arm.
// Frames: cw.* (calm) and cw2.* (enraged: eyes white-hot, lantern burns red).
import { Pix, outline, PAL, padBottom, rot90 } from './pix.js';

const INK = PAL.ink;
const mk = (W, H, fn) => { const p = new Pix(W, H); fn(p, W, H); outline(p.canvas, INK); return p.canvas; };
const polar = (x, y, deg, len) => { const a = deg * Math.PI / 180; return [x + Math.cos(a) * len, y + Math.sin(a) * len]; };
const sinw = (i, n) => Math.sin(i / n * Math.PI * 2);
const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));
const C = { iron: '#3c4252', hi: '#6a7088', lo: '#20232e', cloak: '#2a2f3c', cloakHi: '#454c60', chain: '#a4aabe', chainLo: '#5a6074', rust: '#6a3a2a', ember: '#ff7a3a', hot: '#ffd070', white: '#fff4d0', eye: '#ff3030', bone: '#c8bba8', stone: '#6a6670', stoneHi: '#8a8692', stoneLo: '#44424c' };

function drawWarden(p, W, H, o = {}) {
  const rage = !!o.rage, stone = o.stone || 0;
  const cx = Math.floor(W / 2) - 4, by = H - 1, lean = o.lean ?? 0, cr = o.crouch ?? 0, bob = o.bob ?? 0;
  const col = (k, s) => (stone > 0.5 ? s : C[k]);
  const cloak = col('cloak', C.stone), cloakHi = col('cloakHi', C.stoneHi), iron = col('iron', C.stoneLo), hi = col('hi', C.stoneHi), lo = col('lo', C.stoneLo);
  const legs = o.legs ?? [[0, 0], [0, 0]];
  const top = by - 44 + cr + bob;
  // legs with shackles
  legs.forEach(([fx, lift], i) => { const hx = cx - 5 + i * 9; p.line(hx, by - 18 + cr, hx + fx, by - lift, iron, 7); p.rect(hx + fx - 4, by - lift - 2, 9, 3, lo); p.rect(hx + fx - 3, by - lift - 9, 7, 2, C.chainLo); });
  // hunched cloak torso
  p.tri(cx - 15 + lean, top + 12, cx + 15 + lean, top + 12, cx + 3 + lean * 0.5, by - 12 + cr, cloak);
  p.rect(cx - 13 + lean, top + 7, 26, 14, cloak); p.rect(cx - 13 + lean, top + 7, 26, 2, cloakHi); p.rect(cx + 11 + lean, top + 9, 2, 12, lo);
  // chains criss-crossing the chest
  for (let i = 0; i < 12; i++) { p.px(cx - 11 + lean + i * 2, top + 9 + i, stone > 0.5 ? C.stoneHi : C.chain); p.px(cx + 11 + lean - i * 2, top + 9 + i, stone > 0.5 ? C.stoneHi : C.chainLo); }
  p.rect(cx - 2 + lean, top + 14, 5, 5, stone > 0.5 ? C.stoneLo : C.rust); p.px(cx + lean, top + 16, stone > 0.5 ? C.stone : C.hot);   // padlock on the chest
  // pauldrons
  p.disc(cx - 14 + lean, top + 8, 5, iron); p.disc(cx + 14 + lean, top + 8, 5, iron); p.px(cx - 16 + lean, top + 5, hi); p.px(cx + 12 + lean, top + 5, hi);
  // cage-helm head, bowed
  const hx = cx + 2 + lean, hy = top + 1 + (o.bow ?? 0);
  p.rect(hx - 6, hy - 7, 13, 14, iron); p.rect(hx - 6, hy - 7, 13, 2, hi);
  for (let i = 0; i < 4; i++) p.rect(hx - 4 + i * 3, hy - 5, 1, 11, lo);                                   // cage bars
  const eye = stone > 0.5 ? C.stoneLo : rage ? C.white : C.eye, e2 = o.wake ? (stone > 0.5 ? C.stoneLo : C.eye) : eye;
  p.rect(hx - 3, hy - 1, 3, 2, e2); p.rect(hx + 2, hy - 1, 3, 2, e2);
  // the lantern pole behind the head: the whole silhouette hangs on this
  const a = o.a ?? -112, sx = cx - 6 + lean, sy = top + 6;
  const [px2, py2] = polar(sx, sy, a, 34);
  p.line(sx, sy, px2, py2, stone > 0.5 ? C.stoneLo : '#5a4030', 2);
  const cgx = Math.round(px2), cgy = Math.round(py2);
  p.line(cgx, cgy, cgx, cgy + 5, C.chainLo, 1);
  p.rect(cgx - 5, cgy + 5, 11, 13, stone > 0.5 ? C.stoneLo : iron); p.rect(cgx - 4, cgy + 6, 9, 11, '#0c0a0e');
  for (let i = 0; i < 4; i++) p.rect(cgx - 4 + i * 3, cgy + 6, 1, 11, hi);
  if (stone < 0.5) { p.disc(cgx, cgy + 12, rage ? 4 : 3, rage ? '#d42a3c' : C.ember); p.disc(cgx, cgy + 12, rage ? 2 : 1, rage ? C.white : C.hot); }
  // chain arm (front): holds a coiled chain; sweep/hook extend it along the floor
  const ax = cx + 14 + lean, ay = top + 12, ext = o.ext ?? 0, up = o.armUp ?? 0;
  const hxd = ax + 8 + ext * 0.0, hyd = ay + 12 - up;
  p.line(ax, ay, hxd, hyd, cloak, 6); p.disc(hxd, hyd, 4, iron);
  if (o.coil) { for (let i = 0; i < 3; i++) p.disc(hxd + 2, hyd + 1 + i * 2, 3, i % 2 ? C.chainLo : C.chain); }
  if (ext > 0) {
    const ex = Math.min(W - 3, hxd + ext), ey = o.hook ? by - 4 : by - 3;
    for (let x = hxd; x < ex; x += 3) { const y = hyd + (ey - hyd) * ((x - hxd) / (ex - hxd)) ** 0.6; p.px(x, y, (x / 3 | 0) % 2 ? C.chain : C.chainLo); p.px(x + 1, y + 1, C.chainLo); }
    if (o.hook) { p.tri(ex - 1, ey - 5, ex + 3, ey - 1, ex - 1, ey + 3, C.hi); p.rect(ex - 3, ey - 1, 4, 2, C.chain); } else p.disc(ex, ey, 3, C.rust);
  }
  // off arm: hangs, chained to the hip
  p.line(cx - 13 + lean, top + 10, cx - 15 + lean + (o.off ?? 0), top + 24, cloak, 5); p.disc(cx - 15 + lean + (o.off ?? 0), top + 25, 3, lo);
  if (o.tangle) { for (let i = 0; i < 8; i++) { p.px(cx - 14 + i * 4, by - 2 + (i % 2), C.chain); p.px(cx - 13 + i * 4, by - 1, C.chainLo); } }
}

const SP = (o) => ({ ...o });
function buildWarden(bank) {
  const W = 120, H = 72;
  for (const [pre, rage] of [['cw', false], ['cw2', true]]) {
    const d = (p, w, h, pose) => drawWarden(p, w, h, { rage, ...pose });
    const set = {
      statue: [SP({ stone: 1, crouch: 4, lean: 2, bow: 3, a: -100 })],
      wake: [SP({ stone: 1, crouch: 4, lean: 2, bow: 3, a: -100 }), SP({ stone: 0, crouch: 4, lean: 1, bow: 3, a: -104, wake: 1 }), SP({ crouch: 2, bow: 2, a: -108, wake: 1 }), SP({ crouch: 0, a: -112 })],
      idle: [0, 1, 2, 3].map((i) => SP({ bob: i === 2 ? 1 : 0, a: -112 + sinw(i, 4) * 4, coil: 1 })),
      walk: [0, 1, 2, 3, 4, 5].map((i) => SP({ legs: [[sinw(i, 6) * 3, Math.max(0, sinw(i, 6) * 3)], [-sinw(i, 6) * 3, Math.max(0, -sinw(i, 6) * 3)]], bob: i % 3 === 0 ? 1 : 0, a: -112 + sinw(i, 6) * 3, coil: 1 })),
      slamWind: [{ lean: -2, a: -140, coil: 1 }, { lean: -4, a: -165, crouch: 1, coil: 1 }, { lean: -6, a: -190, crouch: 2, coil: 1 }],
      slam: [{ lean: 4, a: -60, crouch: 2 }, { lean: 7, a: 30, crouch: 3 }, { lean: 7, a: 62, crouch: 3 }],
      sweepWind: [{ lean: -2, a: -118, coil: 1, armUp: 2 }, { lean: -4, a: -122, crouch: 1, coil: 1, armUp: 6 }, { lean: -6, a: -126, crouch: 2, coil: 1, armUp: 9 }],
      sweep: [{ lean: 5, a: -100, ext: 34, crouch: 2 }, { lean: 7, a: -96, ext: 62, crouch: 3 }, { lean: 6, a: -98, ext: 66, crouch: 2 }],
      hookWind: [{ lean: -2, a: -118, coil: 1, armUp: 4 }, { lean: -4, a: -124, coil: 1, armUp: 8, crouch: 1 }, { lean: -5, a: -128, armUp: 10, crouch: 2 }],
      hook: [{ lean: 6, a: -100, ext: 60, hook: 1, crouch: 2 }, { lean: 6, a: -98, ext: 66, hook: 1, crouch: 2 }],
      recover: [{ lean: 4, a: -90, crouch: 2 }, { lean: 2, a: -100, crouch: 1 }],
      tangled: [{ lean: 6, crouch: 5, bow: 3, a: -80, ext: 40, hook: 1, tangle: 1 }, { lean: 7, crouch: 6, bow: 4, a: -76, ext: 40, hook: 1, tangle: 1 }],
      hurt: [{ lean: -3, bob: 1, a: -108 }],
      stagger: [{ lean: -4, bob: 2, crouch: 5, bow: 3, a: -60 }, { lean: -5, bob: 3, crouch: 7, bow: 4, a: -50 }],
    };
    for (const [name, list] of Object.entries(set)) bank.add(`${pre}.${name}`, list.map((pose) => mk(W, H, (p) => d(p, W, H, pose))));
    const lying = mk(60, 56, (p) => d(p, 60, 56, { lean: -4, bob: 3, crouch: 6, a: -40 })), L = padBottom(rot90(lying, true), W, H);
    bank.add(`${pre}.dying`, [mk(W, H, (p) => d(p, W, H, { lean: -4, crouch: 5, bob: 2, a: -60, bow: 3 })), mk(W, H, (p) => d(p, W, H, { lean: -6, crouch: 10, bob: 4, a: -40, bow: 4, legs: [[-3, 0], [3, 0]] })), L, L]);
  }
}
export { buildWarden };

export function wardenFrame(e, time) {
  const pre = e.enraged ? 'cw2' : 'cw', st = e.state, atk = e.atk, pick = (name, idx) => ({ key: `${pre}.${name}`, idx });
  switch (st) {
    case 'statue': return { key: 'cw.statue', idx: 0 };
    case 'waking': return { key: 'cw.wake', idx: Math.min(3, Math.floor(e.stateT / (e.def.wakeTime / 4))) };
    case 'dead': return pick('dying', e.deadT < 0.15 ? 0 : e.deadT < 0.4 ? 1 : 3);
    case 'stagger': return pick('stagger', Math.floor(time * 5) % 2);
    case 'tangled': return pick('tangled', Math.floor(time * 4) % 2);
    case 'hurt': return pick('hurt', 0);
    case 'windup': return pick((atk?.name === 'sweep' ? 'sweep' : atk?.name === 'hook' ? 'hook' : 'slam') + 'Wind', atk ? prog(atk.t, atk.def.windup, 3) : 0);
    case 'attack': return atk?.name === 'hook' ? pick('hook', Math.floor(atk.t * 12) % 2) : pick(atk?.name === 'sweep' ? 'sweep' : 'slam', atk ? prog(atk.t, atk.def.active, 3) : 1);
    case 'recover': return atk && atk.name === 'parried' ? pick('stagger', 0) : atk && atk.name === 'sweep' ? pick('sweep', 2) : pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    default: return Math.abs(e.vx) > 8 ? pick('walk', Math.floor(time * 6) % 6) : pick('idle', Math.floor(time * 3) % 4);
  }
}
