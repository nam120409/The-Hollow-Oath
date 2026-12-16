// Stage 02 enemies. They reuse the shared Enemy state machine, attack timeline, tokens, poise and tells (GOLD = parry, RED = dodge).
//   ASHEN PENITENT  - chain flail zoner: long parryable lash, close red spin.
//   CRYPT GARGOYLE  - ceiling ambusher: drops from the dark, then pounces; a missed pounce / drop leaves it exposed.
//   HOLLOW BULWARK  - shield wall: frontal hits barely hurt, it turns slowly (flank it), its bash is the parry window.
import { approach, sign, clamp, TILE } from '../core/util.js';
import { Enemy, MeleeEnemy } from './enemies.js';
import { Zone } from './projectiles.js';

import { Chainwarden } from './miniboss_warden.js';
export const HOLLOW_TYPES = new Set(['penitent', 'gargoyle', 'bulwark', 'chainwarden']);

// ======================================================================= ASHEN PENITENT
export class Penitent extends MeleeEnemy {
  pickAttack(dist) {
    const sp = this.def.attacks.spin;
    return dist <= sp.range && this.lastAtk !== 'spin' && this.world.rng() < 0.6 ? 'spin' : 'lash';
  }
  /** The spin is a full circle: it covers both sides of the body. */
  meleeBox(def) {
    if (!def.round) return super.meleeBox(def);
    return { x: this.cx - def.reach, y: this.y + this.h / 2 + (def.offY || 0) - def.h / 2, w: def.reach * 2, h: def.h };
  }
}

// ======================================================================= CRYPT GARGOYLE
export class Gargoyle extends Enemy {
  resetState() {
    super.resetState();
    this.state = 'perched'; this.leap = null; this.pounceCd = 1.5;
    this.y = this.spawn.y * TILE; this.py = this.y;       // hangs from the ceiling: spawn.y is the first free row under it
    this.facing = this.spawn.x % 2 ? 1 : -1;
  }
  get perched() { return this.state === 'perched'; }

  physics(dt) { if (this.alive && this.state === 'perched') return; super.physics(dt); }

  onHit(h, info) {
    if (this.state === 'perched') { this.faceTo(this.world.player.cx); this.startLeap('drop', 0.14); return; }
    super.onHit(h, info);
    if (this.state !== 'windup') this.leap = null;
  }

  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    this.pounceCd = Math.max(0, this.pounceCd - dt);
    if (this.state === 'perched') {
      this.vx = 0; this.vy = 0;
      const dx = Math.abs(p.cx - this.cx), dy = p.cy - this.cy;
      if (p.alive && dx < d.trigger && dy > 8 && dy < 280) { this.faceTo(p.cx); this.startLeap('drop'); }
      return;
    }
    if (this.leap) { this.updateLeap(dt); return; }
    if (this.state === 'crash') {
      this.vx = approach(this.vx, 0, 600 * dt);
      if (this.stateT >= d.crash) this.enterEngage();
      return;
    }
    if (this.commonStates(dt)) return;
    if (this.inAttack()) { this.updateAttack(dt); return; }
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const sameLevel = Math.abs(p.cy - this.cy) < 46;
    if (this.atkCd <= 0 && this.pounceCd <= 0 && this.grounded && dist > 56 && dist < 150 && this.takeToken()) { this.startLeap('pounce'); return; }
    if (this.atkCd <= 0 && sameLevel && dist <= d.rake.range && this.takeToken()) { this.startAttack('rake', d.rake); return; }
    if (dist > 30) this.walk(dir, d.speed, dt);
    else if (dist < 14) this.walk(-dir, d.speed * 0.5, dt);
    else this.vx = approach(this.vx, 0, 600 * dt);
  }

  startLeap(kind, windup) {
    const w = this.world, d = this.def;
    this.cancelAttack();
    this.leap = { kind, t: 0, phase: 'windup', win: windup ?? (kind === 'drop' ? d.dropWindup : d.pounce.windup), tell: false };
    this.state = 'windup'; this.stateT = 0; this.tell = 'dodge'; this.tellOn = false; this.vx = 0;
    w.audio.play('windup', { vol: 0.5 });
  }

  updateLeap(dt) {
    const w = this.world, p = w.player, d = this.def, L = this.leap;
    L.t += dt;
    if (L.phase === 'windup') {
      this.vx = 0; this.vy = 0;
      if (L.kind === 'pounce') this.faceTo(p.cx);
      if (!L.tell && L.t >= L.win - 0.3) { L.tell = true; this.tellOn = true; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
      if (L.t >= L.win) {
        L.phase = 'air'; L.t = 0; this.state = 'air'; this.stateT = 0; this.tellOn = false;
        const dx = p.cx - this.cx;
        if (L.kind === 'drop') { this.vy = 20; this.vx = clamp(dx / 0.5, -d.dropSpeed, d.dropSpeed); }
        else { this.vy = -300; this.vx = clamp(dx / 0.62, -d.pounce.jumpSpeed, d.pounce.jumpSpeed); }
        this.grounded = false;
        w.audio.play('houndCharge', { vol: 0.7 }); w.fx.dust(this.cx, this.y + this.h, 5, 0);
      }
    } else if (L.phase === 'air') {
      this.facing = sign(this.vx) || this.facing;
      if (L.t > 0.1 && this.grounded) this.land();
    }
  }

  land() {
    const w = this.world, d = this.def, kind = this.leap.kind, feet = this.y + this.h;
    this.leap = null; this.tell = null; this.tellOn = false; this.vx = 0;
    const r = kind === 'drop' ? 20 : d.pounce.radius;
    w.zones.push(new Zone({ x: this.cx - r, y: feet - 26, w: r * 2, h: 26, delay: 0, active: 0.12, dmg: kind === 'drop' ? 20 : d.pounce.dmg, knock: d.pounce.knock, shape: 'impact', owner: this }));
    w.audio.play('houndCrash'); w.camera.addTrauma(0.3); w.fx.dust(this.cx, feet, 9, 0);
    this.pounceCd = d.pounce.cooldown;
    if (kind === 'drop') { this.state = 'crash'; this.stateT = 0; }   // a whiffed ambush leaves it exposed
    else { this.state = 'recover'; this.stateT = 0; this.atk = { name: 'leapEnd', def: { recover: d.pounce.recover }, phase: 'recover', t: 0 }; }
  }
  cancelAttack() { this.leap = null; super.cancelAttack(); }
}

// ======================================================================= HOLLOW BULWARK
export class Bulwark extends MeleeEnemy {
  constructor(world, type, spawn, index) {
    super(world, type, spawn, index);
    this.def = { ...this.def };      // hitMul is toggled per instance (guard), never on the shared data
    this.guardMul = this.def.guardMul;
    this.guard(false);
  }
  resetState() { super.resetState(); this.turnT = 0; this.guarding = false; }
  guard(on) { this.guarding = on; this.def.hitMul = on ? this.guardMul : undefined; }

  onHit(h, info) {
    if (this.guarding && !info.exposed) {
      this.world.audio.play('hitArmor', { vol: 0.6 }); this.world.fx.hitSpark(this.cx + this.facing * 8, this.cy - 2, h.dirX, 0.8, '#ffd75a');
      this.vx += h.dirX * 12;
    }
    super.onHit(h, info);
  }

  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.commonStates(dt)) { this.guard(false); return; }
    if (this.inAttack()) { this.guard(false); this.updateAttack(dt); return; }
    if (this.trackPlayer(dt)) { this.guard(false); return; }
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    // turns slowly: slipping behind the shield is the opening
    if (dir !== this.facing) { this.turnT += dt; if (this.turnT >= d.turnDelay) { this.facing = dir; this.turnT = 0; } } else this.turnT = 0;
    const front = dir === this.facing;
    this.guard(front);
    if (!front) { this.vx = approach(this.vx, 0, 600 * dt); return; }
    const sameLevel = Math.abs(p.cy - this.cy) < 38;
    const [near, far] = d.spacing;
    const ready = this.atkCd <= 0 && sameLevel && p.alive;
    const name = this.pickAttack(dist), ad = d.attacks[name];
    if (ready && dist <= ad.range && this.takeToken()) { this.startAttack(name, ad); return; }
    if (dist > far + (ready ? 0 : 14)) this.walk(dir, d.speed, dt);
    else if (dist < near) this.walk(-dir, d.speed * 0.6, dt);
    else if (ready && dist > ad.range) this.walk(dir, d.speed * 0.7, dt);
    else this.vx = approach(this.vx, 0, 600 * dt);
  }
  pickAttack() { return this.lastAtk === 'bash' ? (this.world.rng() < 0.55 ? 'crush' : 'bash') : (this.world.rng() < 0.7 ? 'bash' : 'crush'); }
  die(h) { this.guard(false); super.die(h); }
}

export function createHollowEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'penitent': return new Penitent(world, 'penitent', spawn, index);
    case 'gargoyle': return new Gargoyle(world, 'gargoyle', spawn, index);
    case 'bulwark': return new Bulwark(world, 'bulwark', spawn, index);
    case 'chainwarden': return new Chainwarden(world, 'chainwarden', spawn, index);
    default: throw new Error('Unknown hollow enemy type ' + spawn.type);
  }
}
