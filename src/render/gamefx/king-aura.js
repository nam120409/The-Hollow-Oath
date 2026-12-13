// THE HOLLOW OATH: original effect, loop. The Hollow King's seal-fire: thin pale-violet tongues lick up around a large body, a few
// white-gold embers climb, a dim violet pool breathes at the feet. Low alpha: the silhouette must stay readable.
import { cycle, fit, hex, clamp, TAU } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "King aura", desc: "Pale-violet seal-fire tongues licking up around a large body, white-gold embers and a dim pool at the feet.",
  tags: ["boss", "aura", "seal", "hollow", "loop"], size: [96, 110], origin: [48, 100], duration: 1.2, loop: true, fps: 30, bg: "ground",
  options: { palette: ["#0c0814", "#241838", "#3e2a5c", "#5e4488", "#8668b0", "#b098d4", "#dccaf0", "#ffffff"], ember: ["#7a6a48", "#e6d49a", "#fff1c8", "#ffffff"], seed: 141 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8).map(hex), E = fit(o.ember, 4).map(hex), ph = t / meta.duration;
  const pu = 0.5 + 0.5 * Math.sin(ph * TAU);
  p.ellipse(0, 0.5, 22 + pu * 3, 3.4, C[2], 0.42);
  p.ellipse(0, 0.3, 14 + pu * 3, 2, C[3], 0.4);
  cycle(t, meta.duration, 16, o.seed, 0.85, (age, life, r) => {
    const k = age / life, x0 = r.range(-20, 20), y0 = -r.range(6, 54), hgt = r.range(8, 16) * (1 - k * 0.4);
    const x = x0 + Math.sin(k * 5 + r.range(0, 6)) * 1.8 - k * 3, y = y0 - k * r.range(10, 18), a = (1 - k * k) * clamp(k * 7);
    for (let i = 0; i < hgt; i++) {
      const u = i / hgt, cx = x + Math.sin(u * 3 + k * 6) * 0.8 * u;
      const col = u < 0.25 ? C[6] : u < 0.55 ? C[5] : u < 0.8 ? C[4] : C[3];
      p.dot(cx, y - i, col, a * (0.9 - u * 0.5));
      if (u < 0.3) { p.dot(cx - 1, y - i, C[3], a * 0.5); p.dot(cx + 1, y - i, C[3], a * 0.5); }
    }
  });
  cycle(t, meta.duration, 7, o.seed + 3, 1.0, (age, life, r) => {
    const k = age / life;
    p.dot(r.range(-20, 20) + Math.sin(k * 7 + r.range(0, 6)) * 2, -r.range(8, 50) - k * 24, E[r.int(1, 3)], (1 - k) * 0.9);
  });
  p.glow(0, -40, 40, C[3], 0.13 + 0.04 * pu);
}
