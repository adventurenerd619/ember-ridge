/**
 * Screen layouts. The game is designed on a fixed stage that is scaled to fit the window:
 *   landscape 1920x1080 (desktop, phones held sideways)
 *   portrait  1080 x 1920..2400 (phones held upright; the height follows the phone's shape)
 * Everything positioned in stage coordinates reads it from here.
 */
import { CELL_W, CELL_H } from './scene/symbols';

export type Orientation = 'landscape' | 'portrait';

export interface Layout {
  orientation: Orientation;
  w: number; h: number;
  /** centre for overlays (titles, celebrations) */
  cx: number; cy: number;
  /** top-left of the 5x3 reel window */
  reelX: number; reelY: number;
  /** background art (1920x1080): scale and offset */
  bg: { s: number; x: number; y: number };
  /** logo centre and scale */
  logo: { x: number; y: number; s: number };
  /** campfire base: bottom centre and scale */
  fire: { x: number; y: number; s: number };
  /** the Sasquatch: middle of the ground under his log, and scale */
  mascot: { x: number; y: number; s: number };
  /** Trail Map: the map (top-left and scale) and the trail sign (centre) */
  map: { x: number; y: number; s: number };
  sign: { x: number; y: number; s: number };
}

export const REELS_W = CELL_W * 5;
export const REELS_H = CELL_H * 3;

export const L: Layout = landscape();

function landscape(): Layout {
  return {
    orientation: 'landscape', w: 1920, h: 1080, cx: 960, cy: 520,
    reelX: (1920 - REELS_W) / 2, reelY: 248,
    bg: { s: 1, x: 0, y: 0 },
    logo: { x: 960, y: 74, s: 0.64 },
    fire: { x: 1600, y: 848, s: 0.82 },
    mascot: { x: 224, y: 856, s: 0.78 },
    map: { x: 225, y: 214, s: 0.83 },
    sign: { x: 1514, y: 520, s: 1 },
  };
}

function portrait(h: number): Layout {
  const s = Math.max(1080 / 1920, h / 1080);
  return {
    orientation: 'portrait', w: 1080, h, cx: 540, cy: 400 + REELS_H / 2,
    reelX: (1080 - REELS_W) / 2, reelY: 400,
    bg: { s, x: (1080 - 1920 * s) / 2 + 180, y: h - 1080 * s },
    logo: { x: 540, y: 128, s: 1.0 },
    fire: { x: 800, y: Math.min(h - 480, 1500), s: 0.95 },
    mascot: { x: 290, y: Math.min(h - 480, 1500) + 30, s: 0.6 },
    map: { x: 20, y: 372, s: 0.8 },
    sign: { x: 540, y: 1260, s: 1.05 },
  };
}

/** Portrait when the window is clearly taller than wide (phones held upright). */
export const preferredOrientation = (w: number, h: number): Orientation => (h > w * 1.15 ? 'portrait' : 'landscape');
/** Portrait stage height: follows the phone's shape between 16:9 and 20:9. */
export const portraitHeight = (w: number, h: number) => Math.round(Math.max(1920, Math.min(2400, (1080 * h) / w)));

export function setLayout(o: Orientation, w: number, h: number) {
  Object.assign(L, o === 'portrait' ? portrait(portraitHeight(w, h)) : landscape());
}
