// Dev helper: renders the campfire (pit plus flames, stacked roughly as the game does), the app icon and the camp tent into one PNG.
// Usage: npx electron scripts/preview-campfire.cjs [out.png]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const out = path.resolve(process.argv[2] || 'campfire-preview.png');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fire-'));
const entry = `
import { campfireBaseSvg, flameSvg, iconSvg, campTentSvg } from '../src/renderer/art/campfire';
(window as any).make = async () => {
  const load = (svg: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = 1300; c.height = 900; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#1c1a30'); g.addColorStop(1, '#141c16'); x.fillStyle = g; x.fillRect(0, 0, 1300, 900);
  const base = await load(campfireBaseSvg()), flame = await load(flameSvg());
  // the pit at 1.5x, flames anchored where scene/background.ts puts them (bottom-centre, -64 * 1/0.8 above the base's bottom)
  const S = 1.5, ox = 40, oy = 120, bx = ox + 160 * S, by = oy + 220 * S - (64 / 0.8) * S;
  x.drawImage(base, ox, oy, 320 * S, 220 * S);
  // tint a flame by drawing it into an offscreen canvas and multiplying the colour in
  const tinted = (col: string) => { const t = document.createElement('canvas'); t.width = 80; t.height = 140; const tx = t.getContext('2d')!; tx.drawImage(flame, 0, 0); tx.globalCompositeOperation = 'multiply'; tx.fillStyle = col; tx.fillRect(0, 0, 80, 140); tx.globalCompositeOperation = 'destination-in'; tx.drawImage(flame, 0, 0); return t; };
  x.globalCompositeOperation = 'lighter';
  for (const [dx, sx, sy, col] of [[-40, 0.9, 0.9, '#ff5a14'], [38, 0.9, 1.0, '#ff5a14'], [-14, 1.2, 1.45, '#ff8a2a'], [16, 1.1, 1.3, '#ff8a2a'], [0, 0.85, 1.0, '#ffe08a'], [-4, 0.5, 0.6, '#ffffff']] as [number, number, number, string][]) {
    const w = 80 * sx * S * 0.8, h = 140 * sy * S * 0.8;
    x.drawImage(tinted(col), bx + dx * S * 0.8 - w / 2, by - h * 0.95, w, h);
  }
  x.globalCompositeOperation = 'source-over';
  const icon = await load(iconSvg());
  x.drawImage(icon, 560, 24, 512, 512);
  x.drawImage(icon, 1110, 60, 144, 144);
  x.drawImage(icon, 1110, 240, 48, 48);
  // the camp tent, day and night, at 2.5x
  for (const [i, night] of [[0, false], [1, true]] as [number, boolean][]) {
    const t = await load('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="340" viewBox="0 0 256 136">' + campTentSvg(128, 124, 160, night, 't' + i) + '</svg>');
    x.drawImage(t, 20 + i * 640, 550, 640, 340);
  }
  return c.toDataURL('image/png');
};`;
app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_fire-entry.ts');
    fs.writeFileSync(src, entry);
    await esbuild.build({ entryPoints: [src], bundle: true, format: 'iife', outfile: path.join(tmp, 'p.js'), logLevel: 'error' });
    fs.rmSync(src);
    fs.writeFileSync(path.join(tmp, 'i.html'), '<!doctype html><body><script src="p.js"></script></body>');
    const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
    await win.loadFile(path.join(tmp, 'i.html'));
    const data = await win.webContents.executeJavaScript('make()');
    fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
    console.log('wrote', out);
  } catch (e) { console.error(e); process.exitCode = 1; }
  fs.rmSync(tmp, { recursive: true, force: true });
  app.exit(process.exitCode || 0);
});
