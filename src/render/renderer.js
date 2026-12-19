// Renderer: draws the world to the 426x240 canvas. Reads game state, never changes it.
// Draw order: sky -> parallax -> back fog -> decor -> tiles -> level props -> actors -> projectiles -> fx -> front fog/rain -> grade.
import { VIEW_W, VIEW_H, TILE, lerp } from '../core/util.js';
import { TT } from '../game/collision.js';
import { Pix, makeCanvas, PAL, outline } from './pix.js';
import { buildTileset, renderTileLayer, renderDecor, buildParallax, buildFog, buildWisp, buildVignette, renderForeground, hash } from './world_art.js';
import { Ambient } from './particles.js';
import { hollowEnemyFrame, regentFrame } from './sprites_hollow.js';
import { sanctuaryEnemyFrame, kingFrame } from './sprites_sanctuary.js';
import { wardenFrame } from './sprites_warden.js';
import { smithFrame, foundryEnemyFrame, recolorDeep } from './sprites_foundry.js';
import { buildSanctuaryTileset, renderSanctuaryDecor, renderSanctuaryForeground, buildSanctuaryParallax } from './world_art_sanctuary.js';
import { drawPortal } from './portal_art.js';
import { musterEnemyFrame, marshalFrame } from './sprites_muster.js';
import { buildMusterTileset, renderMusterDecor, renderMusterForeground, buildMusterParallax, MUSTER_FOG } from './world_art_muster.js';
import { buildHollowTileset, renderHollowDecor, renderHollowForeground, buildHollowParallax } from './world_art_hollow.js';

const HOLLOW_ENEMIES = new Set(['penitent', 'gargoyle', 'bulwark']);

const MUSTER_ENEMIES = new Set(['frostsoldier', 'icebound', 'longbow']);
const SANCTUM_ENEMIES = new Set(['warden', 'mourner', 'chorister']);
const SPRITE_CX = { boss: 52, boss2: 52, regent: 85, hk: 100 };
const PARALLAX_REF_Y = 43;

export class Renderer {
  constructor(bank, fx) {
    this.bank = bank; this.fx = fx; this.font = fx.font;
    this.ts = buildTileset();
    this.fogDefault = {   // village: dusty rose haze above, cold grey mist on the ground
      far: buildFog(11, 80, 0.2, [120, 96, 112], { n: 16, rx: [60, 90], ry: [10, 16] }),
      back: buildFog(3, 72, 0.3), front: buildFog(8, 64, 0.16, [210, 120, 120]),
      ground: buildFog(21, 34, 0.4, [150, 136, 150], { n: 34, rx: [26, 50], ry: [4, 8], y0: 0.35, ys: 0.45 }),
      wisp: buildWisp([190, 150, 160], 0.5),
    };
    this.fogSet = this.fogDefault; this.fogDensity = 1; this.wisps = []; this.wispT = 6; this._mY = new Float32Array(32); this._mD = new Float32Array(32);
    this.fogHollow = null; this.tsHollow = null; this.tsSanct = null; this.fogSanct = null; this.sanct = false; this.curTs = this.ts; this.fogBase = 192; this.hollow = false;
    this.vignette = buildVignette();
    this.ambient = new Ambient(VIEW_W, VIEW_H);
    this.flames = this._buildFlames();
    this.t = 0; this.level = null; this.missing = new Set();
    this.shake = 1;
  }

  _buildFlames() {
    const out = [];
    for (let f = 0; f < 4; f++) {
      const p = new Pix(16, 22);
      const cols = ['#7a0e1e', '#d42a3c', '#ff5a4a', '#ff9a3a', '#ffd75a'];
      for (let x = 0; x < 16; x++) {
        const h = 6 + Math.abs(Math.sin((x + f * 3) * 0.9)) * 9 + Math.abs(Math.sin((x * 1.7 + f * 5))) * 5 - Math.abs(x - 7.5) * 0.6;
        for (let y = 0; y < h; y++) {
          const k = y / h;
          p.px(x, 21 - y, cols[Math.min(4, Math.floor(k * 4.4))]);
        }
      }
      out.push(p.canvas);
    }
    return out;
  }

  setLevel(world) {
    this.level = world.level;
    this.tiles = makeCanvas(this.level.width, this.level.height);
    this.hollow = this.level.data.art === 'hollow'; this.foundry = this.level.data.art === 'foundry'; this.sanct = this.level.data.art === 'sanctuary'; this.muster = this.level.data.art === 'muster';
    if (this.sanct && !this.tsSanct) { this.tsSanct = buildSanctuaryTileset(); this.fogSanct = {   // cold ivory and violet: pale mist low, violet depth, a thin gold haze in front
      far: buildFog(11, 80, 0.24, [70, 56, 104], { n: 16, rx: [60, 90], ry: [10, 16] }),
      back: buildFog(3, 72, 0.22, [104, 88, 150]), front: buildFog(8, 64, 0.1, [190, 170, 150]),
      ground: buildFog(21, 34, 0.46, [150, 144, 176], { n: 34, rx: [26, 50], ry: [4, 8], y0: 0.35, ys: 0.45 }),
      wisp: buildWisp([190, 180, 220], 0.5),
    }; }
    if (this.foundry && !this.tsFoundry) { this.tsFoundry = recolorDeep(buildSanctuaryTileset()); this.fogFoundry = {   // soot and furnace light: dark red depth, orange mid-bank, hot haze in front
      far: buildFog(11, 80, 0.26, [90, 36, 26], { n: 16, rx: [60, 90], ry: [10, 16] }),
      back: buildFog(3, 72, 0.25, [170, 70, 30]), front: buildFog(8, 64, 0.12, [230, 130, 60]),
      ground: buildFog(21, 34, 0.42, [120, 70, 56], { n: 34, rx: [26, 50], ry: [4, 8], y0: 0.35, ys: 0.45 }),
      wisp: buildWisp([255, 150, 70], 0.5),
    }; }
    if (this.hollow && !this.tsHollow) { this.tsHollow = buildHollowTileset(); this.fogHollow = {   // cold and ancient: muted purple depth, burgundy mid-bank, grey-violet ground mist; crimson stays an accent
      far: buildFog(11, 80, 0.26, [88, 68, 104], { n: 16, rx: [60, 90], ry: [10, 16] }),
      back: buildFog(3, 72, 0.27, [120, 30, 52]), front: buildFog(8, 64, 0.13, [150, 110, 140]),
      ground: buildFog(21, 34, 0.44, [112, 96, 128], { n: 34, rx: [26, 50], ry: [4, 8], y0: 0.35, ys: 0.45 }),
      wisp: buildWisp([150, 122, 150], 0.5),
    }; }
    if (this.muster && !this.tsMuster) { this.tsMuster = buildMusterTileset(); const M = MUSTER_FOG; this.fogMuster = {   // white mist: pale blue depth, grey-blue mid-bank, snow-haze in front
      far: buildFog(11, 80, 0.26, M.far, { n: 16, rx: [60, 90], ry: [10, 16] }),
      back: buildFog(3, 72, 0.24, M.back), front: buildFog(8, 64, 0.14, M.front),
      ground: buildFog(21, 34, 0.46, M.ground, { n: 34, rx: [26, 50], ry: [4, 8], y0: 0.35, ys: 0.45 }),
      wisp: buildWisp(M.wisp, 0.5),
    }; }
    this.curTs = this.muster ? this.tsMuster : this.foundry ? this.tsFoundry : this.sanct ? this.tsSanct : this.hollow ? this.tsHollow : this.ts;
    this.fogSet = this.muster ? this.fogMuster : this.foundry ? this.fogFoundry : this.sanct ? this.fogSanct : this.hollow ? this.fogHollow : this.fogDefault; this.wisps.length = 0; this.fogDensity = this.muster ? 0.9 : this.foundry ? 1.0 : this.sanct ? 1.1 : this.hollow ? 1.2 : 0.8;
    this.ambient.noRain = this.hollow || this.sanct || this.foundry || this.muster; this.ambient.snow = this.muster;
    renderTileLayer(this.level, this.curTs, this.tiles);
    this.tileVer = this.level.tm.version;
    const d = this.muster ? renderMusterDecor(this.level) : this.foundry ? (() => { const r = renderSanctuaryDecor(this.level); recolorDeep(r.canvas); return r; })() : this.sanct ? renderSanctuaryDecor(this.level) : this.hollow ? renderHollowDecor(this.level) : renderDecor(this.level);
    this.decor = d.canvas; this.decorAnim = d.anim;
    this.decorFront = this.muster ? renderMusterForeground(this.level) : this.foundry ? recolorDeep(renderSanctuaryForeground(this.level)) : this.sanct ? renderSanctuaryForeground(this.level) : this.hollow ? renderHollowForeground(this.level) : renderForeground(this.level);
    this.par = this.muster ? buildMusterParallax(this.level.width) : this.foundry ? recolorDeep(buildSanctuaryParallax(this.level.width)) : this.sanct ? buildSanctuaryParallax(this.level.width) : this.hollow ? buildHollowParallax(this.level.width) : buildParallax(this.level.width);
    this.caves = this.buildCaves(this.level);
    this.fx.bind(world);
  }

  /** Underground backdrop for stage `caves` rects ([x, y, w, h] in tiles): dark masonry with a faint torch warmth, drawn over the sky and fog so a cavern never shows the open sky. */
  buildCaves(level) {
    const list = level.data.caves; if (!list || !list.length) return null;
    const c = makeCanvas(level.width, level.height), g = c.getContext('2d');
    for (const [tx, ty, tw, th] of list) {
      const x = tx * 16, y = ty * 16, w = tw * 16, h = th * 16;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#07060a'); gr.addColorStop(0.6, '#110d14'); gr.addColorStop(1, '#1a1219');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      for (let j = 0; j < h; j += 8) { g.fillStyle = 'rgba(70,56,64,0.10)'; g.fillRect(x, y + j, w, 1); for (let i = ((j / 8) % 2) * 12; i < w; i += 24) { g.fillStyle = 'rgba(70,56,64,0.08)'; g.fillRect(x + i, y + j, 1, 8); } }
      for (let i = 0; i < w; i += 64) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + i, y, 10, h); g.fillStyle = 'rgba(90,72,70,0.12)'; g.fillRect(x + i + 10, y, 1, h); }   // pillars
    }
    return c;
  }

  // ------------------------------------------------------------------ main entry
  draw(ctx, world, alpha, dt) {
    if (!this.level || this.level !== world.level) this.setLevel(world);
    this.t += dt;
    const tm = this.level.tm;
    if (tm.version !== this.tileVer) { renderTileLayer(this.level, this.curTs, this.tiles); this.tileVer = tm.version; }
    const cam = world.camera;
    const cx = Math.round(cam.x + cam.sx * this.shake + cam.kickX), cy = Math.round(cam.y + cam.sy * this.shake + cam.kickY);
    const a = world.hitstopT > 0 ? 1 : alpha;
    this.fogBase = (this.hollow || this.sanct || this.foundry || this.muster) ? Math.round(cam.restY) : 192;   // fog banks hug the floor the hero is standing on
    ctx.imageSmoothingEnabled = false;

    this.drawSky(ctx, cx, cy, world);
    this.drawParallax(ctx, cx, cy);
    this.updateFog(cx, cam, dt);
    const F = this.fogSet;
    this.drawFog(ctx, F.far, cx, cy, 0.22, -82, -3, 0.8);
    this.drawFog(ctx, F.back, cx, cy, 0.4, -58, 7, 0.9);
    // world-space layers (source-rect blits keep the big canvases cheap)
    if (this.caves) this.blit(ctx, this.caves, cx, cy);
    this.blit(ctx, this.decor, cx, cy);
    this.drawDecorAnim(ctx, cx, cy);
    this.drawGroundMist(ctx, cx, cy, cam);   // behind the terrain and the actors: pools around the floor, never covers a platform
    this.blit(ctx, this.tiles, cx, cy);
    this.drawBreakables(ctx, world, cx, cy);
    this.drawFire(ctx, cx, cy);
    this.drawCheckpoints(ctx, world, cx, cy);
    this.drawPickups(ctx, world, cx, cy);
    this.drawNpcs(ctx, world, cx, cy);
    if (world.portal) drawPortal(ctx, world.portal, world.portal.px - cx, world.portal.py - cy, this.t);   // the exit: dormant until the boss reward is taken
    this.drawZones(ctx, world, cx, cy);
    for (const e of world.enemies) if (!e.hidden) this.drawEnemy(ctx, e, a, cx, cy, world);
    if (world.boss && !world.boss.hidden) this.drawBoss(ctx, world.boss, a, cx, cy);
    this.drawPlayer(ctx, world, a, cx, cy);
    this.drawProjectiles(ctx, world, a, cx, cy);
    this.blit(ctx, this.decorFront, cx, cy);
    this.fx.draw(ctx, cx, cy);
    this.fx.drawNumbers(ctx, cx, cy);
    this.drawFog(ctx, F.front, cx, cy, 1.25, -20, 11, 0.8);
    this.drawWisps(ctx, dt);
    this.ambient.update(dt);
    this.ambient.draw(ctx, cx);
    this.drawGrade(ctx, world);
    this.fx.drawFlash(ctx, VIEW_W, VIEW_H);
  }

  blit(ctx, canvas, cx, cy) {
    const sx = Math.max(0, cx), sy = Math.max(0, cy);
    const w = Math.min(VIEW_W, canvas.width - sx), h = Math.min(VIEW_H, canvas.height - sy);
    if (w > 0 && h > 0) ctx.drawImage(canvas, sx, sy, w, h, sx - cx, sy - cy, w, h);
  }

  // ------------------------------------------------------------------ background
  drawSky(ctx, cx, cy, world) {
    ctx.drawImage(this.par.sky, 0, 0);
    const l = this.ambient.lightning;
    if (l > 0.02) { ctx.globalAlpha = Math.min(0.5, l * (0.6 + 0.4 * Math.sin(this.t * 60))); ctx.fillStyle = '#e8d8e0'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.globalAlpha = 1; }
    void world; void cx; void cy;
  }
  drawParallax(ctx, cx, cy) {
    const ks = [6, 4, 2];
    this.par.layers.forEach((L, i) => {
      const ground = 192 - PARALLAX_REF_Y;
      const bottom = ground + ks[i] - (cy - PARALLAX_REF_Y) * (0.15 + L.f * 0.5);
      const dx = -Math.round(cx * L.f), dy = Math.round(bottom - L.h);
      ctx.drawImage(L.canvas, dx, dy);
    });
  }
  drawFog(ctx, fog, cx, cy, f, yOff, speed, alpha) {
    const W = fog.width, off = -((((cx * f + this.t * speed) % W) + W) % W);
    const y = Math.round(this.fogBase - cy + yOff);
    const m = Math.max(0.5, Math.min(1.5, this.fogDensity)) * (0.88 + 0.12 * Math.sin(this.t * 0.19 + f * 9));   // area density x slow breathing
    ctx.globalAlpha = Math.min(1, alpha * m);
    for (let x = off - W; x < VIEW_W; x += W) if (x + W > 0) ctx.drawImage(fog, Math.round(x), y);
    ctx.globalAlpha = 1;
  }
  /** Fog density follows how enclosed the view is: open sky thins it, low ceilings and deep chambers thicken it. */
  updateFog(cx, cam, dt) {
    const tm = this.level.tm, row = Math.floor(cam.restY / TILE) - 1;
    let enc = 0;
    for (let i = 0; i < 8; i++) {
      const tx = Math.max(0, Math.min(tm.w - 1, Math.floor((cx + (i + 0.5) * VIEW_W / 8) / TILE)));
      for (let k = 1; k <= 10; k++) if (tm.solidAt(tx, row - k)) { enc += 1 - (k - 1) * 0.05; break; }
    }
    const want = (this.hollow || this.sanct) ? 0.85 + 0.85 * (enc / 8) : 0.6 + 0.7 * (enc / 8);
    this.fogDensity += (want - this.fogDensity) * (1 - Math.exp(-1.2 * Math.min(dt, 0.1)));
  }

  /** Low mist that follows the floor under the hero's row: thicker over pits and gaps, patchy and drifting. Cheap: ~30 small blits. */
  drawGroundMist(ctx, cx, cy, cam) {
    const fog = this.fogSet.ground, tm = this.level.tm, W = fog.width, H = fog.height, STEP = 16;
    const n = Math.ceil(VIEW_W / STEP) + 3, row0 = Math.floor(cam.restY / TILE) - 1, ys = this._mY, ds = this._mD;
    const base = Math.floor(cx / STEP) * STEP;
    for (let i = 0; i < n; i++) {
      const tx = Math.max(0, Math.min(tm.w - 1, Math.floor((base + (i - 1) * STEP + STEP / 2) / TILE)));
      let ty = row0, g = 0;
      while (ty > 0 && g++ < 6 && tm.solidAt(tx, ty)) ty--;
      let k = 0;
      while (k < 14 && !tm.solidAt(tx, ty + 1)) { ty++; k++; }
      if (k >= 14) { ys[i] = (row0 + 1) * TILE + 6; ds[i] = 1.4; }   // a pit or gap: mist hangs over it
      else { ys[i] = (ty + 1) * TILE; ds[i] = 1; }
    }
    for (let p = 0; p < 2; p++) for (let i = 1; i < n - 1; i++) { ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4; ds[i] = (ds[i - 1] + 2 * ds[i] + ds[i + 1]) / 4; }
    const m = Math.max(0.5, Math.min(1.5, this.fogDensity));
    for (let i = 0; i < n; i++) {
      const wx = base + (i - 1) * STEP;
      const nz = 0.55 * Math.sin(wx * 0.013 + this.t * 0.21) + 0.45 * Math.sin(wx * 0.031 - this.t * 0.17);   // two unrelated waves: no visible loop
      const a = Math.min(0.6, 0.62 * m * ds[i] * (0.8 + 0.25 * nz));
      if (a < 0.03) continue;
      const sx = ((Math.floor(wx + this.t * 3.4) % W) + W) % W, dx = wx - cx, dy = Math.round(ys[i] - cy - H * 0.8);
      ctx.globalAlpha = a;
      if (sx + STEP <= W) ctx.drawImage(fog, sx, 0, STEP, H, dx, dy, STEP, H);
      else { const w1 = W - sx; ctx.drawImage(fog, sx, 0, w1, H, dx, dy, w1, H); ctx.drawImage(fog, 0, 0, STEP - w1, H, dx + w1, dy, STEP - w1, H); }
    }
    ctx.globalAlpha = 1;
  }

  /** Rare translucent wisps crossing in front of the camera. Faint on purpose: the hero and enemies must stay readable. */
  drawWisps(ctx, dt) {
    const sp = this.fogSet.wisp;
    this.wispT -= dt;
    if (this.wispT <= 0 && this.wisps.length < 2) {
      const dir = Math.random() < 0.7 ? -1 : 1, v = 12 + Math.random() * 14, sc = Math.random() < 0.5 ? 1 : 2;
      this.wisps.push({ x: dir < 0 ? VIEW_W + 10 : -sp.width * sc - 10, y: 30 + Math.random() * (VIEW_H - 110), dir, v, sc, k: 0, life: (VIEW_W + sp.width * sc + 20) / v, a: 0.55 + Math.random() * 0.3 });
      this.wispT = 10 + Math.random() * 16;
    }
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      w.x += w.dir * w.v * dt; w.k += dt / w.life;
      if (w.k >= 1) { this.wisps.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, w.a * Math.sin(Math.PI * w.k) * Math.max(0.6, Math.min(1.3, this.fogDensity)));
      ctx.drawImage(sp, Math.round(w.x), Math.round(w.y), sp.width * w.sc, sp.height * w.sc);
    }
    ctx.globalAlpha = 1;
  }

  /** Cracks on a secret wall, in the wall's own dark: nothing until it is struck, then more with every hit. */
  drawSecretCracks(ctx, b, sx, sy) {
    if (!b._cr) {
      const pts = [], stages = Math.max(1, b.maxHp - 1);
      let s = hash(b.tiles[0], b.tiles[1]) | 1;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      let x = b.w * (0.3 + rnd() * 0.4);
      for (let y = 1; y < b.h - 1; y++) {
        if (rnd() < 0.45) x += rnd() < 0.5 ? -1 : 1;
        x = Math.max(1, Math.min(b.w - 2, x));
        const st = 1 + Math.min(stages - 1, Math.floor((y / b.h) * stages));
        pts.push([Math.round(x), y, st]);
        if (rnd() < 0.13) { let bx = x, by = y; const d = rnd() < 0.5 ? -1 : 1; for (let j = 0; j < 3 + ((rnd() * 3) | 0); j++) { bx = Math.max(1, Math.min(b.w - 2, bx + d)); by += rnd() < 0.4 ? 1 : 0; pts.push([Math.round(bx), by, Math.min(stages, st + 1)]); } }
      }
      b._cr = pts;
    }
    const dmg = b.maxHp - b.hp;
    for (const [x, y, st] of b._cr) {
      if (st > dmg) continue;
      ctx.globalAlpha = 0.5 + 0.12 * dmg; ctx.fillStyle = '#07040a'; ctx.fillRect(sx + x, sy + y, 1, 1);
      ctx.globalAlpha = 0.2; ctx.fillStyle = '#c8b4bc'; ctx.fillRect(sx + x + 1, sy + y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  drawGrade(ctx, world) {
    ctx.drawImage(this.vignette, 0, 0);
    const p = world.player;
    if (p.oathOn) { // red edge pulse
      ctx.globalAlpha = 0.14 + 0.06 * Math.sin(this.t * 8); ctx.fillStyle = '#a8142a';
      ctx.fillRect(0, 0, VIEW_W, 3); ctx.fillRect(0, VIEW_H - 3, VIEW_W, 3); ctx.fillRect(0, 0, 3, VIEW_H); ctx.fillRect(VIEW_W - 3, 0, 3, VIEW_H);
      ctx.globalAlpha = 1;
    }
    if (p.alive && p.hp / p.maxHp < 0.28) { ctx.globalAlpha = 0.1 + 0.07 * Math.sin(this.t * 6); ctx.fillStyle = '#7a0e1e'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.globalAlpha = 1; }
  }

  // ------------------------------------------------------------------ level props
  glow(ctx, color, r, x, y, a = 1) {
    const g = this.fx.glow(color, r);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(g, Math.round(x - r), Math.round(y - r), r * 2, r * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  drawDecorAnim(ctx, cx, cy) {
    for (const d of this.decorAnim) {
      const sx = d.x - cx, sy = d.y - cy;
      if (sx < -60 || sx > VIEW_W + 60) continue;
      const fl = 0.75 + 0.25 * Math.sin(this.t * 9 + d.x) + 0.1 * Math.sin(this.t * 23 + d.x * 2);
      if (d.t === 'lamp') this.glow(ctx, '#ff9a3a', 22, sx, sy, 0.55 * fl);
      else if (d.t === 'brazier') {
        const f = this.flames[Math.floor(this.t * 10 + d.x) & 3];
        ctx.drawImage(f, Math.round(sx - 8), Math.round(sy - 20));
        this.glow(ctx, '#ff7a3a', 40, sx, sy - 8, 0.5 * fl);
      } else if (d.t === 'rose') this.glow(ctx, '#d42a3c', 34, sx, sy, 0.4 + 0.1 * fl);
      else if (d.t === 'eyes') this.glow(ctx, '#ff3a3a', 26, sx, sy, 0.45 + 0.2 * Math.sin(this.t * 1.6));
      else if (d.t === 'candle') this.glow(ctx, '#ffb04a', 24, sx, sy, 0.5 * fl);
      else if (d.t === 'seal') this.glow(ctx, '#9a6aff', 46, sx, sy, 0.3 + 0.12 * Math.sin(this.t * 2));
      else if (d.t === 'window') this.glow(ctx, '#e6c25a', 40, sx, sy, 0.16 + 0.06 * Math.sin(this.t * 1.3 + d.x));
      else if (d.t === 'coldfire') this.glow(ctx, '#7ec0e8', 34, sx, sy, 0.3 + 0.1 * fl);
      else if (d.t === 'flag') this.drawFlag(ctx, d, sx, sy);
      else if (d.t === 'ember') this.glow(ctx, '#d42a3c', 60, sx, sy, 0.22 + 0.08 * Math.sin(this.t * 2 + d.x));
    }
  }
  /** Banner cloth in a violent wind: streams WEST (into the hero's face), snapping harder toward the free edge. */
  drawFlag(ctx, d, sx, sy) {
    const cols = [['#6e3c4a', '#40222c'], ['#9aa6b8', '#5d6a80'], ['#2f384c', '#171d2a']][d.v % 3], gust = 1 + 0.45 * Math.sin(this.t * 0.8 + d.ph);
    for (let i = 0; i < d.len; i++) {
      const k = i / d.len, yo = Math.sin(this.t * 7 * gust - i * 0.45 + d.ph) * (1 + 5 * k) * gust, hh = d.hh - (i > d.len - 7 ? (i - (d.len - 7)) % 4 : 0) - (k > 0.7 ? Math.floor((k - 0.7) * 8) : 0);
      ctx.fillStyle = i % 7 === 6 ? cols[1] : cols[0]; ctx.fillRect(Math.round(sx - 1 - i), Math.round(sy + yo - k * 2), 1, Math.max(2, hh));
      if (i % 9 === 4) { ctx.fillStyle = '#b79a52'; ctx.fillRect(Math.round(sx - 1 - i), Math.round(sy + yo + 2), 1, 1); }
    }
  }
  drawFire(ctx, cx, cy) {
    const tm = this.level.tm, x0 = Math.max(0, Math.floor(cx / TILE) - 1), x1 = Math.min(tm.w - 1, Math.floor((cx + VIEW_W) / TILE) + 1);
    for (let ty = 0; ty < tm.h; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (tm.get(tx, ty) !== TT.FIRE) continue;
      const sx = tx * TILE - cx, sy = ty * TILE - cy;
      ctx.drawImage(this.flames[(Math.floor(this.t * 12) + tx) & 3], sx, sy - 6);
      this.glow(ctx, '#ff7a3a', 26, sx + 8, sy + 8, 0.45 + 0.1 * Math.sin(this.t * 14 + tx));
    }
  }
  drawBreakables(ctx, world, cx, cy) {
    for (const b of this.level.breakables) {
      if (b.broken) continue;
      const crack = 1 - b.hp / b.maxHp;
      const sx = b.x - cx, sy = b.y - cy;
      if (b.secret) { if (crack > 0) this.drawSecretCracks(ctx, b, sx, sy); continue; }   // undiscovered: drawn as plain wall by the tile layer, no glow
      if (crack > 0) {
        ctx.fillStyle = '#0b0a10';
        for (let i = 0; i < Math.ceil(crack * 5); i++) { const yy = sy + 3 + i * 6; ctx.fillRect(sx + 3 + (i % 2) * 4, yy, 2, 4); ctx.fillRect(sx + 5 + (i % 2) * 3, yy + 3, 3, 1); }
      }
      // a faint mark hinting at the secret
      this.glow(ctx, '#ffd75a', 14, sx + b.w / 2, sy + b.h / 2, 0.08 + 0.05 * Math.sin(this.t * 2));
    }
  }
  drawCheckpoints(ctx, world, cx, cy) {
    for (const cp of this.level.checkpoints) {
      const sx = cp.px - cx;
      if (sx < -30 || sx > VIEW_W + 30) continue;
      const key = cp.lit ? 'lantern.on' : 'lantern.off';
      const f = this.bank.frame(key, Math.floor(this.t * 6) % Math.max(1, this.bank.count(key)));
      if (!f) continue;
      ctx.drawImage(f, Math.round(sx - f.width / 2), Math.round(cp.py - cy - f.height));
      if (cp.lit) {
        const k = 0.7 + 0.3 * Math.sin(this.t * 7 + cp.px);
        this.glow(ctx, '#ffb04a', 34, sx, cp.py - cy - 22, 0.55 * k * Math.min(1, 0.6 + cp.litT * 0.5));
      }
    }
  }
  drawNpcs(ctx, world, cx, cy) {
    for (const n of world.npcs) {
      const key = 'npc.' + (n.look || 'cloak'), c = this.bank.count(key);
      if (!c) continue;
      const f = this.bank.frame(key, Math.floor(this.t * 1.5 + n.t) % c, n.flip === true);
      const sx = Math.round(n.px - f.width / 2 - cx), sy = Math.round(n.py - f.height - cy);
      if (sx < -30 || sx > VIEW_W + 30) continue;
      this.shadow(ctx, sx + f.width / 2, n.py - cy, 12, 0.35);
      this.glow(ctx, '#ffb04a', 22, sx + f.width / 2, sy + f.height * 0.6, 0.18 + (world.nearNpc === n ? 0.15 : 0));
      ctx.drawImage(f, sx, sy);
    }
  }
  drawPickups(ctx, world, cx, cy) {
    const colors = { heal: '#ff5a4a', ember: '#ff9a3a', soul: '#7ec0e8', relic: '#ffd75a', weapon: '#ffd75a', fragment: '#ffb04a', sigil: '#ff3a3a', crown: '#fff1c8', smithEmber: '#ff9a3a', standard: '#9ad8ff', vessel: '#9ad8ff' };
    for (const p of world.pickups) {
      if (p.taken) continue;
      const key = 'pick.' + p.type, n = this.bank.count(key);
      if (!n) continue;
      const f = this.bank.frame(key, Math.floor(p.t * 6) % n);
      const bob = p.grounded && !p.drop ? Math.sin(p.t * 3) * 1.5 : 0;
      const sx = Math.round(p.x + p.w / 2 - f.width / 2 - cx), sy = Math.round(p.y + p.h - f.height + bob - cy);
      if (sx < -20 || sx > VIEW_W + 20) continue;
      this.glow(ctx, colors[p.type] || '#fff', p.type === 'weapon' || p.type === 'relic' || p.type === 'sigil' || p.type === 'crown' || p.type === 'smithEmber' || p.type === 'standard' ? 30 : 16, sx + f.width / 2, sy + f.height / 2, 0.55 + 0.2 * Math.sin(p.t * 5));
      ctx.drawImage(f, sx, sy);
    }
  }
  drawZones(ctx, world, cx, cy) {
    for (const z of world.zones) {
      const sx = Math.round(z.x - cx), sy = Math.round(z.y - cy);
      const pr = z.progress, fired = z.fired, fy = sy + z.h;
      if (z.shape === 'impact') continue;
      const ring = z.shape === 'ring';
      const col = z.fxColor === 'ivory' ? [255, 241, 200] : z.color ? [212, 42, 60] : ring ? [255, 215, 90] : [126, 192, 232];
      if (!fired) {
        // telegraph: ground ellipse + rising column outline that fills as it nears impact
        ctx.fillStyle = `rgba(${col},${0.12 + pr * 0.28})`;
        const w = z.w, hh = ring ? 6 : 4;
        ctx.beginPath(); ctx.ellipse(sx + w / 2, fy - 1, w / 2, hh, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(${col},${0.5 + pr * 0.5})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(sx + w / 2, fy - 1, w / 2, hh, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(${col},${0.1 + pr * 0.3})`;
        const fh = Math.round(z.h * pr);
        ctx.fillRect(sx + 1, fy - fh, 1, fh); ctx.fillRect(sx + w - 2, fy - fh, 1, fh);
        if (pr > 0.5 && Math.floor(this.t * 16) % 2 === 0) { ctx.fillStyle = `rgba(255,255,255,${(pr - 0.5)})`; ctx.fillRect(sx + w / 2 - 1, fy - 3, 3, 2); }
      } else {
        const k = Math.max(0, 1 - (z.t - z.delay) / z.active);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${col},${0.55 * k})`; ctx.fillRect(sx, sy, z.w, z.h);
        ctx.fillStyle = `rgba(255,255,255,${0.5 * k})`; ctx.fillRect(sx + z.w / 2 - 2, sy, 4, z.h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  drawProjectiles(ctx, world, a, cx, cy) {
    for (const p of world.projectiles) {
      const key = 'proj.' + p.kind, n = this.bank.count(key);
      if (!n) continue;
      const f = this.bank.frame(key, Math.floor(p.age * 14) % n, p.vx < 0);
      const x = lerp(p.px, p.x, a) + p.w / 2, y = lerp(p.py, p.y, a) + p.h / 2;
      const isWave = p.kind === 'wave' || p.kind === 'kwave';
      const sx = Math.round(x - f.width / 2 - cx), sy = isWave ? Math.round(p.y + p.h - f.height - cy) : Math.round(y - f.height / 2 - cy);
      const col = p.reflected ? '#ffd75a' : p.kind === 'iceK' ? '#cdeeff' : p.kind === 'shardW' ? '#c9b8ff' : p.kind === 'crownK' ? '#fff1c8' : p.kind === 'sealK' ? '#9a6aff' : p.kind === 'orbC' ? '#ff3a3a' : p.kind === 'orb' ? '#7ec0e8' : p.kind === 'boltOath' ? '#ff5a4a' : p.kind === 'bolt' ? '#c4ecff' : p.kind === 'arrow' ? null : '#ffd75a';
      if (col) this.glow(ctx, col, isWave ? 22 : 14, x - cx, isWave ? p.y + p.h / 2 - cy : y - cy, 0.55);
      ctx.drawImage(f, sx, sy);
    }
  }

  // ------------------------------------------------------------------ actors
  /** Draw one sprite anchored bottom-centre at (x, bottom). Returns false when the frame is missing. */
  sprite(ctx, key, idx, flip, x, bottom, o = {}) {
    const f = this.bank.frame(key, idx, flip);
    if (!f) return false;
    const base = key.startsWith('hk') ? 'hk' : key.startsWith('regent') ? 'regent' : key.startsWith('boss2') ? 'boss2' : key.startsWith('boss') ? 'boss' : '';
    const cxp = base ? (flip ? f.width - SPRITE_CX[base] : SPRITE_CX[base]) : f.width / 2;
    const dx = Math.round(x - cxp), dy = Math.round(bottom - f.height + 1);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    ctx.drawImage(f, dx, dy);
    if (o.flash) { const s = this.bank.flash(key, idx | 0, flip, o.flash); if (s) { ctx.globalAlpha = o.flashA ?? 0.85; ctx.drawImage(s, dx, dy); } }
    ctx.globalAlpha = 1;
    return true;
  }

  shadow(ctx, x, y, w, a = 0.35) {
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), w, Math.max(1.5, w * 0.22), 0, 0, Math.PI * 2); ctx.fill();
  }

  drawPlayer(ctx, world, a, cx, cy) {
    const p = world.player;
    const x = lerp(p.px, p.x, a) + p.w / 2, y = lerp(p.py, p.y, a) + p.h;
    const oath = p.oathOn, v = oath ? 'o' : 'n';
    const base = `player.${p.weaponId}.${v}`;
    // dash afterimages
    for (const g of p.ghosts) {
      const f = this.bank.frame(`${base}.dash`, 1, g.facing < 0);
      if (!f) continue;
      const s = this.bank.flash(`${base}.dash`, 1, g.facing < 0, oath ? '#ff3a3a' : '#7ec0e8');
      ctx.globalAlpha = Math.max(0, g.life / 0.22) * 0.5;
      ctx.drawImage(s || f, Math.round(g.x + p.w / 2 - f.width / 2 - cx), Math.round(g.y + p.h - f.height + 1 - cy));
    }
    ctx.globalAlpha = 1;
    if (p.alive && p.grounded) this.shadow(ctx, x - cx, y - cy, 7);
    if (oath && p.alive) { this.glow(ctx, '#ff3a3a', 34, x - cx, y - 12 - cy, 0.5 + 0.15 * Math.sin(this.t * 10)); }
    else if (p.alive) this.glow(ctx, '#c4ecff', 30, x - cx, y - 12 - cy, 0.07); // faint rim light so the hero reads in the gloom

    const an = p.anim; let key = `${base}.${an.name}`;
    let n = this.bank.count(key);
    if (!n) { key = `${base}.idle`; n = this.bank.count(key); }
    let idx = an.frame;
    if (an.name === 'idle') idx = Math.floor(an.t * 5) % n;
    else if (an.name === 'run') idx = Math.floor(an.t * 13) % n;
    const flip = p.facing < 0;
    const blink = p.iframes > 0 && p.alive && p.state !== 'dash' && Math.floor(this.t * 16) % 2 === 0;
    const sq = p.landSquash > 0 && p.grounded ? 1 : 0;
    this.sprite(ctx, key, Math.min(idx, n - 1), flip, x - cx, y - cy + sq, { alpha: blink ? 0.45 : 1, flash: p.flash > 0 && p.alive ? '#ffffff' : null, flashA: 0.8 });

    // perfect-parry window: a bright arc in front of the blade
    if (p.state === 'parry' && p.inPerfectWindow) {
      const fx = x - cx + p.facing * 13, fy = y - cy - 14;
      ctx.fillStyle = '#fff1b0';
      for (let i = -6; i <= 6; i += 1) { const bx = Math.round(fx + p.facing * (Math.abs(i) < 5 ? -Math.floor(i * i / 14) : -3)); ctx.fillRect(bx, Math.round(fy + i), 1, 1); }
      this.glow(ctx, '#ffd75a', 20, fx, fy, 0.5);
    }
    if (p.state === 'charge') {
      const k = p.charge && p.charge.full ? 1 : Math.min(1, (p.charge ? p.charge.t : 0) / 0.5);
      this.glow(ctx, oath ? '#ff5a4a' : '#7ec0e8', 18 + k * 12, x - cx + p.facing * 8, y - cy - 18, 0.3 + 0.5 * k);
    }
    // counter window: the next light hit is a counter
    if (p.counterT > 0) this.glow(ctx, '#ffd75a', 24, x - cx, y - cy - 14, 0.25 + 0.15 * Math.sin(this.t * 20));
    if (p.oathFlash > 0) { p.oathFlash = Math.max(0, p.oathFlash - 1 / 60); }
  }

  // enemy sprite selection ------------------------------------------------------------------
  enemyFrame(e) {
    if (MUSTER_ENEMIES.has(e.type)) return musterEnemyFrame(e, this.t);
    if (e.type === 'chainwarden') return wardenFrame(e, this.t);
    if (e.type === 'forgehand' || e.type === 'slagbrute') return foundryEnemyFrame(e, this.t);
    if (SANCTUM_ENEMIES.has(e.type)) return sanctuaryEnemyFrame(e, this.t);
    if (HOLLOW_ENEMIES.has(e.type)) return hollowEnemyFrame(e, this.t);
    const t = e.type, st = e.state, atk = e.atk;
    const loop = (fps, n) => Math.floor(this.t * fps + e.bob) % n;
    const pick = (name, idx) => ({ key: `${t}.${name}`, idx });
    const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));
    const moving = Math.abs(e.vx) > 8;
    if (st === 'dead') { const d = e.deadT; return pick('dead', d < 0.12 ? 0 : d < 0.32 ? 1 : d < 0.7 ? 2 : 3); }
    if (st === 'stagger') return pick('stagger', Math.floor(this.t * 6) % 2);
    if (st === 'hurt') return pick('hurt', 0);
    if (t === 'soldier' || t === 'executioner') {
      const nm = atk ? (atk.name === 'stab' ? 'Stab' : atk.name === 'sweep' ? 'Sweep' : '') : '';
      if (st === 'windup' && atk) return pick('windup' + nm, prog(atk.t, atk.def.windup, 3));
      if (st === 'attack' && atk) return pick('attack' + nm, prog(atk.t, atk.def.active, 3));
      if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
      return moving ? pick('walk', loop(10, 6)) : pick('idle', Math.floor(this.t * 4 + e.bob) % 4);
    }
    if (t === 'archer') {
      if (st === 'windup' && atk) return pick('aim', prog(atk.t, atk.def.windup, 3));
      if (st === 'attack') return pick('shoot', 0);
      if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
      if (st === 'retreat') return pick('hop', 0);
      return moving ? pick('walk', loop(10, 6)) : pick('idle', Math.floor(this.t * 4 + e.bob) % 4);
    }
    if (t === 'hound') {
      if (st === 'windup') return pick('windup', Math.floor(this.t * 14) % 2);
      if (st === 'charging') return pick('charge', Math.floor(this.t * 16) % 2);
      if (st === 'crash') return pick('crash', e.stateT < 0.25 ? 0 : 1);
      if (st === 'attack') return pick('bite', atk ? prog(atk.t, atk.def.active, 3) : 1);
      if (st === 'recover') return pick('idle', 0);
      return moving ? pick('run', loop(14, 6)) : pick('idle', Math.floor(this.t * 3 + e.bob) % 2);
    }
    // priest
    if (st === 'windup' && atk) return pick('windup', prog(atk.t, atk.def.windup, 3));
    if (st === 'attack') return pick('attack', Math.min(2, Math.floor(e.stateT * 14)));
    if (st === 'recover') return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
    return pick(moving ? 'walk' : 'idle', Math.floor(this.t * 4 + e.bob) % 4);
  }

  drawEnemy(ctx, e, a, cx, cy, world) {
    const x = lerp(e.px, e.x, a) + e.w / 2, y = lerp(e.py, e.y, a) + e.h;
    if (x - cx < -60 || x - cx > VIEW_W + 60) return;
    const { key, idx } = this.enemyFrame(e);
    const n = this.bank.count(key);
    if (!n) { if (!this.missing.has(key)) { this.missing.add(key); console.warn('[render] no sprite', key); } return; }
    const alive = e.alive;
    if (alive && e.hover === undefined && e.state !== 'perched') this.shadow(ctx, x - cx, e.y + e.h - cy, e.w * 0.8, 0.3);
    else if (alive) this.shadow(ctx, x - cx, e.floorY - cy, 7, 0.25);
    const bob = e.hover !== undefined ? 0 : 0;
    const dim = e.state === 'blink' ? 0.3 : 1;
    let flash = null, fa = 0.85;
    if (e.flash > 0) flash = '#ffffff';
    else if (e.tellOn) { flash = e.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.7 : 0.25; }
    if (e.tellOn) this.glow(ctx, e.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 26, x - cx, e.cy - cy, 0.35);
    const shk = e.shakeT > 0 && alive ? (Math.floor(this.t * 60) % 2 ? 1 : -1) : 0;   // 1px tremble while the hit-stop holds
    this.sprite(ctx, key, Math.min(idx, n - 1), e.facing < 0, x - cx + shk, y - cy + bob, { alpha: dim * (alive || e.deadT < 1.4 ? 1 : Math.max(0, 1 - (e.deadT - 1.4) / 0.8)), flash, flashA: fa });
    if (e.exposed && alive) this.glow(ctx, '#ffd75a', 18, x - cx, e.cy - cy, 0.2);
    this.enemyBar(ctx, e, x - cx, e.y - cy);
    void world;
  }

  enemyBar(ctx, e, sx, top) {
    if (!e.alive || e.isBoss || (e.hp >= e.maxHp && !(e.armor > 0))) return;
    if (e.state === 'idle' || e.state === 'patrol' || e.state === 'statue' || e.state === 'waking') return;
    const w = e.type === 'executioner' ? 30 : e.type === 'bulwark' || e.type === 'mourner' ? 26 : e.type === 'slagbrute' ? 34 : 20, x = Math.round(sx - w / 2), y = Math.round(top - 7);
    ctx.fillStyle = '#0b0a10'; ctx.fillRect(x - 1, y - 1, w + 2, e.armor > 0 ? 6 : 4);
    ctx.fillStyle = '#4a0a14'; ctx.fillRect(x, y, w, 2);
    if (e.hpGhost > e.hp) { ctx.fillStyle = '#d9d2c4'; ctx.fillRect(x, y, Math.round(w * e.hpGhost / e.maxHp), 2); }   // pale trail = what the last hit took
    ctx.fillStyle = '#d42a3c'; ctx.fillRect(x, y, Math.max(0, Math.round(w * e.hp / e.maxHp)), 2);
    if (e.armor > 0) { ctx.fillStyle = '#545262'; ctx.fillRect(x, y + 3, w, 1); ctx.fillStyle = '#ffd75a'; ctx.fillRect(x, y + 3, Math.round(w * e.armor / e.maxArmor), 1); }
  }

  bossFrame(b) {
    if (b.kind === 'marshal') return marshalFrame(b, this.t);
    if (b.kind === 'smith') return smithFrame(b, this.t);
    if (b.kind === 'king') return kingFrame(b, this.t);
    if (b.kind === 'regent') return regentFrame(b, this.t);
    const k = b.phase === 2 ? 'boss2' : 'boss', m = b.move, atk = b.atk, st = b.state;
    const pick = (name, idx) => ({ key: `${k}.${name}`, idx });
    const prog = (cur, total, n) => Math.min(n - 1, Math.floor(Math.max(0, Math.min(0.999, cur / Math.max(0.001, total))) * n));
    switch (st) {
      case 'dormant': return pick('idle', Math.floor(this.t * 2) % 4);
      case 'intro': return b.stateT > 1.1 ? pick('phase', Math.floor(this.t * 4) % 2) : pick('idle', Math.floor(this.t * 4) % 4);
      case 'phase': return pick('phase', Math.floor(this.t * 8) % 2);
      case 'stagger': return pick('stagger', Math.floor(this.t * 5) % 2);
      case 'dying': return pick('dying', Math.min(3, Math.floor(b.dyingT / 0.95)));
      case 'dead': return pick('dying', 3);
      case 'windup':
        if (m) { const w = b.def.attacks[m.name].windup * (b.phase === 2 ? 0.85 : 1); return pick(m.name === 'slam' ? 'slamWindup' : m.name === 'toll' ? 'tollWindup' : 'resonWindup', prog(m.t, w, 3)); }
        return pick('windup', atk ? prog(atk.t, atk.def.windup, 3) : 0);
      case 'attack':
        if (m) { if (m.name === 'slam') return pick('slamAir', b.vy < 0 ? 0 : 1); return pick('toll', m.t < 0.12 ? 0 : 1); }
        return pick('attack', atk ? prog(atk.t, atk.def.active, 3) : 1);
      case 'recover':
        if (m && m.name === 'slam') return pick('slamLand', m.t < 0.25 ? 0 : 1);
        if (m) return pick('toll', 1);
        return pick('recover', atk ? prog(atk.t, atk.def.recover, 2) : 0);
      default: return Math.abs(b.vx) > 8 ? pick('walk', Math.floor(this.t * 7) % 6) : pick('idle', Math.floor(this.t * 3) % 4);
    }
  }

  drawBoss(ctx, b, a, cx, cy) {
    const x = lerp(b.px, b.x, a) + b.w / 2, y = lerp(b.py, b.y, a) + b.h;
    const { key, idx } = this.bossFrame(b);
    const n = this.bank.count(key);
    if (!n) { if (!this.missing.has(key)) { this.missing.add(key); console.warn('[render] no sprite', key); } return; }
    this.shadow(ctx, x - cx, b.y + b.h - cy, 22, 0.4);
    if (b.kind === 'marshal') return this.drawMarshal(ctx, b, key, idx, n, x - cx, y - cy);
    if (b.kind === 'smith') return this.drawSmith(ctx, b, key, idx, n, x - cx, y - cy);
    if (b.kind === 'king') return this.drawKing(ctx, b, key, idx, n, x - cx, y - cy);
    if (b.kind === 'regent') return this.drawRegent(ctx, b, key, idx, n, x - cx, y - cy);
    // bell glow sits behind the knight, on his back
    const g = b.bellGlow || 0;
    if (g > 0.02 || b.state === 'dormant') this.glow(ctx, '#ffd75a', 44, x - cx - b.facing * 16, b.y - cy + 14, Math.max(g, 0.12) * (0.7 + 0.3 * Math.sin(this.t * 12)));
    if (b.warnT > 0) this.glow(ctx, '#ffd75a', 52, x - cx - b.facing * 16, b.y - cy + 14, 0.3 + 0.3 * Math.sin(this.t * 22));
    let flash = null, fa = 0.85;
    if (b.flash > 0) flash = '#ffffff';
    else if (b.tellOn) { flash = b.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.65 : 0.2; }
    if (b.tellOn) this.glow(ctx, b.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 44, x - cx, b.cy - cy, 0.35);
    const shk = b.state === 'dying' ? Math.round(Math.sin(this.t * 60) * 1.2) : 0;
    this.sprite(ctx, key, Math.min(idx, n - 1), b.facing < 0, x - cx + shk, y - cy, { flash, flashA: fa });
    if (b.exposed) this.glow(ctx, '#ffd75a', 30, x - cx, b.cy - cy, 0.25);
  }
}

// Regent presentation lives next to the shared boss draw: crimson aura, tell flashes, fade for the veilstep.
Renderer.prototype.drawRegent = function (ctx, b, key, idx, n, sx, sy) {
  const aura = b.aura || 0;
  this.glow(ctx, '#d42a3c', 52 + (b.phase === 2 ? 14 : 0), sx, sy - 26, Math.max(0.1, aura) * (0.6 + 0.3 * Math.sin(this.t * 6)));
  let flash = null, fa = 0.85;
  if (b.flash > 0) flash = '#ffffff';
  else if (b.tellOn) { flash = b.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.65 : 0.2; }
  if (b.tellOn) this.glow(ctx, b.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 46, sx, sy - 28, 0.35);
  const shk = b.state === 'dying' ? Math.round(Math.sin(this.t * 60) * 1.2) : 0;
  const alpha = b.fade ?? 1;
  if (alpha > 0.02) this.sprite(ctx, key, Math.min(idx, n - 1), b.facing < 0, sx + shk, sy, { alpha, flash, flashA: fa });
  if (b.exposed) this.glow(ctx, '#ffd75a', 30, sx, sy - 28, 0.25);
};

// The Crownsmith: furnace glow in the chest (white-hot in phase 2), tell flashes like every boss.
Renderer.prototype.drawSmith = function (ctx, b, key, idx, n, sx, sy) {
  const heat = b.phase >= 2 ? 1 : 0.45, pulse = 0.6 + 0.3 * Math.sin(this.t * (b.phase >= 2 ? 9 : 5));
  const live = b.state !== 'dormant';
  this.glow(ctx, '#ff7a2a', 52 + (b.phase >= 2 ? 14 : 0), sx - b.facing * 2, sy - 30, (live ? 0.34 : 0.14) * heat * pulse + (b.bellGlow || 0) * 0.3);
  let flash = null, fa = 0.85;
  if (b.flash > 0) flash = '#ffffff';
  else if (b.tellOn) { flash = b.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.65 : 0.2; }
  if (b.tellOn) this.glow(ctx, b.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 50, sx, sy - 30, 0.35);
  const shk = b.state === 'dying' ? Math.round(Math.sin(this.t * 60) * 1.4) : 0;
  this.sprite(ctx, key, Math.min(idx, n - 1), b.facing < 0, sx + shk, sy, { flash, flashA: fa });
  if (b.exposed) this.glow(ctx, '#ffd75a', 32, sx, sy - 30, 0.25);
};

// The Hollow King: ivory crown-light that turns violet in phase 3 (the pixelfx seal-fire aura is played by the boss itself).
Renderer.prototype.drawKing = function (ctx, b, key, idx, n, sx, sy) {
  const col = b.phase === 3 ? '#9a6aff' : '#fff1c8', pulse = 0.6 + 0.3 * Math.sin(this.t * 5);
  const live = b.state !== 'dormant';
  this.glow(ctx, col, 60 + (b.phase - 1) * 10, sx, sy - 34, (live ? 0.3 : 0.12) * pulse + (b.bellGlow || 0) * 0.3);
  let flash = null, fa = 0.85;
  if (b.flash > 0) flash = '#ffffff';
  else if (b.tellOn) { flash = b.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.65 : 0.2; }
  if (b.tellOn) this.glow(ctx, b.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 52, sx, sy - 34, 0.35);
  const shk = b.state === 'dying' ? Math.round(Math.sin(this.t * 60) * 1.4) : 0;
  this.sprite(ctx, key, Math.min(idx, n - 1), b.facing < 0, sx + shk, sy, { flash, flashA: fa });
  if (b.exposed) this.glow(ctx, '#ffd75a', 32, sx, sy - 34, 0.25);
};

// The Standing Marshal: cold blue standard-light that sharpens each phase; he glows white-blue while the Standard is raised.
Renderer.prototype.drawMarshal = function (ctx, b, key, idx, n, sx, sy) {
  const pulse = 0.6 + 0.3 * Math.sin(this.t * (b.phase === 3 ? 8 : 4)), live = b.state !== 'dormant';
  this.glow(ctx, b.phase === 3 ? '#e6f6ff' : '#7ec0e8', 64 + (b.phase - 1) * 10, sx, sy - 40, (live ? 0.26 : 0.1) * pulse + (b.standardGlow || 0) * 0.35);
  if (b.warnT > 0) this.glow(ctx, '#9ad8ff', 56, sx, sy - 40, 0.3 + 0.3 * Math.sin(this.t * 22));
  let flash = null, fa = 0.85;
  if (b.flash > 0) flash = '#ffffff';
  else if (b.tellOn) { flash = b.tell === 'parry' ? '#ffd75a' : '#ff3a3a'; fa = Math.floor(this.t * 18) % 2 ? 0.65 : 0.2; }
  if (b.tellOn) this.glow(ctx, b.tell === 'parry' ? '#ffd75a' : '#ff2a2a', 60, sx, sy - 40, 0.35);
  const shk = b.state === 'dying' ? Math.round(Math.sin(this.t * 60) * 1.4) : 0;
  this.sprite(ctx, key, Math.min(idx, n - 1), b.facing < 0, sx + shk, sy, { flash, flashA: fa });
  if (b.exposed) this.glow(ctx, '#ffd75a', 36, sx, sy - 40, 0.25);
};

void PAL; void outline;
