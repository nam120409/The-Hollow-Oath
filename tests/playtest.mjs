// Browser walk-through: every screen at 4 viewport sizes, failure paths, fps. Needs the server: node server.js
// usage: node tests/playtest.mjs [outDir]    (Playwright + system Chrome, headless)
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
const BASE = process.env.HOLLOW_URL || 'http://localhost:8080/';
let pass = 0, fail = 0; const fails = [];
const ok = (name, cond, detail = '') => { cond ? pass++ : (fail++, fails.push(name + (detail ? ' -> ' + detail : ''))); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '   [' + detail + ']' : ''}`); };
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Start our own server unless HOLLOW_URL points at one already.
let srv = null;
if (!process.env.HOLLOW_URL) {
  srv = spawn('node', [fileURLToPath(new URL('../server.js', import.meta.url))], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
}
const browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

async function open(viewport, { query = '?qa=1', init } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || (m.type() === 'warning' && /sprite|missing|\[render\]/i.test(t))) errs.push(m.type() + ': ' + t); });
  page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url()));
  if (init) await page.addInitScript(init);
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.__booted === true, null, { timeout: 20000 }).catch(() => errs.push('boot timeout'));
  await page.waitForTimeout(500);
  return { ctx, page, errs };
}
const scr = (page) => page.evaluate(() => window.__hollow.ui.screen);
const press = async (page, key, wait = 120) => { await page.keyboard.press(key); await page.waitForTimeout(wait); };
const waitScreen = (page, s, t = 15000) => page.waitForFunction((s) => window.__hollow.ui.screen === s, s, { timeout: t }).then(() => true).catch(() => false);

// ---------------------------------------------------------------- 1. full flow at 1280x720
{
  const { ctx, page, errs } = await open({ width: 1280, height: 720 });
  const tag = (n) => `${OUT}/flow_${n}.png`;
  ok('boots to the title screen', (await scr(page)) === 'title');
  const canvas = await page.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { w: c.width, h: c.height, cw: r.width, ch: r.height, ir: getComputedStyle(c).imageRendering }; });
  ok('canvas scales by an integer factor and stays pixelated', canvas.ir === 'pixelated' || canvas.ir === 'crisp-edges', JSON.stringify(canvas));
  ok('internal resolution is 426x240 scaled up', canvas.w % 426 === 0 && canvas.h % 240 === 0 && canvas.w / 426 === canvas.h / 240, `${canvas.w}x${canvas.h}`);
  await page.screenshot({ path: tag('01_title') });

  await press(page, 'ArrowDown'); await press(page, 'ArrowDown'); // to SETTINGS (new game, [continue], settings...)
  const items = await page.evaluate(() => window.__hollow.ui.items().map((i) => i.label || i));
  ok('title menu lists start + settings', items.length >= 2, JSON.stringify(items));
  await page.evaluate(() => window.__hollow.ui.go('settings')); await page.waitForTimeout(300);
  ok('settings screen opens', (await scr(page)) === 'settings');
  await page.screenshot({ path: tag('02_settings') });
  const before = await page.evaluate(() => window.__hollow.save.settings.master);
  await press(page, 'ArrowRight'); await press(page, 'ArrowRight');
  const after = await page.evaluate(() => window.__hollow.save.settings.master);
  ok('settings slider changes and persists in the save object', after !== before, `${before}->${after}`);
  await press(page, 'Escape', 300);
  ok('ESC leaves settings back to the title', (await scr(page)) === 'title');

  await press(page, 'Enter', 400); // start game
  const onIntro = (await scr(page)) === 'intro' || (await scr(page)) === 'play';
  ok('new game goes to the intro (or play)', onIntro);
  await page.screenshot({ path: tag('03_intro') });
  for (let i = 0; i < 12 && (await scr(page)) === 'intro'; i++) await press(page, 'Enter', 250);
  ok('intro can be skipped line by line into gameplay', await waitScreen(page, 'play', 6000));
  await page.waitForTimeout(800);
  await page.screenshot({ path: tag('04_play') });

  // controls actually move the player
  const x0 = await page.evaluate(() => window.__hollow.app.world.player.x);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(700); await page.keyboard.up('KeyD');
  const x1 = await page.evaluate(() => window.__hollow.app.world.player.x);
  ok('D moves the player right (real keyboard events)', x1 > x0 + 30, `${x0.toFixed(0)}->${x1.toFixed(0)}`);
  const y0 = await page.evaluate(() => window.__hollow.app.world.player.y);
  await press(page, 'Space', 160);
  const y1 = await page.evaluate(() => window.__hollow.app.world.player.y);
  ok('SPACE jumps', y1 < y0 - 4, `${y0.toFixed(0)}->${y1.toFixed(0)}`);
  await page.waitForTimeout(700);
  await press(page, 'KeyJ', 100);
  ok('J starts an attack', await page.evaluate(() => window.__hollow.app.world.player.state === 'attack'));

  // input latency: key down -> first state change, measured in-page with rAF timestamps
  const lat = await page.evaluate(async () => {
    const w = window.__hollow.app.world; const p = w.player; await new Promise((r) => setTimeout(r, 900));
    const t0 = performance.now(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift', bubbles: true }));
    return await new Promise((res) => { const tick = () => { if (p.state === 'dash') res(performance.now() - t0); else if (performance.now() - t0 > 500) res(-1); else requestAnimationFrame(tick); }; tick(); });
  });
  ok('input latency: dash key -> dash state within 50 ms', lat >= 0 && lat < 50, 'ms=' + lat.toFixed(1));

  // pause
  await page.waitForTimeout(600); await press(page, 'Escape', 350);
  ok('ESC pauses', (await scr(page)) === 'pause');
  const tPause = await page.evaluate(() => window.__hollow.app.world.time); await page.waitForTimeout(500);
  ok('world is frozen while paused', Math.abs((await page.evaluate(() => window.__hollow.app.world.time)) - tPause) < 0.02);
  await page.screenshot({ path: tag('05_pause') });
  await page.evaluate(() => window.__hollow.ui.go('settings')); await page.waitForTimeout(250);
  await press(page, 'Escape', 300); ok('settings opened from pause returns to pause', (await scr(page)) === 'pause');
  await press(page, 'Escape', 350); ok('ESC resumes', (await scr(page)) === 'play');

  // death -> screen -> retry
  await page.evaluate(() => { const a = window.__hollow.app; a.world.player.hp = 1; a.world.player.die(); });
  ok('death shows the death screen', await waitScreen(page, 'dead', 8000));
  await page.waitForTimeout(1600); await page.screenshot({ path: tag('06_dead') });
  await press(page, 'Enter', 700);
  ok('retry from the death screen respawns into play', (await scr(page)) === 'play' && await page.evaluate(() => window.__hollow.app.world.player.alive));
  ok('death was counted', (await page.evaluate(() => window.__hollow.app.world.deaths)) >= 1);

  // boss + gameplay scene captures through the QA teleport (godmode so the capture is stable)
  await page.evaluate(() => { const a = window.__hollow.app; a.godMode = true; a.qaTeleport(120); });
  await page.waitForTimeout(1500); await page.screenshot({ path: tag('07_midlevel') });
  await page.evaluate(() => { const a = window.__hollow.app; a.qaTeleport(a.world.stage.boss.trigger + 2); });
  await page.waitForTimeout(1500); await page.screenshot({ path: tag('08_boss_intro') });
  await page.waitForFunction(() => window.__hollow.app.world.boss.active, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1200); await page.screenshot({ path: tag('09_boss_fight') });
  ok('boss fight starts from the QA teleport', await page.evaluate(() => window.__hollow.app.world.boss.active));
  // kill the boss by force -> reward -> victory screen
  await page.evaluate(() => { const w = window.__hollow.app.world; w.boss.hp = 1; w.boss.phase = 2; });
  for (let i = 0; i < 25 && await page.evaluate(() => window.__hollow.app.world.boss.alive); i++) {
    await page.evaluate(() => { const w = window.__hollow.app.world, p = w.player, b = w.boss; p.x = b.cx - 30 - p.w / 2; p.y = b.y + b.h - p.h; p.vx = 0; p.facing = 1; });
    await page.keyboard.press('KeyJ'); await page.waitForTimeout(220);
  }
  await page.waitForFunction(() => window.__hollow.app.world.pickups.some((q) => q.type === 'weapon'), null, { timeout: 15000 }).catch(() => {});
  await page.screenshot({ path: tag('10_boss_dead') });
  await page.evaluate(() => { const w = window.__hollow.app.world; const k = w.pickups.find((q) => q.type === 'weapon'); if (k) { w.player.x = k.x - 4; w.player.y = k.y - 12; } });
  ok('victory screen after collecting the reward', await waitScreen(page, 'victory', 15000));
  await page.waitForTimeout(3000); await page.screenshot({ path: tag('11_victory') });
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('the-hollow-oath.save') || 'null'));
  ok('victory persisted to LocalStorage (boss defeated, King\'s Ruin owned)', meta && meta.meta && meta.meta.bossDefeated && meta.meta.weapons && meta.meta.weapons.kings_ruin, JSON.stringify(meta?.meta));
  await press(page, 'Enter', 800);
  ok('victory -> PLAY AGAIN starts a new run (intro) without errors', ['title', 'play', 'intro'].includes(await scr(page)));
  ok('no console errors or sprite warnings in the full flow', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- 2. viewport matrix
for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080], [844, 390]]) {
  const { ctx, page, errs } = await open({ width: w, height: h });
  await page.screenshot({ path: `${OUT}/vp_${w}x${h}_title.png` });
  const r = await page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height, iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }; });
  ok(`${w}x${h}: canvas fits the window without scrollbars`, r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= r.iw + 0.5 && r.y + r.h <= r.ih + 0.5 && r.sw <= r.iw + 1 && r.sh <= r.ih + 1, JSON.stringify(r));
  ok(`${w}x${h}: 16:9 aspect preserved`, Math.abs(r.w / r.h - 426 / 240) < 0.03, (r.w / r.h).toFixed(3));
  await page.evaluate(() => window.__hollow.app.startNew()); await page.evaluate(() => window.__hollow.app.beginPlay && window.__hollow.app.beginPlay());
  await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/vp_${w}x${h}_play.png` });
  ok(`${w}x${h}: gameplay renders with no errors`, errs.length === 0, errs.slice(0, 3).join(' | '));
  // live resize
  await page.setViewportSize({ width: Math.round(w * 0.6), height: Math.round(h * 0.6) }); await page.waitForTimeout(300);
  const r2 = await page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { right: c.right, bottom: c.bottom, iw: innerWidth, ih: innerHeight }; });
  ok(`${w}x${h}: window resize re-fits the canvas`, r2.right <= r2.iw + 0.5 && r2.bottom <= r2.ih + 0.5, JSON.stringify(r2));
  await ctx.close();
}

// ---------------------------------------------------------------- 3. failure paths
{ // corrupt save
  const { ctx, page, errs } = await open({ width: 1280, height: 720 }, { init: () => localStorage.setItem('the-hollow-oath.save', '{"settings":{"master":"loud"},"run":{"checkpoint":"x"}') });
  ok('corrupt save: game still boots to title', (await scr(page)) === 'title');
  ok('corrupt save: no uncaught errors', errs.filter((e) => !/\[save\]/.test(e)).length === 0, errs.join(' | '));
  await page.screenshot({ path: `${OUT}/fail_corrupt_save.png` });
  await ctx.close();
}
{ // storage that throws
  const { ctx, page, errs } = await open({ width: 1280, height: 720 }, { init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); } });
  ok('storage blocked (private mode): game still boots', (await scr(page)) === 'title');
  await page.evaluate(() => { window.__hollow.app.startNew(); window.__hollow.app.beginPlay(); }); await page.waitForTimeout(800);
  ok('storage blocked: gameplay works', (await scr(page)) === 'play');
  ok('storage blocked: no uncaught errors', errs.filter((e) => !/\[save\]/.test(e)).length === 0, errs.join(' | '));
  await ctx.close();
}
{ // a data file is missing
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('**/data/stage01.json', (r) => r.fulfill({ status: 404, body: 'nope' }));
  await page.goto(BASE + '?qa=1'); await page.waitForTimeout(2500);
  const card = await page.evaluate(() => document.body.innerText.slice(0, 200));
  ok('missing stage JSON: shows a readable error card instead of a blank page', /error|could not|failed|missing/i.test(card), card.replace(/\n/g, ' '));
  await page.screenshot({ path: `${OUT}/fail_missing_json.png` });
  await ctx.close();
}
{ // an error thrown mid-play must be caught by the loop
  const { ctx, page } = await open({ width: 1280, height: 720 });
  await page.evaluate(() => { window.__hollow.app.startNew(); window.__hollow.app.beginPlay(); }); await page.waitForTimeout(600);
  await page.evaluate(() => { window.__hollow.app.world.update = () => { throw new Error('qa-injected'); }; }); await page.waitForTimeout(800);
  const card = await page.evaluate(() => document.body.innerText + ' ' + (document.querySelector('#fatal,.fatal,.error-card')?.innerText || ''));
  ok('error thrown mid-play is caught: fatal card shown, page alive', /qa-injected|error|crash|went wrong/i.test(card), card.slice(0, 120).replace(/\n/g, ' '));
  await ctx.close();
}

// ---------------------------------------------------------------- 4. performance
{
  const { ctx, page, errs } = await open({ width: 1280, height: 720 });
  await page.evaluate(() => { const a = window.__hollow.app; a.startNew(); a.beginPlay(); a.godMode = true; a.qaTeleport(a.world.stage.boss.trigger + 2); });
  await page.waitForFunction(() => window.__hollow.app.world.boss.active, null, { timeout: 10000 }).catch(() => {});
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 4000) requestAnimationFrame(f); else res({ fps: n / ((t - t0) / 1000), worst }); }; requestAnimationFrame(f); }));
  ok('boss fight (rain + fx + boss) holds >= 50 fps in headless Chrome', fps.fps >= 50, `fps=${fps.fps.toFixed(1)} worstFrame=${fps.worst.toFixed(0)}ms`);
  ok('no frame longer than 120 ms during the boss fight', fps.worst < 120, 'worst=' + fps.worst.toFixed(0));
  ok('perf run had no errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close(); srv?.kill();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('\nFAILURES:\n - ' + fails.join('\n - ')); process.exit(1); }
