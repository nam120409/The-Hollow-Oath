// THE VEILED REGENT - Stage 02 boss. Extends the shared Boss base (intro, stagger, parry recoil, phase switch, dying, events).
// Phase 1: Glaive Thrust (long, parryable), Low Sweep (jump or dash, red), Veilstep (vanishes, a crimson ring marks where he
//          returns, then a parryable Rend), Blood Rain (red pillars around you).
// Phase 2 (below 50%): the veil tears. Faster, thrust chains into sweep, rend chains into thrust, rain widens, and he fires
//          homing Thorn Orbs. The orbs are parryable (gold): a perfect parry sends them back into him.
import { approach, sign, clamp } from '../core/util.js';
import { Boss } from './boss.js';
import { Enemy } from './enemies.js';
import { Projectile, Zone } from './projectiles.js';

const CRIM = '#d42a3c';

export class Regent extends Boss {
  constructor(world, spawn, arena) {
    super(world, spawn, arena, 'regent', world.data.regent);
    this.kind = 'regent';
  }

  resetState() {
    super.resetState();
    this.fade = 1; this.aura = 0.25; this.veilDest = 0;
  }

  targetable() { return super.targetable() && !(this.move && this.move.name === 'veil' && this.move.phase !== 'appear'); }

  // -------------------------------------------------------------- presentation hooks (crimson instead of the Bellkeeper's gold)
  beginPhase2() {
    const w = this.world;
    this.phase = 2; this.cancelAttack(); this.move = null; this.queued = []; this.fade = 1;
    this.state = 'phase'; this.stateT = 0; this.vx = 0; this.poise = this.maxPoise;
    w.clearHostiles(this);
    w.audio.play('bossPhase'); w.camera.addTrauma(1); w.fx.screenFlash('#ff3a3a', 0.4, 0.25); w.hitstop(0.12);
    w.fx.ring(this.cx, this.y + 20, 60, CRIM); w.fx.sparkBurst(this.cx, this.y + 14, 30, CRIM, 150);
    w.emit('bossPhase2');
  }
  die(h) {
    if (!this.alive || this.state === 'dying') return;
    if (this.phase === 1) { this.hp = this.maxHp * this.def.phase2At; this.beginPhase2(); return; }
    const w = this.world;
    this.cancelAttack(); this.move = null; this.queued = []; this.fade = 1;
    this.state = 'dying'; this.stateT = 0; this.hp = 0; this.dyingT = 0; this.vx = 0;
    w.hitstop(0.5); w.camera.addTrauma(1);
    w.audio.play('bossDying'); w.fx.screenFlash('#ff5a4a', 0.5, 0.35); w.fx.sparkBurst(this.cx, this.cy, 40, CRIM, 170);
    w.clearHostiles(this);
    w.emit('bossDying');
  }
  updateDying(dt) {
    const w = this.world;
    this.dyingT += dt; this.vx = 0; this.aura = Math.max(0, this.aura - dt * 0.3);
    if (Math.floor(this.dyingT * 6) !== Math.floor((this.dyingT - dt) * 6)) {
      w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 22, this.y + 8 + w.rng() * 36, 4, w.rng() < 0.5 ? CRIM : '#ffd75a', 120);
      if (w.rng() < 0.4) w.camera.addTrauma(0.35);
    }
    for (const t of [0.9, 2.0, 3.0]) if (this.dyingT >= t && (this._rings || 0) < (t === 0.9 ? 1 : t === 2.0 ? 2 : 3)) { this._rings = (this._rings || 0) + 1; w.audio.play('bossStagger', { vol: 0.8 }); w.fx.ring(this.cx, this.cy, 36 + this._rings * 14, CRIM); w.camera.addTrauma(0.6); }
    if (this.dyingT >= 3.8) {
      this.alive = false; this.state = 'dead'; this.deadT = 0; w.kills++;
      w.fx.screenFlash('#fff1b0', 0.5, 0.5); w.fx.sparkBurst(this.cx, this.cy, 28, '#ffd75a', 150);
      w.emit('bossDefeated');
    }
  }
  stagger(dirX, knock) { this.fade = 1; super.stagger(dirX, knock); }

  // -------------------------------------------------------------- brain
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    this.aura = Math.max(this.phase === 2 ? 0.7 : 0.25, this.aura - dt * 1.5);
    switch (this.state) {
      case 'dormant': this.vx = 0; return;
      case 'intro': // kneels, rises, drives the glaive into the floor: the crimson ring rolls out, then the fight starts
        this.faceTo(p.cx);
        if (this.stateT > 1.5 && !this._stomp) { this._stomp = true; w.audio.play('bossSlam'); w.camera.addTrauma(0.7); w.fx.ring(this.cx + this.facing * 24, this.y + this.h - 4, 70, CRIM); w.fx.dust(this.cx, this.y + this.h, 12, 0); this.aura = 1; }
        if (this.stateT >= 2.8) { this._stomp = false; this.active = true; this.enterEngage(); this.atkCd = 0.6; w.emit('bossFight'); }
        return;
      case 'phase':
        this.vx = 0; this.aura = 1;
        if (Math.floor(this.stateT * 8) !== Math.floor((this.stateT - dt) * 8)) w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 16, this.y + 10, 3, CRIM, 90);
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
    for (let i = this.queued.length - 1; i >= 0; i--) {
      this.queued[i].t -= dt;
      if (this.queued[i].t <= 0) { this.queued[i].fn.call(this); this.queued.splice(i, 1); }
    }
    if (this.move) { this.updateMove(dt); return; }
    if (this.inAttack()) { this.updateAttack(dt); return; }

    this.faceTo(p.cx);
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    if (this.atkCd > 0) {
      if (dist > 50) this.walk(dir, this.speed, dt); else this.vx = approach(this.vx, 0, 700 * dt);
      return;
    }
    const name = this.chain || this.pickMove(dist);
    this.chain = null;
    if ((name === 'thrust' || name === 'sweep') && dist > d.attacks[name].range + 6) { this.walk(dir, this.speed * 1.3, dt); return; }
    this.beginMove(name);
  }

  pickMove(dist) {
    const p2 = this.phase === 2;
    let t;
    if (dist < 80) t = { thrust: 4, sweep: 2.5, veil: 1.5, rain: 1 };
    else if (dist < 170) t = { thrust: 2, veil: 2.5, rain: 2.5 };
    else t = { rain: 3, veil: 2.5, thrust: 1 };
    if (p2) { t.orbs = dist < 80 ? 1.2 : 3; }
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    let r = this.world.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'thrust';
  }

  melee(name) {
    const w = this.world, a = this.def.attacks[name], p2 = this.phase === 2;
    this.startAttack(name, { ...a, windup: a.windup * (p2 ? 0.85 : 1), recover: a.recover * this.recoverMul }, function () { w.camera.addTrauma(name === 'sweep' ? 0.5 : 0.35); w.audio.play('bossSlam', { vol: 0.5 }); });
    this.tell = a.parryable ? 'parry' : 'dodge';
  }

  beginMove(name) {
    const w = this.world;
    this.lastMove = name;
    if (name === 'thrust' || name === 'sweep') { this.melee(name); return; }
    this.move = { name, phase: 'windup', t: 0, tellDone: false };
    this.vx = 0;
    if (name === 'veil') { this.move.phase = 'fade'; this.state = 'windup'; this.tell = null; w.audio.play('blink', { vol: 0.9 }); return; }
    this.state = 'windup'; this.stateT = 0; this.tellOn = false;
    this.tell = name === 'orbs' ? 'parry' : 'dodge';
    w.audio.play('bossWindup');
  }

  endMove(bonus = 0) {
    this.move = null; this.tell = null; this.tellOn = false;
    this.state = 'engage'; this.stateT = 0;
    this.atkCd = (this.phase === 2 ? 0.35 : 0.8) + this.world.rng() * 0.4 + bonus;
  }

  endAttack(cd) {
    const name = this.atk?.name;
    Enemy.prototype.endAttack.call(this, cd);
    const rng = this.world.rng, d = this.def;
    this.atkCd = (this.phase === 2 ? 0.3 : 0.7) + rng() * 0.4;
    if (this.phase === 2) {
      if (name === 'thrust' && rng() < d.p2.comboChance) { this.chain = 'sweep'; this.atkCd = 0.1; }
      else if (name === 'rend' && rng() < d.p2.rendChain) { this.chain = 'thrust'; this.atkCd = 0.1; }
    }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move, p2 = this.phase === 2;
    m.t += dt;
    const lead = 0.4;
    if (m.name === 'veil') {
      const a = d.veil;
      if (m.phase === 'fade') {
        this.fade = Math.max(0, 1 - m.t / a.fade);
        if (m.t >= a.fade) {
          m.phase = 'gone'; m.t = 0; this.fade = 0;
          const lo = this.arena[0] + 16, hi = this.arena[1] - 16;
          let dest = p.cx - p.facing * a.dist;
          if (dest < lo || dest > hi) dest = p.cx + p.facing * a.dist;      // never trapped in a wall: come from the open side
          this.veilDest = clamp(dest, lo, hi);
          w.fx.sparkBurst(this.cx, this.cy, 14, CRIM, 90);
        }
      } else if (m.phase === 'gone') {
        this.vx = 0;
        if (Math.floor(m.t * 8) !== Math.floor((m.t - dt) * 8)) w.fx.ring(this.veilDest, this.y + this.h - 3, 22, CRIM);   // the crimson ring marks where he returns
        if (m.t >= a.gone * (p2 ? 0.8 : 1)) {
          m.phase = 'appear'; m.t = 0;
          this.x = this.veilDest - this.w / 2; this.vy = 0; this.facing = sign(p.cx - this.veilDest) || this.facing;
          w.fx.sparkBurst(this.cx, this.cy, 16, CRIM, 110); w.audio.play('blink', { vol: 0.9 });
        }
      } else {
        this.fade = Math.min(1, m.t / 0.12);
        if (m.t >= 0.12) { this.fade = 1; this.move = null; this.melee('rend'); }
      }
    } else if (m.name === 'rain') {
      const a = d.rain;
      if (m.phase === 'windup') {
        this.faceTo(p.cx); this.aura = Math.min(1, m.t / a.windup + 0.2);
        const wt = a.windup * (p2 ? 0.85 : 1);
        if (!m.tellDone && m.t >= wt - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= wt) { m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false; this.castRain(a); }
      } else if (m.phase === 'active') {
        if (m.t >= 0.25) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
      } else if (m.t >= a.recover * this.recoverMul) this.endMove();
    } else if (m.name === 'orbs') {
      const a = d.orbs;
      if (m.phase === 'windup') {
        this.faceTo(p.cx); this.aura = Math.min(1, m.t / a.windup + 0.2);
        const wt = a.windup * 0.9;
        if (!m.tellDone && m.t >= wt - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellParry'); w.fx.tellFlash(this, true); }
        if (m.t >= wt) {
          m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
          for (let i = 0; i < a.count; i++) this.queued.push({ t: i * a.gap, fn() { this.fireOrb(a, i); } });
        }
      } else if (m.phase === 'active') {
        if (m.t >= a.count * a.gap + 0.1) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
      } else if (m.t >= a.recover * this.recoverMul) this.endMove();
    }
  }

  castRain(a) {
    const w = this.world, p = w.player, p2 = this.phase === 2;
    const n = p2 ? a.countP2 : a.count, delay = p2 ? a.delayP2 : a.delay, feet = this.y + this.h;
    const lo = this.arena[0] + 12, hi = this.arena[1] - 12;
    w.audio.play('priestCast');
    for (let i = 0; i < n; i++) {
      const cx = clamp(p.cx + (i - (n - 1) / 2) * a.spread, lo, hi);
      w.zones.push(new Zone({ x: cx - a.radius, y: feet - a.height, w: a.radius * 2, h: a.height, delay: delay + Math.abs(i - (n - 1) / 2) * 0.12, dmg: a.dmg, shape: 'pillar', color: '#d42a3c', owner: this }));
    }
  }

  fireOrb(a, i) {
    const w = this.world, p = w.player;
    if (!this.alive || this.state === 'stagger' || this.state === 'dying' || !p.alive) return;
    const sx = this.cx + this.facing * 10, sy = this.y + 12;
    const base = Math.atan2(p.cy - sy, p.cx - sx), ang = base + (i - (a.count - 1) / 2) * 0.32;
    const pr = new Projectile({ kind: 'orbC', team: 'enemy', x: sx - 4, y: sy - 4, w: 8, h: 8, vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed, dmg: a.dmg, knock: 90, life: a.life, homing: a.homing, parryable: true, owner: this });
    pr.cuttable = true;
    w.projectiles.push(pr);
    w.audio.play('priestCast', { vol: 0.8 });
  }
}
