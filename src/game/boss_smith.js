// THE CROWNSMITH - Foundry boss. He cast the Seven Crowns and the chains of the Oath. Extends the shared Boss base.
// Phase 1: Hammer (long, parryable GOLD), Furnace Rush (RED charge - dodge through it), Quench (two ground-fire waves - jump them), Cinder Rain (molten drops under you).
// Phase 2 (below 50%): the apron burns off. Faster, the hammer chains into a rush, cinder rain widens, and the forge itself spits embers every few seconds.
import { approach, sign, clamp } from '../core/util.js';
import { Boss } from './boss.js';
import { Projectile, Zone } from './projectiles.js';

const EMBER = '#ff7a2a';

export class Crownsmith extends Boss {
  constructor(world, spawn, arena) { super(world, spawn, arena, 'smith', world.data.smith); this.kind = 'smith'; }

  beginPhase2() {
    const w = this.world;
    this.phase = 2; this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'phase'; this.stateT = 0; this.vx = 0; this.poise = this.maxPoise; this.tollT = this.def.p2.tollInterval;
    w.clearHostiles(this);
    w.audio.play('bossPhase'); w.camera.addTrauma(1); w.fx.screenFlash('#ff9a3a', 0.45, 0.3); w.hitstop(0.12);
    w.fx.ring(this.cx, this.y + 24, 70, EMBER); w.fx.sparkBurst(this.cx, this.y + 14, 34, EMBER, 160);
    w.emit('bossPhase2');
  }
  die(h) {
    if (!this.alive || this.state === 'dying') return;
    if (this.phase === 1) { this.hp = this.maxHp * this.def.phase2At; this.beginPhase2(); return; }
    const w = this.world;
    this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'dying'; this.stateT = 0; this.hp = 0; this.dyingT = 0; this.vx = 0;
    w.hitstop(0.5); w.camera.addTrauma(1);
    w.audio.play('bossDying'); w.fx.screenFlash('#ffcf7a', 0.5, 0.35); w.fx.sparkBurst(this.cx, this.cy, 40, EMBER, 170);
    w.clearHostiles(this); w.emit('bossDying');
  }
  updateDying(dt) {
    const w = this.world;
    this.dyingT += dt; this.vx = 0;
    if (Math.floor(this.dyingT * 7) !== Math.floor((this.dyingT - dt) * 7)) {
      w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 24, this.y + 8 + w.rng() * 40, 4, w.rng() < 0.5 ? EMBER : '#ffe08a', 120);
      if (w.rng() < 0.4) w.camera.addTrauma(0.3);
    }
    if (this.dyingT >= 3.8) {
      this.alive = false; this.state = 'dead'; this.deadT = 0; w.kills++;
      w.fx.screenFlash('#fff1b0', 0.5, 0.5); w.fx.sparkBurst(this.cx, this.cy, 28, '#ffd75a', 150);
      w.emit('bossDefeated');
    }
  }

  pickMove(dist) {
    const w = this.world;
    let t;
    if (dist < 64) t = { hammer: 4, quench: 1.5, cinder: 1, rush: 0.6 };
    else if (dist < 150) t = { hammer: dist < 90 ? 1 : 0, rush: 3, quench: 2, cinder: 2 };
    else t = { rush: 3, quench: 2.5, cinder: 2.5 };
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    let r = w.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'hammer';
  }

  beginMove(name) {
    const w = this.world, d = this.def.attacks, mul = this.phase >= 2 ? 0.85 : 1;
    this.lastMove = name;
    if (name === 'hammer') {
      this.startAttack('hammer', d.hammer, function () { w.camera.addTrauma(0.55); w.fx.dust(this.cx + this.facing * 30, this.y + this.h, 9, this.facing); w.fx.sparkBurst(this.cx + this.facing * 34, this.y + this.h - 4, 8, EMBER, 110); w.audio.play('bossSlam'); });
      this.atk.def = { ...d.hammer, windup: d.hammer.windup * mul, recover: d.hammer.recover * this.recoverMul };
    } else if (name === 'rush') {
      this.startAttack('rush', d.rush, function () { w.audio.play('bossLeap'); w.fx.dust(this.cx, this.y + this.h, 8, -this.facing); });
      this.atk.def = { ...d.rush, windup: d.rush.windup * mul, recover: d.rush.recover * this.recoverMul };
    } else {
      this.move = { name, phase: 'windup', t: 0, tellDone: false };
      this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
      w.audio.play('bossWindup');
    }
  }

  endMove(bonus = 0) {
    this.move = null; this.tell = null; this.tellOn = false; this.state = 'engage'; this.stateT = 0;
    this.atkCd = (this.phase >= 2 ? 0.3 : 0.7) + this.world.rng() * 0.35 + bonus;
  }
  endAttack(cd) {
    const name = this.atk?.name;
    super.endAttack(cd);
    this.atkCd = (this.phase >= 2 ? 0.28 : 0.65) + this.world.rng() * 0.35;
    if (this.phase >= 2 && name === 'hammer' && this.world.rng() < this.def.p2.comboChance) { this.chain = 'rush'; this.atkCd = 0.12; }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move, mulW = this.phase >= 2 ? 0.85 : 1, lead = 0.4;
    m.t += dt;
    const a = d[m.name];
    if (m.phase === 'windup') {
      this.faceTo(p.cx); this.bellGlow = Math.min(1, m.t / (a.windup * mulW));
      if (!m.tellDone && m.t >= a.windup * mulW - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
      if (m.t >= a.windup * mulW) {
        m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
        w.audio.play('bossSlam'); w.camera.addTrauma(0.6);
        if (m.name === 'quench') {
          const n = this.phase >= 2 ? a.waveCountP2 : a.waveCount, dir = this.facing;
          w.fx.sparkBurst(this.cx + dir * 24, this.y + this.h - 4, 12, EMBER, 120);
          this.spawnWave(dir, a.waveSpeed, a.dmg, a.waveH);
          for (let i = 1; i < n; i++) this.queued.push({ t: 0.42 * i, fn() { this.spawnWave(dir, a.waveSpeed * 1.08, a.dmg, a.waveH); w.audio.play('bossSlam', { vol: 0.6 }); } });
          if (this.phase >= 2) this.spawnWave(-dir, a.waveSpeed * 0.9, a.dmg, a.waveH);
        } else this.castCinder(a);
      }
    } else if (m.phase === 'active') {
      if (m.t >= 0.25) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
    } else {
      this.bellGlow = Math.max(0, this.bellGlow - dt);
      if (m.t >= a.recover * this.recoverMul) this.endMove();
    }
  }

  spawnWave(dir, speed, dmg, h) {
    this.world.projectiles.push(new Projectile({ kind: 'wave', team: 'enemy', x: this.cx + dir * 18 - 8, y: this.y + this.h - h, w: 16, h, vx: dir * speed, vy: 0, dmg, knock: 180, life: 3.0, parryable: false, owner: this }));
  }
  castCinder(a) {
    const w = this.world, p = w.player, n = this.phase >= 2 ? a.countP2 : a.count, delay = this.phase >= 2 ? a.delayP2 : a.delay, feet = this.y + this.h;
    const lo = this.arena[0] + 14, hi = this.arena[1] - 14, xs = [p.cx];
    for (let i = 1; i < n; i++) xs.push(p.cx + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * a.spread);
    xs.forEach((x, i) => { const cx = clamp(x, lo, hi); w.zones.push(new Zone({ x: cx - a.radius, y: feet - 44, w: a.radius * 2, h: 44, delay: delay + i * 0.16, dmg: a.dmg, knock: 200, shape: 'ring', owner: this })); });
  }
  /** Phase 2: the forge spits a short volley of embers on its own (telegraphed by the base class warning). */
  ambientToll() {
    const w = this.world, a = this.def.attacks.cinder, p = w.player, feet = this.y + this.h;
    w.audio.play('bossSlam', { vol: 0.7 }); w.camera.addTrauma(0.5);
    for (let i = -1; i <= 1; i++) { const cx = clamp(p.cx + i * 58, this.arena[0] + 14, this.arena[1] - 14); w.zones.push(new Zone({ x: cx - a.radius, y: feet - 44, w: a.radius * 2, h: 44, delay: 0.7 + Math.abs(i) * 0.15, dmg: a.dmg - 4, knock: 180, shape: 'ring', owner: this })); }
  }
}
void approach; void sign;
