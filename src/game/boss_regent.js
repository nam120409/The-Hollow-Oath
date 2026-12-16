// THE VEILED REGENT - Stage 02 boss. Extends the shared Boss base (intro, stagger, parry recoil, phase switch, dying, events).
// Phase 1: Glaive Thrust (long, parryable), Low Sweep (jump or dash, red), Veilstep (vanishes, a crimson ring marks where he
//          returns, then a parryable Rend), Blood Rain (red pillars around you).
// M9 rework: Phase 2 adds the FEINT (a held thrust: wait for the flash, not the pose), the CROSSING (veils to the far side and throws a blood wave),
//   the BLOOD TIDE (rain, then a second rain where you land), and he answers PASSIVE play (4.5s without a hit on him) and GREED (3 hits while he walks).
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
    this.sinceHit = 0; this.greed = 0; this.greedT = 0; this.quick = false; this._ph = null;
  }

  onHit(h, info) {
    const w = this.world;
    this.sinceHit = 0;
    // careless aggression: three hits while he is merely walking (not recovering, not staggered) earns a fast sweep
    if (this.active && this.alive && this.state === 'engage' && !this.move && this.atkCd > 0.15) {
      this.greed++; this.greedT = 2.4;
      if (this.greed >= 3) { this.greed = 0; this.atkCd = 0; this.chain = 'sweep'; this.quick = true; w.fx.number(this.cx, this.y - 24, 'GREED', '#ff5a4a'); }
    }
    super.onHit(h, info);
  }
  onParried() {
    super.onParried();
    const w = this.world;
    w.fx.ring(this.cx - this.facing * 6, this.cy, 34, '#ffd75a'); w.camera.addTrauma(0.45); w.fx.number(this.cx, this.y - 20, 'DEFLECTED', '#ffd75a');
  }

  targetable() { return super.targetable() && !(this.move && this.move.name === 'veil' && this.move.phase !== 'appear'); }

  // -------------------------------------------------------------- presentation hooks (crimson instead of the Bellkeeper's gold)
  beginPhase2() {
    const w = this.world;
    this.phase = 2; this.cancelAttack(); this.move = null; this.queued = []; this.fade = 1;
    this.state = 'phase'; this.stateT = 0; this.vx = 0; this.poise = this.maxPoise;
    w.clearHostiles(this);
    this._ph = { tear: false, burst: false, roar: false };
    w.audio.play('bossRecoil'); w.camera.addTrauma(0.7); w.fx.screenFlash('#ff3a3a', 0.25, 0.2); w.hitstop(0.22);
    w.fx.ring(this.cx, this.y + 20, 40, CRIM); w.fx.sparkBurst(this.cx, this.y + 14, 14, CRIM, 110);
    w.emit('bossPhase2');
  }
  /** The veil tears in three beats: the wound (0s), the shredding cloth (1.0s), the roar and the blood-wind (1.9s). */
  updatePhase(dt) {
    const w = this.world, t = this.stateT, ph = this._ph || (this._ph = {});
    this.vx = 0; this.aura = Math.min(1, 0.4 + t * 0.4);
    if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) w.fx.sparkBurst(this.cx + (w.rng() - 0.5) * 18, this.y + 10 + w.rng() * 30, 2, t < 1.0 ? CRIM : '#a89a90', 70);
    if (t >= 1.0 && !ph.tear) { ph.tear = true; w.audio.play('veilTear'); w.camera.addTrauma(0.9); w.hitstop(0.2); w.fx.screenFlash('#fff1f0', 0.45, 0.3); w.fx.debris(this.cx, this.y + 22, 26, '#8a0c1e'); w.fx.sparkBurst(this.cx, this.y + 16, 30, '#a89a90', 170); }
    if (t >= 1.9 && !ph.roar) { ph.roar = true; w.audio.play('bossPhase'); w.audio.play('bossRoar', { vol: 0.8 }); w.camera.addTrauma(1); w.hitstop(0.15); w.fx.screenFlash('#ff2a3a', 0.4, 0.4); w.fx.ring(this.cx, this.y + 20, 90, CRIM); w.fx.ring(this.cx, this.y + 20, 52, '#ffd75a'); w.fx.sparkBurst(this.cx, this.y + 14, 40, CRIM, 190); this.aura = 1; }
    if (t >= 3.0) { this._ph = null; this.enterEngage(); this.atkCd = 0.5; }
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
      case 'phase': this.updatePhase(dt); return;
      case 'dying': return this.updateDying(dt);
      case 'stagger':
        this.vx = approach(this.vx, 0, 500 * dt);
        if (this.stateT >= d.staggerTime) this.enterEngage();
        return;
      case 'dead': return;
    }
    if (!p.alive) { this.vx = approach(this.vx, 0, 500 * dt); return; }
    this.sinceHit += dt; this.greedT -= dt; if (this.greedT <= 0) this.greed = 0;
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
    const p2 = this.phase === 2, passive = this.sinceHit > 4.5;
    let t;
    if (passive) t = p2 ? { orbs: 3, tide: 2.4, cross: 2 } : { rain: 4, veil: 2.5 };          // hiding from him is not a plan
    else {
      if (dist < 80) t = { thrust: 4, sweep: 2.5, veil: 1.5, rain: 1 };
      else if (dist < 170) t = { thrust: 2, veil: 2.5, rain: 2.5 };
      else t = { rain: 3, veil: 2.5, thrust: 1 };
      if (p2) { t.orbs = dist < 80 ? 1.2 : 3; t.feint = dist < 90 ? 2.2 : 0.4; t.cross = 1.7; t.tide = dist < 60 ? 0.8 : 1.8; }
    }
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    let r = this.world.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'thrust';
  }

  melee(name, opt = {}) {
    const w = this.world, a = this.def.attacks[name], p2 = this.phase === 2;
    let wm = p2 ? 0.85 : 1;
    if (opt.feint) wm *= 1.5;               // the held pose: the flash (not the pose) says when to parry
    if (this.quick) { wm *= 0.7; this.quick = false; }
    this.startAttack(name, { ...a, windup: a.windup * wm, recover: a.recover * this.recoverMul }, function () { w.camera.addTrauma(name === 'sweep' ? 0.5 : 0.35); w.audio.play('bossSlam', { vol: 0.5 }); });
    this.tell = a.parryable ? 'parry' : 'dodge';
    this.feinted = !!opt.feint;
  }

  beginMove(name) {
    const w = this.world;
    this.lastMove = name;
    if (name === 'thrust' || name === 'sweep') { this.melee(name); return; }
    if (name === 'feint') { this.melee('thrust', { feint: true }); return; }
    this.move = { name, phase: 'windup', t: 0, tellDone: false };
    this.vx = 0;
    if (name === 'veil' || name === 'cross') { this.move.phase = 'fade'; this.state = 'windup'; this.tell = null; w.audio.play('blink', { vol: 0.9 }); return; }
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
      if (name === 'thrust' && this.feinted && rng() < 0.55) { this.chain = 'sweep'; this.atkCd = 0.1; }
      else if (name === 'thrust' && rng() < d.p2.comboChance) { this.chain = 'sweep'; this.atkCd = 0.1; }
      else if (name === 'rend' && rng() < d.p2.rendChain) { this.chain = 'thrust'; this.atkCd = 0.1; }
    }
  }

  updateMove(dt) {
    const w = this.world, p = w.player, d = this.def.attacks, m = this.move, p2 = this.phase === 2;
    m.t += dt;
    const lead = 0.4;
    if (m.name === 'veil' || m.name === 'cross') {
      const a = d.veil, cross = m.name === 'cross';
      if (m.phase === 'fade') {
        this.fade = Math.max(0, 1 - m.t / a.fade);
        if (m.t >= a.fade) {
          m.phase = 'gone'; m.t = 0; this.fade = 0;
          const lo = this.arena[0] + 16, hi = this.arena[1] - 16;
          let dest = p.cx - p.facing * a.dist;
          if (dest < lo || dest > hi) dest = p.cx + p.facing * a.dist;      // never trapped in a wall: come from the open side
          if (cross) dest = p.cx > (lo + hi) / 2 ? lo + 14 : hi - 14;      // the CROSSING: the far side of the arena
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
      } else if (m.phase === 'appear') {
        this.fade = Math.min(1, m.t / 0.12);
        if (m.t >= 0.12) {
          this.fade = 1;
          if (cross) { m.phase = 'cast'; m.t = 0; m.tellDone = false; this.tell = 'dodge'; this.state = 'windup'; this.faceTo(p.cx); }
          else { this.move = null; this.melee('rend'); }
        }
      }
      if (cross && m.phase === 'cast') {
        this.faceTo(p.cx); this.aura = 1;
        const cw = d.cross.windup;
        if (!m.tellDone && m.t >= cw - 0.32) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= cw && !m.fired) { m.fired = true; this.tellOn = false; this.state = 'attack'; this.castWave(d.cross); }
        if (m.fired && m.t >= cw + 0.2) { this.state = 'recover'; }
        if (m.fired && m.t >= cw + d.cross.recover) this.endMove();
      }
    } else if (m.name === 'rain' || m.name === 'tide') {
      const a = d[m.name], tide = m.name === 'tide';
      if (m.phase === 'windup') {
        this.faceTo(p.cx); this.aura = Math.min(1, m.t / a.windup + 0.2);
        const wt = a.windup * (p2 ? 0.85 : 1);
        if (!m.tellDone && m.t >= wt - lead) { m.tellDone = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
        if (m.t >= wt) {
          m.phase = 'active'; m.t = 0; this.state = 'attack'; this.tellOn = false; this.castRain(a);
          if (tide) this.queued.push({ t: 0.95, fn() { if (this.state === 'stagger' || this.state === 'dying' || !this.alive) return; this.castRain(a, true); } });   // the second pass lands where you dodge TO
        }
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

  castRain(a, second = false) {
    const w = this.world, p = w.player, p2 = this.phase === 2;
    const n = p2 ? a.countP2 : a.count, delay = p2 ? a.delayP2 : a.delay, feet = this.y + this.h;
    const lo = this.arena[0] + 12, hi = this.arena[1] - 12;
    w.audio.play('priestCast');
    for (let i = 0; i < n; i++) {
      const cx = clamp(p.cx + (second ? p.facing * 28 : 0) + (i - (n - 1) / 2) * a.spread, lo, hi);
      w.zones.push(new Zone({ x: cx - a.radius, y: feet - a.height, w: a.radius * 2, h: a.height, delay: delay + Math.abs(i - (n - 1) / 2) * 0.12, dmg: a.dmg, shape: 'pillar', color: '#d42a3c', owner: this }));
    }
  }

  /** The Crossing's blood wave: a low crimson swell along the floor. Jump or dash it. */
  castWave(a) {
    const w = this.world, dir = this.facing;
    w.audio.play('bossSlam', { vol: 0.6 }); w.camera.addTrauma(0.4); w.fx.sparkBurst(this.cx + dir * 18, this.y + this.h - 4, 12, CRIM, 120);
    w.projectiles.push(new Projectile({ kind: 'wave', team: 'enemy', x: this.cx + dir * 18 - 8, y: this.y + this.h - a.h, w: 16, h: a.h, vx: dir * a.speed, vy: 0, dmg: a.dmg, knock: 170, life: 3.4, parryable: false, owner: this }));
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
