// Shared Node helpers: load data, build a headless World, drive it with scripted input.
import fs from 'node:fs';
import { Input } from '../src/core/input.js';
import { World } from '../src/game/world.js';

const root = new URL('../', import.meta.url);
export const loadData = () => JSON.parse(fs.readFileSync(new URL('data/game.json', root)));
export const loadStage = () => JSON.parse(fs.readFileSync(new URL('data/stage01.json', root)));

export function makeWorld(opts = {}) {
  const input = new Input();
  const world = new World({ data: loadData(), stage: loadStage(), input, seed: opts.seed ?? 7, startCheckpoint: opts.checkpoint ?? 0, save: opts.save });
  return { world, input, player: world.player };
}
export const DT = 1 / 60;
/** Advance n fixed steps. `script(step, t)` can set input before each step. */
export function run(world, input, steps, script) {
  for (let i = 0; i < steps; i++) {
    if (script) script(i, i * DT);
    world.update(DT);
    input.endStep();
  }
}
export function until(world, input, maxSteps, pred, script) {
  for (let i = 0; i < maxSteps; i++) {
    if (pred()) return i;
    if (script) script(i, i * DT);
    world.update(DT); input.endStep();
  }
  return pred() ? maxSteps : -1;
}
