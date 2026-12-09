// THE HOLLOW OATH: original effect. Something gives way inside the boss: gold light tears out in jagged cracks from one point,
// each crack flickering as it grows, shards spit outward and tumble, embers rise, a ring runs over the floor and the light
// settles to a slow gold pulse before it dies. Meant for a phase change: loud for half a second, then a long quiet tail.
import { Particles, Bits, Lights, P, B, Rng, bolt, forks, fit, sparkle, band, flare, smooth, clamp, ease } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Phase crack", desc: "Jagged gold cracks tear out from one point, shards spit and tumble, a ring runs over the floor and the light fades to a slow pulse.",
  tags: ["boss", "phase", "crack", "hollow", "one-shot"], size: [200, 144], origin: [100, 110], duration: 2.2, loop: false, fps: 24, bg: "ground",
  options: { palette: ["#1c1206", "#5a3a0e", "#a8741a", "#d4a030", "#ffd75a", "#fff1b0", "#ffffff"], seed: 101, height: 30, n: 9 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[6], C[5], C[4], C[3]] }), bits = new Bits({ ground }), lights = new Lights();
  const X = 0, Y = -o.height;
  const cracks = [];
  for (let i = 0; i < o.n; i++) {
    const a = (i / o.n) * Math.PI * 2 + R.range(-0.25, 0.25), L = R.range(28, 58);
    const path = bolt(R, X, Y, X + Math.cos(a) * L, Y + Math.sin(a) * L * 0.85, { jag: 0.28, depth: 4 });
    cracks.push({ path, delay: R.range(0, 0.06), side: forks(R, path, { count: 1, len: 14 })[0] });
  }
  let t = 0, fired = false;
  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        lights.add(X, Y, 64, C[4], 0.8, 0.5); lights.add(X, Y, 90, C[3], 0.35, 1.2);
        for (let i = 0; i < 16; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(110, 250); ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp - 50, R.range(0.2, 0.5)); }
        for (let i = 0; i < 10; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(80, 190); bits.add({ kind: B.SHARD, x: X, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, a: R.range(0, 6), va: R.range(-18, 18), s: R.range(2, 4), c: C[R.int(3, 5)], bounce: 0.35, life: 1.6 }); }
        for (let i = 0; i < 12; i++) ps.spawn(P.MOTE, X + R.range(-20, 20), Y + R.range(-10, 14), R.range(-12, 12), R.range(-70, -26), R.range(0.8, 1.5), C[R.int(3, 5)], 0.9, R.range(0, 0.5));
        for (let i = 0; i < 6; i++) ps.spawn(P.DUST, R.range(-40, 40), -1, R.range(-36, 36), R.range(-12, -2), R.range(0.7, 1.2), C[1], R.range(3, 6), R.range(0, 0.2));
      }
      ps.update(dt); bits.update(dt); lights.update(dt);
    },
    draw(p) {
      if (t < 0.14) { sparkle(p, X, Y, 16 * (1 - t / 0.14) + 3, C[6], C[5], 0.8); flare(p, X, Y, 26 * (1 - t / 0.14), 0.7, [C[3], C[4], C[5], C[6]]); }
      const k = clamp((t - 0.0) / 0.22), fade = 1 - smooth(0.7, 1.6, t), flick = 0.65 + 0.35 * Math.sin(t * 40);
      for (const c of cracks) {
        const n = Math.floor(c.path.length * ease.outCubic(clamp((t - c.delay) / 0.2))), pts = c.path.slice(0, Math.max(2, n));
        if (n > 1 && fade > 0) { p.polyline(pts, C[6], fade * flick); for (const q of pts) p.glow(q[0], q[1], 7, C[4], 0.16 * fade); }
        if (n > 4 && c.side && fade > 0) p.polyline(c.side, C[4], fade * 0.8 * flick);
      }
      const rk = (t - 0.04) / 0.7;
      if (rk > 0 && rk < 1) band(p, X, -1, 6 + 74 * ease.outCubic(rk), 0.2, 1.5 * (1 - rk) + 0.5, 1 - rk, [C[2], C[3], C[4], C[5]]);
      // after the crack: a slow gold pulse where it opened
      const pu = smooth(0.5, 1.0, t) * (1 - smooth(1.4, 2.1, t));
      if (pu > 0) p.glow(X, Y, 24 + 4 * Math.sin(t * 9), C[3], 0.3 * pu);
      ps.draw(p); bits.draw(p); lights.draw(p);
    },
  };
}
