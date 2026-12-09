// THE HOLLOW OATH: original effect, loop. The Oathbreaker's aura: thin crimson flame tongues lick up off the
// shoulders and back, a few embers rise, a dull red pool pulses at the feet. Kept small and low-alpha so the hero's
// silhouette stays readable.
import { cycle, fit, hex, clamp, TAU, loopNoise } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Oath aura", desc: "Thin crimson flame tongues lick up off the body, a few embers rise and a dull pool pulses at the feet.",
  tags: ["oath", "aura", "buff", "hollow", "loop"], size: [64, 80], origin: [32, 68], duration: 1.0, loop: true, fps: 24, bg: "ground",
  options: { palette: ["#14040a", "#3a0612", "#6e0a1e", "#a8142a", "#d42a3c", "#ff5a4a", "#ffb4a0", "#ffffff"], seed: 71 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8).map(hex), ph = t / meta.duration;
  // floor pool pulsing
  const pu = 0.5 + 0.5 * Math.sin(ph * TAU);
  p.ellipse(0, 0.5, 11 + pu * 2, 2.4, C[2], 0.45);
  p.ellipse(0, 0.3, 7 + pu * 2, 1.5, C[3], 0.4);
  // flame tongues rising off the body: each lives one loop, leaning back, curling and thinning to a point
  cycle(t, meta.duration, 12, o.seed, 0.8, (age, life, r) => {
    const k = age / life, x0 = r.range(-8, 8) - 2, y0 = -r.range(6, 30), hgt = r.range(8, 15) * (1 - k * 0.45);
    const x = x0 + Math.sin(k * 5 + r.range(0, 6)) * 1.8 - k * 4, y = y0 - k * r.range(14, 24), a = (1 - k * k) * clamp(k * 7);
    for (let i = 0; i < hgt; i++) {
      const u = i / hgt, w = (1 - u) * 1.2, cx = x + Math.sin(u * 3 + k * 6) * 0.8 * u;
      const col = u < 0.25 ? C[6] : u < 0.55 ? C[5] : u < 0.8 ? C[4] : C[3];
      p.dot(cx, y - i, col, a * (0.95 - u * 0.5));
      if (u < 0.3) p.dot(cx - 1, y - i, C[3], a * 0.55), p.dot(cx + 1, y - i, C[3], a * 0.55);
    }
  });
  cycle(t, meta.duration, 6, o.seed + 3, 1.0, (age, life, r) => {
    const k = age / life;
    p.dot(r.range(-9, 9) + Math.sin(k * 7 + r.range(0, 6)) * 2, -r.range(10, 30) - k * 28, C[r.int(5, 6)], (1 - k) * 0.95);
  });
  p.glow(0, -20, 26, C[3], 0.16 + 0.05 * pu);
}
