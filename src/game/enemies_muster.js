// THE WINTER MUSTER enemies (stage 5). Shared Enemy state machine, attack tokens and tells (GOLD flash = parry it, RED flash = dodge it).
//   FROSTBOUND SOLDIER  - infantry still standing in rank. Frozen ones are STATUES until you come close (then they crack free).
//                         Slow, deliberate: long spear THRUST (gold) and a heavy OVERHEAD (red). Punishes a careless approach, not a patient one.
//   ICEBOUND EXECUTIONER - armoured. Heavy MAUL (red) with a very long recovery, and the maul bursts a frost spike a few steps AHEAD of the
//                         blow a moment later (dodging backwards is not free). Quick BACKHAND (gold). Armour breaks on perfect parries.
//   WINTER LONGBOW      - holds the far ground. Every shot is slow and telegraphed, long cooldown. Mixes a gold DIRECT arrow with a red
//                         ARROW RAIN that lands where you STOOD (area denial, not homing). Never fires inside 30px or without line of sight.
import { approach, sign, TILE } from '../core/util.js';
import { MeleeEnemy, Archer } from './enemies.js';
import { Projectile, Zone } from './projectiles.js';

export const MUSTER_TYPES = new Set(['frostsoldier', 'icebound', 'longbow']);
const ICE = '#c4ecff';

/** Floor row (pixels) under a point: scans down for the first solid or one-way tile. */
function floorBelow(world, px, py) {
  const tm = world.level.tm;
  for (let y = py; y < py + 200; y += 4) if (tm.groundBelow(px, y)) return Math.floor(y / TILE) * TILE;
  return py;
}

function iceDeath(e, big) {
  const w = e.world;
  w.fx.sparkBurst(e.cx, e.cy, big ? 26 : 16, ICE, big ? 150 : 120);
  w.fx.sparkBurst(e.cx, e.cy + 6, big ? 12 : 7, '#ffffff', 80);
  w.audio.play('armorBreak', { vol: big ? 0.6 : 0.35 });
}

// ======================================================================= FROSTBOUND SOLDIER
export class FrostSoldier extends MeleeEnemy {
  resetState() {
    super.resetState();
    if (this.spawn.frozen) { this.state = 'banked'; this.stateT = 0; this.facing = this.spawn.x % 2 ? 1 : -1; }
  }
  targetable() { return this.alive && !this.hidden && this.state !== 'banked' && this.state !== 'waking'; }
  think(dt) {
    const w = this.world, p = w.player, d = this.def;
    if (this.state === 'banked') {
      this.vx = 0;
      if (p.alive && Math.abs(p.cx - this.cx) < d.trigger && Math.abs(p.cy - this.cy) < 60) {
        this.state = 'waking'; this.stateT = 0; this.faceTo(p.cx);
        w.audio.play('armorBreak', { vol: 0.4 }); w.fx.sparkBurst(this.cx, this.cy, 10, ICE, 90); w.camera.addTrauma(0.12);
      }
      return;
    }
    if (this.state === 'waking') {
      this.vx = 0; this.faceTo(p.cx);
      if (Math.floor(this.stateT * 10) !== Math.floor((this.stateT - dt) * 10)) w.fx.sparkBurst(this.cx + (Math.random() - 0.5) * 10, this.cy + (Math.random() - 0.5) * 18, 1, ICE, 50);
      if (this.stateT >= d.wake) { this.enterEngage(); this.atkCd = 0.7; w.fx.sparkBurst(this.cx, this.cy, 14, ICE, 120); }
      return;
    }
    super.think(dt);
  }
  pickAttack(dist) {
    const a = this.def.attacks;
    if (dist > a.overhead.range + 6) return 'thrust';
    return this.lastAtk === 'overhead' ? 'thrust' : (this.world.rng() < 0.55 ? 'thrust' : 'overhead');
  }
  die(h) { const was = this.alive; super.die(h); if (was) iceDeath(this, false); }
}

// ======================================================================= ICEBOUND EXECUTIONER
export class Icebound extends MeleeEnemy {
  pickAttack() { return this.lastAtk === 'maul' ? 'backhand' : (this.world.rng() < 0.55 ? 'maul' : 'backhand'); }
  startAttack(name, def, onActive) {
    if (name === 'maul') onActive = function () {
      const w = this.world, f = this.facing, fr = this.def.frost;
      w.camera.addTrauma(0.45); w.audio.play('bossSlam', { vol: 0.55 });
      const hitX = this.cx + f * (def.reach - 6), fl = floorBelow(w, hitX, this.y + this.h - 6);
      w.fx.dust(hitX, fl, 7, f); w.fx.sparkBurst(hitX, fl - 4, 10, ICE, 110);
      const cx = this.cx + f * (def.reach + fr.dist);
      w.zones.push(new Zone({ x: cx - fr.w / 2, y: fl - fr.h, w: fr.w, h: fr.h, delay: fr.delay, active: 0.22, dmg: fr.dmg, knock: 170, shape: 'pillar', fxColor: 'ivory', owner: this }));
    };
    super.startAttack(name, def, onActive);
  }
  die(h) { const was = this.alive; super.die(h); if (was) iceDeath(this, true); }
}

// ======================================================================= WINTER LONGBOW
export class Longbow extends Archer {
  resetState() { super.resetState(); this.shotN = 0; this.mode = 'arrow'; }
  endAttack(cd) { super.endAttack(cd ?? this.def.cooldown + this.world.rng() * 0.7); }
  startAttack(name, def, onActive) {
    // every third draw is an arrow RAIN (red): slower, lands where you stood. The others are a direct gold-flash arrow.
    this.mode = this.shotN++ % 3 === 2 ? 'rain' : 'arrow';
    const d = this.def;
    def = this.mode === 'rain' ? { ...def, windup: d.shot.draw * 1.15, parryable: false } : { ...def, parryable: true };
    super.startAttack(name, def, this.fireShot);
  }
  fireShot() {
    if (this.mode === 'arrow') return this.fireArrow();
    const w = this.world, p = w.player, r = this.def.rain;
    const px = p.cx, fl = floorBelow(w, px, p.y + p.h - 4);
    const make = (x, delay) => w.zones.push(new Zone({ x: x - r.w / 2, y: fl - r.h, w: r.w, h: r.h, delay, active: 0.25, dmg: r.dmg, knock: 150, shape: 'pillar', fxColor: 'ivory', owner: this }));
    make(px, r.delay);
    make(px + sign(p.vx || this.facing) * 52, r.second);   // the second spike lands where you are heading
    w.audio.play('arrow', { vol: 0.7 }); w.fx.sparkBurst(this.cx + this.facing * 8, this.y + 8, 5, ICE, 80);
  }
  fireArrow() {
    const w = this.world, p = w.player, s = this.def.shot;
    const sx = this.cx + this.facing * 10, sy = this.y + 10;
    const dx = p.cx - sx, dy = p.y + p.h * 0.45 - sy;
    const dirx = sign(dx) === this.facing ? dx : this.facing * 40, len = Math.hypot(dirx, dy) || 1;
    w.projectiles.push(new Projectile({ kind: 'arrow', team: 'enemy', x: sx - 5, y: sy - 1.5, w: 10, h: 3, vx: dirx / len * s.speed, vy: dy / len * s.speed, dmg: s.dmg, knock: 100, life: 2.4, parryable: true, owner: this }));
    w.audio.play('arrow');
  }
  die(h) { const was = this.alive; super.die(h); if (was) iceDeath(this, false); }
}

export function createMusterEnemy(world, spawn, index) {
  switch (spawn.type) {
    case 'frostsoldier': return new FrostSoldier(world, 'frostsoldier', spawn, index);
    case 'icebound': return new Icebound(world, 'icebound', spawn, index);
    case 'longbow': return new Longbow(world, 'longbow', spawn, index);
    default: throw new Error('Unknown muster enemy type ' + spawn.type);
  }
}
void approach;
