// THE HOLLOW OATH: original effect. The oath lets go: the red drains from the body as embers lift off and cool to
// dark smoke, one slow ring sighs out over the floor. Quiet counterpart to the burst.
import { Particles, Lights, P, Rng, fit, band, smooth, ease } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Oath fade", desc: "Embers lift off the body and cool to dark smoke while one slow ring sighs out over the floor.",
  tags: ["oath", "deactivate", "hollow", "one-shot"], size: [112, 96], origin: [56, 84], duration: 1.6, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#14040a", "#3a0612", "#6e0a1e", "#a8142a", "#d42a3c", "#ff5a4a", "#ffb4a0", "#ffffff"], seed: 81 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground }), lights = new Lights();
  lights.add(0, -18, 34, C[3], 0.35, 0.4);
  for (let i = 0; i < 16; i++) ps.spawn(P.MOTE, R.range(-8, 8), -R.range(6, 34), R.range(-8, 8), R.range(-60, -24), R.range(0.6, 1.1), C[R.int(3, 5)], 0.8, R.range(0, 0.3));
  for (let i = 0; i < 4; i++) ps.spawn(P.VAPOUR, R.range(-6, 6), -R.range(10, 30), R.range(-6, 6), R.range(-24, -10), R.range(0.8, 1.2), C[1], R.range(3, 5), R.range(0, 0.2));
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      const k = t / 0.9;
      if (k < 1) band(p, 0, -1, 8 + 30 * ease.outCubic(k), 0.22, 1, (1 - k) * 0.8, [C[1], C[2], C[3], C[4]]);
      ps.draw(p); lights.draw(p);
    },
  };
}
