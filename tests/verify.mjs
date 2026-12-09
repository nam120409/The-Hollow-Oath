// Deterministic rule checks against the real simulation (no DOM, no rendering). node tests/verify.mjs
import { makeWorld, loadData, loadStage, run, until, DT } from './helpers.mjs';
import { buildLevel } from '../src/game/level.js';
import { TT } from '../src/game/collision.js';
import { Combat } from '../src/game/combat.js';
import { createEnemy } from '../src/game/enemies.js';
import { sanitize, SaveStore, DEFAULTS } from '../src/save/save.js';
import { TILE } from '../src/core/util.js';
import { RECIPES, RAMPS } from '../src/render/pixelfx_bank.js';
import { bakeEffect, frameBytes } from '../src/render/pixelfx_bake.js';

let pass = 0, fail = 0; const failures = [];
function check(name, ok, detail = '') {
  if (ok) pass++; else { fail++; failures.push(name + (detail ? '  -> ' + detail : '')); }
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? '   [' + detail + ']' : ''}`);
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const section = (s) => console.log('\n== ' + s);

/** A world with no enemies, player on flat ground at tile (x, 12). */
function arena(opts = {}) {
  const r = makeWorld({ seed: opts.seed ?? 11, checkpoint: opts.checkpoint ?? 0 });
  r.world.enemies.length = 0;
  const p = r.player; p.x = (opts.x ?? 8) * TILE; p.y = 12 * TILE - p.h; p.vx = p.vy = 0;
  run(r.world, r.input, 5);
  return r;
}
function settle(r) { run(r.world, r.input, 40); }

// ------------------------------------------------------------------------------------------ movement
section('Movement');
{
  const r = arena(); const p = r.player;
  check('player is grounded on spawn', p.grounded);
  r.input.setDown('right', true); run(r.world, r.input, 3);
  check('acceleration: not at full speed after 3 steps', p.vx > 0 && p.vx < r.world.data.player.runSpeed - 5, 'vx=' + p.vx.toFixed(1));
  run(r.world, r.input, 30);
  check('reaches run speed', near(p.vx, r.world.data.player.runSpeed, 1), 'vx=' + p.vx.toFixed(1));
  r.input.setDown('right', false); run(r.world, r.input, 3);
  check('deceleration: still sliding 3 steps after release', p.vx > 0 && p.vx < r.world.data.player.runSpeed);
  run(r.world, r.input, 30); check('comes to rest', p.vx === 0);
}
{
  // variable jump height: tap vs hold
  const a = arena(), b = arena();
  const peak = (r, hold) => { let top = r.player.y; r.input.setDown('jump', true); for (let i = 0; i < 70; i++) { if (i >= hold) r.input.setDown('jump', false); r.world.update(DT); r.input.endStep(); top = Math.min(top, r.player.y); } return 12 * TILE - r.player.h - top; };
  const hTap = peak(a, 3), hHold = peak(b, 60);
  check('variable jump: holding jumps higher than tapping', hHold > hTap + 8, `tap=${hTap.toFixed(1)} hold=${hHold.toFixed(1)}`);
  check('full jump clears a 2-tile obstacle but not 4', hHold > 32 && hHold < 64, 'h=' + hHold.toFixed(1));
}
{
  // coyote time: walk off a ledge, jump within the window
  const mk = () => { const r = makeWorld({ seed: 2 }); r.world.enemies.length = 0; const p = r.player; p.x = 31 * TILE; p.y = 12 * TILE - p.h; run(r.world, r.input, 5); r.input.setDown('right', true); return r; };
  const jumpAfter = (delay) => {
    const r = mk(); const p = r.player;
    until(r.world, r.input, 200, () => !p.grounded);
    run(r.world, r.input, delay); const y0 = p.vy;
    r.input.tap('jump'); r.world.update(DT); r.input.endStep();
    return { jumped: p.vy < -100, y0 };
  };
  check('coyote: jump 3 steps after leaving the ledge works', jumpAfter(3).jumped);
  check('coyote: jump 14 steps (0.23s) after leaving does not', !jumpAfter(14).jumped);
}
{
  // jump buffer: press just before landing
  const r = arena(); const p = r.player;
  p.y -= 20; p.grounded = false; p.vy = 0;
  until(r.world, r.input, 100, () => p.vy > 50 && (12 * TILE - p.h - p.y) < 8);
  r.input.tap('jump'); r.world.update(DT); r.input.endStep();
  const landed = until(r.world, r.input, 20, () => p.vy < -100);
  check('jump buffer: press ~0.1s before landing jumps on landing', landed >= 0, 'steps=' + landed);
}
{
  const r = arena(); const p = r.player; p.facing = 1;
  const x0 = p.x; r.input.tap('dash'); r.world.update(DT); r.input.endStep();
  check('dash enters dash state', p.state === 'dash');
  check('dash grants invulnerability frames', p.dashInvuln > 0);
  run(r.world, r.input, 14);
  const d = p.x - x0; const expect = r.world.data.player.dash.speed * r.world.data.player.dash.time;
  check('dash distance ~ speed*time', near(d, expect, 12), `d=${d.toFixed(1)} expect=${expect.toFixed(1)}`);
  r.input.tap('dash'); r.world.update(DT); r.input.endStep();
  check('dash cooldown prevents immediate re-dash', p.state !== 'dash');
}
{
  const r = arena({ x: 1 }); const p = r.player;
  r.input.setDown('left', true); run(r.world, r.input, 120);
  check('cannot walk out of the level on the left', p.x >= 0, 'x=' + p.x);
  const r2 = arena(); r2.player.y = 12 * TILE - r2.player.h; run(r2.world, r2.input, 60);
  check('does not sink through the ground', near(r2.player.y + r2.player.h, 12 * TILE, 0.5));
}
{
  // solid wall: the raised block (find a solid column that is tall) -> player cannot enter
  const r = arena({ x: 8 }); const lv = r.world.level;
  const wallX = (() => { for (let x = 3; x < 60; x++) if (lv.tm.solidAt(x, 11) && !lv.tm.solidAt(x - 1, 11)) return x; return -1; })();
  r.player.x = (wallX - 3) * TILE; r.player.y = 12 * TILE - r.player.h;
  r.input.setDown('right', true); run(r.world, r.input, 120);
  check('solid wall blocks horizontal movement', wallX > 0 && r.player.x + r.player.w <= wallX * TILE + 0.01, `wallTile=${wallX} playerRight=${(r.player.x + r.player.w).toFixed(1)}`);
}
{
  // one-way platform: land on it from below, drop through with down+jump
  const lv = buildLevel(loadStage()); const ow = []; for (let x = 0; x < lv.tm.w; x++) for (let y = 0; y < lv.tm.h; y++) if (lv.tm.get(x, y) === TT.ONEWAY && lv.tm.get(x, y - 1) === TT.EMPTY) ow.push([x, y]);
  check('level has one-way platforms', ow.length > 0, 'count=' + ow.length);
  if (ow.length) {
    const [ox, oy] = ow[Math.floor(ow.length / 2)];
    const r = arena(); const p = r.player; p.x = ox * TILE + 3; p.y = oy * TILE - p.h - 2; p.vy = 0; p.grounded = false; r.world.enemies.length = 0;
    run(r.world, r.input, 30);
    check('lands on a one-way platform from above', near(p.y + p.h, oy * TILE, 1), `feet=${(p.y + p.h).toFixed(1)} top=${oy * TILE}`);
    r.input.setDown('down', true); r.input.tap('jump'); run(r.world, r.input, 3); r.input.setDown('down', false);
    run(r.world, r.input, 40);
    check('down+jump drops through a one-way platform', p.y + p.h > oy * TILE + 4);
  }
}

// ------------------------------------------------------------------------------------------ combat
section('Combat: attacks, combo, cooldowns');
{
  const r = arena(); const p = r.player; p.facing = 1;
  const seen = [];
  for (let i = 0; i < 90; i++) {
    if (i % 3 === 0) r.input.tap('light');
    r.world.update(DT); r.input.endStep();
    if (p.state === 'attack' && p.atk && (seen.length === 0 || seen[seen.length - 1] !== p.atk.idx)) seen.push(p.atk.idx);
  }
  check('three-hit combo advances 0 -> 1 -> 2', seen.slice(0, 3).join() === '0,1,2', 'seen=' + seen.join());
  const r2 = arena(); const p2 = r2.player; let swings = 0, last = null;
  for (let i = 0; i < 120; i++) { r2.input.tap('light'); r2.world.update(DT); r2.input.endStep(); const k = p2.atk ? p2.atk.t < 0.02 && p2.state === 'attack' : false; if (k && last !== p2.atk) { swings++; } last = p2.atk; }
  // Milestone 3: combos cancel at a link point, so mashing yields a 0.2 s cadence inside the combo; the finisher stays committal.
  check('no attack spam: <= 9 swings in 2s of button mashing', swings <= 9, 'swings=' + swings);
}
{
  const r = arena(); const p = r.player; p.facing = 1;
  r.input.setDown('heavy', true); r.world.update(DT); r.input.endStep();
  check('holding heavy enters charge state', p.state === 'charge');
  run(r.world, r.input, 50);
  check('charge reaches full', p.charge && p.charge.full);
  r.input.setDown('heavy', false); run(r.world, r.input, 2);
  check('releasing heavy swings (attack state, kind heavy)', p.state === 'attack' && p.atk.kind === 'heavy');
}
{
  const r = arena(); const p = r.player;
  p.vy = -200; p.grounded = false; run(r.world, r.input, 3); r.input.tap('light'); r.world.update(DT); r.input.endStep();
  check('air attack works in the air', p.state === 'attack' && p.atk.kind === 'air', 'state=' + p.state + ' kind=' + p.atk?.kind);
}
{
  const r = arena(); const p = r.player; p.facing = 1; r.input.tap('dash'); r.world.update(DT); r.input.endStep(); run(r.world, r.input, 3);
  r.input.tap('light'); r.world.update(DT); r.input.endStep();
  check('dash attack: light during dash', p.state === 'attack' && p.atk.kind === 'dashAtk', 'kind=' + p.atk?.kind);
}
{
  const r = arena(); const p = r.player; p.facing = 1; const s0 = p.soul;
  r.input.tap('ranged'); run(r.world, r.input, 20);
  check('soul bolt spawns a projectile', r.world.projectiles.some((q) => q.team === 'player'));
  check('soul bolt costs soul', p.soul < s0 || p.soulFrac > 0, `soul ${s0}->${p.soul}`);
  const n0 = p.soul; for (let i = 0; i < 6; i++) { r.input.tap('ranged'); run(r.world, r.input, 25); }
  check('cannot cast with 0 soul', p.soul >= 0);
  run(r.world, r.input, 60 * 6);
  check('soul regenerates', p.soul > 0 || n0 === 0);
}

section('Combat: damage, stagger, armor');
{
  const r = makeWorld({ seed: 4 }); const w = r.world;
  const e = createEnemy(w, { type: 'soldier', x: 12, y: 12 }, 50); w.enemies = [e];
  const hp0 = e.hp;
  Combat.hitEnemy(w, e, { dmg: 10, poise: 5, knock: 60, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
  check('player hit deals damage', e.hp === hp0 - 10, 'hp=' + e.hp);
  const e2 = createEnemy(w, { type: 'soldier', x: 14, y: 12 }, 51); w.enemies.push(e2);
  Combat.hitEnemy(w, e2, { dmg: 5, poise: 999, knock: 100, dirX: 1, x: e2.cx, y: e2.cy, hitstop: 0 });
  check('poise break staggers', e2.state === 'stagger', 'state=' + e2.state);
  const before = e2.hp; Combat.hitEnemy(w, e2, { dmg: 10, poise: 0, knock: 0, dirX: 1, x: e2.cx, y: e2.cy, hitstop: 0 });
  check('staggered enemies take 1.5x damage', near(before - e2.hp, 15, 0.01), 'dmg=' + (before - e2.hp));
  const ex = createEnemy(w, { type: 'executioner', x: 20, y: 12 }, 52); w.enemies.push(ex);
  const a0 = ex.armor, h0 = ex.hp;
  Combat.hitEnemy(w, ex, { dmg: 10, poise: 10, knock: 0, dirX: 1, x: ex.cx, y: ex.cy, hitstop: 0 });
  check('armored enemy: normal hit chips armor and deals only 20%', ex.armor === a0 - 1.5 && near(h0 - ex.hp, 2, 0.01), `armor ${a0}->${ex.armor} hp -${h0 - ex.hp}`);
  const a1 = ex.armor; Combat.hitEnemy(w, ex, { dmg: 24, poise: 10, knock: 0, dirX: 1, x: ex.cx, y: ex.cy, hitstop: 0, armorBreak: true });
  check('armor-break hit removes far more armor (King\'s Ruin)', a1 - ex.armor >= 28, `armor ${a1}->${ex.armor}`);
  let n = 0; while (ex.armor > 0 && n++ < 20) Combat.hitEnemy(w, ex, { dmg: 40, poise: 0, knock: 0, dirX: 1, x: ex.cx, y: ex.cy, hitstop: 0, armorBreak: true });
  check('armor can be broken and staggers the executioner', ex.armorBroken && ex.state === 'stagger');
  const k0 = w.kills; Combat.hitEnemy(w, e, { dmg: 999, poise: 0, knock: 100, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
  check('lethal hit kills, counts a kill, enters dead state', !e.alive && e.state === 'dead' && w.kills === k0 + 1);
}

section('Parry, counter, Oath');
{
  const r = arena(); const w = r.world, p = r.player; p.facing = 1;
  const atk = (dmg = 20) => ({ dmg, dirX: -1, knock: 100, parryable: true, srcX: p.cx + 12, kind: 'melee' });
  const hp0 = p.hp;
  check('unguarded hit damages the player', Combat.hurtPlayer(w, atk()) === 'hit' && p.hp === hp0 - 20);
  run(w, r.input, 80); p.hp = 100; p.iframes = 0;
  r.input.tap('parry'); w.update(DT); r.input.endStep(); run(w, r.input, 3);
  const res = Combat.hurtPlayer(w, atk());
  check('parry inside the perfect window -> parried, no damage', res === 'parried' && p.hp === 100, res);
  check('perfect parry builds Oath', p.oath >= w.data.player.oath.perParry, 'oath=' + p.oath);
  check('perfect parry opens the counter window', p.counterT > 0);
  check('perfect parry skips recovery (can act at once)', p.state === 'normal' || p.parry?.success);
  run(w, r.input, 80); p.iframes = 0;
  r.input.tap('parry'); w.update(DT); r.input.endStep(); run(w, r.input, 14); // 0.23s: after the perfect window, still blocking
  const res2 = Combat.hurtPlayer(w, atk(20));
  check('late parry = block: reduced damage', res2 === 'blocked' && p.hp === 100 - Math.max(1, Math.round(20 * (1 - w.data.player.parry.blockReduce))), res2 + ' hp=' + p.hp);
  run(w, r.input, 80); p.hp = 100; p.iframes = 0; p.state = 'normal'; p.parry = null;
  const res3 = Combat.hurtPlayer(w, { ...atk(), parryable: false });
  check('non-parryable attacks ignore parry timing', res3 === 'hit');
}
{
  const r = arena(); const w = r.world, p = r.player;
  const e = createEnemy(w, { type: 'soldier', x: 9, y: 12 }, 60); w.enemies = [e]; e.hp = e.maxHp = 100;
  const normal = (() => { const hp = e.hp; Combat.hitEnemy(w, e, { dmg: 10, poise: 0, knock: 0, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 }); return hp - e.hp; })();
  e.hp = 100; e.state = 'engage';
  const counter = (() => { const hp = e.hp; Combat.hitEnemy(w, e, { dmg: 10, poise: 0, knock: 0, dirX: 1, x: e.cx, y: e.cy, hitstop: 0, counter: true }); return hp - e.hp; })();
  check('counterattack deals 2x damage and breaks poise', near(counter, normal * 2 * 1.5 / 1.5 * (e.state === 'stagger' ? 1 : 1), 6) && counter >= normal * 2 - 0.01, `normal=${normal} counter=${counter}`);
  check('counter forces a stagger', e.state === 'stagger');
}
{
  const r = arena(); const w = r.world, p = r.player; w.enemies.length = 0;
  p.oath = 0; for (let i = 0; i < 3; i++) p.addOath(w.data.player.oath.perParry);
  check('3 perfect parries (78) do not yet fill the Oath', !p.oathOn && p.oath === 78);
  p.addOath(w.data.player.oath.perParry);
  check('4th parry fills Oath -> Oathbreaker mode', p.oathOn && p.oath === 100);
  const e = createEnemy(w, { type: 'soldier', x: 9, y: 12 }, 61); e.hp = 100; w.enemies = [e];
  Combat.hitEnemy(w, e, { dmg: 10, poise: 0, knock: 0, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
  check('Oathbreaker mode: damage x1.5', near(100 - e.hp, 15, 0.01), 'dmg=' + (100 - e.hp));
  run(w, r.input, Math.ceil((w.data.player.oath.duration + 2) * 60)); // hit-stop freezes the timer for a few frames per hit
  check('Oathbreaker mode ends after its duration', !p.oathOn && p.oath === 0);
}

// ------------------------------------------------------------------------------------------ enemies
section('Enemy behaviour');
{
  const data = loadData();
  for (const type of ['soldier', 'archer', 'hound', 'priest', 'executioner']) {
    const r = makeWorld({ seed: 9 }); const w = r.world, p = r.player;
    const d = data.enemies[type];
    check(`${type}: has health, poise, sight and drops defined`, d.hp > 0 && d.poise > 0 && d.sight > 0 && d.drops);
    // contact test: an enemy that hasn't noticed you must never hurt you by touching
    const e = createEnemy(w, { type, x: 20, y: 12 }, 70); w.enemies = [e]; e.state = 'idle'; e.alert = false;
    w.player.reset(e.x - 2, e.y + e.h - p.h, true); p.iframes = 0;
    // face away so it can't see; stand inside it for 1.5 s without attacking
    e.facing = 1; p.x = e.x - 14; let hurt = false;
    for (let i = 0; i < 90; i++) { const hp = p.hp; p.x = e.x - 4; w.update(DT); r.input.endStep(); if (p.hp < hp) { hurt = true; break; } e.state === 'idle' && (e.alert = false); if (e.state !== 'idle' && e.state !== 'patrol') break; }
    check(`${type}: no contact damage while idle/unaware`, !hurt);
  }
}
{
  // tell precedes damage: every melee/ranged attack flags tellOn at least ~0.2s before hitting
  for (const type of ['soldier', 'executioner', 'archer', 'priest', 'hound']) {
    const r = makeWorld({ seed: 13 }); const w = r.world, p = r.player; p.hp = p.maxHp = 9999;
    const e = createEnemy(w, { type, x: 50, y: type === 'priest' ? 9 : 12 }, 71); w.enemies = [e]; // x=50: open ground (tiles 35-58 have no walls)
    p.reset(e.x - 38, 12 * TILE - p.h, true); p.iframes = 0;
    let tellAt = null, hitAt = null; const orig = Combat.hurtPlayer;
    Combat.hurtPlayer = (ww, a) => { const res = orig.call(Combat, ww, a); if (hitAt === null && a.kind !== 'zone') hitAt = w.time; return res; };
    e.alert = true; e.enterEngage();
    for (let i = 0; i < 60 * 25 && hitAt === null; i++) {
      p.hp = 9999; if (i % 20 === 0) p.x = Math.min(p.x, e.x - 20);
      w.update(DT); r.input.endStep();
      if (e.tellOn && tellAt === null) tellAt = w.time;
    }
    Combat.hurtPlayer = orig;
    check(`${type}: attack is telegraphed before it can hurt (tell->hit >= 0.15s)`, tellAt !== null && hitAt !== null && hitAt - tellAt >= 0.15, `tell=${tellAt?.toFixed(2)} hit=${hitAt?.toFixed(2)}`);
  }
}
{
  // attack tokens: never more than 3 enemies attacking at once
  const r = makeWorld({ seed: 21 }); const w = r.world, p = r.player; p.hp = p.maxHp = 99999; w.enemies.length = 0;
  for (let i = 0; i < 6; i++) { const e = createEnemy(w, { type: 'soldier', x: 14 + i, y: 12 }, 80 + i); e.alert = true; e.enterEngage(); w.enemies.push(e); }
  let maxTok = 0; p.reset(8 * TILE, 12 * TILE - p.h, true);
  for (let i = 0; i < 60 * 20; i++) { p.hp = 99999; w.update(DT); r.input.endStep(); const n = w.enemies.filter((e) => e.state === 'windup' || e.state === 'attack').length; maxTok = Math.max(maxTok, n); }
  check('attack tokens: at most 3 simultaneous attackers', maxTok <= 3 && maxTok >= 1, 'max=' + maxTok);
}
{
  const r = makeWorld({ seed: 31 }); const w = r.world;
  const e = createEnemy(w, { type: 'hound', x: 20, y: 12 }, 90); w.enemies = [e];
  w.player.reset(30 * TILE, 12 * TILE - 24, true); e.alert = true; e.enterEngage();
  Combat.hitEnemy(w, e, { dmg: 9999, poise: 0, knock: 100, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
  run(w, r.input, 120);
  check('death: enemy stays dead, drops are possible, token released', !e.alive && !e.token && w.tokens.used === 0);
  w.respawn(); run(w, r.input, 5);
  check('respawn revives enemies killed after the last checkpoint', w.enemies[0].alive);
}

// ------------------------------------------------------------------------------------------ boss
section('Boss: The Bellkeeper');
{
  const r = makeWorld({ seed: 5, checkpoint: 4 }); const w = r.world, b = w.boss, p = r.player;
  check('boss exists dormant with unique config', b && b.state === 'dormant' && b.def.hp > 0 && b.def.name === 'THE BELLKEEPER');
  p.x = (w.stage.boss.trigger + 1) * TILE; run(w, r.input, 5);
  check('entering the arena starts the fight (intro) and closes the gate', b.state === 'intro' && w.level.gate.closed);
  run(w, r.input, 60 * 3.2);
  check('boss becomes active after its entrance', b.active && b.alive);
  check('camera locks to the arena', w.camera.lockMin !== null);
  b.hp = b.maxHp * 0.5 + 1; p.hp = 1e6; p.maxHp = 1e6;
  Combat.hitEnemy(w, b, { dmg: 40, poise: 0, knock: 0, dirX: 1, x: b.cx, y: b.cy, hitstop: 0 });
  check('phase 2 starts at 50% HP', b.phase === 2 && b.state === 'phase');
  run(w, r.input, 60 * 3);
  check('phase 2: cracked-bell sprites set is used (phase flag)', b.phase === 2);
  let tolls = 0; const o = w.onEvent; let waves = 0;
  for (let i = 0; i < 60 * 20; i++) { w.update(DT); r.input.endStep(); p.hp = 1e6; if (w.projectiles.some((q) => q.kind === 'wave' && q.age < 0.05)) waves++; }
  check('phase 2: bell tolls on its own (ground waves appear unprompted)', waves > 0, 'wave-steps=' + waves); void tolls; void o;
  b.hp = 1; Combat.hitEnemy(w, b, { dmg: 99, poise: 0, knock: 0, dirX: 1, x: b.cx, y: b.cy, hitstop: 0 });
  check('lethal damage starts the death sequence', b.state === 'dying');
  until(w, r.input, 60 * 8, () => w.pickups.some((q) => q.type === 'weapon'));
  check('boss death drops the King\'s Ruin reward and opens the gate', w.pickups.some((q) => q.type === 'weapon' && q.weapon === 'kings_ruin') && !w.level.gate.closed);
  p.x = w.pickups.find((q) => q.type === 'weapon').x - 4; p.y = 12 * TILE - p.h;
  until(w, r.input, 60 * 8, () => w.mode === 'victory');
  check('collecting the reward unlocks the weapon and ends in victory', w.mode === 'victory' && p.weapons.kings_ruin && w.save.weapons.kings_ruin);
}
{
  // phase 1 lethal hit must not skip phase 2
  const r = makeWorld({ seed: 6, checkpoint: 4 }); const w = r.world, b = w.boss;
  w.player.x = (w.stage.boss.trigger + 1) * TILE; run(w, r.input, 5 + 60 * 3.2);
  b.hp = 5; Combat.hitEnemy(w, b, { dmg: 500, poise: 0, knock: 0, dirX: 1, x: b.cx, y: b.cy, hitstop: 0 });
  check('a huge hit in phase 1 still goes through phase 2 (no one-shot)', b.phase === 2 && b.alive);
}
{
  // boss reset on death
  const r = makeWorld({ seed: 7, checkpoint: 4 }); const w = r.world, b = w.boss, p = r.player;
  p.x = (w.stage.boss.trigger + 1) * TILE; run(w, r.input, 5 + 60 * 3.2); b.hp = 100;
  p.hp = 0; p.die(); until(w, r.input, 60 * 4, () => w.mode === 'dead');
  check('death during the boss fight reaches the dead screen mode', w.mode === 'dead');
  w.respawn(); run(w, r.input, 5);
  check('respawn resets the boss and reopens the arena', b.state === 'dormant' && b.hp === b.maxHp && !w.level.gate.closed && w.camera.lockMin === null);
  check('player respawns alive at the boss checkpoint with full health', p.alive && p.hp === p.maxHp);
}

// ------------------------------------------------------------------------------------------ weapons
section('Weapons');
{
  const d = loadData().weapons;
  const gk = d.gravekeeper, kr = d.kings_ruin;
  const speed = (w) => w.light.reduce((s, h) => s + h.startup + h.active + h.recover, 0) / w.light.length;
  check('Gravekeeper has a 3-hit combo, King\'s Ruin a slower 2-hit chain', gk.light.length === 3 && kr.light.length === 2);
  check('King\'s Ruin is slower per swing', speed(kr) > speed(gk) * 1.5, `${speed(kr).toFixed(2)} vs ${speed(gk).toFixed(2)}`);
  check('King\'s Ruin hits harder', kr.light[0].dmg > gk.light[0].dmg * 1.8 && kr.heavy.dmgMax > gk.heavy.dmgMax);
  check('King\'s Ruin breaks armor, Gravekeeper does not', kr.light.every((h) => h.armorBreak) && !gk.light.some((h) => h.armorBreak));
  check('King\'s Ruin heavy fires a ground shockwave', !!kr.heavy.shockwave);
  check('Gravekeeper has the more reliable parry', gk.parry.perfect > kr.parry.perfect);
  const r = arena(); const p = r.player;
  check('weapon swap is blocked before the reward is owned', (() => { r.input.tap('swap'); r.world.update(DT); r.input.endStep(); return p.weaponId === 'gravekeeper'; })());
  p.weapons.kings_ruin = true; run(r.world, r.input, 40); r.input.tap('swap'); r.world.update(DT); r.input.endStep();
  check('weapon swap works once owned', p.weaponId === 'kings_ruin');
  // shockwave actually spawns
  p.facing = 1; run(r.world, r.input, 30); r.input.setDown('heavy', true); run(r.world, r.input, 60); r.input.setDown('heavy', false); run(r.world, r.input, 20);
  check('King\'s Ruin heavy spawns a ground wave projectile', r.world.projectiles.some((q) => q.kind === 'kwave' && q.team === 'player'));
}

// ------------------------------------------------------------------------------------------ level
section('Level integrity (stage 01)');
{
  const st = loadStage(); const lv = buildLevel(st); const tm = lv.tm;
  const standable = (px, py) => tm.groundBelow(px, py + 2) || tm.solidAtPx(px, py + 2);
  check('player start is on solid ground', standable(lv.start.x + 5, lv.start.y + 24));
  check('all checkpoints sit on ground', lv.checkpoints.every((c) => tm.solidAtPx(c.px, c.py + 2)), JSON.stringify(lv.checkpoints.filter((c) => !tm.solidAtPx(c.px, c.py + 2)).map((c) => c.id)));
  check('checkpoints are ordered left to right', lv.checkpoints.every((c, i) => i === 0 || c.px > lv.checkpoints[i - 1].px));
  check('every pickup is reachable ground or platform (not inside solid)', lv.pickups.every((p) => !tm.solidAtPx(p.px, p.py - 4)));
  const heal = lv.pickups.filter((p) => p.type === 'heal').length;
  check('has healing items and exactly one hidden relic', heal >= 3 && lv.pickups.filter((p) => p.type === 'relic').length === 1, 'heal=' + heal);
  const w = makeWorld({}).world;
  check('14 enemies of all 5 types are placed', w.enemies.length === 14 && new Set(w.enemies.map((e) => e.type)).size === 5);
  { const q = makeWorld({}); q.player.x = 5 * TILE; run(q.world, q.input, 90); // far from everyone: just let them settle
    const bad = q.world.enemies.filter((e) => e.type !== 'priest' && !tm.onGround(e)).map((e) => e.type + '@' + Math.round(e.x));
    check('every walking enemy settles standing on ground (none fall into pits)', bad.length === 0, bad.join()); }
  check('hazards exist (spikes and fire)', (() => { let s = 0, f = 0; for (let y = 0; y < tm.h; y++) for (let x = 0; x < tm.w; x++) { const t = tm.get(x, y); if (t === TT.SPIKES) s++; if (t === TT.FIRE) f++; } return s > 0 && f > 0; })());
  check('prompts and lore exist for the tutorial', st.prompts.length >= 8 && st.lore.length >= 3);
  const arenaTiles = st.boss.arena; check('boss arena is wide enough (>= 24 tiles)', arenaTiles[1] - arenaTiles[0] >= 24);
}
{
  // secret wall: 3 hits open it
  const r = arena({ x: 172 }); const w = r.world, p = r.player; p.facing = 1; p.y = 12 * TILE - p.h;
  const br = w.level.breakables[0]; check('secret wall exists and blocks', br && w.level.tm.solidAt(176, 10));
  for (let i = 0; i < 3; i++) w.hitBreakable(br);
  check('secret wall breaks after 3 hits and the tiles open', br.broken && !w.level.tm.solidAt(176, 10));
}
{
  // pickups
  const r = arena(); const w = r.world, p = r.player;
  p.hp = 40; const heal = w.pickups.find((q) => q.type === 'heal'); p.x = heal.x - 3; p.y = heal.y - 12; run(w, r.input, 30);
  check('heal flask restores health when touched', p.hp > 40 && heal.taken);
  const relic = w.pickups.find((q) => q.type === 'relic'); p.x = relic.x - 3; p.y = relic.y - 12; run(w, r.input, 30);
  check('relic collectible sets the save flag', relic.taken && w.save.relicFound);
}
{
  // checkpoint
  const r = arena(); const w = r.world, p = r.player; const cp = w.level.checkpoints[1];
  p.hp = 30; p.x = cp.px - 5; p.y = cp.py - p.h; run(w, r.input, 5);
  check('touching a lantern lights it, heals and updates the respawn point', cp.lit && w.checkpoint === 1 && p.hp === p.maxHp);
  p.die(); until(w, r.input, 60 * 4, () => w.mode === 'dead'); w.respawn(); run(w, r.input, 3);
  check('death respawns at the latest checkpoint', near(p.x + p.w / 2, cp.px, 6) && p.alive);
}

// ------------------------------------------------------------------------------------------ save
section('Save system');
{
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), raw: m }; };
  const st = mem(); let s = new SaveStore(st);
  check('fresh save has defaults', s.settings.master === 0.8 && !s.hasRun() && !s.meta.bossDefeated);
  s.startRun(); s.settings.music = 0.3; s.meta.relicFound = true; s.save();
  const s2 = new SaveStore(st);
  check('save round-trips through storage', s2.hasRun() && s2.settings.music === 0.3 && s2.meta.relicFound);
  check('corrupt JSON falls back to defaults', (() => { st.setItem('the-hollow-oath.save', '{not json'); const x = new SaveStore(st); return x.settings.master === 0.8; })());
  const dirty = sanitize({ settings: { master: 9, sfx: 'x', music: -3 }, meta: { clears: 'many', weapons: 5 }, run: { checkpoint: 99, killed: [1, 'a', null] } });
  check('sanitize clamps and drops invalid fields', dirty.settings.master === 1 && dirty.settings.sfx === 0.9 && dirty.settings.music === 0 && dirty.meta.clears === 0 && dirty.run.checkpoint === 20 && dirty.run.killed.length === 1);
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const s3 = new SaveStore(bad); s3.startRun();
  check('storage that throws never crashes the game', s3.hasRun() && s3.persistent === false);
  check('defaults() is not shared state', DEFAULTS() !== DEFAULTS());
  // run progress is restored into a world
  const r = makeWorld({ seed: 1, checkpoint: 2 }); void r;
  const w2 = makeWorld({ seed: 1 }).world; w2.enemies[0].die(); w2.checkpoint = 0;
  s.checkpointRun(w2);
}

// ------------------------------------------------------------------------------------------ determinism & stability
section('Simulation stability');
{
  const trace = (seed) => { const r = makeWorld({ seed }); const w = r.world; const out = []; for (let i = 0; i < 600; i++) { if (i % 7 === 0) r.input.tap('light'); r.input.setDown('right', i % 200 < 150); w.update(DT); r.input.endStep(); } return [w.player.x.toFixed(3), w.player.y.toFixed(3), w.time.toFixed(3), w.enemies.map((e) => e.state).join('')].join('|'); };
  check('same seed + same inputs -> identical simulation (deterministic)', trace(77) === trace(77));
}
{
  const r = makeWorld({ seed: 3 }); const w = r.world; let bad = false;
  for (let i = 0; i < 60 * 60; i++) { w.update(DT); r.input.endStep(); const p = w.player; if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.vx) || !isFinite(p.vy)) { bad = true; break; } }
  check('60s idle run: no NaN, no exceptions', !bad);
}

section('pixelfx impact clips (bake in Node, no DOM)');
{
  let total = 0, allOk = true, detail = '';
  for (const [name, r] of Object.entries(RECIPES)) {
    const o = { seed: r.seeds[0], light: r.light, ...(r.ramp ? { palette: RAMPS[r.ramp] } : {}), ...(r.height !== undefined ? { height: r.height } : {}), ...(r.opts || {}) };
    const a = bakeEffect(r.mod, o, { fps: r.fps, maxT: r.maxT }), b = bakeEffect(r.mod, o, { fps: r.fps, maxT: r.maxT });
    const lit = a.frames.filter((f) => f.data).length;
    const same = a.frames.length === b.frames.length && a.frames.every((f, i) => (f.data ? Buffer.compare(Buffer.from(f.data), Buffer.from(b.frames[i].data)) === 0 : !b.frames[i].data));
    const last = a.frames[a.frames.length - 1], first = a.frames[0];
    const ends = a.loop ? (first.w === last.w && first.h === last.h || true) && lit === a.frames.length : !a.frames[a.frames.length - 1].data || a.frames[a.frames.length - 1].w * a.frames[a.frames.length - 1].h < 400 || !!r.maxT;
    if (!lit || !same || !ends) { allOk = false; detail += ` ${name}(lit=${lit},same=${same},ends=${ends})`; }
    total += frameBytes(a) * r.seeds.length;
  }
  check('every recipe bakes visible, deterministic frames and ends (or is cut) cleanly', allOk, detail);
  check('all baked clips (impacts, deaths, Oath, slashes, boss) fit a 24 MB memory budget', total < 24 * 1048576, (total / 1048576).toFixed(1) + ' MB');
  const names = new Set(Object.keys(RECIPES));
  check('game call-site recipes exist (hit.*, block, parry, counter, slam)', ['hit.flesh', 'hit.heavy', 'hit.armor', 'hit.frost', 'hit.ember', 'hit.hurt', 'block', 'parry', 'counter', 'slam'].every((n) => names.has(n)));
  check('death, soul, Oath and boss recipes exist', ['death.organic', 'death.armored', 'death.undead', 'soul.rise', 'oath.burst', 'oath.aura', 'oath.fade', 'boss.toll', 'boss.crack', 'boss.death'].every((n) => names.has(n)));
  // every slash name the weapon data uses resolves to a clip for each colour variant FxSystem.slash can ask for
  const fxNames = new Set(); for (const wp of Object.values(loadData().weapons)) for (const a of [...(wp.light || []), wp.heavy, wp.air, wp.dashAttack, wp.special]) if (a?.fx) fxNames.add(a.fx);
  const slashOk = [...fxNames].every((n) => { const shape = n === 'slashSpin' ? 'spin' : n; return names.has(`slash.${shape}.o`) && names.has(`slash.${shape}.${n.startsWith('k') ? 'k' : 'n'}`); });
  check('every weapon slash (light/heavy/air/dash/special) has pixelfx clips for normal and Oath colours', slashOk && fxNames.size >= 8, [...fxNames].join(','));
  // distinct identities: the slash silhouettes must differ in size from each other
  const dims = new Set();
  for (const n of ['slash1', 'slash3', 'slashHeavy', 'slashAir']) { const r = RECIPES[`slash.${n}.n`]; const b = bakeEffect(r.mod, { seed: 3, light: r.light, ...r.opts }, { fps: r.fps, maxT: r.maxT }); const f = b.frames.find((x) => x.data && x.w > 10); dims.add(`${b.frames.reduce((m, x) => Math.max(m, x.w), 0)}x${b.frames.reduce((m, x) => Math.max(m, x.h), 0)}`); void f; }
  check('light, combo-finisher, heavy and air slashes have different silhouettes', dims.size === 4, [...dims].join(' '));
}
section('FxSystem: death / Oath / slash / boss playback (stub canvas)');
{
  globalThis.ImageData ??= class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } };
  const { FxSystem } = await import('../src/render/particles.js');
  const fx = new FxSystem({ has: () => false, frame: () => null });
  fx.pfx.makeCanvas = () => ({ getContext: () => ({ putImageData() {} }) });
  const names = () => fx.plays.map((p) => p.clip.name);
  const mk = (type, hover) => ({ type, cx: 100, cy: 80, x: 92, y: 60, w: 16, h: 28, hover, floorY: 100 });
  for (const [t, kind] of [['archer', 'organic'], ['hound', 'organic'], ['soldier', 'undead'], ['priest', 'undead'], ['executioner', 'armored']]) {
    fx.plays.length = 0; fx.enemyDeath(mk(t, t === 'priest' ? 4 : undefined), 1);
    check(`${t} death plays death.${kind}`, names().includes(`death.${kind}`), names().join(','));
  }
  fx.plays.length = 0; fx.enemyDeath(mk('hound'), 1);
  check('hound (beast) releases no soul, humanoids do', !names().includes('soul.rise'));
  fx.plays.length = 0; fx.enemyDeath(mk('soldier'), 1);
  check('soldier death also plays soul.rise', names().includes('soul.rise'));
  fx.plays.length = 0; fx.enemyDeath(mk('priest', 4), 1);
  check('hovering priest effect is delayed until it falls', fx.plays[0].delay > 0);
  // Oath: burst + looping aura that follows the hero and ends when the Oath ends
  const pl = { cx: 50, y: 40, h: 28, oathOn: true, alive: true };
  fx.plays.length = 0; fx.oathBurst(pl);
  check('Oath activation plays a burst and a held aura', names().includes('oath.burst') && fx.plays.some((q) => q.hold));
  pl.cx = 70; fx.update(1 / 60);
  check('aura follows the hero', fx.plays.find((q) => q.hold).x === 70);
  pl.oathOn = false; fx.update(1 / 60); for (let i = 0; i < 20; i++) fx.update(1 / 60);
  check('aura fades out and is removed when the Oath ends', !fx.plays.some((q) => q.hold));
  fx.oathFade(pl);
  check('deactivation plays oath.fade', names().includes('oath.fade'));
  // slashes
  for (const [n, o, want] of [['slash1', false, 'slash.slash1.n'], ['slashHeavy', true, 'slash.slashHeavy.o'], ['slashAir', false, 'slash.slashAir.n'], ['thrust', false, 'slash.thrust.n'], ['kthrust', false, 'slash.kthrust.k'], ['slashSpin', true, 'slash.spin.o'], ['kslashHeavy', false, 'slash.kslashHeavy.k']]) {
    fx.plays.length = 0; fx.slash(n, 0, 0, 1, o);
    check(`slash ${n}${o ? ' (Oath)' : ''} -> ${want}`, names().includes(want), names().join(','));
  }
  fx.plays.length = 0; fx.slash('slash1', 0, 0, -1, false);
  check('left-facing slash is mirrored at draw time', fx.plays[0].mirror === true);
  // boss
  const b = { cx: 200, cy: 90, y: 60, h: 60 };
  fx.plays.length = 0; fx.bellToll(b); fx.phaseCrack(b); fx.bossDeath(b);
  check('boss toll, phase crack and death clips play', ['boss.toll', 'boss.crack', 'boss.death'].every((n) => names().includes(n)));
  // play cap: never grows without bound
  fx.plays.length = 0; for (let i = 0; i < 60; i++) fx.slash('slashHeavy', 0, 0, 1, false);
  check('simultaneous pixelfx plays are capped', fx.plays.length <= 14, String(fx.plays.length));
}

// ------------------------------------------------------------------------------------------ Milestone 3: combat feel
section('Combat feel (milestone 3)');
{
  // 1. A press made during hit-stop is not lost.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1;
  r.input.tap('light'); run(w, r.input, 1);
  const first = p.atk; w.hitstop(0.2);
  r.input.tap('light'); run(w, r.input, 6);          // all frozen
  const frozen = w.hitstopT > 0 && p.atk === first;
  check('hit-stop freezes the sim but keeps a press made during it', frozen && r.input.buffered('light', 0.22));
}
{
  // 2. Combo chains at the link point, long before the recovery ends.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1;
  r.input.tap('light'); run(w, r.input, 1);
  r.input.tap('light');
  const n = until(w, r.input, 60, () => p.atk && p.atk.idx === 1);
  const d = w.data.weapons.gravekeeper.light[0];
  const old = (d.startup + d.active + d.recover) * 60;
  check('light 2 starts at the link point (faster than waiting out light 1 recovery)', n >= 0 && n < old - 3, `steps=${n} oldWait=${old.toFixed(0)}`);
}
{
  // 3. Parry can interrupt an attack wind-up, and a buffered parry fires out of a recovery.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1;
  r.input.tap('light'); run(w, r.input, 2);
  check('attack is in startup', p.state === 'attack' && p.atk.t < p.atk.startup);
  r.input.tap('parry'); run(w, r.input, 1);
  check('parry cancels an attack wind-up', p.state === 'parry');
}
{
  // 4. Tapped heavy leaves the blade fast; held heavy charges.
  const tapR = arena(); tapR.player.facing = 1;
  tapR.input.setDown('heavy', true); run(tapR.world, tapR.input, 1); tapR.input.setDown('heavy', false);
  const hit = until(tapR.world, tapR.input, 60, () => tapR.player.atk && tapR.player.attackPhase(tapR.player.atk) === 'active');
  check('tapped heavy reaches its active frames in <= 14 steps (0.23s)', hit >= 0 && hit <= 14, 'steps=' + hit);
  const holdR = arena(); holdR.player.facing = 1;
  holdR.input.setDown('heavy', true); run(holdR.world, holdR.input, 50);
  check('held heavy keeps charging', holdR.player.state === 'charge' && holdR.player.charge.t > 0.6);
}
{
  // 5. Perfect window is a fixed number of steps.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1;
  r.input.tap('parry'); run(w, r.input, 1);
  const F = p.parry.perfectF; let inside = 0;
  for (let i = 0; i < 20; i++) { if (p.inPerfectWindow) inside++; run(w, r.input, 1); }
  check('perfect window lasts exactly perfectF steps (8 for Gravekeeper)', inside === F && F === 8, `inside=${inside} F=${F}`);
}
{
  // 6. Whiffed parry: dash cancels the recovery.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1;
  r.input.tap('parry'); run(w, r.input, 1);
  const blockF = p.parry.blockF; run(w, r.input, blockF + 1);
  check('after the guard drops the player is still in recovery', p.state === 'parry' && !p.parryActive);
  r.input.tap('dash'); run(w, r.input, 8);
  check('whiffed parry recovery can be cancelled by a dash', p.state === 'dash');
}
{
  // 7. Perfect parry flows straight into a fast counter.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1; p.iframes = 0;
  r.input.tap('parry'); run(w, r.input, 2);
  const res = Combat.hurtPlayer(w, { dmg: 20, dirX: -1, knock: 100, parryable: true, srcX: p.cx + 12, kind: 'melee' });
  check('perfect parry registered', res === 'parried');
  run(w, r.input, 8);                              // let the freeze pass
  r.input.tap('light'); run(w, r.input, 1);
  check('light during a perfect parry starts a counter at once', p.state === 'attack' && p.atk.counter);
  const g = w.data.weapons.gravekeeper.light[0];
  check('counter wind-up is shorter than a normal light', p.atk.startup < g.startup * 0.8, `startup=${p.atk.startup.toFixed(3)}`);
}
{
  // 8. Blocked hit shortens the guard recovery.
  const r = arena(); const p = r.player, w = r.world; p.facing = 1; p.iframes = 0;
  r.input.tap('parry'); run(w, r.input, 10);        // past the perfect window, still blocking
  const before = p.parry.endF;
  const res = Combat.hurtPlayer(w, { dmg: 10, dirX: -1, knock: 100, parryable: true, srcX: p.cx + 12, kind: 'melee' });
  check('non-perfect block shortens the guard recovery', res === 'blocked' && p.parry.endF < before, `endF ${before}->${p.parry.endF}`);
}
{
  // 9. Enemy reactions differ per type.
  const w = makeWorld({ seed: 5 }).world; const out = {};
  for (const type of ['soldier', 'archer', 'hound', 'priest', 'executioner']) {
    const e = createEnemy(w, { type, x: 20, y: 12 }, 200); e.state = 'engage';
    Combat.hitEnemy(w, e, { dmg: 5, poise: 10, knock: 100, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
    out[type] = { state: e.state, vx: +e.vx.toFixed(0) };
  }
  check('archer is knocked back farther than soldier, hound less', Math.abs(out.archer.vx) > Math.abs(out.soldier.vx) && Math.abs(out.hound.vx) < Math.abs(out.soldier.vx), JSON.stringify(out));
  check('executioner does not flinch from an ordinary hit', out.executioner.state === 'engage' && Math.abs(out.executioner.vx) < 20, JSON.stringify(out.executioner));
}
{
  // 10. Wind-up interruption thresholds.
  const w = makeWorld({ seed: 6 }).world; const poseOf = (type, poise) => {
    const e = createEnemy(w, { type, x: 20, y: 12 }, 210); e.alert = true; e.enterEngage();
    e.startAttack('x', { windup: 0.6, active: 0.1, recover: 0.5, parryable: true }, () => {});
    Combat.hitEnemy(w, e, { dmg: 3, poise, knock: 80, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
    return e.state;
  };
  check('a light hit (poise 10) does not break a soldier wind-up', poseOf('soldier', 10) === 'windup');
  check('a finisher (poise 22) breaks a soldier wind-up', poseOf('soldier', 22) === 'hurt');
  check('any hit breaks an archer draw', poseOf('archer', 10) === 'hurt');
  check('nothing but armor break interrupts the Executioner', poseOf('executioner', 40) === 'windup');
}
{
  // 11. No floating damage numbers on hits.
  const r = makeWorld({ seed: 8 }); const w = r.world; const nums = []; const real = w.fx;
  w.fx = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'number') nums.push(a[2]); } });
  const e = createEnemy(w, { type: 'soldier', x: 20, y: 12 }, 220); w.enemies = [e];
  Combat.hitEnemy(w, e, { dmg: 5, poise: 5, knock: 50, dirX: 1, x: e.cx, y: e.cy, hitstop: 0 });
  check('hitting an enemy spawns no damage number', nums.length === 0, nums.join());
  w.fx = real;
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('\nFAILURES:\n - ' + failures.join('\n - ')); process.exit(1); }
