// THE HOLLOW OATH: original effect. Plate armour giving way: a dull white clang flash, plates and rivets flung out
// and ringing off the floor, a few sparks, a ring of dust, a last long wisp of grit.
import { Particles, Bits, Lights, P, B, Rng, fit, sparkle, band, smooth } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Armored death", desc: "A dull clang flash, plates and rivets flung out and bouncing, iron sparks and a ring of dust.",
  tags: ["death", "armor", "iron", "hollow", "one-shot"], size: [200, 80], origin: [100, 68], duration: 2.0, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#0e0d14", "#24222e", "#43414f", "#6c6a7a", "#9a98a8", "#cfcbd8", "#ffffff"], rust: ["#2a1410", "#4a2218", "#7a3a22"], sparks: ["#ffffff", "#ffe9a0", "#e8a040", "#a8501c"], aim: 1, seed: 33 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: o.sparks }), bits = new Bits({ ground }), lights = new Lights();
  const X = 0, Y = -18;
  lights.add(X, Y, 30, C[5], 0.4, 0.14);
  const ramp = [C[0], C[1], C[3], C[4], C[5]];
  // big plates tumble out; bounce so they clatter, then settle
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + R.range(-1.1, 1.1) + o.aim * 0.3, sp = R.range(90, 230);
    bits.add({ kind: B.CHUNK, x: X + R.range(-4, 4), y: Y + R.range(-8, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: R.range(0, 6), va: R.range(-14, 14), s: R.range(2.2, 4), ramp: i % 3 === 0 ? [C[0], C[1], o.rust[1], o.rust[2], C[3]] : ramp, bounce: 0.38, life: 1.9 });
  }
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + R.range(-1.4, 1.4), sp = R.range(120, 280);
    bits.add({ kind: B.SHARD, x: X, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: R.range(0, 6), va: R.range(-20, 20), s: R.range(2, 4), c: C[R.int(3, 5)], bounce: 0.4, life: 1.5 });
  }
  for (let i = 0; i < 12; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(100, 300); ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(0.15, 0.4)); }
  for (let i = 0; i < 5; i++) ps.spawn(P.DUST, X + R.range(-12, 12), -1, R.range(-40, 40), R.range(-12, -2), R.range(0.7, 1.2), C[3], R.range(4, 7));
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    draw(p) {
      if (t < 0.12) { sparkle(p, X, Y, 12 * (1 - t / 0.12), C[6], C[4], 0.6); }
      const u = t / 0.5;
      if (u < 1) { const k = smooth(0, 1, u); band(p, X, -1, 6 + 34 * k, 0.2, 1, 1 - u, [C[2], C[3], C[4], C[5]]); }
      bits.draw(p); ps.draw(p); lights.draw(p);
    },
  };
}
