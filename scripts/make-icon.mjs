// Generates the Ember Ridge icon procedurally: a campfire on a forest-green medallion with an amber rim.
// Pure JS rasterizer + PNG encoder, no external assets (same approach as Sakura Fortune).
//   node scripts/make-icon.mjs            -> build/icon.png (512x512) and steamos/ember-ridge.png
// Also exported: renderIcon(w, h, opts) -> PNG Buffer, used by scripts/android-icons.mjs.
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const INK = [26, 17, 10];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Distance from point p to segment ab. */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Is (x, y) inside a flame tongue of size s (1 = outer flame) standing on (256, 336)? */
function inFlame(x, y, s, grow = 0) {
  const bx = 256, by = 336;
  const u = (x - bx) / s, v = (y - by) / s; // v < 0 is up
  if (Math.hypot(u, v + 64) < 70 + grow / s) return true; // the round body
  const top = -250, t = (v - top) / (-64 - top); // 0 at the tip, 1 at the body
  if (t < 0 || t > 1) return false;
  const sway = Math.sin(t * 3.2) * 18 * (1 - t);
  return Math.abs(u - sway) < 70 * Math.pow(t, 1.25) + grow / s;
}

/** Colour of the icon at (x, y) in 512-unit icon space, or null if transparent. */
function shade(x, y, medallion) {
  const cx = x - 256, cy = y - 256;
  const r = Math.hypot(cx, cy);
  if (medallion) {
    if (r > 250) return null;
    if (r > 238) return INK;
    if (r > 218) return mix([255, 196, 110], [196, 96, 30], y / 512); // amber rim
    if (r > 212) return INK;
  }
  // flames: core, middle, outer, with an ink outline
  if (inFlame(x, y, 0.34)) return [255, 246, 200];
  if (inFlame(x, y, 0.64)) return mix([255, 214, 110], [255, 170, 60], Math.max(0, (y - 120) / 260));
  if (inFlame(x, y, 1)) return mix([255, 140, 50], [226, 70, 14], Math.max(0, (y - 90) / 280));
  if (inFlame(x, y, 1, 7)) return INK;
  // two crossed logs under the fire
  const logs = [[150, 410, 362, 336], [362, 410, 150, 336]];
  for (const [ax, ay, bx, by] of logs) {
    const d = segDist(x, y, ax, ay, bx, by);
    if (d < 20) return d < 15 ? mix([168, 112, 63], [110, 66, 34], (y - 330) / 90) : INK;
  }
  // embers drifting up
  for (const [ex, ey, er] of [[180, 150, 9], [330, 120, 7], [205, 92, 6], [312, 190, 8]]) {
    const d = Math.hypot(x - ex, y - ey);
    if (d < er) return d < er * 0.55 ? [255, 236, 170] : [255, 120, 40];
  }
  if (!medallion) return null;
  // forest-green medallion with a warm glow behind the fire
  const g = Math.max(0, 1 - Math.hypot(cx, cy - 60) / 190);
  const base = mix([34, 62, 46], [12, 26, 20], r / 212);
  return mix(base, [140, 70, 20], g * g * 0.55);
}

/**
 * Render a PNG.
 * @param {number} W width  @param {number} H height
 * @param {{ scale?: number, bg?: number[] | null, medallion?: boolean }} opts
 *   scale: icon size as a fraction of min(W, H); bg: solid RGB background (null = transparent);
 *   medallion: draw the round medallion (false = the campfire only)
 */
export function renderIcon(W, H, opts = {}) {
  const { scale = 1, bg = null, medallion = true } = opts;
  const size = Math.min(W, H) * scale;
  const ox = (W - size) / 2, oy = (H - size) / 2;
  const k = 512 / size;
  const ss = 3;
  const px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    const inside = x >= ox - 1 && x <= ox + size + 1 && y >= oy - 1 && y <= oy + size + 1;
    if (inside) {
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const c = shade((x + (sx + 0.5) / ss - ox) * k, (y + (sy + 0.5) / ss - oy) * k, medallion);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
    }
    const i = (y * W + x) * 4, n = ss * ss, al = a / n;
    if (bg) {
      px[i] = (a ? r / a : 0) * al + bg[0] * (1 - al);
      px[i + 1] = (a ? g / a : 0) * al + bg[1] * (1 - al);
      px[i + 2] = (a ? b / a : 0) * al + bg[2] * (1 - al);
      px[i + 3] = 255;
    } else {
      px[i] = a ? r / a : 0; px[i + 1] = a ? g / a : 0; px[i + 2] = a ? b / a : 0; px[i + 3] = al * 255;
    }
  }
  return encodePng(W, H, px);
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
function encodePng(W, H, px) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 4 + 1)] = 0; px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  fs.mkdirSync('build', { recursive: true });
  const png = renderIcon(512, 512);
  fs.writeFileSync('build/icon.png', png);
  fs.mkdirSync('steamos', { recursive: true });
  fs.writeFileSync('steamos/ember-ridge.png', png);
  console.log('build/icon.png and steamos/ember-ridge.png written');
}
