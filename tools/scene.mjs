// node tools/scene.mjs <out.png> <tileX> [waitMs] [bot=none|runner|skilled] [god=0|1] [checkpoint] [width] [height]
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [out, tile = '4', wait = '800', bot = 'none', god = '0', cp = '0', W = '1278', H = '720'] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +W, height: +H } });
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
await p.goto('http://localhost:8080/?qa=1');
await p.waitForFunction(() => window.__booted === true, null, { timeout: 20000 });
await p.evaluate(async ({ tile, bot, god, cp }) => {
  const h = window.__hollow, app = h.app;
  app.save.startRun(); app.makeWorld(cp > 0 ? { checkpoint: +cp, killed: [], taken: [], time: 0 } : null); app.ui.go('play');
  if (+tile > 0) app.qaTeleport(+tile);
  app.godMode = god === '1';
  if (bot !== 'none') {
    const { Bot } = await import('/tests/bot.mjs');
    let b = new Bot(app.world, h.input, { skill: bot, godmode: god === '1' });
    const step = app.step.bind(app);
    app.step = () => { if (b.w !== app.world) b = new Bot(app.world, h.input, { skill: bot, godmode: god === '1' }); if (app.ui.screen === 'play') b.step(1 / 60); step(); };
  }
}, { tile, bot, god, cp });
await p.waitForTimeout(+wait);
await p.screenshot({ path: out });
console.log(await p.evaluate(() => { const w = window.__hollow.app.world; return JSON.stringify({ x: Math.round(w.player.x / 16), hp: Math.round(w.player.hp), mode: w.mode, boss: w.boss.state, screen: window.__hollow.ui.screen }); }));
console.log(errs.join('\n') || 'no errors');
await b.close();
