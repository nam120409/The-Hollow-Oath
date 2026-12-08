// Bot vs boss over several seeds. node tests/bossfight.mjs [skill] [seeds]
import { makeWorld, DT } from './helpers.mjs';
import { Bot } from './bot.mjs';
const skill = process.argv[2] || 'skilled', n = +(process.argv[3] || 5);
for (let seed = 1; seed <= n; seed++) {
  const { world, input, player } = makeWorld({ seed, checkpoint: 4 });
  const bot = new Bot(world, input, { skill });
  let steps = 0, deaths = 0, phase2At = null;
  while (steps < 60 * 240 && !world.boss.defeated) {
    bot.step(DT); world.update(DT); input.endStep(); steps++;
    if (!phase2At && world.boss.phase === 2) phase2At = steps / 60;
    if (world.mode === 'dead') { deaths++; world.respawn(); }
  }
  console.log(`seed ${seed}: ${world.boss.defeated ? 'WIN ' : 'LOSS'} t=${(steps / 60).toFixed(0)}s deaths=${deaths} phase2@${phase2At ? phase2At.toFixed(0) : '-'} bossHp=${Math.round(world.boss.hp)} hp=${Math.round(player.hp)} parries=${bot.stats.parries} dodges=${bot.stats.dodges}`);
}
