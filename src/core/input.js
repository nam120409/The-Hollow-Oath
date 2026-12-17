// Action-based input. Game code asks about ACTIONS, never raw keys.
// Presses are recorded as they arrive and handed to the next fixed simulation step,
// so a tap shorter than one step is never lost and never counted twice.
//
// Two ways to read a press:
//  - pressed(a)        edge for ONE step (menus / UI).
//  - consume(a, win)   INPUT BUFFER for gameplay: a press stays available for `win` seconds of
//                      *simulated* time (hit-stop does not age it) until an action takes it.
//                      This is what stops presses made during hit-stop, wind-up or recovery
//                      from being silently thrown away.
export const DEFAULT_BINDINGS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  dash: ['ShiftLeft', 'ShiftRight'],
  light: ['KeyJ'],
  heavy: ['KeyK'],
  special: ['KeyL'],
  ranged: ['KeyI'],
  parry: ['KeyO'],
  heal: ['KeyR'],
  interact: ['KeyE'],
  swap: ['KeyQ', 'Tab'],
  pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'Space', 'KeyJ'],
  back: ['Escape', 'Backspace', 'KeyK'],
};

export class Input {
  constructor(bindings = DEFAULT_BINDINGS) {
    this.bindings = bindings;
    this.codesDown = new Set();
    this.virtual = new Set(); // scripted / test input
    this._pressed = new Set();
    this._released = new Set();
    this._buf = new Map();   // action -> age (s of simulated time) since the press
    this.lastPressedCode = null;
    this.codeHistory = [];   // last raw key codes, for the Konami code on the title screen
    this.mode = 'keyboard';
    this.locked = false; // true while a cutscene owns the player
    this._codeMap = new Map();
    this._rebuild();
  }

  _rebuild() {
    this._codeMap.clear();
    for (const [action, codes] of Object.entries(this.bindings)) {
      for (const c of codes) {
        if (!this._codeMap.has(c)) this._codeMap.set(c, []);
        this._codeMap.get(c).push(action);
      }
    }
  }

  isDown(action) {
    if (this.locked) return false;
    if (this.virtual.has(action)) return true;
    const codes = this.bindings[action];
    if (!codes) return false;
    for (const c of codes) if (this.codesDown.has(c)) return true;
    return false;
  }
  pressed(action) { return !this.locked && this._pressed.has(action); }
  released(action) { return !this.locked && this._released.has(action); }

  // ---- input buffer (gameplay) -----------------------------------------
  _press(action) { this._pressed.add(action); this._buf.set(action, 0); }
  /** Age the buffer by one simulated step. Not called during hit-stop, so frozen frames keep presses alive. */
  tick(dt) {
    if (this.locked) { this._buf.clear(); return; }
    for (const [a, age] of this._buf) { const n = age + dt; if (n > 0.4) this._buf.delete(a); else this._buf.set(a, n); }
  }
  /** True when `action` was pressed within the last `win` seconds and not yet consumed. */
  buffered(action, win = 0.15) { return !this.locked && this._buf.has(action) && this._buf.get(action) <= win + 1e-6; }
  /** Age of the buffered press, or null. Consumes it. */
  consumeAge(action, win = 0.15) {
    if (!this.buffered(action, win)) return null;
    const age = this._buf.get(action); this._buf.delete(action); return age;
  }
  consume(action, win = 0.15) { return this.consumeAge(action, win) !== null; }
  clearBuffer(...actions) { if (actions.length) for (const a of actions) this._buf.delete(a); else this._buf.clear(); }

  /** True once when the most recent key codes end with `seq`; the history is cleared on a match. */
  matchCodes(seq) {
    const h = this.codeHistory, n = seq.length;
    if (h.length < n) return false;
    for (let i = 0; i < n; i++) if (h[h.length - n + i] !== seq[i]) return false;
    h.length = 0; return true;
  }
  clearCodes() { this.codeHistory.length = 0; }

  /** Called once after every fixed simulation step. */
  endStep() { this._pressed.clear(); this._released.clear(); }

  /** Horizontal axis from -1..1 (keyboard diagonals are not an issue in 1D). */
  axisX() { return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0); }

  // ---- scripted input for bots and tests -------------------------------
  setDown(action, down) {
    const was = this.isDown(action);
    if (down) { this.virtual.add(action); if (!was) this._press(action); }
    else { this.virtual.delete(action); if (was && !this.isDown(action)) this._released.add(action); }
  }
  tap(action) { this._press(action); this._released.add(action); }
  releaseAll() {
    for (const a of Object.keys(this.bindings)) if (this.isDown(a)) this._released.add(a);
    this.codesDown.clear();
    this.virtual.clear();
    this._buf.clear();
  }

  // ---- DOM wiring -------------------------------------------------------
  attach(target = window) {
    const GAME_KEYS = new Set(['Space', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    this._onDown = (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      const actions = this._codeMap.get(e.code);
      this.lastPressedCode = e.code;
      this.codeHistory.push(e.code); if (this.codeHistory.length > 12) this.codeHistory.shift();
      if (!actions) return;
      for (const a of actions) if (!this.isDown(a)) this._press(a);
      this.codesDown.add(e.code);
    };
    this._onUp = (e) => {
      const actions = this._codeMap.get(e.code);
      this.codesDown.delete(e.code);
      if (!actions) return;
      for (const a of actions) if (!this.isDown(a)) this._released.add(a);
    };
    this._onBlur = () => this.releaseAll();
    target.addEventListener('keydown', this._onDown);
    target.addEventListener('keyup', this._onUp);
    target.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
  }
}
