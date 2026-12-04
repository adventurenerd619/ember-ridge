import { Container, Sprite, Text } from 'pixi.js';
import { TEX } from '../art/textures';
import { L, REELS_W, REELS_H } from '../layout';
import { tween, wait, ease, every } from '../tween';
import { textStyle, fmt, CELL_W, CELL_H } from './symbols';

/**
 * Night-Sky Free Spins presentation: the spin counter and running total under the reels,
 * and the Shooting Star that streaks over the reels and drops Wild Multipliers.
 */
export class FreeSpinsView extends Container {
  counter = new Text({ text: '', style: textStyle(36, '#cfe8ff', 6) });
  total = new Text({ text: '', style: textStyle(36, '#ffe3a8', 6) });
  stars = new Container();
  constructor() {
    super();
    this.counter.anchor.set(1, 0.5);
    this.total.anchor.set(0, 0.5);
    this.addChild(this.counter, this.total, this.stars);
    this.visible = false;
    this.relayout();
  }
  relayout() {
    this.counter.position.set(L.reelX + REELS_W / 2 - 24, L.reelY + REELS_H + 62);
    this.total.position.set(L.reelX + REELS_W / 2 + 24, L.reelY + REELS_H + 62);
  }
  set(spin: number, awarded: number, total: number) {
    // before the first spin: how many there are; then which one this is
    this.counter.text = spin === 0 ? `${awarded} FREE SPINS` : `FREE SPIN ${spin} OF ${awarded}`;
    this.total.text = `TOTAL ${fmt(total)}`;
  }
  /** The +5 flash on a retrigger. */
  async bump() {
    this.counter.style.fill = '#ffe066';
    this.counter.scale.set(1.35);
    await tween(this.counter, { 'scale.x': 1, 'scale.y': 1 }, 500, ease.outBack);
    this.counter.style.fill = '#cfe8ff';
  }

  /**
   * A Shooting Star crosses the sky over the reels. As it passes each target cell, a spark
   * falls into the cell and `onDrop(i)` turns it into a Wild Multiplier.
   */
  async shootingStar(cells: [number, number, number][], fast: boolean, onDrop: (i: number) => void) {
    const head = new Sprite(TEX.streak);
    head.anchor.set(1, 0.5);
    const glow = new Sprite(TEX.glow);
    glow.anchor.set(0.5); glow.scale.set(0.6); glow.blendMode = 'add'; glow.tint = 0xfff0c0;
    this.stars.addChild(head, glow);
    const y0 = L.reelY - 90, y1 = L.reelY - 10;
    const x0 = L.reelX - 300, x1 = L.reelX + REELS_W + 300;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    head.rotation = ang;
    const ms = fast ? 650 : 1300;
    // cells in the order the star passes over them
    const order = cells.map((c, i) => ({ i, x: L.reelX + c[0] * CELL_W + CELL_W / 2 })).sort((a, b) => a.x - b.x);
    let next = 0;
    const drops: Promise<void>[] = [];
    await every((_dt, t) => {
      const k = Math.min(1, t / ms);
      const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      head.position.set(x, y);
      glow.position.set(x, y);
      glow.alpha = 0.7 + Math.sin(t / 40) * 0.2;
      // a trail of fine sparkles
      if (Math.random() < 0.5) {
        const sp = new Sprite(TEX.sparkle);
        sp.anchor.set(0.5); sp.scale.set(0.12 + Math.random() * 0.12); sp.blendMode = 'add'; sp.position.set(x, y);
        this.stars.addChild(sp);
        void tween(sp, { alpha: 0, y: y + 20 + Math.random() * 30 }, 500 + Math.random() * 300).then(() => sp.destroy());
      }
      while (next < order.length && x >= order[next].x) {
        const { i } = order[next++];
        const [r, row] = cells[i];
        const tx = L.reelX + r * CELL_W + CELL_W / 2, ty = L.reelY + row * CELL_H + CELL_H / 2;
        const spark = new Sprite(TEX.glow);
        spark.anchor.set(0.5); spark.scale.set(0.35); spark.tint = 0xfff6c0; spark.blendMode = 'add'; spark.position.set(x, y);
        this.stars.addChild(spark);
        drops.push(tween(spark, { x: tx, y: ty }, fast ? 180 : 360, ease.inQuad).then(async () => {
          onDrop(i);
          await tween(spark, { 'scale.x': 1.6, 'scale.y': 1.6, alpha: 0 }, 300);
          spark.destroy();
        }));
      }
      return k < 1;
    }, ms + 50);
    head.destroy(); glow.destroy();
    await Promise.all(drops);
    await wait(fast ? 80 : 200);
  }
}
