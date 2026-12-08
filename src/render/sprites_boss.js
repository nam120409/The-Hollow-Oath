// THE BELLKEEPER sprite: a gigantic armored knight with a massive bell fused to his back.
import { Pix, outline, rot90, padBottom, PAL } from './pix.js';

const rad = (d) => (d * Math.PI) / 180;
const W = 96, H = 84;

const BC = {
  iron: '#3a3945', ironHi: '#777485', ironLo: '#1f1e27', ironDk: '#16151c',
  bronze: '#8a6347', bronzeHi: '#e0a824', bronzeLo: '#54382b', gold: '#ffd75a', goldHi: '#fff1b0',
  rust: '#6e4a38', cloth: '#4a0a14', clothHi: '#7a0e1e', eye: '#ffd75a', skin: '#a19eb0',
};

function drawBell(p, bx, by, swing, glow, cracked) {
  // The bell hangs fused to his back: big bronze dome with rim and clapper, drawn behind/left of the body.
  const rx = 17, ry = 22;
  p.ellipse(bx, by, rx, ry, BC.bronzeLo);
  p.ellipse(bx - 2, by - 2, rx - 3, ry - 3, BC.bronze);
  // highlight band
  for (let i = 0; i < 18; i++) p.px(bx - rx + 5 + (i % 3 === 0 ? 1 : 0), by - 14 + i, BC.bronzeHi);
  // iron straps / bands
  p.rect(bx - rx + 1, by + 6, rx * 2 - 1, 2, BC.ironLo); p.rect(bx - rx + 1, by - 6, rx * 2 - 1, 1, BC.ironLo);
  // rim
  p.rect(bx - rx - 1, by + ry - 3, rx * 2 + 2, 4, BC.bronzeLo); p.rect(bx - rx - 1, by + ry - 3, rx * 2 + 2, 1, BC.bronzeHi);
  // clapper swings
  const cx = bx + Math.sin(rad(swing)) * 9, cy = by + ry + 2;
  p.line(bx, by + ry - 2, cx, cy, BC.ironLo, 2); p.disc(cx, cy + 2, 3, BC.iron); p.px(cx - 1, cy + 1, BC.ironHi);
  // crack in phase 2
  if (cracked) { p.line(bx + 2, by - ry + 4, bx - 2, by - 6, BC.ironDk, 1); p.line(bx - 2, by - 6, bx + 3, by + 2, BC.ironDk, 1); p.line(bx + 3, by + 2, bx - 1, by + 12, BC.ironDk, 1); p.px(bx, by - 8, BC.gold); p.px(bx + 1, by, BC.gold); p.px(bx + 1, by + 7, BC.gold); }
  if (glow > 0) {
    p.ellipse(bx - 2, by + 2, Math.round(10 * glow) + 2, Math.round(14 * glow) + 2, glow > 0.7 ? BC.gold : BC.bronzeHi);
    if (glow > 0.8) p.ellipse(bx - 2, by + 2, 5, 8, BC.goldHi);
  }
}

function drawBoss(p, pose) {
  const cx = 52, base = H - 1;
  const crouch = pose.crouch || 0, lean = pose.lean || 0, bob = pose.bob || 0;
  const hipY = base - 24 + crouch;
  const shY = hipY - 22 + bob, shX = cx + lean;
  // bell on the back (left, since he faces right)
  drawBell(p, shX - 17, shY + 6 + (pose.bellDy || 0), pose.bellSwing || 0, pose.glow || 0, pose.cracked);

  // back arm
  const ab = pose.armB || { a: 105, r: 16 };
  const bs = [shX - 4, shY + 3];
  const [bhx, bhy] = limb(p, bs[0], bs[1], ab.a, ab.r, BC.ironLo, BC.iron, 6);
  p.rect(bhx - 3, bhy - 3, 6, 6, BC.ironDk);

  // legs
  const legs = pose.legs || [[-5, 0], [6, 0]];
  const leg = (x, fx, lift, col, hi) => {
    const fxp = x + fx, fyp = base - lift;
    const kx = (x + fxp) / 2 + 3, ky = (hipY + fyp) / 2;
    p.line(x, hipY, kx, ky, col, 8); p.line(kx, ky, fxp, fyp - 2, col, 7);
    p.rect(kx - 3, ky - 2, 7, 4, hi);                      // knee plate
    p.rect(fxp - 5, fyp - 4, 12, 5, BC.ironDk);            // sabaton
    p.rect(fxp - 5, fyp - 4, 12, 1, BC.ironHi);
  };
  leg(cx - 4, legs[0][0], legs[0][1], BC.ironLo, BC.iron);

  // torso: broad armored barrel
  for (let r = 0; r < 24; r++) {
    const t = r / 23, x = Math.round(shX + (cx - shX) * t);
    const w = r < 5 ? 22 : r < 18 ? 20 - Math.round(Math.abs(r - 10) * 0.2) : 16;
    p.rect(x - w / 2, shY + r, w, 1, r % 7 === 6 ? BC.ironLo : BC.iron);
    p.px(x + w / 2 - 2, shY + r, BC.ironHi); p.px(x + w / 2 - 1, shY + r, BC.ironHi);
    if (r > 2 && r < 19) p.px(x - w / 2, shY + r, BC.ironDk);
  }
  p.rect(cx - 9, hipY - 3, 18, 3, BC.rust); p.rect(cx - 2, hipY - 3, 4, 3, BC.gold);   // belt buckle
  // tattered crimson tabard
  for (let r = 0; r < 12; r++) { const w = 9 + (r % 3 === 2 ? 1 : 0); p.rect(cx - w / 2 + 2, hipY + r - 4, w, 1, r > 9 ? BC.cloth : BC.clothHi); }
  leg(cx + 4, legs[1][0], legs[1][1], BC.iron, BC.ironHi);
  // pauldron
  p.rect(shX - 6, shY - 3, 16, 7, BC.ironHi); p.rect(shX - 6, shY - 3, 16, 2, '#a19eb0'); p.rect(shX - 6, shY + 3, 16, 1, BC.ironLo);
  for (let i = 0; i < 3; i++) p.px(shX - 3 + i * 5, shY - 5, BC.ironHi);   // spikes
  p.px(shX - 3, shY - 6, BC.ironHi); p.px(shX + 7, shY - 6, BC.ironHi);

  // head: great helm with a single burning slit
  const hx = shX + 3 + (pose.headDx || 0), hy = shY - 8 + (pose.headDy || 0);
  p.rect(hx - 7, hy - 8, 15, 15, BC.iron); p.rect(hx - 7, hy - 8, 15, 3, BC.ironHi); p.rect(hx + 4, hy - 8, 4, 15, BC.ironHi);
  p.rect(hx - 7, hy + 4, 15, 3, BC.ironLo);
  p.rect(hx - 1, hy - 2, 9, 2, BC.ironDk);                                        // visor slit
  p.px(hx + 5, hy - 2, BC.eye); p.px(hx + 6, hy - 2, BC.eye); p.px(hx + 7, hy - 2, BC.goldHi);
  if (pose.glow > 0.5 || pose.rage) { p.px(hx + 4, hy - 2, BC.eye); p.px(hx + 6, hy - 3, BC.gold); p.px(hx + 6, hy - 1, BC.gold); }
  for (let i = 0; i < 4; i++) p.px(hx + 4 + (i % 2) * 2, hy + 1 + i, BC.ironDk);     // breath vents
  p.rect(hx - 1, hy - 11, 3, 4, BC.rust);                                         // short crest
  p.px(hx, hy - 12, BC.gold);

  // front arm + mace/maul
  const af = pose.armF || { a: 70, r: 17 };
  const fs = [shX + 7, shY + 3];
  const [fhx, fhy] = limb(p, fs[0], fs[1], af.a, af.r, BC.iron, BC.ironHi, 7);
  p.rect(fhx - 3, fhy - 3, 6, 6, BC.ironHi); p.px(fhx, fhy, BC.ironDk);
  if (pose.sw !== undefined) {
    // massive iron-bound maul
    const a = rad(pose.sw), dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, L = 34;
    p.line(fhx - dx * 6, fhy - dy * 6, fhx + dx * L, fhy + dy * L, BC.rust, 4);
    p.line(fhx - dx * 6 + nx, fhy - dy * 6 + ny, fhx + dx * L + nx, fhy + dy * L + ny, BC.bronzeHi, 1);
    const hxm = fhx + dx * L, hym = fhy + dy * L;
    p.tri(hxm - nx * 9 - dx * 6, hym - ny * 9 - dy * 6, hxm + nx * 9 - dx * 6, hym + ny * 9 - dy * 6, hxm + dx * 9, hym + dy * 9, BC.iron);
    p.rect(hxm - 6, hym - 6, 12, 12, BC.ironHi);
    p.rect(hxm - 6, hym - 6, 12, 12, BC.ironHi); p.rect(hxm - 5, hym - 5, 10, 10, BC.iron); p.rect(hxm - 4, hym - 4, 4, 4, BC.ironHi);
    p.px(hxm + 2, hym + 2, BC.gold);
    // chain wrapped round the haft
    for (let i = 4; i < L - 8; i += 6) p.px(fhx + dx * i + nx * 2, fhy + dy * i + ny * 2, BC.ironHi);
  }
}

function limb(p, sx, sy, deg, reach, col, hi, th) {
  const a = rad(deg), hx = sx + Math.cos(a) * reach, hy = sy + Math.sin(a) * reach;
  let mx = (sx + hx) / 2, my = (sy + hy) / 2;
  const nx = -Math.sin(a), ny = Math.cos(a), bend = (ny >= 0 ? 1 : -1) * 2.5;
  mx += nx * bend; my += ny * bend;
  p.line(sx, sy, mx, my, col, th); p.line(mx, my, hx, hy, col, th);
  p.rect(mx - 2, my - 2, 5, 5, hi);
  return [hx, hy];
}

const P = (o) => o;
export function bossAnims() {
  const idle = (i) => P({ bob: i % 2, bellSwing: Math.sin(i * 1.6) * 8, armF: { a: 68, r: 17 }, sw: 62 });
  const walk = (i, n) => { const ph = (i / n) * Math.PI * 2; return P({ legs: [[Math.sin(ph + Math.PI) * 5, Math.max(0, Math.cos(ph + Math.PI)) * 3], [Math.sin(ph) * 5, Math.max(0, Math.cos(ph)) * 3]], bob: i % 2, lean: 1, bellSwing: Math.sin(ph) * 14, armF: { a: 70, r: 17 }, sw: 60 }); };
  const swing = (sw, e = {}) => P({ armF: { a: sw, r: 18 }, armB: { a: sw - 20, r: 16 }, sw, ...e });
  return {
    idle: Array.from({ length: 4 }, (_, i) => idle(i)),
    walk: Array.from({ length: 6 }, (_, i) => walk(i, 6)),
    windup: [swing(-60, { lean: -2 }), swing(-95, { lean: -4, crouch: 1 }), swing(-125, { lean: -6, crouch: 2 })],
    attack: [swing(-40, { lean: 2 }), swing(30, { lean: 7, crouch: 3 }), swing(70, { lean: 7, crouch: 4 })],
    recover: [swing(70, { lean: 5, crouch: 4 }), swing(75, { lean: 4, crouch: 3 })],
    slamWindup: [swing(-30, { crouch: 5, lean: -3, legs: [[-6, 0], [6, 0]] }), swing(-60, { crouch: 7, lean: -4, legs: [[-7, 0], [7, 0]] }), swing(-80, { crouch: 8, lean: -4, legs: [[-7, 0], [7, 0]] })],
    slamAir: [swing(-140, { lean: 0, legs: [[-5, 6], [5, 8]] }), swing(-120, { lean: 2, legs: [[-4, 5], [5, 5]] })],
    slamLand: [swing(80, { crouch: 7, lean: 6, legs: [[-7, 0], [7, 0]] }), swing(70, { crouch: 5, lean: 4 })],
    tollWindup: [{ glow: 0.2, bellSwing: -25, lean: 4, armF: { a: 80, r: 16 }, sw: 82 }, { glow: 0.5, bellSwing: -40, lean: 6, crouch: 1, armF: { a: 85, r: 16 }, sw: 85 }, { glow: 0.9, bellSwing: -55, lean: 8, crouch: 2, armF: { a: 85, r: 16 }, sw: 88 }],
    toll: [{ glow: 1, bellSwing: 45, lean: -4, bellDy: 2, armF: { a: 60, r: 17 }, sw: 70, rage: true }, { glow: 1, bellSwing: -40, lean: -2, bellDy: -1, armF: { a: 60, r: 17 }, sw: 70, rage: true }],
    resonWindup: [{ glow: 0.3, armF: { a: -80, r: 17 }, armB: { a: -100, r: 17 }, sw: -75, lean: 0, bellSwing: 10 }, { glow: 0.7, armF: { a: -100, r: 18 }, armB: { a: -80, r: 18 }, sw: -100, crouch: 1, bellSwing: -20 }, { glow: 1, armF: { a: -105, r: 18 }, armB: { a: -75, r: 18 }, sw: -110, crouch: 2, bellSwing: 30 }],
    hurt: [{ lean: -3, bob: 1, armF: { a: 90, r: 17 }, sw: 80, bellSwing: 20 }],
    stagger: [{ crouch: 10, lean: 3, legs: [[-6, 0], [5, 4]], armF: { a: 95, r: 15 }, armB: { a: 100, r: 14 }, sw: 100, headDy: 3, headDx: 2, bellSwing: 15 }, { crouch: 11, lean: 4, legs: [[-6, 0], [5, 4]], armF: { a: 98, r: 15 }, armB: { a: 100, r: 14 }, sw: 100, headDy: 4, headDx: 2, bob: 1, bellSwing: -10 }],
    phase: [{ glow: 1, rage: true, cracked: true, lean: -3, armF: { a: -40, r: 18 }, armB: { a: -150, r: 17 }, sw: -45, bellSwing: 30, bellDy: -1 }, { glow: 0.6, rage: true, cracked: true, lean: -2, crouch: 1, armF: { a: -20, r: 18 }, armB: { a: -140, r: 17 }, sw: -30, bellSwing: -30 }],
    dying: [{ crouch: 6, lean: 3, legs: [[-6, 0], [5, 3]], armF: { a: 100, r: 15 }, sw: 105, headDy: 3, cracked: true, glow: 0.4 }, { crouch: 11, lean: 5, legs: [[-6, 0], [5, 4]], armF: { a: 100, r: 14 }, sw: 105, headDy: 5, cracked: true, glow: 0.2 }, 'FALLEN', 'FALLEN'],
  };
}

export function buildBoss(bank) {
  for (const cracked of [false, true]) {
    const key = cracked ? 'boss2' : 'boss';
    for (const [name, list] of Object.entries(bossAnims())) {
      const frames = [];
      let fallen = null;
      for (const pose of list) {
        if (pose === 'FALLEN') {
          if (!fallen) {
            const t = new Pix(W, H);
            drawBoss(t, { crouch: 11, lean: 4, legs: [[-6, 0], [5, 4]], armF: { a: 100, r: 14 }, sw: undefined, headDy: 5, cracked: true, glow: 0 });
            outline(t.canvas, PAL.ink);
            fallen = padBottom(rot90(t.canvas, true), W + 12, H);
          }
          frames.push(fallen); continue;
        }
        const p = new Pix(W, H);
        drawBoss(p, { ...pose, cracked: pose.cracked ?? cracked });
        outline(p.canvas, PAL.ink);
        frames.push(p.canvas);
      }
      bank.add(`${key}.${name}`, frames);
    }
  }
}
