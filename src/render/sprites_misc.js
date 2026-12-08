// Slash effects, projectiles, pickups, checkpoint lantern and weapon icons (all procedural).
import { Pix, outline, PAL } from './pix.js';

const rad = (d) => (d * Math.PI) / 180;

const FX_PAL = {
  n: { hi: '#ffffff', mid: '#c4ecff', lo: '#7ec0e8' },
  o: { hi: '#fff1b0', mid: '#ff9a8a', lo: '#d42a3c' },
  kn: { hi: '#fff1b0', mid: '#ffd75a', lo: '#a8761a' },
};

const ARCS = {
  slash1: { r: 24, a0: -75, a1: 40, th: 6, k: false },
  slash2: { r: 24, a0: 55, a1: -50, th: 6, k: false },
  slash3: { r: 30, a0: -135, a1: 45, th: 9, k: false },
  slashAir: { r: 24, a0: -40, a1: 105, th: 7, k: false },
  slashHeavy: { r: 35, a0: -150, a1: 50, th: 12, k: false },
  slashSpin: { r: 34, a0: -200, a1: 160, th: 6, k: false },
  kslash1: { r: 34, a0: -85, a1: 45, th: 10, k: true },
  kslash2: { r: 38, a0: 60, a1: -60, th: 12, k: true },
  kslashHeavy: { r: 44, a0: -160, a1: 60, th: 15, k: true },
  kslashAir: { r: 34, a0: -40, a1: 110, th: 11, k: true },
};

function arcFrame(def, pal, frame) {
  const S = Math.ceil(def.r * 2 + def.th * 2 + 6);
  const p = new Pix(S, S);
  const cx = S / 2, cy = S / 2;
  const [t0, t1, ts] = [[0, 0.6, 1], [0.1, 1, 0.85], [0.55, 1, 0.5]][frame];
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = t0 + (t1 - t0) * (i / steps);
    const ang = def.a0 + (def.a1 - def.a0) * t;
    const th = Math.max(1, Math.round(def.th * ts * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.7)));
    const x = cx + Math.cos(rad(ang)) * def.r, y = cy + Math.sin(rad(ang)) * def.r;
    const col = t > 0.75 ? pal.hi : t > 0.4 ? pal.mid : pal.lo;
    p.disc(x, y, Math.max(0, Math.round(th / 2)), col);
    if (th > 4) p.disc(x, y, Math.round(th / 2) - 2, pal.hi);
  }
  return { canvas: p.canvas, ox: cx, oy: cy };
}

function thrustFrame(pal, frame, k) {
  const S = 52; const p = new Pix(S, 26);
  const L = [18, 38, 30][frame];
  for (let i = -1; i <= 1; i++) { p.line(S / 2 - L / 2 - 4 + frame * 4, 13 + i * 3, S / 2 + L / 2 + 4, 13 + i * 3, i === 0 ? pal.hi : pal.mid, i === 0 ? (k ? 3 : 2) : 1); }
  p.px(S / 2 + L / 2 + 5, 13, pal.hi);
  return { canvas: p.canvas, ox: 0, oy: 13 };
}

function buildSlashes(bank) {
  const fx = {};
  for (const [name, def] of Object.entries(ARCS)) {
    for (const v of ['n', 'o']) {
      const pal = v === 'o' ? FX_PAL.o : def.k ? FX_PAL.kn : FX_PAL.n;
      const fr = [0, 1, 2].map((f) => arcFrame(def, pal, f));
      bank.add(`fx.${name}.${v}`, fr.map((f) => f.canvas));
      fx[`${name}.${v}`] = { ox: fr[0].ox, oy: fr[0].oy };
    }
  }
  for (const [name, k] of [['thrust', false], ['kthrust', true]]) {
    for (const v of ['n', 'o']) {
      const pal = v === 'o' ? FX_PAL.o : k ? FX_PAL.kn : FX_PAL.n;
      const fr = [0, 1, 2].map((f) => thrustFrame(pal, f, k));
      bank.add(`fx.${name}.${v}`, fr.map((f) => f.canvas));
      fx[`${name}.${v}`] = { ox: 0, oy: fr[0].oy };
    }
  }
  bank.fxAnchors = fx;
}

function buildProjectiles(bank) {
  // magic bolt: pale blue core with a tail (faces right)
  for (const [key, c1, c2, c3] of [['bolt', PAL.p4, PAL.p3, PAL.p1], ['boltOath', PAL.y4, PAL.r5, PAL.r3]]) {
    const frames = [0, 1].map((f) => {
      const p = new Pix(16, 9);
      p.rect(0, 4 - f, 6, 1 + f * 2, c3); p.rect(4, 3, 5, 3, c2); p.rect(8, 2, 4, 5, c2); p.rect(9, 3, 4, 3, c1); p.px(13, 4, c1);
      p.px(2, 2 + f, c3); p.px(3, 6 - f, c3);
      return p.canvas;
    });
    bank.add(`proj.${key}`, frames);
  }
  // arrow
  const a = new Pix(12, 5);
  a.line(0, 2, 9, 2, PAL.b3, 1); a.px(0, 1, PAL.g6); a.px(0, 3, PAL.g6); a.px(1, 1, PAL.g6); a.px(1, 3, PAL.g6);
  a.px(9, 1, PAL.g7); a.px(9, 3, PAL.g7); a.px(10, 2, PAL.g7); a.px(11, 2, PAL.y3);
  bank.add('proj.arrow', [a.canvas]);
  // priest orb (pale blue, pulsing)
  bank.add('proj.orb', [0, 1, 2].map((f) => {
    const p = new Pix(12, 12);
    p.disc(6, 6, 4 + (f === 1 ? 1 : 0), PAL.p1); p.disc(6, 6, 3, PAL.p3); p.disc(6, 6, 1, PAL.p4);
    p.px(2 + f, 2, PAL.p4); p.px(10 - f, 9, PAL.p3);
    return p.canvas;
  }));
  // ground waves: boss wave is RED (dodge), king's ruin wave is gold
  for (const [key, outer, inner, tip] of [['wave', PAL.r3, PAL.r5, PAL.r6], ['kwave', PAL.y1, PAL.y3, PAL.y4]]) {
    bank.add(`proj.${key}`, [0, 1, 2].map((f) => {
      const p = new Pix(20, 18);
      for (let y = 0; y < 16; y++) {
        const w = Math.round(9 * Math.sin((y / 15) * Math.PI) + (f === 1 ? 1 : 0));
        const x0 = 10 - Math.round(w * 0.35), x1 = 10 + w;
        p.rect(x0, 17 - y - 1, Math.max(1, x1 - x0), 1, y % 5 === f ? inner : outer);
        p.px(x1 - 1, 17 - y - 1, tip);
      }
      p.rect(2, 16, 16, 2, outer); p.px(14 + f, 16, tip);
      return p.canvas;
    }));
  }
}

function buildPickups(bank) {
  // Ember flask (heal item)
  bank.add('pick.heal', [0, 1].map((f) => {
    const p = new Pix(12, 14);
    p.rect(3, 4, 6, 8, PAL.r2); p.rect(4, 5, 4, 6, PAL.r4); p.rect(4, 5, 1, 5, PAL.r6); p.rect(4, 2, 4, 3, PAL.g6); p.rect(5, 0, 2, 2, PAL.b2);
    p.px(6 + f, 7 + f, PAL.y4); p.rect(3, 11, 6, 1, PAL.r1);
    outline(p.canvas); return p.canvas;
  }));
  bank.add('pick.ember', [0, 1].map((f) => { const p = new Pix(10, 10); p.disc(5, 5, 3, PAL.r3); p.disc(5, 5 - f * 0, 2, PAL.r5); p.px(5, 4, PAL.y4); outline(p.canvas); return p.canvas; }));
  bank.add('pick.soul', [0, 1, 2].map((f) => { const p = new Pix(10, 12); p.disc(5, 6, 2 + (f === 1 ? 1 : 0), PAL.p3); p.disc(5, 6, 1, PAL.p4); p.px(5, 2 - f % 2, PAL.p2); p.px(5, 10 - (f + 1) % 2, PAL.p1); return p.canvas; }));
  // Hidden relic: the Kingsbone Seal fragment
  bank.add('pick.relic', [0, 1, 2, 3].map((f) => {
    const p = new Pix(16, 16);
    p.disc(8, 8, 6, PAL.y0); p.disc(8, 8, 5, PAL.y1); p.disc(8, 8, 3, PAL.y3);
    p.line(8, 2, 8, 14, PAL.y4, 1); p.line(2, 8, 14, 8, PAL.y4, 1);
    p.px(8 + (f - 1.5) * 2, 8, PAL.r5); p.px(8, 8 + (f - 1.5) * 2, PAL.r5);
    outline(p.canvas); return p.canvas;
  }));
  // King's Ruin reward icon (large floating greatsword)
  bank.add('pick.weapon', [0, 1].map((f) => {
    const p = new Pix(22, 26);
    p.rect(10, 1, 3, 17, PAL.g3); p.rect(11, 1, 1, 16, PAL.g6); p.px(11, 5, PAL.y3); p.px(11, 9, PAL.y3); p.px(11, 13, PAL.y3);
    p.rect(5, 18, 13, 2, PAL.y2); p.rect(10, 20, 3, 4, PAL.b2); p.rect(9, 24, 5, 1, PAL.y2); p.px(5, 17, PAL.y3); p.px(17, 17, PAL.y3);
    if (f) { p.px(8, 6, PAL.y4); p.px(15, 12, PAL.y4); }
    outline(p.canvas); return p.canvas;
  }));
}

function buildLantern(bank) {
  const base = (p) => {
    p.rect(4, 8, 2, 20, PAL.g2); p.rect(2, 26, 6, 3, PAL.g3); p.rect(1, 28, 8, 2, PAL.g2);
    p.rect(1, 2, 8, 2, PAL.g3); p.rect(2, 4, 6, 8, PAL.g1); p.rect(2, 12, 6, 1, PAL.g3); p.px(5, 1, PAL.g4); p.rect(0, 5, 2, 1, PAL.g3);
  };
  bank.add('lantern.off', [(() => { const p = new Pix(10, 30); base(p); p.rect(3, 5, 4, 6, '#0b0a10'); outline(p.canvas); return p.canvas; })()]);
  bank.add('lantern.on', [0, 1, 2].map((f) => {
    const p = new Pix(10, 30); base(p);
    p.rect(3, 5, 4, 6, PAL.y2); p.rect(4, 6 + (f === 1 ? 0 : 1), 2, 4 - (f === 1 ? 0 : 1), PAL.y4); p.px(5, 4 - (f % 2), PAL.y3);
    outline(p.canvas); return p.canvas;
  }));
}

function buildIcons(bank) {
  const sword = (len, th, hiCol, goldInlay) => {
    const p = new Pix(18, 18);
    for (let i = 0; i < len; i++) { p.rect(13 - i * 0.7 - th / 2, 2 + i * 0.75, th, th, PAL.g6); p.px(13 - i * 0.7 - th / 2, 2 + i * 0.75, hiCol); if (goldInlay && i % 4 === 2) p.px(13 - i * 0.7, 2 + i * 0.75, PAL.y3); }
    p.line(4, 12, 8, 16, PAL.b3, 2); p.line(5, 10, 10, 14, PAL.y2, 1);
    outline(p.canvas); return p.canvas;
  };
  bank.add('icon.gravekeeper', [sword(14, 2, PAL.g7, false)]);
  bank.add('icon.kings_ruin', [sword(16, 3, PAL.y4, true)]);
}

export function buildMisc(bank) {
  buildSlashes(bank);
  buildProjectiles(bank);
  buildPickups(bank);
  buildLantern(bank);
  buildIcons(bank);
}
