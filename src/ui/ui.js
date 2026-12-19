// UI: menus (title, settings, pause, death, victory, intro) and the in-game HUD.
// update() reads input and returns a command string for the app; draw*() only render.
import { VIEW_W, VIEW_H, clamp, lerp } from '../core/util.js';
import { makeCanvas } from '../render/pix.js';

const GOLD = '#ffd75a', CRIM = '#d42a3c', PALE = '#cfcbd8', DIM = '#777485', INK = '#0b0a10', BLUE = '#7ec0e8';

const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];

const CONTROLS = [
  ['A / D', 'MOVE'], ['SPACE', 'JUMP'], ['SHIFT', 'DASH'], ['J', 'LIGHT'], ['K', 'HEAVY'],
  ['L', 'SPECIAL'], ['I', 'BOLT'], ['O', 'PARRY'], ['R', 'FLASK'], ['E', 'TALK'], ['Q', 'SWAP'], ['ESC', 'PAUSE'],
];

export class UI {
  constructor({ font, bank, save, audio, data }) {
    this.font = font; this.bank = bank; this.save = save; this.audio = audio; this.data = data;
    this.screen = 'title'; this.prev = 'title'; this.cursor = 0; this.t = 0; this.screenT = 0;
    this.toasts = []; this.sub = null; this.hpGhost = 1; this.bossShown = 0; this.bars = 0;
    this.bigCache = new Map(); this.introIdx = 0; this.confirmWipe = false; this.debug = false;
    this.fps = 60; this.deadFade = 0; this.stageNo = 1; this.devFlash = 0; this.godMode = false;
  }

  /** The ending: story pages, then scrolling credits, then THE END and a return to the main menu. */
  startEnding() { this.endIdx = 0; this.endPhase = 'pages'; this.go('ending'); }

  /** Journey data for the region being played (data/journey.json). */
  region() { return this.data.journey.regions[this.stageNo] || this.data.journey.regions[1]; }
  startPortal(info) { this.portalInfo = info; this.go('portal'); }

  endItems() { return [{ label: 'REPLAY THE ENDING', cmd: 'ending' }, { label: 'MAIN MENU', cmd: 'endingDone' }]; }

  go(screen) { if (this.input) this.input.clearCodes(); this.prev = this.screen; this.screen = screen; this.cursor = 0; this.screenT = 0; this.confirmWipe = false; }

  /** Freeze the world behind a one-time tutorial panel. The app never updates the world while this screen is up. */
  /** Freeze the world behind a short NPC conversation: pages of lines, J / Enter advances, ESC closes. */
  openDialogue(npc) { this.dlg = { npc, page: 0 }; this.go('dialogue'); }
  openTutorial(text) { this.tutorialText = text; this.go('tutorial'); }
  wrap(s, maxW) {
    const out = []; let cur = '';
    for (const word of s.split(' ')) {
      const t = cur ? `${cur} ${word}` : word;
      if (cur && this.font.width(t) > maxW) { out.push(cur); cur = word; } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  }

  // ------------------------------------------------------------------ menu definitions
  items() {
    const s = this.save, st = s.settings;
    const slider = (label, key) => ({ label, kind: 'slider', get: () => st[key], set: (v) => { st[key] = clamp(Math.round(v * 10) / 10, 0, 1); this.applySettings(); this.save.save(); } });   // saved on every change: closing the tab in Settings keeps it
    switch (this.screen) {
      case 'title': return [
        ...(s.hasRun() ? [{ label: 'CONTINUE', cmd: 'continue' }] : []),
        { label: s.hasRun() ? 'NEW GAME' : 'START GAME', cmd: 'new' },
        ...(s.meta.stage2.unlocked && (!s.hasRun() || s.meta.dev) ? [{ label: 'REGION 1  THE HOLLOW', cmd: 'enterHollow' }] : []),
        ...(s.meta.stage4.unlocked && (!s.hasRun() || s.meta.dev) ? [{ label: 'REGION 2  THE ASHEN FOUNDRY', cmd: 'enterFoundry' }] : []),
        ...(s.meta.stage5.unlocked && (!s.hasRun() || s.meta.dev) ? [{ label: 'REGION 3  THE WINTER MUSTER', cmd: 'enterMuster' }] : []),
        ...(s.meta.stage3.unlocked && (!s.hasRun() || s.meta.dev) ? [{ label: 'FINAL  THE LAST SANCTUARY', cmd: 'enterSanctuary' }] : []),
        ...(s.meta.stage3.bossDefeated || s.meta.stage3.ended ? [{ label: s.meta.stage3.ended ? 'REPLAY THE ENDING' : 'WATCH THE ENDING', cmd: 'ending' }] : []),
        ...(s.meta.dev ? [{ label: this.godMode ? 'DEV  GOD MODE: ON' : 'DEV  GOD MODE: OFF', cmd: 'devGod' }] : []),
        { label: 'SETTINGS', goto: 'settings' },
      ];
      case 'pause': return [
        { label: 'RESUME', cmd: 'resume' }, { label: 'RESTART FROM CHECKPOINT', cmd: 'restart' },
        { label: 'SETTINGS', goto: 'settings' }, { label: 'MAIN MENU', cmd: 'menu' },
      ];
      case 'settings': return [
        slider('MASTER VOLUME', 'master'), slider('SOUND EFFECTS', 'sfx'), slider('MUSIC', 'music'), slider('SCREEN SHAKE', 'shake'),
        { label: st.flashes ? 'SCREEN FLASHES: FULL' : 'SCREEN FLASHES: REDUCED', cmd: 'flashes' },
        { label: this.confirmWipe ? 'PRESS AGAIN TO ERASE SAVE' : 'ERASE SAVE DATA', cmd: 'wipe', danger: true },
        { label: 'BACK', cmd: 'back' },
      ];
      case 'dead': return [{ label: 'RETRY FROM CHECKPOINT', cmd: 'retry' }, { label: 'MAIN MENU', cmd: 'menu' }];
      case 'victory': return this.stageNo === 5
        ? [{ label: 'ENTER THE LAST SANCTUARY', cmd: 'enterSanctuary' }, { label: 'REPLAY THE WINTER MUSTER', cmd: 'enterMuster' }, { label: 'MAIN MENU', cmd: 'menu' }]
        : this.stageNo === 4
        ? [{ label: 'ENTER THE WINTER MUSTER', cmd: 'enterMuster' }, { label: 'REPLAY THE FOUNDRY', cmd: 'enterFoundry' }, { label: 'MAIN MENU', cmd: 'menu' }]
        : this.stageNo === 3
        ? [{ label: 'SWING THE EIGHTH STROKE', cmd: 'ending' }]
        : this.stageNo === 2
        ? [{ label: 'ENTER THE ASHEN FOUNDRY', cmd: 'enterFoundry' }, { label: 'REPLAY THE HOLLOW', cmd: 'enterHollow' }, { label: 'MAIN MENU', cmd: 'menu' }]
        : [{ label: 'ENTER THE HOLLOW', cmd: 'enterHollow' }, { label: 'PLAY AGAIN', cmd: 'new' }, { label: 'MAIN MENU', cmd: 'menu' }];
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
    if (this.devFlash > 0) this.devFlash -= dt;
    this.input = input;
    if (this.screen === 'play') return null;
    if (this.screen === 'title' && input.matchCodes(KONAMI)) return 'devUnlock';
    if (this.screen === 'dialogue') {
      if (this.screenT < 0.25) return null;
      const d = this.dlg;
      if (input.pressed('back') || input.pressed('pause')) return 'closeTutorial';
      if (input.pressed('confirm')) { if (d.page >= d.npc.pages.length - 1) return 'closeTutorial'; d.page++; this.screenT = 0.25; this.audio.play('tick'); }
      return null;
    }
    if (this.screen === 'tutorial') {
      if (this.screenT < 0.4) return null; // no instant dismiss from a button held through the moment it opens
      return input.pressed('confirm') || input.pressed('back') || input.pressed('pause') ? 'closeTutorial' : null;
    }

    if (this.screen === 'intro') {
      const lines = this.data.text.intro;
      if (input.pressed('confirm') || input.pressed('back')) {
        if (this.introIdx >= lines.length - 1) { return 'startRun'; }
        this.introIdx++; this.screenT = 0; this.audio.play('tick');
      } else if (this.screenT > 3.6) { if (this.introIdx >= lines.length - 1) { if (this.screenT > 5) return 'startRun'; } else { this.introIdx++; this.screenT = 0; } }
      return null;
    }
    if (this.screen === 'portal') {
      const n = this.portalInfo.lore.length;
      if (this.screenT > 1.2 && (input.pressed('confirm') || input.pressed('back')) && this.screenT > 2.0 + n * 0.9) return 'portalDone';
      if (this.screenT > 14) return 'portalDone';
      return null;
    }
    if (this.screen === 'ending') {
      const pages = this.data.text.ending, creds = this.data.text.credits;
      const credDur = (VIEW_H + creds.length * 14 + 12) / 16;
      if (this.endPhase === 'pages') {
        if (this.screenT > 0.8 && input.pressed('back')) { this.endPhase = 'credits'; this.screenT = 0; return null; }   // K skips the story pages
        if (this.screenT > 0.8 && (input.pressed('confirm') || this.screenT > 7.5)) {
          if (this.endIdx >= pages.length - 1) { this.endPhase = 'credits'; this.screenT = 0; } else { this.endIdx++; this.screenT = 0; this.audio.play('tick'); }
        }
      } else if (this.endPhase === 'credits') {
        if (this.screenT > credDur || (this.screenT > 1.5 && input.pressed('back'))) { this.endPhase = 'end'; this.screenT = 0; this.cursor = 0; }
      } else if (this.screenT > 2.5) {   // completion screen: REPLAY THE ENDING / MAIN MENU
        const items = this.endItems();
        if (input.pressed('up') || input.pressed('down')) { this.cursor = (this.cursor + 1) % items.length; this.audio.play('uiMove'); }
        if (input.pressed('confirm')) { this.audio.play('uiSelect'); return items[this.cursor].cmd; }
        if (input.pressed('back')) { this.audio.play('uiBack'); return 'endingDone'; }
      }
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
    if (it.cmd === 'flashes') { this.save.settings.flashes = !this.save.settings.flashes; this.applySettings(); this.save.save(); this.audio.play('uiSelect'); return null; }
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
      case 'checkpoint': this.toast('FLAME LIT', GOLD, 'HEALTH AND FLASKS RESTORED.  E RESTS HERE AGAIN.'); break;
      case 'rest': this.toast('RESTED', GOLD, 'THE DEAD HAVE RETURNED', 2.6); break;
      case 'guardBroken': this.toast('GUARD BROKEN', '#ff7a6a', 'BLOCKING FILLS POSTURE. PARRY TO RELIEVE IT.', 2.2); break;
      case 'portalWake': { const pj = this.data.journey && this.data.journey.portals[this.stageNo]; this.toast('THE PORTAL WAKES', GOLD, pj ? pj.name : '', 3.6); break; }
      case 'bossDefeated': { const R = this.region().boss; if (R && this.stageNo !== 3) this.toast(R.felled, R.color, 'TAKE WHAT IT LEFT.  THEN THE PORTAL.', 4); break; }
      case 'relic': this.toast('HOLLOW SIGIL FOUND', GOLD, 'A KING\'S MARK. THE SEAL REMEMBERS.', 3.4); break;
      case 'weapon': this.toast('KING\'S RUIN', GOLD, 'SLOW. HEAVY. BREAKS ARMOR. PRESS Q TO SWAP.', 4.5); break;
      case 'wallBroken': this.toast('A HIDDEN PLACE', PALE, '', 1.8); break;
      case 'oathOn': this.toast('OATHBREAKER', CRIM, 'THE MARK BURNS', 2.2); break;
      case 'fragment': this.subtitle(data.lines || [], 4.6, 'LORE FRAGMENT'); this.toast('FRAGMENT RECOVERED', '#ff5a4a', '', 2); break;
      case 'sigil': this.toast('REGENT\'S SEAL', '#ff5a4a', `MAX HEALTH +${data}.  THE SEAL REMEMBERS YOU.`, 4.5); break;
      case 'vessel': this.toast('HEALTH VESSEL', '#9ad8ff', 'MAX HEALTH +10, FOR GOOD.', 4); break;
      case 'standardGet': this.toast('THE MARSHAL\'S STANDARD', '#9ad8ff', 'MAX HEALTH +10.  THE ARMY STANDS DOWN.', 4.5); break;
      case 'emberGet': this.toast("THE SMITH'S EMBER", '#ff9a3a', 'MAX HEALTH +10.  +15% DAMAGE.', 4.5); break;
      case 'crown': this.toast('THE FIRST CROWN', '#fff1c8', `MAX HEALTH +${data}.  THE OATH LOOSENS.`, 4.5); break;
      case 'miniIntro': this.subtitle(tx.miniIntro, 3.4, 'THE CHAINWARDEN'); break;
      case 'miniEnrage': this.toast('THE CHAINS RATTLE LOOSE', '#ff7a6a', 'FASTER. THE SWEEP CHAINS INTO A SLAM.', 3); break;
      case 'miniDefeated': this.toast('THE CHAINWARDEN FALLS', '#cfcbd8', 'THE GAOL GATE OPENS', 3); break;
      case 'linkGet': this.toast("WARDEN'S LINK", '#cfcbd8', '+1 HEALING FLASK, FOR GOOD.', 4.5); break;
      case 'bossIntro': { const R = this.region().boss; this.subtitle(tx[R.intro], R.introLife || 4.2, R.name); break; }
      case 'bossPhase3': { const R = this.region().boss; if (R && R.phase3) { this.subtitle(tx[R.phase3], 3.0, R.name); this.toast(R.toast3[0], R.color, R.toast3[1], 3.4); } else { this.subtitle(tx.kingPhase3, 3.2, 'THE HOLLOW KING'); this.toast('THE SEAL BURNS', '#9a6aff', 'OATH RINGS: PARRY EVERY THIRD SPARK', 3.4); } break; }
      case 'bossPhase2': { const R = this.region().boss; this.subtitle(tx[R.phase2], 2.8, R.name); this.toast(R.toast2[0], R.color, R.toast2[1], 3.4); break; }
      case 'bossDying': { const R = this.region().boss; this.subtitle(tx[R.death], R.deathLife || 4.2, R.name); break; }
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
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y + h, w + 2, 1); ctx.fillRect(x - 1, y, 1, h); ctx.fillRect(x + w, y, 1, h);
    ctx.fillStyle = '#3a3945'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);   // iron rim
    ctx.fillStyle = '#4a0a14'; ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1); ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);   // inner oxblood line
    const G = '#a8761a', G2 = '#e0a824';
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) {   // gold corner brackets with a pointed tip
      for (let i = 0; i < 6; i++) { ctx.fillStyle = G; ctx.fillRect(cx + sx * i - (sx < 0 ? 0 : 0), cy, 1, 1); ctx.fillRect(cx, cy + sy * i, 1, 1); }
      ctx.fillStyle = G2; ctx.fillRect(cx + sx * 2, cy + sy * 2, 1, 1);
    }
    ctx.fillStyle = G; ctx.fillRect(x + (w >> 1) - 1, y - 1, 3, 1); ctx.fillRect(x + (w >> 1), y - 2, 1, 3); ctx.fillRect(x + (w >> 1) - 1, y + h, 3, 1); ctx.fillRect(x + (w >> 1), y + h - 1, 1, 3);
  }
  /** Small lozenge used as a bullet, finial and cursor. */
  diamond(ctx, cx, cy, color) {
    ctx.fillStyle = INK; ctx.fillRect(cx - 3, cy, 7, 1); ctx.fillRect(cx, cy - 3, 1, 7); ctx.fillRect(cx - 2, cy - 1, 5, 3); ctx.fillRect(cx - 1, cy - 2, 3, 5);
    ctx.fillStyle = color; ctx.fillRect(cx - 1, cy - 1, 3, 3); ctx.fillRect(cx, cy - 2, 1, 5); ctx.fillRect(cx - 2, cy, 5, 1);
  }
  /** Faceted gem (soul bolt): 7x7 lozenge with a lit upper-left facet. */
  gem(ctx, cx, cy, color, hi, lit) {
    ctx.fillStyle = INK; ctx.fillRect(cx - 4, cy - 1, 9, 3); ctx.fillRect(cx - 3, cy - 2, 7, 5); ctx.fillRect(cx - 2, cy - 3, 5, 7); ctx.fillRect(cx - 1, cy - 4, 3, 9);
    ctx.fillStyle = color; ctx.fillRect(cx - 3, cy - 1, 7, 3); ctx.fillRect(cx - 2, cy - 2, 5, 5); ctx.fillRect(cx - 1, cy - 3, 3, 7);
    ctx.fillStyle = hi; ctx.fillRect(cx - 1, cy - 2, 2, 1); ctx.fillRect(cx - 2, cy - 1, 1, 2);
    if (lit) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(cx + 1, cy + 1, 2, 2); }
  }
  /** The Oath sigil: a ring broken at the upper right, a blade through its centre. */
  sigil(ctx, cx, cy, r, color, glow = 0) {
    if (glow > 0) { ctx.globalAlpha = glow * 0.35; ctx.fillStyle = color; ctx.fillRect(cx - r - 3, cy - r - 3, r * 2 + 7, r * 2 + 7); ctx.globalAlpha = 1; }
    for (let a = 0; a < 360; a += 360 / (r * 7)) {
      if (a > 290 && a < 335) continue;
      const x = Math.round(cx + Math.cos(a * Math.PI / 180) * r), y = Math.round(cy + Math.sin(a * Math.PI / 180) * r);
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    for (let a = 0; a < 360; a += 360 / (r * 7)) {
      if (a > 290 && a < 335) continue;
      ctx.fillStyle = color; ctx.fillRect(Math.round(cx + Math.cos(a * Math.PI / 180) * r), Math.round(cy + Math.sin(a * Math.PI / 180) * r), 1, 1);
    }
    ctx.fillStyle = INK; ctx.fillRect(cx - 1, cy - r - 2, 3, r * 2 + 5);
    ctx.fillStyle = color; ctx.fillRect(cx, cy - r - 1, 1, r * 2 + 3); ctx.fillRect(cx - 2, cy + 1, 5, 1);
  }
  /** Horizontal rule with a central lozenge; used under every heading. */
  rule(ctx, cx, y, hw, color = '#a8761a') {
    for (let i = 0; i < hw; i++) { ctx.globalAlpha = 1 - (i / hw) * 0.85; ctx.fillStyle = color; ctx.fillRect(cx + 5 + i, y, 1, 1); ctx.fillRect(cx - 5 - i, y, 1, 1); }
    ctx.globalAlpha = 1; this.diamond(ctx, cx, y, '#e0a824');
    ctx.fillStyle = color; ctx.fillRect(cx - 8, y - 1, 1, 3); ctx.fillRect(cx + 8, y - 1, 1, 3);
  }
  /** Pointed-arch window behind the title: light shaft inside, oxblood outline. */
  lancet(ctx, cx, apex, spring, hw, t) {
    for (let y = apex; y <= VIEW_H; y++) {
      const u = y < spring ? Math.pow((y - apex) / (spring - apex), 0.72) : 1, half = Math.round(hw * u);
      ctx.fillStyle = `rgba(90,14,26,${0.05 + 0.04 * Math.sin(t * 1.5) + (y - apex) / 1500})`; ctx.fillRect(cx - half, y, half * 2, 1);
      ctx.fillStyle = '#3a0a14'; ctx.fillRect(cx - half, y, 1, 1); ctx.fillRect(cx + half - 1, y, 1, 1);
      if (half > 4) { ctx.fillStyle = '#220509'; ctx.fillRect(cx - half + 4, y, 1, 1); ctx.fillRect(cx + half - 5, y, 1, 1); }
    }
  }
  keycap(ctx, label, x, y) {
    const w = this.font.width(label) + 5;
    ctx.fillStyle = '#2a2933'; ctx.fillRect(x, y, w, 10); ctx.fillStyle = '#545262'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, 10);
    ctx.fillStyle = INK; ctx.fillRect(x, y + 9, w, 1); ctx.fillRect(x + w - 1, y, 1, 10);
    this.font.draw(ctx, label, x + 3, y + 2, GOLD);
    return w;
  }
  controlsPanel(ctx, y) {
    this.panel(ctx, 20, y, VIEW_W - 40, 60, 0.7);
    this.text(ctx, 'CONTROLS', VIEW_W / 2, y + 4, DIM, { align: 'center' });
    for (let i = 0; i < CONTROLS.length; i++) {
      const col = i % 6, row = (i / 6) | 0;
      const x = 26 + col * 63, yy = y + 14 + row * 14;
      const w = this.keycap(ctx, CONTROLS[i][0], x, yy);
      this.text(ctx, CONTROLS[i][1], x + w + 3, yy + 2, PALE, { shadow: null });
      void w;
    }
    this.text(ctx, 'HOLD K TO CHARGE HEAVY   S + SPACE DROPS THROUGH WOOD', VIEW_W / 2, y + 47, DIM, { align: 'center', shadow: null });
  }
  menu(ctx, y0, items, spacing = 14) {
    items.forEach((it, i) => {
      const y = y0 + i * spacing, sel = i === this.cursor;
      const col = it.danger ? (sel ? CRIM : '#8a2030') : sel ? GOLD : PALE;
      if (it.kind === 'slider') {
        this.text(ctx, it.label, 96, y, sel ? GOLD : PALE);
        const bx = 226, bw = 80, v = it.get();
        ctx.fillStyle = INK; ctx.fillRect(bx - 1, y - 1, bw + 2, 9); ctx.fillStyle = '#2a2933'; ctx.fillRect(bx, y, bw, 7);
        ctx.fillStyle = sel ? GOLD : '#a8142a'; ctx.fillRect(bx, y, Math.round(bw * v), 7);
        this.text(ctx, Math.round(v * 100) + '%', bx + bw + 6, y, DIM);
        if (sel) { this.text(ctx, '<', bx - 10, y, GOLD); this.text(ctx, '>', bx + bw + 40, y, GOLD); }
      } else this.text(ctx, it.label, VIEW_W / 2, y, col, { align: 'center' });
      if (sel && it.kind !== 'slider') {
        const w = this.font.width(it.label) / 2 + 12, ph = Math.round(Math.sin(this.t * 6));
        this.diamond(ctx, VIEW_W / 2 - w - ph, y + 3, it.danger ? CRIM : GOLD); this.diamond(ctx, VIEW_W / 2 + w + ph, y + 3, it.danger ? CRIM : GOLD);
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
        this.lancet(ctx, VIEW_W / 2, 4, 96, 150, this.t);
        this.sigil(ctx, VIEW_W / 2, 17, 6, '#a8761a', 0.5 + 0.5 * Math.sin(this.t * 2));
        this.big(ctx, 'THE HOLLOW OATH', VIEW_W / 2, 30, 3, '#d42a3c', '#2a0610');
        this.rule(ctx, VIEW_W / 2, 62, 90);
        this.text(ctx, 'A DARK FANTASY ACTION PLATFORMER', VIEW_W / 2, 68, DIM, { align: 'center' });
        this.text(ctx, this.save.meta.stage3.ended ? 'THE OATH IS BROKEN   JOURNEY COMPLETE' : this.save.meta.stage3.unlocked ? 'VILLAGE  HOLLOW  FOUNDRY  MUSTER  SANCTUARY' : this.save.meta.stage5.unlocked ? 'THE VILLAGE   THE HOLLOW   THE FOUNDRY   THE WINTER MUSTER' : this.save.meta.stage4.unlocked ? 'THE VILLAGE     THE HOLLOW     THE ASHEN FOUNDRY' : this.save.meta.stage2.unlocked ? 'STAGE 01  THE FORGOTTEN VILLAGE    STAGE 02  THE HOLLOW' : 'STAGE 01  THE FORGOTTEN VILLAGE   DEMO', VIEW_W / 2, 78, '#8a6347', { align: 'center' });
        const items = this.items();
        const sp = items.length >= 8 ? 9 : items.length >= 7 ? 10 : items.length >= 6 ? 11 : items.length >= 5 ? 12 : 14, my = items.length >= 7 ? 86 : items.length >= 6 ? 90 : 98;   // dev mode adds up to three more rows   // five entries (Stage 02 + 03 + ending unlocked) still clear the controls panel at y 168
        this.menu(ctx, my, items, sp);
        const m = this.save.meta;
        if (m.clears && items.length < 6) this.text(ctx, `CLEARS ${m.clears}   BEST ${fmtTime(m.bestTime)}${m.relicFound ? '   SIGIL FOUND' : ''}`, VIEW_W / 2, 98 + items.length * sp + 2, DIM, { align: 'center' });
        this.controlsPanel(ctx, 168);
        if (this.save.meta.dev) this.text(ctx, this.devFlash > 0 ? 'DEVELOPER MODE UNLOCKED  -  EVERYTHING IS OPEN' : 'DEV MODE', this.devFlash > 0 ? VIEW_W / 2 : VIEW_W - 6, this.devFlash > 0 ? 82 : 4, this.devFlash > 0 && Math.floor(this.t * 6) % 2 ? '#ffd75a' : '#ff9a3a', { align: this.devFlash > 0 ? 'center' : 'right' });
        if (!this.save.persistent) this.text(ctx, 'SAVING UNAVAILABLE IN THIS BROWSER', 4, 4, '#8a2030');
        break;
      }
      case 'settings': {
        this.dim(ctx, 0.82);
        this.panel(ctx, 70, 40, VIEW_W - 140, 150);
        this.big(ctx, 'SETTINGS', VIEW_W / 2, 48, 2, GOLD, '#3a2a08');
        this.rule(ctx, VIEW_W / 2, 70, 60);
        this.menu(ctx, 80, this.items(), 13);
        this.text(ctx, 'UP/DOWN SELECT   LEFT/RIGHT ADJUST   K BACK', VIEW_W / 2, 178, DIM, { align: 'center', shadow: null });
        break;
      }
      case 'dialogue': {
        const d = this.dlg, a = Math.min(1, this.screenT / 0.2), lines = d.npc.pages[d.page], w = 340, h = 22 + lines.length * 11 + 14, x = Math.round((VIEW_W - w) / 2), y = 40;
        this.dim(ctx, 0.35 * a); ctx.globalAlpha = a;
        this.panel(ctx, x, y, w, h, 0.94);
        this.text(ctx, d.npc.name, x + 10, y + 6, GOLD);
        this.rule(ctx, VIEW_W / 2, y + 17, 150, '#a8761a');
        lines.forEach((l, i) => this.text(ctx, l, x + 12, y + 23 + i * 11, PALE));
        this.text(ctx, d.page >= d.npc.pages.length - 1 ? 'J  CLOSE' : 'J  NEXT', x + w - 10, y + h - 10, DIM, { align: 'right' });
        ctx.globalAlpha = 1;
        break;
      }
      case 'tutorial': {
        const a = Math.min(1, this.screenT / 0.25);
        this.dim(ctx, 0.62 * a);
        ctx.globalAlpha = a;
        const lines = this.wrap(this.tutorialText || '', 300), w = 336, x = Math.round((VIEW_W - w) / 2), y = 48, h = 26 + lines.length * 10 + 16;
        this.panel(ctx, x, y, w, h, 0.92);
        this.text(ctx, 'TUTORIAL', VIEW_W / 2, y + 6, GOLD, { align: 'center' });
        this.rule(ctx, VIEW_W / 2, y + 17, 90, '#a8761a');
        lines.forEach((l, i) => this.text(ctx, l, VIEW_W / 2, y + 24 + i * 10, PALE, { align: 'center' }));
        this.rule(ctx, VIEW_W / 2, y + h - 12, 120, '#777485');
        this.text(ctx, 'J  CLOSE', VIEW_W / 2, y + h - 8, DIM, { align: 'center' });
        ctx.globalAlpha = 1;
        break;
      }
      case 'pause': {
        this.dim(ctx, 0.72);
        this.big(ctx, 'PAUSED', VIEW_W / 2, 20, 3, PALE, '#2a2933');
        this.rule(ctx, VIEW_W / 2, 48, 80, '#777485');
        this.menu(ctx, 66, this.items());
        this.controlsPanel(ctx, 140);
        this.text(ctx, `TIME ${fmtTime(world.time)}   DEATHS ${world.deaths}   KILLS ${world.kills}`, VIEW_W / 2, 198, DIM, { align: 'center' });
        break;
      }
      case 'dead': {
        const a = Math.min(0.85, this.screenT * 0.9); this.dim(ctx, a);
        if (this.screenT > 0.3) {
          const k2 = Math.min(1, (this.screenT - 0.3) * 1.5), g = ctx.createRadialGradient(VIEW_W / 2, 70, 10, VIEW_W / 2, 70, 190);
          g.addColorStop(0, `rgba(90,8,20,${0.35 * k2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          ctx.globalAlpha = k2; this.sigil(ctx, VIEW_W / 2, 36, 9, '#7a0e1e', 0.4); this.big(ctx, 'THE OATH HOLDS YOU', VIEW_W / 2, 58, 3, CRIM, '#2a0610'); this.rule(ctx, VIEW_W / 2, 90, 110, '#7a0e1e'); ctx.globalAlpha = 1;
        }
        if (this.screenT > 0.9) { this.menu(ctx, 116, this.items()); this.text(ctx, `DEATHS ${world.deaths}`, VIEW_W / 2, 162, DIM, { align: 'center' }); }
        break;
      }
      case 'victory': {
        this.dim(ctx, Math.min(0.88, this.screenT * 0.5));
        const t = this.screenT;
        if (t > 0.4) { ctx.globalAlpha = Math.min(1, (t - 0.4)); this.sigil(ctx, VIEW_W / 2, 9, 5, '#a8761a', 0.4); this.big(ctx, this.stageNo === 4 ? 'THE CROWNSMITH FALLS' : this.stageNo === 3 ? 'THE HOLLOW KING FALLS' : this.stageNo === 2 ? 'THE REGENT FALLS' : 'THE BELLKEEPER FALLS', VIEW_W / 2, 18, 2, this.stageNo === 4 ? '#ff9a3a' : this.stageNo === 3 ? '#fff1c8' : this.stageNo === 2 ? '#ff5a4a' : GOLD, this.stageNo === 4 ? '#2a1006' : this.stageNo === 3 ? '#2a2540' : this.stageNo === 2 ? '#2a0610' : '#3a2a08'); ctx.globalAlpha = 1; }
        if (t > 0.7) { ctx.globalAlpha = clamp((t - 0.7) / 0.8, 0, 1); this.rule(ctx, VIEW_W / 2, 38, 130); ctx.globalAlpha = 1; }
        if (t > 1.0) this.text(ctx, this.stageNo === 4 ? 'STAGE 03 COMPLETE' : this.stageNo === 3 ? 'STAGE 04 COMPLETE' : this.stageNo === 2 ? 'STAGE 02 COMPLETE' : 'STAGE 01 COMPLETE', VIEW_W / 2, 44, PALE, { align: 'center' });
        const lines = this.stageNo === 4 ? this.data.text.victory4 : this.stageNo === 3 ? this.data.text.victory3 : this.stageNo === 2 ? this.data.text.victory2 : this.data.text.victory;
        lines.forEach((l, i) => { if (t > 1.4 + i * 0.7) this.text(ctx, l, VIEW_W / 2, 62 + i * 11, i === 0 ? GOLD : PALE, { align: 'center' }); });
        if (t > 3.6) {
          this.panel(ctx, 110, 102, VIEW_W - 220, 56);
          const r = (lbl, val, y, c = PALE) => { this.text(ctx, lbl, 124, y, DIM); this.text(ctx, val, VIEW_W - 124, y, c, { align: 'right' }); };
          const row = (i, fn) => { ctx.globalAlpha = clamp((t - 3.6 - i * 0.18) / 0.3, 0, 1); fn(); ctx.globalAlpha = 1; };
          row(0, () => r('TIME', fmtTime(world.time), 108)); row(1, () => r('DEATHS', String(world.deaths), 119)); row(2, () => r('FOES SLAIN', String(world.kills), 130));
          row(3, () => (this.stageNo >= 2
            ? r('LORE FRAGMENTS', `${world.save.fragments.length} / ${world.stage.pickups.filter((q) => q.type === 'fragment').length}`, 141, GOLD)
            : r('HOLLOW SIGIL', world.save.relicFound ? 'FOUND' : 'NOT FOUND', 141, world.save.relicFound ? GOLD : '#8a2030')));
        }
        if (t > 4.0) { this.menu(ctx, 168, this.items()); this.text(ctx, this.stageNo === 5 ? 'NEXT: THE LAST SANCTUARY' : this.stageNo === 4 ? 'NEXT: THE WINTER MUSTER' : this.stageNo === 3 ? 'THE LAST SEAL WAITS FOR YOUR AXE' : this.stageNo === 2 ? 'NEXT: STAGE 03  THE ASHEN FOUNDRY' : 'BELOW THE WELL, THE HOLLOW WAITS', VIEW_W / 2, 229, '#545262', { align: 'center', shadow: null }); }
        break;
      }
      case 'portal': {
        ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        const t = this.screenT, pi = this.portalInfo, fade = clamp(t / 1.2, 0, 1), n = pi.lore.length, col = pi.color || GOLD;
        const g = ctx.createRadialGradient(VIEW_W / 2, 60, 6, VIEW_W / 2, 60, 150);
        g.addColorStop(0, `rgba(120,80,30,${0.35 * fade})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.globalAlpha = fade; this.sigil(ctx, VIEW_W / 2, 40, 12, col, 0.3 + 0.3 * Math.sin(this.t * 2)); this.big(ctx, pi.name, VIEW_W / 2, 66, 2, col, '#1a1008'); this.rule(ctx, VIEW_W / 2, 92, 120, '#7a5a1a'); ctx.globalAlpha = 1;
        pi.lore.forEach((l, i) => { ctx.globalAlpha = clamp((t - 1.4 - i * 0.9) / 0.9, 0, 1); this.text(ctx, l, VIEW_W / 2, 108 + i * 14, i === 0 ? col : PALE, { align: 'center' }); });
        ctx.globalAlpha = clamp((t - 2.0 - n * 0.9) / 0.6, 0, 1); this.text(ctx, pi.to ? `J  STEP THROUGH  -  ${pi.toName}` : 'J  CONTINUE', VIEW_W / 2, 214, '#6a6878', { align: 'center', shadow: null }); ctx.globalAlpha = 1;
        break;
      }
      case 'ending': {
        ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        const t = this.screenT, pages = this.data.text.ending, creds = this.data.text.credits;
        if (this.endPhase === 'pages') {
          const lines = pages[this.endIdx], fade = Math.min(clamp(t / 0.9, 0, 1), clamp((7.5 - t) / 0.8, 0, 1));
          const broken = this.endIdx >= 2;
          this.sigil(ctx, VIEW_W / 2, 34, 9, broken ? '#fff1c8' : '#a8761a', 0.3 + 0.3 * Math.sin(this.t * 2));
          lines.forEach((l, i) => { ctx.globalAlpha = clamp((t - 0.5 - i * 0.7) / 0.8, 0, 1) * Math.min(1, fade + 0.5); this.text(ctx, l, VIEW_W / 2, 74 + i * 14, i === 0 ? GOLD : PALE, { align: 'center' }); });
          ctx.globalAlpha = 1;
          this.text(ctx, `${this.endIdx + 1} / ${pages.length}    J  CONTINUE   K  SKIP`, VIEW_W / 2, 224, '#3a3945', { align: 'center', shadow: null });
        } else if (this.endPhase === 'credits') {
          creds.forEach((c, i) => {
            const y = VIEW_H - t * 16 + i * 14 + (i > 0 ? 12 : 0);   // the 2x title needs more air than the small lines
            if (y < -12 || y > VIEW_H + 4) return;
            const head = i === 0;
            if (head) this.big(ctx, c[0], VIEW_W / 2, y, 2, '#d42a3c', '#2a0610');
            else if (c[1]) { this.text(ctx, c[0], VIEW_W / 2 - 6, y, DIM, { align: 'right' }); this.text(ctx, c[1], VIEW_W / 2 + 6, y, PALE); }
            else this.text(ctx, c[0], VIEW_W / 2, y, c[0].startsWith('STAGE') ? '#8a6347' : PALE, { align: 'center' });
          });
          ctx.fillStyle = '#050407'; ctx.fillRect(VIEW_W - 44, VIEW_H - 16, 44, 16);   // keep the hint legible over scrolling credits
          this.text(ctx, 'K  SKIP', VIEW_W - 6, 228, '#3a3945', { align: 'right', shadow: null });
        } else {
          const a = clamp(t / 1.5, 0, 1);
          ctx.globalAlpha = a; this.sigil(ctx, VIEW_W / 2, 70, 12, '#fff1c8', 0.4); this.big(ctx, 'THE END', VIEW_W / 2, 100, 3, GOLD, '#3a2a08'); this.rule(ctx, VIEW_W / 2, 130, 90);
          this.text(ctx, 'THE OATH IS BROKEN. THE JOURNEY IS COMPLETE.', VIEW_W / 2, 142, PALE, { align: 'center' }); ctx.globalAlpha = 1;
          if (t > 2.5) this.menu(ctx, 176, this.endItems(), 14);
        }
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

    // health: iron-framed bar, gold finials, tick marks every 10, pale ghost trail, sigil cap
    const hpK = clamp(p.hp / p.maxHp, 0, 1);
    this.hpGhost = hpK < this.hpGhost ? Math.max(hpK, this.hpGhost - dt * 0.35) : hpK;
    const hx = 17, hy = 8, hw = Math.round(40 + p.maxHp * 0.7), low = hpK < 0.28;
    this.sigil(ctx, 8, hy + 4, 6, low && Math.floor(this.t * 6) % 2 ? '#ff5a4a' : '#a8761a', 0.0);
    ctx.fillStyle = INK; ctx.fillRect(hx - 3, hy - 3, hw + 6, 13);
    ctx.fillStyle = '#3a3945'; ctx.fillRect(hx - 3, hy - 3, hw + 6, 1); ctx.fillRect(hx - 3, hy + 9, hw + 6, 1); ctx.fillRect(hx - 3, hy - 3, 1, 13); ctx.fillRect(hx + hw + 2, hy - 3, 1, 13);
    ctx.fillStyle = '#6a6880'; ctx.fillRect(hx - 2, hy - 2, hw + 4, 1);
    ctx.fillStyle = '#1a0408'; ctx.fillRect(hx, hy, hw, 7);
    ctx.fillStyle = '#e8d0d0'; ctx.fillRect(hx, hy, Math.round(hw * this.hpGhost), 7);
    ctx.fillStyle = low && Math.floor(this.t * 6) % 2 ? '#ff5a4a' : CRIM; ctx.fillRect(hx, hy, Math.round(hw * hpK), 7);
    ctx.fillStyle = '#8a1424'; ctx.fillRect(hx, hy + 5, Math.round(hw * hpK), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(hx, hy, Math.round(hw * hpK), 1);
    ctx.fillStyle = 'rgba(11,10,16,0.6)'; for (let t = 10; t < p.maxHp; t += 10) ctx.fillRect(hx + Math.round(hw * t / p.maxHp), hy, 1, 7);
    this.diamond(ctx, hx - 3, hy + 3, '#a8761a'); this.diamond(ctx, hx + hw + 2, hy + 3, '#a8761a');
    this.text(ctx, String(Math.ceil(p.hp)), hx + hw + 8, hy, PALE);
    // posture: a thin guard meter above health. Fills when you BLOCK; full = guard break. Red + flashing while you are exposed.
    if (d.posture && (p.posture > 0.5 || p.vulnT > 0)) {
      const k = clamp(p.posture / d.posture.max, 0, 1), exposed = p.vulnT > 0;
      ctx.fillStyle = INK; ctx.fillRect(hx - 1, hy - 7, hw + 2, 4);
      ctx.fillStyle = exposed ? (Math.floor(this.t * 12) % 2 ? '#ff5a4a' : '#7a1020') : k > 0.7 ? '#ff9a3a' : '#cfcbd8';
      ctx.fillRect(hx, hy - 6, Math.round(hw * (exposed ? 1 : k)), 2);
    }

    // oath meter: slimmer frame, five segments, burns gold-red while Oathbreaker is active
    const oy = hy + 13, ow = Math.round(hw * 0.7), on = p.oathOn;
    ctx.fillStyle = INK; ctx.fillRect(hx - 2, oy - 2, ow + 4, 8);
    ctx.fillStyle = on ? '#a8761a' : '#3a3945'; ctx.fillRect(hx - 2, oy - 2, ow + 4, 1); ctx.fillRect(hx - 2, oy + 5, ow + 4, 1); ctx.fillRect(hx - 2, oy - 2, 1, 8); ctx.fillRect(hx + ow + 1, oy - 2, 1, 8);
    ctx.fillStyle = '#1c0a12'; ctx.fillRect(hx, oy, ow, 4);
    const ok = on ? p.oathT / d.oath.duration : p.oath / d.oath.max;
    ctx.fillStyle = on ? (Math.floor(this.t * 10) % 2 ? '#ff5a4a' : '#ffd75a') : p.oath > 70 ? '#ff9a3a' : '#a8142a';
    ctx.fillRect(hx, oy, Math.round(ow * clamp(ok, 0, 1)), 4);
    ctx.fillStyle = 'rgba(11,10,16,0.7)'; for (let i = 1; i < 5; i++) ctx.fillRect(hx + Math.round(ow * i / 5), oy, 1, 4);
    this.diamond(ctx, 8, oy + 2, on ? '#ff5a4a' : p.oath > 70 ? '#ff9a3a' : '#7a1020');
    this.text(ctx, on ? 'OATHBREAKER' : 'OATH', hx + ow + 6, oy - 2, on ? CRIM : '#8a2030');

    // soul bolts: faceted blue gems
    const sy = oy + 9;
    for (let i = 0; i < d.soul.max; i++) {
      const full = i < p.soul, gx = hx + i * 9 + 3;
      this.gem(ctx, gx, sy + 3, full ? BLUE : '#1b3a5a', full ? '#c4ecff' : '#2e5f8a', full);
    }
    // weapon slot: framed icon, name, swap key
    const wi = this.bank.frame('icon.' + p.weaponId, 0);
    const wx = hx + 44, wy = sy - 1;   // below the oath bar (it used to sit on top of it)
    ctx.fillStyle = INK; ctx.fillRect(wx - 2, wy - 2, 25, 15);
    ctx.fillStyle = '#3a3945'; ctx.fillRect(wx - 2, wy - 2, 25, 1); ctx.fillRect(wx - 2, wy + 12, 25, 1); ctx.fillRect(wx - 2, wy - 2, 1, 15); ctx.fillRect(wx + 22, wy - 2, 1, 15);
    ctx.fillStyle = '#16151c'; ctx.fillRect(wx - 1, wy - 1, 23, 13);
    if (wi) ctx.drawImage(wi, wx + 1, wy + 1);
    this.text(ctx, p.weaponId === 'kings_ruin' ? 'KINGS RUIN' : 'GRAVEKEEPER', wx + 27, sy + 2, PALE);
    if (p.weapons.kings_ruin) this.keycap(ctx, 'Q', wx + 27 + 74, sy + 1);
    const cd = p.specialCd > 0 ? 1 - p.specialCd / d.special.cooldown : 1;
    this.keycap(ctx, 'L', 8, sy + 10);
    ctx.fillStyle = INK; ctx.fillRect(hx - 1, sy + 12, 42, 5); ctx.fillStyle = '#2a2933'; ctx.fillRect(hx, sy + 13, 40, 3);
    ctx.fillStyle = cd >= 1 ? GOLD : '#8a6347'; ctx.fillRect(hx, sy + 13, Math.round(40 * cd), 3);
    if (cd >= 1) this.diamond(ctx, hx + 44, sy + 14, GOLD);
    // healing flasks: small red vials, hollow when spent; the R key sits beside them
    const fm = world.maxFlasks;
    for (let i = 0; i < fm; i++) {
      const fx0 = hx + 71 + i * 9, full = i < p.flasks;
      ctx.fillStyle = INK; ctx.fillRect(fx0 - 1, sy + 10, 8, 10);
      ctx.fillStyle = full ? '#7a1020' : '#241218'; ctx.fillRect(fx0, sy + 12, 6, 7);
      if (full) { ctx.fillStyle = '#d42a3c'; ctx.fillRect(fx0 + 1, sy + 13, 4, 5); ctx.fillStyle = '#ff7a6a'; ctx.fillRect(fx0 + 1, sy + 13, 1, 3); }
      ctx.fillStyle = '#8a8498'; ctx.fillRect(fx0 + 2, sy + 10, 2, 3);
    }
    if (p.state === 'drink') { ctx.fillStyle = GOLD; ctx.fillRect(hx + 71, sy + 21, Math.round(8 * fm * clamp(p.drinkT / this.data.player.flask.time, 0, 1)), 1); }

    this.drawBossBar(ctx, world, dt);
    this.drawMiniBar(ctx, world, dt);
    this.drawHint(ctx, world);
    this.drawToasts(ctx);
    this.drawSubtitle(ctx);
    if (this.debug) this.text(ctx, `FPS ${this.fps.toFixed(0)}  FX ${world.fx.parts?.length ?? 0}  EN ${world.enemies.filter((e) => e.alive).length}  X ${Math.round(p.x)}`, 4, VIEW_H - 10, '#7ec0e8');
  }

  /** Miniboss bar: slimmer than a boss's, same language (name, health with a pale trail, poise underneath). */
  drawMiniBar(ctx, world, dt) {
    const cur = world.enemies.find((e) => e.isMini && e.engaged);
    if (cur) this.miniRef = cur;
    const m = cur || this.miniRef;
    const show = !!cur && m.alive && !(world.boss && (world.bossActive || world.boss.state === 'intro'));
    this.miniShown = lerp(this.miniShown || 0, show ? 1 : 0, 1 - Math.exp(-6 * dt));
    if (this.miniShown < 0.02 || !m) return;
    const w = 176, x = Math.round((VIEW_W - w) / 2), y = Math.round(VIEW_H - 20 + (1 - this.miniShown) * 24);
    ctx.globalAlpha = this.miniShown;
    this.text(ctx, m.def.name, VIEW_W / 2, y - 12, m.enraged ? '#ff7a6a' : '#cfcbd8', { align: 'center' });
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 8);
    ctx.fillStyle = '#5a5a6a'; ctx.fillRect(x - 2, y - 2, w + 4, 1); ctx.fillRect(x - 2, y + 5, w + 4, 1);
    ctx.fillStyle = '#2a060c'; ctx.fillRect(x, y, w, 4);
    const k = clamp(m.hp / m.maxHp, 0, 1);
    this.miniGhost = this.miniGhost === undefined || this.miniGhostId !== m.id ? k : (k < this.miniGhost ? Math.max(k, this.miniGhost - dt * 0.3) : k); this.miniGhostId = m.id;
    ctx.fillStyle = '#e8d0a0'; ctx.fillRect(x, y, Math.round(w * this.miniGhost), 4);
    ctx.fillStyle = m.enraged ? '#ff5a4a' : '#c8c8d8'; ctx.fillRect(x, y, Math.round(w * k), 4);
    const pk = clamp(1 - m.poise / m.maxPoise, 0, 1);
    ctx.fillStyle = INK; ctx.fillRect(x, y + 5, w, 2); ctx.fillStyle = pk > 0.7 ? '#fff1b0' : GOLD; ctx.fillRect(x + 1, y + 5, Math.round((w - 2) * pk), 1);
    ctx.globalAlpha = 1;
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
    this.text(ctx, b.def.name, VIEW_W / 2, y - 22, flash > 0.3 ? '#fff1b0' : GOLD, { align: 'center' });
    { const nw = this.font.width(b.def.name) / 2 + 10; this.diamond(ctx, VIEW_W / 2 - nw, y - 19, '#a8761a'); this.diamond(ctx, VIEW_W / 2 + nw, y - 19, '#a8761a'); }
    ctx.globalAlpha = this.bossShown * clamp((this.bossIntro - 0.35) * 2.2, 0, 1);
    this.text(ctx, b.def.title, VIEW_W / 2, y - 13, '#8a6347', { align: 'center', shadow: null });
    ctx.globalAlpha = this.bossShown;
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 9);
    ctx.fillStyle = '#6a5a3a'; ctx.fillRect(x - 2, y - 2, w + 4, 1); ctx.fillRect(x - 2, y + 6, w + 4, 1);                      // brass rails
    ctx.fillStyle = '#2a060c'; ctx.fillRect(x, y, w, 5);
    // the bar fills left to right at the start of the encounter, then follows the boss's health
    const k = clamp(b.hp / b.maxHp, 0, 1) * ease;
    this.bossGhost = this.bossGhost === undefined ? k : (k < this.bossGhost ? Math.max(k, this.bossGhost - dt * 0.25) : k);
    ctx.fillStyle = '#e8d0a0'; ctx.fillRect(x, y, Math.round(w * this.bossGhost), 5);
    ctx.fillStyle = flash > 0.5 ? '#fff1b0' : b.phase === 3 ? '#9a6aff' : b.phase === 2 ? (b.kind === 'king' ? '#fff1c8' : '#ff5a4a') : '#d4a024'; ctx.fillRect(x, y, Math.round(w * k), 5);
    // phase marker: a notch while phase 1 runs, a split bell crack once it has broken
    const mx = x + Math.round(w * b.def.phase2At);
    if (b.def.phase3At) { const m3 = x + Math.round(w * b.def.phase3At); ctx.fillStyle = INK; ctx.fillRect(m3, y - 1, 1, 7); ctx.fillStyle = b.phase === 3 ? '#9a6aff' : '#5a4a7a'; ctx.fillRect(m3, y, 1, 5); }
    if (b.phase === 2) { ctx.fillStyle = INK; ctx.fillRect(mx, y - 1, 1, 3); ctx.fillRect(mx + 1, y + 3, 1, 3); ctx.fillStyle = '#7a0e1e'; ctx.fillRect(mx - 1, y + 1, 1, 1); }
    else { ctx.fillStyle = INK; ctx.fillRect(mx, y - 1, 1, 7); }
    // poise (builds from parries; full = stagger)
    const pk = clamp(1 - b.poise / b.maxPoise, 0, 1);
    ctx.fillStyle = INK; ctx.fillRect(x, y + 6, w, 3); ctx.fillStyle = '#4a3a10'; ctx.fillRect(x + 1, y + 7, w - 2, 1);
    ctx.fillStyle = pk > 0.7 ? '#fff1b0' : GOLD; ctx.fillRect(x + 1, y + 7, Math.round((w - 2) * pk), 1);
    { const fc = flash > 0 ? '#fff1b0' : '#a8761a';                                                                           // pointed finials: a bell on each end
      this.diamond(ctx, x - 6, y + 2, fc); this.diamond(ctx, x + w + 6, y + 2, fc);
      ctx.fillStyle = fc; ctx.fillRect(x - 10, y + 2, 2, 1); ctx.fillRect(x + w + 8, y + 2, 2, 1); }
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
    const ty = 74;   // a boss line is up at y 64: drop the toast below it instead of printing over it
    this.big(ctx, tt.text, VIEW_W / 2, ty + (k < 0.1 ? (0.1 - k) * 60 : 0), 2, tt.color, '#1c0a12');
    if (tt.sub) this.text(ctx, tt.sub, VIEW_W / 2, ty + 22, PALE, { align: 'center' });
    ctx.globalAlpha = 1;
  }

  drawSubtitle(ctx) {
    const s = this.sub;
    if (!s) return;
    const a = clamp(Math.min(s.t / 0.3, (s.life - s.t) / 0.4), 0, 1);
    ctx.globalAlpha = a;
    const w = Math.max(...s.lines.map((l) => this.font.width(l))) + 20, x = Math.round((VIEW_W - w) / 2), y = this.bossShown > 0.05 ? 148 : 178;   // with the boss plate up the bottom is taken: speak from above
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
