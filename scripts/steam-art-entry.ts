// Runs inside a hidden Electron window (see steam-art.cjs): composes Steam library art from the game's own SVG art.
import * as A from '../src/renderer/art/svg';
import * as S from '../src/renderer/art/sasquatch';

const load = (svg: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const i = new Image();
  i.onload = () => resolve(i);
  i.onerror = reject;
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** The burned-wood "EMBER RIDGE" sign with a tagline, on a transparent 1280x720 canvas. */
function logoArtSvg(w = 1280, h = 720) {
  const sign = A.logoSvg(); // 860x210
  const href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sign);
  const sw = w * 0.92, sh = (sw * 210) / 860;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><filter id="sh" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.6"/></filter></defs>
    <g filter="url(#sh)"><image href="${href}" x="${(w - sw) / 2}" y="${h * 0.22}" width="${sw}" height="${sh}"/></g>
    <text x="${w / 2}" y="${h * 0.86}" text-anchor="middle" font-family="${A.DISPLAY_FONT}" font-weight="700" font-size="${h * 0.075}" letter-spacing="${h * 0.02}"
      fill="#ffd27a" stroke="#1a0d05" stroke-width="7" paint-order="stroke">CAMPFIRE SLOTS</text>
  </svg>`;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, fx = 960, fy = 560, zoom = 1) {
  const s = Math.max(w / 1920, h / 1080) * zoom;
  let x = w / 2 - fx * s, y = h / 2 - fy * s;
  x = Math.min(0, Math.max(w - 1920 * s, x));
  y = Math.min(0, Math.max(h - 1080 * s, y));
  ctx.drawImage(img, x, y, 1920 * s, 1080 * s);
}
function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.5) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(5,10,8,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
/** A campfire (stone ring, logs, layered flames and glow) with its base at (x, y). */
function campfire(ctx: CanvasRenderingContext2D, base: HTMLImageElement, flame: HTMLImageElement, x: number, y: number, s: number) {
  const g = ctx.createRadialGradient(x, y - 120 * s, 10, x, y - 120 * s, 340 * s);
  g.addColorStop(0, 'rgba(255,150,60,0.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 400 * s, y - 480 * s, 800 * s, 560 * s);
  ctx.drawImage(base, x - 160 * s, y - 220 * s, 320 * s, 220 * s);
  ctx.globalCompositeOperation = 'lighter';
  for (const [dx, sc, a] of [[-38, 0.9, 0.8], [36, 1.0, 0.8], [-12, 1.45, 0.9], [14, 1.3, 0.9], [0, 0.9, 1]] as const) {
    ctx.globalAlpha = a;
    ctx.drawImage(flame, x + dx * s - 40 * s * sc * 0.9, y - 70 * s - 140 * s * sc, 80 * s * sc * 0.9, 140 * s * sc);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
function embers(ctx: CanvasRenderingContext2D, ember: HTMLImageElement, w: number, h: number, n: number, seed = 1) {
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const z = 10 + r() * 22; ctx.drawImage(ember, r() * w, r() * h, z, z); }
  ctx.globalCompositeOperation = 'source-over';
}

(window as any).makeArt = async () => {
  const [dusk, night, logoImg, base, flame, ember] = await Promise.all([A.sceneSvg(false), A.sceneSvg(true), logoArtSvg(), A.campfireBaseSvg(), A.flameSvg(), A.emberSvg()].map(load));
  const [bear, tent, canoe, wild, moon, map, coin] = await Promise.all([A.bearSymbol(), A.tentSymbol(), A.canoeSymbol(), A.wildSymbol(), A.moonSymbol(), A.mapSymbol(), A.coinSymbol()].map(load));
  // the Sasquatch, stacked from his rig parts (all share one 460x780 canvas)
  const sq = await Promise.all([S.sqLog(), S.sqBody(), S.sqArmR(), S.sqHead(), S.sqEyes('open'), S.sqMouth('smile'), S.sqArmL()].map(load));
  const sasquatch = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => { for (const p of sq) ctx.drawImage(p, x, y, S.SQ_W * s, S.SQ_H * s); };
  const out: Record<string, string> = {};

  { const c = canvas(1280, 720); c.getContext('2d')!.drawImage(logoImg, 0, 0); out.logo = c.toDataURL('image/png'); }

  // hero banner 1920x620 (Steam draws the logo over it, so no text)
  {
    const w = 1920, h = 620, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, dusk, w, h, 960, 600, 1.05);
    vignette(x, w, h, 0.4);
    campfire(x, base, flame, 1480, 600, 1.25);
    sasquatch(x, 60, 30, 0.75);
    x.drawImage(coin, 420, 420, 170, 170); x.drawImage(wild, 600, 410, 190, 190);
    x.drawImage(moon, 1700, 120, 170, 170);
    embers(x, ember, w, h, 40, 7);
    out.hero = c.toDataURL('image/png');
  }

  // wide capsule 920x430: the logo over the starry night
  {
    const w = 920, h = 430, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, night, w, h, 960, 500, 1.1);
    vignette(x, w, h, 0.5);
    campfire(x, base, flame, 120, 440, 0.7);
    x.drawImage(logoImg, 170, 10, 740, 416);
    out.capsuleWide = c.toDataURL('image/png');
  }

  // tall capsule 600x900
  {
    const w = 600, h = 900, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, dusk, w, h, 1000, 600, 1.2);
    vignette(x, w, h, 0.45);
    x.drawImage(logoImg, 0, 10, 600, 338);
    campfire(x, base, flame, 300, 820, 1.1);
    x.drawImage(tent, 20, 560, 170, 170); x.drawImage(map, 410, 560, 170, 170);
    sasquatch(x, 330, 320, 0.62);
    embers(x, ember, w, h, 30, 3);
    out.capsuleTall = c.toDataURL('image/png');
  }

  // square icon 512x512: the app icon (the painted campfire in its brass bezel)
  { const c = canvas(512, 512), x = c.getContext('2d')!; x.drawImage(await load(A.iconSvg()), 0, 0, 512, 512); out.icon = c.toDataURL('image/png'); }
  return out;
};
(window as any).artReady = true;
