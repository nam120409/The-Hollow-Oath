// Procedural audio: every sound effect and both music tracks are synthesised with the Web Audio API.
// No samples, no external files. Safe to call before the browser allows audio (everything no-ops until unlock()).
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CRITICAL = new Set(['parryPerfect', 'bellToll', 'bossSlam', 'hurt', 'playerDie', 'bossDying', 'victory', 'oathOn', 'checkpoint', 'relic', 'bossRoar', 'bossPhase']);
const MIN_GAP = { step: 0.16, hitFlesh: 0.035, hitHeavy: 0.05, hitArmor: 0.05, swing1: 0.08, swing2: 0.08, swing3: 0.08, tellParry: 0.1, tellDodge: 0.1, uiMove: 0.04, pickupSoul: 0.05, boltHit: 0.05 };

export class AudioEngine {
  constructor() {
    this.ctx = null; this.vol = { master: 0.8, sfx: 0.9, music: 0.6 };
    this.voices = 0; this.last = new Map(); this.warned = new Set();
    this.pm = 1; this.track = null; this.trackName = 'none'; this.duck = 1; this.intensity = 0;
    this.timer = null; this.step = 0; this.nextT = 0; this.rand = mulberry(7);
  }

  // ------------------------------------------------------------------ lifecycle
  /** Must be called from a user gesture (key/click). Idempotent. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        const c = this.ctx;
        this.master = c.createGain(); this.master.gain.value = this.vol.master;
        this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 5; this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
        this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.vol.sfx;
        this.musicBus = c.createGain(); this.musicBus.gain.value = 0;
        this.verb = c.createConvolver(); this.verb.buffer = this._impulse(1.9, 2.6);
        this.verbGain = c.createGain(); this.verbGain.gain.value = 0.42;
        this.sfxBus.connect(this.comp); this.musicBus.connect(this.comp);
        this.verbSend = c.createGain(); this.verbSend.gain.value = 1;
        this.verbSend.connect(this.verb); this.verb.connect(this.verbGain); this.verbGain.connect(this.comp);
        this.comp.connect(this.master); this.master.connect(c.destination);
        this.noiseBuf = this._noise(2);
        const bufSilent = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = bufSilent; s.connect(c.destination); s.start(0);
        document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume(); });
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.trackName !== 'none' && !this.track) { const t = this.trackName; this.trackName = 'none'; this.playMusic(t); }
      return true;
    } catch (e) { console.warn('[audio] unavailable:', e.message); this.ctx = null; return false; }
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  setVolumes(v) {
    Object.assign(this.vol, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, 0.03);
    this._musicLevel(0.1);
  }
  _musicLevel(tc = 0.4) { if (this.ctx) this.musicBus.gain.setTargetAtTime(this.vol.music * 0.55 * this.duck * (this.trackName === 'none' ? 0 : 1), this.ctx.currentTime, tc); }
  /** Lower the music (pause menu, death) without stopping it. */
  setDuck(d) { this.duck = d; this._musicLevel(0.15); }

  _noise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _impulse(sec, decay) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }

  // ------------------------------------------------------------------ synth primitives
  _end(src, g, stopAt) {
    this.voices++;
    src.onended = () => { this.voices--; try { g.disconnect(); } catch (e) { /* already gone */ } };
    src.stop(stopAt);
  }
  /** Oscillator with pitch glide and exponential envelope. o: {a: attack, wet: reverb send 0..1, bus, det, q} */
  osc(type, f0, f1, dur, vol, at = 0, o = {}) {
    const c = this.ctx, t = c.currentTime + at + 0.005;
    const s = c.createOscillator(), g = c.createGain();
    s.type = type;
    s.frequency.setValueAtTime(Math.max(20, f0 * this.pm), t);
    if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * this.pm), t + dur);
    if (o.det) s.detune.value = o.det;
    const a = o.a ?? 0.004;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = s;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); out = f; }
    out.connect(g); g.connect(o.bus || this.sfxBus);
    if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.verbSend); }
    s.start(t); this._end(s, g, t + dur + 0.05);
    return s;
  }
  /** Filtered noise burst. type: lowpass|highpass|bandpass */
  noise(dur, type, f0, f1, vol, at = 0, o = {}) {
    const c = this.ctx, t = c.currentTime + at + 0.005;
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = 0.9 + this.rand() * 0.2;
    f.type = type; f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(f0 * this.pm, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * this.pm), t + dur);
    const a = o.a ?? 0.003;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
    if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.verbSend); }
    s.start(t, this.rand() * 1.5); this._end(s, g, t + dur + 0.05);
  }
  /** Metallic bell: inharmonic partials. */
  bell(f, dur, vol, at = 0, o = {}) {
    const parts = [[1, 1], [2.01, 0.55], [2.76, 0.42], [4.07, 0.25], [5.4, 0.15]];
    for (const [r, v] of parts) this.osc('sine', f * r, f * r * 0.995, dur / (0.6 + r * 0.25), vol * v, at, { wet: 0.8, a: 0.002, ...o });
  }

  // ------------------------------------------------------------------ SFX
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const fn = SFX[name];
    if (!fn) { if (!this.warned.has(name)) { this.warned.add(name); console.warn('[audio] unknown sfx', name); } return; }
    const now = this.ctx.currentTime;
    const gap = MIN_GAP[name] ?? 0.03;
    if (now - (this.last.get(name) ?? -9) < gap) return;
    if (this.voices > 40 && !CRITICAL.has(name)) return;
    this.last.set(name, now);
    this.pm = 1 + (this.rand() - 0.5) * (opts.jitter ?? 0.07);
    try { fn(this, opts.vol ?? 1); } catch (e) { if (!this.warned.has('err' + name)) { this.warned.add('err' + name); console.warn('[audio] sfx failed', name, e.message); } }
  }

  // ------------------------------------------------------------------ music
  /** track: 'menu' | 'village' | 'boss' | 'none'. Crossfades. */
  playMusic(track) {
    if (track === this.trackName) return;
    this.trackName = track;
    if (!this.ctx) return;
    this._stopTrack();
    this._musicLevel(0.4);
    if (track === 'none') return;
    this.track = this._buildTrack(track);
    this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    clearInterval(this.timer);
    this.timer = setInterval(() => this._tick(), 90);
  }
  setIntensity(v) { this.intensity = v; }
  _stopTrack() {
    if (this.track) { const tr = this.track; const t = this.ctx.currentTime; tr.out.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => { try { tr.stop(); } catch (e) { /* ok */ } }, 1800); this.track = null; }
    clearInterval(this.timer);
  }
  _tick() {
    const c = this.ctx, tr = this.track;
    if (!c || !tr || c.state !== 'running') return;
    if (this.nextT < c.currentTime - 0.5) this.nextT = c.currentTime + 0.05; // resumed after a long suspend
    this.pm = 1;
    while (this.nextT < c.currentTime + 0.35) {
      tr.step(this.step, this.nextT - c.currentTime);
      this.nextT += tr.stepLen; this.step++;
    }
  }
  _buildTrack(name) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 1; out.connect(this.musicBus);
    const stops = [];
    const bus = out;
    // shared: a drone made of detuned saws through a slow-moving lowpass
    const drone = (root, level) => {
      const g = c.createGain(); g.gain.value = level;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 2;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      const oscs = [[root, 0], [root * 1.5, 6], [root * 2, -5], [root * 0.5, 0]].map(([fr, d]) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = d; o.connect(f); o.start(); return o; });
      f.connect(g); g.connect(bus);
      stops.push(() => { oscs.forEach((o) => o.stop()); lfo.stop(); });
      return { f, g };
    };
    // shared: wind + rain bed
    const wind = (level, freq) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.6;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = freq * 0.4; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      const g = c.createGain(); g.gain.value = level; s.connect(f); f.connect(g); g.connect(bus); s.start();
      stops.push(() => { s.stop(); lfo.stop(); });
    };
    const R = this.rand;
    let tr;
    if (name === 'village' || name === 'menu') {
      const menu = name === 'menu';
      drone(midi(38), menu ? 0.2 : 0.16); wind(menu ? 0.05 : 0.09, 900);
      const scale = [62, 65, 67, 69, 72, 74, 77]; // D minor pentatonic-ish
      let melodyIdx = 0;
      tr = {
        stepLen: 60 / 52 / 2,
        step: (i, at) => {
          if (i % 16 === 0) this.osc('sine', midi(26), midi(25), 2.2, 0.28, at, { bus, a: 0.04, lp: 200 }); // sub heart
          if (i % 16 === 8) this.osc('sine', midi(26), midi(24.5), 1.6, 0.16, at, { bus, a: 0.04, lp: 200 });
          if (i % 4 === 2 && R() < (menu ? 0.5 : 0.38)) {
            melodyIdx = Math.max(0, Math.min(scale.length - 1, melodyIdx + Math.round((R() - 0.5) * 4)));
            const n = scale[melodyIdx];
            this.bell(midi(n), 2.6, 0.045, at, { bus });
            if (R() < 0.25) this.bell(midi(n - 12), 3, 0.04, at + 0.02, { bus });
          }
          if (i % 32 === 24 && !menu) this.noise(1.6, 'lowpass', 300, 120, 0.05, at, { bus, a: 0.5 }); // distant rumble
        },
      };
    } else if (name === 'muster') {
      // Winter Muster ambience: a thin, high, frozen drone, hard wind, and a slow funeral drum of an army that never marched home; sparse glassy chimes.
      drone(midi(36), 0.12); wind(0.13, 1400); wind(0.05, 3200);
      const scale = [69, 72, 74, 76, 79, 81];
      let mi = 1;
      tr = {
        stepLen: 60 / 44 / 2,
        step: (i, at) => {
          if (i % 16 === 0) this.osc('sine', 90, 44, 0.9, 0.3, at, { bus, a: 0.004, lp: 260 });                         // the muster drum
          if (i % 16 === 8) this.osc('sine', 80, 40, 0.8, 0.18, at, { bus, a: 0.004, lp: 240 });
          if (i % 32 === 16) this.noise(0.14, 'bandpass', 1200, 700, 0.06, at, { bus, q: 0.9 });                          // a rank of boots
          if (i % 4 === 2 && R() < 0.3) { mi = Math.max(0, Math.min(scale.length - 1, mi + Math.round((R() - 0.5) * 3))); this.bell(midi(scale[mi]), 3.4, 0.032, at, { bus }); if (R() < 0.3) this.bell(midi(scale[mi] + 7), 3.2, 0.02, at + 0.03, { bus }); }
          if (i % 32 === 28) this.noise(2.6, 'highpass', 2200, 800, 0.05, at, { bus, a: 1.0 });                           // wind gust
        },
      };
    } else if (name === 'hollow') {
      // Stage 02 ambience: a deeper, slower drone, hollow wind, a distant choir-like pad and sparse dripping bells.
      drone(midi(31), 0.18); wind(0.07, 520);
      const scale = [55, 56, 58, 60, 62, 63, 67];
      let mi = 2;
      tr = {
        stepLen: 60 / 46 / 2,
        step: (i, at) => {
          if (i % 16 === 0) this.osc('sine', midi(23), midi(22), 3, 0.3, at, { bus, a: 0.05, lp: 160 });
          if (i % 32 === 12) [43, 46, 50].forEach((n, k) => this.osc('sawtooth', midi(n), midi(n), 5, 0.025, at + k * 0.3, { bus, lp: 600, a: 1.6, wet: 0.7 }));
          if (i % 4 === 2 && R() < 0.3) {
            mi = Math.max(0, Math.min(scale.length - 1, mi + Math.round((R() - 0.5) * 4)));
            this.bell(midi(scale[mi]), 3.2, 0.04, at, { bus });
            if (R() < 0.2) this.bell(midi(scale[mi] + 12), 3.4, 0.025, at + 0.05, { bus });
          }
          if (i % 24 === 20) this.noise(2.2, 'lowpass', 220, 90, 0.05, at, { bus, a: 0.8 });   // far rumble in the vault
        },
      };
    } else if (name === 'sanctuary' || name === 'ending') {
      // Stage 03 ambience / ending: a high, airy drone, pale choir pads and sparse glass-bell tones over a slow pulse.
      const end = name === 'ending';
      drone(midi(end ? 36 : 29), end ? 0.14 : 0.17); wind(end ? 0.03 : 0.06, 700);
      const scale = end ? [64, 67, 71, 74, 76, 79] : [57, 60, 61, 64, 65, 69, 72];
      let mi = 2;
      tr = {
        stepLen: 60 / (end ? 44 : 40) / 2,
        step: (i, at) => {
          if (!end && i % 16 === 0) this.osc('sine', midi(22), midi(21), 3.4, 0.28, at, { bus, a: 0.06, lp: 150 });
          if (i % 32 === 8) (end ? [52, 59, 64] : [41, 48, 53]).forEach((n, k) => this.osc('sawtooth', midi(n), midi(n), 6, 0.022, at + k * 0.4, { bus, lp: 700, a: 2, wet: 0.8 }));
          if (i % 4 === 2 && R() < (end ? 0.4 : 0.3)) {
            mi = Math.max(0, Math.min(scale.length - 1, mi + Math.round((R() - 0.5) * 4)));
            this.bell(midi(scale[mi]), 3.8, 0.04, at, { bus });
            if (R() < 0.3) this.bell(midi(scale[mi] + 7), 3.6, 0.024, at + 0.06, { bus });
          }
          if (!end && i % 40 === 30) this.noise(2.6, 'lowpass', 260, 80, 0.05, at, { bus, a: 0.9 });
        },
      };
    } else if (name === 'king') {
      // The Hollow King: a slow, heavy march with a tolling low bell, a pale choir stab each bar and, as it gets harder, driving eighths.
      const d = drone(midi(26), 0.22); wind(0.04, 1100);
      const bass = [26, 26, 29, 26, 24, 26, 29, 31], chord = [[50, 53, 57], [48, 52, 55], [46, 50, 53], [48, 53, 57]];
      tr = {
        stepLen: 60 / 88 / 4,
        step: (i, at) => {
          const bar = Math.floor(i / 16), s = i % 16, hard = this.intensity;
          d.f.frequency.setTargetAtTime(260 + hard * 460, c.currentTime, 0.8);
          if (s === 0 || s === 8 || (s === 6 && hard > 0.3) || (s === 14 && hard > 0.7)) { this.osc('sine', 110, 34, 0.34, 0.5, at, { bus, a: 0.002 }); this.noise(0.05, 'lowpass', 900, 200, 0.12, at, { bus }); }
          if (s === 4 || s === 12) { this.noise(0.22, 'bandpass', 1600, 800, 0.16, at, { bus, q: 0.8 }); this.osc('triangle', 200, 110, 0.12, 0.1, at, { bus }); }
          if (hard > 0.55 && s % 2 === 1) this.noise(0.04, 'highpass', 7000, 7000, 0.05, at, { bus });
          if (s % 2 === 0 && (hard > 0.55 || s % 4 === 0)) { const b = bass[(bar * 4 + s / 4 | 0) % bass.length]; this.osc('sawtooth', midi(b), midi(b), 0.3, 0.1, at, { bus, lp: 400 + hard * 600, a: 0.01 }); }
          if (s === 0) chord[bar % 4].forEach((n, k) => this.osc('sawtooth', midi(n), midi(n), 2.2, 0.032, at + k * 0.03, { bus, lp: 1000 + hard * 500, a: 0.4, wet: 0.6 }));
          if (s === 0 && bar % 2 === 0) this.bell(midi(38), 4, 0.1 + hard * 0.05, at, { bus });
          if (s === 8 && hard > 0.4) this.bell(midi(62 + (bar % 3) * 2), 2.6, 0.05, at, { bus });
          if (s === 12 && hard > 0.9) this.bell(midi(74), 2, 0.04, at, { bus });
        },
      };
    } else if (name === 'foundry') {
      // The Ashen Foundry: a low furnace roar, slow anvil strikes, hammer-on-iron bells, a hiss of steam.
      drone(midi(29), 0.2); wind(0.1, 380);
      const scale = [53, 56, 58, 60, 63, 65];
      let mi = 1;
      tr = {
        stepLen: 60 / 58 / 2,
        step: (i, at) => {
          if (i % 16 === 0) { this.osc('sine', midi(24), midi(22), 1.6, 0.3, at, { bus, a: 0.03, lp: 180 }); this.bell(midi(48), 1.1, 0.09, at + 0.02, { bus }); }
          if (i % 16 === 8) this.bell(midi(55), 0.9, 0.05, at, { bus });
          if (i % 8 === 4 && R() < 0.5) this.noise(0.5, 'highpass', 3000, 5200, 0.03, at, { bus, a: 0.2 });
          if (i % 4 === 2 && R() < 0.28) { mi = Math.max(0, Math.min(scale.length - 1, mi + Math.round((R() - 0.5) * 3))); this.bell(midi(scale[mi]), 2.2, 0.04, at, { bus }); }
          if (i % 32 === 20) this.noise(2.4, 'lowpass', 240, 90, 0.06, at, { bus, a: 0.9 });
        },
      };
    } else { // boss (Bellkeeper), regent (Stage 02) and smith (Foundry): same engine, darker key and slower pulse
      const reg = name === 'regent', sm = name === 'smith', mar = name === 'marshal';
      const d = drone(midi(reg ? 31 : sm ? 28 : mar ? 29 : 33), 0.2); wind(mar ? 0.09 : 0.04, 1400);
      const bass = mar ? [29, 29, 32, 29, 27, 29, 34, 32] : sm ? [28, 28, 31, 28, 26, 28, 31, 33] : reg ? [31, 31, 34, 31, 29, 31, 34, 36] : [33, 33, 36, 33, 31, 33, 36, 38];
      const chord = mar ? [[53, 56, 60], [51, 55, 58], [49, 53, 56], [51, 56, 58]] : sm ? [[52, 55, 59], [50, 53, 57], [48, 52, 55], [50, 54, 57]] : reg ? [[55, 58, 62], [53, 56, 60], [51, 55, 58], [53, 57, 60]] : [[57, 60, 64], [55, 58, 62], [53, 57, 60], [55, 59, 62]];
      tr = {
        stepLen: 60 / (reg ? 84 : sm ? 100 : mar ? 88 : 92) / 4,
        step: (i, at) => {
          const bar = Math.floor(i / 16), s = i % 16, hard = this.intensity;
          d.f.frequency.setTargetAtTime(240 + hard * 380, c.currentTime, 0.8);
          if (s === 0 || s === 6 || (s === 10 && hard > 0.4) || (s === 14 && hard > 0.8)) { this.osc('sine', 120, 38, 0.32, 0.5, at, { bus, a: 0.002 }); this.noise(0.05, 'lowpass', 900, 200, 0.12, at, { bus }); }
          if (s === 4 || s === 12) { this.noise(0.2, 'bandpass', 1700, 900, 0.16, at, { bus, q: 0.8 }); this.osc('triangle', 220, 120, 0.12, 0.1, at, { bus }); }
          if (hard > 0.4 && s % 2 === 1) this.noise(0.04, 'highpass', 7000, 7000, 0.05, at, { bus });
          if (s % 4 === 0) { const b = bass[(bar * 4 + s / 4) % bass.length]; this.osc('sawtooth', midi(b), midi(b), 0.34, 0.1, at, { bus, lp: 420 + hard * 500, a: 0.01 }); }
          if (s === 0) { const ch = chord[bar % 4]; ch.forEach((n, k) => this.osc('sawtooth', midi(n), midi(n), 1.6, 0.03, at + k * 0.02, { bus, lp: 900, a: 0.3, wet: 0.5 })); }
          if (s === 0 && bar % 2 === 0) this.bell(midi(reg ? 43 : 45), 3.5, 0.08 + hard * 0.04, at, { bus });
          if (s === 8 && hard > 0.5) this.bell(midi(57), 2.4, 0.05, at, { bus });
          if (mar && (s === 2 || s === 10) && hard > 0.3) this.bell(midi(72 + (bar % 3) * 5), 1.2, 0.04, at, { bus });   // ice chime
          if (mar && s === 8) this.osc('sine', 70, 38, 0.6, 0.22, at, { bus, a: 0.004 });   // the drum
          if (sm && (s === 2 || s === 10)) this.bell(midi(60 + (bar % 2) * 7), 0.5, 0.06, at, { bus });   // hammer on iron
        },
      };
    }
    tr.out = out; tr.stop = () => { stops.forEach((f) => f()); out.disconnect(); };
    return tr;
  }
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------------------------------- the sound table
// Each entry: (engine, v) -> void. `v` is a volume multiplier. Layers: noise (air/steel), tone (body), tail (metal/reverb).
const SFX = {
  // --- player movement
  jump: (a, v) => { a.noise(0.09, 'bandpass', 500, 1200, 0.05 * v); a.osc('triangle', 180, 320, 0.09, 0.05 * v); },
  land: (a, v) => { a.noise(0.1, 'lowpass', 500, 140, 0.14 * v); a.osc('sine', 90, 50, 0.1, 0.12 * v); },
  step: (a, v) => { a.noise(0.05, 'lowpass', 700, 300, 0.05 * v); },
  dash: (a, v) => { a.noise(0.2, 'bandpass', 1800, 500, 0.14 * v, 0, { q: 0.7 }); a.osc('sawtooth', 300, 90, 0.14, 0.05 * v, 0, { lp: 800 }); },
  fall: (a, v) => { a.osc('sine', 300, 60, 0.7, 0.12 * v, 0, { wet: 0.5 }); a.noise(0.5, 'lowpass', 400, 80, 0.1 * v); },
  swap: (a, v) => { a.noise(0.08, 'highpass', 3000, 5000, 0.08 * v); a.osc('square', 520, 780, 0.06, 0.04 * v); a.osc('triangle', 130, 130, 0.12, 0.07 * v, 0.05); },
  // --- player attacks
  swing1: (a, v) => { a.noise(0.14, 'bandpass', 900, 2600, 0.12 * v, 0, { q: 0.8 }); },
  swing2: (a, v) => { a.noise(0.14, 'bandpass', 2600, 800, 0.12 * v, 0, { q: 0.8 }); },
  swing3: (a, v) => { a.noise(0.2, 'bandpass', 700, 2800, 0.16 * v, 0, { q: 0.7 }); a.osc('sawtooth', 200, 90, 0.16, 0.05 * v, 0, { lp: 700 }); },
  swingHeavy: (a, v) => { a.noise(0.34, 'bandpass', 300, 1800, 0.22 * v, 0, { q: 0.6, a: 0.04 }); a.osc('sawtooth', 120, 45, 0.3, 0.1 * v, 0, { lp: 500 }); },
  special: (a, v) => { a.noise(0.5, 'bandpass', 400, 3000, 0.2 * v, 0, { q: 0.6, a: 0.06 }); a.osc('sawtooth', 90, 200, 0.45, 0.1 * v, 0, { lp: 900, wet: 0.4 }); a.bell(520, 1.2, 0.05 * v, 0.1); },
  chargeStart: (a, v) => { a.osc('triangle', 100, 160, 0.35, 0.05 * v, 0, { a: 0.1 }); },
  chargeFull: (a, v) => { a.bell(880, 0.6, 0.09 * v); a.osc('sine', 440, 880, 0.15, 0.08 * v); },
  bolt: (a, v) => { a.osc('sine', 900, 300, 0.2, 0.1 * v, 0, { wet: 0.4 }); a.noise(0.15, 'highpass', 3500, 1500, 0.07 * v); a.osc('triangle', 1400, 700, 0.12, 0.05 * v); },
  boltHit: (a, v) => { a.noise(0.08, 'highpass', 4000, 2000, 0.1 * v); a.osc('sine', 700, 200, 0.1, 0.08 * v); },
  // --- impacts
  hitFlesh: (a, v) => { a.noise(0.09, 'lowpass', 1800, 300, 0.26 * v); a.osc('sine', 160, 60, 0.1, 0.22 * v); a.noise(0.04, 'highpass', 4000, 4000, 0.08 * v); },
  hitHeavy: (a, v) => { a.noise(0.14, 'lowpass', 1500, 180, 0.3 * v); a.osc('sine', 120, 42, 0.18, 0.34 * v); a.noise(0.05, 'highpass', 3500, 3500, 0.08 * v); },
  hitArmor: (a, v) => { a.noise(0.06, 'highpass', 3000, 3000, 0.16 * v); a.osc('square', 1500, 1500, 0.05, 0.04 * v); a.bell(1150, 0.35, 0.06 * v); a.osc('sine', 130, 70, 0.1, 0.15 * v); },
  armorBreak: (a, v) => { a.noise(0.35, 'highpass', 2200, 800, 0.24 * v); a.bell(700, 0.9, 0.12 * v); a.bell(1180, 0.7, 0.07 * v, 0.03); a.osc('sine', 110, 40, 0.3, 0.3 * v); },
  counter: (a, v) => { a.noise(0.12, 'lowpass', 2400, 400, 0.3 * v); a.osc('sine', 200, 50, 0.16, 0.3 * v); },
  counterHit: (a, v) => { a.bell(1320, 0.6, 0.12 * v); a.noise(0.1, 'highpass', 5000, 3000, 0.12 * v); a.osc('sine', 80, 40, 0.3, 0.3 * v); },
  stagger: (a, v) => { a.bell(780, 0.6, 0.1 * v); a.osc('sine', 160, 70, 0.2, 0.2 * v); },
  enemyDie: (a, v) => { a.noise(0.5, 'lowpass', 1500, 100, 0.2 * v, 0, { a: 0.01 }); a.osc('sawtooth', 220, 50, 0.5, 0.08 * v, 0, { lp: 500 }); a.osc('sine', 100, 40, 0.4, 0.18 * v); },
  enemyDieArmored: (a, v) => { a.noise(0.35, 'highpass', 2000, 700, 0.2 * v); a.bell(520, 0.7, 0.1 * v); a.bell(870, 0.5, 0.06 * v, 0.03); a.osc('sine', 90, 38, 0.45, 0.24 * v); a.noise(0.5, 'lowpass', 1200, 90, 0.16 * v, 0.05); },
  enemyDieUndead: (a, v) => { a.noise(0.6, 'bandpass', 900, 200, 0.16 * v, 0, { q: 0.8, a: 0.02 }); a.osc('sawtooth', 160, 45, 0.6, 0.07 * v, 0, { lp: 400, wet: 0.5 }); a.osc('sine', 85, 38, 0.4, 0.16 * v); a.noise(0.15, 'highpass', 4500, 2500, 0.05 * v, 0.08); },
  soulRise: (a, v) => { a.osc('sine', 520, 900, 1.2, 0.05 * v, 0.1, { wet: 0.8, a: 0.2 }); a.osc('sine', 780, 1300, 1.0, 0.03 * v, 0.2, { wet: 0.8, a: 0.2 }); },
  hurt: (a, v) => { a.noise(0.18, 'lowpass', 2600, 200, 0.34 * v); a.osc('sawtooth', 240, 70, 0.22, 0.14 * v, 0, { lp: 800 }); a.osc('sine', 90, 40, 0.25, 0.3 * v); },
  playerDie: (a, v) => { a.osc('sawtooth', 220, 40, 1.6, 0.12 * v, 0, { lp: 600, wet: 0.6, a: 0.02 }); a.noise(1.2, 'lowpass', 1200, 60, 0.14 * v); a.bell(196, 3, 0.1 * v, 0.1); },
  // --- parry
  parryRaise: (a, v) => { a.noise(0.08, 'highpass', 3000, 5000, 0.07 * v); a.osc('triangle', 600, 900, 0.06, 0.04 * v); },
  parry: (a, v) => { a.bell(900, 0.4, 0.1 * v); a.noise(0.06, 'highpass', 4000, 4000, 0.14 * v); },
  parryPerfect: (a, v) => { a.bell(1568, 1.1, 0.16 * v); a.bell(2093, 0.8, 0.08 * v, 0.01); a.noise(0.1, 'highpass', 5000, 6000, 0.2 * v); a.osc('sine', 120, 55, 0.28, 0.32 * v); a.osc('square', 3100, 3100, 0.03, 0.05 * v); },
  block: (a, v) => { a.noise(0.1, 'bandpass', 2200, 1200, 0.18 * v); a.osc('sine', 150, 70, 0.14, 0.24 * v); a.bell(620, 0.3, 0.05 * v); },
  // --- enemies
  notice: (a, v) => { a.osc('triangle', 330, 520, 0.12, 0.07 * v); a.osc('sine', 660, 700, 0.1, 0.04 * v, 0.05); },
  windup: (a, v) => { a.noise(0.25, 'bandpass', 300, 900, 0.07 * v, 0, { a: 0.1 }); a.osc('sawtooth', 100, 160, 0.25, 0.04 * v, 0, { lp: 400, a: 0.1 }); },
  tellParry: (a, v) => { a.bell(1760, 0.35, 0.1 * v); a.osc('sine', 1320, 1320, 0.1, 0.07 * v); },
  tellDodge: (a, v) => { a.osc('sawtooth', 190, 150, 0.2, 0.1 * v, 0, { lp: 700 }); a.osc('sawtooth', 201, 158, 0.2, 0.08 * v, 0, { lp: 700 }); a.noise(0.18, 'bandpass', 600, 400, 0.05 * v); },
  enemySwing: (a, v) => { a.noise(0.18, 'bandpass', 700, 2200, 0.14 * v, 0, { q: 0.7 }); a.osc('sawtooth', 160, 70, 0.14, 0.05 * v, 0, { lp: 600 }); },
  arrow: (a, v) => { a.noise(0.08, 'highpass', 2500, 1500, 0.1 * v); a.osc('triangle', 800, 300, 0.1, 0.08 * v); a.osc('sine', 120, 90, 0.08, 0.1 * v); },
  houndCharge: (a, v) => { a.osc('sawtooth', 120, 220, 0.4, 0.1 * v, 0, { lp: 700, a: 0.05 }); a.noise(0.3, 'bandpass', 900, 500, 0.1 * v); a.osc('square', 380, 260, 0.3, 0.025 * v, 0.05, { lp: 1200 }); },
  houndCrash: (a, v) => { a.noise(0.18, 'lowpass', 900, 120, 0.3 * v); a.osc('sine', 120, 45, 0.2, 0.3 * v); },
  priestCast: (a, v) => { a.osc('sine', 300, 520, 0.4, 0.09 * v, 0, { wet: 0.7, a: 0.1 }); a.osc('sine', 450, 780, 0.4, 0.06 * v, 0, { wet: 0.7, a: 0.1 }); a.noise(0.35, 'highpass', 4000, 6000, 0.04 * v); },
  blink: (a, v) => { a.noise(0.15, 'highpass', 6000, 1500, 0.1 * v); a.osc('sine', 1200, 200, 0.15, 0.07 * v, 0, { wet: 0.4 }); },
  pillar: (a, v) => { a.noise(0.35, 'lowpass', 2600, 300, 0.2 * v); a.osc('sine', 200, 60, 0.35, 0.2 * v, 0, { wet: 0.3 }); a.bell(660, 0.6, 0.05 * v); },
  // --- boss
  bellToll: (a, v) => { a.bell(98, 4.2, 0.28 * v); a.bell(147, 3.4, 0.14 * v, 0.01); a.noise(0.1, 'lowpass', 900, 200, 0.14 * v); },
  bellRing: (a, v) => { a.bell(392, 1.8, 0.12 * v); a.bell(588, 1.4, 0.06 * v); a.osc('sine', 90, 50, 0.3, 0.2 * v); },
  bellWarn: (a, v) => { a.bell(147, 1.6, 0.1 * v); a.osc('sine', 73, 73, 0.9, 0.12 * v, 0, { a: 0.2, wet: 0.5 }); },
  bossWindup: (a, v) => { a.noise(0.5, 'bandpass', 200, 700, 0.12 * v, 0, { a: 0.2 }); a.osc('sawtooth', 55, 80, 0.5, 0.1 * v, 0, { lp: 300, a: 0.2 }); a.bell(131, 1.4, 0.06 * v, 0.1); },
  bossSlam: (a, v) => { a.osc('sine', 110, 28, 0.7, 0.55 * v, 0, { wet: 0.4 }); a.noise(0.5, 'lowpass', 1500, 60, 0.4 * v); a.bell(82, 1.8, 0.1 * v); a.noise(0.12, 'highpass', 3500, 1500, 0.12 * v); },
  bossLeap: (a, v) => { a.noise(0.3, 'bandpass', 300, 1200, 0.16 * v, 0, { a: 0.05 }); a.osc('sawtooth', 70, 140, 0.3, 0.08 * v, 0, { lp: 400 }); },
  bossRoar: (a, v) => { a.osc('sawtooth', 62, 48, 2.2, 0.2 * v, 0, { lp: 380, a: 0.4, wet: 0.5 }); a.osc('sawtooth', 65, 50, 2.2, 0.18 * v, 0, { lp: 380, a: 0.4 }); a.noise(2, 'bandpass', 220, 340, 0.12 * v, 0, { a: 0.5, q: 0.5 }); },
  veilTear: (a, v) => { a.noise(0.9, 'bandpass', 5200, 700, 0.2 * v, 0, { q: 1.2 }); a.noise(0.4, 'highpass', 7000, 2400, 0.16 * v, 0.05); a.osc('sawtooth', 311, 233, 0.9, 0.09 * v, 0, { lp: 1400, wet: 0.5 }); a.osc('sawtooth', 330, 220, 0.9, 0.08 * v, 0.03, { lp: 1400 }); a.bell(147, 3, 0.14 * v, 0.2); },
  bossRecoil: (a, v) => { a.noise(0.25, 'lowpass', 1200, 200, 0.2 * v); a.osc('sawtooth', 120, 60, 0.3, 0.1 * v, 0, { lp: 500 }); a.bell(330, 0.6, 0.08 * v); },
  bossStagger: (a, v) => { a.bell(262, 1.6, 0.16 * v); a.bell(392, 1.2, 0.08 * v); a.osc('sine', 80, 35, 0.6, 0.35 * v); a.noise(0.4, 'lowpass', 1000, 100, 0.2 * v); },
  bossPhase: (a, v) => { a.noise(0.6, 'highpass', 3000, 8000, 0.18 * v); a.bell(196, 4, 0.22 * v); a.bell(185, 4, 0.18 * v, 0.02); a.osc('sawtooth', 50, 30, 1.6, 0.16 * v, 0, { lp: 300, a: 0.1 }); },
  bossDying: (a, v) => { a.osc('sawtooth', 70, 24, 3, 0.2 * v, 0, { lp: 300, a: 0.2, wet: 0.6 }); a.noise(2.5, 'lowpass', 1800, 80, 0.22 * v, 0, { a: 0.3 }); a.bell(98, 5, 0.2 * v); },
  // --- world
  gate: (a, v) => { a.osc('sawtooth', 55, 40, 1, 0.16 * v, 0, { lp: 260 }); a.noise(0.9, 'lowpass', 700, 100, 0.2 * v, 0, { a: 0.1 }); a.noise(0.1, 'highpass', 3000, 2000, 0.1 * v, 0.9); a.osc('sine', 80, 35, 0.4, 0.35 * v, 0.9); },
  checkpoint: (a, v) => { a.bell(523, 2.2, 0.1 * v); a.bell(784, 2, 0.08 * v, 0.12); a.bell(1047, 2.4, 0.06 * v, 0.24); },
  oathOn: (a, v) => { a.osc('sine', 60, 38, 0.5, 0.38 * v); a.osc('sawtooth', 55, 165, 0.9, 0.18 * v, 0.02, { lp: 600, a: 0.05, wet: 0.5 }); a.noise(0.5, 'bandpass', 250, 3500, 0.18 * v, 0, { q: 0.7, a: 0.12 }); a.bell(131, 3, 0.16 * v, 0.06); a.bell(196, 3, 0.12 * v, 0.1); a.osc('sine', 392, 784, 0.6, 0.06 * v, 0.25, { wet: 0.7, a: 0.1 }); },
  oathOff: (a, v) => { a.osc('sawtooth', 165, 40, 0.9, 0.1 * v, 0, { lp: 500, wet: 0.5 }); a.noise(0.6, 'lowpass', 2400, 120, 0.1 * v); a.osc('sine', 130, 50, 0.5, 0.12 * v, 0.05); },
  relic: (a, v) => { [659, 784, 988, 1319].forEach((f, i) => a.bell(f, 2.4, 0.09 * v, i * 0.1)); },
  heal: (a, v) => { a.osc('sine', 392, 784, 0.35, 0.1 * v, 0, { wet: 0.5 }); a.osc('sine', 588, 1176, 0.35, 0.06 * v, 0.06, { wet: 0.5 }); },
  pickup: (a, v) => { a.osc('triangle', 600, 900, 0.1, 0.08 * v); },
  pickupSoul: (a, v) => { a.osc('sine', 880, 1320, 0.12, 0.07 * v, 0, { wet: 0.5 }); },
  wallHit: (a, v) => { a.noise(0.12, 'lowpass', 1500, 200, 0.22 * v); a.osc('sine', 120, 60, 0.1, 0.2 * v); },
  wallBreak: (a, v) => { a.noise(0.7, 'lowpass', 2200, 100, 0.34 * v); a.osc('sine', 90, 30, 0.5, 0.4 * v); a.noise(0.3, 'bandpass', 800, 400, 0.15 * v, 0.1); },
  victory: (a, v) => { [392, 494, 587, 784].forEach((f, i) => a.bell(f, 3.6, 0.1 * v, i * 0.28)); a.osc('sawtooth', 98, 98, 3, 0.05 * v, 0, { lp: 300, a: 0.5, wet: 0.5 }); },
  deathSting: (a, v) => { a.bell(98, 5, 0.2 * v); a.bell(116.5, 5, 0.15 * v, 0.05); a.osc('sawtooth', 55, 35, 2.5, 0.1 * v, 0, { lp: 260, a: 0.3, wet: 0.7 }); },
  // --- UI
  uiMove: (a, v) => { a.osc('triangle', 440, 500, 0.05, 0.05 * v); a.noise(0.03, 'highpass', 5000, 5000, 0.03 * v); },
  uiSelect: (a, v) => { a.bell(660, 0.5, 0.07 * v); a.osc('triangle', 220, 330, 0.12, 0.08 * v); },
  uiBack: (a, v) => { a.osc('triangle', 380, 240, 0.1, 0.07 * v); },
  uiDenied: (a, v) => { a.osc('square', 150, 130, 0.14, 0.05 * v, 0, { lp: 500 }); },
  pause: (a, v) => { a.osc('sine', 300, 150, 0.2, 0.08 * v); a.noise(0.15, 'lowpass', 800, 200, 0.06 * v); },
  unpause: (a, v) => { a.osc('sine', 150, 300, 0.2, 0.08 * v); },
  tick: (a, v) => { a.osc('triangle', 1000, 1000, 0.025, 0.04 * v); },
};

export const SFX_NAMES = Object.keys(SFX);
