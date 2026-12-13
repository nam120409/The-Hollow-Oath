// THE HOLLOW OATH: original effect. The Hollow King's end: a seven-pointed seal glows on the floor, its lines crack apart one by one,
// a tall pale beam stands up through it, white-gold and violet motes lift skyward, two shock bands roll out, then everything thins
// to nothing. Long and quiet after the first flash. Ends fully empty.
import { Particles, Lights, P, Rng, fit, sparkle, flare, band, smooth, clamp, ease, TAU } from "../../vendor/pixelfx/core/index.js";

export const meta = {
  name: "Seal shatter", desc: "A seven-pointed seal cracks open on the floor, a tall pale beam rises, motes lift away, bands roll out.",
  tags: ["boss", "death", "seal", "hollow", "one-shot"], size: [200, 260], origin: [100, 230], duration: 3.5, loop: false, fps: 24, bg: "ground",
  options: {
    palette: ["#14100a", "#3a3020", "#7a6a48", "#b8a070", "#e6d49a", "#fff1c8", "#fffbea", "#ffffff"],
    violet: ["#0c0814", "#241838", "#3e2a5c", "#5e4488", "#8668b0", "#b098d4", "#dccaf0", "#ffffff"], seed: 151, height: 40,
  },
};

const PTS = 7, GLYPH_R = 54, SY = 0.3;
const vert = (i) => { const a = -Math.PI / 2 + (i / PTS) * TAU; return [Math.cos(a) * GLYPH_R, Math.sin(a) * GLYPH_R * SY]; };

export function create(o) {
  const C = fit(o.palette, 8), V = fit(o.violet, 8), R = new Rng(o.seed), ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [C[7], C[6], C[5], V[5]] }), lights = new Lights();
  const Y = -o.height;
  let t = 0, fired = false, acc = 0;
  return {
    update(dt) {
      t += dt;
      if (!fired && t >= 0.9) {
        fired = true;
        lights.add(0, Y, 70, C[5], 0.7, 0.6); lights.add(0, 0, 60, V[4], 0.4, 1.6);
        for (let i = 0; i < 24; i++) { const a = R.range(0, TAU), sp = R.range(100, 260); ps.spawn(P.SPARK, R.range(-10, 10), -4, Math.cos(a) * sp, Math.sin(a) * sp * 0.7 - 60, R.range(0.25, 0.6)); }
      }
      if (t >= 1.0 && t < 2.4) {            // motes keep lifting off the seal for a while
        acc += dt * 26;
        while (acc >= 1) { acc -= 1; const side = R.range(-GLYPH_R * 0.8, GLYPH_R * 0.8); ps.spawn(P.MOTE, side, -R.range(0, 6), R.range(-8, 8), R.range(-95, -45), R.range(0.6, 1.0), R.next() < 0.5 ? C[R.int(4, 6)] : V[R.int(4, 6)], 0.9, 0); }
      }
      ps.update(dt); lights.update(dt);
    },
    draw(p) {
      // 1. the first white flash
      if (t < 0.22) { const k = 1 - t / 0.22; sparkle(p, 0, Y, 22 * k + 3, C[7], C[5], 0.8); p.glow(0, Y, 44, C[5], 0.5 * k); }
      // 2. the seal on the floor: fades in, brightens, then each of its seven lines cracks away
      const inn = smooth(0.15, 0.7, t), out = 1 - smooth(2.5, 3.3, t);
      if (inn > 0.01 && out > 0.01) {
        for (let i = 0; i < PTS; i++) {
          const [x0, y0] = vert(i), [x1, y1] = vert((i + 2) % PTS);
          const crack = smooth(1.1 + i * 0.1, 1.7 + i * 0.1, t), keep = 1 - crack * 0.85;
          const e0 = 0, e1 = keep, a = inn * out * (0.5 + 0.5 * smooth(0.5, 1.1, t));
          p.line(x0, y0, x0 + (x1 - x0) * e1, y0 + (y1 - y0) * e1, V[5], a);
          if (e1 > 0.2) p.line(x0, y0 - 1, x0 + (x1 - x0) * e1 * 0.9, y0 - 1 + (y1 - y0) * e1 * 0.9, C[6], a * 0.5);
          void e0;
        }
        p.ellipse(0, 0, GLYPH_R + 3, (GLYPH_R + 3) * SY, V[2], 0.22 * inn * out);
        p.glow(0, 0, 46, V[4], 0.12 * inn * out);
      }
      // 3. the beam: stands up from 0.9 s, thins out from 2.5 s
      const bw = 5 * ease.outCubic(clamp((t - 0.9) / 0.4)) * (1 - smooth(2.4, 3.3, t));
      if (bw > 0.3) {
        const H = 200;
        for (let y = 0; y < H; y++) {
          const k = 1 - y / H, half = bw * (0.5 + 0.5 * k), a = Math.pow(k, 0.5);
          p.rect(-half - 1.5, -y, half * 2 + 3, 1, V[4], 0.2 * a);
          p.rect(-half, -y, half * 2, 1, C[5], 0.5 * a);
          p.rect(-half * 0.4, -y, half * 0.8, 1, C[7], 0.9 * a);
        }
        p.glow(0, -50, 40, C[4], 0.14 * (bw / 5));
      }
      // 4. two shock bands over the floor
      for (const [d0, rm] of [[0.9, 92], [1.15, 66]]) { const u = (t - d0) / 0.9; if (u > 0 && u < 1) band(p, 0, -1, 8 + rm * ease.outCubic(u), SY, 1.6 * (1 - u) + 0.6, 1 - u, [V[2], V[4], C[4], C[5]]); }
      if (t > 0.9 && t < 1.2) flare(p, 0, Y, 18 * (1 - (t - 0.9) / 0.3), 0.6, [C[3], C[4], C[5], C[6]]);
      ps.draw(p); lights.draw(p);
    },
  };
}
