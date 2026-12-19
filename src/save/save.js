// Versioned LocalStorage save. Never throws: a blocked, full or corrupt store falls back to in-memory defaults.
const KEY = 'the-hollow-oath.save';
const VERSION = 1;

export const DEFAULTS = () => ({
  v: VERSION,
  settings: { master: 0.8, sfx: 0.9, music: 0.6, shake: 1, flashes: true, fullFps: true },
  run: null, // { stage, checkpoint, killed:[], taken:[], deaths, time } — present while a run is in progress
  meta: {
    bossDefeated: false, weapons: { kings_ruin: false }, relicFound: false, bestTime: null, clears: 0, deaths: 0, kills: 0,
    dev: false, // developer mode, switched on with the Konami code on the title screen
    vessels: [], // permanent health vessels found (ids)
    tutorial: [], // tutorial panels already read, keys like "1:3" (stage:prompt index)
    // Stage 02 progress (additive: older saves simply get these defaults)
    stage2: { unlocked: false, bossDefeated: false, sigil: false, link: false, miniDefeated: false, fragments: [], lore: [], clears: 0, bestTime: null },
    // Stage 03 progress (additive). `ended` = the ending has been seen (game completed).
    stage3: { unlocked: false, bossDefeated: false, crown: false, ended: false, fragments: [], lore: [], clears: 0, bestTime: null },
    // The Foundry (internal stage 4, played between the Hollow and the Sanctuary). Additive: older saves get these defaults.
    stage4: { unlocked: false, bossDefeated: false, ember: false, fragments: [], lore: [], clears: 0, bestTime: null },
    // The Winter Muster (internal stage 5, between the Foundry and the Last Sanctuary). Additive: older saves get these defaults. `standard` = the Marshal's reward was taken.
    stage5: { unlocked: false, bossDefeated: false, standard: false, fragments: [], lore: [], clears: 0, bestTime: null },
  },
});

const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, 64) : []);
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** Merge untrusted JSON onto defaults, field by field, so a damaged save can never crash the game. */
export function sanitize(raw) {
  const d = DEFAULTS();
  if (!raw || typeof raw !== 'object') return d;
  const s = raw.settings || {};
  d.settings.master = num(s.master, 0, 1, d.settings.master);
  d.settings.sfx = num(s.sfx, 0, 1, d.settings.sfx);
  d.settings.music = num(s.music, 0, 1, d.settings.music);
  d.settings.shake = num(s.shake, 0, 1, d.settings.shake);
  if (typeof s.flashes === 'boolean') d.settings.flashes = s.flashes;
  if (typeof s.fullFps === 'boolean') d.settings.fullFps = s.fullFps;
  const m = raw.meta || {};
  d.meta.dev = m.dev === true;
  d.meta.bossDefeated = m.bossDefeated === true;
  d.meta.weapons = { kings_ruin: !!(m.weapons && m.weapons.kings_ruin) };
  d.meta.relicFound = m.relicFound === true;
  d.meta.tutorial = ids(m.tutorial);
  d.meta.vessels = ids(m.vessels);
  d.meta.bestTime = typeof m.bestTime === 'number' && m.bestTime > 0 ? m.bestTime : null;
  d.meta.clears = num(m.clears, 0, 9999, 0) | 0; d.meta.deaths = num(m.deaths, 0, 99999, 0) | 0; d.meta.kills = num(m.kills, 0, 99999, 0) | 0;
  const s2 = m.stage2 || {};
  d.meta.stage2 = {
    unlocked: s2.unlocked === true || d.meta.bossDefeated, bossDefeated: s2.bossDefeated === true, sigil: s2.sigil === true, link: s2.link === true, miniDefeated: s2.miniDefeated === true,
    fragments: ids(s2.fragments), lore: Array.isArray(s2.lore) ? s2.lore.filter((x) => Number.isInteger(x) && x >= 0 && x < 64).slice(0, 64) : [],
    clears: num(s2.clears, 0, 9999, 0) | 0, bestTime: typeof s2.bestTime === 'number' && s2.bestTime > 0 ? s2.bestTime : null,
  };
  const s4 = m.stage4 || {}, s3 = m.stage3 || {};
  d.meta.stage4 = {
    unlocked: s4.unlocked === true || d.meta.stage2.bossDefeated || s3.unlocked === true, bossDefeated: s4.bossDefeated === true || s3.unlocked === true, ember: s4.ember === true,
    fragments: ids(s4.fragments), lore: Array.isArray(s4.lore) ? s4.lore.filter((x) => Number.isInteger(x) && x >= 0 && x < 64).slice(0, 64) : [],
    clears: num(s4.clears, 0, 9999, 0) | 0, bestTime: typeof s4.bestTime === 'number' && s4.bestTime > 0 ? s4.bestTime : null,
  };
  const s5 = m.stage5 || {};
  d.meta.stage5 = {
    // saves from before the Muster existed: a beaten Foundry or an opened Sanctuary means the Muster was never required, but it stays open to visit
    unlocked: s5.unlocked === true || d.meta.stage4.bossDefeated || s3.unlocked === true, bossDefeated: s5.bossDefeated === true, standard: s5.standard === true,
    fragments: ids(s5.fragments), lore: Array.isArray(s5.lore) ? s5.lore.filter((x) => Number.isInteger(x) && x >= 0 && x < 64).slice(0, 64) : [],
    clears: num(s5.clears, 0, 9999, 0) | 0, bestTime: typeof s5.bestTime === 'number' && s5.bestTime > 0 ? s5.bestTime : null,
  };
  d.meta.stage3 = {
    unlocked: s3.unlocked === true || d.meta.stage5.bossDefeated, bossDefeated: s3.bossDefeated === true || s3.ended === true, crown: s3.crown === true, ended: s3.ended === true,
    fragments: ids(s3.fragments), lore: Array.isArray(s3.lore) ? s3.lore.filter((x) => Number.isInteger(x) && x >= 0 && x < 64).slice(0, 64) : [],
    clears: num(s3.clears, 0, 9999, 0) | 0, bestTime: typeof s3.bestTime === 'number' && s3.bestTime > 0 ? s3.bestTime : null,
  };
  const r = raw.run;
  if (r && typeof r === 'object') {
    d.run = {
      stage: r.stage === 5 ? 5 : r.stage === 4 ? 4 : r.stage === 3 ? 3 : r.stage === 2 ? 2 : 1,
      checkpoint: num(r.checkpoint, 0, 20, 0) | 0,
      killed: Array.isArray(r.killed) ? r.killed.filter((x) => typeof x === 'string').slice(0, 200) : [],
      taken: Array.isArray(r.taken) ? r.taken.filter((x) => typeof x === 'string').slice(0, 200) : [],
      deaths: num(r.deaths, 0, 99999, 0) | 0,
      time: num(r.time, 0, 1e7, 0),
    };
  }
  return d;
}

export class SaveStore {
  constructor(storage) {
    this.storage = storage ?? safeStorage();
    this.data = DEFAULTS();
    this.persistent = !!this.storage;
    this.load();
  }
  load() {
    try {
      const txt = this.storage && this.storage.getItem(KEY);
      this.data = sanitize(txt ? JSON.parse(txt) : null);
    } catch (e) { console.warn('[save] could not read save, starting fresh:', e.message); this.data = DEFAULTS(); }
    return this.data;
  }
  save() {
    if (!this.storage) return false;
    try { this.storage.setItem(KEY, JSON.stringify(this.data)); return true; } catch (e) { this.persistent = false; console.warn('[save] write failed:', e.message); return false; }
  }
  get settings() { return this.data.settings; }
  get meta() { return this.data.meta; }
  get run() { return this.data.run; }
  hasRun() { return !!this.data.run; }
  startRun(stage = 1) { this.data.run = { stage, checkpoint: 0, killed: [], taken: [], deaths: 0, time: 0 }; this.save(); }
  /** Snapshot a world at a checkpoint. */
  checkpointRun(world) {
    this.data.run = {
      stage: world.stageNo || 1, checkpoint: world.checkpoint,
      killed: [...world.killedAtCheckpoint], taken: [...world.takenPickups],
      deaths: world.deaths, time: world.time + (this._timeBase || 0),
    };
    this.data.meta.weapons.kings_ruin = this.data.meta.weapons.kings_ruin || !!world.save.weapons?.kings_ruin;
    this.mergeStage2(world); this.mergeStage3(world); this.mergeStage4(world); this.mergeStage5(world);
    this.save();
  }
  /** Remember which tutorial panels were read, so they never pause the game again. */
  commitTutorial(world) {
    const m = this.data.meta;
    for (const k of world.tutSeen) if (!m.tutorial.includes(k) && m.tutorial.length < 64) m.tutorial.push(k);
    this.save();
  }
  /** Fold Stage 02 discoveries (fragments, lore, sigil, boss) into permanent progress. Stage 01 worlds leave it untouched. */
  mergeStage2(world) {
    if ((world.stageNo || 1) !== 2) return;
    const s2 = this.data.meta.stage2;
    for (const id of world.save.fragments || []) if (!s2.fragments.includes(id)) s2.fragments.push(id);
    for (const i of world.loreSeen || []) if (!s2.lore.includes(i)) s2.lore.push(i);
    if (world.save.sigil) s2.sigil = true;
    if (world.save.link) s2.link = true;
    if (world.save.miniDefeated) s2.miniDefeated = true;
    if (world.save.bossDefeated) s2.bossDefeated = true;
  }
  /** Fold Stage 03 discoveries (fragments, lore, crown, boss) into permanent progress. Other stages leave it untouched. */
  mergeStage3(world) {
    if ((world.stageNo || 1) !== 3) return;
    const s3 = this.data.meta.stage3;
    for (const id of world.save.fragments || []) if (!s3.fragments.includes(id)) s3.fragments.push(id);
    for (const i of world.loreSeen || []) if (!s3.lore.includes(i)) s3.lore.push(i);
    if (world.save.crown) s3.crown = true;
    if (world.save.bossDefeated) s3.bossDefeated = true;
  }
  /** Fold Foundry discoveries (fragments, lore, ember, boss) into permanent progress. */
  mergeStage4(world) {
    if ((world.stageNo || 1) !== 4) return;
    const s4 = this.data.meta.stage4;
    for (const id of world.save.fragments || []) if (!s4.fragments.includes(id)) s4.fragments.push(id);
    for (const i of world.loreSeen || []) if (!s4.lore.includes(i)) s4.lore.push(i);
    if (world.save.ember) s4.ember = true;
    if (world.save.bossDefeated) s4.bossDefeated = true;
  }
  /** Fold Winter Muster discoveries (fragments, lore, the Standard, boss) into permanent progress. */
  mergeStage5(world) {
    if ((world.stageNo || 1) !== 5) return;
    const s5 = this.data.meta.stage5;
    for (const id of world.save.fragments || []) if (!s5.fragments.includes(id)) s5.fragments.push(id);
    for (const i of world.loreSeen || []) if (!s5.lore.includes(i)) s5.lore.push(i);
    if (world.save.standard) s5.standard = true;
    if (world.save.bossDefeated) s5.bossDefeated = true;
  }
  /** DEVELOPER MODE (Konami code): unlock every region, weapon, relic, boss reward, vessel and lore fragment. `found` = { vessels:[], frag2:[], frag3:[], frag4:[], frag5:[] } ids from the stage data. */
  unlockAll(found = {}) {
    const m = this.data.meta, add = (arr, ids) => { for (const id of ids || []) if (!arr.includes(id) && arr.length < 64) arr.push(id); };
    m.dev = true; m.bossDefeated = true; m.relicFound = true; m.weapons.kings_ruin = true;
    Object.assign(m.stage2, { unlocked: true, bossDefeated: true, sigil: true, link: true, miniDefeated: true });
    Object.assign(m.stage4, { unlocked: true, bossDefeated: true, ember: true });
    Object.assign(m.stage5, { unlocked: true, bossDefeated: true, standard: true });
    Object.assign(m.stage3, { unlocked: true, bossDefeated: true, crown: true });
    add(m.vessels, found.vessels); add(m.stage2.fragments, found.frag2); add(m.stage3.fragments, found.frag3); add(m.stage4.fragments, found.frag4); add(m.stage5.fragments, found.frag5);
    this.save();
  }
  /** The ending was watched: the game counts as completed. */
  markEnded() { const s3 = this.data.meta.stage3; s3.ended = true; s3.bossDefeated = true; s3.unlocked = true; this.save(); }
  /** Fold the in-world flags (relic, weapon) into permanent progress. */
  commitMeta(world) {
    const m = this.data.meta;
    if (world.save.relicFound) m.relicFound = true;
    for (const id of world.save.vessels || []) if (!m.vessels.includes(id) && m.vessels.length < 32) m.vessels.push(id);
    if (world.save.weapons?.kings_ruin) m.weapons.kings_ruin = true;
    if (world.save.bossDefeated && (world.stageNo || 1) === 1) { m.bossDefeated = true; m.stage2.unlocked = true; }   // beating the Bellkeeper opens the way down
    if (world.save.bossDefeated && (world.stageNo || 1) === 2) m.stage4.unlocked = true;     // beating the Regent opens the Foundry
    if (world.save.bossDefeated && (world.stageNo || 1) === 4) m.stage5.unlocked = true;     // beating the Crownsmith opens the Winter Muster
    if (world.save.bossDefeated && (world.stageNo || 1) === 5) m.stage3.unlocked = true;     // beating the Standing Marshal opens the Last Sanctuary
    this.mergeStage2(world); this.mergeStage3(world); this.mergeStage4(world);
    this.save();
  }
  completeRun(world) {
    const m = this.data.meta;
    this.commitMeta(world);
    m.kills += world.kills; m.deaths += world.deaths;
    if ((world.stageNo || 1) === 5) { m.stage5.clears++; if (m.stage5.bestTime === null || world.time < m.stage5.bestTime) m.stage5.bestTime = world.time; }
    else if ((world.stageNo || 1) === 4) { m.stage4.clears++; if (m.stage4.bestTime === null || world.time < m.stage4.bestTime) m.stage4.bestTime = world.time; }
    else if ((world.stageNo || 1) === 3) { m.stage3.clears++; if (m.stage3.bestTime === null || world.time < m.stage3.bestTime) m.stage3.bestTime = world.time; }
    else if ((world.stageNo || 1) === 2) { m.stage2.clears++; if (m.stage2.bestTime === null || world.time < m.stage2.bestTime) m.stage2.bestTime = world.time; }
    else { m.clears++; if (m.bestTime === null || world.time < m.bestTime) m.bestTime = world.time; }
    this.data.run = null;
    this.save();
  }
  clearRun() { this.data.run = null; this.save(); }
  wipe() { this.data = DEFAULTS(); this.save(); }
}

function safeStorage() {
  try { // even *reading* window.localStorage throws in some privacy modes
    if (typeof localStorage === 'undefined') return null;
    const t = '__t'; localStorage.setItem(t, '1'); localStorage.removeItem(t);
    return localStorage;
  } catch (e) { return null; }
}
