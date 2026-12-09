// Pure (DOM-free) baker: runs a vendored pixelfx effect and returns its frames as cropped RGBA pixel data.
// Kept free of canvas code so tests can bake in Node. pixelfx_bank.js turns the result into canvases.
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';

/**
 * @param mod     an effect module (exports meta + draw/create)
 * @param o       { palette, seed, flip, light, height, ...effect options }
 * @param bake    { fps, maxT }  frames per second to sample, and an optional cut-off in seconds
 * @returns { fps, duration, frames: [{ x, y, w, h, data }] }  x,y are offsets from the effect origin; data is RGBA.
 */
export function bakeEffect(mod, o = {}, bake = {}) {
  const meta = mod.meta, [W, H] = meta.size, [OX, OY] = meta.origin;
  const fps = bake.fps ?? meta.fps ?? 30;
  const duration = Math.min(bake.maxT ?? Infinity, meta.duration);
  // a loop's last frame would repeat its first, so it gets one frame fewer
  const n = Math.max(1, Math.round(duration * fps) + (meta.loop ? 0 : 1));
  const frame = createFrame(W, H, 0, 0);
  const inst = createFx(mod, { x: OX, y: OY, ...o });
  const rgba = new Uint8ClampedArray(W * H * 4);
  const frames = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) inst.update(1 / fps);
    clearFrame(frame);
    inst.draw(frame);
    composite(frame, rgba, null);
    // crop to the non-transparent bounds so big, mostly empty frames cost almost no memory
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (rgba[(y * W + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { frames.push({ x: 0, y: 0, w: 0, h: 0, data: null }); continue; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) data.set(rgba.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + w) * 4), y * w * 4);
    frames.push({ x: x0 - OX, y: y0 - OY, w, h, data });
  }
  return { fps, duration, loop: !!meta.loop, frames };
}

export const frameBytes = (baked) => baked.frames.reduce((s, f) => s + (f.data ? f.data.length : 0), 0);
