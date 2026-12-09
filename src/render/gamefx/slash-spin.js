// THE HOLLOW OATH: original effect. The special sweep: two crescents chase each other round a tilted ring at the waist, the ring
// flares white where they meet, then breaks into a dotted trace and a ring of sparks. Reads as a full-circle attack.
import { Particles, P, Rng, fit, sparkle, clamp, smooth, ease, TAU, band } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Slash spin", desc: "Two crescents chase round a tilted ring at the waist, the ring flares where they meet, then breaks into dots and sparks.",
  tags: ["slash", "spin", "special", "hollow", "one-shot"], size: [136, 96], origin: [68, 48], duration: 0.6, loop: false, fps: 30, bg: "dark",
  options: { palette: ["#0c1a2c", "#17324c", "#2f5f8a", "#5a98c4", "#9cd4f0", "#d8f2ff", "#ffffff"], sparks: ["#ffffff", "#d8f2ff", "#7ec0e8", "#2f5f8a"], radius: 38, W: 6, seed: 7 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 99, sparks: o.sparks });
  let t = 0, burst = false;
  const SW = 0.17, SY = 0.42;
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= SW) { burst = true; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + R.range(-0.1, 0.1), sp = R.range(90, 190); ps.spawn(P.SPARK, Math.cos(a) * o.radius, Math.sin(a) * o.radius * SY, Math.cos(a) * sp, Math.sin(a) * sp * SY - 20, R.range(0.12, 0.3)); } }
      ps.update(dt);
    },
    draw(p) {
      const head = ease.outCubic(clamp(t / SW)) * TAU, tail = smooth(SW + 0.04, SW + 0.24, t) * TAU, age = clamp(t / 0.3);
      for (let k = 0; k < 2; k++) {
        const off = k * Math.PI;
        for (let a = tail; a < head; a += 0.03) {
          const u = (a - tail) / Math.max(0.01, head - tail), w = o.W * Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - age * 0.5), th = a + off - 1.2;
          for (let d = 0; d <= w; d += 0.5) { const rr = o.radius - d; p.dot(Math.cos(th) * rr, Math.sin(th) * rr * SY, d < w * 0.3 ? C[6] : d < w * 0.65 ? C[5] : C[4], Math.min(1, u * 3) * (1 - age * 0.4)); }
        }
      }
      const fl = clamp(1 - Math.abs(t - SW) / 0.06);
      if (fl > 0) band(p, 0, 0, o.radius - 1, SY, 1.5, fl, [C[3], C[4], C[5], C[6]], () => true, true);
      if (t > SW && t < 0.5) for (let a = 0; a < TAU; a += 0.12) p.dot(Math.cos(a) * (o.radius - 0.5), Math.sin(a) * (o.radius - 0.5) * SY, C[2], 0.6 * (1 - clamp((t - SW) / 0.36)));
      if (t < 0.25) p.glow(0, 0, o.radius, C[3], 0.2 * (1 - t / 0.25));
      ps.draw(p);
    },
  };
}
