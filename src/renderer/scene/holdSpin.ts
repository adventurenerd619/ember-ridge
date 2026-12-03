import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { SymbolView, CELL_W, CELL_H, textStyle, fmt, money, SPRITE_SCALE, JACKPOT_COLOR } from './symbols';
import { L, REELS_W, REELS_H } from '../layout';
import { tween, wait, ease, every, type Skipper } from '../tween';
import { REELS, ROWS, SYM, HOLD_SPIN } from '../../config/math';
import type { Coin, CoinGrid, HoldRespin } from '../../engine/game';
import { TEX } from '../art/textures';

/** whole credits while counting */
const roundCredit = (v: number) => Math.round(v / money.denom) * money.denom;
const cx = (reel: number) => reel * CELL_W + CELL_W / 2;
const cy = (row: number) => row * CELL_H + CELL_H / 2;

/** An empty spot while it respins: coins and sparks stream past, clipped to the spot. */
class Spinner extends Container {
  a = new Sprite(TEX.sym12);
  b = new Sprite(TEX.ember);
  offset = Math.random() * CELL_H;
  private m = new Graphics();
  constructor() {
    super();
    this.m.rect(-CELL_W / 2 + 8, -CELL_H / 2 + 8, CELL_W - 16, CELL_H - 16).fill(0xffffff);
    this.addChild(this.m);
    for (const s of [this.a, this.b]) { s.anchor.set(0.5); s.mask = this.m; this.addChild(s); }
    this.a.scale.set(SPRITE_SCALE * 0.85); this.a.alpha = 0.5;
    this.b.scale.set(2); this.b.blendMode = 'add';
  }
  update(dt: number) {
    this.offset += dt * 2.6;
    if (this.offset > CELL_H * 2) { this.offset -= CELL_H * 2; this.a.visible = Math.random() < 0.45; }
    this.a.y = this.offset - CELL_H;
    this.b.y = ((this.offset + CELL_H) % (CELL_H * 2)) - CELL_H;
    this.a.scale.y = SPRITE_SCALE * 0.85 * 1.15;
  }
}

/**
 * Campfire Hold & Spin: the 15 spots over the reel window, locked coins, the respin counter
 * (three flames under the reels) and the coin-by-coin tally at the end.
 */
export class HoldSpinView extends Container {
  tiles: Graphics[][] = [];
  coins: (SymbolView | null)[][] = [];
  spinners: (Spinner | null)[][] = [];
  counter = new Container();
  flames: Sprite[] = [];
  counterLabel = new Text({ text: 'RESPINS', style: textStyle(30, '#ffd27a', 5) });
  total = new Text({ text: '', style: textStyle(46, '#ffe3a8', 7) });
  totalLabel = new Text({ text: 'CAMPFIRE TOTAL', style: textStyle(30, '#ffb347', 5) });
  fx = new Container();
  private t = 0;
  constructor() {
    super();
    for (let r = 0; r < REELS; r++) {
      this.tiles.push([]); this.coins.push([null, null, null]); this.spinners.push([null, null, null]);
      for (let row = 0; row < ROWS; row++) {
        const g = new Graphics();
        g.position.set(cx(r), cy(row));
        this.tiles[r].push(g);
        this.addChild(g);
      }
    }
    // respin counter: three flames that go out one by one
    this.counterLabel.anchor.set(1, 0.5);
    this.counterLabel.x = -30;
    this.counter.addChild(this.counterLabel);
    for (let i = 0; i < HOLD_SPIN.respins; i++) {
      const f = new Sprite(TEX.flame);
      f.anchor.set(0.5, 0.9); f.scale.set(0.42); f.x = 10 + i * 52; f.y = 18; f.blendMode = 'add';
      this.flames.push(f);
      this.counter.addChild(f);
    }
    this.total.anchor.set(0, 0.5); this.totalLabel.anchor.set(1, 0.5);
    this.addChild(this.fx, this.counter, this.totalLabel, this.total);
    this.visible = false;
    this.relayout();
  }
  relayout() {
    this.position.set(L.reelX, L.reelY);
    this.counter.position.set(REELS_W / 2 + 30, REELS_H + 62);
    this.totalLabel.position.set(REELS_W / 2 - 8, REELS_H + 62);
    this.total.position.set(REELS_W / 2 + 8, REELS_H + 60);
  }

  private drawTile(r: number, row: number, lit: boolean) {
    const g = this.tiles[r][row];
    g.clear()
      .roundRect(-CELL_W / 2 + 6, -CELL_H / 2 + 6, CELL_W - 12, CELL_H - 12, 16)
      .fill({ color: lit ? 0x3a1a08 : 0x0d0907, alpha: lit ? 0.9 : 0.82 })
      .stroke({ width: 3, color: lit ? 0xff9a3a : 0x5a3a24, alpha: lit ? 0.9 : 0.6 });
  }

  update(dt: number) {
    if (!this.visible) return;
    this.t += dt;
    for (const col of this.spinners) for (const s of col) s?.update(dt);
    for (const col of this.coins) for (const v of col) if (v) { v.aura.alpha = 0.55 + Math.sin(this.t / 260 + v.x) * 0.25; }
    this.flames.forEach((f, i) => { if (f.alpha > 0.5) f.scale.y = 0.42 * (1 + Math.sin(this.t / 90 + i * 2) * 0.08); });
  }

  /** The base reels clear away and the starting coins stay where they landed. */
  async enter(start: CoinGrid, fast: boolean) {
    this.visible = true;
    this.alpha = 1;
    this.total.text = ''; this.totalLabel.visible = false; this.total.visible = false;
    this.counter.visible = true;
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      const c = start[r][row];
      this.drawTile(r, row, !!c);
      this.tiles[r][row].alpha = 0;
      void tween(this.tiles[r][row], { alpha: 1 }, fast ? 150 : 450, ease.outQuad, (r + row) * (fast ? 10 : 40));
      if (c) this.placeCoin(r, row, c);
    }
    this.setLeft(HOLD_SPIN.respins, false);
    await wait(fast ? 200 : 600);
  }

  private placeCoin(r: number, row: number, c: Coin) {
    const v = new SymbolView(SYM.COIN);
    v.set(SYM.COIN, c);
    v.position.set(cx(r), cy(row));
    this.coins[r][row] = v;
    this.addChildAt(v, this.children.indexOf(this.fx));
    return v;
  }

  /** Respin counter: lit flames = respins left; `reset` flares them back up. */
  setLeft(n: number, reset: boolean) {
    this.flames.forEach((f, i) => {
      const on = i < n;
      if (reset && on) { f.alpha = 1; f.scale.set(0.7); void tween(f, { 'scale.x': 0.42, 'scale.y': 0.42 }, 400, ease.outBack); }
      else void tween(f, { alpha: on ? 1 : 0.12 }, 250);
      f.tint = on ? 0xffa040 : 0x553322;
    });
  }

  /** One respin: empty spots stream, then stop left to right; landed coins drop in and lock. */
  async respin(step: HoldRespin, fast: boolean, onLand: (r: number, row: number, c: Coin) => void, onStop: () => void) {
    const empties: [number, number][] = [];
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) if (!this.coins[r][row]) empties.push([r, row]);
    for (const [r, row] of empties) {
      const s = new Spinner();
      s.position.set(cx(r), cy(row));
      this.spinners[r][row] = s;
      this.addChildAt(s, this.children.indexOf(this.fx));
    }
    await wait(fast ? 220 : 520);
    const landed = new Map(step.landed.map(([r, row, c]) => [`${r},${row}`, c] as const));
    for (let r = 0; r < REELS; r++) {
      const col = empties.filter(([rr]) => rr === r);
      if (!col.length) continue;
      for (const [rr, row] of col) {
        this.spinners[rr][row]!.destroy({ children: true });
        this.spinners[rr][row] = null;
        const c = landed.get(`${rr},${row}`);
        if (c) {
          this.drawTile(rr, row, true);
          const v = this.placeCoin(rr, row, c);
          v.y -= 50;
          void tween(v, { y: cy(row) }, fast ? 140 : 260, ease.outBack);
          this.flash(rr, row, 0xff8a2a);
          onLand(rr, row, c);
        }
      }
      onStop();
      await wait(fast ? 70 : 170);
    }
    await wait(fast ? 120 : 320);
  }

  /** Sasquatch Stomp: the shaken-loose coins fall from above the grid into their spots, one after another. */
  async stompDrop(cells: [number, number, Coin][], fast: boolean, onLand: () => void) {
    for (const [r, row, c] of cells) {
      this.drawTile(r, row, true);
      const v = this.placeCoin(r, row, c);
      v.y = -CELL_H;
      v.rotation = (Math.random() - 0.5) * 1.2;
      void tween(v, { rotation: 0 }, fast ? 200 : 420, ease.outQuad);
      await tween(v, { y: cy(row) }, fast ? 220 : 420, ease.outBounce);
      this.flash(r, row, 0xffb347, true);
      onLand();
      await wait(fast ? 40 : 120);
    }
  }

  /** A ring of light and sparks at a spot. */
  flash(r: number, row: number, tint: number, big = false) {
    const ring = new Sprite(TEX.glow);
    ring.anchor.set(0.5); ring.position.set(cx(r), cy(row)); ring.tint = tint; ring.blendMode = 'add'; ring.scale.set(0.5);
    this.fx.addChild(ring);
    void tween(ring, { 'scale.x': big ? 3.4 : 2, 'scale.y': big ? 3.4 : 2, alpha: 0 }, big ? 900 : 550, ease.outQuad).then(() => ring.destroy());
    for (let i = 0; i < (big ? 18 : 8); i++) {
      const sp = new Sprite(TEX.ember);
      const a = Math.random() * Math.PI * 2, d = (big ? 120 : 70) + Math.random() * 50;
      sp.anchor.set(0.5); sp.position.set(cx(r), cy(row)); sp.blendMode = 'add'; sp.scale.set(0.6 + Math.random() * 0.6);
      this.fx.addChild(sp);
      void tween(sp, { x: cx(r) + Math.cos(a) * d, y: cy(row) + Math.sin(a) * d, alpha: 0 }, 600 + Math.random() * 300, ease.outQuad).then(() => sp.destroy());
    }
  }

  /**
   * The tally: coins are counted one at a time, reel by reel, into the campfire total.
   * onAdd(amount so far, coin) runs as each coin is added (the HUD and sounds follow it).
   */
  async tally(final: CoinGrid, bet: number, sk: Skipper, onAdd: (sofar: number, c: Coin, r: number, row: number) => void) {
    this.counter.visible = false;
    this.totalLabel.visible = true; this.total.visible = true;
    this.total.text = fmt(0);
    let sum = 0;
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      const c = final[r][row];
      const v = this.coins[r][row];
      if (!c || !v) continue;
      const fast = sk.skipped;
      const from = sum;
      sum += c.value * bet;
      onAdd(sum, c, r, row);
      // the coin lifts and glows, a spark flies to the total, the total counts up
      v.setGlow(true, c.jackpot ? 0xffffff : 0xffb347);
      void tween(v, { 'scale.x': 1.22, 'scale.y': 1.22 }, 120).then(() => tween(v, { 'scale.x': 1, 'scale.y': 1 }, 260, ease.outBack));
      if (!fast) {
        const sp = new Sprite(TEX.ember);
        sp.anchor.set(0.5); sp.scale.set(2.2); sp.blendMode = 'add'; sp.position.set(cx(r), cy(row));
        this.fx.addChild(sp);
        void tween(sp, { x: this.total.x, y: this.total.y, alpha: 0.2 }, 320, ease.inQuad).then(() => sp.destroy());
      }
      if (c.jackpot) this.flash(r, row, parseInt(JACKPOT_COLOR[c.jackpot].slice(1), 16), true);
      const ms = fast ? 40 : c.jackpot ? 900 : 360;
      const t0 = performance.now();
      await every(() => {
        const k = Math.min(1, (performance.now() - t0) / (ms * 0.8));
        this.total.text = fmt(roundCredit(from + (sum - from) * k));
        return k < 1 && !sk.skipped;
      }, ms);
      this.total.text = fmt(sum);
      this.total.scale.set(1.12);
      void tween(this.total, { "scale.x": 1, "scale.y": 1 }, 200);
      v.setGlow(false);
      await sk.wait(ms * 0.2);
    }
    this.total.text = fmt(sum);
    return sum;
  }

  /** The GRAND: every coin lights at once and the total jumps. */
  async grand(totalNow: number) {
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      this.flash(r, row, 0xffe066, true);
      this.coins[r][row]?.setGlow(true, 0xffe066);
    }
    this.total.text = fmt(totalNow);
    this.total.style.fill = '#ffe066';
    await wait(300);
  }

  async exit(fast: boolean) {
    await tween(this, { alpha: 0 }, fast ? 150 : 450);
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      this.coins[r][row]?.destroy({ children: true }); this.coins[r][row] = null;
      this.spinners[r][row]?.destroy({ children: true }); this.spinners[r][row] = null;
    }
    this.total.style.fill = '#ffe3a8';
    this.visible = false;
  }
}
