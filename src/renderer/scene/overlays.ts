import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { L } from '../layout';
import { tween, ease } from '../tween';
import { textStyle } from './symbols';
import { TEX } from '../art/textures';

/**
 * Banners on a wooden plank: feature intros ("press SPIN to start") and totals.
 * A dim layer sits behind them so the plank reads over busy reels.
 */
export class Overlays extends Container {
  dim = new Graphics();
  constructor() {
    super();
    this.addChild(this.dim);
    this.dim.alpha = 0;
    this.relayout();
  }
  relayout() { this.dim.clear().rect(0, 0, L.w, L.h).fill(0x05080a); }

  /** Shows a banner; returns a function that removes it. */
  banner(title: string, lines: string[], opts: { prompt?: string; titleColor?: string; width?: number } = {}) {
    const c = new Container();
    const W = Math.min(L.w - 80, opts.width ?? 980);
    const glow = new Sprite(TEX.glow);
    glow.anchor.set(0.5); glow.tint = 0xff7a2a; glow.blendMode = 'add'; glow.scale.set(W / 120, 3); glow.alpha = 0.35;
    const t = new Text({ text: title, style: textStyle(84, opts.titleColor ?? '#ffd27a', 10) });
    t.anchor.set(0.5);
    const body = lines.map((s, i) => {
      const x = new Text({ text: s, style: textStyle(i === 0 && lines.length > 1 ? 64 : 40, '#fff1d6', 6) });
      x.anchor.set(0.5);
      return x;
    });
    const prompt = opts.prompt ? new Text({ text: opts.prompt, style: textStyle(32, '#ffb347', 5) }) : null;
    prompt?.anchor.set(0.5);
    let y = 0;
    const items: Text[] = [t, ...body, ...(prompt ? [prompt] : [])];
    const heights = items.map((x) => x.height + 14);
    const H = heights.reduce((a, b) => a + b, 0) + 70;
    y = -H / 2 + 40;
    items.forEach((x, i) => { x.y = y + heights[i] / 2; y += heights[i]; });
    const plank = new Graphics()
      .roundRect(-W / 2, -H / 2, W, H, 26).fill({ color: 0x3e2312 })
      .roundRect(-W / 2 + 10, -H / 2 + 10, W - 20, H - 20, 20).stroke({ width: 3, color: 0xc98a50, alpha: 0.7 })
      .roundRect(-W / 2, -H / 2, W, H, 26).stroke({ width: 6, color: 0x1a0d05 });
    for (let k = 1; k < 5; k++) plank.moveTo(-W / 2 + 14, -H / 2 + (H * k) / 5).lineTo(W / 2 - 14, -H / 2 + (H * k) / 5).stroke({ width: 2, color: 0x1a0d05, alpha: 0.35 });
    c.addChild(glow, plank, ...items);
    c.position.set(L.cx, L.cy);
    c.scale.set(0.6); c.alpha = 0;
    this.addChild(c);
    void tween(this.dim, { alpha: 0.45 }, 250);
    void tween(c, { alpha: 1, 'scale.x': 1, 'scale.y': 1 }, 380, ease.outBack);
    let pt = 0;
    const pulse = (dt: number) => { pt += dt; if (prompt) prompt.alpha = 0.6 + Math.sin(pt / 260) * 0.4; };
    const tick = { fn: pulse };
    (c as any)._tick = tick;
    this.pulses.add(tick.fn);
    return async () => {
      this.pulses.delete(tick.fn);
      void tween(this.dim, { alpha: 0 }, 250);
      await tween(c, { alpha: 0, 'scale.x': 0.9, 'scale.y': 0.9 }, 220);
      c.destroy({ children: true });
    };
  }
  pulses = new Set<(dt: number) => void>();
  update(dt: number) { for (const p of this.pulses) p(dt); }
}
