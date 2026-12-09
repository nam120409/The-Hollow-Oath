// THE HOLLOW OATH: original effect. A flesh-and-blood death: dark blood flung from the wound, a thin red mist,
// drips that land and a pool that spreads and dries. Restrained: no gore chunks, no bright reds.
import { Particles, Bits, Lights, P, B, Rng, fit, sparkle, smooth, clamp } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Organic death", desc: "Blood flung from the wound, a thin red mist, drips that land, and a pool that spreads and dries.",
  tags: ["death", "blood", "organic", "hollow", "one-shot"], size: [128, 72], origin: [64, 60], duration: 2.2, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#0e0408", "#2e0710", "#52091a", "#7a0e1e", "#a8142a", "#d42a3c", "#ff6a5a", "#ffffff"], aim: 1, seed: 21 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[6], C[5], C[4], C[3]] }), bits = new Bits({ ground }), lights = new Lights();
  const X = 0, Y = -15;
  lights.add(X, Y, 26, C[4], 0.35, 0.18);
  // blood flung along the blow, fanning up and out
  for (let i = 0; i < 22; i++) {
    const a = -Math.PI / 2 + o.aim * R.range(0.2, 1.5) * (R.next() < 0.8 ? 1 : -0.4) + R.range(-0.5, 0.5), sp = R.range(70, 230);
    bits.add({ kind: B.DRIP, x: X + R.range(-3, 3), y: Y + R.range(-4, 4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: C[R.int(2, 5)], life: 1.4, drag: 0.3 });
  }
  // a handful of heavier drops that fall further
  for (let i = 0; i < 7; i++) ps.spawn(P.GRIT, X, Y, R.range(-60, 60) + o.aim * 40, R.range(-130, -40), R.range(0.5, 0.9), C[R.int(2, 4)], 1);
  // streaked spray along the blow, then a small thin mist that hangs and thins
  for (let i = 0; i < 20; i++) {
    const a = -Math.PI / 2 + o.aim * R.range(0.1, 1.4) + R.range(-0.6, 0.6), sp = R.range(90, 200);
    ps.spawn(P.MOTE, X + R.range(-2, 2), Y + R.range(-3, 3), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.5), C[R.int(3, 5)], 0.9);
  }
  for (let i = 0; i < 4; i++) ps.spawn(P.VAPOUR, X + R.range(-4, 4), Y + R.range(-4, 2), R.range(-10, 10) + o.aim * 8, R.range(-20, -6), R.range(0.5, 0.8), C[2], R.range(3, 5));
  const pool = { r: 0, max: R.range(13, 18) };
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); pool.r = Math.min(pool.max, pool.r + dt * 26 * (1 - pool.r / pool.max * 0.6)); },
    draw(p) {
      if (t < 0.1) sparkle(p, X, Y, 7 * (1 - t / 0.1), C[6], C[4], 0.5);
      // the pool: a flat dark ellipse with a lit upper rim; it darkens and fades at the end
      const fade = 1 - smooth(1.3, 2.1, t), r = pool.r;
      if (r > 0.5 && fade > 0) {
        p.ellipse(X + o.aim * 2, 0.5, r, r * 0.22, C[1], 0.9 * fade);
        p.ellipse(X + o.aim * 2, 0.2, r * 0.7, r * 0.14, C[2], 0.8 * fade);
        p.ellipse(X + o.aim * 2 - r * 0.2, -0.2, r * 0.3, r * 0.06, C[4], 0.6 * fade * (1 - smooth(0.5, 1.3, t)));
      }
      bits.draw(p); ps.draw(p); lights.draw(p);
    },
  };
}
