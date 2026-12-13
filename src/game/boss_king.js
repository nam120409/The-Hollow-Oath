// THE HOLLOW KING - Stage 03 final boss. Extends the shared Boss base (intro, stagger, parry recoil, dying, events) with THREE phases.
// Phase 1 (100-66%): Crown Cleave (long, parryable), Sunder (low sweep, jump or dash, red), Crownfall (pillars of pale light, red).
// Phase 2 (66-33%): the first crown shatters. Faster, cleave chains into sunder, adds Crown Volley (5 parryable crown shards:
//                   a perfect parry throws them back) and Throne Slam (leap, shockwaves both ways).
// Phase 3 (below 33%): the seal burns violet. Faster still, Crownfall widens, adds Oath Ring (two expanding rings of seal-fire,
//                   every third spark is parryable) and the chains get longer. Dies on the seventh crown.
import { approach, sign, clamp } from '../core/util.js';
import { Boss } from './boss.js';
import { Enemy } from './enemies.js';
import { Projectile, Zone } from './projectiles.js';

const IVORY = '#fff1c8', VIOLET = '#9a6aff';

export class HollowKing extends Boss {
  constructor(world, spawn, arena) {
    super(world, spawn, arena, 'king', world.data.king);
    this.kind = 'king';
  }

  resetState() {
    super.resetState();
    this.world.fx?.stopKingAura?.();
    this._stomp = false; this._tolls = 0; this.slamWaves = 0;
  }

  get speed() { return this.phase === 3 ? this.def.speedP3 : this.phase === 2 ? this.def.speedP2 : this.def.speed; }
  get recoverMul() { return this.phase === 3 ? 0.72 : this.phase === 2 ? 0.86 : 1; }
  get windMul() { return this.phase === 3 ? 0.8 : this.phase === 2 ? 0.9 : 1; }

  // -------------------------------------------------------------- damage hooks
  onHit(h, info) {
    if (info.armorBroke || this.poiseBroken) { this.poiseBroken = false; return this.stagger(h.dirX, 40); }
    this.bellGlow = Math.max(this.bellGlow, 0.15);
    if (this.phase === 1 && this.hp <= this.maxHp * this.def.phase2At) this.beginPhase(2);
    else if (this.phase === 2 && this.hp <= this.maxHp * this.def.phase3At) this.beginPhase(3);
  }

  beginPhase(n) {
    const w = this.world;
    this.phase = n; this.cancelAttack(); this.move = null; this.queued = []; this.chain = null;
    this.state = 'phase'; this.stateT = 0; this.vx = 0; this.poise = this.maxPoise;
    w.clearHostiles(this);
    w.audio.play('bossPhase'); w.camera.addTrauma(1); w.hitstop(0.14);
    w.fx.screenFlash(n === 2 ? IVORY : VIOLET, 0.45, 0.28);
    w.fx.crownBurst?.(this.cx, this.y + 8);
    w.fx.ring(this.cx, this.y + 20, n === 2 ? 64 : 80, n === 2 ? IVORY : VIOLET);
    w.fx.sparkBurst(this.cx, this.y + 14, 30, n === 2 ? IVORY : VIOLET, 160);
    w.emit(n === 2 ? 'bossPhase2' : 'bossPhase3');
  }

  die(h) {
    if (!this.alive || this.state === 'dying') return;
    if (this.phase === 1) { this.hp = this.maxHp * this.def.phase2At; this.beginPhase(2); return; }
    if (this.phase === 2) { this.hp = this.maxHp * this.def.phase3At; this.beginPhase(3); return; }
    const w = this.world;
    this.cancelAttack(); this.move = null; this.queued = [];
    this.state = 'dying'; this.stateT = 0; this.hp = 0; this.dyingT = 0; this.vx = 0; this._tolls = 0;
    w.hitstop(0.6); w.camera.addTrauma(1);
    w.audio.play('bossDying'); w.fx.screenFlash(IVORY, 0.5, 0.4);
    w.clearHostiles(this);
    w.emit('bossDying');
  }

  updateDying(dt) {
    const w = this.world;
    this.dyingT += dt; this.vx = 0;
    if (Math.floor(this.dyingT * 6) !== Math.floor((this.dyingT - dt) * 6)) {
      w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 26, this.y + 8 + w.rng() * 44, 4, w.rng() < 0.5 ? IVORY : VIOLET, 130);
      if (w.rng() < 0.45) w.camera.addTrauma(0.35);
    }
    // each of the crowns breaks away in turn
    const marks = [0.9, 1.9, 2.9, 3.9];
    for (let i = 0; i < marks.length; i++) {
      if (this.dyingT >= marks[i] && this._tolls <= i) {
        this._tolls = i + 1;
        w.audio.play('bossStagger', { vol: 0.9 });
        w.fx.crownBurst?.(this.cx + (i % 2 ? 10 : -10), this.y + 6 + i * 4);
        w.camera.addTrauma(0.6);
      }
    }
    if (this.dyingT >= 4.8) {
      this.alive = false; this.state = 'dead'; this.deadT = 0; w.kills++;
      w.fx.stopKingAura?.();
      w.fx.sealShatter?.(this.cx, this.y + this.h);
      w.fx.screenFlash('#ffffff', 0.6, 0.7); w.camera.addTrauma(1);
      w.emit('bossDefeated');
    }
  }
  stagger(dirX, knock) { super.stagger(dirX, knock); }

  // -------------------------------------------------------------- brain
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    this.bellGlow = Math.max(0, this.bellGlow - dt * 2);
    switch (this.state) {
      case 'dormant': this.vx = 0; return;
      case 'intro': // seated on the throne; rises, drives the crown-blade into the floor, roars
        this.faceTo(p.cx);
        if (this.stateT > 1.6 && !this._stomp) {
          this._stomp = true; w.audio.play('bossSlam'); w.audio.play('bossRoar', { vol: 0.9 }); w.camera.addTrauma(0.9);
          w.fx.ring(this.cx + this.facing * 26, this.y + this.h - 4, 80, IVORY); w.fx.dust(this.cx, this.y + this.h, 14, 0);
          w.fx.crownBurst?.(this.cx, this.y + 6);
        }
        if (this.stateT >= 3.2) { this._stomp = false; this.active = true; this.enterEngage(); this.atkCd = 0.7; w.fx.kingAura?.(this); w.emit('bossFight'); }
        return;
      case 'phase':
        this.vx = 0; this.bellGlow = 1;
        if (Math.floor(this.stateT * 8) !== Math.floor((this.stateT - dt) * 8)) w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 18, this.y + 10, 3, this.phase === 2 ? IVORY : VIOLET, 90);
        if (this.stateT >= 2.6) { this.enterEngage(); this.atkCd = 0.4; }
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
      if (dist > 54) this.walk(dir, this.speed, dt); else this.vx = approach(this.vx, 0, 700 * dt);
      return;
    }
    const name = this.chain || this.pickMove(dist);
    this.chain = null;
    if ((name === 'cleave' || name === 'sunder') && dist > d.attacks[name].range + 6) { this.walk(dir, this.speed * 1.3, dt); return; }
    this.beginMove(name);
  }

  pickMove(dist) {
    const ph = this.phase;
    let t;
    if (dist < 80) t = { cleave: 4, sunder: 2.5, crownfall: 1.2 };
    else if (dist < 170) t = { cleave: 1.5, crownfall: 2.6 };
    else t = { crownfall: 3 };
    if (ph >= 2) { t.volley = dist < 80 ? 1.2 : 3; t.slam = dist < 80 ? 1.5 : 2.5; }
    if (ph >= 3) { t.oathring = dist < 80 ? 1.4 : 3; }
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    let r = this.world.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'cleave';
  }

  melee(name) {
    const w = this.world, a = this.def.attacks[name];
    this.startAttack(name, { ...a, windup: a.windup * this.windMul, recover: a.recover * this.recoverMul }, function () {
      w.camera.addTrauma(name === 'sunder' ? 0.55 : 0.4); w.audio.play('bossSlam', { vol: 0.55 });
      w.fx.dust(this.cx + this.facing * 30, this.y + this.h, 6, this.facing);
    });
    this.tell = a.parryable ? 'parry' : 'dodge';
  }

  beginMove(name) {
    const w = this.world;
    this.lastMove = name;
    if (name === 'cleave' || name === 'sunder') { this.melee(name); return; }
    this.move = { name, phase: 'windup', t: 0, tellDone: false };
    this.state = 'windup'; this.stateT = 0; this.tellOn = false; this.vx = 0;
    this.tell = name === 'volley' ? 'parry' : 'dodge';
    w.audio.play(name === 'slam' ? 'windup' : 'bossWindup', { vol: 0.7 });
  }

  endMove(bonus = 0) {
    this.move = null; this.tell = null; this.tellOn = false;
    this.state = 'engage'; this.stateT = 0;
    this.atkCd = (this.phase === 3 ? 0.25 : this.phase === 2 ? 0.35 : 0.8) + this.world.rng() * 0.4 + bonus;
  }

  endAttack(cd) {
    const name = this.atk?.name, rng = this.world.rng, d = this.def;
    Enemy.prototype.endAttack.call(this, cd);
    this.atkCd = (this.phase === 3 ? 0.25 : this.phase === 2 ? 0.3 : 0.7) + rng() * 0.4;
    if (this.phase >= 2 && name === 'cleave' && rng() < (this.phase === 3 ? d.p3.comboChance : d.p2.comboChance)) { this.chain = 'sunder'; this.atkCd = 0.1; }
    else if (this.phase === 3 && name === 'sunder' && rng() < d.p3.comboChance * 0.7) { this.chain = 'crownfall'; this.atkCd = 0.15; }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move, a = d[m.name], wt = a.windup * this.windMul, lead = 0.4;
    m.t += dt;
    const tellCheck = (parry) => {
      if (!m.tellDone && m.t >= wt - lead) { m.tellDone = true; this.tellOn = true; w.audio.play(parry ? 'tellParry' : 'tellDodge'); w.fx.tellFlash(this, parry); }
    };
    if (m.name === 'slam') {
      if (m.phase === 'windup') {
        this.faceTo(p.cx); tellCheck(false);
        if (m.t >= wt) {
          m.phase = 'air'; m.t = 0; this.state = 'attack'; this.tellOn = false;
          const dx = p.cx - this.cx, airTime = 0.64;
          this.vy = -340; this.vx = clamp(dx / airTime, -a.jumpSpeed, a.jumpSpeed); this.grounded = false;
          w.audio.play('bossLeap'); w.fx.dust(this.cx, this.y + this.h, 8, 0);
        }
      } else if (m.phase === 'air') {
        if (m.t > 0.1 && this.grounded) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.vx = 0; this.tell = null; this.impact(a); }
      } else { this.vx = approach(this.vx, 0, 700 * dt); if (m.t >= a.recover * this.recoverMul) this.endMove(); }
      return;
    }
    if (m.phase === 'windup') {
      this.faceTo(p.cx); this.bellGlow = Math.min(1, m.t / wt);
      tellCheck(m.name === 'volley');
      if (m.t >= wt) {
        m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false;
        if (m.name === 'crownfall') this.castCrownfall(a);
        else if (m.name === 'volley') { for (let i = 0; i < a.count; i++) this.queued.push({ t: i * a.gap, fn() { this.fireShard(a, i); } }); }
        else if (m.name === 'oathring') this.castRing(a);
      }
    } else if (m.phase === 'active') {
      const dur = m.name === 'volley' ? a.count * a.gap + 0.1 : m.name === 'oathring' ? a.gap * (a.rings - 1) + 0.2 : 0.25;
      if (m.t >= dur) { m.phase = 'recover'; m.t = 0; this.state = 'recover'; this.tell = null; }
    } else {
      this.bellGlow = Math.max(0, this.bellGlow - dt);
      if (m.t >= a.recover * this.recoverMul) this.endMove();
    }
  }

  impact(a) {
    const w = this.world, feet = this.y + this.h;
    w.camera.addTrauma(1); w.audio.play('bossSlam'); w.fx.dust(this.cx, feet, 14, 0); w.fx.slamImpact(this.cx, feet);
    w.fx.crownBurst?.(this.cx, feet - 6);
    w.zones.push(new Zone({ x: this.cx - a.radius, y: feet - 36, w: a.radius * 2, h: 36, delay: 0, active: 0.14, dmg: a.dmg, knock: a.knock, shape: 'impact', owner: this }));
    for (const dir of [1, -1]) {
      w.projectiles.push(new Projectile({ kind: 'wave', team: 'enemy', x: this.cx + dir * 18 - 8, y: feet - 10, w: 16, h: 10, vx: dir * a.waveSpeed, vy: 0, dmg: a.waveDmg, knock: 180, life: 3.2, parryable: false, owner: this }));
    }
  }

  castCrownfall(a) {
    const w = this.world, p = w.player, feet = this.y + this.h;
    const n = this.phase === 3 ? a.countP3 : this.phase === 2 ? a.countP2 : a.count;
    const delay = this.phase === 1 ? a.delay : a.delay * 0.85;
    const lo = this.arena[0] + 12, hi = this.arena[1] - 12;
    w.audio.play('priestCast');
    for (let i = 0; i < n; i++) {
      const cx = clamp(p.cx + (i - (n - 1) / 2) * a.spread, lo, hi);
      w.zones.push(new Zone({ x: cx - a.radius, y: feet - a.height, w: a.radius * 2, h: a.height, delay: delay + Math.abs(i - (n - 1) / 2) * 0.12, dmg: a.dmg, shape: 'pillar', fxColor: 'ivory', owner: this }));
    }
  }

  fireShard(a, i) {
    const w = this.world, p = w.player;
    if (!this.alive || this.state === 'stagger' || this.state === 'dying' || this.state === 'phase' || !p.alive) return;
    const sx = this.cx + this.facing * 12, sy = this.y + 16;
    const base = Math.atan2(p.cy - sy, p.cx - sx), ang = base + (i - (a.count - 1) / 2) * a.spread;
    w.projectiles.push(new Projectile({ kind: 'crownK', team: 'enemy', x: sx - 4, y: sy - 4, w: 8, h: 8, vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed, dmg: a.dmg, knock: 100, life: a.life, homing: 0, parryable: true, owner: this }));
    w.audio.play('priestCast', { vol: 0.8 });
  }

  castRing(a) {
    const w = this.world, feet = this.y + this.h;
    w.audio.play('bellToll', { vol: 0.9 }); w.camera.addTrauma(0.6);
    w.fx.ring(this.cx, feet - 14, 70, VIOLET);
    for (let r = 0; r < a.rings; r++) {
      this.queued.push({ t: r * a.gap, fn() {
        if (!this.alive || this.state === 'dying' || this.state === 'stagger') return;
        const off = r % 2 ? Math.PI / a.count : 0;
        for (let i = 0; i < a.count; i++) {
          const ang = off + i * (Math.PI * 2 / a.count);
          w.projectiles.push(new Projectile({ kind: 'sealK', team: 'enemy', x: this.cx - 4, y: feet - 18, w: 8, h: 8, vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed, dmg: a.dmg, knock: 100, life: 3.0, parryable: i % 3 === 0, owner: this }));
        }
        w.audio.play('bellRing', { vol: 0.6 });
      } });
    }
  }
}
