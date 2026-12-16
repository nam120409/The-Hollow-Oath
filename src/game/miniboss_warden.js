// THE CHAINWARDEN - Hollow miniboss. Gaoler of the Fallen King: stands as a statue on the King's Isle until you walk past it.
//   GAOL SLAM  (GOLD)  - overhead smash of his lantern-cage. Parry it: he reels open.
//   CHAIN SWEEP (RED)  - long low whip along the floor. Jump or dash it.
//   HOOK       (RED)   - hurls a hooked chain along the ground. Jump it. A hook that misses leaves him tangled: the long punish window.
//   Below 50% he is enraged: faster, and the sweep chains straight into a slam.
// Built on the shared Enemy state machine (tells, poise, parry recoil). Extra states: statue, waking.
import { approach, sign } from '../core/util.js';
import { Enemy } from './enemies.js';
import { Projectile } from './projectiles.js';
import { setMiniGate } from './level.js';

export class Chainwarden extends Enemy {
  resetState() {
    super.resetState();
    this.state = 'statue'; this.isMini = true; this.enraged = false; this.lastMove = null; this.chain = null;
    this.tangled = 0; this.rattle = 0; this.facing = -1; this.atkCd = 0.6;
  }
  get engaged() { return this.alive && this.state !== 'statue'; }
  targetable() { return this.alive && !this.hidden && this.state !== 'statue' && this.state !== 'waking'; }
  get exposed() { return this.state === 'stagger' || this.state === 'tangled'; }

  onHit(h, info) {
    super.onHit(h, info);
    if (!this.enraged && this.alive && this.hp <= this.maxHp * 0.5) this.enrage();
  }
  enrage() {
    const w = this.world;
    this.enraged = true; this.rattle = 1;
    w.audio.play('bossRoar', { vol: 0.8 }); w.camera.addTrauma(0.8); w.fx.ring(this.cx, this.cy, 50, '#d42a3c'); w.fx.sparkBurst(this.cx, this.cy, 22, '#d42a3c', 130);
    w.emit('miniEnrage');
  }
  stagger(dirX, knock) { this.tangled = 0; super.stagger(dirX, knock); }
  die(h) {
    if (!this.alive) return;
    super.die(h);
    const w = this.world;
    w.fx.screenFlash('#ffd0c0', 0.35, 0.3); w.camera.addTrauma(0.9); w.hitstop(0.25);
    w.onMiniDefeated(this);
  }

  think(dt) {
    const w = this.world, p = w.player, d = this.def, tm = w.level.tm;
    this.rattle = Math.max(0, this.rattle - dt * 1.5);
    if (this.state === 'statue') {
      this.vx = 0;
      const trig = (w.stage.miniboss?.trigger ?? 0) * 16;
      if (p.alive && p.cx > trig && p.grounded && Math.abs(p.cy - this.cy) < 70) {
        this.state = 'waking'; this.stateT = 0; this.faceTo(p.cx);
        w.audio.play('bossRoar', { vol: 0.7 }); w.emit('miniIntro');
      }
      return;
    }
    if (this.state === 'waking') {
      this.vx = 0; this.faceTo(p.cx); this.rattle = 1;
      if (Math.floor(this.stateT * 6) !== Math.floor((this.stateT - dt) * 6)) { w.camera.addTrauma(0.25); w.fx.dust(this.cx, this.y + this.h, 3, 0); }
      if (this.stateT > 0.9 && !this._rung) { this._rung = true; w.audio.play('bossSlam', { vol: 0.8 }); w.camera.addTrauma(0.6); w.fx.ring(this.cx, this.y + this.h - 4, 56, '#cfcbd8'); }
      if (this.stateT >= d.wakeTime) { this._rung = false; this.enterEngage(); this.atkCd = 0.5; w.emit('miniFight'); }
      return;
    }
    if (this.state === 'tangled') {          // a hook that found nothing: the chain pins him to the floor
      this.vx = approach(this.vx, 0, 700 * dt);
      if (this.stateT >= d.tangleTime) this.enterEngage();
      return;
    }
    if (this.commonStates(dt)) return;
    if (this.inAttack()) { this.updateAttack(dt); return; }
    if (!p.alive) { this.vx = approach(this.vx, 0, 600 * dt); return; }

    this.faceTo(p.cx);
    const dx = p.cx - this.cx, dist = Math.abs(dx), dir = sign(dx);
    const sp = d.speed * (this.enraged ? 1.25 : 1);
    if (this.atkCd > 0) {
      if (dist > 58) this.walk(dir, sp, dt); else this.vx = approach(this.vx, 0, 700 * dt);
      return;
    }
    const name = this.chain || this.pickMove(dist);
    this.chain = null;
    const ad = d.attacks[name];
    if (dist > ad.range + 6 && name !== 'hook') { this.walk(dir, sp * 1.35, dt); return; }
    this.beginMove(name);
    void tm;
  }

  pickMove(dist) {
    const w = this.world, t = dist < 62 ? { slam: 4, sweep: 2.2, hook: 0.4 } : dist < 105 ? { sweep: 3, slam: 1.6, hook: 1.4 } : { hook: 3.4, sweep: 1 };
    if (this.lastMove) t[this.lastMove] = 0;
    let sum = 0; for (const k in t) sum += t[k];
    let r = w.rng() * sum;
    for (const k in t) { r -= t[k]; if (r <= 0) return k; }
    return 'slam';
  }

  beginMove(name) {
    const w = this.world, d = this.def.attacks, mul = this.enraged ? 0.85 : 1;
    this.lastMove = name;
    const a = { ...d[name], windup: d[name].windup * mul, recover: d[name].recover * (this.enraged ? 0.85 : 1) };
    if (name === 'slam') this.startAttack('slam', a, function () { w.camera.addTrauma(0.5); w.audio.play('bossSlam', { vol: 0.7 }); w.fx.dust(this.cx + this.facing * 30, this.y + this.h, 8, this.facing); w.fx.sparkBurst(this.cx + this.facing * 36, this.y + this.h - 4, 7, '#cfcbd8', 100); });
    else if (name === 'sweep') this.startAttack('sweep', a, function () { w.audio.play('enemySwing', { vol: 0.9 }); w.camera.addTrauma(0.35); w.fx.dust(this.cx + this.facing * 40, this.y + this.h, 7, this.facing); });
    else this.startAttack('hook', a, function () { this.throwHook(); });
  }

  endAttack(cd) {
    const name = this.atk?.name;
    super.endAttack(cd);
    this.atkCd = (this.enraged ? 0.35 : 0.75) + this.world.rng() * 0.4;
    if (name === 'hook') { this.state = 'tangled'; this.stateT = 0; this.tell = null; this.world.fx.number(this.cx, this.y - 20, 'TANGLED', '#ffd75a'); return; }
    if (this.enraged && name === 'sweep' && this.world.rng() < 0.6) { this.chain = 'slam'; this.atkCd = 0.12; }
  }

  throwHook() {
    const w = this.world, d = this.def.attacks.hook, dir = this.facing;
    w.audio.play('enemySwing', { vol: 0.8 }); w.camera.addTrauma(0.3);
    w.projectiles.push(new Projectile({
      kind: 'wave', team: 'enemy', x: this.cx + dir * 16 - 8, y: this.y + this.h - d.h, w: 16, h: d.h, vx: dir * d.speed, vy: 0,
      dmg: d.dmg, knock: 160, life: 1.8, parryable: false, owner: this,
    }));
  }
}
void setMiniGate;
