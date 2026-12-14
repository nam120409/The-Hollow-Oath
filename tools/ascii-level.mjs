// Print the stage as ASCII for design review: node tools/ascii-level.mjs [x0] [x1]
import fs from 'node:fs';
import { buildLevel, levelToAscii } from '../src/game/level.js';
const data = JSON.parse(fs.readFileSync(new URL('../data/' + (process.argv[4] || 'stage01.json'), import.meta.url)));
const lv = buildLevel(data);
const x0 = +(process.argv[2] ?? 0), x1 = +(process.argv[3] ?? data.width);
const rows = levelToAscii(lv, x0, x1).split('\n');
// ruler
let ruler = '';
for (let x = x0; x < x1; x++) ruler += x % 10 === 0 ? String(Math.floor(x / 10) % 10) : ' ';
console.log(ruler);
console.log(rows.join('\n'));
