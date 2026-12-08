// Projectiles (bolts, arrows, orbs, ground waves) and timed danger zones (pillars, resonance rings).
import { rectsOverlap, sign } from '../core/util.js';
import { Combat } from './combat.js';

export class Projectile {
  constructor(o) {
    this.kind = 'bolt'; this.team = 'player';
    this.x = 0; this.y = 0; this.w = 6; this.h = 6; this.vx = 0; this.vy = 0;
    this.dmg = 5; this.poise = 8; this.knock = 60; this.life = 2; this.gravity = 0;
    this.parryable = false; this.pierce = false; this.homing = 0; this.armorBreak = false;
    this.owner = null; this.dead = false; this.reflected = false; this.age = 0;
    this.hits = new Set();
    Object.assign(this, o);
    this.cuttable = this.team === 'enemy' && (this.kind === 'arrow' || this.kind === 'orb');
    this.px = this.x; this.py = this.y;
  }
  box() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  destroy(world) {
    if (this.dead) return;
    this.dead = true;
    const c = this.kind === 'orb' ? '#7ec0e8' : this.kind.startsWith('bolt') ? (this.kind === 'boltOath' ? '#ff5a4a' : '#c4ecff') : '#cfcbd8';
    world.fx.sparkBurst(this.cx, this.cy, 6, c, 60);
  }

  reflect(world) {
    this.team = 'player'; this.reflected = true;
    this.vx = -this.vx * 1.35; this.vy = -this.vy * 1.35;
    this.dmg *= 2.2; this.poise = 30; this.life = 3; this.parryable = false; this.cuttable = false;
    this.hits.clear();
    world.fx.sparkBurst(this.cx, this.cy, 8, '#ffd75a', 90);
  }

  update(dt, world) {
    this.px = this.x; this.py = this.y;
    this.age += dt; this.life -= dt;
    if (this.life <= 0) { this.destroy(world); return; }
    const tm = world.level.tm, p = world.player;

    if (this.homing && this.team === 'enemy' && p.alive) {
      const dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy) || 1;
      const sp = Math.hypot(this.vx, this.vy) || 1;
      const tx = dx / d * sp, ty = dy / d * sp;
      const k = Math.min(1, this.homing * dt);
      this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
    }
    this.vy += this.gravity * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;

    if (this.kind === 'wave' || this.kind === 'kwave') {
      // ground wave: stops at walls and at the end of the floor
      const front = this.vx > 0 ? this.x + this.w : this.x;
      const feet = this.y + this.h + 2;
      if (tm.solidAtPx(front, this.y + this.h / 2)) { this.destroy(world); return; }
      if (!tm.groundBelow(this.cx, feet)) { this.destroy(world); return; }
      if (Math.floor(this.age * 20) !== Math.floor((this.age - dt) * 20)) world.fx.dust(this.cx, this.y + this.h, 1, sign(this.vx));
    } else if (tm.solidAtPx(this.cx, this.cy)) { this.destroy(world); world.audio.play('boltHit', { vol: 0.4 }); return; }

    if (this.team === 'enemy') {
      if (this.cuttable === false && this.kind !== 'wave') { /* fallthrough */ }
      if (!rectsOverlap(this.box(), p.hurtbox())) return;
      const res = Combat.hurtPlayer(world, {
        dmg: this.dmg, dirX: sign(this.vx) || 1, knock: this.knock, parryable: this.parryable,
        srcX: this.cx, srcY: this.cy, proj: this, src: this.owner, kind: 'proj',
      });
      if (res === 'hit' || res === 'blocked') { if (!this.pierce) this.destroy(world); }
      // parried: Combat reflected us. dodged: pass through.
    } else {
      // player-owned: hit enemies, cancel enemy projectiles
      for (const e of world.targets()) {
        if (this.hits.has(e) || !e.targetable()) continue;
        if (!rectsOverlap(this.box(), e.hurtbox())) continue;
        this.hits.add(e);
        Combat.hitEnemy(world, e, {
          dmg: this.dmg, poise: this.poise, knock: this.knock, dirX: sign(this.vx) || 1, hitstop: this.reflected ? 0.1 : 0.03,
          shake: this.reflected ? 0.35 : 0.1, armorBreak: this.armorBreak, kind: 'proj', x: this.cx, y: this.cy,
        });
        if (!this.pierce) { this.destroy(world); return; }
      }
      for (const q of world.projectiles) {
        if (q === this || q.dead || q.team !== 'enemy' || !q.cuttable) continue;
        if (rectsOverlap(this.box(), q.box())) { q.destroy(world); if (!this.pierce) { this.destroy(world); return; } }
      }
    }
  }
}

/** Timed ground danger: telegraphs for `delay`, then hurts for `active`, then vanishes. RED = dodge. */
export class Zone {
  constructor(o) {
    this.x = 0; this.y = 0; this.w = 20; this.h = 40; this.delay = 0.9; this.active = 0.22; this.t = 0;
    this.dmg = 12; this.knock = 160; this.shape = 'pillar'; this.fired = false; this.done = false; this.hit = false; this.owner = null;
    Object.assign(this, o);
  }
  box() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  update(dt, world) {
    this.t += dt;
    if (!this.fired && this.t >= this.delay) {
      this.fired = true;
      world.audio.play(this.shape === 'ring' ? 'bellRing' : 'pillar', { vol: 0.7 });
      world.fx.zoneBurst(this);
      world.camera.addTrauma(0.2);
    }
    if (this.fired && !this.hit && this.t < this.delay + this.active) {
      const p = world.player;
      if (rectsOverlap(this.box(), p.hurtbox())) {
        const r = Combat.hurtPlayer(world, { dmg: this.dmg, dirX: sign(p.cx - (this.x + this.w / 2)) || 1, knock: this.knock, parryable: false, srcX: this.x + this.w / 2, src: this.owner, kind: 'zone' });
        if (r === 'hit' || r === 'blocked') this.hit = true;
      }
    }
    if (this.t >= this.delay + this.active) this.done = true;
  }
  /** 0..1 telegraph progress for the renderer */
  get progress() { return Math.min(1, this.t / this.delay); }
}
