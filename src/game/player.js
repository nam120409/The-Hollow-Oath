// The Oathbreaker: movement + combat state machine.
// States: normal, dash, attack, charge, parry, cast, hurt, dead.
// All timings are in seconds and advance by the fixed simulation step.
import { clamp, approach, sign, rectsOverlap, lerp, TILE } from '../core/util.js';
import { Combat } from './combat.js';
import { Projectile } from './projectiles.js';

export class Player {
  constructor(world) {
    this.world = world;
    this.d = world.data.player;
    this.w = this.d.w; this.h = this.d.h;
    this.weapons = { gravekeeper: true, kings_ruin: !!world.save?.weapons?.kings_ruin };
    this.weaponId = 'gravekeeper';
    this.reset(0, 0, true);
  }

  get weapon() { return this.world.data.weapons[this.weaponId]; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get oathActive() { return this.oathOn; }
  get timeScale() { return this.oathOn ? this.d.oath.speedMul : 1; }

  reset(x, y, full = false) {
    const d = this.d;
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.alive = true; this.grounded = false;
    this.state = 'normal'; this.stateT = 0;
    const maxHp = d.maxHp + (this.world.save?.hpBonus || 0);   // Stage 02 boss reward is a permanent HP bonus
    this.hp = full || this.hp <= 0 ? maxHp : this.hp;
    this.maxHp = maxHp;
    this.coyote = 0; this.jumpBuf = 0; this.jumping = false; this.dropT = 0;
    this.dashCd = 0; this.dashDir = 1; this.dashT = 0; this.dashInvuln = 0; this.airDashes = d.dash.airDashes;
    this.iframes = 0; this.flash = 0;
    this.atk = null; this.comboIdx = 0; this.attackCd = 0; this.comboResetT = 0;
    this.charge = null;
    this.parry = null; this.parryCd = 0; this.counterT = 0;
    this.castT = 0; this.castFired = false; this.boltCd = 0;
    this.soul = d.soul.max; this.soulFrac = 0;
    this.flasks = this.world.maxFlasks; this.drinkT = 0;
    this.posture = 0; this.postureT = 0; this.vulnT = 0;   // Sekiro-style guard meter: blocking fills it, a full meter breaks the guard
    this.specialCd = 0; this.swapCd = 0;
    this.hurtT = 0; this.deadT = 0;
    this.oath = 0; this.oathOn = false; this.oathT = 0; this.oathFlash = 0;
    this.anim = { name: 'idle', t: 0, frame: 0 };
    this.lastSafe = { x, y }; this.safeT = 0;
    this.landSquash = 0; this.stepT = 0; this.fastFall = false;
    this.ghosts = [];
    this.lastActionT = 99; // time since a loud action (for enemy hearing)
  }

  // ------------------------------------------------------------------ state helpers
  setState(s) { this.state = s; this.stateT = 0; }
  hurtbox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get canAct() { return this.alive && (this.state === 'normal'); }

  addOath(n) {
    if (this.oathOn) { this.oathT = Math.min(this.d.oath.duration, this.oathT + this.d.oath.parryExtend * (n / this.d.oath.perParry)); return; }
    this.oath = clamp(this.oath + n, 0, this.d.oath.max);
    if (this.oath >= this.d.oath.max) this.activateOath();
  }
  activateOath() {
    const o = this.d.oath;
    this.oathOn = true; this.oathT = o.duration; this.oath = o.max; this.oathFlash = 0.6;
    this.hp = Math.min(this.maxHp, this.hp + o.healOnActivate);
    const w = this.world;
    w.audio.play('oathOn'); w.fx.screenFlash('#a8142a', 0.3, 0.22); w.camera.addTrauma(0.5);
    w.hitstop(0.12); w.fx.oathBurst(this);
    w.emit('oathOn');
  }
  deactivateOath() {
    this.oathOn = false; this.oath = 0; this.oathT = 0;
    this.world.audio.play('oathOff'); this.world.fx.oathFade(this);
  }

  // ------------------------------------------------------------------ main update
  update(dt) {
    const w = this.world, inp = w.input, d = this.d;
    this.px = this.x; this.py = this.y;
    this.lastActionT += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.tickPosture(dt);
    this.dashInvuln = Math.max(0, this.dashInvuln - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.parryCd = Math.max(0, this.parryCd - dt);
    this.boltCd = Math.max(0, this.boltCd - dt);
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.swapCd = Math.max(0, this.swapCd - dt);
    this.counterT = Math.max(0, this.counterT - dt);
    this.oathFlash = Math.max(0, this.oathFlash - dt);
    this.landSquash = Math.max(0, this.landSquash - dt);
    this.dropT = Math.max(0, this.dropT - dt);
    if (this.comboResetT > 0 && (this.comboResetT -= dt) <= 0) this.comboIdx = 0;
    if (this.soul < d.soul.max) { this.soulFrac += d.soul.regen * dt; if (this.soulFrac >= 1) { this.soulFrac -= 1; this.soul = Math.min(d.soul.max, this.soul + 1); } }
    if (this.oathOn) { this.oathT -= dt; if (this.oathT <= 0) this.deactivateOath(); }

    if (!this.alive) { this.updateDead(dt); return; }

    switch (this.state) {
      case 'normal': this.updateNormal(dt); break;
      case 'dash': this.updateDash(dt); break;
      case 'attack': this.updateAttack(dt); break;
      case 'charge': this.updateCharge(dt); break;
      case 'parry': this.updateParry(dt); break;
      case 'cast': this.updateCast(dt); break;
      case 'drink': this.updateDrink(dt); break;
      case 'hurt': this.updateHurt(dt); break;
    }
    this.environment(dt);
    this.updateAnim();
    // dash ghosts for afterimages
    for (let i = this.ghosts.length - 1; i >= 0; i--) { this.ghosts[i].life -= dt; if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1); }
  }

  // ------------------------------------------------------------------ shared physics
  gravityStep(dt, mul = 1) {
    const g = w_g(this.world);
    const gm = this.vy > 0 ? g.fallMul : 1;
    this.vy = Math.min(g.maxFall, this.vy + g.gravity * gm * mul * dt);
  }

  moveBody(dt) {
    const tm = this.world.level.tm;
    const wasGrounded = this.grounded;
    const hitX = tm.moveX(this, this.vx * dt);
    if (hitX) this.vx = 0;
    const prevVy = this.vy;
    const r = tm.moveY(this, this.vy * dt, this.dropT > 0);
    if (r === 1) {
      this.vy = 0; this.grounded = true;
      if (!wasGrounded) this.onLand(prevVy);
    } else {
      if (r === -1) this.vy = 0;
      this.grounded = this.vy >= 0 && tm.onGround(this, this.dropT > 0);
      if (this.grounded && !wasGrounded) { this.vy = 0; this.onLand(prevVy); }
    }
    if (this.grounded) { this.coyote = this.d.coyote; this.airDashes = this.d.dash.airDashes; this.jumping = false; }
    else this.coyote -= dt;
  }

  onLand(vy) {
    const w = this.world;
    if (vy > 120) {
      const power = clamp((vy - 120) / 260, 0, 1);
      w.fx.dust(this.cx, this.y + this.h, 4 + Math.round(power * 6), 0);
      w.audio.play('land', { vol: 0.35 + power * 0.5 });
      this.landSquash = 0.12;
      if (power > 0.7) w.camera.addTrauma(0.18);
    }
  }

  horizontal(dt, ax, speed, groundAccel, airAccel, groundDecel, airDecel) {
    const target = ax * speed;
    const acc = this.grounded ? groundAccel : airAccel;
    const dec = this.grounded ? groundDecel : airDecel;
    if (ax !== 0 && (sign(this.vx) === ax || this.vx === 0)) this.vx = approach(this.vx, target, acc * dt);
    else if (ax !== 0) this.vx = approach(this.vx, target, (acc + dec) * dt); // quick turn-around
    else this.vx = approach(this.vx, 0, dec * dt);
  }

  // ------------------------------------------------------------------ buffered actions
  /**
   * Start the next buffered action that is currently allowed (priority: parry, dash, special, light, heavy, bolt).
   * `only` restricts which actions may start (used by cancel windows). Returns true if the state changed.
   */
  tryActions(ax, only = null) {
    const inp = this.world.input, B = this.d.inputBuffer, ok = (n) => !only || only.has(n);
    if (ok('parry') && this.parryCd <= 0 && inp.consume('parry', B.parry)) { this.startParry(); return true; }
    if (ok('dash') && this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) { this.startDash(ax); return true; }
    if (ok('special') && this.specialCd <= 0 && inp.consume('special', B.special)) { this.startSpecial(); return true; }
    if (ok('light') && this.attackCd <= 0 && inp.consume('light', B.attack)) { this.startLight(); return true; }
    if (ok('heavy') && this.attackCd <= 0 && inp.consume('heavy', B.attack)) { this.startHeavy(); return true; }
    if (ok('heal') && this.flasks > 0 && this.hp < this.maxHp && inp.consume('heal', 0.1)) { this.startDrink(); return true; }
    if (ok('ranged') && this.boltCd <= 0 && this.soul >= 1 && inp.consume('ranged', B.ranged)) { this.startCast(); return true; }
    return false;
  }

  // ------------------------------------------------------------------ NORMAL
  updateNormal(dt) {
    const w = this.world, inp = w.input, d = this.d;
    const ax = inp.axisX();
    const ts = this.timeScale;
    if (ax !== 0) this.facing = ax;

    // --- action intents (priority order); every one reads the input buffer, so a press made
    //     during hit-stop, a recovery or a cooldown still fires the moment it is allowed.
    if (this.tryActions(ax)) return;
    if (inp.consume('swap', 0.1)) this.swapWeapon();

    // --- jump
    const jumpAge = inp.consumeAge('jump', d.buffer);
    if (jumpAge !== null) {
      if (inp.isDown('down') && this.grounded && w.level.tm.get(Math.floor(this.cx / TILE), Math.floor((this.y + this.h + 1) / TILE)) === 2) {
        this.dropT = 0.22; this.y += 1; this.grounded = false; this.jumpBuf = 0;
      } else this.jumpBuf = Math.max(this.jumpBuf, d.buffer - jumpAge);
    }
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    if (this.jumpBuf > 0 && this.coyote > 0) this.doJump();
    if (this.jumping && this.vy < -90 && !inp.isDown('jump')) { this.vy *= d.jumpCut; this.jumping = false; }

    // --- horizontal
    const sp = d.runSpeed * (this.oathOn ? 1.08 : 1);
    this.horizontal(dt, ax, sp, d.accel, d.airAccel, d.decel, d.airDecel);

    this.gravityStep(dt);
    this.moveBody(dt);

    // footsteps / run dust
    if (this.grounded && Math.abs(this.vx) > 50) {
      this.stepT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.2; w.fx.dust(this.cx - this.facing * 3, this.y + this.h, 1, -this.facing); w.audio.play('step', { vol: 0.12 }); }
    }
  }

  doJump() {
    const w = this.world;
    this.vy = -this.d.jumpVel; this.jumping = true; this.coyote = 0; this.jumpBuf = 0; this.grounded = false;
    w.fx.dust(this.cx, this.y + this.h, 5, 0);
    w.audio.play('jump');
    this.lastActionT = 0;
  }

  // ------------------------------------------------------------------ DASH
  startDash(ax) {
    const dd = this.d.dash, w = this.world;
    this.dashDir = ax !== 0 ? ax : this.facing; this.facing = this.dashDir;
    this.setState('dash'); this.dashT = 0;
    this.dashInvuln = dd.iframes; this.dashCd = dd.cooldown / this.timeScale;
    if (!this.grounded) this.airDashes--;
    this.vy = 0; this.charge = null; this.atk = null;
    w.audio.play('dash'); w.fx.dust(this.cx, this.y + this.h, 6, -this.dashDir);
    this.lastActionT = 0;
  }
  updateDash(dt) {
    const dd = this.d.dash, inp = this.world.input;
    this.dashT += dt;
    this.vx = this.dashDir * dd.speed * (this.oathOn ? 1.1 : 1);
    this.vy = 0;
    if (Math.floor(this.dashT * 60) % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, facing: this.facing, life: 0.22 });
    if (this.attackCd <= 0 && inp.consume('light', this.d.inputBuffer.attack)) { this.startDashAttack(); return; }
    const ja = inp.consumeAge('jump', this.d.buffer); if (ja !== null) this.jumpBuf = Math.max(this.jumpBuf, this.d.buffer - ja);
    this.moveBody(dt);
    if (this.dashT >= dd.time) {
      this.vx = this.dashDir * this.d.runSpeed * 0.85;
      this.setState('normal');
      if (this.jumpBuf > 0 && this.coyote > 0) this.doJump();
    }
  }

  // ------------------------------------------------------------------ ATTACKS
  startLight() {
    const wp = this.weapon;
    if (!this.grounded) return this.startAir();
    const idx = this.comboIdx % wp.light.length;
    this.beginAttack('light', wp.light[idx], idx);
  }
  startAir() {
    this.beginAttack('air', this.weapon.air, 0);
  }
  startDashAttack() {
    this.beginAttack('dashAtk', this.weapon.dashAttack, 0);
    this.vx = this.facing * this.weapon.dashAttack.lunge;
  }
  startHeavy() {
    if (!this.grounded) return this.startAir();
    this.setState('charge'); this.charge = { t: 0, full: false, released: !this.world.input.isDown('heavy') };
    this.atk = null; this.lastActionT = 0;
    this.world.audio.play('chargeStart');
  }
  startSpecial() {
    const sp = this.weapon.special;
    this.specialCd = this.d.special.cooldown;
    this.beginAttack('special', sp, 0);
    this.world.audio.play('special');
  }

  beginAttack(kind, def, idx) {
    const ts = this.timeScale * (this.d.pace || 1);   // fast-paced: every swing is a little quicker than the data says
    const counter = kind === 'light' && this.counterT > 0;
    if (counter) this.counterT = 0;
    const snap = counter ? this.d.parry.counterStartMul : 1;   // a counter leaves the blade faster than a normal swing
    this.atk = {
      kind, def, idx, t: 0,
      startup: def.startup / ts * snap, active: def.active / ts, recover: def.recover / ts,
      link: (def.link ?? def.recover * 0.4) / ts,              // seconds into recovery when the next action may begin
      hit: new Set(), fired: false, counter, hitAny: false, secondPass: false,
    };
    this.parry = null; this.charge = null;
    this.setState('attack');
    this.lastActionT = 0;
  }

  attackPhase(a) {
    return a.t < a.startup ? 'startup' : a.t < a.startup + a.active ? 'active' : 'recover';
  }

  updateAttack(dt) {
    const w = this.world, inp = w.input, a = this.atk, d = this.d, B = d.inputBuffer;
    a.t += dt;
    const phase = this.attackPhase(a);
    const total = a.startup + a.active + a.recover;
    const air = a.kind === 'air';
    const recT = a.t - a.startup - a.active;                    // time spent in recovery (negative before it)
    const frac = recT / a.recover;

    // The blade can still be turned while it is being drawn back: turn-around attacks.
    if (phase === 'startup' && (a.kind === 'light' || a.kind === 'heavy') && a.t < a.startup * 0.5) { const tx = inp.axisX(); if (tx) this.facing = tx; }

    if (phase !== 'recover' && !air) {
      // lunge forward in startup+active
      const lunge = a.def.lunge || 0;
      if (a.kind === 'dashAtk') this.vx = this.facing * lunge * (phase === 'active' ? 1 : 0.5);
      else if (a.kind !== 'special') this.vx = this.facing * lunge * (phase === 'startup' ? 0.4 : 1);
      else this.vx = approach(this.vx, 0, 900 * dt);
    } else if (!air) {
      this.vx = approach(this.vx, 0, 700 * dt);
    } else {
      const ax = inp.axisX();
      this.horizontal(dt, ax, d.runSpeed * 0.7, d.airAccel, d.airAccel, d.airDecel, d.airDecel);
    }

    // active hit window
    if (phase === 'active') {
      if (!a.fired) this.onAttackActive(a);
      this.doAttackHits(a);
      if (a.kind === 'special' && this.oathOn && !a.secondPass && a.t > a.startup + a.active * 0.5) { a.secondPass = true; a.hit.clear(); this.world.audio.play('swing3'); this.world.fx.slash(this.weaponId === 'kings_ruin' ? 'kslashHeavy' : 'slashSpin', this.cx, this.cy, -this.facing, true); }
    }

    // ---- cancels and chains. Presses come from the input buffer, so one made earlier still counts.
    if (a.kind !== 'special') {
      const early = phase === 'startup' && a.kind !== 'dashAtk';  // blade not committed yet: a guard may still come up
      if ((early || phase === 'recover') && this.parryCd <= 0 && inp.consume('parry', B.parry)) return this.startParry();
    }
    if (phase === 'recover') {
      const ax = inp.axisX();
      if (frac > 0.3 && this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) return this.startDash(ax);
      if (frac > 0.5 && this.grounded && inp.buffered('jump', d.buffer)) { inp.consume('jump', d.buffer); this.endAttack(false, 0); this.jumpBuf = d.buffer; this.coyote = d.coyote; this.doJump(); return; }
      // link point: earlier when the swing connected (hit-confirm cancel)
      if (!air && recT >= a.link * (a.hitAny ? 0.65 : 1)) {
        const wp = this.weapon;
        if (a.kind === 'light' && this.attackCd <= 0) {
          if (inp.consume('light', B.attack)) {
            const nxt = a.idx + 1 < wp.light.length ? a.idx + 1 : 0;   // after the finisher a fresh combo may start
            this.comboIdx = nxt; this.comboResetT = 0.9;
            if (ax) this.facing = ax;
            this.beginAttack('light', wp.light[nxt], nxt);
            return;
          }
          if (inp.consume('heavy', B.attack)) { this.endAttack(true, 0); return this.startHeavy(); }
        }
        if (this.tryActions(ax, CANCEL_SPECIAL)) return;
      }
    }

    if (!air) { this.gravityStep(dt); this.moveBody(dt); }
    else {
      this.gravityStep(dt);
      this.moveBody(dt);
      if (this.grounded && a.t > 0.05) { this.endAttack(false, 0.08); return; }
    }

    if (a.t >= total) this.endAttack(a.kind === 'light');
  }

  endAttack(isLight, cd) {
    const wp = this.weapon, a = this.atk;
    if (a && a.kind === 'light') {
      if (a.idx + 1 >= wp.light.length) { this.comboIdx = 0; this.comboResetT = 0; }
      else { this.comboIdx = a.idx + 1; this.comboResetT = 0.8; }
    }
    this.attackCd = cd ?? (a && a.kind === 'air' ? a.def.cooldown : wp.endCooldown ?? 0.12);
    if (a && a.kind === 'heavy') this.attackCd = 0.08;
    this.atk = null;
    this.setState('normal');
  }

  onAttackActive(a) {
    a.fired = true;
    const w = this.world, def = a.def;
    // the whoosh belongs to the first active frame, not to the start of the wind-up
    const snd = a.kind === 'light' ? (this.weaponId === 'kings_ruin' ? 'swingHeavy' : 'swing' + (a.idx + 1)) : a.kind === 'heavy' ? 'swingHeavy' : a.kind === 'special' ? null : 'swing1';
    if (snd) w.audio.play(snd);
    const fxName = def.fx;
    if (fxName) {
      const ox = this.facing * (a.kind === 'special' ? 0 : 6);
      w.fx.slash(fxName, this.cx + ox, this.cy + (def.offY || 0) * 0.5, this.facing, this.oathOn);
    }
    // King's Ruin heavy: ground shockwave
    if (a.kind === 'heavy' && def.shockwave) this.spawnShockwave(this.facing, def.dmg * 0.55, 150, 90, 6);
    // Specials
    if (a.kind === 'special') {
      w.camera.addTrauma(def.shake || 0.4);
      if (this.weaponId === 'kings_ruin') {
        const range = def.waveRange * (this.oathOn ? 1.5 : 1);
        this.spawnShockwave(1, def.dmg, def.waveSpeed, range, 12);
        this.spawnShockwave(-1, def.dmg, def.waveSpeed, range, 12);
        w.fx.ring(this.cx, this.y + this.h, 28, '#ffd75a');
        w.fx.dust(this.cx, this.y + this.h, 10, 0);
      } else {
        w.fx.ring(this.cx, this.cy, def.radius * (this.oathOn ? 1.35 : 1) * 0.9, this.oathOn ? '#ff5a4a' : '#c4ecff');
      }
    }
  }

  spawnShockwave(dir, dmg, speed, range, h) {
    const w = this.world;
    w.projectiles.push(new Projectile({
      kind: 'kwave', team: 'player', x: this.cx + dir * 14, y: this.y + this.h - h, w: 14, h, vx: dir * speed, vy: 0,
      dmg, life: range / speed, armorBreak: true, knock: 220, poise: 40, pierce: true, parryable: false,
    }));
  }

  attackBox(a) {
    const def = a.def;
    if (a.kind === 'special' && this.weaponId === 'gravekeeper') {
      const r = def.radius * (this.oathOn ? 1.35 : 1);
      return { x: this.cx - r, y: this.cy - def.h / 2, w: r * 2, h: def.h };
    }
    if (a.kind === 'special') return { x: this.cx - 20, y: this.y + this.h - 18, w: 40, h: 22 };
    const reach = def.reach * (this.oathOn ? 1.12 : 1);
    const x = this.facing > 0 ? this.x + this.w - 2 : this.x + 2 - reach;
    const y = this.cy + (def.offY || 0) - def.h / 2;
    return { x, y, w: reach, h: def.h };
  }

  doAttackHits(a) {
    const w = this.world, def = a.def;
    const box = this.attackBox(a);
    this.hitbox = box;
    let any = false;
    for (const e of w.targets()) {
      if (a.hit.has(e) || !e.targetable()) continue;
      const hb = e.hurtbox();
      if (!rectsOverlap(box, hb)) continue;
      a.hit.add(e);
      const dirX = a.kind === 'special' && this.weaponId === 'gravekeeper' ? sign(e.cx - this.cx) || this.facing : this.facing;
      const dmg = def.dmg * (a.kind === 'special' && this.oathOn ? 1.25 : 1);
      Combat.hitEnemy(w, e, {
        dmg, poise: def.poise, knock: def.knock, dirX, hitstop: def.hitstop, shake: def.shake,
        armorBreak: !!def.armorBreak, counter: a.counter, kind: a.kind,
        big: a.kind === 'heavy' || a.kind === 'special' || (a.kind === 'light' && a.idx === this.weapon.light.length - 1),
        x: clamp(this.cx + this.facing * 16, hb.x, hb.x + hb.w), y: clamp(this.cy + (def.offY || 0), hb.y, hb.y + hb.h),
      });
      if (a.counter) a.counter = false;
      any = true;
    }
    for (const br of w.level.breakables) {
      if (br.broken || a.hit.has(br)) continue;
      if (rectsOverlap(box, br)) { a.hit.add(br); w.hitBreakable(br); any = true; }
    }
    // Slashes cut weak hostile projectiles (arrows and orbs) out of the air.
    for (const p of w.projectiles) {
      if (p.dead || p.team !== 'enemy' || !p.cuttable) continue;
      if (rectsOverlap(box, p.box())) { p.destroy(w); w.fx.hitSpark(p.x, p.y, this.facing, 0.5, '#c4ecff'); w.audio.play('parry', { vol: 0.4 }); }
    }
    if (any && !a.hitAny) {
      a.hitAny = true;
      // tiny recoil so heavy hits feel weighty
      if (this.grounded && a.kind !== 'dashAtk') this.vx -= this.facing * 18;
    }
  }

  // ------------------------------------------------------------------ CHARGE (heavy)
  updateCharge(dt) {
    const w = this.world, inp = w.input, c = this.charge, hv = this.weapon.heavy, d = this.d, B = d.inputBuffer;
    c.t += dt * this.timeScale;
    if (!inp.isDown('heavy')) c.released = true;
    if (this.parryCd <= 0 && inp.consume('parry', B.parry)) { this.charge = null; return this.startParry(); }
    if (this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) { this.charge = null; return this.startDash(inp.axisX()); }
    const ax = inp.axisX(); if (ax) this.facing = ax;
    this.horizontal(dt, ax, d.runSpeed * 0.3, d.accel, d.airAccel, d.decel, d.airDecel);
    this.gravityStep(dt); this.moveBody(dt);
    if (c.t >= hv.chargeMax && !c.full) { c.full = true; w.audio.play('chargeFull'); w.fx.sparkBurst(this.cx + this.facing * 8, this.cy, 10, this.oathOn ? '#ff5a4a' : '#c4ecff', 60); }
    if (this.charge.t > 0.05 && Math.random() < 0.3) w.fx.chargeMote(this.cx, this.cy, this.oathOn);
    // A tap swings after `tapTime` (the visible wind-up); holding longer charges extra damage.
    const tap = hv.tapTime ?? hv.chargeMin;
    if ((c.released && c.t >= tap) || c.t >= hv.chargeMax + 0.6) {
      const k = clamp((c.t - hv.chargeMin) / (hv.chargeMax - hv.chargeMin), 0, 1);
      const def = { ...hv, dmg: lerp(hv.dmgMin, hv.dmgMax, k), poise: hv.poise * (0.7 + k * 0.5) };
      this.charge = null;
      this.beginAttack('heavy', def, 0);
    } else if (!this.grounded && c.t > 0.05) { this.charge = null; this.setState('normal'); }
  }

  // ------------------------------------------------------------------ PARRY
  startParry() {
    const wp = this.weapon.parry, d = this.d.parry;
    const F = (sec) => Math.max(1, Math.round(sec * 60));       // windows are counted in whole steps: identical every time
    this.setState('parry');
    this.parry = {
      t: 0, f: 0, perfect: wp.perfect, blockEnd: d.block,
      perfectF: F(wp.perfect), blockF: F(d.block), recoverF: F(wp.recovery), endF: F(d.block) + F(wp.recovery),
      success: false, blocked: false,
    };
    this.parryCd = wp.cooldown + 0.1;
    this.charge = null; this.atk = null;
    this.world.audio.play('parryRaise');
    this.lastActionT = 0;
  }
  updateParry(dt) {
    const p = this.parry, inp = this.world.input, d = this.d, B = d.inputBuffer;
    p.t += dt; p.f++;
    this.vx = approach(this.vx, 0, 1400 * dt);
    if (p.success) {
      // perfect parry: the very next press is the counter, no waiting for the guard to drop
      if (this.attackCd <= 0 && inp.consume('light', B.attack)) return this.startLight();
      if (this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) return this.startDash(inp.axisX());
    } else if (p.f >= p.blockF && !p.blocked) {
      // failed / whiffed parry: the recovery can be cancelled once its first part has passed
      const rf = (p.f - p.blockF) / p.recoverF;
      if (rf >= d.parry.whiffDashAt && this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) return this.startDash(inp.axisX());
      if (rf >= d.parry.whiffAttackAt && this.attackCd <= 0 && inp.consume('light', B.attack)) return this.startLight();
    }
    this.gravityStep(dt); this.moveBody(dt);
    if (p.f >= p.endF) { this.parry = null; this.setState('normal'); }
  }
  get parryActive() { return this.state === 'parry' && !!this.parry && this.parry.f < this.parry.blockF; }
  get inPerfectWindow() { return this.state === 'parry' && !!this.parry && this.parry.f < this.parry.perfectF; }
  onPerfectParry() {
    const p = this.parry; if (!p) return;
    p.success = true;
    p.endF = p.f + Math.round(this.d.parry.successRecover * 60);   // a perfect parry skips the guard recovery
    this.counterT = this.d.parry.counterWindow;
    this.parryCd = 0;
    this.addOath(this.d.oath.perParry);
    this.relievePosture(this.d.posture ? this.d.posture.parryRelief : 0);
    this.iframes = Math.max(this.iframes, 0.25);
  }
  /** A non-perfect block landed: the guard did its job, so it is not punished with the full recovery. */
  onBlockedHit() {
    const p = this.parry; if (!p) return;
    p.blocked = true;
    p.endF = Math.min(p.endF, p.f + Math.round(this.d.parry.blockRecover * 60));
  }

  // ------------------------------------------------------------------ CAST (ranged)
  /** Healing flask: a slow, committed drink. The charge is spent on the first sip; being hit mid-drink wastes it. Nothing cancels it. */
  startDrink() {
    this.atk = null; this.charge = null; this.parry = null;
    this.flasks--;   // Soulslike: the flask is spent the moment you raise it. A hit during the drink wastes it.
    this.setState('drink'); this.drinkT = 0; this.drinkDone = false; this.lastActionT = 0;
    this.world.audio.play('windup', { vol: 0.25 });
  }
  updateDrink(dt) {
    const w = this.world, inp = w.input, f = this.d.flask, B = this.d.inputBuffer;
    this.drinkT += dt;
    const ax = inp.axisX(); if (ax !== 0) this.facing = ax;
    this.horizontal(dt, ax, this.d.runSpeed * f.walk, this.d.accel, this.d.airAccel, this.d.decel, this.d.airDecel);
    this.gravityStep(dt); this.moveBody(dt);
    if (!this.drinkDone && this.drinkT >= f.time) {
      this.drinkDone = true;
      const h = this.heal(f.heal);
      w.audio.play('heal'); w.fx.sparkBurst(this.cx, this.cy, 14, '#d42a3c', 70); w.fx.number(this.cx, this.y - 8, '+' + Math.round(h), '#ff7a6a');
      w.emit('flask');
    }
    // committed: no parry or dash out of a drink (it used to cancel for free). The tail is a vulnerable recovery.
    void B;
    if (this.drinkT >= f.time + (f.tail ?? 0.2)) this.setState('normal');
  }

  startCast() {
    this.atk = null; this.charge = null;
    this.setState('cast'); this.castT = 0; this.castFired = false;
    this.lastActionT = 0;
  }
  updateCast(dt) {
    const w = this.world, inp = w.input, b = this.d.soul.bolt;
    this.castT += dt * this.timeScale;
    const ax = inp.axisX();
    this.horizontal(dt, ax * 0.0, 0, this.d.accel, this.d.airAccel, this.d.decel * 0.6, this.d.airDecel);
    this.gravityStep(dt, this.grounded ? 1 : 0.4); this.moveBody(dt);
    if (!this.castFired && this.castT >= 0.11) {
      this.castFired = true;
      this.soul -= 1; this.boltCd = b.cooldown;
      const oath = this.oathOn;
      w.projectiles.push(new Projectile({
        kind: oath ? 'boltOath' : 'bolt', team: 'player', x: this.cx + this.facing * 12 - 4, y: this.y + this.h * 0.38 - 3, w: 8, h: 6,
        vx: this.facing * b.speed * (oath ? 1.2 : 1), vy: 0, dmg: b.dmg, poise: b.poise, life: b.life, knock: 40, pierce: oath, parryable: false,
      }));
      w.fx.muzzle(this.cx + this.facing * 12, this.y + this.h * 0.38, this.facing, oath);
      w.audio.play('bolt');
    }
    if (this.castFired) {
      const B = this.d.inputBuffer;
      if (this.parryCd <= 0 && inp.consume('parry', B.parry)) return this.startParry();
      if (this.dashCd <= 0 && (this.grounded || this.airDashes > 0) && inp.consume('dash', B.dash)) return this.startDash(ax);
    }
    if (this.castT >= 0.3) this.setState('normal');
  }

  swapWeapon() {
    if (this.swapCd > 0) return;
    const other = this.weaponId === 'gravekeeper' ? 'kings_ruin' : 'gravekeeper';
    if (!this.weapons[other]) return;
    this.weaponId = other; this.swapCd = this.d.swapCooldown; this.comboIdx = 0;
    this.world.audio.play('swap'); this.world.emit('weaponSwap', other);
    this.world.fx.sparkBurst(this.cx, this.cy - 4, 8, '#ffd75a', 60);
  }

  // ------------------------------------------------------------------ POSTURE (guard meter)
  tickPosture(dt) {
    const k = this.d.posture; if (!k) return;
    if (this.vulnT > 0) this.vulnT -= dt;
    if (this.postureT > 0) this.postureT -= dt;
    else if (this.posture > 0 && this.state !== 'parry') this.posture = Math.max(0, this.posture - k.regen * dt);
  }
  /** A non-perfect block lands: the guard fills. Returns true if it broke. */
  addPosture(n) {
    const k = this.d.posture; if (!k) return false;
    this.posture += n; this.postureT = k.regenDelay;
    if (this.posture < k.max) return false;
    this.posture = 0; this.guardBreak();
    return true;
  }
  /** Perfect parries bleed posture off: the reward for the risky play. */
  relievePosture(n) { if (this.d.posture) this.posture = Math.max(0, this.posture - n); }
  guardBreak() {
    const k = this.d.posture, w = this.world;
    this.atk = null; this.parry = null; this.charge = null;
    this.setState('hurt'); this.hurtT = k.breakStun; this.vulnT = k.breakStun + k.vulnerable;
    this.vx = -this.facing * 90; this.vy = -60; this.grounded = false;
    w.audio.play('armorBreak'); w.camera.addTrauma(0.6); w.hitstop(0.1);
    w.fx.sparkBurst(this.cx, this.cy, 14, '#cfcbd8', 100); w.fx.number(this.cx, this.y - 8, 'GUARD BROKEN', '#ff7a6a');
    w.emit('guardBroken');
  }

  // ------------------------------------------------------------------ HURT / DEATH
  /** Called by Combat when damage is actually taken. */
  onDamaged(dirX, knock, superArmor = false) {
    this.iframes = this.d.iframes;
    this.flash = 0.18;
    this.charge = null;
    if (this.state === 'attack' && this.atk && this.atk.kind === 'special') superArmor = true;
    if (this.hp <= 0) return this.die();
    if (superArmor) return;
    this.atk = null; this.parry = null;
    this.setState('hurt'); this.hurtT = this.d.hurtStun;
    this.vx = dirX * (this.d.knockSpeed * clamp(knock / 120, 0.5, 1.8));
    this.vy = this.grounded ? -120 : Math.min(this.vy, -40);
    this.grounded = false;
  }
  updateHurt(dt) {
    this.hurtT -= dt;
    this.vx = approach(this.vx, 0, 380 * dt);
    this.gravityStep(dt); this.moveBody(dt);
    if (this.hurtT <= 0) this.setState('normal');
  }
  die() {
    if (!this.alive) return;
    this.alive = false; this.hp = 0; this.deadT = 0; this.atk = null; this.charge = null; this.parry = null;
    this.state = 'dead'; this.stateT = 0;
    this.vy = -150; this.vx *= 0.3;
    if (this.oathOn) { this.oathOn = false; }
    this.world.audio.play('playerDie');
    this.world.camera.addTrauma(0.8);
    this.world.emit('playerDied');
  }
  updateDead(dt) {
    this.deadT += dt;
    this.vx = approach(this.vx, 0, 300 * dt);
    this.gravityStep(dt); this.moveBody(dt);
    this.updateAnim();
  }

  heal(n) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    return this.hp - before;
  }

  // ------------------------------------------------------------------ environment (hazards, pits)
  environment(dt) {
    const w = this.world, tm = w.level.tm;
    // remember last safe standing position (away from ledges)
    if (this.grounded && this.state !== 'hurt') {
      this.safeT += dt;
      if (this.safeT > 0.25 && tm.get(Math.floor((this.x - 6) / TILE), Math.floor((this.y + this.h + 2) / TILE)) !== 0 &&
          tm.get(Math.floor((this.x + this.w + 6) / TILE), Math.floor((this.y + this.h + 2) / TILE)) !== 0) {
        this.lastSafe.x = this.x; this.lastSafe.y = this.y;
      }
    } else this.safeT = 0;

    const hz = tm.hazardAt(this.x + 1, this.y + 2, this.w - 2, this.h - 2);
    if (hz && this.iframes <= 0 && this.dashInvuln <= 0) {
      const dmg = hz === 3 ? 12 : 9;
      Combat.environmentDamage(w, dmg, -this.facing, hz === 3 ? 'spikes' : 'fire');
    }
    if (this.y > w.level.height + 40) this.fellInPit();
  }
  fellInPit() {
    const w = this.world;
    w.audio.play('fall');
    this.hp -= 15;
    this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = 0; this.vy = 0;
    this.iframes = 1.2; this.flash = 0.3;
    this.state = 'normal'; this.atk = null; this.charge = null; this.parry = null;
    w.fx.screenFlash('#000', 0.6, 0.3);
    w.camera.snapTo(this);
    if (this.hp <= 0) { this.hp = 0; this.die(); }
  }

  // ------------------------------------------------------------------ animation selection
  updateAnim() {
    const a = this.anim;
    let name = 'idle', frame = 0, t = this.stateT;
    switch (this.state) {
      case 'normal':
        if (!this.grounded) name = this.vy < 0 ? 'jump' : 'fall';
        else if (this.landSquash > 0.06) name = 'land';
        else name = Math.abs(this.vx) > 12 ? 'run' : 'idle';
        break;
      case 'dash': name = 'dash'; frame = this.dashT < 0.08 ? 0 : 1; break;
      case 'attack': {
        const at = this.atk;
        const k = at.kind;
        name = k === 'light' ? 'light' + (at.idx + 1) : k === 'heavy' ? 'heavy' : k === 'air' ? 'air' : k === 'dashAtk' ? 'dashatk' : 'special';
        if (this.weaponId === 'kings_ruin' && k === 'light') name = at.idx === 0 ? 'light1' : 'light3';
        const ph = this.attackPhase(at);
        const rec = (at.t - at.startup - at.active) / at.recover;
        // anticipation (0,1) -> contact (2) -> follow-through (3) -> settle back to guard (4)
        frame = ph === 'startup' ? (at.t < at.startup * 0.55 ? 0 : 1) : ph === 'active' ? 2 : rec < 0.45 ? 3 : 4;
        break;
      }
      case 'charge': name = 'charge'; frame = this.charge && (this.charge.full || this.charge.t > 0.1) ? 1 : 0; t = this.charge ? this.charge.t : 0; break;
      case 'parry': name = this.parry && this.parry.success ? 'parryok' : 'parry'; frame = this.parry ? (this.parry.f < 3 ? 0 : this.parry.f < this.parry.blockF ? 1 : 2) : 0; break;
      case 'cast': name = 'cast'; frame = this.castT < 0.11 ? 0 : this.castT < 0.2 ? 1 : 2; break;
      case 'drink': name = 'cast'; frame = this.drinkT < 0.4 ? 0 : 1; break;
      case 'hurt': name = 'hurt'; break;
      case 'dead': name = 'dead'; frame = this.deadT < 0.15 ? 0 : this.deadT < 0.4 ? 1 : this.deadT < 0.8 ? 2 : 3; break;
    }
    if (a.name !== name) { a.name = name; a.t = 0; } else a.t += 1 / 60;
    a.frame = frame; a.stateT = t;
  }
}

const CANCEL_SPECIAL = new Set(['special', 'ranged']);
function w_g(world) { return world.data.world; }
