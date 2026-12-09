// THE HOLLOW OATH: original effect. The oath takes hold: crimson motes are dragged in, a dark-red flare cracks at the
// chest, two shock rings roll over the floor, a column of embers climbs the body. Short, hot, readable; no screen fill.
import { Particles, Lights, P, Rng, fit, sparkle, band, flare, smooth, clamp, ease } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Oath burst", desc: "Crimson motes dragged in, a flare at the chest, two shock rings over the floor and a column of embers.",
  tags: ["oath", "buff", "activate", "hollow", "one-shot"], size: [144, 116], origin: [72, 100], duration: 1.3, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#14040a", "#3a0612", "#6e0a1e", "#a8142a", "#d42a3c", "#ff5a4a", "#ffb4a0", "#ffffff"], sparks: ["#ffffff", "#ffc8b0", "#ff6a4a", "#a8142a"], seed: 61 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: o.sparks }), lights = new Lights();
  const X = 0, Y = -20, CHARGE = 0.16;
  // motes pulled into the chest during the charge
  for (let i = 0; i < 20; i++) {
    const a = R.range(0, Math.PI * 2), d = R.range(26, 46);
    ps.spawn(P.STREAK, X + Math.cos(a) * d, Y + Math.sin(a) * d * 0.8, -Math.cos(a) * d / CHARGE, -Math.sin(a) * d * 0.8 / CHARGE, CHARGE, C[R.int(4, 6)], 1, R.range(0, 0.05));
  }
  let t = 0, fired = false;
  return {
    update(dt) {
      t += dt;
      if (!fired && t >= CHARGE) {
        fired = true;
        lights.add(X, Y, 54, C[4], 0.7, 0.35);
        lights.add(X, 0, 40, C[3], 0.5, 0.5);
        for (let i = 0; i < 14; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(110, 240); ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 - 40, R.range(0.2, 0.45)); }
        for (let i = 0; i < 18; i++) ps.spawn(P.MOTE, X + R.range(-9, 9), -R.range(0, 8), R.range(-12, 12), R.range(-110, -50), R.range(0.5, 0.9), C[R.int(3, 5)], 0.9, R.range(0, 0.3));
        for (let i = 0; i < 5; i++) ps.spawn(P.DUST, X + R.range(-14, 14), -1, R.range(-50, 50), R.range(-10, -2), R.range(0.5, 0.9), C[2], R.range(3, 5));
      }
      ps.update(dt); lights.update(dt);
    },
    draw(p) {
      if (t < CHARGE) { const k = t / CHARGE; p.glow(X, Y, 10 + 10 * k, C[4], 0.25 * k); sparkle(p, X, Y, 2 + 3 * k, C[6], C[4], 0.5); }
      const u = t - CHARGE;
      if (u >= 0 && u < 0.14) { sparkle(p, X, Y, 15 * (1 - u / 0.14) + 3, C[7], C[5], 0.8); flare(p, X, Y, 22 * (1 - u / 0.14), 0.7, [C[3], C[4], C[5], C[6]]); }
      for (const [d0, rmax] of [[0, 52], [0.08, 36]]) {
        const k = (u - d0) / 0.5;
        if (k > 0 && k < 1) { const e = ease.outCubic(k); band(p, X, -1, 6 + rmax * e, 0.22, 1.5 * (1 - k) + 0.5, 1 - k, [C[2], C[3], C[4], C[5]], (g) => Math.sin(g) >= 0 || true); }
      }
      // a thin column of light climbing the body
      if (u > 0 && u < 0.45) { const k = 1 - u / 0.45, h = 46 * ease.outCubic(clamp(u / 0.25)); for (let y = 0; y < h; y += 1) p.dot(X + Math.sin(y * 0.4) * 1.2, -y, C[y % 3 ? 4 : 5], k * 0.55); p.glow(X, -h / 2, 26, C[3], 0.3 * k); }
      ps.draw(p); lights.draw(p);
    },
  };
}
