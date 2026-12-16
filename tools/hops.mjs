// Reachability tester: node tools/hops.mjs <stage file> "x0,y0>x1,y1" ...   (feet rows). Random run/jump inputs with the real player physics.
import fs from 'node:fs';
import { Input } from '../src/core/input.js';
import { World } from '../src/game/world.js';
const root = new URL('../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('data/game.json', root)));
const file = process.argv[2];
const stage = JSON.parse(fs.readFileSync(new URL('data/' + file, root)));
stage.enemies = []; stage.hazards = (stage.hazards || []);
const TRIALS = +(process.env.TRIALS || 100);
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
for (const spec of process.argv.slice(3)) {
  const [a, b] = spec.split('>').map((s) => s.split(',').map(Number)); const bw = b[2] || 1;
  let ok = 0;
  for (let t = 0; t < TRIALS; t++) {
    const input = new Input();
    const w = new World({ data, stage, input, seed: 1, startCheckpoint: 0 });
    const p = w.player; p.reset(a[0] * 16 + 3, a[1] * 16 - p.h, true); p.iframes = 99; p.hp = 9999;
    const dir = Math.sign(b[0] - a[0]) || 1;
    let jumpAt = rnd() * 0.4, jumpHold = 0.15 + rnd() * 0.45, runStart = rnd() * 0.3, hit = false;
    for (let i = 0; i < 240 && !hit; i++) {
      const tt = i / 60;
      input.setDown(dir > 0 ? 'right' : 'left', tt >= runStart && rnd() > 0.02);
      input.setDown(dir > 0 ? 'left' : 'right', false);
      const jumping = tt >= jumpAt && tt < jumpAt + jumpHold;
      input.setDown('jump', jumping);
      if (Math.abs(tt - jumpAt) < 1 / 120) input.press && input.press('jump');
      if (rnd() < 0.01) { jumpAt = tt + rnd() * 0.5; jumpHold = 0.1 + rnd() * 0.5; }
      w.update(1 / 60); input.endStep();
      if (p.grounded && (p.x + p.w / 2) > b[0] * 16 - 2 && (p.x + p.w / 2) < (b[0] + bw) * 16 + 2 && Math.abs(p.y + p.h - b[1] * 16) < 2) hit = true;
      if (p.y > stage.height * 16) break;
    }
    if (hit) ok++;
  }
  console.log(spec, ok + '/' + TRIALS);
}
