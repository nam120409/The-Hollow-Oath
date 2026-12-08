// Full-stage bot playthrough (cp0 -> boss defeated). node tests/playthrough.mjs [skill] [seeds]
import { makeWorld, DT } from './helpers.mjs';
import { Bot } from './bot.mjs';
const skill = process.argv[2] || 'skilled', n = +(process.argv[3] || 3);
let wins = 0;
for (let seed = 1; seed <= n; seed++) {
  const { world, input, player } = makeWorld({ seed });
  const bot = new Bot(world, input, { skill });
  let steps = 0, deaths = []; const reached = {};
  while (steps < 60 * 900 && !world.boss.defeated) {
    bot.step(DT); world.update(DT); input.endStep(); steps++;
    const cp = world.checkpoint; if (reached[cp] === undefined) reached[cp] = Math.round(steps / 60);
    if (world.mode === 'dead') { deaths.push(Math.floor(player.x / 16)); world.respawn(); }
  }
  if (world.boss.defeated) wins++;
  console.log(`seed ${seed}: ${world.boss.defeated ? 'CLEAR' : 'FAIL '} t=${(steps / 60).toFixed(0)}s deaths=${deaths.length} at tiles [${deaths.join(',')}] cpTimes=${JSON.stringify(reached)} kills=${world.kills} stuck=${JSON.stringify(bot.log.slice(0, 2))}`);
}
console.log(`${wins}/${n} cleared`);
