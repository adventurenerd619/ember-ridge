// Dev helper: renders the Sasquatch rig parts stacked into one PNG so the art can be checked.
// Usage: npx electron scripts/preview-sasquatch.cjs [out.png]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const out = path.resolve(process.argv[2] || 'sasquatch-preview.png');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sq-'));
const entry = `
import * as S from '../src/renderer/art/sasquatch';
(window as any).make = async () => {
  const load = (svg: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = S.SQ_W * 5; c.height = S.SQ_H; const x = c.getContext('2d')!;
  x.fillStyle = '#25304f'; x.fillRect(0, 0, c.width, c.height);
  const poses: [string, string][] = [['open', 'smile'], ['happy', 'open'], ['closed', 'smile'], ['wide', 'o']];
  for (let k = 0; k < poses.length; k++) {
    const parts = [S.sqLog(), S.sqBody(), S.sqArmR(), S.sqHead(), S.sqEyes(poses[k][0] as any), S.sqMouth(poses[k][1] as any), S.sqArmL()];
    for (const p of parts) x.drawImage(await load(p), k * S.SQ_W, 0);
  }
  // fifth panel: the cheer pose (arms rotated around their shoulder pivots, as the renderer does)
  const rot = async (svg: string, pv: { x: number; y: number }, a: number) => { x.save(); x.translate(4 * S.SQ_W + pv.x, pv.y); x.rotate(a); x.drawImage(await load(svg), -pv.x, -pv.y); x.restore(); };
  x.drawImage(await load(S.sqLog()), 4 * S.SQ_W, 0); x.drawImage(await load(S.sqBody()), 4 * S.SQ_W, 0);
  await rot(S.sqArmR(), S.SQ_PIVOT.shoulderR, -2.6);
  for (const p of [S.sqHead(), S.sqEyes('happy'), S.sqMouth('open')]) x.drawImage(await load(p), 4 * S.SQ_W, 0);
  await rot(S.sqArmL(), S.SQ_PIVOT.shoulderL, 0.55);
  return c.toDataURL('image/png');
};`;
app.whenReady().then(async () => {
  try {
    const src = path.join(__dirname, '_sq-entry.ts');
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
