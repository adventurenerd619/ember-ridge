// Dev helper: renders the Trail Map, its 12 landmarks and the 5 tokens into one PNG so the art can be checked.
// Usage: npx electron scripts/preview-trailmap.cjs [out.png]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const out = path.resolve(process.argv[2] || 'trailmap-preview.png');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sym-'));
const entry = `
import { trailMapSvg, LANDMARK_SVGS, TOKEN_SVGS, MAP_W, MAP_H } from '../src/renderer/art/trailMap';
(window as any).make = async () => {
  const load = (svg: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = MAP_W + 40; c.height = MAP_H + 330; const x = c.getContext('2d')!;
  x.fillStyle = '#1d2a22'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(await load(trailMapSvg()), 20, 20);
  const lm = Object.values(LANDMARK_SVGS);
  for (let i = 0; i < lm.length; i++) x.drawImage(await load(lm[i]()), 20 + i * 108, MAP_H + 40);
  const tk = Object.values(TOKEN_SVGS);
  for (let i = 0; i < tk.length; i++) x.drawImage(await load(tk[i]()), 20 + i * 160, MAP_H + 175);
  return c.toDataURL('image/png');
};`;

app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_map-entry.ts');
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
