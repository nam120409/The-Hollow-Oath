// THE BELLKEEPER - first boss.
// Phase 1: Heavy Overhead (parryable), Iron Slam (leap, dodge), Bell Shockwave (jump/dash the wave), Resonance (sound rings).
// Phase 2 (below 50% HP): the bell cracks. Faster, attacks chain, and the cracked bell tolls on its own,
//   sending ground waves in BOTH directions every few seconds. Parrying builds poise damage -> stagger -> free hits.
import { approach, sign, clamp, TILE } from '../core/util.js';
import { Enemy } from './enemies.js';
import { Projectile, Zone } from './projectiles.js';
import { Combat } from './combat.js';

export class Boss extends Enemy {
  constructor(world, spawn, arena) {
    super(world, 'boss', spawn, 0, world.data.boss);
    this.arena = arena; // [minPx, maxPx]
    this.isBoss = true;
  }

  resetState() {
    super.resetState();
    this.phase = 1; this.active = false; this.state = 'dormant'; this.move = null;
    this.lastMove = null; this.atkCd = 1.0; this.tollT = 99; this.warnT = 0; this.dyingT = 0;
    this.facing = -1; this.queued = []; this.chain = null; this.ringT = 0; this.roar = 0;
    this.hidden = false; this.bellGlow = 0; this.bellSwing = 0; this.lines = [];
  }

  targetable() { return this.alive && this.active && this.state !== 'phase' && this.state !== 'dying' && this.state !== 'intro'; }

  startFight() {
    if (this.active || this.state !== 'dormant') return;
    this.state = 'intro'; this.stateT = 0;
    this.world.audio.play('bossRoar');
    this.world.emit('bossIntro');
  }

  get speed() { return this.phase === 2 ? this.def.speedP2 : this.def.speed; }
  get recoverMul() { return this.phase === 2 ? 0.8 : 1; }

  // -------------------------------------------------------------- damage hooks
  onHit(h, info) {
    if (info.armorBroke || this.poiseBroken) { this.poiseBroken = false; return this.stagger(h.dirX, 40); }
    // boss never flinches; heavy poise only
    this.bellGlow = Math.max(this.bellGlow, 0.15);
    if (this.phase === 1 && this.hp <= this.maxHp * this.def.phase2At) this.beginPhase2();
  }
  die(h) {
    if (!this.alive || this.state === 'dying') return;
    if (this.phase === 1) { this.hp = this.maxHp * this.def.phase2At; this.beginPhase2(); return; }
    const w = this.world;
    this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'dying'; this.stateT = 0; this.hp = 0; this.dyingT = 0; this.vx = 0;
    w.hitstop(0.5); w.camera.addTrauma(1);
    w.audio.play('bossDying'); w.fx.screenFlash('#fff1b0', 0.7, 0.4);
    w.clearHostiles(this);
    w.emit('bossDying');
  }
  stagger(dirX = 0, knock = 40) {
    this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'stagger'; this.stateT = 0; this.poise = this.maxPoise; this.poiseBroken = false;
    this.vx = 0;
    this.world.audio.play('bossStagger'); this.world.fx.staggerStars(this);
    this.world.fx.number(this.cx, this.y - 10, 'STAGGER', '#ffd75a');
    this.world.camera.addTrauma(0.5);
  }
  onParried() {
    this.poiseDamage(this.def.parryPoise);
    this.vx = 0;
    this.world.fx.hitSpark(this.cx, this.cy, -this.facing, 1, '#ffd75a');
    if (this.poiseBroken) { this.poiseBroken = false; this.stagger(); return; }
    // interrupted: short recoil where he is open to a counter
    this.cancelAttack(); this.move = null;
    this.state = 'recover'; this.stateT = 0;
    this.atk = { name: 'parried', def: { recover: 0.8 }, phase: 'recover', t: 0 };
    this.world.audio.play('bossRecoil');
  }
  onBlocked() { this.poiseDamage(10); }

  beginPhase2() {
    const w = this.world;
    this.phase = 2; this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'phase'; this.stateT = 0; this.vx = 0;
    this.poise = this.maxPoise; this.tollT = this.def.p2.tollInterval;
    w.clearHostiles(this);
    w.audio.play('bossPhase'); w.camera.addTrauma(1); w.fx.screenFlash('#ffd75a', 0.6, 0.3);
    w.fx.sparkBurst(this.cx, this.y + 14, 40, '#ffd75a', 160);
    w.emit('bossPhase2');
  }

  // -------------------------------------------------------------- brain
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    this.bellGlow = Math.max(0, this.bellGlow - dt * 2);
    this.warnT = Math.max(0, this.warnT - dt);
    switch (this.state) {
      case 'dormant': this.vx = 0; return;
      case 'intro':
        this.faceTo(p.cx); this.roar = Math.min(1, this.stateT / 1.0);
        if (this.stateT > 1.2 && !this._rung) { this._rung = true; w.audio.play('bellToll'); w.camera.addTrauma(0.7); w.fx.ring(this.cx, this.y + 20, 60, '#ffd75a'); }
        if (this.stateT >= 2.6) { this._rung = false; this.active = true; this.enterEngage(); this.atkCd = 0.6; w.emit('bossFight'); }
        return;
      case 'phase':
        this.vx = 0; this.bellGlow = 1;
        if (Math.floor(this.stateT * 8) !== Math.floor((this.stateT - dt) * 8)) w.fx.sparkBurst(this.cx, this.y + 14, 3, '#ffd75a', 90);
        if (this.stateT >= 2.4) { this.enterEngage(); this.atkCd = 0.4; }
        return;
      case 'dying': return this.updateDying(dt);
      case 'stagger':
        this.vx = approach(this.vx, 0, 500 * dt);
        if (this.stateT >= d.staggerTime) this.enterEngage();
        return;
      case 'dead': return;
    }
    if (!p.alive) { this.vx = approach(this.vx, 0, 500 * dt); return; }

    // phase 2: the cracked bell tolls on its own
    if (this.phase === 2 && this.state !== 'recover') {
      this.tollT -= dt;
      if (this.tollT <= 0 && this.warnT <= 0 && !this.pendingToll) { this.pendingToll = true; this.warnT = 1.0; w.audio.play('bellWarn'); }
      if (this.pendingToll && this.warnT <= 0) { this.pendingToll = false; this.tollT = d.p2.tollInterval; this.ambientToll(); }
    }
    // delayed spawns scheduled by moves (second shockwave)
    for (let i = this.queued.length - 1; i >= 0; i--) {
      this.queued[i].t -= dt;
      if (this.queued[i].t <= 0) { this.queued[i].fn.call(this); this.queued.splice(i, 1); }
    }

    if (this.move) { this.updateMove(dt); return; }
    if (this.inAttack()) { this.updateAttack(dt); return; }

    // engage: walk toward the player and pick moves
    this.faceTo(p.cx);
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    if (this.atkCd > 0) {
      if (dist > 46) this.walk(dir, this.speed, dt); else this.vx = approach(this.vx, 0, 700 * dt);
      return;
    }
    const name = this.chain || this.pickMove(dist);
    this.chain = null;
    if (name === 'overhead' && dist > d.attacks.overhead.range + 6) { this.walk(dir, this.speed * 1.3, dt); return; }
    this.beginMove(name);
  }

  pickMove(dist) {
    const w = this.world;
    let table;
    if (dist < 70) table = { overhead: 4, slam: 1.5, toll: 1.2, resonance: 1 };
    else if (dist < 150) table = { overhead: 1.2, slam: 3, toll: 2, resonance: 2 };
    else table = { toll: 3, resonance: 2.5, slam: 2.5 };
    if (this.lastMove) table[this.lastMove] = 0; // never repeat the last move
    let sum = 0; for (const k in table) sum += table[k];
    let r = w.rng() * sum;
    for (const k in table) { r -= table[k]; if (r <= 0) return k; }
    return 'overhead';
  }

  beginMove(name) {
    const w = this.world, d = this.def.attacks;
    this.lastMove = name;
    switch (name) {
      case 'overhead':
        this.startAttack('overhead', d.overhead, function () { w.camera.addTrauma(0.5); w.fx.dust(this.cx + this.facing * 24, this.y + this.h, 8, this.facing); w.audio.play('bossSlam'); });
        this.atk.def = { ...d.overhead, windup: d.overhead.windup * (this.phase === 2 ? 0.85 : 1), recover: d.overhead.recover * this.recoverMul };
        this.tell = 'parry';
        break;
      case 'slam':
        this.move = { name, phase: 'windup', t: 0, tx: 0, tellDone: false };
        this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
        w.audio.play('windup', { vol: 0.6 });
        break;
      case 'toll':
        this.move = { name, phase: 'windup', t: 0, tellDone: false };
        this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
        w.audio.play('bossWindup');
        break;
      case 'resonance':
        this.move = { name, phase: 'windup', t: 0, tellDone: false };
        this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
        w.audio.play('bossWindup');
        break;
    }
  }

  endMove(recoverBonus = 0) {
    this.move = null; this.tell = null; this.tellOn = false;
    this.state = 'engage'; this.stateT = 0;
    this.atkCd = (this.phase === 2 ? 0.35 : 0.8) + this.world.rng() * 0.4 + recoverBonus;
  }

  /** Override: after overhead ends, maybe chain in phase 2. */
  endAttack(cd) {
    const name = this.atk?.name;
    super.endAttack(cd);
    this.atkCd = (this.phase === 2 ? 0.3 : 0.7) + this.world.rng() * 0.4;
    if (this.phase === 2 && name === 'overhead' && this.world.rng() < this.def.p2.comboChance) { this.chain = 'slam'; this.atkCd = 0.1; }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move;
    m.t += dt;
    const mulW = this.phase === 2 ? 0.85 : 1;
    const lead = 0.4;
    if (m.name === 'slam') {
      const a = d.slam;
      if (m.phase === 'windup') {
        this.faceTo(p.cx);
        if (!m.tellDone && m.t >= a.windup * mulW - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= a.windup * mulW) {
          m.phase = 'air'; m.t = 0; this.state = 'attack'; this.tellOn = false;
          const dx = p.cx - this.cx;
          const airTime = 0.62;
          this.vy = -330; this.vx = clamp(dx / airTime, -a.jumpSpeed * 1.4, a.jumpSpeed * 1.4);
          this.grounded = false;
          w.audio.play('bossLeap'); w.fx.dust(this.cx, this.y + this.h, 8, 0);
        }
      } else if (m.phase === 'air') {
        if (m.t > 0.1 && this.grounded) {
          m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.vx = 0; this.tell = null;
          this.impact(a);
        }
      } else if (m.phase === 'recover') {
        this.vx = approach(this.vx, 0, 700 * dt);
        if (m.t >= a.recover * this.recoverMul) this.endMove();
      }
    } else if (m.name === 'toll') {
      const a = d.toll;
      if (m.phase === 'windup') {
        this.faceTo(p.cx); this.bellGlow = Math.min(1, m.t / (a.windup * mulW)); this.bellSwing = -m.t * 4;
        if (!m.tellDone && m.t >= a.windup * mulW - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= a.windup * mulW) {
          m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
          w.audio.play('bellToll'); w.camera.addTrauma(0.8); w.fx.ring(this.cx, this.y + 18, 50, '#ffd75a'); this.bellGlow = 1;
          const n = this.phase === 2 ? a.waveCountP2 : a.waveCount;
          const dir = this.facing;
          this.spawnWave(dir, a.waveSpeed, a.dmg, a.waveH);
          if (n > 1) this.queued.push({ t: 0.5, fn() { this.spawnWave(dir, a.waveSpeed * 1.1, a.dmg, a.waveH); w.audio.play('bellToll', { vol: 0.7 }); w.camera.addTrauma(0.5); } });
          if (this.phase === 2) this.spawnWave(-dir, a.waveSpeed * 0.9, a.dmg, a.waveH);
        }
      } else if (m.phase === 'active') {
        if (m.t >= a.active) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
      } else {
        this.bellGlow = Math.max(0, this.bellGlow - dt);
        if (m.t >= a.recover * this.recoverMul) this.endMove();
      }
    } else if (m.name === 'resonance') {
      const a = d.resonance;
      if (m.phase === 'windup') {
        this.faceTo(p.cx); this.bellGlow = Math.min(1, m.t / (a.windup * mulW));
        if (!m.tellDone && m.t >= a.windup * mulW - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= a.windup * mulW) {
          m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
          w.audio.play('bellToll', { vol: 0.8 }); w.camera.addTrauma(0.5);
          this.castResonance(a);
        }
      } else if (m.phase === 'active') {
        if (m.t >= 0.25) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
      } else {
        this.bellGlow = Math.max(0, this.bellGlow - dt * 0.7);
        if (m.t >= a.recover * this.recoverMul) this.endMove();
      }
    }
  }

  impact(a) {
    const w = this.world, feet = this.y + this.h;
    w.camera.addTrauma(0.9); w.audio.play('bossSlam'); w.fx.dust(this.cx, feet, 14, 0); w.fx.ring(this.cx, feet - 4, 34, '#cfcbd8');
    w.zones.push(new Zone({ x: this.cx - a.radius, y: feet - 36, w: a.radius * 2, h: 36, delay: 0, active: 0.14, dmg: a.dmg, knock: a.knock, shape: 'impact', owner: this }));
    this.spawnWave(1, a.waveSpeed, a.waveDmg, 10); this.spawnWave(-1, a.waveSpeed, a.waveDmg, 10);
  }

  spawnWave(dir, speed, dmg, h) {
    const w = this.world;
    w.projectiles.push(new Projectile({
      kind: 'wave', team: 'enemy', x: this.cx + dir * 18 - 8, y: this.y + this.h - h, w: 16, h, vx: dir * speed, vy: 0,
      dmg, knock: 180, life: 3.2, parryable: false, owner: this,
    }));
  }

  castResonance(a) {
    const w = this.world, p = w.player;
    const n = this.phase === 2 ? a.countP2 : a.count;
    const delay = this.phase === 2 ? a.delayP2 : a.delay;
    const feet = this.y + this.h;
    const lo = this.arena[0] + 14, hi = this.arena[1] - 14;
    const xs = [p.cx];
    for (let i = 1; i < n; i++) xs.push(p.cx + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * a.spread);
    xs.forEach((x, i) => {
      const cx = clamp(x, lo, hi);
      w.zones.push(new Zone({ x: cx - a.radius, y: feet - 40, w: a.radius * 2, h: 40, delay: delay + i * 0.16, dmg: a.dmg, knock: 200, shape: 'ring', owner: this }));
    });
  }

  ambientToll() {
    const w = this.world, a = this.def.p2;
    w.audio.play('bellToll'); w.camera.addTrauma(0.7); w.fx.ring(this.cx, this.y + 18, 54, '#ffd75a'); this.bellGlow = 1;
    this.spawnWave(1, 125, a.tollDmg, 12); this.spawnWave(-1, 125, a.tollDmg, 12);
  }

  updateDying(dt) {
    const w = this.world;
    this.dyingT += dt;
    this.vx = 0;
    if (Math.floor(this.dyingT * 6) !== Math.floor((this.dyingT - dt) * 6)) {
      w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 20, this.y + 10 + w.rng() * 30, 4, '#ffd75a', 120);
      if (w.rng() < 0.4) w.camera.addTrauma(0.35);
    }
    for (const t of [0.9, 2.0, 3.0]) if (this.dyingT >= t && (this._tolls || 0) < (t === 0.9 ? 1 : t === 2.0 ? 2 : 3)) { this._tolls = (this._tolls || 0) + 1; w.audio.play('bellToll', { vol: 0.9 - this._tolls * 0.15 }); w.fx.ring(this.cx, this.y + 20, 40 + this._tolls * 16, '#ffd75a'); w.camera.addTrauma(0.6); }
    if (this.dyingT >= 3.8) {
      this.alive = false; this.state = 'dead'; this.deadT = 0; this.world.kills++;
      w.fx.screenFlash('#fff1b0', 0.6, 0.5); w.fx.sparkBurst(this.cx, this.cy, 50, '#ffd75a', 180);
      w.emit('bossDefeated');
    }
  }
}

export const BOSS_TILE = TILE;
void Combat;
