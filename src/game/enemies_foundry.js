// THE ASHEN FOUNDRY enemies (Region 2). Original behaviours on the shared Enemy state machine, attack tokens and tells
// (GOLD flash = parry it, RED flash = dodge it). No contact damage.
//   FORGEHAND    - chain-hook thrall. HOOK (gold) reaches far and DRAGS you into its reach; a PULLED hero eats a fast CLOBBER (gold).
//                  A perfect parry cuts the chain (no hook for a few seconds). Low chain SWEEP is red: jump or dash it.
//   SLAGBRUTE    - ELITE. Banked furnace-statue that wakes when you pass. Armoured, slow. Red SMASH leaves molten slag on the floor
//                  for a few seconds (jump it or leave it); gold BACKHAND. Shows a big health bar.
//   CINDERBEARER - hauls a crucible on its back. Lobs a slag ball in an arc (gold: parry it back, it throws it home) that
//                  splashes into a burning puddle where it lands. Shoves you off with a gold shove when cornered.
//   BELLOWS-THRALL - runs at you with swollen lungs, INFLATES (red) and bursts in a ring. Kill or stagger it while it swells and it
//                  just collapses; dash out of the ring and it leaves a short burn. Light and brittle on purpose.
import { approach, sign, clamp, rectsOverlap, TILE } from '../core/util.js';
import { Enemy, MeleeEnemy } from './enemies.js';
import { Projectile, Zone } from './projectiles.js';
import { Combat } from './combat.js';

export const FOUNDRY_TYPES = new Set(['forgehand', 'slagbrute', 'cinderbearer', 'thrall']);

/** Molten floor that lingers: shows as a fading glow (renderer drawZones, `fxColor: 'slag'`), hurts in small ticks while you stand in it. */
export class SlagPatch extends Zone {
  constructor(o) {
    super({ shape: 'ring', fxColor: 'slag', delay: 0.05, active: 3.0, h: 12, dmg: 6, knock: 70, tickEvery: 0.5, ...o });
    this.tick = 0; this.emberT = 0;
  }
  update(dt, world) {
    this.t += dt;
    if (!this.fired && this.t >= this.delay) { this.fired = true; world.audio.play('bossSlam', { vol: 0.25 }); }
    if (this.fired) {
      this.tick -= dt; this.emberT -= dt;
      if (this.emberT <= 0) { this.emberT = 0.28; world.fx.sparkBurst(this.x + Math.random() * this.w, this.y + this.h - 2, 1, '#ff8a2a', 44); }
      const p = world.player;
      if (this.tick <= 0 && p.alive && rectsOverlap(this.box(), p.hurtbox())) {
        const r = Combat.hurtPlayer(world, { dmg: this.dmg, dirX: sign(p.cx - (this.x + this.w / 2)) || 1, knock: this.knock, parryable: false, srcX: this.x + this.w / 2, src: this.owner, kind: 'zone' });
        if (r === 'hit' || r === 'blocked') this.tick = this.tickEvery; else this.tick = 0.1;
      }
    }
    if (this.t >= this.delay + this.active) this.done = true;
  }
}

/** The floor row (pixels) under a point: scans down for the first solid tile. */
function floorBelow(world, px, py) {
  const tm = world.level.tm;
  for (let y = py; y < py + 160; y += 4) if (tm.solidAtPx(px, y)) return Math.floor(y / TILE) * TILE;
  return py;
}
function slagPatch(world, owner, cx, floorY, w, o = {}) {
  const zs = world.zones;
  if (zs.length > 24) return null;   // never let patches pile up unbounded
  const z = new SlagPatch({ x: cx - w / 2, y: floorY - 12, w, owner, ...o });
  zs.push(z); return z;
}

// ======================================================================= FORGEHAND
export class Forgehand extends MeleeEnemy {
  resetState() { super.resetState(); this.hookCd = 0; this.pulled = 0; }
  update(dt) { if (this.alive) { this.hookCd = Math.max(0, this.hookCd - dt); this.pulled = Math.max(0, this.pulled - dt); } super.update(dt); }
  pickAttack(dist) {
    const a = this.def.attacks;
    if (this.pulled > 0 && dist < a.clobber.range + 8) return 'clobber';
    if (dist > a.sweep.range + 6 && this.hookCd <= 0) return 'hook';
    if (dist <= a.sweep.range) return this.lastAtk === 'sweep' ? (this.hookCd <= 0 ? 'hook' : 'clobber') : 'sweep';
    return this.hookCd <= 0 ? 'hook' : 'sweep';
  }
  /** The hook drags: its knock runs TOWARD the Forgehand, so a hit lands you in his clobber range. */
  meleeHitCheck(a) {
    if (a.name !== 'hook') return super.meleeHitCheck(a);
    const w = this.world, def = a.def, p = w.player, box = this.meleeBox(def);
    this.hitbox = box;
    if (!rectsOverlap(box, p.hurtbox())) return;
    const r = Combat.hurtPlayer(w, { dmg: def.dmg, dirX: -this.facing, knock: def.knock, parryable: true, srcX: box.x + box.w / 2, srcY: box.y + box.h / 2, src: this, kind: 'melee' });
    if (r !== 'dodged' && r !== 'none') {
      a.hit = true;
      if (r === 'hit') { this.pulled = 1.6; w.fx.sparkBurst(p.cx, p.cy, 6, '#ff9a3a', 70); }
    }
  }
  endAttack(cd) { super.endAttack(this.pulled > 0 ? 0.1 : cd); }
  onParried(atk) {
    const cut = this.atk && this.atk.name === 'hook';
    super.onParried(atk);
    if (cut) { this.hookCd = 4.5; this.world.fx.sparkBurst(this.cx + this.facing * 28, this.cy - 2, 12, '#ffd75a', 110); }
  }
}

// ======================================================================= SLAGBRUTE (elite)
export class Slagbrute extends MeleeEnemy {
  resetState() { super.resetState(); this.state = 'banked'; this.stateT = 0; this.facing = this.spawn.x % 2 ? 1 : -1; }
  targetable() { return this.alive && !this.hidden && this.state !== 'banked' && this.state !== 'waking'; }
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'banked') {
      this.vx = 0;
      if (p.alive && Math.abs(p.cx - this.cx) < d.trigger && Math.abs(p.cy - this.cy) < 60) {
        this.state = 'waking'; this.stateT = 0; this.faceTo(p.cx);
        w.audio.play('houndCharge', { vol: 0.6 }); w.camera.addTrauma(0.3); w.fx.dust(this.cx, this.y + this.h, 8, 0); w.fx.sparkBurst(this.cx, this.cy, 10, '#ff8a2a', 90);
      }
      return;
    }
    if (this.state === 'waking') {
      this.vx = 0; this.faceTo(p.cx);
      if (this.stateT >= d.wake) { this.enterEngage(); this.atkCd = 0.5; }
      return;
    }
    super.think(dt);
  }
  pickAttack(dist) {
    const sm = this.def.attacks.smash;
    if (dist > sm.range - 6) return 'smash';
    return this.lastAtk === 'backhand' ? 'smash' : (this.world.rng() < 0.5 ? 'backhand' : 'smash');
  }
  startAttack(name, def, onActive) {
    if (name === 'smash') onActive = function () {
      const w = this.world, f = this.facing, cx = this.cx + f * (def.reach - 4), fl = floorBelow(w, cx, this.y + this.h - 6);
      w.camera.addTrauma(0.5); w.audio.play('bossSlam', { vol: 0.7 }); w.fx.dust(cx, fl, 8, f); w.fx.sparkBurst(cx, fl - 4, 12, '#ff8a2a', 120);
      slagPatch(w, this, cx, fl, 46, { active: this.def.patch.life, dmg: this.def.patch.dmg });
    };
    super.startAttack(name, def, onActive);
  }
}

// ======================================================================= CINDERBEARER
/** A lobbed slag ball: parry it back (gold), otherwise it splashes into a burning patch where it lands. */
export class SlagBall extends Projectile {
  constructor(o) { super({ kind: 'slag', team: 'enemy', w: 8, h: 8, gravity: 420, parryable: true, ...o }); }
  destroy(world) {
    if (this.dead) return;
    const wasEnemy = this.team === 'enemy' && !this.reflected;
    super.destroy(world);
    if (!wasEnemy) return;
    const fl = floorBelow(world, this.cx, this.cy - 6);
    world.fx.sparkBurst(this.cx, fl - 4, 10, '#ff8a2a', 100);
    slagPatch(world, this.owner, this.cx, fl, 34, { active: this.owner?.def?.puddle ?? 2.6, dmg: 6 });
  }
}

export class Cinderbearer extends Enemy {
  resetState() { super.resetState(); this.retreatCd = 0; this.retreatT = 0; }
  die(h) {
    const w = this.world, was = this.alive;
    super.die(h);
    if (was) slagPatch(w, this, this.cx, floorBelow(w, this.cx, this.y + this.h - 4), 30, { delay: 0.7, active: 2.2, dmg: 6 });   // the crucible spills (telegraphed ring first)
  }
  think(dt) {
    if (this.commonStates(dt)) return;
    const w = this.world, p = w.player, d = this.def;
    this.retreatCd = Math.max(0, this.retreatCd - dt);
    if (this.state === 'retreat') {
      this.retreatT -= dt; this.vx = -this.facing * 140;
      if (this.blockedAhead(-this.facing) || this.retreatT <= 0) { this.vx = 0; this.enterEngage(); this.atkCd = 0.3; }
      return;
    }
    if (this.inAttack()) { this.updateAttack(dt); return; }
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    const [near, far] = d.keep, sameLevel = Math.abs(p.cy - this.cy) < 44;
    if (dist < d.shove.range && this.atkCd <= 0 && sameLevel && this.takeToken()) { this.startAttack('shove', d.shove); return; }
    if (dist < d.retreatRange && this.retreatCd <= 0 && this.grounded && !this.blockedAhead(-dir)) {
      this.state = 'retreat'; this.stateT = 0; this.retreatT = 0.3; this.retreatCd = 2.4; this.vy = -80; this.grounded = false;
      w.fx.dust(this.cx, this.y + this.h, 4, -dir); return;
    }
    if (dist < near) this.walk(-dir, d.speed, dt); else if (dist > far) this.walk(dir, d.speed, dt); else this.vx = approach(this.vx, 0, 600 * dt);
    if (this.atkCd <= 0 && dist <= far + 50 && dist > near - 10 && Math.abs(p.cy - this.cy) < 110 && this.takeToken()) {
      this.startAttack('lob', { windup: d.lob.windup, active: 0.05, recover: d.lob.recover, parryable: true }, this.lob);
    }
  }
  /** Ballistic arc that lands on the hero's current position. */
  lob() {
    const w = this.world, p = w.player, l = this.def.lob, g = 420;
    const sx = this.cx + this.facing * 8, sy = this.y + 6, tx = p.cx, ty = p.y + p.h * 0.6;
    const T = clamp(Math.abs(tx - sx) / l.speed, 0.45, 1.15);
    w.projectiles.push(new SlagBall({ x: sx - 4, y: sy - 4, vx: (tx - sx) / T, vy: (ty - sy - 0.5 * g * T * T) / T, dmg: l.dmg, knock: 110, life: 2.2, owner: this }));
    w.audio.play('priestCast', { vol: 0.8 }); w.fx.sparkBurst(sx, sy, 6, '#ff8a2a', 70);
  }
}

// ======================================================================= BELLOWS-THRALL
export class Thrall extends Enemy {
  resetState() { super.resetState(); this.zone = null; this.inflateT = 0; }
  defuse() { if (this.zone) { this.zone.delay = 999; this.zone.done = true; this.zone = null; } this.tell = null; this.tellOn = false; this.giveToken(); }
  onHit(h, info) { if (this.state === 'inflate') { this.defuse(); this.world.fx.sparkBurst(this.cx, this.cy, 8, '#cfcbd8', 60); this.world.audio.play('hitArmor', { vol: 0.4 }); } return super.onHit(h, info); }
  stagger(dirX, knock) { if (this.state === 'inflate') this.defuse(); return super.stagger(dirX, knock); }
  die(h) { if (this.state === 'inflate') this.defuse(); super.die(h); }
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'inflate') {
      this.inflateT += dt; this.vx = approach(this.vx, 0, 800 * dt); this.faceTo(p.cx);
      if (!this.tellOn && this.inflateT >= d.inflate - 0.34) { this.tellOn = true; this.tell = 'dodge'; w.audio.play('tellDodge'); w.fx.tellFlash(this, false); }
      if (this.inflateT >= d.inflate) this.burst();
      return;
    }
    if (this.commonStates(dt)) return;
    if (this.trackPlayer(dt)) return;
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    this.faceTo(p.cx);
    if (dist < d.inflateRange && Math.abs(p.cy - this.cy) < 40 && this.atkCd <= 0 && this.takeToken()) { this.startInflate(); return; }
    this.walk(dir, d.speed, dt, 900);
  }
  startInflate() {
    const w = this.world, d = this.def, fl = this.y + this.h;
    this.state = 'inflate'; this.stateT = 0; this.inflateT = 0; this.vx = 0; this.tell = 'dodge'; this.tellOn = false;
    this.zone = new Zone({ x: this.cx - d.radius, y: fl - 38, w: d.radius * 2, h: 38, delay: d.inflate, active: 0.24, dmg: d.dmg, knock: 230, shape: 'ring', color: true, owner: this });
    w.zones.push(this.zone);
    w.audio.play('windup', { vol: 0.6 });
  }
  burst() {
    const w = this.world, fl = this.y + this.h, cx = this.cx;
    this.zone = null; this.tell = null; this.tellOn = false; this.giveToken();
    w.camera.addTrauma(0.35); w.fx.sparkBurst(cx, this.cy, 16, '#ff8a2a', 140); w.fx.dust(cx, fl, 8, 0);
    slagPatch(w, this, cx, floorBelow(w, cx, fl - 6), this.def.radius * 1.4, { active: this.def.patch.life, dmg: this.def.patch.dmg, delay: 0.3 });
    this.hp = 0; this.alive = false; this.state = 'dead'; this.stateT = 0; this.deadT = 0; this.vx = 0; this.vy = -60;
    w.kills++; w.emit('kill', this);   // a burst thrall counts as a kill but drops nothing
  }
}

export function createFoundryEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'forgehand': return new Forgehand(world, 'forgehand', spawn, index);
    case 'slagbrute': return new Slagbrute(world, 'slagbrute', spawn, index);
    case 'cinderbearer': return new Cinderbearer(world, 'cinderbearer', spawn, index);
    case 'thrall': return new Thrall(world, 'thrall', spawn, index);
    default: throw new Error('Unknown foundry enemy type ' + spawn.type);
  }
}
void clamp;
