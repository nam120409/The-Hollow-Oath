// Versioned LocalStorage save. Never throws: a blocked, full or corrupt store falls back to in-memory defaults.
const KEY = 'the-hollow-oath.save';
const VERSION = 1;

export const DEFAULTS = () => ({
  v: VERSION,
  settings: { master: 0.8, sfx: 0.9, music: 0.6, shake: 1, flashes: true, fullFps: true },
  run: null, // { checkpoint, killed:[], taken:[], deaths, time } — present while a run is in progress
  meta: { bossDefeated: false, weapons: { kings_ruin: false }, relicFound: false, bestTime: null, clears: 0, deaths: 0, kills: 0 },
});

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
  const m = raw.meta || {};
  d.meta.bossDefeated = m.bossDefeated === true;
  d.meta.weapons = { kings_ruin: !!(m.weapons && m.weapons.kings_ruin) };
  d.meta.relicFound = m.relicFound === true;
  d.meta.bestTime = typeof m.bestTime === 'number' && m.bestTime > 0 ? m.bestTime : null;
  d.meta.clears = num(m.clears, 0, 9999, 0) | 0; d.meta.deaths = num(m.deaths, 0, 99999, 0) | 0; d.meta.kills = num(m.kills, 0, 99999, 0) | 0;
  const r = raw.run;
  if (r && typeof r === 'object') {
    d.run = {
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
  startRun() { this.data.run = { checkpoint: 0, killed: [], taken: [], deaths: 0, time: 0 }; this.save(); }
  /** Snapshot a world at a checkpoint. */
  checkpointRun(world) {
    this.data.run = {
      checkpoint: world.checkpoint,
      killed: [...world.killedAtCheckpoint], taken: [...world.takenPickups],
      deaths: world.deaths, time: world.time + (this._timeBase || 0),
    };
    this.data.meta.weapons.kings_ruin = this.data.meta.weapons.kings_ruin || !!world.save.weapons?.kings_ruin;
    this.save();
  }
  /** Fold the in-world flags (relic, weapon) into permanent progress. */
  commitMeta(world) {
    const m = this.data.meta;
    if (world.save.relicFound) m.relicFound = true;
    if (world.save.weapons?.kings_ruin) m.weapons.kings_ruin = true;
    if (world.save.bossDefeated) m.bossDefeated = true;
    this.save();
  }
  completeRun(world) {
    const m = this.data.meta;
    this.commitMeta(world);
    m.clears++; m.kills += world.kills; m.deaths += world.deaths;
    if (m.bestTime === null || world.time < m.bestTime) m.bestTime = world.time;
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
