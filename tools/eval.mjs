// node tools/eval.mjs <url> : prints #o text after __done
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const b = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(process.argv[2]);
await p.waitForFunction(() => window.__done === true, null, { timeout: 20000 });
console.log(await p.evaluate(() => document.getElementById('o').textContent));
await b.close();
