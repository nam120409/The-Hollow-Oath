// App: owns the world, UI, audio and save, and wires the screens together.
// One fixed simulation step per step(); render() draws the latest state with interpolation.
import { VIEW_W, VIEW_H } from './core/util.js';
import { World } from './game/world.js';

export const DT = 1 / 60;

export class App {
  constructor({ data, stage, stages, input, audio, fx, renderer, ui, save, ctx, qa = false }) {
    Object.assign(this, { data, stage, input, audio, fx, renderer, ui, save, ctx, qa });
    this.stages = stages || { 1: stage };
    this.world = null; this.godMode = false; this.frame = 0; this.lastMusic = '';
    this.ui.onSettings = (st) => { this.fx.reduceFlash = st.flashes === false; this.world && (this.world.camera.shakeScale = st.shake); };   // shake is scaled once, in the camera
    this.ui.applySettings();
    this.makeWorld(null);
    this.ui.screen = 'title';
  }

  // ------------------------------------------------------------------ world lifecycle
  makeWorld(run, stageNo) {
    const meta = this.save.meta, s2 = meta.stage2, s3 = meta.stage3, s4 = meta.stage4, s5 = meta.stage5;
    const no = stageNo || (run && run.stage) || 1;
    this.fx.reset();
    this.ui.stageNo = no;
    const w = new World({
      data: this.data, stage: this.stages[no] || this.stage, input: this.input, audio: this.audio, fx: this.fx,
      save: {
        weapons: { ...meta.weapons }, relicFound: false, bossDefeated: false,
        fragments: no === 5 ? [...s5.fragments] : no === 4 ? [...s4.fragments] : no === 3 ? [...s3.fragments] : [...s2.fragments], tutorial: [...(meta.tutorial || [])], lore: no === 5 ? [...s5.lore] : no === 4 ? [...s4.lore] : no === 3 ? [...s3.lore] : no === 2 ? [...s2.lore] : [], sigil: s2.sigil, link: s2.link, miniDefeated: s2.miniDefeated, crown: s3.crown, ember: s4.ember, standard: s5.standard, vessels: [...(meta.vessels || [])],
        hpBonus: (s2.sigil ? this.data.regent.hpBonus : 0) + (s3.crown ? this.data.king.hpBonus : 0) + (s4.ember ? 10 : 0) + (s5.standard ? this.data.marshal.hpBonus : 0) + 10 * (meta.vessels || []).length,
      },
      seed: (Math.random() * 1e9) | 0, startCheckpoint: run ? run.checkpoint : 0,
      progress: run ? { killed: run.killed, taken: run.taken } : null,
    });
    w.camera.shakeScale = this.save.settings.shake;
    w.onEvent = (name, data) => this.onWorldEvent(name, data);
    if (run) { w.time = run.time || 0; }
    this.world = w;
    this.renderer.setLevel(w);
    this.renderer.ambient.onBolt = () => this.audio.play('bellToll', { vol: 0.25 });
    return w;
  }

  onWorldEvent(name, data) {
    this.ui.onEvent(name, data);
    const w = this.world;
    switch (name) {
      case 'checkpoint': case 'rest': this.save.checkpointRun(w); break;   // a lit flame or a rest is the save point
      case 'portalEnter': this.handlePortal(w); break;
      case 'relic': case 'weapon': case 'fragment': case 'sigil': case 'crown': case 'emberGet': case 'standardGet': case 'linkGet': case 'miniDefeated': case 'vessel': case 'lore': case 'rewardDropped': this.save.commitMeta(w); break;   // rewardDropped = boss down: saved before the reward is even touched
      case 'tutorial': this.save.commitTutorial(w); break;
      case 'deathScreen': this.audio.play('deathSting'); break;
      case 'victory': this.save.completeRun(w); this.audio.play('victory'); break;
      default: break;
    }
  }

  startNew() { this.save.startRun(1); this.makeWorld(null, 1); this.ui.introIdx = 0; this.ui.go('intro'); }
  /** Start a fresh run in a region (internal stage id). Weapons, relics, vessels and discoveries carry over from the save. */
  enterStage(no) {
    const R = this.data.journey.regions[no], B = R.boss;
    this.save.startRun(no); this.makeWorld(null, no); this.ui.go('play');
    this.ui.toast(R.tag, B.color, R.name, 3);
    if (R.intro) this.ui.subtitle(this.data.text[R.intro], 5.2, R.name);
  }
  enterHollow() { this.enterStage(2); }
  enterFoundry() { this.enterStage(4); }
  enterMuster() { this.enterStage(5); }
  enterSanctuary() { this.enterStage(3); }
  /** The player stepped into a portal: bank the region, show the portal's story card, then enter the next region (cmd 'portalDone'). */
  handlePortal(w) {
    const J = this.data.journey, no = w.stageNo, pj = J.portals[no];
    if (!pj) return;
    const kind = w.portal && w.portal.kind, color = kind === 'drowned' ? '#ff5a4a' : kind === 'slag' ? '#ff9a3a' : kind === 'frost' || kind === 'muster' ? '#9ad8ff' : '#ffd75a';
    this.save.completeRun(w);
    this.save.startRun(pj.to);   // Continue resumes at the start of the next region even if the tab closes mid-transition
    this.nextStage = pj.to;
    this.audio.play('gate'); this.audio.setDuck(0.5);
    this.ui.startPortal({ name: pj.name, lore: pj.lore, to: pj.to, toName: J.regions[pj.to].name, color });
  }
  /** The ending is over (or skipped): the game counts as completed, back to a fresh title screen. */
  finishEnding() { this.save.markEnded(); this.toMenu(); }
  /** Konami code on the title screen: developer mode. Unlocks everything and persists in the save. */
  devUnlock() {
    const ids = (no, type) => ((this.stages[no] && this.stages[no].pickups) || []).filter((q) => q.type === type).map((q) => q.id).filter(Boolean);
    this.save.unlockAll({ vessels: [1, 2, 3, 4, 5].flatMap((n) => ids(n, 'vessel')), frag2: [...ids(1, 'fragment'), ...ids(2, 'fragment')], frag3: ids(3, 'fragment'), frag4: ids(4, 'fragment'), frag5: ids(5, 'fragment') });
    this.audio.play('relic'); this.ui.devFlash = 4;
  }
  continueRun() { this.makeWorld(this.save.run); this.ui.go('play'); this.ui.toast('CONTINUE', '#cfcbd8', '', 1.4); }
  beginPlay() { this.ui.go('play'); }
  toMenu() { this.makeWorld(null, 1); this.ui.go('title'); }
  respawn(countDeath) { const w = this.world; w.respawn(); if (!countDeath) w.deaths = Math.max(0, w.deaths - 1); this.ui.go('play'); }

  handle(cmd) {
    if (cmd !== 'menu') this.audio.setDuck(1);
    switch (cmd) {
      case 'new': this.startNew(); break;
      case 'portalDone': this.audio.setDuck(1); this.enterStage(this.nextStage || 2); break;
      case 'devUnlock': this.devUnlock(); break;
      case 'devGod': this.godMode = !this.godMode; this.ui.godMode = this.godMode; this.audio.play('uiSelect'); break;
      case 'enterHollow': this.enterHollow(); break;
      case 'enterFoundry': this.enterFoundry(); break;
      case 'enterMuster': this.enterMuster(); break;
      case 'enterSanctuary': this.enterSanctuary(); break;
      case 'ending': this.audio.setDuck(1); this.ui.startEnding(); break;   // from victory, the title menu or the completion screen
      case 'endingDone': this.finishEnding(); break;
      case 'continue': this.continueRun(); break;
      case 'startRun': this.beginPlay(); break;
      case 'resume': this.audio.setDuck(1); this.ui.go('play'); break;
      case 'closeTutorial': this.ui.go('play'); break;
      case 'restart': this.respawn(false); break;
      case 'retry': this.respawn(true); break;
      case 'menu': this.toMenu(); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ simulation
  step() {
    const { input, world: w, ui } = this;
    this.frame++;
    const wasPlaying = ui.screen === 'play'; // ESC that *resumes* must not also count as a fresh pause press this same step
    const cmd = ui.update(DT, input);
    if (ui.screen === 'ending' && ui.endPhase === 'end' && !this.save.meta.stage3.ended) this.save.markEnded();   // credits done: completion persists even if the tab closes now
    if (cmd) this.handle(cmd);
    const world = this.world; // may have been replaced by handle()
    // Menu presses (confirm = J / Space) must never leak into gameplay as a buffered attack or jump.
    if (!wasPlaying) input.clearBuffer();

    if (ui.screen === 'play') {
      if (wasPlaying && input.pressed('pause') && world.mode === 'play' && world.player.alive) { ui.go('pause'); this.audio.play('pause'); this.audio.setDuck(0.3); }
      else {
        world.update(DT);
        if (world.pendingDialogue) { const n = world.pendingDialogue; world.pendingDialogue = null; ui.openDialogue(n); this.audio.setDuck(0.3); }
        if (world.pendingTutorial) { const text = world.pendingTutorial; world.pendingTutorial = null; ui.openTutorial(text); this.audio.setDuck(0.3); }
        if (this.godMode) { world.player.hp = world.player.maxHp; }
        this.ambientFx(world);
      }
    } else if (ui.screen === 'title' || (ui.screen === 'settings' && ui.prev === 'title')) {
      input.locked = true; world.update(DT); input.locked = false; // living backdrop, no player input
    } else if (ui.screen === 'dead' || ui.screen === 'victory') {
      world.update(DT);
      this.audio.setDuck(ui.screen === 'dead' ? 0.35 : 0.8);
    }
    this.fx.update(world.hitstopT > 0 ? DT * 0.3 : DT);
    this.syncMusic(world);
    input.endStep();
    void w;
  }

  ambientFx(world) {
    const p = world.player;
    if (p.oathOn && p.alive && this.frame % 4 === 0) this.fx.ash(p.cx + (Math.random() - 0.5) * 8, p.cy + 6, 1);
    if (p.state === 'charge' && this.frame % 3 === 0) this.fx.chargeMote(p.cx, p.cy - 4, p.oathOn);
  }

  syncMusic(world) {
    const ui = this.ui, b = world.boss;
    const home = world.stage.music || 'village', bk = world.stage.boss && world.stage.boss.kind, regent = bk === 'regent', king = bk === 'king', smith = bk === 'smith', bm = world.stage.bossMusic || (bk === 'marshal' ? 'marshal' : null);
    let want = this.lastMusic || 'menu';
    if (ui.screen === 'title' || ui.screen === 'intro' || (ui.screen === 'settings' && ui.prev === 'title') || (ui.screen === 'victory' && world.stageNo !== 3)) want = 'menu';
    else if (ui.screen === 'ending') want = 'ending';
    else if (ui.screen === 'portal') want = 'none';
    else if (ui.screen === 'victory') want = 'none';
    else if (ui.screen === 'play' || ui.screen === 'dead' || ui.screen === 'pause' || ui.screen === 'settings' || ui.screen === 'tutorial') {
      want = home;
      if (b) {
        if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') want = 'none';
        else if (b.active && b.alive) { want = bm || (king ? 'king' : regent ? 'regent' : smith ? 'smith' : 'boss'); this.audio.setIntensity(b.phase >= 3 ? 1 : b.phase === 2 ? 0.7 : 0.15 + 0.5 * (1 - b.hp / b.maxHp)); }
        else if (b.state === 'phase') want = bm || (king ? 'king' : regent ? 'regent' : smith ? 'smith' : 'boss');
      }
      if (b && b.defeated) want = home;
    }
    if (want !== this.lastMusic) { this.lastMusic = want; this.audio.playMusic(want); }
  }

  // ------------------------------------------------------------------ drawing
  render(alpha, frameDt, fps) {
    const { ctx, ui, world } = this;
    ui.fps += (fps - ui.fps) * 0.1;
    if (ui.screen === 'intro' || ui.screen === 'ending' || ui.screen === 'portal') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
    else this.renderer.draw(ctx, world, alpha, frameDt);
    if (ui.screen !== 'title' && ui.screen !== 'intro' && ui.screen !== 'ending' && ui.screen !== 'portal' && !(ui.screen === 'settings' && ui.prev === 'title')) ui.drawHUD(ctx, world, frameDt);
    ui.drawScreen(ctx, world);
  }

  // ------------------------------------------------------------------ QA hooks (enabled with ?qa=1)
  qaTeleport(tx) { const p = this.world.player; p.x = tx * 16; p.y = 160; p.vx = 0; p.vy = 0; this.world.camera.snapTo(p); }
}
