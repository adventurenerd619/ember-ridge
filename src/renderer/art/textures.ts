import { Texture } from 'pixi.js';
import * as A from './svg';
import * as M from './trailMap';
import * as SQ from './sasquatch';

async function svgToTexture(svg: string, scale = 1): Promise<Texture> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(img.width * scale);
  canvas.height = Math.ceil(img.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const t = Texture.from(canvas);
  t.source.scaleMode = 'linear';
  return t;
}

export const TEX: Record<string, Texture> = {};
/** resolution factor symbol textures are rendered at (sprites are scaled by 1/RES) */
export const RES = 1.5;
export const FRAME = { w: 1052, h: 600, pad: 36 };

export async function loadTextures(onProgress?: (p: number) => void) {
  const jobs: [string, string, number][] = [
    ...A.SYMBOL_SVGS.map((f, i) => [`sym${i}`, f(), RES] as [string, string, number]),
    ['frame', A.frameSvg(FRAME.w, FRAME.h, FRAME.pad), 1],
    ['dusk', A.sceneSvg(false), 1],
    ['night', A.sceneSvg(true), 1],
    ['frameNight', A.frameSvg(FRAME.w, FRAME.h, FRAME.pad, 5, true), 1],
    ['aurora1', A.auroraSvg(3), 1],
    ['aurora2', A.auroraSvg(8), 1],
    ['streak', A.streakSvg(), 1],
    ['logo', A.logoSvg(), 1.25],
    ['campfire', A.campfireBaseSvg(), 1.25],
    ['flame', A.flameSvg(), 1.5],
    ['glow', A.glowSvg(), 1],
    ['ember', A.emberSvg(), 1.5],
    ['sparkle', A.sparkleSvg(), 1],
    ['ground', A.portraitGroundSvg(), 1],
    ['trailMap', M.trailMapSvg(), 1],
    // the Sasquatch rig (all parts share one 440x520 canvas)
    ['sq_log', SQ.sqLog(), 1.25], ['sq_body', SQ.sqBody(), 1.25], ['sq_head', SQ.sqHead(), 1.25],
    ['sq_armL', SQ.sqArmL(), 1.25], ['sq_armR', SQ.sqArmR(), 1.25],
    ...(['open', 'closed', 'happy', 'wide'] as SQ.SqEyes[]).map((k) => [`sq_eyes_${k}`, SQ.sqEyes(k), 1.25] as [string, string, number]),
    ...(['smile', 'open', 'o'] as SQ.SqMouth[]).map((k) => [`sq_mouth_${k}`, SQ.sqMouth(k), 1.25] as [string, string, number]),
    ...(Object.keys(M.LANDMARK_SVGS) as M.LandmarkKind[]).map((k) => [`lm_${k}`, M.LANDMARK_SVGS[k](), 1.5] as [string, string, number]),
    ...(Object.keys(M.TOKEN_SVGS) as (keyof typeof M.TOKEN_SVGS)[]).map((k) => [`tk_${k}`, M.TOKEN_SVGS[k](), 1.5] as [string, string, number]),
  ];
  let done = 0;
  await Promise.all(jobs.map(async ([k, svg, s]) => {
    TEX[k] = await svgToTexture(svg, s);
    done++;
    onProgress?.(done / jobs.length);
  }));
}
