// THE STANDING MARSHAL - Winter Muster boss. Commander of the frozen army; still holding the order the king gave a hundred winters ago.
// Extends the shared Boss base. Three phases (66% / 33%). Difficulty comes from space and timing, not hit points.
//   HALBERD THRUST (GOLD, parry it) - long reach. SWEEP (RED, low and wide: jump it). STAND FAST (RED slam: ground waves + a short-armed hit).
//   HOLD THE LINE (RED): ranks of ice spikes erupt ahead of him, one after another. ADVANCE (RED): a full-arena CHARGE; it crashes into the
//   arena wall (long stagger = the big punish) and SHATTERS ice walls in its path (and loses poise doing it: bait him into your own wall).
// Phase 2 (66%): he steps off his post. Faster, chains thrust->sweep, FORM THE LINE raises ice walls that cut the arena up, the standard
//   drops cold snaps on its own. Phase 3 (33%): the order goes unspoken, the army answers: COLD VOLLEY (fan of shards, the middle one is
//   parryable), eight-rank spikes, walls that grow, faster charge, and a quicker cold snap.
import { approach, sign, clamp, rectsOverlap, TILE } from '../core/util.js';
import { Boss } from './boss.js';
import { Projectile, Zone } from './projectiles.js';
import { Combat } from './combat.js';
import { TT, THEME } from './collision.js';

const ICE = '#9ad8ff', ICE_HI = '#e6f6ff';

export class Marshal extends Boss {
  constructor(world, spawn, arena) { super(world, spawn, arena, 'marshal', world.data.marshal); this.kind = 'marshal'; }

  resetState() {
    this.clearWalls(true);
    super.resetState();
    this.walls = []; this.crashT = 0; this.p3Warn = 0; this.p3Pending = false; this.standardGlow = 0; this.runHit = false; this.freezeT = 0;
    this.facing = -1;
  }

  get speed() { return this.phase === 3 ? this.def.speedP3 : this.phase === 2 ? this.def.speedP2 : this.def.speed; }
  get recoverMul() { return this.phase === 3 ? 0.72 : this.phase === 2 ? 0.85 : 1; }
  get windMul() { return this.phase >= 2 ? (this.phase === 3 ? 0.8 : 0.88) : 1; }

  // -------------------------------------------------------------- ice walls (runtime solid tiles)
  clearWalls(silent) {
    const lv = this.world && this.world.level;
    if (!this.walls || !lv) { this.walls = []; return; }
    for (const wl of this.walls) this.removeWall(wl, silent);
    this.walls = [];
  }
  removeWall(wl, silent) {
    const tm = this.world.level.tm;
    for (let j = wl.ty; j < wl.ty + wl.h; j++) for (let i = wl.tx; i < wl.tx + wl.w; i++) tm.set(i, j, TT.EMPTY);
    if (!silent) {
      const w = this.world, cx = (wl.tx + wl.w / 2) * TILE, cy = (wl.ty + wl.h / 2) * TILE;
      w.fx.sparkBurst(cx, cy, 18, ICE, 130); w.fx.sparkBurst(cx, cy, 8, ICE_HI, 70); w.fx.dust(cx, (wl.ty + wl.h) * TILE, 6, 0); w.audio.play('armorBreak', { vol: 0.5 });
    }
  }
  floorRowAt(px) {
    const tm = this.world.level.tm, tx = Math.floor(px / TILE);
    for (let j = Math.floor(this.y / TILE) - 1; j < tm.h; j++) if (tm.solidAt(tx, j)) return j;
    return -1;
  }
  raiseWall(cx, wTiles, hTiles) {
    const w = this.world, tm = w.level.tm, a = this.def.attacks.wall;
    const lo = Math.ceil(this.arena[0] / TILE) + 1, hi = Math.floor(this.arena[1] / TILE) - 1 - wTiles;
    const tx = clamp(Math.floor(cx / TILE - wTiles / 2), lo, hi), fr = this.floorRowAt(tx * TILE + 4);
    if (fr < 0) return null;
    const ty = fr - hTiles, box = { x: tx * TILE, y: ty * TILE, w: wTiles * TILE, h: hTiles * TILE };
    const pad = (r) => ({ x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 });
    if (rectsOverlap(box, pad(w.player.hurtbox())) || rectsOverlap(box, pad(this.hurtbox()))) return null;   // never entomb anyone
    for (const o of this.walls) if (Math.abs(o.tx - tx) < wTiles + 2) return null;
    for (let j = ty; j < ty + hTiles; j++) for (let i = tx; i < tx + wTiles; i++) tm.set(i, j, TT.SOLID, THEME.rime);
    const wl = { tx, ty, w: wTiles, h: hTiles, t: 0, life: a.life };
    this.walls.push(wl);
    w.fx.sparkBurst(box.x + box.w / 2, box.y + box.h, 16, ICE, 120); w.camera.addTrauma(0.25); w.audio.play('pillar', { vol: 0.6 });
    return wl;
  }
  wallAtPx(px, py) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); return this.walls.find((o) => tx >= o.tx && tx < o.tx + o.w && ty >= o.ty && ty < o.ty + o.h) || null; }
  breakWall(wl, poiseHit) {
    const i = this.walls.indexOf(wl); if (i < 0) return;
    this.walls.splice(i, 1); this.removeWall(wl, false);
    if (poiseHit) { this.poiseDamage(poiseHit); if (this.poiseBroken) { this.poiseBroken = false; this.world.fx.number(this.cx, this.y - 30, 'HIS OWN ICE', ICE_HI); this.stagger(); } }
  }

  stagger(dirX = 0, knock = 40) { this.crashT = 0; super.stagger(dirX, knock); }

  // -------------------------------------------------------------- phases
  onHit(h, info) {
    if (info.armorBroke || this.poiseBroken) { this.poiseBroken = false; return this.stagger(h.dirX, 40); }
    this.bellGlow = Math.max(this.bellGlow, 0.15);
    if (this.phase === 1 && this.hp <= this.maxHp * this.def.phase2At) this.beginPhase2();
    else if (this.phase === 2 && this.hp <= this.maxHp * this.def.phase3At) this.beginPhase3();
  }
  die(h) {
    if (!this.alive || this.state === 'dying') return;
    if (this.phase === 1) { this.hp = this.maxHp * this.def.phase2At; this.beginPhase2(); return; }
    if (this.phase === 2) { this.hp = this.maxHp * this.def.phase3At; this.beginPhase3(); return; }
    const w = this.world;
    this.cancelAttack(); this.move = null; this.queued = []; this.clearWalls(false);
    this.state = 'dying'; this.stateT = 0; this.hp = 0; this.dyingT = 0; this.vx = 0;
    w.hitstop(0.5); w.camera.addTrauma(1);
    w.audio.play('bossDying'); w.fx.screenFlash('#e6f6ff', 0.5, 0.4); w.fx.sparkBurst(this.cx, this.cy, 44, ICE, 170);
    w.clearHostiles(this); w.emit('bossDying');
  }
  enterPhase(n) {
    const w = this.world;
    this.phase = n; this.cancelAttack(); this.move = null; this.queued = []; this.chain = null;
    this.state = 'phase'; this.stateT = 0; this.vx = 0; this.poise = this.maxPoise; this.crashT = 0;
    this.tollT = n === 2 ? this.def.p2.tollInterval : 999; this.p3Warn = 0; this.p3Pending = false; this.p3T = this.def.p3.tollInterval;
    w.clearHostiles(this);
    w.audio.play('bossPhase'); w.camera.addTrauma(1); w.fx.screenFlash(n === 2 ? '#9ad8ff' : '#e6f6ff', 0.45, 0.3); w.hitstop(0.12);
    w.fx.ring(this.cx, this.y + 30, n === 2 ? 70 : 96, ICE); w.fx.sparkBurst(this.cx, this.y + 14, 34, ICE, 160);
  }
  beginPhase2() { this.enterPhase(2); this.world.emit('bossPhase2'); }
  beginPhase3() { this.enterPhase(3); this.world.emit('bossPhase3'); }

  updateDying(dt) {
    const w = this.world;
    this.dyingT += dt; this.vx = 0;
    if (Math.floor(this.dyingT * 8) !== Math.floor((this.dyingT - dt) * 8)) {
      w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 30, this.y + 6 + w.rng() * 60, 4, w.rng() < 0.5 ? ICE : ICE_HI, 120);
      if (w.rng() < 0.35) { w.camera.addTrauma(0.3); w.audio.play('armorBreak', { vol: 0.3 }); }
    }
    if (this.dyingT >= 4.4) {
      this.alive = false; this.state = 'dead'; this.deadT = 0; w.kills++;
      w.fx.screenFlash('#e6f6ff', 0.5, 0.5); w.fx.sparkBurst(this.cx, this.cy, 34, ICE_HI, 150);
      w.emit('bossDefeated');
    }
  }

  // -------------------------------------------------------------- brain
  think(dt) {
    // ice walls age out
    for (let i = this.walls.length - 1; i >= 0; i--) { const wl = this.walls[i]; wl.t += dt; if (wl.t >= wl.life) { this.walls.splice(i, 1); this.removeWall(wl, false); } }
    this.standardGlow = Math.max(0, this.standardGlow - dt * 1.5);
    if (this.state === 'stagger' && this.crashT > 0) {   // a charge that hit the arena wall: a longer, honest punish window
      this.vx = approach(this.vx, 0, 500 * dt);
      if (this.stateT >= this.crashT) { this.crashT = 0; this.enterEngage(); }
      return;
    }
    if (this.state === 'dying' || this.state === 'dead') { if (this.walls.length) this.clearWalls(false); }
    // phase 3: the standard drops cold snaps by itself (phase 2 uses the base class timer)
    const live = this.phase === 3 && this.active && this.alive && !this.move && this.state === 'engage' && this.world.player.alive;
    if (live) {
      this.p3T -= dt;
      if (this.p3T <= 0 && this.p3Warn <= 0 && !this.p3Pending) { this.p3Pending = true; this.p3Warn = 0.9; this.world.audio.play('bellWarn'); this.warnT = 0.9; }
      if (this.p3Pending) { this.p3Warn -= dt; if (this.p3Warn <= 0) { this.p3Pending = false; this.p3T = this.def.p3.tollInterval; this.ambientToll(); } }
    }
    // blocked by his own ice for a while: he cuts through it
    if (this.state === 'engage' && !this.move && this.walls.length && this.atkCd > 0) {
      const wl = this.wallAtPx(this.cx + this.facing * (this.w / 2 + 6), this.y + this.h - 8);
      if (wl) { this.wallBlockT = (this.wallBlockT || 0) + dt; if (this.wallBlockT > 0.9) { this.wallBlockT = 0; this.breakWall(wl, 0); this.world.camera.addTrauma(0.25); } } else this.wallBlockT = 0;
    }
    super.think(dt);
  }

  pickMove(dist) {
    const w = this.world, a = this.def.attacks, P = this.phase;
    let t;
    if (dist < a.slam.range + 14) t = { thrust: 3.2, slam: 2, sweep: 2, ranks: 0.6 };
    else if (dist < a.sweep.range + 12) t = { thrust: 2.6, sweep: 3, slam: 1.2, ranks: 1, charge: 0.6 };
    else if (dist < a.thrust.range + 8) t = { thrust: 3.5, ranks: 1.5, charge: 1.4, sweep: 0.8 };
    else t = { charge: 3, ranks: 2.6, wall: 0, volley: 0 };
    if (P >= 2) { t.wall = this.walls.length < 2 ? (dist > 80 ? 2 : 1.1) : 0; if (dist > a.thrust.range + 8) t.wall = this.walls.length < 2 ? 1.6 : 0; }
    if (P >= 3) { t.volley = dist > 70 ? 2.6 : 1.1; t.charge = (t.charge || 0) * 1.2; }
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    if (sum <= 0) return 'ranks';
    let r = w.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'thrust';
  }

  beginMove(name) {
    const w = this.world, d = this.def.attacks, mul = this.windMul;
    this.lastMove = name;
    if (name === 'thrust') {
      this.startAttack('thrust', d.thrust, function () { w.camera.addTrauma(0.35); w.audio.play('bossSlam', { vol: 0.6 }); w.fx.sparkBurst(this.cx + this.facing * (d.thrust.reach - 8), this.cy - 2, 8, ICE_HI, 110); });
      this.atk.def = { ...d.thrust, windup: d.thrust.windup * mul, recover: d.thrust.recover * this.recoverMul };
    } else if (name === 'sweep') {
      this.startAttack('sweep', d.sweep, function () { w.camera.addTrauma(0.45); w.audio.play('bossSlam', { vol: 0.6 }); w.fx.dust(this.cx + this.facing * 44, this.y + this.h, 8, this.facing); w.fx.sparkBurst(this.cx + this.facing * 60, this.y + this.h - 8, 8, ICE, 110); });
      this.atk.def = { ...d.sweep, windup: d.sweep.windup * mul, recover: d.sweep.recover * this.recoverMul };
    } else if (name === 'slam') {
      this.startAttack('slam', d.slam, function () { this.slamImpact(); });
      this.atk.def = { ...d.slam, windup: d.slam.windup * mul, recover: d.slam.recover * this.recoverMul };
    } else {
      this.move = { name, phase: 'windup', t: 0, tellDone: false, dist: 0 };
      this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
      w.audio.play('bossWindup');
    }
  }

  slamImpact() {
    const w = this.world, a = this.def.attacks.slam, f = this.facing, feet = this.y + this.h, x = this.cx + f * a.reach * 0.6;
    w.camera.addTrauma(0.8); w.audio.play('bossSlam'); w.fx.dust(x, feet, 12, f); w.fx.slamImpact(x, feet); w.fx.sparkBurst(x, feet - 4, 14, ICE, 130);
    this.spawnWave(f, a.waveSpeed, a.waveDmg, a.waveH);
    if (this.phase >= 2) this.spawnWave(-f, a.waveSpeed * 0.9, a.waveDmg, a.waveH);
    if (this.phase >= 3) this.queued.push({ t: 0.5, fn() { this.spawnWave(f, a.waveSpeed * 1.1, a.waveDmg, a.waveH); this.spawnWave(-f, a.waveSpeed, a.waveDmg, a.waveH); w.audio.play('bossSlam', { vol: 0.55 }); w.camera.addTrauma(0.4); } });
    // the slam shatters any ice wall near the point of impact
    for (const wl of [...this.walls]) if (Math.abs((wl.tx + wl.w / 2) * TILE - x) < 70) this.breakWall(wl, 0);
  }
  spawnWave(dir, speed, dmg, h) {
    this.world.projectiles.push(new Projectile({ kind: 'wave', team: 'enemy', x: this.cx + dir * 22 - 8, y: this.y + this.h - h, w: 16, h, vx: dir * speed, vy: 0, dmg, knock: 190, life: 3.2, parryable: false, owner: this }));
  }

  endMove(bonus = 0) {
    this.move = null; this.tell = null; this.tellOn = false; this.state = 'engage'; this.stateT = 0;
    this.atkCd = (this.phase >= 2 ? 0.34 : 0.8) + this.world.rng() * 0.4 + bonus;
  }
  endAttack(cd) {
    const name = this.atk?.name;
    super.endAttack(cd);
    this.atkCd = (this.phase >= 2 ? 0.3 : 0.7) + this.world.rng() * 0.4;
    const p = this.phase === 3 ? this.def.p3.comboChance : this.phase === 2 ? this.def.p2.comboChance : 0;
    if (p && this.world.rng() < p) {
      const dist = Math.abs(this.world.player.cx - this.cx);
      if (name === 'thrust' && dist < this.def.attacks.sweep.range + 10) { this.chain = 'sweep'; this.atkCd = 0.1; }
      else if (name === 'sweep' && this.phase === 3) { this.chain = dist < 70 ? 'slam' : 'thrust'; this.atkCd = 0.1; }
    }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move, mul = this.windMul, lead = 0.4;
    m.t += dt;
    const a = d[m.name];
    if (m.phase === 'windup') {
      this.faceTo(p.cx); this.standardGlow = Math.min(1, m.t / (a.windup * mul)); this.bellGlow = this.standardGlow;
      const wt = a.windup * mul;
      if (!m.tellDone && m.t >= wt - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
      if (m.t >= wt) {
        m.phase = m.name === 'charge' ? 'run' : 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
        w.audio.play('bossSlam'); w.camera.addTrauma(0.6);
        if (m.name === 'ranks') this.castRanks(a);
        else if (m.name === 'wall') this.castWalls(a);
        else if (m.name === 'volley') this.castVolley(a);
        else if (m.name === 'charge') { this.runHit = false; w.audio.play('bossLeap'); w.fx.dust(this.cx, this.y + this.h, 10, -this.facing); }
      }
    } else if (m.phase === 'run') {
      const sp = a.speed * (this.phase === 3 ? 1.12 : 1);
      this.vx = this.facing * sp; m.dist += Math.abs(this.vx) * dt;
      if (Math.floor(m.t * 14) !== Math.floor((m.t - dt) * 14)) w.fx.dust(this.cx - this.facing * 12, this.y + this.h, 2, -this.facing);
      if (!this.runHit && p.alive) {
        const front = this.facing > 0 ? this.x + this.w - 4 : this.x - a.reach + 4;
        const box = { x: front, y: this.y + 12, w: a.reach, h: a.h };
        if (rectsOverlap(box, p.hurtbox())) {
          const r = Combat.hurtPlayer(w, { dmg: a.dmg, dirX: this.facing, knock: a.knock, parryable: false, srcX: box.x + box.w / 2, srcY: box.y + box.h / 2, src: this, kind: 'melee' });
          if (r !== 'dodged' && r !== 'none') this.runHit = true;
        }
      }
      const frontX = this.cx + this.facing * (this.w / 2 + 6), tm = w.level.tm;
      if (tm.solidAtPx(frontX, this.y + this.h - 8) || tm.solidAtPx(frontX, this.y + 8)) {
        const wl = this.wallAtPx(frontX, this.y + this.h - 8) || this.wallAtPx(frontX, this.y + 8);
        if (wl) {   // through his own ice: it shatters, he loses momentum and poise
          this.breakWall(wl, 38); this.vx *= 0.55; w.camera.addTrauma(0.5);
          if (this.state === 'stagger') { this.move = null; return; }
        } else { this.crash(a); return; }
      }
      if (m.dist >= a.maxDist) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
    } else if (m.phase === 'active') {
      if (m.t >= 0.28) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
    } else {
      this.vx = approach(this.vx, 0, 650 * dt); this.standardGlow = Math.max(0, this.standardGlow - dt);
      if (m.t >= a.recover * this.recoverMul) this.endMove();
    }
  }

  /** The charge hit the arena wall: wide shockwave of falling ice, then a long stagger (the biggest punish window in the fight). */
  crash(a) {
    const w = this.world, f = this.facing;
    w.camera.addTrauma(1); w.audio.play('bossSlam'); w.audio.play('armorBreak', { vol: 0.6 });
    w.fx.dust(this.cx + f * 18, this.y + this.h, 14, f); w.fx.sparkBurst(this.cx + f * 20, this.cy - 10, 26, ICE, 160); w.fx.slamImpact(this.cx + f * 14, this.y + this.h);
    const p = w.player;
    if (p.alive) {   // icicles shaken from the wall rain on the spot he hit, not on the player: a punish he can't punish back
      const fl = this.y + this.h, edge = this.cx + f * 70;
      for (let i = 0; i < 2; i++) w.zones.push(new Zone({ x: edge - f * i * 48 - 11, y: fl - 54, w: 22, h: 54, delay: 0.9 + i * 0.25, active: 0.2, dmg: 14, knock: 160, shape: 'pillar', fxColor: 'ivory', owner: this }));
    }
    this.cancelAttack(); this.move = null; this.queued = [];
    this.stagger();
    this.crashT = a.crash; this.vx = -f * 60;
  }

  castRanks(a) {
    const w = this.world, f = this.facing, feet = this.y + this.h, n = this.phase === 3 ? a.countP3 : this.phase === 2 ? a.countP2 : a.count;
    const lo = this.arena[0] + 14, hi = this.arena[1] - 14;
    for (let i = 0; i < n; i++) {
      const cx = this.cx + f * (a.first + i * a.spacing);
      if (cx < lo || cx > hi) break;
      w.zones.push(new Zone({ x: cx - a.w / 2, y: feet - a.h, w: a.w, h: a.h, delay: a.delay + i * a.step, active: 0.24, dmg: a.dmg, knock: 190, shape: 'pillar', fxColor: 'ivory', owner: this }));
    }
    w.fx.sparkBurst(this.cx + f * 30, feet - 6, 12, ICE, 110);
  }
  castWalls(a) {
    const w = this.world, p = w.player, feet = this.y + this.h, hT = this.phase === 3 ? a.h : Math.max(2, a.h - 1);
    const xs = [p.cx - a.gap, p.cx + a.gap];
    if (this.walls.length >= 2) this.breakWall(this.walls[0], 0);
    for (const x of xs) {
      const lo = this.arena[0] + 30, hi = this.arena[1] - 30, cx = clamp(x, lo, hi);
      w.zones.push(new Zone({ x: cx - a.w * TILE / 2, y: feet - hT * TILE, w: a.w * TILE, h: hT * TILE, delay: a.delay, active: 0.2, dmg: a.dmg, knock: 170, shape: 'pillar', fxColor: 'ivory', owner: this }));
      this.queued.push({ t: a.delay + 0.03, fn() { this.raiseWall(cx, a.w, hT); } });
    }
    w.fx.ring(this.cx, this.y + this.h - 4, 54, ICE);
  }
  castVolley(a) {
    const w = this.world, p = w.player, f = this.facing, n = a.count;
    const sx = this.cx + f * 26, sy = this.y + 22, base = Math.atan2(p.cy - sy, (p.cx - sx) || f), mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const ang = base + (i - mid) * (a.spread / mid), sp = a.speed * (i === mid ? 1.1 : 1);
      w.projectiles.push(new Projectile({ kind: 'iceK', team: 'enemy', x: sx - 4, y: sy - 4, w: 8, h: 8, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: a.dmg, knock: 110, life: a.life, parryable: i === mid, owner: this }));
    }
    w.fx.sparkBurst(sx, sy, 12, ICE_HI, 120);
  }
  /** The standard drops a cold snap on its own: spikes around the player, widening in phase 3 (telegraphed by a bell-warning first). */
  ambientToll() {
    const w = this.world, p = w.player, feet = this.y + this.h, n = this.phase === 3 ? 5 : 3, step = this.phase === 3 ? 56 : 62, dmg = this.def.p2.tollDmg + (this.phase === 3 ? 2 : 0);
    w.audio.play('bossSlam', { vol: 0.7 }); w.camera.addTrauma(0.5); w.fx.ring(this.cx, this.y + 30, 50, ICE);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * step, cx = clamp(p.cx + o, this.arena[0] + 14, this.arena[1] - 14);
      w.zones.push(new Zone({ x: cx - 12, y: feet - 54, w: 24, h: 54, delay: 0.75 + Math.abs(o) / step * 0.14, active: 0.22, dmg, knock: 170, shape: 'pillar', fxColor: 'ivory', owner: this }));
    }
  }
}
void sign;
