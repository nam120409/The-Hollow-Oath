// THE HOLLOW OATH: original effect. A pillar of pale-gold light stabs down onto the floor: a hard white core, a soft gold sleeve,
// a bright flash at the base and a few motes drifting up as it thins out. Fast in, slow out; ends empty.
import { Particles, P, Rng, fit, band, smooth, clamp, ease } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Pillar light", desc: "A thin tall pillar of pale-gold light with a white core, a base flash and rising motes.",
  tags: ["pillar", "holy", "zone", "hollow", "one-shot"], size: [64, 140], origin: [32, 130], duration: 0.55, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#14100a", "#3a3020", "#7a6a48", "#b8a070", "#e6d49a", "#fff1c8", "#fffbea", "#ffffff"], seed: 131, tall: 112 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 0, sparks: [C[7], C[6], C[5], C[4]] });
  let t = 0, fired = false;
  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        for (let i = 0; i < 12; i++) ps.spawn(P.MOTE, R.range(-6, 6), -R.range(0, 10), R.range(-8, 8), R.range(-90, -40), R.range(0.25, 0.45), C[R.int(4, 6)], 0.8, R.range(0, 0.08));
        for (let i = 0; i < 6; i++) { const a = R.range(-0.4, 0.4) - Math.PI / 2, sp = R.range(70, 150); ps.spawn(P.SPARK, R.range(-4, 4), -2, Math.cos(a) * sp * 0.6, Math.sin(a) * sp, R.range(0.15, 0.3)); }
      }
      ps.update(dt);
    },
    draw(p) {
      const w = 3.6 * ease.outExpo(clamp(t / 0.07)) * (1 - smooth(0.16, 0.5, t)), H = o.tall;
      if (w > 0.2) {
        for (let y = 0; y < H; y++) {
          const k = 1 - y / H, half = w * (0.55 + 0.45 * k), a = Math.pow(k, 0.55);
          p.rect(-half - 1, -y, half * 2 + 2, 1, C[3], 0.28 * a);
          p.rect(-half, -y, half * 2, 1, C[5], 0.6 * a);
          p.rect(-half * 0.4, -y, half * 0.8, 1, C[7], 0.95 * a);
        }
        p.glow(0, -H * 0.4, 30, C[4], 0.14 * (w / 3.6));
      }
      if (t < 0.3) { const k = 1 - t / 0.3; p.ellipse(0, -1, 12 * (1 - k * 0.3) + 3, 3, C[5], 0.5 * k); p.ellipse(0, -1, 6, 1.6, C[7], 0.8 * k); band(p, 0, -1, 4 + 18 * ease.outCubic(clamp(t / 0.3)), 0.25, 1, k, [C[3], C[4], C[5]]); }
      ps.draw(p);
    },
  };
}
