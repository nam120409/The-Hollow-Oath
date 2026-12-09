// THE HOLLOW OATH: original effect set. One parametric cut used for the light, finisher, heavy and air slashes: a smear whose
// leading edge is white and cools toward the tail, a thin echo inside it, a dotted trace left behind, a glint at the tip and a few
// sparks. Each recipe (radius, sweep angles, tilt, weight, speed) gives the attack its own silhouette.
// The smear/echo/trace recipe follows Sprite Fusion's open-source slash technique (https://www.spritefusion.com/pixel-art-vfx/slash),
// MIT License, Copyright (c) 2026 Hugo Duprez; the shapes, timings and palettes are this game's own.
import { Particles, P, Rng, fit, sparkle, clamp, smooth, ease, TAU } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Slash arc", desc: "A parametric cut: white leading edge cooling toward the tail, an echo, a dotted trace, a tip glint and sparks.",
  tags: ["slash", "melee", "hollow", "directional", "one-shot"], size: [128, 112], origin: [56, 56], duration: 0.5, loop: false, fps: 30, bg: "dark",
  options: {
    palette: ["#0c1a2c", "#17324c", "#2f5f8a", "#5a98c4", "#9cd4f0", "#d8f2ff", "#ffffff"], sparks: ["#ffffff", "#d8f2ff", "#7ec0e8", "#2f5f8a"],
    radius: 26, a0: -2.3, a1: 0.9, sy: 0.55, rot: -0.2, W: 7, sweep: 0.05, hold: 0.03, trail: 0.16, echo: 1, sparksN: 6, seed: 3, dx: 0, dy: 0,
  },
};

const onArc = (s, r, a) => { const lx = Math.cos(a) * r, ly = Math.sin(a) * r * s.sy, c = Math.cos(s.rot), n = Math.sin(s.rot); return [s.cx + lx * c - ly * n, s.cy + lx * n + ly * c]; };

function crescent(p, s, ta, L, W, age) {
  if (Math.abs(L) < 0.02 || W < 0.3) return;
  const R = s.ramp, n = R.length, dir = Math.sign(L), span = Math.abs(L), c = Math.cos(s.rot), sn = Math.sin(s.rot), B = s.R + 3;
  p.shade(s.cx - B, s.cy - B, s.cx + B, s.cy + B, (x, y, out) => {
    const dx = x - s.cx, dy = y - s.cy, lx = dx * c + dy * sn, ly = (-dx * sn + dy * c) / s.sy, r = Math.hypot(lx, ly);
    if (r > s.R + 0.5 || r < s.R - W - 1) return;
    let u = (dir * (Math.atan2(ly, lx) - ta)) % TAU; if (u < 0) u += TAU;
    if (u > span) return;
    const v = u / span, w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 2.2)), 0.6);
    if (w < 0.35) return;
    const q = (s.R - r) / w; if (q < 0 || q > 1) return;
    const ci = q < 0.22 && age < 0.5 ? 0 : Math.round(q * (n - 1) * 0.75 + age * 2.4 - v * 0.8 + 0.4);
    out.c = R[n - 1 - clamp(ci, 0, n - 1)]; out.a = Math.min(1, v / 0.4);
  });
}

function drawSlash(p, s, t) {
  const u = t - s.t0; if (u < 0) return;
  const span = s.a1 - s.a0, head = ease.outExpo(clamp(u / s.sweep)), tail = smooth(s.sweep + s.hold, s.sweep + s.hold + s.trail, u);
  const age = clamp(u / (s.sweep + s.hold + s.trail));
  if (tail < 1) crescent(p, s, s.a0 + span * tail, span * (head - tail), s.W * (1 - tail * 0.55), age);
  const th = 0.7 * (1 - clamp((u - s.sweep - s.hold) / (s.trail + 0.12)));
  if (tail > 0.02 && th > 0) for (let k = 0; k <= tail; k += 0.7 / (Math.abs(span) * s.R)) { const [x, y] = onArc(s, s.R - 0.5, s.a0 + span * k); p.dot(x, y, s.ramp[1], th * (0.4 + 0.6 * k)); }
}

export function create(o) {
  const C = fit(o.palette, 7), Rg = new Rng(o.seed), ps = new Particles({ rng: Rg, ground: () => 99, sparks: o.sparks });
  const A = { cx: o.dx, cy: o.dy, R: o.radius, sy: o.sy, rot: o.rot, a0: o.a0, a1: o.a1, W: o.W, t0: 0, sweep: o.sweep, hold: o.hold, trail: o.trail, ramp: C };
  const E = { ...A, R: o.radius * 0.78, W: o.W * 0.38, a0: o.a0 + (o.a1 - o.a0) * 0.1, a1: o.a1 - (o.a1 - o.a0) * 0.04, t0: 0.012, ramp: C.slice(0, 6) };
  const [tx, ty] = onArc(A, A.R - A.W * 0.3, A.a1), [tx2, ty2] = onArc(A, A.R - A.W * 0.3, A.a1 + Math.sign(A.a1 - A.a0) * 0.05);
  const tl = Math.hypot(tx2 - tx, ty2 - ty) || 1, tdx = (tx2 - tx) / tl, tdy = (ty2 - ty) / tl;
  let t = 0, landed = false;
  return {
    update(dt) {
      t += dt;
      if (!landed && t >= A.sweep) {
        landed = true;
        for (let i = 0; i < o.sparksN; i++) { const a = Math.atan2(tdy, tdx) + Rg.range(-0.5, 0.5), sp = Rg.range(110, 300); ps.spawn(P.SPARK, tx, ty, Math.cos(a) * sp, Math.sin(a) * sp, Rg.range(0.1, 0.28)); }
        for (let i = 0; i < Math.round(o.sparksN * 1.2); i++) {
          const a = o.a0 + (o.a1 - o.a0) * Rg.range(0.4, 1), [x, y] = onArc(A, A.R, a), ox = x - A.cx, oy = y - A.cy, l = Math.hypot(ox, oy) || 1, sp = Rg.range(20, 70);
          ps.spawn(P.MOTE, x, y, (ox / l) * sp, (oy / l) * sp - 6, Rg.range(0.18, 0.4), C[4 + Rg.int(0, 1)], 0.6);
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (o.echo) drawSlash(p, E, t);
      drawSlash(p, A, t);
      const g = t - A.sweep * 0.6;
      if (g > 0 && g < 0.16) sparkle(p, tx, ty, (4 + o.W * 0.5) * ease.outBack(Math.min(1, g / 0.04)) * (1 - g / 0.16), C[5], C[3], 0.5);
      if (t < 0.2) { const [x, y] = onArc(A, A.R - 3, A.a0 + (A.a1 - A.a0) * ease.outExpo(clamp(t / A.sweep))); p.glow(x, y, 20 + o.W, C[3], 0.3 * (1 - t / 0.2)); }
      ps.draw(p);
    },
  };
}
