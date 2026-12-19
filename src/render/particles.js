// FxSystem: every transient visual effect (sparks, dust, slashes, rings, floating numbers, flashes).
// Implements the `fx` interface the game logic calls (see combat.js / player.js / enemies.js / boss.js).
// Hard caps keep the effect count bounded: 420 particles, 14 numbers, 40 rings.
import { makeRng } from '../core/util.js';
import { Font } from './font.js';
import { glowSprite } from './world_art.js';
import { PixelFxBank } from './pixelfx_bank.js';

const MAX_PARTS = 420;
// enemy type -> death effect family (organic flesh, armoured plate, undead dust) and which ones release a soul
const DEATH_KIND = { soldier: 'undead', archer: 'organic', hound: 'organic', priest: 'undead', executioner: 'armored', penitent: 'undead', gargoyle: 'armored', bulwark: 'armored', warden: 'armored', mourner: 'armored', chorister: 'undead', forgehand: 'armored', slagbrute: 'armored' };
const SOUL = new Set(['forgehand', 'slagbrute', 'soldier', 'archer', 'priest', 'executioner', 'penitent', 'bulwark', 'warden', 'chorister', 'mourner']);
const DEBRIS = { organic: '#5a1018', armored: '#545262', undead: '#8a8794' };
// legacy call colours (set by the game logic) -> pixelfx recipe
const HIT_RECIPE = { '#ff5a4a': 'hit.flesh', '#ffd75a': 'hit.armor', '#c4ecff': 'hit.frost', '#ff9a3a': 'hit.ember', '#d42a3c': 'hit.hurt' };
const rgba = (hex, a = 1) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export class FxSystem {
  constructor(bank) {
    this.bank = bank;
    this.font = new Font();
    this.rng = makeRng(99); // visual-only randomness, never touches gameplay RNG
    this.parts = []; this.numbers = []; this.rings = []; this.slashes = []; this.stars = []; this.marks = []; this.glints = [];
    this.flash = { color: '#fff', a: 0, dur: 0.1, t: 0 };
    this.tm = null;
    this.glows = new Map();
    // pixelfx clips (hand-tuned pixel-art impacts). `plays` are the clips currently running.
    this.pfx = new PixelFxBank();
    this.plays = [];
    this.aura = null; this.kingAuraPlay = null;
  }

  /** Bake queued pixelfx clips within a small per-frame time budget. Returns true when done. */
  prewarm(ms = 4) { return this.pfx.prewarm(ms); }

  /**
   * Start a baked pixelfx clip. (x, y) is the point the effect is anchored to in world space; mirror = face left.
   * opts: scale, delay (s before it starts), loop (hold until handle.stop()), follow (fn -> {x, y, mirror}, re-anchors every tick).
   * Returns the play handle (truthy) or false when the recipe is unknown.
   */
  play(name, x, y, mirror = false, opts = {}) {
    if (!this.pfx.has(name)) return false;
    const seed = (this.rng() * this.pfx.seedCount(name)) | 0;
    const clip = this.pfx.clip(name, seed);
    if (this.plays.length >= 14) { const i = this.plays.findIndex((q) => !q.hold); this.plays.splice(i < 0 ? 0 : i, 1); }
    const pl = {
      clip, x, y: y + clip.height, mirror, t: 0, delay: opts.delay || 0, follow: opts.follow || null,
      hold: !!(opts.loop && clip.loop), ending: 0, fadeIn: opts.fadeIn || 0,
      stop() { if (!this.ending) this.ending = 0.0001; },
    };
    this.plays.push(pl);
    return pl;
  }

  bind(world) { this.tm = world.level.tm; }
  reset() { this.plays.length = 0; this.aura = null; this.kingAuraPlay = null; this.parts.length = 0; this.numbers.length = 0; this.rings.length = 0; this.slashes.length = 0; this.stars.length = 0; this.marks.length = 0; this.glints.length = 0; this.flash.a = 0; }

  glow(color, r) {
    const k = color + r;
    let g = this.glows.get(k);
    if (!g) { g = glowSprite(rgba(color, 1), r); this.glows.set(k, g); }
    return g;
  }

  // ------------------------------------------------------------------ spawn primitives
  _add(p) { if (this.parts.length >= MAX_PARTS) this.parts.shift(); this.parts.push(p); return p; }
  _p(x, y, vx, vy, life, color, o = {}) {
    return this._add({ x, y, vx, vy, life, max: life, color, size: 1, grav: 0, drag: 0, kind: 'px', bounce: 0, ...o });
  }

  // ------------------------------------------------------------------ fx interface
  number(x, y, text, color = '#fff') {
    if (this.numbers.length >= 14) this.numbers.shift();
    this.numbers.push({ x, y, text, color, t: 0, life: text.length > 3 ? 1.0 : 0.75, big: text.length > 3, dx: (this.rng() - 0.5) * 6 });
  }

  hitSpark(x, y, dirX, power = 0.6, color = '#ff5a4a') {
    const name = HIT_RECIPE[color] === 'hit.flesh' && power >= 1 ? 'hit.heavy' : HIT_RECIPE[color];
    if (name && this.play(name, x, y, dirX < 0)) return;
    const n = 5 + Math.round(power * 8);
    for (let i = 0; i < n; i++) {
      const a = (this.rng() - 0.5) * 2.2 + (dirX >= 0 ? 0 : Math.PI);
      const s = 70 + this.rng() * 150 * (0.5 + power);
      this._p(x, y, Math.cos(a) * s, Math.sin(a) * s - 20, 0.16 + this.rng() * 0.2, i % 3 === 0 ? '#fff1b0' : color, { kind: 'streak', drag: 5, grav: 160 });
    }
    this.glints.push({ x, y, t: 0, life: 0.12, r: 5 + power * 6, color });
  }

  sparkBurst(x, y, n, color, speed = 80) {
    n = Math.min(n, 50);
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2, s = speed * (0.35 + this.rng() * 0.8);
      this._p(x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.2, 0.3 + this.rng() * 0.4, color, { kind: 'px', size: this.rng() < 0.3 ? 2 : 1, grav: 120, drag: 2.5 });
    }
  }

  ring(x, y, r, color = '#fff') {
    if (this.rings.length >= 40) this.rings.shift();
    this.rings.push({ x, y, r, color, t: 0, life: 0.38 });
  }

  screenFlash(color, a = 0.3, dur = 0.12) {
    if (this.reduceFlash) a *= 0.25;
    if (a >= this.flash.a * (1 - this.flash.t / this.flash.dur) || this.flash.a <= 0) this.flash = { color, a, dur, t: 0 };
  }

  /** Counterattack landing: a crit-hit burst in tarnished gold. */
  counterBurst(x, y, dirX = 1) { if (!this.play('counter', x, y, dirX < 0)) this.ring(x, y, 24, '#ffd75a'); }

  /** Boss ground slam: shock ring, grit and a short column of dust. */
  slamImpact(x, feetY) { this.play('slam', x, feetY); }

  parryFlash(x, y, perfect, dirX = 1) {
    if (this.play(perfect ? 'parry' : 'block', x, y, dirX < 0)) return;
    if (perfect) {
      this.glints.push({ x, y, t: 0, life: 0.28, r: 22, color: '#ffd75a', star: true });
      this.ring(x, y, 28, '#fff1b0');
      this.sparkBurst(x, y, 22, '#ffd75a', 170);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this._p(x, y, Math.cos(a) * 190, Math.sin(a) * 190, 0.22, '#fff1b0', { kind: 'streak', drag: 6 }); }
    } else {
      this.glints.push({ x, y, t: 0, life: 0.14, r: 9, color: '#cfcbd8' });
      this.sparkBurst(x, y, 7, '#a19eb0', 90);
    }
  }

  dust(x, y, n = 4, dir = 0) {
    n = Math.min(n, 16);
    for (let i = 0; i < n; i++) {
      const sp = 14 + this.rng() * 36;
      this._p(x + (this.rng() - 0.5) * 8, y - 1, dir * sp * (0.6 + this.rng() * 0.6) + (this.rng() - 0.5) * sp, -8 - this.rng() * 22, 0.35 + this.rng() * 0.35,
        this.rng() < 0.5 ? '#8a7e86' : '#6b6068', { kind: 'puff', size: 1 + (this.rng() < 0.4 ? 1 : 0), drag: 3 });
    }
  }

  /** Sword slash. Clip name: slash.<shape>.<colour>; falls back to the old procedural sprite if no clip exists. */
  slash(name, x, y, facing, oath) {
    const shape = name === 'slashSpin' ? 'spin' : name;
    const v = oath ? 'o' : name.startsWith('k') ? 'k' : 'n';
    if (this.play(`slash.${shape}.${v}`, x, y, facing < 0)) return;
    const key = `fx.${name}.${oath ? 'o' : 'n'}`;
    const anc = this.bank.fxAnchors?.[`${name}.${oath ? 'o' : 'n'}`];
    if (!this.bank.has(key) || !anc) return;
    if (this.slashes.length > 8) this.slashes.shift();
    this.slashes.push({ key, x, y, facing: facing >= 0 ? 1 : -1, ox: anc.ox, oy: anc.oy, t: 0, life: 0.2 });
  }

  /** Enemy death: distinct burst per body type, a soul for the humanoid ones, and a few heavy bits of debris. */
  enemyDeath(e, dirX = 1) {
    const kind = DEATH_KIND[e.type] || 'organic';
    const floor = e.hover === undefined ? e.y + e.h : e.floorY;
    const delay = e.hover === undefined ? 0 : 0.22; // the hovering priest falls first
    const mirror = dirX < 0;
    if (!this.play(`death.${kind}`, e.cx, floor, mirror, { delay })) { this.ash(e.cx, e.cy, 18); return; }
    if (SOUL.has(e.type)) this.play('soul.rise', e.cx, floor, false, { delay: delay + 0.12 });
    const c = DEBRIS[kind];
    this.debris(e.cx, e.cy, kind === 'armored' ? 7 : 4, c);
  }

  /** Boss bell toll: expanding gold shock bands and a flare at the bell (falls back to a ring). */
  bellToll(b, scale = 1) { if (!this.play('boss.toll', b.cx, b.y + 24, false, { scale })) this.ring(b.cx, b.y + 20, 54 * scale, '#ffd75a'); }
  /** Phase transition: a crack runs through the bell and the boss. */
  phaseCrack(b) { if (!this.play('boss.crack', b.cx, b.y + b.h * 0.45, false)) this.sparkBurst(b.cx, b.y + 14, 40, '#ffd75a', 160); }
  /** Death sequence of the Bellkeeper: cracks spread, the bell splits and goes dark. */
  bossDeath(b) { if (!this.play('boss.death', b.cx, b.y + b.h, false)) this.sparkBurst(b.cx, b.cy, 50, '#ffd75a', 180); }

  /** Stage 03: the Hollow King's crown breaks (phase changes). */
  crownBurst(x, y) { if (!this.play('crown.burst', x, y, false)) this.sparkBurst(x, y, 30, '#fff1c8', 170); }
  /** The King's seal cracks open on the floor and a beam rises (his death). */
  sealShatter(x, y) { if (!this.play('seal.shatter', x, y, false)) this.sparkBurst(x, y - 10, 50, '#fff1c8', 190); }
  /** One pillar of pale light at the floor point (x, y). */
  pillarLight(x, y) { this.play('pillar.light', x, y, false); }
  /** Looping violet seal-fire around the King until he dies or goes inactive. */
  kingAura(b) {
    this.stopKingAura();
    this.kingAuraPlay = this.play('king.aura', b.cx, b.y + b.h, false, { loop: true, fadeIn: 0.4, follow: () => (b.alive && b.active ? { x: b.cx, y: b.y + b.h, mirror: false } : null) });
  }
  stopKingAura() { if (this.kingAuraPlay) { this.kingAuraPlay.stop(); this.kingAuraPlay = null; } }

  /** Oath awakens: a crimson burst at the feet and a looping aura that follows the hero until stopOathAura(). */
  oathBurst(p) {
    this.play('oath.burst', p.cx, p.y + p.h, false);
    this.stopOathAura();
    this.aura = this.play('oath.aura', p.cx, p.y + p.h, false, { loop: true, fadeIn: 0.25, follow: () => (p.oathOn && p.alive ? { x: p.cx, y: p.y + p.h, mirror: false } : null) });
  }
  stopOathAura() { if (this.aura) { this.aura.stop(); this.aura = null; } }
  oathFade(p) { this.stopOathAura(); this.play('oath.fade', p.cx, p.y + p.h, false); }

  muzzle(x, y, facing, oath) {
    const c = oath ? '#ff5a4a' : '#c4ecff';
    this.glints.push({ x, y, t: 0, life: 0.14, r: 8, color: c });
    for (let i = 0; i < 5; i++) this._p(x, y, facing * (60 + this.rng() * 90), (this.rng() - 0.5) * 70, 0.2, c, { kind: 'streak', drag: 4 });
  }

  chargeMote(x, y, oath) {
    const a = this.rng() * Math.PI * 2, r = 22 + this.rng() * 8;
    const c = oath ? '#ff5a4a' : '#7ec0e8';
    this._p(x + Math.cos(a) * r, y + Math.sin(a) * r, -Math.cos(a) * 80, -Math.sin(a) * 80, 0.28, c, { kind: 'px', size: 1 });
  }

  debris(x, y, n, color = '#6e4a38') {
    n = Math.min(n, 24);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 2.4, s = 60 + this.rng() * 120;
      this._p(x + (this.rng() - 0.5) * 10, y + (this.rng() - 0.5) * 12, Math.cos(a) * s, Math.sin(a) * s, 0.9 + this.rng() * 0.6,
        this.rng() < 0.4 ? '#3a2a22' : color, { kind: 'px', size: 1 + ((this.rng() * 2) | 0), grav: 520, bounce: 0.35, solid: true });
    }
  }

  ash(x, y, n = 12) {
    n = Math.min(n, 24);
    for (let i = 0; i < n; i++) {
      this._p(x + (this.rng() - 0.5) * 14, y + (this.rng() - 0.5) * 18, (this.rng() - 0.5) * 50, -20 - this.rng() * 50, 0.7 + this.rng() * 0.8,
        this.rng() < 0.3 ? '#a8142a' : this.rng() < 0.5 ? '#3a3945' : '#777485', { kind: 'px', size: this.rng() < 0.4 ? 2 : 1, grav: -10, drag: 1.2 });
    }
  }

  staggerStars(e) { if (this.stars.length > 6) this.stars.shift(); this.stars.push({ e, t: 0, life: 1.4 }); }
  alertMark(e) { if (this.marks.length > 6) this.marks.shift(); this.marks.push({ e, t: 0, life: 0.7 }); }

  tellFlash(e, parry) {
    const c = parry ? '#ffd75a' : '#ff3a3a';
    this.glints.push({ follow: e, x: 0, y: 0, t: 0, life: 0.2, r: parry ? 14 : 16, color: c, star: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this._p(e.cx + Math.cos(a) * 16, e.cy - 4 + Math.sin(a) * 16, -Math.cos(a) * 70, -Math.sin(a) * 70, 0.2, c, { kind: 'px', size: 1 }); }
  }

  zoneBurst(z) {
    const cx = z.x + z.w / 2, fy = z.y + z.h;
    if (z.shape === 'pillar' && z.fxColor === 'ivory') {
      this.pillarLight(cx, fy);
      this.ring(cx, fy - 2, 16, '#fff1c8');
      for (let i = 0; i < 8; i++) this._p(cx + (this.rng() - 0.5) * z.w * 0.7, fy - this.rng() * 6, (this.rng() - 0.5) * 24, -90 - this.rng() * 120, 0.35 + this.rng() * 0.3, i % 2 ? '#fffbea' : '#e6d49a', { kind: 'px', size: 1, grav: 100 });
    } else if (z.shape === 'pillar') {
      for (let i = 0; i < 18; i++) this._p(cx + (this.rng() - 0.5) * z.w * 0.8, fy - this.rng() * 6, (this.rng() - 0.5) * 30, -110 - this.rng() * 150, 0.4 + this.rng() * 0.3, i % 2 ? '#c4ecff' : '#7ec0e8', { kind: 'px', size: 1 + (i % 3 === 0 ? 1 : 0), grav: 120 });
      this.ring(cx, fy - 2, 18, '#c4ecff');
      this.glints.push({ x: cx, y: fy - z.h / 2, t: 0, life: 0.25, r: z.h * 0.7, color: '#7ec0e8' });
    } else if (z.shape === 'ring') {
      this.ring(cx, fy - 6, z.w / 2 + 6, '#ffd75a'); this.ring(cx, fy - 6, z.w / 2 - 4, '#fff1b0');
      this.sparkBurst(cx, fy - 6, 14, '#ffd75a', 130); this.dust(cx, fy, 6, 0);
    } else { this.dust(cx, fy, 10, 0); this.sparkBurst(cx, fy - 4, 10, '#cfcbd8', 120); }
  }

  // ------------------------------------------------------------------ simulation
  update(dt) {
    const tm = this.tm;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= p.kind === 'puff' ? k : 1; }
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (p.solid && tm) {
        if (tm.solidAtPx(nx, ny)) {
          if (Math.abs(p.vy) > 40 && p.bounce) { p.vy *= -p.bounce; p.vx *= 0.6; } else { p.vx = 0; p.vy = 0; p.grav = 0; }
          p.life = Math.min(p.life, 0.7);
          continue;
        }
      }
      p.x = nx; p.y = ny;
    }
    for (let i = this.plays.length - 1; i >= 0; i--) {
      const pl = this.plays[i];
      if (pl.follow) { const f = pl.follow(); if (f) { pl.x = f.x; pl.y = f.y + pl.clip.height; pl.mirror = !!f.mirror; } else pl.stop(); }
      if (pl.delay > 0) { pl.delay -= dt; continue; }
      pl.t += dt;
      if (pl.ending) { pl.ending += dt; if (pl.ending >= 0.18) this.plays.splice(i, 1); continue; }
      if (!pl.hold && pl.t >= pl.clip.duration + 1 / pl.clip.fps) this.plays.splice(i, 1);
    }
    for (let i = this.numbers.length - 1; i >= 0; i--) { const n = this.numbers[i]; n.t += dt; if (n.t >= n.life) this.numbers.splice(i, 1); }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.life) this.rings.splice(i, 1); }
    for (let i = this.slashes.length - 1; i >= 0; i--) { const s = this.slashes[i]; s.t += dt; if (s.t >= s.life) this.slashes.splice(i, 1); }
    for (let i = this.glints.length - 1; i >= 0; i--) { const g = this.glints[i]; g.t += dt; if (g.t >= g.life) this.glints.splice(i, 1); }
    for (let i = this.stars.length - 1; i >= 0; i--) { const s = this.stars[i]; s.t += dt; if (s.t >= s.life || !s.e.alive || s.e.state !== 'stagger') this.stars.splice(i, 1); }
    for (let i = this.marks.length - 1; i >= 0; i--) { const m = this.marks[i]; m.t += dt; if (m.t >= m.life) this.marks.splice(i, 1); }
    if (this.flash.a > 0) { this.flash.t += dt; if (this.flash.t >= this.flash.dur) this.flash.a = 0; }
  }

  // ------------------------------------------------------------------ drawing
  /** World-space effects. Called inside the camera transform (cx, cy = integer camera origin). */
  draw(ctx, cx, cy) {
    // slashes
    for (const s of this.slashes) {
      const idx = Math.min(2, Math.floor((s.t / s.life) * 3));
      const f = this.bank.frame(s.key, idx, s.facing < 0);
      if (!f) continue;
      const ox = s.facing < 0 ? f.width - s.ox : s.ox;
      ctx.globalAlpha = s.t / s.life > 0.7 ? 1 - (s.t / s.life - 0.7) / 0.3 : 1;
      ctx.drawImage(f, Math.round(s.x - cx - ox), Math.round(s.y - cy - s.oy));
    }
    ctx.globalAlpha = 1;
    // particles
    for (const p of this.parts) {
      const a = Math.min(1, (p.life / p.max) * 1.6);
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      ctx.fillStyle = p.color;
      if (a < 1) ctx.globalAlpha = a;
      if (p.kind === 'streak') {
        const l = Math.hypot(p.vx, p.vy) || 1, tx = (p.vx / l) * 3, ty = (p.vy / l) * 3;
        ctx.fillRect(x, y, 1, 1); ctx.fillRect(Math.round(x - tx), Math.round(y - ty), 1, 1);
        if (l > 90) ctx.fillRect(Math.round(x - tx * 1.8), Math.round(y - ty * 1.8), 1, 1);
      } else if (p.kind === 'puff') {
        const g = p.size + Math.floor((1 - p.life / p.max) * 3);
        ctx.fillRect(x, y, g, g);
      } else ctx.fillRect(x, y, p.size, p.size);
      ctx.globalAlpha = 1;
    }
    // pixelfx clips: baked right-facing, mirrored at draw time; crisp 1:1 pixels
    for (const pl of this.plays) {
      if (pl.delay > 0) continue;
      const c = pl.clip, n = c.frames.length;
      const f = c.frames[pl.hold || pl.ending ? Math.floor(pl.t * c.fps) % n : Math.min(n - 1, Math.floor(pl.t * c.fps))];
      if (!f || !f.canvas) continue;
      let a = c.fadeTail ? Math.min(1, (c.duration - pl.t) / c.fadeTail) : 1;
      if (pl.fadeIn) a = Math.min(a, pl.t / pl.fadeIn);
      if (pl.ending) a = Math.min(a, 1 - pl.ending / 0.18);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      const sx = Math.round(pl.x - cx), sy = Math.round(pl.y - cy);
      if (pl.mirror) { ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(f.canvas, f.x, sy + f.y); ctx.restore(); }
      else ctx.drawImage(f.canvas, sx + f.x, sy + f.y);
    }
    ctx.globalAlpha = 1;
    // rings (pixel circles)
    for (const r of this.rings) {
      const k = r.t / r.life, rad = r.r * (0.25 + 0.75 * Math.sqrt(k));
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = r.color; ctx.lineWidth = 1;
      ctx.save(); ctx.translate(Math.round(r.x - cx), Math.round(r.y - cy)); ctx.scale(1, 0.55);
      ctx.beginPath(); ctx.arc(0, 0, Math.round(rad), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    ctx.globalAlpha = 1;
    // additive glints
    ctx.globalCompositeOperation = 'lighter';
    for (const g of this.glints) {
      const k = g.t / g.life;
      const gx = g.follow ? g.follow.cx : g.x, gy = g.follow ? g.follow.cy - 4 : g.y;
      const spr = this.glow(g.color, 16);
      const sz = Math.round(g.r * 2 * (1 - k * 0.4));
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.drawImage(spr, Math.round(gx - cx - sz / 2), Math.round(gy - cy - sz / 2), sz, sz);
      if (g.star) {
        const L = Math.round(g.r * (1 - k)), x = Math.round(gx - cx), y = Math.round(gy - cy);
        ctx.fillStyle = '#fff'; ctx.globalAlpha = 1 - k;
        ctx.fillRect(x - L, y, L * 2 + 1, 1); ctx.fillRect(x, y - L, 1, L * 2 + 1);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // stagger stars & alert marks
    for (const s of this.stars) {
      const e = s.e;
      for (let i = 0; i < 3; i++) {
        const a = s.t * 6 + i * 2.094;
        ctx.fillStyle = i === 0 ? '#fff1b0' : '#ffd75a';
        const x = Math.round(e.cx + Math.cos(a) * 9 - cx), y = Math.round(e.y - 6 + Math.sin(a) * 3 - cy);
        ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
      }
    }
    for (const m of this.marks) {
      const e = m.e, y = Math.round(e.y - 12 - Math.min(m.t * 40, 4) - cy);
      this.font.draw(ctx, '!', Math.round(e.cx - 2 - cx), y, '#ff5a4a', { outline: '#0b0a10', alpha: 1 - Math.max(0, (m.t - 0.45) / 0.25) });
    }
  }

  /** Floating numbers drawn last in world space. */
  drawNumbers(ctx, cx, cy) {
    for (const n of this.numbers) {
      const k = n.t / n.life;
      const rise = n.big ? 14 * Math.sqrt(k) : 18 * Math.sqrt(k);
      const a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      this.font.draw(ctx, n.text, Math.round(n.x + n.dx - cx), Math.round(n.y - rise - cy), n.color, { align: 'center', outline: '#0b0a10', alpha: a });
    }
  }

  /** Full-screen colour flash (parry, damage, boss phase). */
  drawFlash(ctx, w, h) {
    const f = this.flash;
    if (f.a <= 0) return;
    ctx.globalAlpha = f.a * (1 - f.t / f.dur);
    ctx.fillStyle = f.color; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------------------- ambient weather
/** Rain streaks, drifting embers and ash. Screen-space, wraps around the view, parallax-aware. */
export class Ambient {
  constructor(w, h, seed = 5) {
    this.w = w; this.h = h; this.rng = makeRng(seed);
    this.rain = Array.from({ length: 90 }, () => this._drop(true));
    this.motes = Array.from({ length: 28 }, () => this._mote(true));
    this.lightning = 0; this.nextBolt = 8 + this.rng() * 8; this.time = 0;
  }
  _drop(init) {
    const r = this.rng;
    return { x: r() * (this.w + 60), y: init ? r() * this.h : -8, z: 0.6 + r() * 0.6, l: 4 + r() * 5 };
  }
  _mote(init) {
    const r = this.rng;
    return { x: r() * this.w, y: init ? r() * this.h : this.h + 4, vx: (r() - 0.5) * 8, vy: -(4 + r() * 12), t: r() * 6, c: r() < 0.5 ? '#ff9a3a' : '#a8142a', s: r() < 0.25 ? 2 : 1 };
  }
  update(dt, intensity = 1) {
    this.time += dt;
    for (const d of this.rain) {
      d.y += 210 * d.z * dt; d.x -= 52 * d.z * dt;
      if (d.y > this.h || d.x < -10) { Object.assign(d, this._drop(false)); d.x = this.rng() * (this.w + 60); }
    }
    if (this.snow) {
      if (!this.flakes) this.flakes = Array.from({ length: 170 }, () => ({ x: this.rng() * (this.w + 80), y: this.rng() * this.h, z: 0.4 + this.rng() * 0.9, p: this.rng() * 6 }));
      const wind = 70 + 45 * Math.sin(this.time * 0.35) + 30 * Math.sin(this.time * 1.9);
      this.wind = wind;
      for (const f of this.flakes) { f.y += (26 + 26 * f.z) * dt; f.x -= (wind * f.z + Math.sin(this.time * 2 + f.p) * 10) * dt; if (f.y > this.h + 2) { f.y = -3; f.x = this.rng() * (this.w + 80); } if (f.x < -6) f.x += this.w + 80; }
      this.lightning = 0; return;
    }
    for (const m of this.motes) {
      m.t += dt; m.x += (m.vx + Math.sin(m.t * 1.7) * 6) * dt; m.y += m.vy * dt;
      if (m.y < -4 || m.x < -4 || m.x > this.w + 4) Object.assign(m, this._mote(false));
    }
    this.lightning = Math.max(0, this.lightning - dt * 2.4);
    if (this.noRain) return;   // underground: no rain, no lightning
    this.nextBolt -= dt * intensity;
    if (this.nextBolt <= 0) { this.lightning = 0.6; this.nextBolt = 9 + this.rng() * 14; this.onBolt?.(); }
  }
  draw(ctx, camX = 0) {
    if (this.snow && this.flakes) {
      for (const f of this.flakes) { ctx.fillStyle = f.z > 0.95 ? 'rgba(255,255,255,0.9)' : f.z > 0.6 ? 'rgba(226,238,250,0.7)' : 'rgba(190,210,232,0.5)'; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.z > 1 ? 2 : 1, 1); }
      ctx.fillStyle = 'rgba(220,234,248,0.10)';
      for (let i = 0; i < 7; i++) { const y = (i * 53 + this.time * 40) % this.h, x = ((i * 97 - this.time * (260 + i * 30)) % (this.w + 120) + this.w + 120) % (this.w + 120) - 60; ctx.fillRect(Math.round(x), Math.round(y), 30 + i * 6, 1); }   // wind streaks
      return;
    }
    ctx.fillStyle = 'rgba(150,170,200,0.45)';
    if (!this.noRain) for (const d of this.rain) {
      const x = Math.round(d.x), y = Math.round(d.y), l = Math.round(d.l * d.z);
      ctx.fillRect(x, y, 1, l); if (d.z > 1) ctx.fillRect(x - 1, y + l, 1, 1);
    }
    for (const m of this.motes) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(m.t * 3);
      ctx.fillStyle = m.c; ctx.fillRect(Math.round(m.x - (camX * 0.1) % this.w), Math.round(m.y), m.s, m.s);
    }
    ctx.globalAlpha = 1;
  }
}
