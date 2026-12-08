// node tools/boot.mjs <out-prefix> : boots the game, shots of title, intro->play
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/boot';
const b = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1278, height: 720 } });
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
await p.goto('http://localhost:8080/?qa=1');
await p.waitForFunction(() => window.__booted === true, null, { timeout: 20000 }).catch(() => errs.push('boot timeout'));
await p.waitForTimeout(1200);
await p.screenshot({ path: out + '_title.png' });
await p.keyboard.press('Enter'); await p.waitForTimeout(400);
await p.keyboard.press('Enter'); await p.waitForTimeout(600); // intro start
for (let i = 0; i < 8; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(150); }
await p.waitForTimeout(1500);
console.log('screen', await p.evaluate(() => window.__hollow.ui.screen));
await p.screenshot({ path: out + '_play.png' });
console.log(errs.join('\n') || 'no errors');
await b.close();
