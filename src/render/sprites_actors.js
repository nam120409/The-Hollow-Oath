// Procedural pixel-art rig for humanoid actors (player + enemies) and the Plague Hound.
// Every frame is drawn pixel by pixel from a pose description, then auto-outlined.
import { Pix, outline, rot90, padBottom, PAL } from './pix.js';

const rad = (d) => (d * Math.PI) / 180;
const polar = (x, y, deg, r) => [x + Math.cos(rad(deg)) * r, y + Math.sin(rad(deg)) * r];
const lerp = (a, b, t) => a + (b - a) * t;

// ----------------------------------------------------------------------------------------- styles
const CP = {
  armor: PAL.g2, hi: PAL.g4, lo: PAL.g0, cloth: PAL.g1, scarf: PAL.r3, scarfLo: PAL.r1, skin: PAL.skin, skinLo: PAL.skinLo,
  mark: PAL.ink, eye: PAL.r5, glow: null, belt: PAL.b2, boot: PAL.g0, steel: PAL.g6, steelHi: PAL.g7, steelLo: PAL.g4, trim: PAL.y1,
};
const CP_OATH = {
  ...CP, armor: '#34111a', hi: '#7a1a2a', lo: '#1c070c', cloth: '#220a10', scarf: PAL.r5, scarfLo: PAL.r4, mark: PAL.r5, eye: PAL.y4, glow: PAL.r5,
  steel: PAL.r6, steelHi: PAL.y4, steelLo: PAL.r4, trim: PAL.r5, belt: '#4a0a14',
};
const DIM_STD = { W: 44, H: 46, legs: 11, torso: 9, bodyW: 8, headR: 4 };

export const STYLES = {
  player: { dim: DIM_STD, c: CP, head: 'hood', weapon: 'sword', wLen: 15, wTh: 2, scarf: true, scarfLen: 11 },
  playerOath: { dim: DIM_STD, c: CP_OATH, head: 'hood', weapon: 'sword', wLen: 16, wTh: 2, scarf: true, scarfLen: 14, oath: true },
  playerKings: { dim: DIM_STD, c: CP, head: 'hood', weapon: 'greatsword', wLen: 24, wTh: 3, scarf: true, scarfLen: 11 },
  playerKingsOath: { dim: DIM_STD, c: CP_OATH, head: 'hood', weapon: 'greatsword', wLen: 25, wTh: 3, scarf: true, scarfLen: 14, oath: true },
  soldier: {
    dim: { W: 40, H: 44, legs: 11, torso: 9, bodyW: 8, headR: 4 },
    c: { armor: '#3a4038', hi: '#6a7462', lo: '#1c201a', cloth: '#5a2c22', scarf: '#5a2c22', scarfLo: '#3a1c16', skin: '#7f8a78', skinLo: '#5c6658', mark: PAL.ink, eye: '#ff9a3a', glow: null, belt: PAL.b1, boot: '#22261f', steel: '#8a7a5a', steelHi: '#b89a68', steelLo: '#5a4a34', trim: '#8a6347' },
    head: 'kettle', weapon: 'sword', wLen: 14, wTh: 2, shield: true, scarf: false,
  },
  archer: {
    dim: { W: 40, H: 44, legs: 11, torso: 9, bodyW: 7, headR: 4 },
    c: { armor: '#2a2933', hi: '#545262', lo: '#16151c', cloth: '#3d2a22', scarf: '#6e4a38', scarfLo: '#3d2a22', skin: '#cfcbd8', skinLo: '#a19eb0', mark: PAL.ink, eye: '#7ec0e8', glow: '#7ec0e8', belt: PAL.b2, boot: '#16151c', steel: '#8a6347', steelHi: '#b89a68', steelLo: '#54382b', trim: '#cfcbd8' },
    head: 'cowl', weapon: 'bow', scarf: true, scarfLen: 7,
  },
  priest: {
    dim: { W: 36, H: 46, legs: 0, torso: 10, bodyW: 9, headR: 4, robeH: 15 },
    c: { armor: '#2e2a52', hi: '#5a5496', lo: '#171530', cloth: '#232044', scarf: '#c4ecff', scarfLo: '#7ec0e8', skin: '#a19eb0', skinLo: '#777485', mark: PAL.ink, eye: '#c4ecff', glow: '#7ec0e8', belt: '#7ec0e8', boot: '#171530', steel: '#8a6347', steelHi: '#ffd75a', steelLo: '#54382b', trim: '#7ec0e8' },
    head: 'priest', weapon: 'staff', robe: true, scarf: false,
  },
  executioner: {
    dim: { W: 64, H: 64, legs: 14, torso: 12, bodyW: 14, headR: 5 },
    c: { armor: '#545262', hi: '#a19eb0', lo: '#2a2933', cloth: '#7a0e1e', scarf: '#4a0a14', scarfLo: '#2a060c', skin: '#8e8494', skinLo: '#777485', mark: PAL.ink, eye: '#ff5a4a', glow: PAL.r5, belt: '#2a1c18', boot: '#2a2933', steel: '#a19eb0', steelHi: '#cfcbd8', steelLo: '#545262', trim: '#ffd75a' },
    head: 'ironhelm', weapon: 'axe', wLen: 30, wTh: 3, scarf: false, bulky: true,
  },
};

// ----------------------------------------------------------------------------------------- rig drawing
function drawLeg(p, hx, hy, fx, lift, base, col, hi, boot, th) {
  const fxp = hx + fx, fyp = base - lift;
  const kx = (hx + fxp) / 2 + 2, ky = (hy + fyp) / 2 - 0.5;
  p.line(hx, hy, kx, ky, col, th); p.line(kx, ky, fxp, fyp - 1, col, th);
  p.px(kx, ky - 1, hi);
  p.rect(fxp - 2, fyp - 2, th + 2, 3, boot);
}

function drawArm(p, sx, sy, deg, reach, col, hi, skin, mark, th = 2) {
  const [hx, hy] = polar(sx, sy, deg, reach);
  let [mx, my] = [(sx + hx) / 2, (sy + hy) / 2];
  const px_ = -Math.sin(rad(deg)), py_ = Math.cos(rad(deg));
  const bend = (py_ >= 0 ? 1 : -1) * 1.2;
  mx += px_ * bend; my += py_ * bend;
  p.line(sx, sy, mx, my, col, th); p.line(mx, my, hx, hy, col, th);
  p.px(mx, my, hi);
  p.rect(hx - 1, hy - 1, 2, 2, skin);
  p.px(hx, hy, mark);
  return [hx, hy];
}

function drawScarf(p, nx, ny, st, pose) {
  if (!st.scarf) return;
  const C = st.c, len = st.scarfLen || 10, ph = pose.scarf || 0, lift = pose.scarfLift || 0;
  for (let i = 0; i < len; i++) {
    const x = nx - 2 - i;
    const y = ny + 1 + Math.round(Math.sin(ph + i * 0.75) * (1 + i * 0.12)) + (i > 3 ? 1 : 0) - Math.round(lift * i * 0.35);
    p.rect(x, y, 1, 3 - (i > len - 4 ? 1 : 0), C.scarf);
    p.px(x, y + (i > len - 4 ? 1 : 2), C.scarfLo);
  }
  if (st.oath) for (let i = 2; i < len; i += 3) p.px(nx - 2 - i, ny - 1 + Math.round(Math.sin(ph + i) * 2), PAL.y3);
}

function drawHead(p, hx, hy, st, pose) {
  const C = st.c, r = st.dim.headR;
  hy += pose.headDy || 0; hx += pose.headDx || 0;
  const down = pose.headDown || 0;
  switch (st.head) {
    case 'hood':
      p.disc(hx, hy, r, C.cloth); p.disc(hx - 1, hy - 1, r - 1, C.armor);
      p.rect(hx - r - 1, hy + 1, 3, 4, C.cloth);                 // hood tail
      p.rect(hx + 1, hy - 1 + down, r - 1, 4, C.skin);          // face opening
      p.px(hx + 1, hy + 2 + down, C.skinLo); p.px(hx + r - 1, hy + 2 + down, C.skinLo);
      p.px(hx + 2, hy + down, C.mark); p.px(hx + 1, hy + 1 + down, C.mark); // black markings
      p.px(hx + r - 1, hy - 1 + down, C.eye);                   // the one glowing eye
      if (C.glow) { p.px(hx + r, hy - 1 + down, C.glow); p.px(hx + r - 1, hy - 2 + down, C.glow); p.px(hx + r - 2, hy - 1 + down, C.glow); }
      p.px(hx + 1, hy - 1 + down, C.cloth); // closed eye: a scar
      break;
    case 'kettle':
      p.disc(hx, hy, r, C.armor); p.rect(hx - r - 1, hy - 1, r * 2 + 3, 2, C.hi); p.disc(hx, hy - 2, r - 1, C.armor);
      p.rect(hx - 1, hy + 1 + down, r + 1, 4, C.skin); p.px(hx + 1, hy + 1 + down, C.eye); p.px(hx + r - 1, hy + 1 + down, C.eye);
      p.px(hx + 2, hy + 3 + down, C.lo);
      break;
    case 'cowl':
      p.disc(hx, hy, r, C.cloth); p.rect(hx - r - 1, hy, 3, 5, C.cloth);
      p.rect(hx + 1, hy - 1 + down, r - 1, 5, C.skin); p.px(hx + 2, hy + 1 + down, C.lo); p.px(hx + r - 1, hy + down, C.eye); p.px(hx + r, hy + down, C.glow);
      p.line(hx - 1, hy - r, hx - 4, hy - r - 4, C.lo, 1); p.px(hx - 4, hy - r - 5, C.hi); // crow feather
      break;
    case 'priest':
      p.disc(hx, hy, r, C.cloth); p.tri(hx - r - 1, hy - 1, hx + r - 1, hy - 1, hx - 1, hy - r - 5, C.armor);
      p.rect(hx - r - 1, hy + 1, 3, 5, C.cloth);
      p.rect(hx + 1, hy - 1 + down, r - 1, 4, C.lo); p.px(hx + 2, hy + down, C.eye); p.px(hx + r - 1, hy + down, C.eye);
      p.px(hx - 1, hy - r - 2, C.trim);
      break;
    case 'ironhelm':
      p.disc(hx, hy, r, C.armor); p.disc(hx - 1, hy - 1, r - 1, C.hi);
      p.rect(hx - 1, hy - 1 + down, r + 2, 2, C.lo);                       // visor slit
      p.px(hx + r - 1, hy - 1 + down, C.eye); p.px(hx + r - 2, hy - 1 + down, C.eye); p.px(hx + r, hy - 1 + down, C.glow);
      p.rect(hx - r, hy + 1, 3, 4, C.cloth);                              // hood behind
      p.px(hx, hy - r - 1, C.lo); p.px(hx, hy - r, C.lo);
      break;
  }
}

function drawWeapon(p, hx, hy, deg, st, pose) {
  const C = st.c, w = st.weapon;
  const dx = Math.cos(rad(deg)), dy = Math.sin(rad(deg));
  if (w === 'sword' || w === 'greatsword') {
    const L = st.wLen, th = st.wTh;
    const nx = -dy, ny = dx;
    // blade
    for (let i = 2; i <= L; i++) {
      const x = hx + dx * i, y = hy + dy * i;
      let tip = i >= L - 1 ? 1 : 0;
      p.rect(x - th / 2 + nx * 0, y - th / 2, th - (tip ? 1 : 0), th - (tip ? 1 : 0), C.steel);
      p.px(x - nx, y - ny, C.steelHi);
      if (w === 'greatsword' && i % 5 === 3) p.px(x, y, st.oath ? PAL.r6 : PAL.y3);
    }
    if (w === 'sword') { // broken, jagged tip
      p.px(hx + dx * (L + 1) + ny, hy + dy * (L + 1) - nx, C.steelLo);
    }
    // guard + grip
    p.line(hx - nx * 2, hy - ny * 2, hx + nx * 2, hy + ny * 2, w === 'greatsword' ? PAL.y2 : C.belt, 1);
    p.line(hx, hy, hx - dx * 2, hy - dy * 2, C.belt, 1);
    if (st.oath) { p.px(hx + dx * L, hy + dy * L, PAL.y4); }
  } else if (w === 'axe') {
    const L = st.wLen;
    p.line(hx - dx * 4, hy - dy * 4, hx + dx * L, hy + dy * L, PAL.b2, 2);
    const ex = hx + dx * (L - 2), ey = hy + dy * (L - 2), nx = -dy, ny = dx;
    // big cleaver head
    p.tri(ex - nx * 7, ey - ny * 7, ex + nx * 7, ey + ny * 7, ex + dx * 9, ey + dy * 9, C.steel);
    p.tri(ex - nx * 5, ey - ny * 5, ex + nx * 5, ey + ny * 5, ex + dx * 5, ey + dy * 5, C.steelHi);
    p.line(ex - nx * 7, ey - ny * 7, ex + nx * 7, ey + ny * 7, C.steelLo, 1);
  } else if (w === 'bow') {
    const draw = pose.draw || 0;
    for (let k = -9; k <= 9; k++) { p.px(hx + 3 - (k * k) / 24 - draw * 0.5, hy + k, C.steel); }
    p.px(hx + 3, hy - 9, C.steelLo); p.px(hx + 3, hy + 9, C.steelLo);
    p.line(hx + 1 - 0, hy - 9, hx - 1 - draw * 4, hy, C.trim, 1); p.line(hx - 1 - draw * 4, hy, hx + 1, hy + 9, C.trim, 1);
    if (draw > 0.2) { p.line(hx - 1 - draw * 4, hy, hx + 5, hy, C.steelHi, 1); p.px(hx + 6, hy, C.trim); p.px(hx - draw * 4, hy - 1, C.skin); }
  } else if (w === 'staff') {
    p.line(hx - dx * 6, hy - dy * 6, hx + dx * 20, hy + dy * 20, C.steel, 1);
    const ox = hx + dx * 22, oy = hy + dy * 22;
    const g = pose.glow || 0;
    p.disc(ox, oy, 3, C.armor); p.disc(ox, oy, 2, C.glow || PAL.p3); p.px(ox, oy, PAL.p4);
    if (g > 0) { p.disc(ox, oy, 4 + (g > 0.6 ? 1 : 0), PAL.p3); p.disc(ox, oy, 2, PAL.p4); }
    p.px(ox - 3, oy + 3, C.steelHi); p.px(ox + 3, oy + 3, C.steelHi);
  }
}

function drawShield(p, hx, hy, st) {
  const C = st.c;
  p.rect(hx - 1, hy - 5, 6, 10, C.trim); p.rect(hx, hy - 4, 4, 8, '#54382b'); p.px(hx + 2, hy, C.steelHi); p.rect(hx, hy - 4, 1, 8, C.hi);
}

export function drawHuman(p, pose, st) {
  const D = st.dim, C = st.c, cx = D.W >> 1, base = D.H - 1;
  const crouch = pose.crouch || 0, lean = pose.lean || 0, bob = pose.bob || 0;
  const hipY = base - D.legs + crouch - (pose.hover || 0);
  const hipX = cx + (pose.hipShift || 0);
  const shY = hipY - D.torso + bob;
  const shX = hipX + lean;
  const robe = !!st.robe;

  drawScarf(p, shX, shY, st, pose);

  // back arm (+ shield) and back leg
  const ab = pose.armB || { a: 100, r: 6 };
  const bs = [shX - 1, shY + 1];
  const [bhx, bhy] = drawArm(p, bs[0], bs[1], ab.a, ab.r, C.lo, C.armor, C.skinLo, C.mark);
  if (st.shield) drawShield(p, bhx - 1, bhy, st);
  const legs = pose.legs || [[-2, 0], [2, 0]];
  const th = st.bulky ? 4 : 3;
  if (!robe) drawLeg(p, hipX - 1, hipY, legs[0][0], legs[0][1], base, C.lo, C.armor, C.boot, th);

  // torso (rows from shoulder to hip)
  const tw = D.bodyW;
  for (let r = 0; r < D.torso; r++) {
    const t = r / (D.torso - 1 || 1);
    const x = Math.round(lerp(shX, hipX, t)), y = shY + r + Math.round(bob * (1 - t) * 0);
    const w = tw - (r >= D.torso - 2 ? 1 : 0);
    p.rect(x - w / 2, y, w, 1, C.armor);
    if (r < D.torso - 3) p.px(x + w / 2 - 1, y, C.hi);
    if (r > 1 && r < D.torso - 3) p.px(x - w / 2, y, C.lo);
  }
  p.rect(shX - 1, shY - 1, tw / 2 + 2, 2, C.hi);                           // shoulder pad
  if (st.bulky) { p.rect(shX - 2, shY - 2, tw / 2 + 5, 3, C.hi); p.px(shX + 3, shY - 1, C.trim); }
  p.rect(hipX - tw / 2, hipY - 1, tw, 1, C.belt); p.px(hipX + 1, hipY - 1, C.trim);
  if (st.oath) { p.px(shX + 2, shY + 3, C.mark); p.px(shX + 1, shY + 4, C.mark); p.px(shX + 2, shY + 5, C.mark); }

  if (robe) {
    // flowing robe instead of legs, hem sways
    const sway = pose.sway || 0, top = hipY - 1, h = D.robeH + (pose.hover || 0);
    for (let r = 0; r < h; r++) {
      const w = tw + 1 + Math.round(r * 0.45);
      const x = Math.round(hipX - sway * (r / h) * 2);
      p.rect(x - w / 2, top + r, w, 1, r % 5 === 4 ? C.lo : C.armor);
      p.px(x + w / 2 - 1, top + r, C.hi);
    }
    const hem = top + h;
    for (let i = -5; i <= 5; i += 2) p.px(hipX + i - sway * 2, hem + ((i + 10 + Math.round(pose.sway * 4 || 0)) % 4 === 0 ? 1 : 0), C.lo);
    p.rect(hipX - 4 - sway * 2, hem - 2, 9, 1, C.trim);
  } else {
    const fl = legs[1];
    drawLeg(p, hipX + 1, hipY, fl[0], fl[1], base, C.armor, C.hi, C.boot, th);
  }

  drawHead(p, shX + 1, shY - D.headR + (st.bulky ? 0 : 0) + (pose.bob ? 0 : 0), st, pose);

  // front arm + weapon
  const af = pose.armF || { a: 70, r: 6 };
  const fs = [shX + 1, shY + 1];
  const [fhx, fhy] = drawArm(p, fs[0], fs[1], af.a, af.r, C.armor, C.hi, C.skin, C.mark);
  if (pose.magic) { p.disc(fhx + 2, fhy, 3, PAL.p2); p.disc(fhx + 2, fhy, 2, PAL.p3); p.px(fhx + 2, fhy, PAL.p4); if (pose.magic > 1) { p.disc(fhx + 3, fhy, 4, PAL.p3); p.disc(fhx + 3, fhy, 2, PAL.p4); } }
  if (pose.sw !== undefined && !(st.weapon === 'bow' && false)) drawWeapon(p, fhx, fhy, pose.sw, st, pose);
}

// ----------------------------------------------------------------------------------------- poses
const run = (i, n, amp = 5.5, lift = 4) => {
  const ph = (i / n) * Math.PI * 2;
  return {
    legs: [[Math.sin(ph + Math.PI) * amp, Math.max(0, Math.cos(ph + Math.PI)) * lift], [Math.sin(ph) * amp, Math.max(0, Math.cos(ph)) * lift]],
    bob: Math.abs(Math.sin(ph)) > 0.7 ? 0 : 1, scarf: ph * 1.3, lean: 1,
    armB: { a: 90 + Math.sin(ph) * 38, r: 6 }, armF: { a: 90 - Math.sin(ph) * 38, r: 6 }, sw: 40 - Math.sin(ph) * 14,
  };
};
const idle = (i, n) => ({ bob: i < n / 2 ? 0 : 1, legs: [[-2, 0], [2, 0]], armB: { a: 100, r: 6 }, armF: { a: 72, r: 6 }, sw: 62, scarf: i * 0.9 });
const atkPose = (swing, extra = {}) => ({ armF: { a: swing, r: extra.r || 7.5 }, armB: extra.armB || { a: 150, r: 6 }, sw: swing, legs: extra.legs || [[-4, 0], [4, 0]], lean: 0, scarf: 1, ...extra });

const kneel = { crouch: 7, lean: 2, legs: [[-6, 0], [4, 3]], armB: { a: 110, r: 5 }, armF: { a: 95, r: 5 }, sw: 100, headDown: 1, headDy: 1 };
const hurt = { lean: -3, bob: 1, legs: [[-3, 0], [3, 0]], armB: { a: 125, r: 6 }, armF: { a: 135, r: 6 }, sw: 115, headDx: -1, scarf: 2, scarfLift: 1 };

export function playerAnims(weaponKings) {
  const k = weaponKings;
  const L1 = [atkPose(-115, { lean: -2, crouch: 1 }), atkPose(-55), atkPose(5, { lean: 3, crouch: 1, legs: [[-5, 0], [5, 0]] }), atkPose(50, { lean: 2 }), atkPose(66, { lean: 0 })];
  const L2 = [atkPose(70, { lean: -2, crouch: 2 }), atkPose(25), atkPose(-25, { lean: 3, crouch: 1 }), atkPose(-75, { lean: 2 }), atkPose(66, { lean: 0 })];
  const L3 = [atkPose(-150, { lean: -3 }), atkPose(-105, { lean: -1 }), atkPose(-35, { lean: 3, crouch: 2, legs: [[-6, 0], [6, 0]] }), atkPose(25, { lean: 4, crouch: 3 }), atkPose(45, { lean: 3, crouch: 2 })];
  return {
    idle: Array.from({ length: 4 }, (_, i) => idle(i, 4)),
    run: Array.from({ length: 6 }, (_, i) => run(i, 6)),
    jump: [{ legs: [[-3, 4], [3, 6]], armB: { a: 150, r: 6 }, armF: { a: -20, r: 7 }, sw: -40, scarf: 3, scarfLift: 1, crouch: 0 }],
    fall: [{ legs: [[-2, 1], [2, 2]], armB: { a: -150, r: 7 }, armF: { a: -45, r: 7 }, sw: -65, scarf: 1, scarfLift: 2.2 }],
    land: [{ crouch: 3, legs: [[-4, 0], [4, 0]], armB: { a: 120, r: 6 }, armF: { a: 40, r: 6 }, sw: 35, lean: 1 }],
    dash: [{ lean: 4, crouch: 3, legs: [[-6, 2], [5, 0]], armB: { a: 170, r: 6 }, armF: { a: 5, r: 7 }, sw: 8, scarf: 0, scarfLift: 0 },
           { lean: 5, crouch: 4, legs: [[-7, 3], [6, 0]], armB: { a: 175, r: 6 }, armF: { a: 0, r: 8 }, sw: 2, scarf: 0 }],
    light1: L1, light2: L2, light3: L3,
    charge: [atkPose(140, { lean: -3, crouch: 3, legs: [[-5, 0], [5, 0]] }), atkPose(135, { lean: -4, crouch: 4, legs: [[-6, 0], [6, 0]], magic: 0 })],
    heavy: [atkPose(-170, { lean: -3 }), atkPose(-100, { lean: -1, crouch: 1 }), atkPose(-5, { lean: 4, crouch: 3, legs: [[-6, 0], [6, 0]] }), atkPose(35, { lean: 3, crouch: 3 }), atkPose(60, { lean: 1, crouch: 1 })],
    air: [atkPose(-100, { legs: [[-3, 4], [3, 5]] }), atkPose(-20, { legs: [[-3, 4], [3, 5]], lean: 2 }), atkPose(45, { legs: [[-3, 3], [3, 4]], lean: 2 }), atkPose(75, { legs: [[-3, 2], [3, 3]] })],
    dashatk: [atkPose(0, { r: 3, lean: -1, crouch: 2, legs: [[-6, 0], [5, 0]] }), atkPose(0, { r: 9, lean: 5, crouch: 2, legs: [[-7, 0], [6, 0]] }), atkPose(0, { r: 9, lean: 5, crouch: 2, legs: [[-7, 0], [6, 0]] }), atkPose(0, { r: 8, lean: 4, crouch: 1 })],
    parry: [atkPose(-110, { lean: -1 }), atkPose(-62, { lean: -1, crouch: 1, armB: { a: 20, r: 5 } }), atkPose(-62, { lean: -1, crouch: 1 })],
    parryok: [atkPose(-30, { lean: 2, crouch: 1 }), atkPose(-8, { lean: 3, crouch: 1 })],
    cast: [{ lean: -1, legs: [[-3, 0], [3, 0]], armB: { a: 160, r: 6 }, armF: { a: -25, r: 7 } }, { lean: 1, legs: [[-4, 0], [4, 0]], armB: { a: 160, r: 6 }, armF: { a: 0, r: 8 }, magic: 2 }, { lean: 1, legs: [[-4, 0], [4, 0]], armB: { a: 160, r: 6 }, armF: { a: 5, r: 8 }, magic: 1 }],
    special: [atkPose(-120, { crouch: 2 }), atkPose(-30, { crouch: 2 }), atkPose(60, { crouch: 2 }), atkPose(150, { crouch: 2 }), atkPose(-160, { crouch: 1 })],
    hurt: [hurt],
    dead: [hurt, kneel, 'LYING', 'LYING'],
    _k: k,
  };
}

export function buildHumanSet(bank, key, st, anims) {
  for (const [name, poses] of Object.entries(anims)) {
    if (name.startsWith('_')) continue;
    const frames = [];
    let lyingCache = null;
    for (const pose of poses) {
      if (pose === 'LYING') {
        if (!lyingCache) {
          const tmp = new Pix(st.dim.W, st.dim.H);
          drawHuman(tmp, { ...kneel, crouch: 3, lean: 0, legs: [[-4, 0], [4, 0]], sw: undefined }, st);
          outline(tmp.canvas, PAL.ink);
          const rotated = rot90(tmp.canvas, true);
          lyingCache = padBottom(rotated, st.dim.W + 8, st.dim.H);
        }
        frames.push(lyingCache);
        continue;
      }
      const p = new Pix(st.dim.W, st.dim.H);
      drawHuman(p, pose, st);
      outline(p.canvas, PAL.ink);
      frames.push(p.canvas);
    }
    bank.add(`${key}.${name}`, frames);
  }
}

// ----------------------------------------------------------------------------------------- enemies
function walkPoses(n, amp = 4, lift = 2.5) {
  return Array.from({ length: n }, (_, i) => {
    const ph = (i / n) * Math.PI * 2;
    return { legs: [[Math.sin(ph + Math.PI) * amp, Math.max(0, Math.cos(ph + Math.PI)) * lift], [Math.sin(ph) * amp, Math.max(0, Math.cos(ph)) * lift]], bob: i % 2, armB: { a: 100, r: 6 }, armF: { a: 78, r: 6 }, sw: 70, scarf: ph, lean: 1 };
  });
}
const idleLoop = (n, sw = 65) => Array.from({ length: n }, (_, i) => ({ bob: i < n / 2 ? 0 : 1, legs: [[-2, 0], [2, 0]], armB: { a: 100, r: 6 }, armF: { a: 75, r: 6 }, sw, scarf: i }));

export function soldierAnims() {
  return {
    idle: idleLoop(4, 70), walk: walkPoses(6, 3.5, 2),
    windup: [atkPose(-100, { lean: -2 }), atkPose(-125, { lean: -3, crouch: 1 }), atkPose(-150, { lean: -3, crouch: 1 })],
    attack: [atkPose(-55, { lean: 1 }), atkPose(5, { lean: 3, crouch: 1 }), atkPose(50, { lean: 3 })],
    windupStab: [atkPose(-20, { r: 4, lean: -2 }), atkPose(-8, { r: 3, lean: -3, crouch: 1 }), atkPose(-5, { r: 3, lean: -4, crouch: 2 })],
    attackStab: [atkPose(0, { r: 9, lean: 3, crouch: 2 }), atkPose(0, { r: 9, lean: 5, crouch: 2 }), atkPose(5, { r: 8, lean: 4 })],
    recover: [atkPose(55, { lean: 2, crouch: 1 }), atkPose(70, { lean: 1 })],
    hurt: [hurt], stagger: [{ ...kneel, sw: 95 }, { ...kneel, sw: 100, headDown: 1, bob: 1 }], dead: [hurt, kneel, 'LYING', 'LYING'],
  };
}
export function executionerAnims() {
  const big = (sw, e = {}) => atkPose(sw, { r: 9, armB: { a: sw - 15, r: 8 }, ...e });
  return {
    idle: idleLoop(4, 55), walk: walkPoses(6, 3, 1.5),
    windup: [big(-80, { lean: -2 }), big(-105, { lean: -3, crouch: 1 }), big(-120, { lean: -4, crouch: 2 })],
    attack: [big(-60, { lean: 1 }), big(10, { lean: 4, crouch: 2 }), big(45, { lean: 4, crouch: 3 })],
    windupSweep: [big(150, { lean: -3, crouch: 1 }), big(165, { lean: -4, crouch: 2 }), big(175, { lean: -5, crouch: 2 })],
    attackSweep: [big(100, { lean: 0 }), big(20, { lean: 4, crouch: 2 }), big(-20, { lean: 5, crouch: 2 })],
    recover: [big(50, { lean: 2, crouch: 2 }), big(70, { lean: 1, crouch: 1 })],
    hurt: [{ ...hurt, sw: 100 }], stagger: [{ ...kneel, sw: 100, crouch: 8 }, { ...kneel, sw: 105, crouch: 8, bob: 1 }], dead: [hurt, { ...kneel, crouch: 8 }, 'LYING', 'LYING'],
  };
}
export function archerAnims() {
  const hold = (draw, a = 0) => ({ armF: { a, r: 7 }, armB: { a: 0, r: 7 }, sw: 90, draw, legs: [[-3, 0], [3, 0]], lean: 0, scarf: 1 });
  return {
    idle: idleLoop(4, 90).map((p) => ({ ...p, armF: { a: 80, r: 6 } })), walk: walkPoses(6, 3.5, 2).map((p) => ({ ...p, sw: 90 })),
    aim: [{ ...hold(0.2, -5), lean: -1 }, { ...hold(0.6, -3), lean: -1 }, { ...hold(1, 0), lean: -2 }],
    shoot: [{ ...hold(0, 0), lean: 1 }, { ...hold(0, 2), lean: 2 }],
    recover: [{ ...hold(0, 20), lean: 1 }, { ...hold(0, 40) }],
    hop: [{ legs: [[-4, 4], [3, 5]], armF: { a: 30, r: 6 }, armB: { a: 20, r: 6 }, sw: 90, lean: -3, scarfLift: 1 }],
    hurt: [{ ...hurt, sw: 90 }], stagger: [{ ...kneel, sw: 90 }, { ...kneel, sw: 90, bob: 1 }], dead: [{ ...hurt, sw: 90 }, { ...kneel, sw: 90 }, 'LYING', 'LYING'],
  };
}
export function priestAnims() {
  const fl = (i, n, extra = {}) => ({ hover: 0, sway: Math.sin((i / n) * Math.PI * 2), bob: i % 2, armB: { a: 110, r: 6 }, armF: { a: 60, r: 6 }, sw: 80, ...extra });
  return {
    idle: Array.from({ length: 4 }, (_, i) => fl(i, 4)), walk: Array.from({ length: 4 }, (_, i) => fl(i, 4, { lean: 2 })),
    windup: [fl(0, 4, { armF: { a: -60, r: 7 }, sw: -70, glow: 0.4, lean: -1 }), fl(1, 4, { armF: { a: -95, r: 7 }, sw: -95, glow: 0.8, lean: -2 }), fl(2, 4, { armF: { a: -110, r: 7 }, sw: -110, glow: 1, lean: -2 })],
    attack: [fl(0, 4, { armF: { a: -20, r: 8 }, sw: -20, glow: 1, lean: 2 }), fl(1, 4, { armF: { a: 10, r: 8 }, sw: 10, glow: 1, lean: 3 }), fl(2, 4, { armF: { a: 20, r: 7 }, sw: 20, glow: 0.5, lean: 2 })],
    recover: [fl(0, 4, { armF: { a: 40, r: 6 }, sw: 40 }), fl(1, 4, { sw: 70 })],
    hurt: [fl(0, 4, { lean: -3, headDx: -1, armF: { a: 130, r: 6 }, sw: 120 })], stagger: [fl(0, 4, { lean: 3, headDown: 1, crouch: 4, armF: { a: 100, r: 5 }, sw: 100 }), fl(1, 4, { lean: 3, headDown: 1, crouch: 4, bob: 1, sw: 100 })],
    dead: [fl(0, 4, { lean: -3, sw: 120 }), fl(0, 4, { crouch: 5, lean: 3, sw: 100 }), 'LYING', 'LYING'],
  };
}

// ----------------------------------------------------------------------------------------- Plague Hound
function drawHound(p, pose, W, H) {
  const base = H - 1, cx = W >> 1;
  const f = pose.stretch || 0, crouch = pose.crouch || 0;
  const C = { fur: '#2e3128', furHi: '#545a44', furLo: '#16190f', rib: '#a19eb0', eye: '#9aff5a', maw: '#7a0e1e', plague: '#6a8a3a', bone: '#cfcbd8' };
  const bodyY = base - 8 + crouch, ph = pose.phase || 0;
  // legs (4): back pair then front pair
  const leg = (x, off, front) => {
    const sw = Math.sin(ph + off) * (pose.legAmp ?? 3), lift = Math.max(0, Math.cos(ph + off)) * (pose.legLift ?? 2);
    const fx = x + sw + (pose.legSpread || 0) * (front ? 1 : -1), fy = base - lift;
    p.line(x, bodyY + 2, fx, fy, C.furLo, 2); p.px(fx + 1, fy, C.bone); p.px(fx, fy, C.bone);
  };
  leg(cx - 7 - f, 0, false); leg(cx - 4 - f, Math.PI, false); leg(cx + 5 + f, Math.PI, true); leg(cx + 8 + f, 0, true);
  // body: hunched, ribs exposed
  p.ellipse(cx - 1, bodyY, 9 + f, 4, C.fur); p.ellipse(cx - 1, bodyY - 1, 8 + f, 3, C.furHi);
  for (let i = -4; i <= 3; i += 2) p.line(cx + i, bodyY - 1, cx + i - 1, bodyY + 3, C.rib, 1);
  // spine ridge
  for (let i = -8; i <= 4; i += 3) p.px(cx + i - f, bodyY - 4 - (i % 2 ? 0 : 1) - (pose.hackles ? 1 : 0), C.bone);
  // head
  const hx = cx + 10 + f + (pose.headFwd || 0), hy = bodyY - 3 + (pose.headDy || 0);
  p.ellipse(hx, hy, 4, 3, C.fur); p.rect(hx + 1, hy, 5, 3, C.fur);
  if (pose.maw) { p.rect(hx + 2, hy + 1, 5, pose.maw, C.maw); p.px(hx + 6, hy, C.bone); p.px(hx + 4, hy + 1 + pose.maw, C.bone); }
  else { p.px(hx + 5, hy + 2, C.bone); p.px(hx + 3, hy + 3, C.bone); }
  p.px(hx + 1, hy - 1, C.eye); p.px(hx + 2, hy - 1, C.eye); p.px(hx, hy - 3, C.fur); p.px(hx - 1, hy - 4, C.fur); // ear
  // tail
  p.line(cx - 10 - f, bodyY - 1, cx - 14 - f, bodyY - 3 + (pose.tail || 0), C.furLo, 1);
  // plague mist dots
  if (pose.mist) { p.px(cx - 3, bodyY - 6, C.plague); p.px(cx + 3, bodyY - 7, C.plague); p.px(cx - 8, bodyY - 5, C.plague); }
}

export function buildHound(bank) {
  const W = 44, H = 26;
  const poses = {
    idle: [{ crouch: 1, tail: 0, mist: true }, { crouch: 1, tail: 1, headDy: 1 }],
    run: Array.from({ length: 6 }, (_, i) => ({ phase: (i / 6) * Math.PI * 2, legAmp: 4, legLift: 2.5, stretch: i % 2, headFwd: 1, mist: i % 2 === 0 })),
    windup: [{ crouch: 4, legSpread: 2, hackles: true, maw: 1, headDy: 2, legAmp: 0, legLift: 0 }, { crouch: 5, legSpread: 3, hackles: true, maw: 2, headDy: 3, legAmp: 0, legLift: 0, mist: true }],
    charge: [{ stretch: 3, legSpread: 3, legAmp: 5, legLift: 4, maw: 2, headFwd: 2, phase: 0.5 }, { stretch: 3, legSpread: 4, legAmp: 5, legLift: 4, maw: 2, headFwd: 2, phase: 2.6 }],
    bite: [{ crouch: 2, maw: 1, headFwd: 0 }, { stretch: 2, maw: 3, headFwd: 3 }, { stretch: 1, maw: 2, headFwd: 2 }],
    hurt: [{ crouch: 2, headDy: 2, tail: 2 }],
    crash: [{ crouch: 4, headDy: 3, legSpread: -2, legAmp: 0, legLift: 0 }, { crouch: 4, headDy: 4, legSpread: -2, legAmp: 0, legLift: 0, tail: 2 }],
    stagger: [{ crouch: 4, headDy: 3, legAmp: 0, legLift: 0 }, { crouch: 5, headDy: 3, legAmp: 0, legLift: 0, tail: 1 }],
    dead: [{ crouch: 3, headDy: 3 }, { crouch: 5, headDy: 4 }, 'LYING', 'LYING'],
  };
  for (const [name, list] of Object.entries(poses)) {
    const frames = [];
    let lying = null;
    for (const pose of list) {
      if (pose === 'LYING') {
        if (!lying) {
          const t = new Pix(W, H); drawHound(t, { crouch: 6, headDy: 4, legAmp: 0, legLift: 0 }, W, H); outline(t.canvas, PAL.ink);
          // lying on its side: flip vertically (belly up reads as dead)
          const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
          g.translate(0, H); g.scale(1, -1); g.drawImage(t.canvas, 0, 0);
          const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'); g2.imageSmoothingEnabled = false;
          g2.drawImage(c, 0, 8); lying = c2;
        }
        frames.push(lying); continue;
      }
      const p = new Pix(W, H); drawHound(p, pose, W, H); outline(p.canvas, PAL.ink); frames.push(p.canvas);
    }
    bank.add(`hound.${name}`, frames);
  }
}

export function buildActors(bank) {
  buildHumanSet(bank, 'player.gravekeeper.n', STYLES.player, playerAnims(false));
  buildHumanSet(bank, 'player.gravekeeper.o', STYLES.playerOath, playerAnims(false));
  buildHumanSet(bank, 'player.kings_ruin.n', STYLES.playerKings, playerAnims(true));
  buildHumanSet(bank, 'player.kings_ruin.o', STYLES.playerKingsOath, playerAnims(true));
  buildHumanSet(bank, 'soldier', STYLES.soldier, soldierAnims());
  buildHumanSet(bank, 'executioner', STYLES.executioner, executionerAnims());
  buildHumanSet(bank, 'archer', STYLES.archer, archerAnims());
  buildHumanSet(bank, 'priest', STYLES.priest, priestAnims());
  buildHound(bank);
}
