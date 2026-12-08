// Autopilot bots that play the real World through scripted input.
//  - 'runner': walks right, jumps pits/walls, swings at anything in the way. Used for reachability.
//  - 'skilled': also parries parryable tells and dashes through dodge-only tells.
import { TILE } from '../src/core/util.js';

export class Bot {
  constructor(world, input, { skill = 'runner', godmode = false, goalX = null } = {}) {
    this.w = world; this.inp = input; this.skill = skill; this.god = godmode; this.goalX = goalX;
    this.t = 0; this.atkT = 0; this.tellSeen = new Map(); this.jumpHold = 0; this.dashT = 0;
    this.stuckT = 0; this.lastX = world.player.x; this.log = [];
    this.stats = { parries: 0, dodges: 0, attacks: 0, jumps: 0 };
  }
  hold(a, on) { this.inp.setDown(a, on); }
  step(dt) {
    const w = this.w, p = w.player, tm = w.level.tm, inp = this.inp;
    this.t += dt; this.atkT = Math.max(0, this.atkT - dt); this.dashT = Math.max(0, this.dashT - dt);
    if (this.god) { p.hp = p.maxHp; }
    if (!p.alive || w.mode !== 'play') { for (const a of ['left', 'right', 'jump', 'down']) this.hold(a, false); return; }
    this.rev = Math.max(0, (this.rev || 0) - dt);
    let dir = this.rev > 0 ? -1 : 1;
    // --- pick a target
    let tgt = null, best = 1e9;
    for (const e of w.targets()) {
      const dx = e.cx - p.cx, dy = Math.abs(e.cy - p.cy);
      if (dy > 30) continue;
      const d = Math.abs(dx);
      if (d < 120 && d < best && (dx > 0 || d < 70)) { best = d; tgt = e; }
    }
    // --- defence
    let defending = false;
    if (this.skill === 'skilled') {
      for (const e of w.targets()) {
        if (!e.tellOn) { this.tellSeen.delete(e); continue; }
        if (!this.tellSeen.has(e)) this.tellSeen.set(e, this.t);
        const since = this.t - this.tellSeen.get(e);
        const d = Math.abs(e.cx - p.cx);
        const lead = e.atk?.def?.windup ? Math.min(e.atk.def.windup * 0.75, 0.32) : 0.32;
        if (e.tell === "parry" && d > 62) continue;
        if (e.tell === 'parry' && since >= lead - 0.11 && p.state !== 'parry' && p.parryCd <= 0) { inp.tap('parry'); this.stats.parries++; defending = true; }
        else if (e.tell === 'dodge' && d < 90 && since >= lead - 0.14 && this.dashT <= 0 && p.dashCd <= 0) {
          inp.setDown('right', false); inp.setDown('left', false);
          inp.setDown(e.cx > p.cx ? 'left' : 'right', true); inp.tap('dash'); this.dashT = 0.5; this.stats.dodges++; defending = true;
        }
      }
    }
    if (defending || p.state === 'parry' || p.state === 'dash') return;

    // a careful player stops swinging once an enemy commits to an attack, so the parry/dodge stays available
    let hold = false;
    if (this.skill === 'skilled') for (const e of w.targets()) {
      const m = e.move; const rem = e.atk ? e.atk.def.windup - e.atk.t : m ? 0.6 - m.t : 9;
      if ((e.state === 'windup') && rem < 0.55 && Math.abs(e.cx - p.cx) < 110) hold = true;
    }
    // --- movement
    if (tgt && best < 60) {
      dir = Math.sign(tgt.cx - p.cx) || p.facing;
      const reach = tgt.isBoss ? 36 : 26;
      const near = best < reach;
      this.hold('left', false); this.hold('right', false);
      if (!near) this.hold(dir > 0 ? 'right' : 'left', true);
      else if (p.facing !== dir) { this.hold(dir > 0 ? 'right' : 'left', true); }
      if (near && !hold && this.atkT <= 0 && p.state === 'normal') { inp.tap('light'); this.atkT = 0.24; this.stats.attacks++; }
      if (!near && best > 40 && this.atkT <= 0 && p.soul > 0 && Math.random() < 0.01) inp.tap('ranged');
    } else {
      this.hold(dir > 0 ? 'left' : 'right', false); this.hold(dir > 0 ? 'right' : 'left', true);
    }
    // --- terrain: jump pits and walls
    const ahead = dir;
    const footY = p.y + p.h;
    const wallAhead = tm.solidAtPx(p.cx + ahead * 11, footY - 5) || tm.solidAtPx(p.cx + ahead * 11, footY - 14);
    const pitAhead = p.grounded && !tm.groundBelow(p.cx + ahead * 13, footY + 2);
    const spikeAhead = tm.hazardAt(p.cx + ahead * 12 - 1, footY - 6, 2, 8);
    if (p.grounded && (wallAhead || pitAhead || spikeAhead)) { this.hold('jump', true); this.jumpHold = 0.45; this.stats.jumps++; }
    else if (this.jumpHold > 0) { this.jumpHold -= dt; if (this.jumpHold <= 0) this.hold('jump', false); }
    else this.hold('jump', false);
    // long gaps: dash in the air once we are past the apex
    if (!p.grounded && p.vy > -40 && p.dashCd <= 0 && p.airDashes > 0 && !tm.groundBelow(p.cx + ahead * 30, footY + 4) && this.dashT <= 0) { inp.tap('dash'); this.dashT = 0.4; }
    // stuck detection
    if (Math.abs(p.x - this.lastX) > 4) { this.lastX = p.x; this.stuckT = 0; } else this.stuckT += dt;
    if (this.stuckT > 2 && this.rev <= 0) this.rev = 1.6;
    if (this.stuckT > 3 && this.log.length < 5) { this.log.push({ t: +this.t.toFixed(1), tx: +(p.x / TILE).toFixed(1), ty: +(p.y / TILE).toFixed(1), state: p.state, hp: p.hp }); this.stuckT = 0; }
  }
}
