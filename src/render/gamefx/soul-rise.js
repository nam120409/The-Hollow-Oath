// THE HOLLOW OATH: original effect. A pale soul leaves the body: a faint ring on the floor, a thin wisp that
// climbs in a slow spiral shedding motes, and it thins away high above. Cool, quiet, no flash.
import { cycle, fit, hex, mix, clamp, smooth, ease, TAU, Rng } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Soul rise", desc: "A faint ring on the floor, a thin spiralling wisp that climbs shedding motes, thinning away above.",
  tags: ["death", "soul", "hollow", "one-shot"], size: [64, 112], origin: [32, 100], duration: 2.4, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#0a1624", "#17324c", "#2f5f8a", "#5a98c4", "#7ec0e8", "#c4ecff", "#ffffff"], height: 56, seed: 8 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7).map(hex), D = meta.duration, H = o.height;
  const up = ease.outCubic(clamp(t / 1.9)), fadeAll = 1 - smooth(1.5, D - 0.05, t);
  // floor ring: a quick faint ripple
  const rk = clamp(t / 0.6);
  if (rk < 1) p.ellipse(0, 0.5, 6 + 12 * ease.outCubic(rk), 1.6 + 2 * rk, C[3], 0, 0), p.ring ? 0 : 0;
  if (rk < 1) for (let a = 0; a < TAU; a += 0.09) p.dot(Math.cos(a) * (6 + 12 * ease.outCubic(rk)), 0.5 + Math.sin(a) * (1.6 + 2 * rk), C[4], (1 - rk) * 0.8);
  // the soul: a small teardrop flame that rises with a gentle sway, a tapering tail behind it
  const head = up * H, sway = (h) => Math.sin(h * 0.12 - t * 2.6) * (1.5 + 3 * clamp(h / H));
  if (fadeAll > 0.02 && head > 1) {
    const hx = sway(head), hy = -head;
    for (let k = 22; k >= 0; k -= 0.5) {
      const w = (1 - k / 22) * 2.4 * (0.6 + 0.4 * Math.sin(t * 14 + k)), x = sway(head - k), y = hy + k;
      if (y > 0) continue;
      const col = k < 4 ? C[6] : k < 9 ? C[5] : k < 15 ? C[4] : C[3];
      for (let d = -w; d <= w; d += 0.5) p.dot(x + d, y, col, (1 - k / 22) * 0.95 * fadeAll);
    }
    p.ellipse(hx, hy - 1, 2.4, 3.6, C[4], 0.95 * fadeAll);
    p.ellipse(hx, hy - 1.5, 1.4, 2.2, C[5], fadeAll);
    p.px(hx, hy - 3, C[6]);
    p.glow(hx, hy, 18, C[3], 0.3 * fadeAll);
  }
  // motes shed from the wisp
  cycle(t, 1.2, 14, o.seed, 0.9, (age, life, r) => {
    const born = clamp(age / life), hh = r.range(10, H * 0.9) * up;
    if (hh < 4) return;
    const x = sway(hh) + r.range(-4, 4) + age * r.range(-8, 8), y = -hh - age * r.range(8, 22);
    p.dot(x, y, C[r.int(4, 6)], (1 - born) * 0.8 * fadeAll);
  });
}
