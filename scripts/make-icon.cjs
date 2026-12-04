// Renders the Ember Ridge app icon (iconSvg in src/renderer/art/campfire.ts: the painted campfire
// under the night sky, in a brass bezel) to every PNG the builds need. Runs in Electron so the
// SVG filters (textures, lighting) render exactly as they do in the game.
//   npx electron scripts/make-icon.cjs            -> build/icon.png (512x512) and steamos/ember-ridge.png
//   npx electron scripts/make-icon.cjs --android  -> also the Android launcher icons and splash screens
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const android = process.argv.includes('--android');
const BG = '#14201C'; // forest green, matches the game's background (and the adaptive icon background)
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ember-icon-'));
const entry = `
import { iconSvg } from '../src/renderer/art/campfire';
let img: HTMLImageElement | null = null;
/** The icon on a W x H canvas: scale = icon size as a fraction of min(W, H); bg = solid colour or transparent. */
(window as any).render = async (W: number, H: number, scale = 1, bg: string | null = null) => {
  if (!img) img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg()); });
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
  const s = Math.min(W, H) * scale;
  x.imageSmoothingQuality = 'high';
  // big downscales look soft in one step, so halve through an intermediate canvas first
  let src: CanvasImageSource = img, sw = 512;
  if (s < 256) { const m = document.createElement('canvas'); m.width = m.height = 256; m.getContext('2d')!.drawImage(img, 0, 0, 256, 256); src = m; sw = 256; }
  if (s < 128) { const m = document.createElement('canvas'); m.width = m.height = 128; const mx = m.getContext('2d')!; mx.imageSmoothingQuality = 'high'; mx.drawImage(src, 0, 0, 128, 128); src = m; sw = 128; }
  x.drawImage(src, 0, 0, sw, sw, (W - s) / 2, (H - s) / 2, s, s);
  return c.toDataURL('image/png');
};`;

const png = (data) => Buffer.from(data.split(',')[1], 'base64');
const pngSize = (file) => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_icon-entry.ts');
    fs.writeFileSync(src, entry);
    await esbuild.build({ entryPoints: [src], bundle: true, format: 'iife', outfile: path.join(tmp, 'p.js'), logLevel: 'error' });
    fs.rmSync(src);
    fs.writeFileSync(path.join(tmp, 'i.html'), '<!doctype html><body><script src="p.js"></script></body>');
    const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
    await win.loadFile(path.join(tmp, 'i.html'));
    const render = async (W, H, scale = 1, bg = null) => png(await win.webContents.executeJavaScript(`render(${W}, ${H}, ${scale}, ${JSON.stringify(bg)})`));

    const icon = await render(512, 512);
    fs.mkdirSync(path.join(root, 'build'), { recursive: true });
    fs.writeFileSync(path.join(root, 'build', 'icon.png'), icon);
    fs.writeFileSync(path.join(root, 'steamos', 'ember-ridge.png'), icon);
    console.log('build/icon.png and steamos/ember-ridge.png written');

    if (android) {
      const res = path.join(root, 'android/app/src/main/res');
      if (!fs.existsSync(res)) throw new Error('Run `npx cap add android` first.');
      // launcher icons: legacy (square + round) and adaptive foreground (108dp canvas, art inside the 66dp safe zone)
      const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
      for (const [d, k] of Object.entries(dens)) {
        const dir = path.join(res, `mipmap-${d}`);
        fs.mkdirSync(dir, { recursive: true });
        const s = Math.round(48 * k), f = Math.round(108 * k);
        const legacy = await render(s, s);
        fs.writeFileSync(path.join(dir, 'ic_launcher.png'), legacy);
        fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), legacy);
        fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), await render(f, f, 0.6));
      }
      fs.writeFileSync(path.join(res, 'values', 'ic_launcher_background.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
      // splash screens: the icon on the forest-green background, keeping each image's size
      let splashes = 0;
      for (const dir of fs.readdirSync(res)) {
        const file = path.join(res, dir, 'splash.png');
        if (!dir.startsWith('drawable') || !fs.existsSync(file)) continue;
        const [w, h] = pngSize(file);
        fs.writeFileSync(file, await render(w, h, 0.38, BG));
        splashes++;
      }
      console.log(`Android icons written (${Object.keys(dens).length} densities) and ${splashes} splash images replaced.`);
    }
  } catch (e) { console.error(e); process.exitCode = 1; }
  fs.rmSync(tmp, { recursive: true, force: true });
  app.exit(process.exitCode || 0);
});
