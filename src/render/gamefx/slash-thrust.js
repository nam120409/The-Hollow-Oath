// THE HOLLOW OATH: original effect. The dash attack: a long thin lunge streak with speed lines peeling off behind it and a hard
// point of light at the tip. Horizontal, fast, nothing like the curved slashes.
import { Particles, P, Rng, fit, sparkle, clamp, smooth, ease } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Slash thrust", desc: "A long thin lunge streak, speed lines peeling off behind it and a hard point of light at the tip.",
  tags: ["slash", "thrust", "dash", "hollow", "directional", "one-shot"], size: [128, 48], origin: [20, 24], duration: 0.4, loop: false, fps: 30, bg: "dark",
  options: { palette: ["#0c1a2c", "#17324c", "#2f5f8a", "#5a98c4", "#9cd4f0", "#d8f2ff", "#ffffff"], sparks: ["#ffffff", "#d8f2ff", "#7ec0e8", "#2f5f8a"], len: 60, W: 3, seed: 5 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 99, sparks: o.sparks });
  const lines = Array.from({ length: 6 }, () => ({ y: R.range(-9, 9), len: R.range(0.3, 0.7) * o.len, off: R.range(0, 0.25), c: C[R.int(3, 5)] }));
  let t = 0, hit = false;
  return {
    update(dt) {
      t += dt;
      if (!hit && t >= 0.06) { hit = true; for (let i = 0; i < 6; i++) { const a = R.range(-0.7, 0.7), sp = R.range(120, 280); ps.spawn(P.SPARK, o.len, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.1, 0.25)); } }
      ps.update(dt);
    },
    draw(p) {
      const head = ease.outExpo(clamp(t / 0.06)) * o.len, tail = smooth(0.08, 0.3, t) * o.len, age = clamp(t / 0.3);
      for (let x = tail; x <= head; x += 0.5) {
        const u = (x - tail) / Math.max(1, head - tail), w = o.W * Math.pow(u, 0.7) * (1 - age * 0.6), col = u > 0.85 ? C[6] : u > 0.55 ? C[5] : u > 0.3 ? C[4] : C[3];
        for (let y = -w; y <= w; y += 0.5) p.dot(x, y, Math.abs(y) < w * 0.35 ? C[6] : col, Math.min(1, u * 2) * (1 - age * 0.5));
      }
      for (const l of lines) { const u = clamp((t - l.off) / 0.22); if (u <= 0 || u >= 1) continue; const x1 = head - 4 - u * o.len * 0.5, x0 = x1 - l.len * (1 - u); for (let x = x0; x < x1; x += 1) p.dot(x, l.y, l.c, (1 - u) * 0.8 * smooth(x0, x1, x)); }
      if (t < 0.16) sparkle(p, head, 0, (3 + o.W * 2) * (1 - t / 0.16), C[6], C[4], 0.6);
      if (t < 0.18) p.glow(head, 0, 16, C[3], 0.35 * (1 - t / 0.18));
      ps.draw(p);
    },
  };
}
