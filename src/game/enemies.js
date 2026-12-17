// Enemies: a shared state-machine base plus five behaviours.
// Named states: idle, patrol, notice, engage, windup, attack, recover, hurt, stagger, dead (+ type specific).
// Enemies do NOT hurt on contact. Every attack has a wind-up with a tell:
//   GOLD flash = parryable, RED flash = dodge only.
import { clamp, approach, sign, rectsOverlap, TILE } from '../core/util.js';
import { Combat } from './combat.js';
import { Projectile, Zone } from './projectiles.js';

const SUPER_ARMOR = new Set(['windup', 'attack']);

export class Enemy {
  constructor(world, type, spawn, index, defOverride) {
    this.world = world; this.type = type; this.def = defOverride || world.data.enemies[type];
    const d = this.def;
    this.id = `${type}${index}`;
    this.w = d.w; this.h = d.h;
    this.x = spawn.x * TILE + (TILE - this.w) / 2; this.y = spawn.y * TILE - this.h;
    this.spawn = { ...spawn };
    this.patrol = spawn.patrol ? [spawn.patrol[0] * TILE, spawn.patrol[1] * TILE] : null;
    this.resetState();
  }

  resetState() {
    const d = this.def;
    this.x = this.spawn.x * TILE + (TILE - this.w) / 2; this.y = this.spawn.y * TILE - this.h;
    this.px = this.x; this.py = this.y;
    this.vx = 0; this.vy = 0; this.facing = -1;
    this.hp = d.hp; this.maxHp = d.hp; this.alive = true;
    this.state = 'idle'; this.stateT = 0; this.flash = 0;
    this.maxPoise = d.poise; this.poise = d.poise; this.poiseT = 0; this.poiseBroken = false;
    this.armor = d.armor || 0; this.maxArmor = d.armor || 0; this.armorBroken = false;
    this.token = false; this.atk = null; this.tell = null; this.tellOn = false;
    this.alert = false; this.alertT = 0; this.noticeT = 0; this.lostT = 0; this.lastSeenX = 0;
    this.atkCd = 0.5; this.hurtT = 0; this.deadT = 0; this.grounded = false;
    this.patrolDir = 1; this.pauseT = 0; this.lastAtk = null; this.hidden = false;
    this.anim = { name: 'idle', t: 0 }; this.bob = Math.random() * 6;
    this.shakeT = 0; this.hpGhost = d.hp; this.hpGhostT = 0;
    this.resolveT = 0; this.greedN = 0; this.greedT = -9;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  hurtbox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  targetable() { return this.alive && !this.hidden; }
  get exposed() { return this.state === 'stagger' || this.state === 'crash'; }

  // ---------------------------------------------------------------- tokens
  takeToken() {
    if (this.token) return true;
    const t = this.world.tokens;
    if (t.used < t.max) { t.used++; this.token = true; return true; }
    return false;
  }
  giveToken() { if (this.token) { this.world.tokens.used = Math.max(0, this.world.tokens.used - 1); this.token = false; } }

  // ---------------------------------------------------------------- perception
  canSee() {
    const p = this.world.player;
    if (!p.alive) return false;
    const dx = p.cx - this.cx, dy = p.cy - this.cy;
    const d = Math.hypot(dx, dy);
    if (d > this.def.sight) return false;
    if (!this.alert && sign(dx) !== this.facing && Math.abs(dx) > 30) return false; // vision cone
    return this.world.level.tm.clearLine(this.cx, this.y + 8, p.cx, p.y + 8);
  }
  hears() {
    const p = this.world.player;
    return p.alive && Math.abs(p.cx - this.cx) < this.def.hearing && Math.abs(p.cy - this.cy) < 60 && p.lastActionT < 0.35;
  }
  distToPlayer() { return Math.abs(this.world.player.cx - this.cx); }
  faceTo(x) { const s = sign(x - this.cx); if (s) this.facing = s; }

  blockedAhead(dir) {
    const tm = this.world.level.tm;
    const fx = this.cx + dir * (this.w / 2 + 3);
    if (tm.solidAtPx(fx, this.y + this.h - 4) || tm.solidAtPx(fx, this.y + 4)) return true;
    if (this.grounded && !tm.groundBelow(this.cx + dir * (this.w / 2 + 5), this.y + this.h + 2)) return true;
    return false;
  }
  walk(dir, speed, dt, accel = 700) {
    if (dir === 0 || this.blockedAhead(dir)) { this.vx = approach(this.vx, 0, accel * dt); return false; }
    this.vx = approach(this.vx, dir * speed, accel * dt);
    return true;
  }

  // ---------------------------------------------------------------- hits & reactions
  poiseDamage(n) {
    this.poise -= n; this.poiseT = 2.5;
    if (this.poise <= 0) this.poiseBroken = true;
  }
  /** RESOLVE (anti-greed): the foe shrugs off the third hit of an unbroken string and snaps an attack back. Telegraph still applies. */
  resolve(h) {
    this.alert = true; this.alertT = 8; this.resolveT = 0.7; this.atkCd = 0;
    if (this.state === 'idle' || this.state === 'patrol' || this.state === 'notice') { this.faceTo(this.world.player.cx); this.enterEngage(); }
    this.vx += h.dirX * h.knock * 0.04;
    this.world.fx.sparkBurst(this.cx, this.cy - 6, 8, '#ffd75a', 90); this.world.audio.play('tellParry', { vol: 0.5 });
  }
  onHit(h, info) {
    const r = this.def.reaction || {};
    this.alert = true; this.alertT = 8;
    if (this.resolveT > 0 && !info.armorBroke && !this.poiseBroken) return;   // mid-resolve: no flinch
    if (this.state === 'idle' || this.state === 'patrol' || this.state === 'notice') { this.faceTo(this.world.player.cx); this.enterEngage(); }
    if (info.armorBroke || this.poiseBroken) { this.poiseBroken = false; return this.stagger(h.dirX, h.knock); }
    // A wind-up can be broken by a hit hard enough for this enemy type (archers and priests are fragile,
    // soldiers and hounds need a finisher or a heavy, the Executioner never flinches). Once the blow is
    // actually swinging (state 'attack') nothing interrupts it.
    const breakable = this.state === 'windup' && this.armor <= 0 && !(this.atk && this.atk.def.noInterrupt) && (h.poise || 0) >= (r.interrupt ?? 999);
    if (breakable) {
      this.cancelAttack();
      this.state = 'hurt'; this.stateT = 0; this.hurtT = Math.max(0.2, this.def.hitstun);
      this.vx = h.dirX * h.knock * (r.knock ?? 1.1);
      return;
    }
    if (SUPER_ARMOR.has(this.state) || this.armor > 0) { this.vx += h.dirX * h.knock * 0.05 * (r.recoil ?? 1); return; }
    if (this.def.hitstun > 0 && this.state !== 'stagger' && this.state !== 'crash') {
      this.cancelAttack();
      this.state = 'hurt'; this.stateT = 0; this.hurtT = this.def.hitstun * (h.big ? 1.4 : 1);
      this.vx = h.dirX * h.knock * (r.knock ?? 1.1) * (h.big ? 1.25 : 1);
      if (this.hover === undefined) this.vy = Math.min(this.vy, -(r.hop ?? 30));
    }
  }
  stagger(dirX = 0, knock = 100) {
    this.cancelAttack();
    this.state = 'stagger'; this.stateT = 0; this.poise = this.maxPoise; this.poiseBroken = false;
    this.vx = dirX * Math.min(knock, 160) * 0.5;
    this.world.audio.play('stagger'); this.world.fx.staggerStars(this);
    this.world.fx.number(this.cx, this.y - 22, 'STAGGER', '#ffd75a');
  }
  cancelAttack() { this.atk = null; this.tell = null; this.tellOn = false; this.giveToken(); }
  onParried(atk) {
    // Perfect parry: poise damage, break armor, brief stagger of the attack.
    const parryPoise = this.def.parryPoise || 46;
    const wasAtk = this.atk;
    this.poiseDamage(parryPoise);
    if (this.armor > 0) { this.armor -= 32; if (this.armor <= 0) { this.armor = 0; this.armorBroken = true; this.poiseBroken = true; this.world.audio.play('armorBreak'); } }
    this.world.fx.hitSpark(this.cx, this.cy, -this.facing, 0.9, '#ffd75a');
    this.vx = -this.facing * 90;
    if (this.poiseBroken) { this.poiseBroken = false; this.stagger(-this.facing, 140); return; }
    this.cancelAttack();
    this.state = 'recover'; this.stateT = 0;
    this.atk = { name: 'parried', def: { recover: 0.75 }, phase: 'recover', t: 0 };
    void wasAtk;
  }
  onBlocked() { this.poiseDamage(8); }

  die(h) {
    if (!this.alive) return;
    const w = this.world;
    this.alive = false; this.state = 'dead'; this.stateT = 0; this.deadT = 0; this.hp = 0;
    this.cancelAttack();
    const dk = this.def.reaction?.death ?? 1, big = !!(h?.big || h?.counter);
    this.vx = (h?.dirX || 1) * Math.min(h?.knock || 100, 240) * 0.8 * dk * (big ? 1.5 : 1); this.vy = this.hover === undefined ? -140 - (big ? 50 : 0) : -20;
    w.audio.play(this.type === 'executioner' ? 'enemyDieArmored' : this.type === 'soldier' || this.type === 'priest' ? 'enemyDieUndead' : 'enemyDie'); w.fx.enemyDeath(this, h?.dirX || 1);
    w.camera.addTrauma(this.type === 'executioner' ? 0.55 : big ? 0.4 : 0.3);
    w.kills++;
    w.spawnDrops(this);
    w.emit('kill', this);
  }

  // ---------------------------------------------------------------- states
  update(dt) {
    this.px = this.x; this.py = this.y;
    this.stateT += dt; this.flash = Math.max(0, this.flash - dt); this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.hpGhostT > 0) this.hpGhostT -= dt; else if (this.hpGhost > this.hp) this.hpGhost = Math.max(this.hp, this.hpGhost - this.maxHp * 0.7 * dt);
    if (this.hidden) return;
    if (!this.alive) { this.deadT += dt; this.vx = approach(this.vx, 0, 400 * dt); this.physics(dt); return; }
    if (this.poiseT > 0) this.poiseT -= dt; else if (this.poise < this.maxPoise) this.poise = Math.min(this.maxPoise, this.poise + (this.def.poiseRegen || 10) * dt);
    this.atkCd = Math.max(0, this.atkCd - dt); if (this.resolveT > 0) this.resolveT -= dt;
    this.alertT = Math.max(0, this.alertT - dt); if (this.alertT <= 0) this.alert = false;
    this.think(dt);
    this.physics(dt);
    this.anim.name = this.state;
  }

  think(dt) { this.commonStates(dt); }

  /** Returns true if a common state consumed this tick. */
  commonStates(dt) {
    const w = this.world, p = w.player;
    switch (this.state) {
      case 'idle':
      case 'patrol': {
        if (this.patrol) {
          this.state = 'patrol';
          if (this.pauseT > 0) { this.pauseT -= dt; this.vx = approach(this.vx, 0, 600 * dt); }
          else {
            if (this.cx < this.patrol[0]) this.patrolDir = 1; else if (this.cx > this.patrol[1]) this.patrolDir = -1;
            this.facing = this.patrolDir;
            if (!this.walk(this.patrolDir, this.def.speed * 0.45, dt)) { this.patrolDir *= -1; this.pauseT = 0.8; }
          }
        } else this.vx = approach(this.vx, 0, 600 * dt);
        if (this.canSee() || this.hears()) { this.state = 'notice'; this.stateT = 0; this.noticeT = this.def.noticeTime; this.faceTo(p.cx); w.audio.play('notice'); w.fx.alertMark(this); }
        return true;
      }
      case 'notice':
        this.vx = approach(this.vx, 0, 800 * dt); this.faceTo(p.cx);
        if ((this.noticeT -= dt) <= 0) this.enterEngage();
        return true;
      case 'hurt':
        this.vx = approach(this.vx, 0, 520 * dt);
        if ((this.hurtT -= dt) <= 0) this.enterEngage();
        return true;
      case 'stagger':
        this.vx = approach(this.vx, 0, 500 * dt);
        if (this.stateT >= this.def.staggerTime) this.enterEngage();
        return true;
      case 'dead': return true;
    }
    return false;
  }

  enterEngage() { this.state = 'engage'; this.stateT = 0; this.lostT = 0; this.alert = true; this.alertT = Math.max(this.alertT, 6); }

  /** Track the player; return to idle if lost for a while. Returns true when the enemy lost the player. */
  trackPlayer(dt) {
    const p = this.world.player;
    if (!p.alive) { this.state = 'idle'; return true; }
    if (this.canSee() || this.distToPlayer() < 50) { this.lostT = 0; this.lastSeenX = p.cx; return false; }
    this.lostT += dt;
    if (this.lostT > 4) { this.state = 'idle'; this.alert = false; return true; }
    return false;
  }

  // ---------------------------------------------------------------- attack timeline (shared)
  startAttack(name, def, onActive) {
    this.atk = { name, def, t: 0, phase: 'windup', hit: false, tellDone: false, onActive };
    this.state = 'windup'; this.stateT = 0;
    this.tell = def.parryable ? 'parry' : 'dodge'; this.tellOn = false;
    this.lastAtk = name;
    this.world.audio.play('windup', { vol: 0.5 });
  }
  updateAttack(dt) {
    const a = this.atk, def = a.def, w = this.world, p = w.player;
    a.t += dt;
    if (a.phase === 'windup') {
      if (a.t < def.windup * 0.6) this.faceTo(p.cx);
      this.vx = approach(this.vx, 0, 700 * dt);
      const lead = Math.min(def.windup * 0.75, 0.32);
      if (!a.tellDone && a.t >= def.windup - lead) {
        a.tellDone = true; this.tellOn = true;
        w.audio.play(def.parryable ? 'tellParry' : 'tellDodge');
        w.fx.tellFlash(this, !!def.parryable);
      }
      if (a.t >= def.windup) {
        a.phase = 'active'; a.t = 0; this.state = 'attack'; this.stateT = 0;
        w.audio.play('enemySwing', { vol: 0.7 });
        if (a.onActive) a.onActive.call(this);
      }
    } else if (a.phase === 'active') {
      if (def.lunge && !this.blockedAhead(this.facing)) this.vx = this.facing * def.lunge; else this.vx = approach(this.vx, 0, 600 * dt);
      if (def.reach && !a.hit) this.meleeHitCheck(a);
      if (a.t >= def.active) { a.phase = 'recover'; a.t = 0; this.state = 'recover'; this.stateT = 0; this.tellOn = false; this.tell = null; }
    } else {
      this.vx = approach(this.vx, 0, 520 * dt);
      if (a.t >= def.recover) this.endAttack();
    }
  }
  meleeBox(def) {
    // front edge = body edge + reach; the box also covers the whole body (+4px behind), so standing INSIDE an enemy is never safe
    const front = this.facing > 0 ? this.x + this.w - 1 + def.reach : this.x + 1 - def.reach;
    const back = this.facing > 0 ? this.x - 4 : this.x + this.w + 4;
    return { x: Math.min(front, back), y: this.y + this.h / 2 + (def.offY || 0) - def.h / 2, w: Math.abs(front - back), h: def.h };
  }
  meleeHitCheck(a) {
    const w = this.world, def = a.def, p = w.player;
    const box = this.meleeBox(def);
    this.hitbox = box;
    if (!rectsOverlap(box, p.hurtbox())) return;
    const r = Combat.hurtPlayer(w, { dmg: def.dmg, dirX: this.facing, knock: def.knock, parryable: !!def.parryable, srcX: box.x + box.w / 2, srcY: box.y + box.h / 2, src: this, kind: 'melee' });
    if (r !== 'dodged' && r !== 'none') a.hit = true;
  }
  endAttack(cd) {
    this.atk = null; this.tell = null; this.tellOn = false; this.giveToken();
    this.atkCd = cd ?? (0.5 + this.world.rng() * 0.9);
    this.state = 'engage'; this.stateT = 0;
  }
  inAttack() { return this.state === 'windup' || this.state === 'attack' || this.state === 'recover'; }

  // ---------------------------------------------------------------- physics
  physics(dt) {
    const tm = this.world.level.tm;
    if (this.hover === undefined) {
      this.vy = Math.min(380, this.vy + 900 * 1.3 * dt);
      if (tm.moveX(this, this.vx * dt)) this.vx = 0;
      const r = tm.moveY(this, this.vy * dt);
      if (r === 1) { this.vy = 0; this.grounded = true; } else { if (r === -1) this.vy = 0; this.grounded = this.vy >= 0 && tm.onGround(this); }
    } else {
      this.hoverPhysics(dt, tm);
    }
    if (this.y > this.world.level.height + 60 && this.alive) { this.hp = 0; this.alive = false; this.state = 'dead'; this.giveToken(); this.world.kills++; this.world.emit('kill', this); }
  }
}

// ======================================================================= HOLLOW SOLDIER / IRON EXECUTIONER
export class MeleeEnemy extends Enemy {
  think(dt) {
    if (this.commonStates(dt)) return;
    const p = this.world.player, d = this.def;
    if (this.inAttack()) { this.updateAttack(dt); return; }
    // engage
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const dy = p.cy - this.cy;
    const sameLevel = Math.abs(dy) < 38;
    const [near, far] = d.spacing;
    const ready = this.atkCd <= 0 && sameLevel && p.alive;
    const atkName = this.pickAttack(dist);
    const ad = d.attacks[atkName];

    if (ready && dist <= ad.range && this.takeToken()) {
      this.startAttack(atkName, ad);
      return;
    }
    if (dist > far + (ready ? 0 : 14)) this.walk(dir, d.speed, dt);            // close in
    else if (dist < near) this.walk(-dir, d.speed * 0.6, dt);                    // give space
    else if (ready && dist > ad.range) this.walk(dir, d.speed * 0.7, dt);        // step into range
    else { this.vx = approach(this.vx, 0, 600 * dt); }                           // hold, wait for token
  }
  pickAttack(dist) {
    const names = Object.keys(this.def.attacks);
    if (names.length === 1) return names[0];
    // prefer the longer-ranged option at distance, otherwise vary and avoid repeating
    const others = names.filter((n) => n !== this.lastAtk);
    const pool = others.length ? others : names;
    return pool[Math.floor(this.world.rng() * pool.length)];
  }
}

// ======================================================================= GRAVE ARCHER
export class Archer extends Enemy {
  resetState() { super.resetState(); this.retreatCd = 0; this.retreatT = 0; }
  think(dt) {
    if (this.commonStates(dt)) return;
    const w = this.world, p = w.player, d = this.def;
    this.retreatCd = Math.max(0, this.retreatCd - dt);
    if (this.state === 'retreat') {
      this.retreatT -= dt; this.vx = -this.facing * 150;
      if (this.blockedAhead(-this.facing) || this.retreatT <= 0) { this.vx = 0; this.enterEngage(); this.atkCd = 0.2; }
      return;
    }
    if (this.inAttack()) { this.updateAttack(dt); return; }
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const [near, far] = d.keep;
    if (dist < d.retreatRange && this.retreatCd <= 0 && this.grounded && !this.blockedAhead(-dir)) {
      this.state = 'retreat'; this.stateT = 0; this.retreatT = 0.28; this.retreatCd = 2.2; this.vy = -90; this.grounded = false;
      this.world.fx.dust(this.cx, this.y + this.h, 4, -dir);
      return;
    }
    if (dist < near) this.walk(-dir, d.speed, dt);
    else if (dist > far) this.walk(dir, d.speed, dt);
    else this.vx = approach(this.vx, 0, 600 * dt);

    const los = w.level.tm.clearLine(this.cx, this.y + 8, p.cx, p.cy);
    if (this.atkCd <= 0 && dist <= far + 40 && dist > 30 && los && Math.abs(p.cy - this.cy) < 90 && this.takeToken()) {
      this.startAttack('shoot', { windup: d.shot.draw, active: 0.05, recover: d.shot.recover, parryable: d.shot.parryable }, this.fireArrow);
    }
  }
  fireArrow() {
    const w = this.world, p = w.player, s = this.def.shot;
    const sx = this.cx + this.facing * 10, sy = this.y + 10;
    let tx = p.cx, ty = p.y + p.h * 0.45;
    const dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1;
    // never fire backwards
    const dirx = sign(dx) === this.facing ? dx : this.facing * 40;
    const len = Math.hypot(dirx, dy) || 1;
    w.projectiles.push(new Projectile({
      kind: 'arrow', team: 'enemy', x: sx - 5, y: sy - 1.5, w: 10, h: 3,
      vx: dirx / len * s.speed, vy: dy / len * s.speed, dmg: s.dmg, knock: 90, life: 2.2, parryable: s.parryable, owner: this,
    }));
    w.audio.play('arrow'); void d;
  }
}

// ======================================================================= PLAGUE HOUND
export class Hound extends Enemy {
  resetState() { super.resetState(); this.chargeCd = 1.0; this.circleDir = 1; this.circleT = 0; this.charging = null; this.snarl = 0; }
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'charging') return this.updateCharging(dt);
    if (this.state === 'crash') {
      this.vx = approach(this.vx, 0, 600 * dt);
      if (this.stateT >= d.charge.crash) this.enterEngage();
      return;
    }
    if (this.commonStates(dt)) return;
    this.chargeCd = Math.max(0, this.chargeCd - dt);
    if (this.inAttack()) {
      if (this.atk.name === 'charge' && this.atk.phase === 'windup' && this.atk.t >= this.atk.def.windup - 0.02) { /* handled in onActive */ }
      this.updateAttack(dt); return;
    }
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const [near, far] = d.circle;
    this.circleT -= dt;
    if (this.circleT <= 0) { this.circleDir = this.world.rng() < 0.5 ? 1 : -1; this.circleT = 0.6 + this.world.rng() * 0.8; }
    const sameLevel = Math.abs(p.cy - this.cy) < 40;
    if (sameLevel && this.chargeCd <= 0 && dist > 50 && dist < 170 && this.atkCd <= 0 && this.takeToken()) {
      this.startAttack('charge', { windup: d.charge.windup, active: 0.01, recover: 0.01, parryable: false }, this.beginCharge);
      this.vx = 0; return;
    }
    if (sameLevel && dist <= d.bite.range && this.atkCd <= 0 && this.takeToken()) {
      this.startAttack('bite', d.bite); return;
    }
    // circle / pace at distance
    if (dist > far) this.walk(dir, d.speed * 1.3, dt, 900);
    else if (dist < near) this.walk(-dir, d.speed, dt, 900);
    else this.walk(this.circleDir * (dist > (near + far) / 2 ? dir : -dir) * 1, d.speed * 0.8, dt, 900);
    if (dist < 30 && this.atkCd <= 0) this.walk(dir, d.speed * 1.2, dt, 900);
  }
  updateAttack(dt) {
    // Charge windup: crouch and hold still, telegraph red. Handled by the shared timeline.
    super.updateAttack(dt);
  }
  beginCharge() {
    const c = this.def.charge;
    this.state = 'charging'; this.stateT = 0; this.charging = { t: 0, hit: false };
    this.tell = 'dodge'; this.tellOn = true;
    this.vx = this.facing * c.speed;
    this.world.audio.play('houndCharge');
  }
  updateCharging(dt) {
    const w = this.world, p = w.player, c = this.def.charge, ch = this.charging;
    ch.t += dt;
    this.vx = this.facing * c.speed;
    if (Math.floor(ch.t * 30) !== Math.floor((ch.t - dt) * 30)) w.fx.dust(this.cx - this.facing * 8, this.y + this.h, 1, -this.facing);
    if (!ch.hit) {
      const box = { x: this.x - 1, y: this.y - 2, w: this.w + 2, h: this.h + 2 };
      if (rectsOverlap(box, p.hurtbox())) {
        const r = Combat.hurtPlayer(w, { dmg: c.dmg, dirX: this.facing, knock: c.knock, parryable: false, srcX: this.cx, src: this, kind: 'charge' });
        if (r !== 'dodged' && r !== 'none') ch.hit = true;
      }
    }
    const blocked = this.blockedAhead(this.facing);
    if (blocked) {
      // slammed into a wall / ledge: crash, exposed
      this.charging = null; this.atk = null; this.tell = null; this.tellOn = false; this.giveToken();
      this.state = 'crash'; this.stateT = 0; this.vx = -this.facing * 60; this.chargeCd = c.cooldown;
      w.audio.play('houndCrash'); w.camera.addTrauma(0.15); w.fx.dust(this.cx + this.facing * 10, this.y + this.h, 6, -this.facing);
      return;
    }
    if (ch.t >= c.time) {
      this.charging = null; this.tell = null; this.tellOn = false; this.giveToken();
      this.state = 'recover'; this.stateT = 0; this.chargeCd = c.cooldown;
      this.atk = { name: 'chargeEnd', def: { recover: c.recover }, phase: 'recover', t: 0 };
    }
  }
  poiseDamage(n) { super.poiseDamage(n); }
}

// ======================================================================= FALLEN PRIEST
export class Priest extends Enemy {
  constructor(world, type, spawn, index) { super(world, type, spawn, index); }
  resetState() {
    this.hover = this.def.hover;
    super.resetState();
    this.floorY = this.spawn.y * TILE;
    this.y = this.floorY - this.h - this.def.hover; this.py = this.y;
    this.pillarCd = 2.0; this.blinkCd = 1.5; this.blink = null; this.fade = 1; this.t = 0;
  }
  hoverPhysics(dt, tm) {
    this.t += dt;
    if (this.alive) {
      const target = this.floorY - this.h - this.def.hover + Math.sin(this.t * 2.2) * 2;
      this.y += (target - this.y) * Math.min(1, 6 * dt);
      this.vy = 0;
    } else { this.vy = Math.min(380, this.vy + 900 * dt); this.y += this.vy * dt; if (tm.solidAtPx(this.cx, this.y + this.h)) this.vy = 0; }
    tm.moveX(this, this.vx * dt);
  }
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'blink') return this.updateBlink(dt);
    if (this.commonStates(dt)) return;
    this.pillarCd = Math.max(0, this.pillarCd - dt); this.blinkCd = Math.max(0, this.blinkCd - dt);
    if (this.inAttack()) { this.updateAttack(dt); return; }
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const [near, far] = d.keep;
    if (dist < d.blink.trigger && this.blinkCd <= 0) { if (this.startBlink()) return; }
    if (dist < near) this.walk(-dir, d.speed, dt); else if (dist > far) this.walk(dir, d.speed, dt); else this.vx = approach(this.vx, 0, 500 * dt);
    const los = w.level.tm.clearLine(this.cx, this.cy, p.cx, p.cy);
    if (this.atkCd <= 0 && los && Math.abs(p.cy - this.cy) < 110 && this.takeToken()) {
      if (this.pillarCd <= 0 && dist < 170) this.startAttack('pillars', { windup: d.pillars.cast, active: 0.05, recover: 0.8, parryable: false }, this.castPillars);
      else this.startAttack('orb', { windup: d.orb.cast, active: 0.05, recover: d.orb.recover, parryable: d.orb.parryable }, this.castOrb);
    }
  }
  castOrb() {
    const w = this.world, o = this.def.orb, p = w.player;
    const sx = this.cx + this.facing * 8, sy = this.y + 6;
    const dx = p.cx - sx, dy = p.cy - sy, dd = Math.hypot(dx, dy) || 1;
    w.projectiles.push(new Projectile({ kind: 'orb', team: 'enemy', x: sx - 4, y: sy - 4, w: 8, h: 8, vx: dx / dd * o.speed, vy: dy / dd * o.speed, dmg: o.dmg, knock: 90, life: o.life, homing: o.homing, parryable: o.parryable, owner: this }));
    w.audio.play('priestCast');
  }
  castPillars() {
    const w = this.world, pl = this.def.pillars, p = w.player;
    this.pillarCd = pl.cooldown;
    const groundY = this.floorY;
    for (let i = 0; i < pl.count; i++) {
      const off = (i - (pl.count - 1) / 2) * pl.spread;
      const cx = p.cx + off;
      w.zones.push(new Zone({ x: cx - pl.radius, y: groundY - pl.height, w: pl.radius * 2, h: pl.height, delay: pl.delay + i * 0.12, dmg: pl.dmg, shape: 'pillar', owner: this }));
    }
    w.audio.play('priestCast');
  }
  startBlink() {
    const w = this.world, d = this.def.blink, p = w.player, tm = w.level.tm;
    const away = sign(this.cx - p.cx) || 1;
    for (const s of [away, -away]) {
      const tx = clamp(this.cx + s * d.dist, 24, w.level.width - 24);
      if (tm.solidAtPx(tx, this.cy) || tm.solidAtPx(tx, this.y) || !tm.groundBelow(tx, this.floorY + 2)) continue;
      this.cancelAttack();
      this.state = 'blink'; this.stateT = 0; this.blink = { tx: tx - this.w / 2, phase: 0 };
      this.blinkCd = d.cooldown; this.vx = 0;
      w.audio.play('blink'); w.fx.sparkBurst(this.cx, this.cy, 10, '#7ec0e8', 60);
      return true;
    }
    return false;
  }
  updateBlink(dt) {
    const b = this.blink;
    if (b.phase === 0) { this.fade = Math.max(0, 1 - this.stateT / 0.18); if (this.stateT >= 0.18) { b.phase = 1; this.x = b.tx; this.world.fx.sparkBurst(this.cx, this.cy, 10, '#7ec0e8', 60); } }
    else { this.fade = Math.min(1, (this.stateT - 0.18) / 0.18); if (this.stateT >= 0.36) { this.fade = 1; this.blink = null; this.enterEngage(); this.atkCd = 0.4; } }
    this.physics(dt);
  }
  targetable() { return this.alive && this.state !== 'blink' && !this.hidden; }
  die(h) { this.fade = 1; super.die(h); }
}

// ======================================================================= IRON EXECUTIONER
export class Executioner extends MeleeEnemy {
  pickAttack(dist) {
    // cleave is the dodge-only big one; mix with the parryable sweep
    return this.lastAtk === 'cleave' ? 'sweep' : (this.world.rng() < 0.5 ? 'cleave' : 'sweep');
  }
}

export function createEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'soldier': return new MeleeEnemy(world, 'soldier', spawn, index);
    case 'archer': return new Archer(world, 'archer', spawn, index);
    case 'hound': return new Hound(world, 'hound', spawn, index);
    case 'priest': return new Priest(world, 'priest', spawn, index);
    case 'executioner': return new Executioner(world, 'executioner', spawn, index);
    default: throw new Error('Unknown enemy type ' + spawn.type);
  }
}
