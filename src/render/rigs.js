// Character rigs for THE HOLLOW OATH (milestone 4). One drawing routine per character, so every enemy has its own
// silhouette instead of being a recolour of one body. All rigs read the SAME pose fields as before
// (legs, lean, crouch, bob, armF/armB {a,r}, sw, scarf, hover, sway, draw, glow, magic ...), so animation tables
// and the renderer's frame indices are untouched. All art is original and procedural.
import { PAL } from './pix.js';

const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const R = Math.round;

// ----------------------------------------------------------------------------------------- helpers
/** Two-bone IK: returns the joint (knee/elbow). `pick` chooses between the two solutions. */
export function ik(x0, y0, x1, y1, a, b, pick) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 0.001;
  if (d >= a + b - 0.05) return [(x0 + x1) / 2, (y0 + y1) / 2];     // fully stretched
  const l = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - l * l));
  const ux = dx / d, uy = dy / d, bx = x0 + ux * l, by = y0 + uy * l;
  return pick([bx - uy * h, by + ux * h], [bx + uy * h, by - ux * h]);
}
const kneeFwd = (c1, c2) => (c1[0] >= c2[0] ? c1 : c2);
const kneeBack = (c1, c2) => (c1[0] <= c2[0] ? c1 : c2);
const elbowDown = (c1, c2) => ((c1[1] - 0.7 * c1[0]) >= (c2[1] - 0.7 * c2[0]) ? c1 : c2);

function geom(pose, st) {
  const D = st.dim, cx = D.W >> 1, base = D.H - 1;
  const crouch = pose.crouch || 0, lean = pose.lean || 0, bob = pose.bob || 0;
  const hipY = base - D.legs + crouch - (pose.hover || 0);
  const hipX = cx + (pose.hipShift || 0);
  const shY = hipY - D.torso + bob, shX = hipX + lean;
  return { D, C: st.c, cx, base, hipX, hipY, shX, shY, crouch, lean, bob, ph: pose.scarf || 0, lift: pose.scarfLift || 0 };
}

/** Bevelled plate: top + front edges lit, back + bottom edges shaded. */
function plate(p, x, y, w, h, c, hi, lo) {
  p.rect(x, y, w, h, c);
  if (h > 1) { p.rect(x, y, w, 1, hi); p.rect(x, y + h - 1, w, 1, lo); }
  if (w > 2) { p.rect(x + w - 1, y, 1, h, hi); p.rect(x, y, 1, h, lo); }
}

function leg(p, hx, hy, fx, lift, base, o) {
  const ax = hx + fx, ay = base - lift - 2;
  const k = ik(hx, hy, ax, ay, o.a, o.b, kneeFwd);
  p.line(hx, hy, k[0], k[1], o.col, o.th); p.line(k[0], k[1], ax, ay, o.col, o.th);
  p.line(k[0] + 1, k[1] + 1, ax + 1, ay, o.hi, 1);                       // lit front edge of the shin
  p.rect(R(k[0]) - 1, R(k[1]) - 1, o.th, 2, o.cop || o.hi);               // knee cop
  p.px(k[0] + o.th / 2, k[1] - 1, o.cop || o.hi);
  const w = o.bootW || 4;
  p.rect(ax - 2, ay, w, 3, o.boot); p.rect(ax + w - 2, ay + 1, 2, 2, o.boot);   // boot + pointed toe
  p.px(ax - 1, ay, o.bootHi || o.hi);
  if (o.cuff) p.rect(ax - 2, ay - 1, w, 1, o.cuff);
  return [ax, ay, k];
}

function arm(p, sx, sy, deg, reach, o) {
  const L = o.len || 8.4, r = Math.min(reach, L);
  const hx = sx + Math.cos(rad(deg)) * r, hy = sy + Math.sin(rad(deg)) * r;
  const e = ik(sx, sy, hx, hy, L / 2, L / 2, elbowDown);
  p.line(sx, sy, e[0], e[1], o.upper, o.th || 2); p.line(e[0], e[1], hx, hy, o.fore, o.th || 2);
  p.px(e[0], e[1], o.joint);
  const hs = o.hand || 2;
  p.rect(hx - hs / 2, hy - hs / 2, hs, hs, o.skin);
  if (o.glove) p.px(hx - 1, hy - 1, o.glove);
  return [hx, hy, e];
}

/** Tapered blade with lit upper edge, shaded lower edge and an optional fuller. */
function blade(p, hx, hy, deg, L, th, c, o = {}) {
  const dx = Math.cos(rad(deg)), dy = Math.sin(rad(deg)), nx = -dy, ny = dx;
  const s = dx >= 0 ? -1 : 1, ux = nx * s, uy = ny * s;   // unit vector toward the upper edge
  for (let i = 2; i <= L; i += 0.5) {
    const taper = i > L - 4 ? Math.max(1, Math.ceil(th * (L - i + 1) / 4)) : th;
    const bx = hx + dx * i, by = hy + dy * i;
    for (let k = 0; k < taper; k++) {
      const off = (taper - 1) / 2 - k;
      let col = k === 0 ? c.steelHi : k === taper - 1 && taper > 1 ? c.steelLo : c.steel;
      if (o.fuller && taper >= 3 && k === 1 && i > 4 && i < L - 5) col = c.steelLo;
      if (o.inlay && taper >= 3 && k === 1 && i % 5 === 3) col = o.inlay;
      p.px(bx + ux * off, by + uy * off, col);
    }
    if (o.teeth && i > 6 && i < L - 3 && ((i * 2) | 0) % 6 === 0) p.px(bx - ux * (th / 2 + 0.5), by - uy * (th / 2 + 0.5), c.steelLo);
  }
  if (o.broken) p.px(hx + dx * (L + 0.5) - ux * 0.8, hy + dy * (L + 0.5) - uy * 0.8, c.steelLo);   // jagged snapped tip
  // cross-guard (quillons curl toward the blade) and pommel
  const gx = hx + dx * 1.5, gy = hy + dy * 1.5, gw = o.guard || 2;
  p.line(gx - nx * gw, gy - ny * gw, gx + nx * gw, gy + ny * gw, o.guardCol || c.trim, 1);
  p.px(gx - nx * gw + dx, gy - ny * gw + dy, o.guardCol || c.trim); p.px(gx + nx * gw + dx, gy + ny * gw + dy, o.guardCol || c.trim);
  p.line(hx, hy, hx - dx * 2.5, hy - dy * 2.5, c.belt, 1);
  p.px(hx - dx * 3, hy - dy * 3, o.pommel || c.trim);
}

// ----------------------------------------------------------------------------------------- THE OATHBREAKER
function oathCloak(p, g, pose) {
  const { C, shX, shY, ph, lift } = g, len = 17, back = Math.max(0, g.lean) * 0.5;
  for (let i = 0; i < len; i++) {
    const sway = Math.sin(ph * 0.8 + i * 0.38) * (0.4 + i * 0.1);
    const y = shY + 1 + i - R(lift * i * 0.22);
    const left = shX - 3 - R(i * 0.34 + sway + back * i * 0.15);
    const right = shX + 1 - (i > 11 ? 1 : 0);
    for (let x = left; x <= right; x++) {
      if (i >= len - 3 && (x + i * 2) % 3 === 0) continue;                       // torn hem
      p.px(x, y, x === left ? C.cloakHi : (x - left) === 2 && i % 4 < 2 ? C.cloakLo : C.cloak);
    }
  }
}

function oathScarf(p, g, st) {
  const { C, shX, shY, ph, lift } = g, len = st.scarfLen || 11;
  const tail = (n, dy, col, shade) => {
    for (let i = 0; i < n; i++) {
      const x = shX - 2 - i;
      const y = shY + dy + R(Math.sin(ph + i * 0.75) * (1 + i * 0.12)) + (i > 3 ? 1 : 0) - R(lift * i * 0.35);
      const t = i < 3 ? 3 : i < 8 ? 2 : 1;
      if (i >= n - 2 && i % 2) continue;                                            // frayed end
      p.rect(x, y, 1, t, col); p.px(x, y, C.scarfHi); p.px(x, y + t - 1, shade);
    }
  };
  tail(Math.round(len * 0.6), 3, C.scarfLo, C.cloakLo);
  tail(len, 1, C.scarf, C.scarfLo);
  if (st.oath) for (let i = 2; i < len; i += 3) p.px(shX - 2 - i, shY - 1 + R(Math.sin(ph + i) * 2), PAL.y3);   // embers
}

function oathHead(p, hx, hy, st, pose) {
  const C = st.c, down = pose.headDown || 0;
  hx += pose.headDx || 0; hy += pose.headDy || 0;
  const sway = R(Math.sin(pose.scarf || 0));
  // mantle hanging from the back of the helm
  p.rect(hx - 4, hy, 2, 6, C.cloak); p.px(hx - 5 + sway, hy + 5, C.cloak); p.px(hx - 4, hy + 6, C.cloakLo); p.px(hx - 4, hy, C.cloakHi);
  // helm: cap, barrel, chin
  p.rect(hx - 2, hy - 4, 5, 1, C.hi);
  p.rect(hx - 3, hy - 3, 7, 7, C.armor); p.rect(hx - 3, hy - 3, 7, 1, C.hi);
  p.rect(hx + 3, hy - 3, 1, 7, C.hi); p.rect(hx - 3, hy - 2, 1, 6, C.lo);
  p.rect(hx - 2, hy + 4, 5, 1, C.lo);
  // cross-shaped visor: slit + nasal bar, breath holes
  p.rect(hx, hy - 1 + down, 4, 2, PAL.ink);
  p.px(hx + 1, hy - 3, C.hi); p.px(hx + 1, hy - 2, C.hi);
  p.rect(hx + 1, hy + 1 + down, 1, 3 - down, C.hi);
  p.px(hx + 2, hy + 2, C.lo); p.px(hx + 3, hy + 2, C.lo); p.px(hx + 2, hy + 3, C.lo);
  p.px(hx + 2, hy - 1 + down, C.eye); p.px(hx + 3, hy - 1 + down, C.eye);   // the single burning eye
  if (C.glow) { p.px(hx + 3, hy - 2 + down, C.glow); p.px(hx + 4, hy - 1 + down, C.glow); }
  // the Hollow Crown: a king's crown fused to the helm, three of its spikes snapped
  p.rect(hx - 3, hy - 4, 7, 1, C.trim); p.px(hx + 1, hy - 4, C.lo);
  const sp = [[-3, 2], [-1, 4], [1, 3], [3, 2]];
  for (const [dx, h] of sp) {
    for (let k = 1; k <= h; k++) p.px(hx + dx, hy - 4 - k, k === h ? C.trimHi : C.trim);
  }
  p.px(hx + 2, hy - 7, C.trim);                                      // snapped shard leaning off the broken spike
}

export function drawOathbreaker(p, pose, st) {
  const g = geom(pose, st), { C, D, hipX, hipY, shX, shY, base, ph } = g;
  const oath = !!st.oath;
  oathCloak(p, g, pose); oathScarf(p, g, st);

  // back pauldron + back arm
  p.disc(shX - 3, shY + 1, 2, C.lo); p.px(shX - 4, shY, C.armor);
  const ab = pose.armB || { a: 100, r: 6 };
  arm(p, shX - 2, shY + 2, ab.a, ab.r, { upper: C.lo, fore: C.armor, joint: C.hi, skin: C.lo, th: 2 });

  // back leg
  const legs = pose.legs || [[-2, 0], [2, 0]];
  const LO = { a: 5.1, b: 5.1, th: 3, col: C.lo, hi: C.armor, cop: C.armor, boot: PAL.ink, bootHi: C.armor };
  leg(p, hipX - 1, hipY, legs[0][0], legs[0][1], base, LO);

  // torso: tapered breastplate, keel ridge, broken-ring sigil
  const T = D.torso;
  for (let r = 0; r < T; r++) {
    const t = r / (T - 1), xc = R(lerp(shX, hipX, t)), y = shY + r, w = R(lerp(8, 6, t)), x0 = xc - (w >> 1);
    p.rect(x0, y, w, 1, C.armor);
    if (r < T - 2) p.px(x0 + w - 1, y, C.hi);
    if (r > 0) p.px(x0, y, C.lo);
    if (r > 0 && r < 6) p.px(xc + 1, y, C.hi);
    if (r === 3 || r === 6) p.rect(x0 + 1, y, w - 2, 1, C.lo);                     // lame seams
  }
  const sx = R(lerp(shX, hipX, 0.28)) + 1, sy = shY + 2;
  for (const [dx, dy] of [[-1, 0], [0, 0], [-1, 1], [1, 1], [-1, 2], [0, 2], [1, 2]]) p.px(sx + dx, sy + dy, C.mark);
  if (oath) { p.px(sx, sy + 1, C.eye); p.px(shX + 1, shY + 6, C.mark); p.px(shX, shY + 7, C.mark); p.px(shX - 2, shY + 5, C.mark); }
  p.rect(shX - 3, shY - 1, 6, 2, C.hi); p.rect(shX - 3, shY - 1, 6, 1, C.steel);   // gorget

  // belt, tassets, chain
  p.rect(hipX - 4, hipY - 1, 8, 1, C.belt); p.rect(hipX, hipY - 1, 2, 1, C.trim);
  p.rect(hipX - 4, hipY, 8, 2, C.armor); p.rect(hipX - 4, hipY + 1, 8, 1, C.lo); p.px(hipX + 3, hipY, C.hi);
  for (let i = 0; i < 4; i++) p.px(hipX - 4 + R(Math.sin(ph + i) * 0.7), hipY + 2 + i, i % 2 ? C.steelLo : C.steel);   // swaying chain

  // front leg
  const HI = { a: 5.1, b: 5.1, th: 3, col: C.armor, hi: C.hi, cop: C.hi, boot: C.lo, bootHi: C.hi, cuff: C.trim };
  leg(p, hipX + 1, hipY, legs[1][0], legs[1][1], base, HI);

  // tabard hanging between the legs
  const tsw = R(Math.sin(ph + 1) * 1);
  for (let x = 0; x < 3; x++) {
    const ln = x === 1 ? 9 : 7;
    for (let y = 0; y < ln; y++) p.px(hipX + x + (y > 4 ? tsw : 0), hipY + 1 + y, y === ln - 1 ? C.tabHi : x === 2 ? C.tabHi : C.tab);
  }
  p.px(hipX + 1, hipY + 3, C.trim);

  // head
  oathHead(p, shX + 1, shY - 4, st, pose);

  // front arm, pauldron with spike, weapon
  const af = pose.armF || { a: 70, r: 6 };
  const [fhx, fhy] = arm(p, shX + 1, shY + 2, af.a, af.r, { upper: C.armor, fore: C.hi, joint: C.steel, skin: C.lo, glove: C.hi, th: 2 });
  p.ellipse(shX + 2, shY + 1, 3, 2, C.armor); p.rect(shX, shY - 1, 5, 1, C.hi); p.px(shX + 5, shY, C.hi); p.px(shX - 1, shY + 1, C.lo);
  p.tri(shX + 3, shY - 1, shX + 5, shY - 1, shX + 5, shY - 4, C.steel); p.px(shX + 5, shY - 4, C.steelHi);
  p.px(shX + 2, shY + 1, C.trim);
  if (pose.magic) { p.disc(fhx + 2, fhy, 3, PAL.p2); p.disc(fhx + 2, fhy, 2, PAL.p3); p.px(fhx + 2, fhy, PAL.p4); if (pose.magic > 1) { p.disc(fhx + 3, fhy, 4, PAL.p3); p.disc(fhx + 3, fhy, 2, PAL.p4); } }
  if (pose.sw !== undefined) {
    if (st.weapon === 'greatsword') blade(p, fhx, fhy, pose.sw, st.wLen, st.wTh, C, { fuller: true, inlay: oath ? PAL.r6 : PAL.y3, guard: 3, guardCol: PAL.y2, pommel: PAL.y3, teeth: true });
    else blade(p, fhx, fhy, pose.sw, st.wLen, st.wTh, C, { broken: true, guard: 2, guardCol: C.trim });
  }
}

// ----------------------------------------------------------------------------------------- HOLLOW SOLDIER
export function drawSoldier(p, pose, st) {
  const g = geom(pose, st), { C, D, hipX, hipY, shX, shY, base, ph } = g;
  const hunch = 1;
  // ragged cloth cape strips hanging off the shoulders
  for (const [ox, ln] of [[-3, 9], [-5, 12], [-7, 7]]) {
    for (let i = 0; i < ln; i++) { const sway = R(Math.sin(ph + i * 0.4 + ox) * (0.3 + i * 0.12)); p.px(shX + ox - R(i * 0.3) + sway, shY + 1 + i, i > ln - 3 ? C.scarfLo : C.scarf); p.px(shX + ox + 1 - R(i * 0.3) + sway, shY + 1 + i, C.scarfLo); }
  }
  const legs = pose.legs || [[-2, 0], [2, 0]];
  const LEG = { a: 5.1, b: 5.1, th: 3, col: C.skinLo, hi: C.skin, cop: C.steelLo, boot: C.boot, bootHi: C.hi, cuff: C.cloth };
  leg(p, hipX - 1, hipY, legs[0][0], legs[0][1], base, { ...LEG, col: C.lo });
  // hunched torso, broken cuirass and the hollow chest
  const T = D.torso;
  for (let r = 0; r < T; r++) {
    const t = r / (T - 1), xc = R(lerp(shX + hunch, hipX, t)), y = shY + r, w = R(lerp(8, 6, t)), x0 = xc - (w >> 1);
    p.rect(x0, y, w, 1, r > 5 ? C.cloth : C.armor);
    p.px(x0 + w - 1, y, C.hi); p.px(x0, y, C.lo);
  }
  const cx0 = R(lerp(shX + hunch, hipX, 0.4));
  p.rect(cx0 - 1, shY + 2, 4, 5, PAL.ink);                                           // hollow
  for (let i = 0; i < 3; i++) p.rect(cx0 - 1, shY + 2 + i * 2, 4, 1, C.skin);        // ribs
  const flick = Math.sin(ph * 2) > 0;
  p.px(cx0 + 1, shY + 4, flick ? '#ffd75a' : C.eye); p.px(cx0, shY + 4, C.eye);      // ember where the heart was
  p.rect(shX - 2, shY - 1, 6, 3, C.armor); p.rect(shX - 2, shY - 1, 6, 1, C.hi); p.px(shX + 3, shY, C.lo);
  p.rect(hipX - 4, hipY - 1, 8, 1, C.belt); p.px(hipX + 1, hipY - 1, C.trim);
  leg(p, hipX + 1, hipY, legs[1][0], legs[1][1], base, LEG);
  // tattered tabard strips
  for (const [ox, ln] of [[-2, 7], [0, 9], [2, 6]]) for (let i = 0; i < ln; i++) p.px(hipX + ox + (i > 4 ? R(Math.sin(ph + ox) * 1) : 0), hipY + i, i === ln - 1 ? C.scarfLo : C.scarf);
  // head: wide-brimmed kettle hat over a hollow face
  const hx = shX + 2, hy = shY - 4 + (pose.headDy || 0) + (pose.headDx ? 0 : 0), dn = pose.headDown || 0;
  p.rect(hx - 2, hy + 1, 5, 4, C.lo);
  p.px(hx, hy + 2 + dn, C.eye); p.px(hx + 2, hy + 2 + dn, C.eye);
  for (let i = -1; i <= 2; i++) p.px(hx + i, hy + 4 + dn, i % 2 ? C.skin : C.skinLo);   // jaw bone
  p.disc(hx, hy - 1, 3, C.armor); p.rect(hx - 3, hy - 3, 6, 1, C.hi);
  p.rect(hx - 6, hy, 13, 2, C.armor); p.rect(hx - 6, hy, 13, 1, C.hi);
  p.px(hx - 6, hy + 2, C.lo); p.px(hx + 6, hy + 2, C.lo); p.px(hx - 5, hy + 1, C.steelLo); p.px(hx + 3, hy + 1, C.steelLo);
  // round shield carried on the back arm
  const ab = pose.armB || { a: 100, r: 6 };
  const [bhx, bhy] = arm(p, shX - 1, shY + 2, ab.a, ab.r, { upper: C.lo, fore: C.armor, joint: C.hi, skin: C.skinLo });
  const sx = R(bhx + 2), sy = R(bhy);
  p.disc(sx, sy, 5, C.steelLo); p.disc(sx, sy, 4, '#54382b'); p.disc(sx - 1, sy - 1, 2, '#6e4a38');
  p.rect(sx - 4, sy, 9, 1, C.trim); p.rect(sx, sy - 4, 1, 9, C.trim);                 // faded cross
  p.rect(sx - 1, sy - 1, 2, 2, C.steelHi); p.px(sx + 2, sy + 2, PAL.ink); p.px(sx + 3, sy + 1, PAL.ink);
  // front arm + rusted sword
  const af = pose.armF || { a: 70, r: 6 };
  const [fhx, fhy] = arm(p, shX + 1, shY + 2, af.a, af.r, { upper: C.armor, fore: C.skinLo, joint: C.hi, skin: C.skin });
  if (pose.sw !== undefined) blade(p, fhx, fhy, pose.sw, st.wLen, st.wTh, C, { broken: true, teeth: true, guard: 2, guardCol: C.steelLo });
}

// ----------------------------------------------------------------------------------------- GRAVE ARCHER
export function drawArcher(p, pose, st) {
  const g = geom(pose, st), { C, hipX, hipY, shX, shY, base, ph, lift } = g;
  // quiver with fletching on the back
  p.rect(shX - 5, shY - 1, 3, 9, '#3d2a22'); p.rect(shX - 5, shY - 1, 1, 9, '#6e4a38'); p.rect(shX - 5, shY + 7, 3, 1, PAL.ink);
  p.px(shX - 5, shY - 3, C.skin); p.px(shX - 4, shY - 4, C.skinLo); p.px(shX - 3, shY - 3, C.skin); p.line(shX - 4, shY - 1, shX - 4, shY - 3, C.steelLo, 1);
  // feathered crow-cloak
  for (let i = 0; i < 14; i++) {
    const y = shY + i - R(lift * i * 0.2), sway = Math.sin(ph * 0.9 + i * 0.4) * (0.3 + i * 0.1);
    const left = shX - 3 - R(i * 0.3 + sway + Math.max(0, g.lean) * 0.4);
    for (let x = left; x <= shX + 1; x++) {
      if (i >= 11 && (x + i) % 2 === 0) continue;                                      // feather tips
      p.px(x, y, (x + i) % 3 === 0 ? C.cloth : (x === left ? C.hi : C.armor));
    }
  }
  const legs = pose.legs || [[-2, 0], [2, 0]];
  const LEG = { a: 5.3, b: 5.3, th: 2, col: C.lo, hi: C.hi, cop: C.skin, boot: C.boot, bootHi: C.steelLo };
  leg(p, hipX - 1, hipY, legs[0][0], legs[0][1], base, LEG);
  // narrow ragged torso, rosary of knucklebones
  for (let r = 0; r < 9; r++) { const t = r / 8, xc = R(lerp(shX, hipX, t)), y = shY + r, w = r < 7 ? 6 : 5; p.rect(xc - (w >> 1), y, w, 1, r < 3 ? C.armor : C.cloth); p.px(xc + (w >> 1) - 1, y, C.hi); }
  for (let i = 0; i < 4; i++) p.px(shX - 1 + i, shY + 3 + (i === 1 || i === 2 ? 1 : 0), C.skin);
  p.rect(hipX - 3, hipY - 1, 7, 1, C.belt); p.rect(hipX + 2, hipY, 3, 3, '#54382b'); p.px(hipX + 3, hipY, C.steelHi);
  leg(p, hipX + 1, hipY, legs[1][0], legs[1][1], base, { ...LEG, col: C.armor });
  // feather collar
  for (let x = -3; x <= 3; x++) { p.px(shX + x, shY - 1, (x & 1) ? C.hi : C.armor); p.px(shX + x, shY, C.armor); }
  // head: bird-skull mask in a deep hood
  const hx = shX + 1, hy = shY - 4 + (pose.headDy || 0), dn = pose.headDown || 0;
  p.disc(hx - 1, hy, 4, C.cloth); p.rect(hx - 5, hy, 3, 6, C.cloth); p.px(hx - 5, hy + 6, C.cloth);
  for (const [a, l] of [[-150, 6], [-125, 5], [-170, 4]]) p.line(hx - 2, hy - 2, hx - 2 + Math.cos(rad(a)) * l, hy - 2 + Math.sin(rad(a)) * l, C.hi, 1);   // crow feathers
  p.rect(hx, hy - 2 + dn, 4, 5, C.skin); p.rect(hx, hy - 2 + dn, 4, 1, C.skin); p.px(hx, hy + dn, C.skinLo);
  p.tri(hx + 3, hy - 1 + dn, hx + 3, hy + 2 + dn, hx + 10, hy + 2 + dn, C.skin);     // long beak
  p.line(hx + 3, hy + 2 + dn, hx + 9, hy + 2 + dn, C.skinLo, 1); p.px(hx + 6, hy + dn, C.skinLo);
  p.rect(hx + 1, hy - 1 + dn, 2, 2, PAL.ink); p.px(hx + 2, hy - 1 + dn, C.eye); p.px(hx + 2, hy - 2 + dn, C.glow);
  // arms + bone bow
  const ab = pose.armB || { a: 0, r: 7 };
  arm(p, shX - 1, shY + 2, ab.a, ab.r, { upper: C.lo, fore: C.armor, joint: C.skin, skin: C.skinLo, th: 2 });
  const af = pose.armF || { a: 70, r: 6 };
  const [fhx, fhy] = arm(p, shX + 1, shY + 2, af.a, af.r, { upper: C.armor, fore: C.hi, joint: C.skin, skin: C.skin, th: 2 });
  const draw = pose.draw || 0, hx2 = fhx, hy2 = fhy;
  for (let k = -9; k <= 9; k++) p.px(hx2 + 3 - (k * k) / 24 - draw * 0.5, hy2 + k, Math.abs(k) > 6 ? C.steelHi : C.skin);
  p.px(hx2 + 2, hy2 - 9, C.steelHi); p.px(hx2 + 2, hy2 + 9, C.steelHi); p.rect(hx2 + 2, hy2 - 1, 2, 3, C.trim);
  for (const k of [-4, 4]) p.px(hx2 + 3 - (k * k) / 24 - draw * 0.5 + 1, hy2 + k, C.skinLo);
  p.line(hx2 + 1, hy2 - 9, hx2 - 1 - draw * 4, hy2, C.trim, 1); p.line(hx2 - 1 - draw * 4, hy2, hx2 + 1, hy2 + 9, C.trim, 1);
  if (draw > 0.2) { p.line(hx2 - 1 - draw * 4, hy2, hx2 + 6, hy2, C.skin, 1); p.tri(hx2 + 6, hy2 - 1, hx2 + 6, hy2 + 1, hx2 + 9, hy2, C.steelHi); p.px(hx2 - draw * 4, hy2 - 1, C.skin); }
}

// ----------------------------------------------------------------------------------------- FALLEN PRIEST
export function drawPriest(p, pose, st) {
  const g = geom(pose, st), { C, D, hipX, hipY, shX, shY, ph } = g;
  const sway = pose.sway || 0, hx = shX + 1, hy = shY - 5 + (pose.headDy || 0);
  // broken halo hovering behind the head (gap at the top-right)
  for (let a = 0; a < 360; a += 14) {
    if (a > 255 && a < 305) continue;
    p.px(hx - 1 + Math.cos(rad(a)) * 7, hy - 2 + Math.sin(rad(a)) * 7, a % 28 === 0 ? PAL.y3 : PAL.y1);
  }
  p.px(hx + 5, hy - 8, PAL.y3); p.px(hx + 6, hy - 6, PAL.y1);                       // shards of the broken ring
  // bell-shaped robe, drawn over a hovering body
  const top = hipY - 1, h = D.robeH + (pose.hover || 0);
  for (let r = 0; r < h; r++) {
    const t = r / (h - 1), w = R(lerp(9, 18, Math.pow(t, 0.8))), x = R(hipX - sway * t * 2.2), x0 = x - (w >> 1);
    p.rect(x0, top + r, w, 1, C.armor);
    for (let f = 3; f < w - 1; f += 4) p.px(x0 + f, top + r, C.lo);                 // vertical folds
    p.px(x0 + w - 1, top + r, C.hi); p.px(x0, top + r, C.lo);
    if (r > 2 && r < h - 4) p.px(x + 2, top + r, C.trim);                           // embroidered vertical band
    if (r === h - 4 || r === h - 3) p.rect(x0, top + r, w, 1, r === h - 4 ? C.trim : C.lo);   // gold hem band
  }
  const hem = top + h, xh = R(hipX - sway * 2.2);
  for (let i = -8; i <= 8; i++) { const d = ((i + 20 + R((pose.sway || 0) * 4)) % 3); if (d === 0) { p.px(xh + i, hem, C.armor); p.px(xh + i, hem + 1, C.lo); } else if (d === 1) p.px(xh + i, hem, C.lo); }
  // rosary beads swinging from the waist
  for (let i = 0; i < 6; i++) p.px(hipX + 3 + R(Math.sin(ph + i * 0.6) * 0.8), hipY + 2 + i * 2, i % 2 ? C.steelHi : C.trim);
  // shoulder mantle and pectoral cross
  for (let x = -5; x <= 5; x++) { const dy = Math.abs(x) > 3 ? 2 : Math.abs(x) > 1 ? 3 : 4; p.rect(shX + x, shY, 1, dy, x > 3 ? C.hi : C.cloth); p.px(shX + x, shY + dy - 1, C.lo); }
  p.rect(shX + 1, shY + 2, 1, 7, C.trim); p.rect(shX - 1, shY + 4, 5, 1, C.trim);
  // head: twin-peaked mitre, hollow face
  p.disc(hx, hy, 4, C.cloth); p.rect(hx - 4, hy + 1, 3, 6, C.cloth);
  p.rect(hx + 1, hy - 1, 4, 5, PAL.ink);
  p.px(hx + 2, hy + 1 + (pose.headDown || 0), C.eye); p.px(hx + 4, hy + 1 + (pose.headDown || 0), C.eye);
  p.tri(hx - 4, hy - 2, hx, hy - 2, hx - 3, hy - 10, C.armor); p.tri(hx, hy - 2, hx + 4, hy - 2, hx + 3, hy - 10, C.hi);
  p.line(hx, hy - 2, hx, hy - 6, C.trim, 1); p.rect(hx - 4, hy - 3, 9, 1, C.trim); p.px(hx - 3, hy - 10, C.trimHi); p.px(hx + 3, hy - 10, C.trimHi);
  // back sleeve + front sleeve flaring around the hands
  const ab = pose.armB || { a: 110, r: 6 };
  const bh = [shX - 2 + Math.cos(rad(ab.a)) * ab.r, shY + 3 + Math.sin(rad(ab.a)) * ab.r];
  p.tri(shX - 3, shY + 1, shX - 1, shY + 5, bh[0], bh[1] + 4, C.lo); p.line(shX - 2, shY + 2, bh[0], bh[1], C.cloth, 3); p.rect(bh[0] - 1, bh[1], 2, 2, C.skinLo);
  const af = pose.armF || { a: 60, r: 6 };
  const fh = [shX + 2 + Math.cos(rad(af.a)) * af.r, shY + 3 + Math.sin(rad(af.a)) * af.r];
  p.line(shX + 2, shY + 3, fh[0], fh[1], C.armor, 3); p.line(shX + 2, shY + 4, fh[0] - 1, fh[1] + 2, C.hi, 1);
  p.tri(fh[0] - 3, fh[1] + 1, fh[0] + 1, fh[1] + 1, fh[0] - 2, fh[1] + 6, C.lo);
  p.rect(fh[0], fh[1] - 1, 2, 2, C.skin);
  // staff topped with a reliquary: crescent cradle around a glowing orb
  if (pose.sw !== undefined) {
    const dx = Math.cos(rad(pose.sw)), dy = Math.sin(rad(pose.sw)), g2 = pose.glow || 0;
    p.line(fh[0] - dx * 6, fh[1] - dy * 6, fh[0] + dx * 20, fh[1] + dy * 20, C.trim, 1);
    for (let i = 4; i < 18; i += 6) p.px(fh[0] + dx * i + 1, fh[1] + dy * i, C.steelLo);
    const ox = fh[0] + dx * 22, oy = fh[1] + dy * 22;
    for (let a = 20; a <= 160; a += 20) p.px(ox + Math.cos(rad(a)) * 4, oy + Math.sin(rad(a)) * 4, C.steelHi);
    p.disc(ox, oy, 2, C.glow || PAL.p3); p.px(ox, oy, PAL.p4);
    if (g2 > 0) { p.disc(ox, oy, 4 + (g2 > 0.6 ? 1 : 0), PAL.p3); p.disc(ox, oy, 2, PAL.p4); }
  }
}

// ----------------------------------------------------------------------------------------- IRON EXECUTIONER
export function drawExecutioner(p, pose, st) {
  const g = geom(pose, st), { C, D, hipX, hipY, shX, shY, base, ph } = g;
  // back arm
  const ab = pose.armB || { a: 100, r: 8 };
  arm(p, shX - 4, shY + 3, ab.a, ab.r, { upper: C.lo, fore: C.armor, joint: C.hi, skin: C.lo, th: 5, len: 11, hand: 4 });
  const legs = pose.legs || [[-3, 0], [3, 0]];
  const LEG = { a: 6.8, b: 6.8, th: 5, col: C.armor, hi: C.hi, cop: C.steel, boot: C.lo, bootHi: C.hi, bootW: 6, cuff: C.trim };
  leg(p, hipX - 2, hipY, legs[0][0], legs[0][1], base, { ...LEG, col: C.lo });
  // barrel torso: riveted breastplate with lames, chains across the chest
  const T = D.torso;
  for (let r = 0; r < T; r++) {
    const t = r / (T - 1), xc = R(lerp(shX, hipX, t)), y = shY + r, w = R(lerp(14, 11, t)), x0 = xc - (w >> 1);
    p.rect(x0, y, w, 1, r % 4 === 3 ? C.lo : C.armor);
    p.px(x0 + w - 1, y, C.hi); p.px(x0, y, C.lo);
    if (r % 4 === 1) for (let x = 2; x < w - 1; x += 4) p.px(x0 + x, y, C.steelLo);   // rivets
  }
  for (let i = 0; i <= 12; i++) { const x = shX - 5 + i * 0.95, y = shY + 1 + i * 0.7; p.px(x, y, i % 2 ? C.steel : C.steelLo); p.px(x, y + 1, PAL.ink); }
  for (let i = 0; i <= 12; i++) { const x = shX + 5 - i * 0.95, y = shY + 1 + i * 0.7; p.px(x, y, i % 2 ? C.steel : C.steelLo); }
  p.rect(hipX - 7, hipY - 2, 14, 2, C.belt); p.rect(hipX - 1, hipY - 2, 3, 2, C.trim);
  leg(p, hipX + 2, hipY, legs[1][0], legs[1][1], base, LEG);
  // blood-stained leather apron
  const asw = R(Math.sin(ph) * 0.6);
  for (let i = 0; i < 13; i++) {
    const w = 11 - (i > 9 ? 2 : 0) + (i > 4 ? 1 : 0), x0 = hipX - 5 + (i > 6 ? asw : 0), y = hipY + i;
    p.rect(x0, y, w, 1, i % 5 === 4 ? C.scarfLo : C.cloth);
    p.px(x0 + w - 1, y, C.scarf); if (i % 3 === 1) p.px(x0 + 3, y, C.scarfLo);
  }
  for (const [dx, dy] of [[1, 3], [2, 4], [6, 5], [7, 8], [3, 9]]) p.px(hipX - 5 + dx, hipY + dy, '#2a060c');
  // head sunk between huge shoulders: iron bucket helm with a T-slit
  const hx = shX + 1, hy = shY - 3 + (pose.headDy || 0), dn = pose.headDown || 0;
  p.rect(hx - 7, hy - 1, 3, 9, PAL.ink);                                               // hood cloth behind
  p.rect(hx - 4, hy - 5, 9, 11, C.armor); p.rect(hx - 3, hy - 6, 7, 1, C.armor);
  p.rect(hx - 3, hy - 6, 7, 1, C.hi); p.rect(hx - 4, hy - 5, 9, 1, C.hi);
  p.rect(hx + 4, hy - 5, 1, 11, C.hi); p.rect(hx - 4, hy - 4, 1, 10, C.lo);
  p.rect(hx - 4, hy + 5, 9, 1, C.lo);
  p.rect(hx - 1, hy - 1 + dn, 6, 2, PAL.ink); p.rect(hx + 1, hy - 1 + dn, 2, 6 - dn, PAL.ink);     // T-slit
  p.px(hx + 3, hy - 1 + dn, C.eye); p.px(hx + 4, hy - 1 + dn, C.eye); if (C.glow) p.px(hx + 5, hy - 1 + dn, C.glow);
  for (const [dx, dy] of [[-3, -4], [3, -4], [-3, 4], [3, 4]]) p.px(hx + dx, hy + dy, C.steelHi);   // rivets
  p.px(hx + 4, hy + 2, C.lo); p.px(hx + 4, hy + 4, C.lo);
  p.rect(hx - 4, hy + 6, 10, 2, C.hi); p.rect(hx - 4, hy + 7, 10, 1, C.lo);                           // gorget
  // pauldrons: huge, spiked
  p.ellipse(shX - 4, shY + 1, 4, 3, C.lo); p.rect(shX - 7, shY - 1, 5, 1, C.armor);
  p.ellipse(shX + 4, shY + 1, 5, 3, C.armor); p.rect(shX, shY - 2, 9, 1, C.hi); p.px(shX + 9, shY + 1, C.hi);
  for (const [sx2, h] of [[1, 3], [4, 5], [7, 3]]) p.tri(shX + sx2, shY - 2, shX + sx2 + 2, shY - 2, shX + sx2 + 1, shY - 2 - h, C.steel);
  p.px(shX + 5, shY + 1, C.trim);
  // front arm + cleaver
  const af = pose.armF || { a: 70, r: 8 };
  const [fhx, fhy] = arm(p, shX + 3, shY + 3, af.a, af.r, { upper: C.armor, fore: C.hi, joint: C.steel, skin: C.lo, th: 5, len: 11, hand: 4, glove: C.steelHi });
  if (pose.sw !== undefined) {
    const L = st.wLen, dx = Math.cos(rad(pose.sw)), dy = Math.sin(rad(pose.sw)), nx = -dy, ny = dx;
    p.line(fhx - dx * 6, fhy - dy * 6, fhx + dx * L, fhy + dy * L, '#54382b', 2);
    for (let i = 2; i < L - 2; i += 7) p.line(fhx + dx * i - nx, fhy + dy * i - ny, fhx + dx * i + nx, fhy + dy * i + ny, C.steelLo, 1);
    for (let i = 0; i < 3; i++) p.px(fhx - dx * (7 + i) + (i % 2), fhy - dy * (7 + i) + 1 + i, i % 2 ? C.steel : C.steelLo);   // pommel chain
    const ex = fhx + dx * (L - 2), ey = fhy + dy * (L - 2);
    p.tri(ex - nx * 7, ey - ny * 7, ex + nx * 7, ey + ny * 7, ex + dx * 9, ey + dy * 9, C.steelLo);
    p.tri(ex - nx * 6, ey - ny * 6, ex + nx * 6, ey + ny * 6, ex + dx * 7, ey + dy * 7, C.steel);
    p.tri(ex - nx * 4, ey - ny * 4, ex + nx * 4, ey + ny * 4, ex + dx * 4, ey + dy * 4, C.steelHi);
    p.line(ex - nx * 7 + dx * 8, ey - ny * 7 + dy * 8, ex + nx * 7 + dx * 8, ey + ny * 7 + dy * 8, C.steelHi, 1);   // honed edge
    p.px(ex + dx * 3, ey + dy * 3, '#7a0e1e'); p.px(ex - nx * 3 + dx * 2, ey - ny * 3 + dy * 2, '#7a0e1e'); p.px(ex + nx * 2 + dx * 5, ey + ny * 2 + dy * 5, '#4a0a14');
    p.px(ex - nx * 6 + dx * 2, ey - ny * 6 + dy * 2, PAL.ink);                                                       // notch
  }
}

// ----------------------------------------------------------------------------------------- PLAGUE HOUND
export function drawHound(p, pose, W, H) {
  const base = H - 1, cx = W >> 1;
  const f = pose.stretch || 0, crouch = pose.crouch || 0, ph = pose.phase || 0;
  const C = { fur: '#2c3026', furHi: '#4d5540', furLo: '#13160e', skin: '#6a6e58', rib: '#bdb8a4', ribLo: '#8a8670', eye: '#9aff5a', maw: '#7a0e1e', plague: '#6a8a3a', plagueHi: '#c8ff7a', bone: '#d8d2bc' };
  const bodyY = base - 9 + crouch;
  const paw = (x, off, front) => {
    const sw = Math.sin(ph + off) * (pose.legAmp ?? 3), lift = Math.max(0, Math.cos(ph + off)) * (pose.legLift ?? 2);
    const fx = x + sw + (pose.legSpread || 0) * (front ? 1 : -1), fy = base - lift - 1;
    const sy = bodyY + 2, k = ik(x, sy, fx, fy, front ? 4.4 : 5, front ? 4.4 : 5, front ? kneeBack : kneeFwd);
    p.line(x, sy, k[0], k[1], C.furLo, 2); p.line(k[0], k[1], fx, fy, C.furLo, 1);
    p.px(k[0], k[1], C.fur);
    p.rect(fx - 1, fy, 3, 2, C.furLo); p.px(fx + 2, fy + 1, C.bone); p.px(fx + 1, fy + 1, C.bone);   // paw + claws
  };
  paw(cx - 8 - f, 0, false); paw(cx - 5 - f, Math.PI, false);
  // gaunt body: deep chest, tucked waist, heavy haunch
  p.ellipse(cx + 3 + f, bodyY, 7, 5, C.fur); p.ellipse(cx - 4, bodyY + 1, 5, 3, C.fur); p.ellipse(cx - 9 - f, bodyY, 4, 4, C.fur);
  p.ellipse(cx + 3 + f, bodyY - 1, 6, 3, C.furHi);
  for (let i = -1; i <= 3; i++) { p.line(cx + 1 + i * 2 + f, bodyY - 2, cx + i * 2 + f, bodyY + 3, C.rib, 1); p.px(cx + i * 2 + f, bodyY + 3, C.ribLo); }   // exposed ribs
  for (let i = -3; i <= 4; i++) p.px(cx + i * 2 - f, bodyY - 5 - (i % 2 ? 0 : 1) - (pose.hackles ? 1 : 0), C.bone);                                  // spine ridge
  p.px(cx - 4, bodyY - 2, C.skin); p.px(cx - 3, bodyY - 2, C.skin); p.px(cx - 10, bodyY - 1, C.skin);                                                 // bald mange
  for (const [dx, dy] of [[2, -4], [-2, -3], [6, -3], [-7, -2]]) { p.px(cx + dx, bodyY + dy, C.plague); p.px(cx + dx + 1, bodyY + dy - 1, C.plagueHi); }   // pustules
  paw(cx + 6 + f, Math.PI, true); paw(cx + 9 + f, 0, true);
  // neck + head with a hinged lower jaw
  const hx = cx + 12 + f + (pose.headFwd || 0), hy = bodyY - 4 + (pose.headDy || 0);
  p.line(cx + 8 + f, bodyY - 2, hx - 1, hy, C.fur, 4);
  p.ellipse(hx + 1, hy, 4, 3, C.fur); p.rect(hx + 3, hy - 1, 5, 3, C.fur); p.rect(hx + 3, hy - 1, 5, 1, C.furHi);
  const maw = pose.maw || 0;
  if (maw) {
    p.tri(hx + 2, hy + 1, hx + 8, hy + 2, hx + 8, hy + 2 + maw * 1.5, C.maw);                                    // gullet
    p.tri(hx + 1, hy + 2, hx + 8, hy + 2 + maw * 1.6, hx + 5, hy + 4 + maw * 1.6, C.fur);                        // lower jaw
    for (let i = 0; i < 3; i++) { p.px(hx + 4 + i * 2, hy + 2, C.bone); p.px(hx + 4 + i * 2, hy + 2 + Math.round(maw * 1.2) + 1, C.bone); }
    p.px(hx + 6, hy + 4 + maw * 1.6, C.plague);                                                                 // drool
  } else { p.rect(hx + 2, hy + 2, 6, 1, C.furLo); for (let i = 0; i < 3; i++) p.px(hx + 4 + i * 2, hy + 3, C.bone); }
  p.px(hx + 3, hy - 1, C.eye); p.px(hx + 4, hy - 1, C.eye); p.px(hx + 3, hy - 2, C.plagueHi);
  p.tri(hx - 2, hy - 2, hx + 1, hy - 2, hx - 4, hy - 7, C.fur); p.px(hx - 3, hy - 6, C.furLo);                    // torn ear
  // whip tail with vertebrae showing
  const tl = pose.tail || 0;
  p.line(cx - 12 - f, bodyY - 1, cx - 16 - f, bodyY - 3 + tl, C.furLo, 1); p.line(cx - 16 - f, bodyY - 3 + tl, cx - 19 - f, bodyY - 6 + tl, C.furLo, 1);
  p.px(cx - 14 - f, bodyY - 2 + tl * 0.5, C.bone); p.px(cx - 18 - f, bodyY - 5 + tl, C.bone);
  if (pose.mist) { p.px(cx - 3, bodyY - 7, C.plague); p.px(cx + 3, bodyY - 8, C.plagueHi); p.px(cx - 8, bodyY - 6, C.plague); }
}
