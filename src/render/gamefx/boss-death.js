// THE HOLLOW OATH: original effect. The last toll: the bell splits in a white-gold flash, gold shards pour down and ring off the
// floor, a ring of dust rolls out, and a tall pale soul climbs out of the wreck, thinning to nothing high above. Quiet after the noise.
import { Particles, Bits, Lights, P, B, Rng, fit, sparkle, band, ease, clamp, smooth } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Boss death", desc: "A white-gold split, shards pouring down and ringing off the floor, a dust ring, a tall pale soul climbing out.",
  tags: ["boss", "death", "soul", "hollow", "one-shot"], size: [224, 224], origin: [112, 200], duration: 3.6, loop: false, fps: 20, bg: "ground",
  options: { palette: ["#1c1206", "#5a3a0e", "#a8741a", "#d4a030", "#ffd75a", "#fff1b0", "#ffffff"], soul: ["#17324c", "#2f5f8a", "#5a98c4", "#7ec0e8", "#c4ecff", "#ffffff"], seed: 111, height: 34 },
};

export function create(o) {
  const C = fit(o.palette, 7), S = fit(o.soul, 6), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[6], C[5], C[4], C[3]] }), bits = new Bits({ ground }), lights = new Lights();
  const X = 0, Y = -o.height;
  let t = 0, fired = false;
  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        lights.add(X, Y, 80, C[5], 0.8, 0.5); lights.add(X, Y, 110, C[3], 0.35, 1.6);
        for (let i = 0; i < 26; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(120, 300); ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(0.2, 0.55)); }
        for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + R.range(-1.5, 1.5), sp = R.range(90, 230); bits.add({ kind: B.SHARD, x: X + R.range(-8, 8), y: Y + R.range(-10, 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: R.range(0, 6), va: R.range(-18, 18), s: R.range(2.5, 5), c: C[R.int(3, 5)], bounce: 0.4, life: 3 }); }
        for (let i = 0; i < 6; i++) bits.add({ kind: B.CHUNK, x: X + R.range(-10, 10), y: Y, vx: R.range(-110, 110), vy: R.range(-230, -90), a: R.range(0, 6), va: R.range(-10, 10), s: R.range(3, 4.5), ramp: [C[0], C[1], C[2], C[3], C[4]], bounce: 0.35, life: 3 });
        for (let i = 0; i < 10; i++) ps.spawn(P.DUST, R.range(-60, 60), -1, R.range(-50, 50), R.range(-14, -2), R.range(0.9, 1.5), C[1], R.range(4, 7), R.range(0, 0.3));
        for (let i = 0; i < 16; i++) ps.spawn(P.FLAKE, R.range(-30, 30), Y + R.range(-20, 10), R.range(-20, 20), R.range(-60, -20), R.range(1.2, 2.2), C[R.int(3, 5)], 1, R.range(0, 0.6));
      }
      ps.update(dt); bits.update(dt); lights.update(dt);
    },
    draw(p) {
      if (t < 0.18) { sparkle(p, X, Y, 24 * (1 - t / 0.18) + 4, C[6], C[5], 0.9); p.glow(X, Y, 46, C[5], 0.7 * (1 - t / 0.18)); }
      for (const [d0, rm] of [[0, 110], [0.12, 80]]) { const u = (t - d0) / 0.9; if (u > 0 && u < 1) band(p, X, -1, 8 + rm * ease.outCubic(u), 0.2, 1.6 * (1 - u) + 0.6, 1 - u, [C[2], C[3], C[4], C[5]]); }
      // the soul: climbs from 0.4 s, sways, thins out by the end
      const st = t - 0.4;
      if (st > 0) {
        const up = ease.outCubic(clamp(st / 2.4)), H = 130, head = up * H, fade = 1 - smooth(2.2, 3.5, t), sw = (h) => Math.sin(h * 0.07 - t * 2.2) * (2 + 5 * clamp(h / H));
        if (fade > 0.02) {
          const hx = sw(head), hy = Y - head;
          for (let k = 40; k >= 0; k -= 0.5) { const w = (1 - k / 40) * 3.4 * (0.6 + 0.4 * Math.sin(t * 12 + k)), x = sw(head - k), y = hy + k; if (y > Y + 10) continue; const col = k < 6 ? S[4] : k < 14 ? S[3] : k < 26 ? S[2] : S[1]; for (let d = -w; d <= w; d += 0.5) p.dot(x + d, y, col, (1 - k / 40) * 0.9 * fade); }
          p.ellipse(hx, hy - 1, 3.4, 5.2, S[3], 0.95 * fade); p.ellipse(hx, hy - 1.5, 2, 3.2, S[4], fade); p.px(hx, hy - 4, S[5]);
          p.glow(hx, hy, 28, S[2], 0.32 * fade);
        }
      }
      ps.draw(p); bits.draw(p); lights.draw(p);
    },
  };
}
