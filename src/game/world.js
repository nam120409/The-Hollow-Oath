// World: owns all gameplay entities and runs one fixed simulation step per update(dt).
// Pure logic (no DOM): the same class drives the browser game and the Node bots/tests.
import { makeRng, rectsOverlap, clamp, TILE } from '../core/util.js';
import { buildLevel, setGate, setMiniGate, breakWall } from './level.js';
import { Camera } from './camera.js';
import { Player } from './player.js';
import { createEnemy } from './enemies.js';
import { Boss } from './boss.js';
import { Regent } from './boss_regent.js';
import { createHollowEnemy, HOLLOW_TYPES } from './enemies_hollow.js';
import { HollowKing } from './boss_king.js';
import { createSanctumEnemy, SANCTUM_TYPES } from './enemies_sanctum.js';
import { createFoundryEnemy, FOUNDRY_TYPES } from './enemies_foundry.js';
import { Crownsmith } from './boss_smith.js';
import { createMusterEnemy, MUSTER_TYPES } from './enemies_muster.js';
import { Marshal } from './boss_marshal.js';
import { Zone } from './projectiles.js';

export const NULL_FX = new Proxy({}, { get: () => () => {} });
export const NULL_AUDIO = new Proxy({}, { get: () => () => {} });

export class World {
  constructor({ data, stage, input, audio = NULL_AUDIO, fx = NULL_FX, save = null, seed = 1337, startCheckpoint = 0, progress = null }) {
    this.data = data; this.stage = stage; this.stageNo = stage.no || 1; this.input = input; this.audio = audio; this.fx = fx;
    this.save = save || { weapons: {}, relicFound: false };
    this.save.fragments = this.save.fragments || [];
    this.loreSeen = new Set(this.save.lore || []);
    this.tutSeen = new Set(this.save.tutorial || []); // tutorial panels already shown
    this.pendingDialogue = null; this.nearNpc = null;
    this.npcs = (stage.npcs || []).map((n) => ({ ...n, px: n.x * TILE + 8, py: n.y * TILE, t: Math.random() * 6 }));
    this.pendingTutorial = null;                       // set on first entry; app opens the panel and freezes the world
    // The exit portal (a door of the Seal) wakes once the region's boss is down and its reward is taken. Entering it ends the region.
    this.portal = stage.portal ? { ...stage.portal, px: stage.portal.x * TILE + 8, py: stage.portal.y * TILE, open: 0, wake: false, near: false } : null;
    this.rewardTaken = false; this.restCp = null;
    this.emitters = (stage.emitters || []).map((e, i) => ({ ...e, id: i, t: e.offset || 0 }));   // periodic telegraphed hazards (vents, icicles, slag drops)
    this.rng = makeRng(seed);
    this.level = buildLevel(stage);
    this.camera = new Camera(this.level.width, this.level.height);
    this.player = new Player(this);
    this.enemies = []; this.boss = null; this.projectiles = []; this.zones = []; this.pickups = [];
    this.tokens = { max: 3, used: 0 };
    this.mode = 'play';            // play | dead | victory
    this.time = 0; this.hitstopT = 0; this.kills = 0; this.deaths = 0;
    this.checkpoint = startCheckpoint;
    this.killedAtCheckpoint = new Set(progress?.killed || []);
    this.takenPickups = new Set(progress?.taken || []);
    this.hint = null; this.deadT = 0; this.victoryT = -1; this.fightT = 0;
    this.onEvent = null; this.eventLog = [];
    this._targets = [];
    this.frozenInput = false;
    this.spawnAll();
    this.placePlayerAtCheckpoint(true);
  }

  // ------------------------------------------------------------------ setup
  spawnAll() {
    this.enemies = this.stage.enemies.map((s, i) => (MUSTER_TYPES.has(s.type) ? createMusterEnemy(this, s, i) : FOUNDRY_TYPES.has(s.type) ? createFoundryEnemy(this, s, i) : SANCTUM_TYPES.has(s.type) ? createSanctumEnemy(this, s, i) : HOLLOW_TYPES.has(s.type) ? createHollowEnemy(this, s, i) : createEnemy(this, s, i)));
    for (const e of this.enemies) if (this.killedAtCheckpoint.has(e.id)) { e.alive = false; e.state = 'dead'; e.deadT = 99; e.hidden = true; }
    const b = this.stage.boss;
    if (b) {
      const BossClass = b.kind === 'marshal' ? Marshal : b.kind === 'smith' ? Crownsmith : b.kind === 'king' ? HollowKing : b.kind === 'regent' ? Regent : Boss;
      this.boss = new BossClass(this, { x: b.x, y: b.y }, [b.arena[0] * TILE, b.arena[1] * TILE]);
      if (this.save.bossDefeated) { /* boss can be fought again in a new run */ }
    }
    this.pickups = this.level.pickups.map((p, i) => ({
      id: p.id || `${p.type}${i}`, type: p.type, lines: p.lines, x: p.px - 5, y: p.py - 12, w: 10, h: 10, vx: 0, vy: 0, t: Math.random() * 6,
      taken: false, grounded: true, drop: false,
    }));
    for (const p of this.pickups) if (this.takenPickups.has(p.id) && p.type !== 'relic') p.taken = true;
    for (const p of this.pickups) if (p.type === 'fragment' && this.save.fragments.includes(p.id)) p.taken = true;
    for (const p of this.pickups) if (p.type === 'vessel' && (this.save.vessels || []).includes(p.id)) p.taken = true;   // vessels are permanent   // lore fragments are permanent
    this.refreshMiniGate();
  }

  /** The miniboss gate stays shut while the miniboss lives; if it is already dead (and its relic not yet claimed) the relic is placed again. */
  refreshMiniGate() {
    const m = this.enemies.find((e) => e.isMini);
    if (!m || !this.level.miniGate) return;
    setMiniGate(this.level, m.alive);
    if (!m.alive && !this.save.link && !this.pickups.some((p) => p.id === 'miniReward')) this.dropMiniReward(m);
  }
  dropMiniReward(m) {
    this.pickups.push({ id: 'miniReward', type: 'wardenLink', x: m.cx - 7, y: m.y + m.h - 22, w: 14, h: 14, vx: 0, vy: 0, t: 0, taken: false, grounded: true, drop: false });
  }
  onMiniDefeated(m) {
    this.save.miniDefeated = true;
    setMiniGate(this.level, false); this.audio.play('gate');
    if (!this.save.link) this.dropMiniReward(m);
    this.emit('miniDefeated');
  }

  emit(name, data) {
    if (this.eventLog.length > 200) this.eventLog.shift();
    this.eventLog.push({ name, t: this.time });
    if (this.onEvent) this.onEvent(name, data);
  }

  /** Healing flask capacity: 2 at the start, +1 for the Regent's Seal, +1 for the Chainwarden's Link (max 4). */
  get maxFlasks() { return (this.data.player.flask?.base ?? 2) + (this.save.sigil ? 1 : 0) + (this.save.link ? 1 : 0); }   // the Ember no longer adds a flask: healing stays scarce

  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }

  targets() {
    const arr = this._targets; arr.length = 0;
    for (const e of this.enemies) if (e.alive && !e.hidden) arr.push(e);
    if (this.boss && this.boss.alive && this.boss.active) arr.push(this.boss);
    return arr;
  }

  // ------------------------------------------------------------------ checkpoints, death, respawn
  placePlayerAtCheckpoint(first = false) {
    const cp = this.level.checkpoints[this.checkpoint];
    const x = cp ? cp.px - this.player.w / 2 : this.level.start.x;
    const y = cp ? cp.py - this.player.h : this.level.start.y;
    this.player.reset(x, y, true);
    this.player.weapons.kings_ruin = this.player.weapons.kings_ruin || !!this.save.weapons?.kings_ruin;
    if (cp) cp.lit = true;
    this.camera.snapTo(this.player);
    if (first) for (let i = 0; i <= this.checkpoint; i++) this.level.checkpoints[i].lit = true;
  }

  /** Touching a flame sets the respawn point. The FIRST time it is lit it also rests you for free (no enemies return). */
  activateCheckpoint(cp) {
    if (!cp) return;
    const newly = !(cp.lit && this.checkpoint >= cp.index);
    cp.lit = true; cp.litT = 0;
    if (cp.index > this.checkpoint) this.checkpoint = cp.index;
    if (newly) this.rest(cp, true);
  }

  /** REST at a lit flame: health, flasks and soul return, and so does every ordinary foe you killed (the dead return).
   *  `free` = the first lighting: the world is spared. Minibosses and bosses stay dead. Pickups taken stay taken. */
  rest(cp, free = false) {
    const pl = this.player;
    pl.hp = pl.maxHp; pl.soul = this.data.player.soul.max; pl.flasks = this.maxFlasks; pl.posture = 0; pl.vulnT = 0;
    this.checkpoint = cp.index; cp.lit = true; cp.litT = 0;
    if (!free) {
      this.clearHostiles(); this.tokens.used = 0;
      for (const e of this.enemies) { if (e.isMini && !e.alive) continue; e.resetState(); e.hidden = false; }
    }
    this.killedAtCheckpoint = new Set(this.enemies.filter((e) => !e.alive).map((e) => e.id));
    for (const p of this.pickups) if (p.taken && p.type !== 'relic') this.takenPickups.add(p.id);
    this.audio.play('checkpoint'); this.fx.sparkBurst(cp.px, cp.py - 20, free ? 16 : 24, '#ffd75a', 70); this.fx.screenFlash('#ffd75a', 0.15, 0.2);
    this.emit(free ? 'checkpoint' : 'rest', cp);
  }

  respawn() {
    // Boss fight resets completely; ordinary enemies revive unless killed before the checkpoint.
    this.deaths++;
    this.clearHostiles();
    this.tokens.used = 0;
    for (const e of this.enemies) {
      if (this.killedAtCheckpoint.has(e.id)) continue;
      e.resetState(); e.hidden = false;
    }
    if (this.boss && !this.boss.defeated) {
      this.boss.resetState(); this.camera.lockMin = null; this.camera.lockMax = null; setGate(this.level, false);
    }
    for (const p of this.pickups) if (p.drop) p.taken = true;
    this.pickups = this.pickups.filter((p) => !p.drop);
    this.mode = 'play'; this.deadT = 0;
    this.refreshMiniGate();
    this.placePlayerAtCheckpoint();
    this.player.iframes = 1.0;
    this.emit('respawn');
  }

  clearHostiles(except) {
    this.projectiles = this.projectiles.filter((p) => p.team !== 'enemy');
    this.zones = [];
    void except;
  }

  // ------------------------------------------------------------------ drops and pickups
  spawnDrops(e) {
    const dr = e.def.drops; if (!dr) return;
    const r = this.rng;
    if (r() < dr.soul) this.dropItem('soul', e.cx, e.cy);
    if (r() < dr.heal) this.dropItem('ember', e.cx + (r() - 0.5) * 8, e.cy);
  }
  dropItem(type, x, y) {
    this.pickups.push({ id: 'drop' + this.pickups.length + '_' + Math.floor(this.time * 10), type, x: x - 4, y: y - 6, w: 8, h: 8, vx: (this.rng() - 0.5) * 70, vy: -120, t: 0, taken: false, grounded: false, drop: true });
  }
  hitBreakable(br) {
    br.hp--; br.shake = 0.25;
    const chip = br.secret ? br.chip : '#6e4a38';
    this.audio.play('wallHit'); this.fx.debris(br.x + br.w / 2, br.y + br.h / 2, br.secret ? 7 : 5, chip);
    if (br.secret) { br.revealed = true; this.fx.dust(br.x + br.w / 2, br.y + br.h * 0.5, 5 + (br.maxHp - br.hp) * 2, 0); }
    this.camera.addTrauma(0.15); this.hitstop(0.04);
    if (br.hp <= 0) {
      breakWall(this.level, br);
      this.audio.play('wallBreak'); this.camera.addTrauma(0.4);
      this.fx.debris(br.x + br.w / 2, br.y + br.h / 2, 24, chip); this.fx.dust(br.x + br.w / 2, br.y + br.h, 12, 0);
      this.emit('wallBroken', br);
    }
  }

  collect(p) {
    const pl = this.player;
    switch (p.type) {
      case 'heal': { const h = pl.heal(35); this.audio.play('heal'); this.fx.sparkBurst(pl.cx, pl.cy, 12, '#d42a3c', 60); this.fx.number(pl.cx, pl.y - 8, '+' + Math.round(h), '#ff7a6a'); break; }
      case 'ember': { const h = pl.heal(12); this.audio.play('pickup'); this.fx.number(pl.cx, pl.y - 8, '+' + Math.round(h), '#ff7a6a'); break; }
      case 'soul': pl.soul = Math.min(this.data.player.soul.max, pl.soul + 1); this.audio.play('pickupSoul'); this.fx.sparkBurst(p.x, p.y, 6, '#7ec0e8', 50); break;
      case 'relic':
        this.save.relicFound = true; this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 28, '#ffd75a', 110); this.fx.screenFlash('#ffd75a', 0.3, 0.3);
        this.emit('relic'); break;
      case 'fragment':
        if (!this.save.fragments.includes(p.id)) this.save.fragments.push(p.id);
        this.audio.play('relic', { vol: 0.6 }); this.fx.sparkBurst(p.x, p.y, 16, '#ff5a4a', 80);
        this.emit('fragment', p); break;
      case 'sigil': {
        const bonus = this.data.regent.hpBonus;
        if (!this.save.sigil) { pl.maxHp += bonus; this.save.hpBonus = (this.save.hpBonus || 0) + bonus; }   // the bonus is only ever added once
        this.save.sigil = true; pl.hp = pl.maxHp;
        this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 40, '#ff5a4a', 150); this.fx.screenFlash('#ff5a4a', 0.3, 0.3);
        this.emit('sigil', bonus); this.afterReward(p); break;
      }
      case 'crown': {
        const bonus = this.data.king.hpBonus;
        if (!this.save.crown) { pl.maxHp += bonus; this.save.hpBonus = (this.save.hpBonus || 0) + bonus; }   // only ever added once
        this.save.crown = true; pl.hp = pl.maxHp;
        this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 40, '#fff1c8', 150); this.fx.screenFlash('#fff1c8', 0.3, 0.3);
        this.emit('crown', bonus); this.afterReward(p); break;
      }
      case 'vessel': {   // permanent +10 max health, found off the main path
        this.save.vessels = this.save.vessels || [];
        if (!this.save.vessels.includes(p.id)) { this.save.vessels.push(p.id); pl.maxHp += 10; this.save.hpBonus = (this.save.hpBonus || 0) + 10; }
        pl.hp = pl.maxHp; this.audio.play('relic', { vol: 0.8 }); this.fx.sparkBurst(p.x, p.y, 26, '#9ad8ff', 110); this.fx.screenFlash('#9ad8ff', 0.2, 0.25);
        this.emit('vessel'); break;
      }
      case 'wardenLink': {   // the Chainwarden's relic: +1 healing flask, for good
        if (!this.save.link) { this.save.link = true; this.fx.sparkBurst(p.x, p.y, 36, '#cfcbd8', 140); }
        pl.flasks = this.maxFlasks; this.audio.play('relic'); this.fx.screenFlash('#cfcbd8', 0.3, 0.3);
        this.emit('linkGet'); break;
      }
      case 'standard': {   // the Marshal's Standard: +10 max health once, a full heal and full flasks
        if (!this.save.standard) { pl.maxHp += this.data.marshal.hpBonus; this.save.hpBonus = (this.save.hpBonus || 0) + this.data.marshal.hpBonus; }   // only ever added once
        this.save.standard = true; pl.hp = pl.maxHp; pl.flasks = this.maxFlasks;
        this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 40, '#9ad8ff', 150); this.fx.screenFlash('#cfe8ff', 0.3, 0.3);
        this.emit('standardGet'); this.afterReward(p); break;
      }
      case 'smithEmber': {
        if (!this.save.ember) { pl.maxHp += 10; this.save.hpBonus = (this.save.hpBonus || 0) + 10; }   // only ever added once
        this.save.ember = true; pl.hp = pl.maxHp; pl.flasks = this.maxFlasks;
        this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 40, '#ff9a3a', 150); this.fx.screenFlash('#ff9a3a', 0.3, 0.3);
        this.emit('emberGet'); this.afterReward(p); break;
      }
      case 'weapon':
        pl.weapons[p.weapon] = true; this.save.weapons = { ...(this.save.weapons || {}), [p.weapon]: true };
        pl.weaponId = p.weapon; this.audio.play('relic'); this.fx.sparkBurst(p.x, p.y, 40, '#ffd75a', 140);
        this.emit('weapon', p.weapon); this.afterReward(p); break;
    }
    p.taken = true;
    this.emit('pickup', p);
  }

  /** The boss reward was taken. Regions with a portal wake it; the final region goes straight to the victory screen and the ending. */
  afterReward() {
    this.rewardTaken = true;
    if (this.portal) { this.portal.wake = true; this.audio.play('gate'); this.camera.addTrauma(0.3); this.emit('portalWake', this.portal); }
    else this.victoryT = 3.2;
  }
  enterPortal() {
    if (this.mode !== 'play' || !this.portal) return;
    this.mode = 'portal'; this.emit('portalEnter', this.portal);
  }
  updateEmitters(dt) {
    const pl = this.player;
    for (const em of this.emitters) {
      em.t += dt;
      if (em.t < em.period) continue;
      em.t -= em.period;
      const [x, y, w, h] = em.r;
      if (Math.abs(pl.cx - (x + w / 2) * TILE) > 16 * TILE) continue;     // only where you can see and hear it
      this.zones.push(new Zone({ x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, delay: Math.max(0.8, em.tell || 0.9), active: em.active || 0.3, dmg: em.dmg || 12, knock: 170, shape: 'pillar', fxColor: em.kind === 'icicle' ? 'ivory' : undefined }));
    }
  }

  // ------------------------------------------------------------------ main step
  update(dt) {
    const pl = this.player, inp = this.input;
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      this.camera.update(dt, pl);
      return;
    }
    if (this.mode === 'victory' || this.mode === 'portal') return;
    inp.tick(dt);   // input buffer ages in simulated time only: hit-stop keeps presses alive
    this.time += dt;
    if (this.boss && this.boss.active && this.boss.alive) this.fightT += dt;

    // Player (frozen during the boss entrance and after victory is triggered)
    const lock = this.boss && this.boss.state === 'intro';
    if (lock) inp.locked = true;
    pl.update(dt);
    inp.locked = false;

    for (const e of this.enemies) e.update(dt);
    if (this.boss) this.boss.update(dt);

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(dt, this);
      if (p.dead) this.projectiles.splice(i, 1);
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.update(dt, this);
      if (z.done) this.zones.splice(i, 1);
    }
    this.updatePickups(dt);
    this.updateTriggers(dt);
    this.updateEmitters(dt);
    this.updateBreakables(dt);

    if (!pl.alive) {
      this.deadT += dt;
      if (this.deadT > 1.8 && this.mode === 'play') { this.mode = 'dead'; this.emit('deathScreen'); }
    }
    if (this.victoryT > 0) { this.victoryT -= dt; if (this.victoryT <= 0) { this.mode = 'victory'; this.emit('victory'); } }
    this.camera.update(dt, pl);
    // hostile tokens must never leak
    let used = 0; for (const e of this.enemies) if (e.token) used++;
    this.tokens.used = used;
  }

  updateBreakables(dt) { for (const b of this.level.breakables) if (b.shake > 0) b.shake -= dt; }

  updatePickups(dt) {
    const pl = this.player, tm = this.level.tm;
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.t += dt;
      if (!p.grounded) {
        p.vy += 700 * dt; p.vx *= Math.exp(-2 * dt);
        tm.moveX(p, p.vx * dt);
        if (tm.moveY(p, p.vy * dt) === 1) { p.vy = 0; p.vx = 0; p.grounded = true; }
        if (p.y > this.level.height + 20) p.taken = true;
      }
      // magnet for drops
      if (p.drop && pl.alive) {
        const dx = pl.cx - (p.x + p.w / 2), dy = pl.cy - (p.y + p.h / 2), d = Math.hypot(dx, dy);
        if (d < 40 && p.t > 0.4) { p.grounded = true; p.x += dx / d * 120 * dt; p.y += dy / d * 120 * dt; }
      }
      if (pl.alive && rectsOverlap({ x: p.x - 2, y: p.y - 2, w: p.w + 4, h: p.h + 4 }, pl.hurtbox())) {
        if (p.type === 'weapon' && p.t < 0.8) continue;
        this.collect(p);
      }
    }
    if (this.pickups.length > 80) this.pickups = this.pickups.filter((p) => !p.taken);
  }

  updateTriggers(dt) {
    const pl = this.player, lv = this.level;
    if (!pl.alive) return;
    const tx = pl.cx / TILE;
    // checkpoints
    for (const cp of lv.checkpoints) {
      cp.litT += dt;
      if (Math.abs(pl.cx - cp.px) < 14 && Math.abs(pl.y + pl.h - cp.py) < 20) this.activateCheckpoint(cp);
    }
    // prompts and lore
    this.hint = null;
    lv.prompts.forEach((p, i) => {
      if (this.pendingTutorial || tx < p.x || tx > p.x + p.w) return;
      const key = `${this.stageNo}:${i}`;
      if (this.tutSeen.has(key)) return;
      this.tutSeen.add(key);
      this.pendingTutorial = p.text;
      this.emit('tutorial', key);
    });
    this.nearNpc = null;
    for (const n of this.npcs) {
      if (Math.abs(pl.cx - n.px) < 30 && Math.abs(pl.y + pl.h - n.py) < 24) {
        this.nearNpc = n;
        if (!this.pendingTutorial && !this.pendingDialogue && pl.grounded && this.input.pressed('interact')) {
          const after = this.save.bossDefeated && n.after ? n.after : null;
          this.pendingDialogue = { name: n.name, pages: after || n.pages };
        }
      }
    }
    if (this.nearNpc && !this.pendingDialogue) this.hint = { kind: 'prompt', text: `E  TALK TO ${this.nearNpc.name}` };
    // portal
    const po = this.portal;
    if (po) {
      if (po.wake) po.open = Math.min(1, po.open + dt * 0.5);
      po.near = po.open >= 1 && Math.abs(pl.cx - po.px) < 26 && Math.abs(pl.y + pl.h - po.py) < 24;
      if (po.near && !this.nearNpc && !this.pendingTutorial && pl.grounded) {
        this.hint = { kind: 'prompt', text: `E  ENTER ${po.name || 'THE PORTAL'}` };
        if (this.input.pressed('interact')) this.enterPortal();
      }
    }
    if (!this.hint) lv.lore.forEach((l, i) => {
      if (this.hint || tx < l.x || tx > l.x + l.w) return;
      this.hint = { kind: 'lore', lines: l.text };
      if (!this.loreSeen.has(i)) { this.loreSeen.add(i); this.emit('lore', i); }
    });
    // rest at a lit flame (not mid boss-fight). The prompt yields to lore signs; the key always works.
    this.restCp = null;
    const fighting = !!(this.boss && this.boss.active && this.boss.alive);
    if (!fighting) for (const cp of lv.checkpoints) if (cp.lit && Math.abs(pl.cx - cp.px) < 22 && Math.abs(pl.y + pl.h - cp.py) < 20) this.restCp = cp;
    if (this.restCp && !this.nearNpc && !(po && po.near)) {
      if (!this.hint) this.hint = { kind: 'prompt', text: 'E  REST  (THE DEAD RETURN)' };
      if (pl.grounded && pl.state === 'normal' && !this.pendingTutorial && this.input.pressed('interact')) this.rest(this.restCp);
    }
    // boss trigger
    const b = this.boss, bs = this.stage.boss;
    if (b && b.state === 'dormant' && !b.defeated && pl.cx > bs.trigger * TILE && pl.grounded) this.startBossFight();
    if (b && b.state === 'dead' && !b.defeated) this.onBossDefeated();
  }

  startBossFight() {
    const b = this.boss, bs = this.stage.boss;
    this.camera.lockMin = bs.arena[0] * TILE; this.camera.lockMax = bs.arena[1] * TILE;
    setGate(this.level, true);
    this.audio.play('gate'); this.camera.addTrauma(0.5);
    this.activateCheckpoint(this.level.checkpoints.find((c) => c.id === bs.checkpoint));
    b.startFight();
    this.fightT = 0;
  }

  onBossDefeated() {
    const b = this.boss;
    b.defeated = true;
    setGate(this.level, false);
    this.camera.lockMin = null; this.camera.lockMax = null;
    this.save.bossDefeated = true;
    const bk = this.stage.boss.kind, rt = bk === 'marshal' ? { type: 'standard' } : bk === 'smith' ? { type: 'smithEmber' } : bk === 'king' ? { type: 'crown' } : bk === 'regent' ? { type: 'sigil' } : { type: 'weapon', weapon: this.data.boss.reward };
    this.pickups.push({ id: 'reward', ...rt, x: b.cx - 7, y: b.y + b.h - 22, w: 14, h: 14, vx: 0, vy: 0, t: 0, taken: false, grounded: true, drop: false });
    this.emit('rewardDropped');
  }

  // ------------------------------------------------------------------ small helpers for UI
  get bossActive() { return !!(this.boss && this.boss.active && this.boss.alive); }
}

export { Zone };
