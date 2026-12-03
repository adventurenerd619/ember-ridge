// Dev helper: renders all 13 reel symbols on the reel background into one PNG so the art can be checked.
// Usage: npx electron scripts/preview-symbols.cjs [out.png]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const out = path.resolve(process.argv[2] || 'symbols-preview.png');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sym-'));
const entry = `
import { SYMBOL_SVGS } from '../src/renderer/art/symbols';
(window as any).make = async () => {
  const load = (svg: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = 7 * 210; c.height = 2 * 210; const x = c.getContext('2d')!;
  x.fillStyle = '#13221c'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < SYMBOL_SVGS.length; i++) x.drawImage(await load(SYMBOL_SVGS[i]()), (i % 7) * 210 + 5, Math.floor(i / 7) * 210 + 5);
  return c.toDataURL('image/png');
};`;
app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_sym-entry.ts');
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
