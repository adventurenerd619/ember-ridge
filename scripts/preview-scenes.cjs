// Dev helper: renders the dusk and night scenes (half size) into one PNG so the art can be checked.
// Usage: npx electron scripts/preview-scenes.cjs [out.png]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const out = path.resolve(process.argv[2] || 'scenes-preview.png');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'scn-'));
const entry = `
import { sceneSvg } from '../src/renderer/art/svg';
(window as any).make = async () => {
  const load = (svg: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = 960; c.height = 1080; const x = c.getContext('2d')!;
  x.drawImage(await load(sceneSvg(false)), 0, 0, 960, 540);
  x.drawImage(await load(sceneSvg(true)), 0, 540, 960, 540);
  return c.toDataURL('image/png');
};`;
app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_scn-entry.ts');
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
