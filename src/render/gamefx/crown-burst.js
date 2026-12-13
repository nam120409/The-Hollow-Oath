// THE HOLLOW OATH: original effect. A crown breaks: ten gold-white shards fly out in a ring, a small pale flare pops at the
// centre and one thin shock band rolls outward. Short and bright, then clean. Used for the Hollow King's phase breaks.
import { Particles, Lights, P, Rng, fit, sparkle, flare, band, smooth, clamp, ease, TAU } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Crown burst", desc: "A ring of gold-white crown shards flies out around a small pale flare and one thin shock band.",
  tags: ["boss", "crown", "burst", "hollow", "one-shot"], size: [128, 112], origin: [64, 60], duration: 0.8, loop: false, fps: 30, bg: "dark",
  options: { palette: ["#14100a", "#3a3020", "#7a6a48", "#b8a070", "#e6d49a", "#fff1c8", "#fffbea", "#ffffff"], seed: 121 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 99, sparks: [C[7], C[6], C[5], C[4]] }), lights = new Lights();
  const N = 10;
  const shards = Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU + R.range(-0.14, 0.14), r: R.range(30, 46), s: R.range(2.2, 3.4), spin: R.range(-5, 5) }));
  let t = 0, fired = false;
  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        lights.add(0, 0, 36, C[5], 0.6, 0.3);
        for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), sp = R.range(90, 220); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp * 0.8, R.range(0.15, 0.4)); }
        for (let i = 0; i < 6; i++) ps.spawn(P.MOTE, R.range(-10, 10), R.range(-8, 8), R.range(-14, 14), R.range(-40, -14), R.range(0.35, 0.6), C[R.int(4, 6)], 0.8, R.range(0, 0.1));
      }
      ps.update(dt); lights.update(dt);
    },
    draw(p) {
      if (t < 0.14) { const k = 1 - t / 0.14; sparkle(p, 0, 0, 12 * k + 2, C[7], C[5], 0.7); flare(p, 0, 0, 16 * k + 1, 0.6, [C[3], C[4], C[5], C[6]]); p.glow(0, 0, 30, C[5], 0.4 * k); }
      const u = clamp(t / 0.5);
      if (u < 1) band(p, 0, 0, 6 + 46 * ease.outCubic(u), 0.55, 1.2 * (1 - u) + 0.4, 1 - u, [C[2], C[3], C[4], C[5]]);
      const e = ease.outCubic(clamp(t / 0.7)), fade = 1 - smooth(0.5, 0.78, t);
      if (fade > 0.01) for (const s of shards) {
        const d = s.r * e, ang = s.a + s.spin * t, x = Math.cos(s.a) * d, y = Math.sin(s.a) * d * 0.72 - 6 * Math.sin(e * Math.PI);
        const ca = Math.cos(ang), sa = Math.sin(ang), L = s.s * 1.8, W = s.s * 0.8;
        p.tri(x + ca * L, y + sa * L, x - sa * W - ca * L * 0.3, y + ca * W - sa * L * 0.3, x + sa * W - ca * L * 0.3, y - ca * W - sa * L * 0.3, C[4], fade);
        p.tri(x + ca * L, y + sa * L, x - sa * W - ca * L * 0.3, y + ca * W - sa * L * 0.3, x - ca * L * 0.3, y - sa * L * 0.3, C[6], fade);
        p.dot(x + ca * L, y + sa * L, C[7], fade);
      }
      ps.draw(p); lights.draw(p);
    },
  };
}
