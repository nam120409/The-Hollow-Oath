// UI: menus (title, settings, pause, death, victory, intro) and the in-game HUD.
// update() reads input and returns a command string for the app; draw*() only render.
import { VIEW_W, VIEW_H, clamp, lerp } from '../core/util.js';
import { makeCanvas } from '../render/pix.js';

const GOLD = '#ffd75a', CRIM = '#d42a3c', PALE = '#cfcbd8', DIM = '#777485', INK = '#0b0a10', BLUE = '#7ec0e8';

const CONTROLS = [
  ['A / D', 'MOVE'], ['SPACE', 'JUMP'], ['SHIFT', 'DASH'], ['J', 'LIGHT'], ['K', 'HEAVY'],
  ['L', 'SPECIAL'], ['I', 'BOLT'], ['O', 'PARRY'], ['Q', 'SWAP'], ['ESC', 'PAUSE'],
];

export class UI {
  constructor({ font, bank, save, audio, data }) {
    this.font = font; this.bank = bank; this.save = save; this.audio = audio; this.data = data;
    this.screen = 'title'; this.prev = 'title'; this.cursor = 0; this.t = 0; this.screenT = 0;
    this.toasts = []; this.sub = null; this.hpGhost = 1; this.bossShown = 0; this.bars = 0;
    this.bigCache = new Map(); this.introIdx = 0; this.confirmWipe = false; this.debug = false;
    this.fps = 60; this.deadFade = 0;
  }

  go(screen) { this.prev = this.screen; this.screen = screen; this.cursor = 0; this.screenT = 0; this.confirmWipe = false; }

  // ------------------------------------------------------------------ menu definitions
  items() {
    const s = this.save, st = s.settings;
    const slider = (label, key) => ({ label, kind: 'slider', get: () => st[key], set: (v) => { st[key] = clamp(Math.round(v * 10) / 10, 0, 1); this.applySettings(); } });
    switch (this.screen) {
      case 'title': return [
        ...(s.hasRun() ? [{ label: 'CONTINUE', cmd: 'continue' }] : []),
        { label: s.hasRun() ? 'NEW GAME' : 'START GAME', cmd: 'new' },
        { label: 'SETTINGS', goto: 'settings' },
      ];
      case 'pause': return [
        { label: 'RESUME', cmd: 'resume' }, { label: 'RESTART FROM CHECKPOINT', cmd: 'restart' },
        { label: 'SETTINGS', goto: 'settings' }, { label: 'MAIN MENU', cmd: 'menu' },
      ];
      case 'settings': return [
        slider('MASTER VOLUME', 'master'), slider('SOUND EFFECTS', 'sfx'), slider('MUSIC', 'music'), slider('SCREEN SHAKE', 'shake'),
        { label: this.confirmWipe ? 'PRESS AGAIN TO ERASE SAVE' : 'ERASE SAVE DATA', cmd: 'wipe', danger: true },
        { label: 'BACK', cmd: 'back' },
      ];
      case 'dead': return [{ label: 'RETRY FROM CHECKPOINT', cmd: 'retry' }, { label: 'MAIN MENU', cmd: 'menu' }];
      case 'victory': return [{ label: 'PLAY AGAIN', cmd: 'new' }, { label: 'MAIN MENU', cmd: 'menu' }];
      default: return [];
    }
  }
  applySettings() {
    const st = this.save.settings;
    this.audio.setVolumes({ master: st.master, sfx: st.sfx, music: st.music });
    this.onSettings?.(st);
  }

  // ------------------------------------------------------------------ input
  /** Returns a command ('new' | 'continue' | 'resume' | 'restart' | 'retry' | 'menu') or null. */
  update(dt, input) {
    this.t += dt; this.screenT += dt;
    for (let i = this.toasts.length - 1; i >= 0; i--) { this.toasts[i].t += dt; if (this.toasts[i].t > this.toasts[i].life) this.toasts.splice(i, 1); }
    if (this.sub) { this.sub.t += dt; if (this.sub.t > this.sub.life) this.sub = null; }
    if (this.screen === 'play') return null;

    if (this.screen === 'intro') {
      const lines = this.data.text.intro;
      if (input.pressed('confirm') || input.pressed('back')) {
        if (this.introIdx >= lines.length - 1) { return 'startRun'; }
        this.introIdx++; this.screenT = 0; this.audio.play('tick');
      } else if (this.screenT > 3.6) { if (this.introIdx >= lines.length - 1) { if (this.screenT > 5) return 'startRun'; } else { this.introIdx++; this.screenT = 0; } }
      return null;
    }
    if (this.screen === 'dead' && this.screenT < 0.9) return null; // no accidental instant retry
    if (this.screen === 'victory' && this.screenT < 2.2) return null;

    const items = this.items();
    if (!items.length) return null;
    this.cursor = clamp(this.cursor, 0, items.length - 1);
    const it = items[this.cursor];
    if (input.pressed('up')) { this.cursor = (this.cursor + items.length - 1) % items.length; this.audio.play('uiMove'); this.confirmWipe = false; }
    if (input.pressed('down')) { this.cursor = (this.cursor + 1) % items.length; this.audio.play('uiMove'); this.confirmWipe = false; }
    if (it.kind === 'slider') {
      if (input.pressed('left')) { it.set(it.get() - 0.1); this.audio.play('tick'); }
      if (input.pressed('right')) { it.set(it.get() + 0.1); this.audio.play('tick'); }
    }
    if (input.pressed('confirm') && it.kind !== 'slider') return this.activate(it);
    if (input.pressed('back') || (this.screen === 'pause' && input.pressed('pause'))) {
      if (this.screen === 'settings') { this.audio.play('uiBack'); this.save.save(); this.go(this.prev === 'pause' ? 'pause' : 'title'); }
      else if (this.screen === 'pause') { this.audio.play('unpause'); return 'resume'; }
    }
    return null;
  }

  activate(it) {
    if (it.goto) { this.audio.play('uiSelect'); this.go(it.goto); return null; }
    if (it.cmd === 'back') { this.audio.play('uiBack'); this.save.save(); this.go(this.prev === 'pause' ? 'pause' : 'title'); return null; }
    if (it.cmd === 'wipe') {
      if (!this.confirmWipe) { this.confirmWipe = true; this.audio.play('uiDenied'); return null; }
      this.save.wipe(); this.applySettings(); this.confirmWipe = false; this.audio.play('uiSelect'); this.go('title'); return null;
    }
    this.audio.play('uiSelect');
    return it.cmd;
  }

  // ------------------------------------------------------------------ events from the world
  toast(text, color = GOLD, sub = '', life = 2.4) {
    if (this.toasts.length > 1) this.toasts.shift();
    this.toasts.push({ text, color, sub, t: 0, life });
  }
  subtitle(lines, life = 3.8, who = '') { this.sub = { lines, who, t: 0, life }; }
  onEvent(name, data) {
    const tx = this.data.text;
    switch (name) {
      case 'checkpoint': this.toast('CHECKPOINT', GOLD, 'HEALTH RESTORED'); break;
      case 'relic': this.toast('HOLLOW SIGIL FOUND', GOLD, 'A KING\'S MARK. THE SEAL REMEMBERS.', 3.4); break;
      case 'weapon': this.toast('KING\'S RUIN', GOLD, 'SLOW. HEAVY. BREAKS ARMOR. PRESS Q TO SWAP.', 4.5); break;
      case 'wallBroken': this.toast('A HIDDEN PLACE', PALE, '', 1.8); break;
      case 'oathOn': this.toast('OATHBREAKER', CRIM, 'THE MARK BURNS', 2.2); break;
      case 'bossIntro': this.subtitle(tx.bossIntro, 3.0, 'THE BELLKEEPER'); break;
      case 'bossPhase2': this.subtitle(tx.bossPhase2, 2.6, 'THE BELLKEEPER'); this.toast('THE BELL CRACKS', GOLD, 'IT NOW TOLLS ON ITS OWN', 3); break;
      case 'bossDying': this.subtitle(tx.bossDeath, 3.4, 'THE BELLKEEPER'); break;
      case 'deathScreen': this.go('dead'); break;
      case 'victory': this.go('victory'); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ drawing helpers
  text(ctx, s, x, y, color = PALE, o = {}) { return this.font.draw(ctx, s, x, y, color, { shadow: INK, ...o }); }
  big(ctx, s, cx, y, scale, color, shadow = '#3a0a14') {
    s = String(s).toUpperCase();
    const k = s + '|' + scale + '|' + color + '|' + shadow;
    let c = this.bigCache.get(k);
    if (!c) {
      const w = this.font.width(s) + 2, tmp = makeCanvas(w, 9), g = tmp.getContext('2d');
      this.font.draw(g, s, 0, 1, shadow); this.font.draw(g, s, 1, 1, shadow); this.font.draw(g, s, 0, 0, color);
      c = makeCanvas(w * scale, 9 * scale); const g2 = c.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(tmp, 0, 0, w * scale, 9 * scale);
      this.bigCache.set(k, c);
    }
    ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(y));
  }
  panel(ctx, x, y, w, h, a = 0.78) {
    ctx.fillStyle = `rgba(8,4,8,${a})`; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#4a0a14'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = GOLD; for (const [cx, cy] of [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]]) ctx.fillRect(cx, cy, 2, 2);
  }
  keycap(ctx, label, x, y) {
    const w = this.font.width(label) + 5;
    ctx.fillStyle = '#2a2933'; ctx.fillRect(x, y, w, 10); ctx.fillStyle = '#545262'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, 10);
    ctx.fillStyle = INK; ctx.fillRect(x, y + 9, w, 1); ctx.fillRect(x + w - 1, y, 1, 10);
    this.font.draw(ctx, label, x + 3, y + 2, GOLD);
    return w;
  }
  controlsPanel(ctx, y) {
    this.panel(ctx, 20, y, VIEW_W - 40, 52, 0.7);
    this.text(ctx, 'CONTROLS', VIEW_W / 2, y + 4, DIM, { align: 'center' });
    for (let i = 0; i < CONTROLS.length; i++) {
      const col = i % 5, row = (i / 5) | 0;
      const x = 28 + col * 78, yy = y + 16 + row * 16;
      const w = this.keycap(ctx, CONTROLS[i][0], x, yy);
      this.text(ctx, CONTROLS[i][1], x + w + 3, yy + 2, PALE, { shadow: null });
      void w;
    }
    this.text(ctx, 'HOLD K TO CHARGE HEAVY   S + SPACE DROPS THROUGH WOOD', VIEW_W / 2, y + 43, DIM, { align: 'center', shadow: null });
  }
  menu(ctx, y0, items, spacing = 14) {
    items.forEach((it, i) => {
      const y = y0 + i * spacing, sel = i === this.cursor;
      const col = it.danger ? (sel ? CRIM : '#8a2030') : sel ? GOLD : PALE;
      if (it.kind === 'slider') {
        this.text(ctx, it.label, 96, y, sel ? GOLD : PALE);
        const bx = 236, bw = 90, v = it.get();
        ctx.fillStyle = INK; ctx.fillRect(bx - 1, y - 1, bw + 2, 9); ctx.fillStyle = '#2a2933'; ctx.fillRect(bx, y, bw, 7);
        ctx.fillStyle = sel ? GOLD : '#a8142a'; ctx.fillRect(bx, y, Math.round(bw * v), 7);
        this.text(ctx, Math.round(v * 100) + '%', bx + bw + 6, y, DIM);
        if (sel) { this.text(ctx, '<', bx - 10, y, GOLD); this.text(ctx, '>', bx + bw + 38, y, GOLD); }
      } else this.text(ctx, it.label, VIEW_W / 2, y, col, { align: 'center' });
      if (sel && it.kind !== 'slider') {
        const w = this.font.width(it.label) / 2 + 10, ph = Math.round(Math.sin(this.t * 8));
        this.text(ctx, '>', VIEW_W / 2 - w - ph, y, GOLD); this.text(ctx, '<', VIEW_W / 2 + w + ph - 5, y, GOLD);
      }
    });
  }
  dim(ctx, a) { ctx.fillStyle = `rgba(4,0,4,${a})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }

  // ------------------------------------------------------------------ screens
  drawScreen(ctx, world) {
    const k = Math.min(1, this.screenT / 0.5);
    switch (this.screen) {
      case 'title': {
        this.dim(ctx, 0.5);
        const g = ctx.createLinearGradient(0, 0, 0, VIEW_H); g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        this.big(ctx, 'THE HOLLOW OATH', VIEW_W / 2, 26, 3, '#d42a3c', '#2a0610');
        this.text(ctx, 'A DARK FANTASY ACTION PLATFORMER', VIEW_W / 2, 58, DIM, { align: 'center' });
        this.text(ctx, 'STAGE 01  THE FORGOTTEN VILLAGE   DEMO', VIEW_W / 2, 68, '#8a6347', { align: 'center' });
        const items = this.items();
        this.menu(ctx, 92, items);
        const m = this.save.meta;
        if (m.clears) this.text(ctx, `CLEARS ${m.clears}   BEST ${fmtTime(m.bestTime)}${m.relicFound ? '   SIGIL FOUND' : ''}`, VIEW_W / 2, 92 + items.length * 14 + 4, DIM, { align: 'center' });
        this.controlsPanel(ctx, 168);
        if (!this.save.persistent) this.text(ctx, 'SAVING UNAVAILABLE IN THIS BROWSER', 4, 4, '#8a2030');
        break;
      }
      case 'settings': {
        this.dim(ctx, 0.82);
        this.panel(ctx, 70, 40, VIEW_W - 140, 150);
        this.big(ctx, 'SETTINGS', VIEW_W / 2, 50, 2, GOLD, '#3a2a08');
        this.menu(ctx, 84, this.items(), 15);
        this.text(ctx, 'UP/DOWN SELECT   LEFT/RIGHT ADJUST   K BACK', VIEW_W / 2, 178, DIM, { align: 'center', shadow: null });
        break;
      }
      case 'pause': {
        this.dim(ctx, 0.72);
        this.big(ctx, 'PAUSED', VIEW_W / 2, 24, 3, PALE, '#2a2933');
        this.menu(ctx, 66, this.items());
        this.controlsPanel(ctx, 140);
        this.text(ctx, `TIME ${fmtTime(world.time)}   DEATHS ${world.deaths}   KILLS ${world.kills}`, VIEW_W / 2, 198, DIM, { align: 'center' });
        break;
      }
      case 'dead': {
        const a = Math.min(0.85, this.screenT * 0.9); this.dim(ctx, a);
        if (this.screenT > 0.3) { ctx.globalAlpha = Math.min(1, (this.screenT - 0.3) * 1.5); this.big(ctx, 'THE OATH HOLDS YOU', VIEW_W / 2, 60, 3, CRIM, '#2a0610'); ctx.globalAlpha = 1; }
        if (this.screenT > 0.9) { this.menu(ctx, 112, this.items()); this.text(ctx, `DEATHS ${world.deaths}`, VIEW_W / 2, 160, DIM, { align: 'center' }); }
        break;
      }
      case 'victory': {
        this.dim(ctx, Math.min(0.88, this.screenT * 0.5));
        const t = this.screenT;
        if (t > 0.4) { ctx.globalAlpha = Math.min(1, (t - 0.4)); this.big(ctx, 'THE BELLKEEPER FALLS', VIEW_W / 2, 18, 2, GOLD, '#3a2a08'); ctx.globalAlpha = 1; }
        if (t > 0.7) { // gold rules draw outward from the centre under the title, with a diamond where they meet
          const k = clamp((t - 0.7) / 0.8, 0, 1), hw = Math.round(120 * (1 - Math.pow(1 - k, 3)));
          ctx.fillStyle = '#a8741a'; ctx.fillRect(VIEW_W / 2 - hw, 38, hw, 1); ctx.fillRect(VIEW_W / 2, 38, hw, 1);
          if (k > 0.5) { ctx.fillStyle = GOLD; ctx.fillRect(VIEW_W / 2 - 1, 37, 3, 3); ctx.fillRect(VIEW_W / 2, 36, 1, 5); }
        }
        if (t > 1.0) this.text(ctx, 'STAGE 01 COMPLETE', VIEW_W / 2, 44, PALE, { align: 'center' });
        const lines = this.data.text.victory;
        lines.forEach((l, i) => { if (t > 1.4 + i * 0.7) this.text(ctx, l, VIEW_W / 2, 62 + i * 11, i === 0 ? GOLD : PALE, { align: 'center' }); });
        if (t > 3.6) {
          this.panel(ctx, 110, 102, VIEW_W - 220, 56);
          const r = (lbl, val, y, c = PALE) => { this.text(ctx, lbl, 124, y, DIM); this.text(ctx, val, VIEW_W - 124, y, c, { align: 'right' }); };
          const row = (i, fn) => { ctx.globalAlpha = clamp((t - 3.6 - i * 0.18) / 0.3, 0, 1); fn(); ctx.globalAlpha = 1; };
          row(0, () => r('TIME', fmtTime(world.time), 108)); row(1, () => r('DEATHS', String(world.deaths), 119)); row(2, () => r('FOES SLAIN', String(world.kills), 130));
          row(3, () => r('HOLLOW SIGIL', world.save.relicFound ? 'FOUND' : 'NOT FOUND', 141, world.save.relicFound ? GOLD : '#8a2030'));
        }
        if (t > 4.0) { this.menu(ctx, 168, this.items()); this.text(ctx, 'NEXT: STAGE 02 THE WEEPING FOREST  (NOT YET BUILT)', VIEW_W / 2, 206, '#545262', { align: 'center', shadow: null }); }
        break;
      }
      case 'intro': {
        ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        const lines = this.data.text.intro, i = this.introIdx;
        for (let j = 0; j <= i; j++) {
          const age = j === i ? this.screenT : 99, a = clamp(age / 0.9, 0, 1) * (j === i ? 1 : 0.38);
          ctx.globalAlpha = a; this.text(ctx, lines[j], VIEW_W / 2, 62 + j * 14, j === i ? PALE : DIM, { align: 'center' }); ctx.globalAlpha = 1;
        }
        this.text(ctx, 'PRESS J TO SKIP', VIEW_W / 2, 224, '#3a3945', { align: 'center', shadow: null });
        break;
      }
      default: break;
    }
    void k; void lerp;
  }

  // ------------------------------------------------------------------ HUD
  drawHUD(ctx, world, dt) {
    const p = world.player, d = this.data.player;
    // cinematic bars during the boss entrance / death
    const cine = world.boss && (world.boss.state === 'intro' || world.boss.state === 'dying' || world.boss.state === 'phase');
    this.bars = lerp(this.bars, cine ? 16 : 0, 1 - Math.exp(-6 * dt));
    if (this.bars > 0.5) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, Math.round(this.bars)); ctx.fillRect(0, VIEW_H - Math.round(this.bars), VIEW_W, Math.round(this.bars)); }

    // health
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    this.hpGhost = hpK < this.hpGhost ? Math.max(hpK, this.hpGhost - dt * 0.35) : hpK;
    const hx = 8, hy = 8, hw = Math.round(40 + p.maxHp * 0.7);
    ctx.fillStyle = INK; ctx.fillRect(hx - 2, hy - 2, hw + 4, 11);
    ctx.fillStyle = '#2a060c'; ctx.fillRect(hx, hy, hw, 7);
    ctx.fillStyle = '#e8d0d0'; ctx.fillRect(hx, hy, Math.round(hw * this.hpGhost), 7);
    ctx.fillStyle = hpK < 0.28 && Math.floor(this.t * 6) % 2 ? '#ff5a4a' : CRIM; ctx.fillRect(hx, hy, Math.round(hw * hpK), 7);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(hx, hy, Math.round(hw * hpK), 1);
    ctx.fillStyle = GOLD; ctx.fillRect(hx - 3, hy - 3, 2, 2); ctx.fillRect(hx + hw + 1, hy - 3, 2, 2);
    this.text(ctx, String(Math.ceil(p.hp)), hx + hw + 6, hy, PALE);

    // oath meter
    const oy = hy + 12, ow = Math.round(hw * 0.7), on = p.oathOn;
    ctx.fillStyle = INK; ctx.fillRect(hx - 2, oy - 2, ow + 4, 8);
    ctx.fillStyle = '#1c0a12'; ctx.fillRect(hx, oy, ow, 4);
    const ok = on ? p.oathT / d.oath.duration : p.oath / d.oath.max;
    ctx.fillStyle = on ? (Math.floor(this.t * 10) % 2 ? '#ff5a4a' : '#ffd75a') : p.oath > 70 ? '#ff9a3a' : '#a8142a';
    ctx.fillRect(hx, oy, Math.round(ow * clamp(ok, 0, 1)), 4);
    this.text(ctx, on ? 'OATHBREAKER' : 'OATH', hx + ow + 5, oy - 2, on ? CRIM : '#8a2030');

    // soul bolts
    const sy = oy + 9;
    for (let i = 0; i < d.soul.max; i++) {
      const full = i < p.soul;
      ctx.fillStyle = INK; ctx.fillRect(hx + i * 9 - 1, sy - 1, 8, 8);
      ctx.fillStyle = full ? BLUE : '#1b3a5a'; ctx.fillRect(hx + i * 9, sy, 6, 6);
      if (full) { ctx.fillStyle = '#c4ecff'; ctx.fillRect(hx + i * 9 + 1, sy + 1, 2, 2); }
    }
    // weapon indicator + special cooldown
    const wi = this.bank.frame('icon.' + p.weaponId, 0);
    const wx = hx + 30;
    if (wi) ctx.drawImage(wi, wx, sy - 6);
    this.text(ctx, p.weaponId === 'kings_ruin' ? 'KINGS RUIN' : 'GRAVEKEEPER', wx + 21, sy - 1, PALE);
    if (p.weapons.kings_ruin) this.keycap(ctx, 'Q', wx + 21 + 66, sy - 2);
    const cd = p.specialCd > 0 ? 1 - p.specialCd / d.special.cooldown : 1;
    this.keycap(ctx, 'L', hx, sy + 10);
    ctx.fillStyle = INK; ctx.fillRect(hx + 14, sy + 12, 40, 5); ctx.fillStyle = '#2a2933'; ctx.fillRect(hx + 15, sy + 13, 38, 3);
    ctx.fillStyle = cd >= 1 ? GOLD : '#8a6347'; ctx.fillRect(hx + 15, sy + 13, Math.round(38 * cd), 3);

    this.drawBossBar(ctx, world, dt);
    this.drawHint(ctx, world);
    this.drawToasts(ctx);
    this.drawSubtitle(ctx);
    if (this.debug) this.text(ctx, `FPS ${this.fps.toFixed(0)}  FX ${world.fx.parts?.length ?? 0}  EN ${world.enemies.filter((e) => e.alive).length}  X ${Math.round(p.x)}`, 4, VIEW_H - 10, '#7ec0e8');
  }

  drawBossBar(ctx, world, dt) {
    const b = world.boss;
    const show = b && (b.state === 'intro' || world.bossActive || b.state === 'phase' || b.state === 'dying');
    this.bossShown = lerp(this.bossShown, show ? 1 : 0, 1 - Math.exp(-5 * dt));
    if (this.bossShown < 0.02) { this.bossIntro = 0; this.bossGhost = undefined; this.bossPhaseT = 0; return; }
    // presentation timers: the bar and name write themselves in during the intro; a crack flash runs through the bar on the phase change
    const intro = b.state === 'intro' ? clamp((b.stateT - 0.3) / 1.9, 0, 1) : 1;
    this.bossIntro = Math.max(this.bossIntro || 0, intro);
    if (b.state === 'phase') this.bossPhaseT = (this.bossPhaseT || 0) + dt; else if (b.phase === 1) this.bossPhaseT = 0;
    const flash = b.state === 'phase' ? Math.max(0, 1 - this.bossPhaseT / 0.9) : 0;
    const dying = b.state === 'dying';
    const w = 250, x0 = Math.round((VIEW_W - w) / 2), y = Math.round(VIEW_H - 24 + (1 - this.bossShown) * 30) - (this.bars > 2 ? 14 : 0);
    const shake = flash > 0 ? Math.round(Math.sin(this.t * 90) * 2 * flash) : dying ? Math.round(Math.sin(this.t * 70) * 1) : 0;
    const x = x0 + shake;
    ctx.globalAlpha = this.bossShown;
    const ease = 1 - Math.pow(1 - this.bossIntro, 3);
    ctx.globalAlpha = this.bossShown * clamp(this.bossIntro * 2.2, 0, 1);
    this.text(ctx, b.def.name, VIEW_W / 2, y - 18, flash > 0.3 ? '#fff1b0' : GOLD, { align: 'center' });
    ctx.globalAlpha = this.bossShown * clamp((this.bossIntro - 0.35) * 2.2, 0, 1);
    this.text(ctx, b.def.title, VIEW_W / 2, y - 9, '#8a6347', { align: 'center', shadow: null });
    ctx.globalAlpha = this.bossShown;
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 9); ctx.fillStyle = '#2a060c'; ctx.fillRect(x, y, w, 5);
    // the bar fills left to right at the start of the encounter, then follows the boss's health
    const k = clamp(b.hp / b.maxHp, 0, 1) * ease;
    this.bossGhost = this.bossGhost === undefined ? k : (k < this.bossGhost ? Math.max(k, this.bossGhost - dt * 0.25) : k);
    ctx.fillStyle = '#e8d0a0'; ctx.fillRect(x, y, Math.round(w * this.bossGhost), 5);
    ctx.fillStyle = flash > 0.5 ? '#fff1b0' : b.phase === 2 ? '#ff5a4a' : '#d4a024'; ctx.fillRect(x, y, Math.round(w * k), 5);
    // phase marker: a notch while phase 1 runs, a split bell crack once it has broken
    const mx = x + Math.round(w * b.def.phase2At);
    if (b.phase === 2) { ctx.fillStyle = INK; ctx.fillRect(mx, y - 1, 1, 3); ctx.fillRect(mx + 1, y + 3, 1, 3); ctx.fillStyle = '#7a0e1e'; ctx.fillRect(mx - 1, y + 1, 1, 1); }
    else { ctx.fillStyle = INK; ctx.fillRect(mx, y - 1, 1, 7); }
    // poise (builds from parries; full = stagger)
    const pk = clamp(1 - b.poise / b.maxPoise, 0, 1);
    ctx.fillStyle = INK; ctx.fillRect(x, y + 6, w, 3); ctx.fillStyle = '#4a3a10'; ctx.fillRect(x + 1, y + 7, w - 2, 1);
    ctx.fillStyle = pk > 0.7 ? '#fff1b0' : GOLD; ctx.fillRect(x + 1, y + 7, Math.round((w - 2) * pk), 1);
    ctx.fillStyle = flash > 0 ? '#fff1b0' : GOLD; ctx.fillRect(x - 4, y, 2, 5); ctx.fillRect(x + w + 2, y, 2, 5);
    ctx.globalAlpha = 1;
  }

  drawHint(ctx, world) {
    const h = world.hint;
    if (!h || this.screen !== 'play') { this.hintA = 0; return; }
    this.hintA = Math.min(1, (this.hintA || 0) + 0.06);
    ctx.globalAlpha = this.hintA;
    if (h.kind === 'prompt') {
      const w = this.font.width(h.text) + 14, x = Math.round((VIEW_W - w) / 2), y = 158;
      this.panel(ctx, x, y, w, 16, 0.7); this.text(ctx, h.text, VIEW_W / 2, y + 5, PALE, { align: 'center', shadow: null });
    } else {
      const w = Math.max(...h.lines.map((l) => this.font.width(l))) + 16, x = Math.round((VIEW_W - w) / 2), y = 30;
      this.panel(ctx, x, y, w, 8 + h.lines.length * 10, 0.72);
      h.lines.forEach((l, i) => this.text(ctx, l, VIEW_W / 2, y + 5 + i * 10, i === 0 ? GOLD : PALE, { align: 'center', shadow: null }));
    }
    ctx.globalAlpha = 1;
  }

  drawToasts(ctx) {
    const tt = this.toasts[this.toasts.length - 1];
    if (!tt) return;
    const k = tt.t / tt.life, a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
    ctx.globalAlpha = clamp(a, 0, 1);
    this.big(ctx, tt.text, VIEW_W / 2, 74 + (k < 0.1 ? (0.1 - k) * 60 : 0), 2, tt.color, '#1c0a12');
    if (tt.sub) this.text(ctx, tt.sub, VIEW_W / 2, 96, PALE, { align: 'center' });
    ctx.globalAlpha = 1;
  }

  drawSubtitle(ctx) {
    const s = this.sub;
    if (!s) return;
    const a = clamp(Math.min(s.t / 0.3, (s.life - s.t) / 0.4), 0, 1);
    ctx.globalAlpha = a;
    const w = Math.max(...s.lines.map((l) => this.font.width(l))) + 20, x = Math.round((VIEW_W - w) / 2), y = 178;
    this.panel(ctx, x, y, w, 12 + s.lines.length * 10 + (s.who ? 9 : 0), 0.8);
    let yy = y + 5;
    if (s.who) { this.text(ctx, s.who, VIEW_W / 2, yy, '#8a6347', { align: 'center', shadow: null }); yy += 9; }
    s.lines.forEach((l, i) => this.text(ctx, l, VIEW_W / 2, yy + i * 10, GOLD, { align: 'center' }));
    ctx.globalAlpha = 1;
  }
}

export function fmtTime(sec) {
  if (sec === null || sec === undefined) return '--:--';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
