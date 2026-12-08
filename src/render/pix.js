// Pixel-art drawing primitives used to build ALL sprites procedurally (original art, no external assets).
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

export class Pix {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.canvas = makeCanvas(w, h);
    this.g = this.canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
  }
  px(x, y, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  rect(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  line(x0, y0, x1, y1, c, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy; const off = Math.floor(th / 2);
    this.g.fillStyle = c;
    for (let guard = 0; guard < 400; guard++) {
      this.g.fillRect(x0 - off, y0 - off, th, th);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  disc(cx, cy, r, c) {
    this.g.fillStyle = c;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) this.g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
  }
  ellipse(cx, cy, rx, ry, c) {
    this.g.fillStyle = c;
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.5) + (y * y) / (ry * ry + 0.5) <= 1) this.g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
  }
  /** Filled triangle */
  tri(x0, y0, x1, y1, x2, y2, c) {
    const minX = Math.floor(Math.min(x0, x1, x2)), maxX = Math.ceil(Math.max(x0, x1, x2));
    const minY = Math.floor(Math.min(y0, y1, y2)), maxY = Math.ceil(Math.max(y0, y1, y2));
    this.g.fillStyle = c;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) || 1;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const w0 = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area;
      const w1 = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) this.g.fillRect(x, y, 1, 1);
    }
  }
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** 1px outline around all opaque pixels (what gives procedural sprites their classic pixel-art read). */
export function outline(canvas, color = '#0b0a10') {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d');
  const img = g.getImageData(0, 0, w, h), d = img.data, src = new Uint8ClampedArray(d);
  const [r, gg, b] = hexToRgb(color);
  const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[(y * w + x) * 4 + 3] > 0) continue;
    if (a(x - 1, y) > 0 || a(x + 1, y) > 0 || a(x, y - 1) > 0 || a(x, y + 1) > 0) {
      const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

export function flipH(canvas) {
  const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.translate(canvas.width, 0); g.scale(-1, 1); g.drawImage(canvas, 0, 0);
  return c;
}

/** Rotate 90 degrees (exact on the pixel grid): used for collapsed / lying death poses. */
export function rot90(canvas, cw = true) {
  const w = canvas.width, h = canvas.height;
  const c = makeCanvas(h, w), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (cw) { g.translate(h, 0); g.rotate(Math.PI / 2); } else { g.translate(0, w); g.rotate(-Math.PI / 2); }
  g.drawImage(canvas, 0, 0);
  return c;
}

/** Place a canvas on a bigger canvas aligned to bottom-center (keeps the feet anchor). */
export function padBottom(canvas, W, H) {
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(canvas, Math.floor((W - canvas.width) / 2), H - canvas.height);
  return c;
}

/** Solid-colour silhouette of a sprite (hit flash / tells). */
export function tinted(canvas, color, alpha = 1) {
  const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(canvas, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

export const PAL = {
  ink: '#0b0a10',
  g0: '#16151c', g1: '#1f1e27', g2: '#2a2933', g3: '#3a3945', g4: '#545262', g5: '#777485', g6: '#a19eb0', g7: '#cfcbd8',
  b0: '#2a1c18', b1: '#3d2a22', b2: '#54382b', b3: '#6e4a38', b4: '#8a6347',
  r0: '#2a060c', r1: '#4a0a14', r2: '#7a0e1e', r3: '#a8142a', r4: '#d42a3c', r5: '#ff5a4a', r6: '#ff9a8a',
  p0: '#1b3a5a', p1: '#2e5f8a', p2: '#3a78a8', p3: '#7ec0e8', p4: '#c4ecff',
  y0: '#6b4a10', y1: '#a8761a', y2: '#e0a824', y3: '#ffd75a', y4: '#fff1b0',
  skin: '#b9aebc', skinLo: '#8e8494',
};

/** Seeded random for deterministic procedural art. */
export function artRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
