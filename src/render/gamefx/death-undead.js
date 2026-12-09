// THE HOLLOW OATH: original effect. Old dead things coming apart: a dry crack, pale bone shards, a puff of grey
// grave dust, and a few cold motes that drift off. No fire, no blood.
import { Particles, Bits, Lights, P, B, Rng, fit, sparkle } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Undead death", desc: "A dry crack, pale bone shards, a puff of grave dust and a few cold motes drifting up.",
  tags: ["death", "undead", "bone", "hollow", "one-shot"], size: [128, 80], origin: [64, 68], duration: 2.2, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#14121a", "#2e2a38", "#5a5468", "#8e869c", "#c8c0b4", "#ece4d0", "#ffffff"], cold: ["#2f5f8a", "#7ec0e8", "#c4ecff"], aim: 1, seed: 45 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[6], C[5], C[4]] }), bits = new Bits({ ground }), lights = new Lights();
  const X = 0, Y = -16;
  lights.add(X, Y, 22, o.cold[1], 0.3, 0.2);
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + R.range(-1.2, 1.2) + o.aim * 0.35, sp = R.range(70, 200);
    bits.add({ kind: B.SHARD, x: X + R.range(-3, 3), y: Y + R.range(-8, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: R.range(0, 6), va: R.range(-16, 16), s: R.range(2, 4.5), c: C[R.int(4, 5)], bounce: 0.3, life: 1.8 });
  }
  for (let i = 0; i < 4; i++) bits.add({ kind: B.CHUNK, x: X + R.range(-4, 4), y: Y, vx: R.range(-70, 70) + o.aim * 20, vy: R.range(-170, -80), a: R.range(0, 6), va: R.range(-10, 10), s: R.range(1.8, 2.8), ramp: [C[0], C[1], C[3], C[4], C[5]], bounce: 0.3, life: 1.8 });
  for (let i = 0; i < 7; i++) ps.spawn(P.GRIT, X, Y, R.range(-70, 70), R.range(-120, -30), R.range(0.5, 0.9), C[R.int(3, 5)], 1);
  for (let i = 0; i < 6; i++) ps.spawn(P.DUST, X + R.range(-8, 8), Y + R.range(-4, 12), R.range(-30, 30) + o.aim * 12, R.range(-22, -4), R.range(0.8, 1.3), C[2], R.range(4, 7));
  for (let i = 0; i < 6; i++) ps.spawn(P.MOTE, X + R.range(-6, 6), Y + R.range(-8, 4), R.range(-10, 10), R.range(-40, -16), R.range(0.8, 1.5), o.cold[R.int(1, 2)], 0.7, R.range(0.05, 0.4));
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    draw(p) { if (t < 0.1) sparkle(p, X, Y, 8 * (1 - t / 0.1), C[6], C[4], 0.5); bits.draw(p); ps.draw(p); lights.draw(p); },
  };
}
