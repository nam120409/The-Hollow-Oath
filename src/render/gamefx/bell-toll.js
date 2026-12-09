// THE HOLLOW OATH: original effect. The Bellkeeper's bell tolls: a hard gold flash, three rings rolling out over the floor one
// after another, a shiver of dust lifted off the ground and gold flakes shaken loose, falling slowly. Heavy and ceremonial.
import { Particles, Lights, P, Rng, fit, sparkle, band, ease, clamp } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Bell toll", desc: "A gold flash, three rings rolling out over the floor, lifted dust and gold flakes shaken loose.",
  tags: ["boss", "bell", "toll", "hollow", "one-shot"], size: [224, 112], origin: [112, 96], duration: 1.8, loop: false, fps: 24, bg: "ground",
  options: { palette: ["#1c1206", "#5a3a0e", "#a8741a", "#d4a030", "#ffd75a", "#fff1b0", "#ffffff"], seed: 91, height: 20 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  lights.add(0, -o.height, 46, C[4], 0.6, 0.4);
  for (let i = 0; i < 10; i++) ps.spawn(P.DUST, R.range(-50, 50), -1, R.range(-30, 30), R.range(-14, -2), R.range(0.6, 1.1), C[1], R.range(3, 5), R.range(0, 0.3));
  for (let i = 0; i < 14; i++) ps.spawn(P.FLAKE, R.range(-30, 30), -o.height + R.range(-14, 6), R.range(-24, 24), R.range(-30, 10), R.range(0.9, 1.5), C[R.int(3, 5)], 1, R.range(0, 0.25));
  for (let i = 0; i < 8; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(70, 150); ps.spawn(P.SPARK, 0, -o.height, Math.cos(a) * sp, Math.sin(a) * sp - 40, R.range(0.2, 0.4)); }
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      if (t < 0.12) sparkle(p, 0, -o.height, 11 * (1 - t / 0.12) + 2, C[6], C[4], 0.7);
      for (let i = 0; i < 3; i++) {
        const u = (t - i * 0.18) / 0.8;
        if (u > 0 && u < 1) band(p, 0, -1, 8 + (92 - i * 14) * ease.outCubic(u), 0.2, 1.4 * (1 - u) + 0.6, (1 - u) * (1 - i * 0.2), [C[2], C[3], C[4], C[5]]);
      }
      ps.draw(p); lights.draw(p);
    },
  };
}
