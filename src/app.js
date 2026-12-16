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
    const meta = this.save.meta, s2 = meta.stage2, s3 = meta.stage3, s4 = meta.stage4;
    const no = stageNo || (run && run.stage) || 1;
    this.fx.reset();
    this.ui.stageNo = no;
    const w = new World({
      data: this.data, stage: this.stages[no] || this.stage, input: this.input, audio: this.audio, fx: this.fx,
      save: {
        weapons: { ...meta.weapons }, relicFound: false, bossDefeated: false,
        fragments: no === 4 ? [...s4.fragments] : no === 3 ? [...s3.fragments] : [...s2.fragments], tutorial: [...(meta.tutorial || [])], lore: no === 4 ? [...s4.lore] : no === 3 ? [...s3.lore] : no === 2 ? [...s2.lore] : [], sigil: s2.sigil, link: s2.link, miniDefeated: s2.miniDefeated, crown: s3.crown, ember: s4.ember, vessels: [...(meta.vessels || [])],
        hpBonus: (s2.sigil ? this.data.regent.hpBonus : 0) + (s3.crown ? this.data.king.hpBonus : 0) + (s4.ember ? 10 : 0) + 10 * (meta.vessels || []).length,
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
      case 'checkpoint': this.save.checkpointRun(w); break;
      case 'relic': case 'weapon': case 'fragment': case 'sigil': case 'crown': case 'emberGet': case 'linkGet': case 'miniDefeated': case 'vessel': case 'lore': case 'rewardDropped': this.save.commitMeta(w); break;   // rewardDropped = boss down: saved before the reward is even touched
      case 'tutorial': this.save.commitTutorial(w); break;
      case 'deathScreen': this.audio.play('deathSting'); break;
      case 'victory': this.save.completeRun(w); this.audio.play('victory'); break;
      default: break;
    }
  }

  startNew() { this.save.startRun(1); this.makeWorld(null, 1); this.ui.introIdx = 0; this.ui.go('intro'); }
  /** Stage 01 -> Stage 02: a fresh run in The Hollow. Weapons, the sigil and the Stage 02 discoveries carry over from the save. */
  enterHollow() {
    this.save.startRun(2); this.makeWorld(null, 2); this.ui.go('play');
    this.ui.toast('STAGE 02', '#ff5a4a', 'THE HOLLOW', 3);
    this.ui.subtitle(this.data.text.hollowIntro, 5.2, 'THE HOLLOW');
  }
  /** Stage 02 -> Foundry (play-order Stage 03, internal stage 4): a fresh run in The Ashen Foundry. */
  enterFoundry() {
    this.save.startRun(4); this.makeWorld(null, 4); this.ui.go('play');
    this.ui.toast('STAGE 03', '#ff9a3a', 'THE ASHEN FOUNDRY', 3);
    this.ui.subtitle(this.data.text.foundryIntro, 5.2, 'THE ASHEN FOUNDRY');
  }
  /** Foundry -> Last Sanctuary (play-order Stage 04, internal stage 3): a fresh run. Weapons, sigil and earlier discoveries carry over from the save. */
  enterSanctuary() {
    this.save.startRun(3); this.makeWorld(null, 3); this.ui.go('play');
    this.ui.toast('STAGE 04', '#fff1c8', 'THE LAST SANCTUARY', 3);
    this.ui.subtitle(this.data.text.sanctumIntro, 5.2, 'THE LAST SANCTUARY');
  }
  /** The ending is over (or skipped): the game counts as completed, back to a fresh title screen. */
  finishEnding() { this.save.markEnded(); this.toMenu(); }
  continueRun() { this.makeWorld(this.save.run); this.ui.go('play'); this.ui.toast('CONTINUE', '#cfcbd8', '', 1.4); }
  beginPlay() { this.ui.go('play'); }
  toMenu() { this.makeWorld(null, 1); this.ui.go('title'); }
  respawn(countDeath) { const w = this.world; w.respawn(); if (!countDeath) w.deaths = Math.max(0, w.deaths - 1); this.ui.go('play'); }

  handle(cmd) {
    if (cmd !== 'menu') this.audio.setDuck(1);
    switch (cmd) {
      case 'new': this.startNew(); break;
      case 'enterHollow': this.enterHollow(); break;
      case 'enterFoundry': this.enterFoundry(); break;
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
    const home = world.stage.music || 'village', bk = world.stage.boss && world.stage.boss.kind, regent = bk === 'regent', king = bk === 'king', smith = bk === 'smith';
    let want = this.lastMusic || 'menu';
    if (ui.screen === 'title' || ui.screen === 'intro' || (ui.screen === 'settings' && ui.prev === 'title') || (ui.screen === 'victory' && world.stageNo !== 3)) want = 'menu';
    else if (ui.screen === 'ending') want = 'ending';
    else if (ui.screen === 'victory') want = 'none';
    else if (ui.screen === 'play' || ui.screen === 'dead' || ui.screen === 'pause' || ui.screen === 'settings' || ui.screen === 'tutorial') {
      want = home;
      if (b) {
        if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') want = 'none';
        else if (b.active && b.alive) { want = king ? 'king' : regent ? 'regent' : smith ? 'smith' : 'boss'; this.audio.setIntensity(b.phase >= 3 ? 1 : b.phase === 2 ? 0.7 : 0.15 + 0.5 * (1 - b.hp / b.maxHp)); }
        else if (b.state === 'phase') want = king ? 'king' : regent ? 'regent' : smith ? 'smith' : 'boss';
      }
      if (b && b.defeated) want = home;
    }
    if (want !== this.lastMusic) { this.lastMusic = want; this.audio.playMusic(want); }
  }

  // ------------------------------------------------------------------ drawing
  render(alpha, frameDt, fps) {
    const { ctx, ui, world } = this;
    ui.fps += (fps - ui.fps) * 0.1;
    if (ui.screen === 'intro' || ui.screen === 'ending') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
    else this.renderer.draw(ctx, world, alpha, frameDt);
    if (ui.screen !== 'title' && ui.screen !== 'intro' && ui.screen !== 'ending' && !(ui.screen === 'settings' && ui.prev === 'title')) ui.drawHUD(ctx, world, frameDt);
    ui.drawScreen(ctx, world);
  }

  // ------------------------------------------------------------------ QA hooks (enabled with ?qa=1)
  qaTeleport(tx) { const p = this.world.player; p.x = tx * 16; p.y = 160; p.vx = 0; p.vy = 0; this.world.camera.snapTo(p); }
}
