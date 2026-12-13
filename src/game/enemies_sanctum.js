// Stage 03 enemies (THE LAST SANCTUARY). They reuse the shared Enemy state machine, attack timeline, tokens, poise and tells
// (GOLD = parry, RED = dodge).
//   SANCTUM WARDEN  - halberd soldier: long parryable thrust, wide low sweep you must jump or dash.
//   WEEPING MOURNER - armoured statue that wakes when you pass: red overhead slam, gold backhand. Heavy poise, armour to break.
//   CHORISTER       - floating singer (Priest body): fans of three parryable shards, light pillars, blinks away when crowded.
import { sign, TILE } from '../core/util.js';
import { MeleeEnemy, Priest } from './enemies.js';
import { Projectile } from './projectiles.js';

export const SANCTUM_TYPES = new Set(['warden', 'mourner', 'chorister']);

export class Warden extends MeleeEnemy {
  pickAttack(dist) {
    const th = this.def.attacks.thrust;
    if (dist > th.range - 14) return 'thrust';                       // far: only the long thrust reaches
    return this.lastAtk === 'sweep' ? 'thrust' : (this.world.rng() < 0.5 ? 'sweep' : 'thrust');
  }
}

export class Mourner extends MeleeEnemy {
  resetState() {
    super.resetState();
    this.state = 'statue'; this.stateT = 0; this.facing = this.spawn.x % 2 ? 1 : -1;
  }
  targetable() { return this.alive && !this.hidden && this.state !== 'statue' && this.state !== 'waking'; }
  /** A statue never pulls a token and ignores everything until it wakes. */
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'statue') {
      this.vx = 0;
      if (p.alive && Math.abs(p.cx - this.cx) < d.trigger && Math.abs(p.cy - this.cy) < 60) {
        this.state = 'waking'; this.stateT = 0; this.faceTo(p.cx);
        w.audio.play('houndCharge', { vol: 0.6 }); w.camera.addTrauma(0.3); w.fx.dust(this.cx, this.y + this.h, 8, 0);
      }
      return;
    }
    if (this.state === 'waking') {
      this.vx = 0; this.faceTo(p.cx);
      if (this.stateT >= d.wake) { this.enterEngage(); this.atkCd = 0.4; }
      return;
    }
    super.think(dt);
  }
  pickAttack(dist) {
    const sl = this.def.attacks.slam;
    if (dist > sl.range - 6) return 'slam';
    return this.lastAtk === 'backhand' ? 'slam' : (this.world.rng() < 0.55 ? 'backhand' : 'slam');
  }
}

export class Chorister extends Priest {
  /** Three parryable shards in a narrow fan (the middle one is aimed). A perfect parry throws one back. */
  castOrb() {
    const w = this.world, o = this.def.orb, p = w.player;
    const sx = this.cx + this.facing * 8, sy = this.y + 6;
    const base = Math.atan2(p.cy - sy, p.cx - sx);
    for (let i = -1; i <= 1; i++) {
      const a = base + i * 0.26;
      w.projectiles.push(new Projectile({ kind: 'shardW', team: 'enemy', x: sx - 4, y: sy - 4, w: 8, h: 8, vx: Math.cos(a) * o.speed, vy: Math.sin(a) * o.speed, dmg: o.dmg, knock: 90, life: o.life, homing: 0, parryable: true, owner: this }));
    }
    w.audio.play('priestCast');
  }
}

export function createSanctumEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'warden': return new Warden(world, 'warden', spawn, index);
    case 'mourner': return new Mourner(world, 'mourner', spawn, index);
    case 'chorister': return new Chorister(world, 'chorister', spawn, index);
    default: throw new Error('Unknown sanctum enemy type ' + spawn.type);
  }
}
void sign; void TILE;
