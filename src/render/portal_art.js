// Portals: the doors of the Seal. Each region's exit looks like part of THAT kingdom, not a generic glowing door.
//   bell    THE TOLL GATE      (Village -> Hollow)    a gothic arch hung with silent bells; a great bell swings in the light
//   drowned THE DROWNED DOOR   (Hollow -> Foundry)    a vertical wound in the stone: crimson water standing upright, held by roots and chains
//   slag    THE SLAG MOUTH     (Foundry -> next)      a furnace throat, cooling at its rim, white-hot inside, embers rising
//   frost   THE FROZEN STANDARD (Muster -> Sanctuary) a ring of frost on a planted standard; reserved for the Winter Muster
// Everything is drawn with 1 px rects each frame (about 70 rows), so there is no cache and no canvas allocation.
// `open` 0..1 eases the gate from a dead outline to a living door. Colours are deliberately limited so it reads against the region art.

export const PORTAL_W = 52, PORTAL_H = 72;

const INK = '#0b0a10';
const hex = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Half-width of an arch (rounded top, straight sides) at row y (0 = apex). */
function archHalf(y, hw, rise) { return y >= rise ? hw : Math.max(0, Math.round(Math.sqrt(1 - Math.pow((rise - y) / rise, 2)) * hw)); }

function frame(ctx, x0, y0, hw, rise, h, col, hi, thick = 4) {
  for (let y = 0; y < h; y++) {
    const w = archHalf(y, hw, rise), wi = archHalf(y, hw - thick, Math.max(1, rise - thick / 2));
    if (y < 2) { ctx.fillStyle = col; ctx.fillRect(x0 - w, y0 + y, w * 2, 1); continue; }
    ctx.fillStyle = col; ctx.fillRect(x0 - w, y0 + y, w - wi, 1); ctx.fillRect(x0 + wi, y0 + y, w - wi, 1);
    ctx.fillStyle = hi; ctx.fillRect(x0 - w, y0 + y, 1, 1);
  }
}

function inside(ctx, x0, y0, hw, rise, h, thick, fn) {
  for (let y = 2; y < h; y++) {
    const wi = archHalf(y, hw - thick, Math.max(1, rise - thick / 2));
    if (wi > 0) fn(x0 - wi, y0 + y, wi * 2, y, h);
  }
}

/** x, y = screen position of the portal's feet (bottom centre). */
export function drawPortal(ctx, portal, x, y, t) {
  const o = portal.open, kind = portal.kind || 'bell';
  const top = Math.round(y - PORTAL_H), cx = Math.round(x), hw = PORTAL_W / 2, rise = 22, h = PORTAL_H;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.save();
  // light spill on the floor and wall when awake
  if (o > 0.02) {
    const g = ctx.createRadialGradient(cx, y - 24, 4, cx, y - 24, 70);
    const c = kind === 'drowned' ? '212,42,60' : kind === 'slag' ? '255,150,50' : kind === 'frost' || kind === 'muster' ? '170,210,255' : '255,215,120';
    g.addColorStop(0, `rgba(${c},${0.30 * o})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(cx - 80, y - 100, 160, 130);
  }
  if (kind === 'muster') {
    // THE STANDING STANDARD: two colossal planted spears hold a taut banner of cold light. Dormant: a grey rag. Awake: it burns pale blue, a door in the cloth.
    const sp = (sx) => { ctx.fillStyle = INK; ctx.fillRect(sx - 3, top + 6, 6, h - 6); ctx.fillStyle = '#5a4a3e'; ctx.fillRect(sx - 2, top + 8, 4, h - 8); ctx.fillStyle = '#8a745c'; ctx.fillRect(sx - 2, top + 8, 1, h - 8);
      ctx.fillStyle = INK; ctx.fillRect(sx - 6, top + 4, 12, 4); for (let r = 0; r < 12; r++) { const w = Math.max(1, 6 - (r >> 1)); ctx.fillRect(sx - w - 1, top - r + 4, w * 2 + 2, 1); }
      ctx.fillStyle = '#a6b8cc'; for (let r = 0; r < 12; r++) { const w = Math.max(0, 5 - (r >> 1)); ctx.fillRect(sx - w, top - r + 4, w * 2, 1); }
      ctx.fillStyle = '#e8f4ff'; ctx.fillRect(sx - 1, top - 8, 1, 10); };
    const bw = 30, bx0 = cx - bw / 2, by0 = top + 14, bh = 50;
    for (let r = 0; r < bh; r++) {
      const edge = Math.round(Math.sin(r * 0.3 + t * (o > 0.02 ? 5 : 2)) * (1 + 2 * (r / bh)) * (o > 0.02 ? 1 : 0.5)), k = r / bh;
      const c = o > 0.02 ? mix([34, 40, 56], mix([110, 170, 230], [240, 250, 255], 0.5 + 0.5 * Math.sin(r * 0.35 - t * 3)), o * (0.45 + 0.55 * (1 - k))) : (r % 9 === 8 ? [40, 26, 32] : [64, 46, 56]);
      ctx.fillStyle = hex(...c); ctx.fillRect(bx0 + edge, by0 + r, bw - (r > bh - 8 ? (r - (bh - 8)) % 4 * 2 : 0), 1);
      ctx.fillStyle = INK; ctx.fillRect(bx0 + edge - 1, by0 + r, 1, 1);
    }
    sp(cx - 22); sp(cx + 22);
    ctx.fillStyle = INK; ctx.fillRect(cx - 24, by0 - 3, 49, 3); ctx.fillStyle = '#b79a52'; ctx.fillRect(cx - 22, by0 - 2, 45, 1);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = o > 0.2 ? '#fff1b0' : '#6a5a2a'; ctx.fillRect(cx - 12 + i * 4, by0 + 6, 2, 2 + (i === 3 ? 1 : 0)); }   // the seven crowns
    if (o > 0.3) { ctx.fillStyle = `rgba(230,246,255,${0.5 * o * pulse})`; ctx.fillRect(cx - 4, by0 + 22, 9, 1); ctx.fillRect(cx - 1, by0 + 18, 3, 9); }
    for (let i = 0; i < 6; i++) { const e = (t * 0.4 + i * 0.31) % 1; ctx.fillStyle = `rgba(235,245,255,${(1 - e) * 0.8 * Math.max(o, 0.3)})`; ctx.fillRect(cx - 18 + i * 7 + Math.round(Math.sin(t * 2 + i) * 4), Math.round(y - 6 - e * 56), 1, 1); }   // snow lifting off the cloth
  } else if (kind === 'drowned') {
    // the stone is torn open: a ragged vertical ellipse of upright crimson water
    const ry = 34, rx = 17, cy = top + 38;
    for (let j = -ry; j <= ry; j++) {
      const k = j / ry, base = Math.sqrt(1 - k * k) * rx, wob = Math.sin(j * 0.45 + t * 1.6) * 1.2 * (1 - Math.abs(k));
      const w = Math.max(0, Math.round(base + wob));
      if (!w) continue;
      ctx.fillStyle = '#2a0610'; ctx.fillRect(cx - w - 2, cy + j, w * 2 + 4, 1);                 // rim of wet stone
      ctx.fillStyle = '#12060c'; ctx.fillRect(cx - w - 1, cy + j, w * 2 + 2, 1);
      const wave = 0.5 + 0.5 * Math.sin(j * 0.5 - t * 2.4 + Math.sin(t) * 2);
      const c = o > 0.02 ? mix([40, 8, 18], [190 + 50 * wave, 30 + 40 * wave, 44 + 20 * wave], o * (0.55 + 0.45 * wave)) : [26, 8, 14];
      ctx.fillStyle = hex(...c); ctx.fillRect(cx - w, cy + j, w * 2, 1);
      if (o > 0.3 && (j + (t * 12 | 0)) % 9 === 0) { ctx.fillStyle = 'rgba(255,200,190,0.55)'; ctx.fillRect(cx - (w >> 1), cy + j, w >> 1, 1); }   // a bright current
    }
    // roots and chains hold the wound open
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1, yy = top + 6 + i * 7, len = 6 + (i * 5) % 9;
      ctx.fillStyle = INK; ctx.fillRect(cx + s * (rx - 1), yy, s * len, 3);
      ctx.fillStyle = i % 3 === 0 ? '#6a6878' : '#3a2a22'; ctx.fillRect(cx + s * (rx - 1), yy + 1, s * (len - 1), 1);
    }
    // an eye-shaped glint that opens with the door
    if (o > 0.4) { ctx.fillStyle = `rgba(255,120,110,${0.6 * o * pulse})`; ctx.fillRect(cx - 3, cy - 2, 7, 1); ctx.fillRect(cx - 1, cy - 3, 3, 3); }
  } else {
    const col = kind === 'slag' ? '#3a2a26' : kind === 'frost' ? '#5a6a82' : '#2e2c38';
    const hi = kind === 'slag' ? '#7a5238' : kind === 'frost' ? '#c8dcf0' : '#6a6878';
    inside(ctx, cx, top, hw, rise, h, 4, (x0, yy, w, row, hh) => {
      const k = row / hh;
      let c;
      if (kind === 'slag') {
        const heat = 0.5 + 0.5 * Math.sin(row * 0.35 - t * 3 + Math.sin(t * 1.3) * 2);
        c = o > 0.02 ? mix([30, 14, 12], mix([220, 90, 24], [255, 232, 160], heat * k), o) : [22, 12, 12];
      } else if (kind === 'frost') {
        const sh = 0.5 + 0.5 * Math.sin(row * 0.3 + t * 1.4);
        c = o > 0.02 ? mix([14, 20, 34], mix([110, 160, 220], [230, 244, 255], sh), o * (0.4 + 0.6 * k)) : [14, 20, 34];
      } else {
        const sh = 0.5 + 0.5 * Math.sin(row * 0.4 + t * 2);
        c = o > 0.02 ? mix([16, 14, 20], mix([160, 110, 30], [255, 226, 140], sh * (1 - k * 0.5)), o * (0.5 + 0.5 * (1 - k))) : [14, 12, 18];
      }
      ctx.fillStyle = hex(...c); ctx.fillRect(x0, yy, w, 1);
      if (o > 0.3 && (row + (t * 14 | 0)) % 11 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0 + 2, yy, w - 4, 1); }
    });
    frame(ctx, cx, top, hw, rise, h, col, hi, 4);
    if (kind === 'bell') {
      // silent bells on chains along the arch, and a great bell swinging in the light
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.1 + 0.8 * i / 6), bx = Math.round(cx - Math.cos(a) * (hw - 2)), by = top + Math.round(rise - Math.sin(a) * (rise - 1)) + 3;
        const sw = Math.round(Math.sin(t * 1.4 + i) * (o > 0.2 ? 1.5 : 0.4));
        ctx.fillStyle = INK; ctx.fillRect(bx + sw - 2, by + 3, 5, 5); ctx.fillStyle = '#8a6a22'; ctx.fillRect(bx + sw - 1, by + 4, 3, 3); ctx.fillStyle = '#e0a824'; ctx.fillRect(bx + sw - 1, by + 4, 1, 1);
        ctx.fillStyle = '#4a4858'; ctx.fillRect(bx, by, 1, 3);
      }
      const sw = Math.round(Math.sin(t * 1.1) * (o > 0.2 ? 5 : 1)), bx = cx + sw, by = top + 28;
      ctx.fillStyle = INK; ctx.fillRect(bx - 7, by + 4, 15, 14); ctx.fillRect(bx - 5, by, 11, 5); ctx.fillRect(bx - 1, by - 8, 3, 9);
      ctx.fillStyle = o > 0.2 ? '#c8942a' : '#4a3a1a'; ctx.fillRect(bx - 6, by + 5, 13, 12); ctx.fillRect(bx - 4, by + 1, 9, 4);
      ctx.fillStyle = o > 0.2 ? '#ffe08a' : '#6a5a2a'; ctx.fillRect(bx - 5, by + 6, 2, 9);
      ctx.fillStyle = INK; ctx.fillRect(bx - 1, by + 18, 3, 3);
    }
    if (kind === 'slag') {
      // cooling rim, a lintel of cast names, and rising embers
      ctx.fillStyle = '#1a0e0c'; ctx.fillRect(cx - hw - 2, y - 3, PORTAL_W + 4, 3);
      for (let i = 0; i < 6; i++) { const e = (t * 0.55 + i * 0.37) % 1; ctx.fillStyle = `rgba(255,${150 + i * 14},60,${(1 - e) * o})`; ctx.fillRect(cx - 16 + i * 6 + Math.round(Math.sin(t * 2 + i * 2) * 3), Math.round(y - 8 - e * 52), 1 + (i & 1), 1 + (i & 1)); }
    }
    if (kind === 'frost') {
      for (let i = 0; i < 8; i++) { ctx.fillStyle = '#e8f4ff'; const s = i % 2 ? 1 : -1; ctx.fillRect(cx + s * (hw - 3), top + 14 + i * 7, s * (2 + (i * 3) % 5), 1); }
    }
  }
  // base slab and a step so it reads as standing on the floor
  ctx.fillStyle = INK; ctx.fillRect(cx - hw - 4, y - 2, PORTAL_W + 8, 2);
  ctx.fillStyle = kind === 'slag' ? '#4a2a1a' : kind === 'drowned' ? '#3a1a22' : '#4a4858'; ctx.fillRect(cx - hw - 3, y - 2, PORTAL_W + 6, 1);
  ctx.restore();
}
