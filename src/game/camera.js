// Camera: eased follow with look-ahead, floor-resting vertical framing, arena lock and trauma shake.
import { clamp, damp, VIEW_W, VIEW_H } from '../core/util.js';

export class Camera {
  constructor(levelW, levelH) {
    this.levelW = levelW; this.levelH = levelH;
    this.x = 0; this.y = 0;        // top-left of view (world px)
    this.sx = 0; this.sy = 0;      // shake offset applied at render time
    this.trauma = 0;
    this.kickX = 0; this.kickY = 0;
    this.lockMin = null; this.lockMax = null;
    this.restY = 0;                // floor the player last stood on
    this.lookX = 0;
    this.time = 0;
    this.shakeScale = 1;
  }

  bounds() {
    const minX = this.lockMin ?? 0;
    const maxX = Math.max(minX, (this.lockMax ?? this.levelW) - VIEW_W);
    const maxY = Math.max(0, this.levelH - VIEW_H);
    return { minX, maxX, maxY };
  }

  snapTo(p) {
    const b = this.bounds();
    this.x = clamp(p.x + p.w / 2 - VIEW_W / 2, b.minX, b.maxX);
    this.restY = p.y + p.h;
    this.y = clamp(this.restY - VIEW_H * 0.62, 0, b.maxY);
    this.lookX = 0;
  }

  addTrauma(v) { this.trauma = Math.max(this.trauma, Math.min(1, v)); }
  kick(dx, dy) { this.kickX = clamp(this.kickX + dx, -6, 6); this.kickY = clamp(this.kickY + dy, -6, 6); }

  update(dt, p) {
    this.time += dt;
    const b = this.bounds();
    // Horizontal: look ahead in facing direction; more when moving fast.
    const speedLook = Math.abs(p.vx) > 40 ? 1 : 0.5;
    const targetLook = p.facing * 34 * speedLook;
    this.lookX += (targetLook - this.lookX) * damp(2.2, dt);
    const tx = clamp(p.x + p.w / 2 + this.lookX - VIEW_W / 2, b.minX, b.maxX);
    this.x += (tx - this.x) * damp(6.5, dt);

    // Vertical: rest on the floor the player last stood on; snap down on a fall.
    if (p.grounded) this.restY += (p.y + p.h - this.restY) * damp(5, dt);
    const airHigh = !p.grounded ? Math.min(0, p.y + p.h - this.restY) * 0.5 : 0;
    const wantY = this.restY - VIEW_H * 0.62 + airHigh;
    const falling = !p.grounded && p.vy > 260 && p.y + p.h > this.restY + 30;
    const ky = (wantY < this.y ? 7 : 4) * (falling ? 2.5 : 1);
    const ty = clamp(wantY, 0, b.maxY);
    this.y += (ty - this.y) * damp(ky, dt);
    this.x = clamp(this.x, b.minX, b.maxX);
    this.y = clamp(this.y, 0, b.maxY);

    // Shake: squared trauma, decays; kick springs back.
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const s = this.trauma * this.trauma * 9 * this.shakeScale;
    this.sx = Math.sin(this.time * 71) * s;
    this.sy = Math.cos(this.time * 83) * s;
    this.kickX *= Math.exp(-14 * dt); this.kickY *= Math.exp(-14 * dt);
  }

  /** Final render offset, integer-snapped to keep pixel art crisp. */
  get renderX() { return Math.round(this.x + this.sx + this.kickX); }
  get renderY() { return Math.round(this.y + this.sy + this.kickY); }
}
