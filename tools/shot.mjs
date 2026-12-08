// Screenshot helper: node tools/shot.mjs <url> <out.png> [width] [height] [fullpage]
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [url, out, w = 1400, h = 900, full = '1'] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
await p.goto(url);
await p.waitForFunction(() => window.__done === true, null, { timeout: 15000 }).catch(() => errs.push('timeout waiting __done'));
console.log('title:', await p.title());
await p.screenshot({ path: out, fullPage: full === '1' });
console.log(errs.join('\n') || 'no errors');
await b.close();
