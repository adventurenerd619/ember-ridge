import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { SymbolView, CELL_W, CELL_H, textStyle, SPRITE_SCALE, AURA_TINT } from './symbols';
import { L, REELS_W, REELS_H } from '../layout';
import { tween, wait, ease, every } from '../tween';
import { REELS, ROWS, PAYLINES, SYM } from '../../config/math';
import type { Board, CoinGrid, LineWin } from '../../engine/game';
import { TEX } from '../art/textures';

const LINE_COLORS = [0xffb347, 0x9be38a, 0x7fd0ff, 0xff8ae0, 0xffe066, 0xff7a4a, 0x6ee0c8, 0xd9a0ff, 0xf5f0c0, 0x8ab4ff];
const cx = (reel: number) => reel * CELL_W + CELL_W / 2;
const cy = (row: number) => row * CELL_H + CELL_H / 2;

/** One reel column: three row views, plus a scrolling strip shown while spinning. */
class Reel extends Container {
  views: SymbolView[] = [];
  spinViews: SymbolView[] = [];
  spinning = false;
  speed = 0;
  maxSpeed = 4.4;
  offset = 0;
  constructor(public index: number, private randomSym: () => number) {
    super();
    for (let r = 0; r < ROWS; r++) {
      const v = new SymbolView(randomSym());
      v.position.set(CELL_W / 2, cy(r));
      this.views.push(v);
      this.addChild(v);
    }
    for (let i = 0; i < ROWS + 1; i++) {
      const v = new SymbolView(randomSym());
      v.visible = false;
      v.x = CELL_W / 2;
      this.spinViews.push(v);
      this.addChild(v);
    }
  }
  setBoard(col: number[], coins?: (any | null)[]) {
    col.forEach((s, r) => {
      const v = this.views[r];
      v.set(s, coins?.[r] ?? null);
      v.position.set(CELL_W / 2, cy(r)); v.scale.set(1); v.alpha = 1; v.visible = true;
    });
  }
  startSpin() {
    this.spinning = true;
    this.speed = 0;
    this.offset = 0;
    this.maxSpeed = 4.4;
    for (const v of this.views) v.visible = false;
    this.spinViews.forEach((v, i) => { v.visible = true; v.alpha = 0.92; v.set(this.randomSym()); v.y = cy(i - 1); });
  }
  update(dt: number) {
    if (!this.spinning) return;
    // speed up towards maxSpeed; an anticipating reel eases down to a slow crawl instead
    if (this.speed < this.maxSpeed) this.speed = Math.min(this.maxSpeed, this.speed + dt * 0.02);
    else this.speed += (this.maxSpeed - this.speed) * Math.min(1, dt * 0.003);
    this.offset += this.speed * dt;
    while (this.offset >= CELL_H) {
      this.offset -= CELL_H;
      const last = this.spinViews.pop()!;
      last.set(this.randomSym());
      this.spinViews.unshift(last);
    }
    // a little vertical stretch reads as motion blur
    this.spinViews.forEach((v, i) => { v.y = cy(i - 1) + this.offset; v.scale.y = 1 + Math.min(0.12, this.speed * 0.03); });
  }
  /** Lands the column: overshoots, then settles back with a bounce. */
  async stop(col: number[], coins: (any | null)[], fast: boolean) {
    this.spinning = false;
    for (const v of this.spinViews) v.visible = false;
    this.setBoard(col, coins);
    const drop = fast ? 34 : 56;
    for (const v of this.views) v.y -= drop;
    await Promise.all(this.views.map((v, r) => tween(v, { y: cy(r) + (fast ? 8 : 16) }, fast ? 70 : 110, ease.inQuad)));
    await Promise.all(this.views.map((v, r) => tween(v, { y: cy(r) }, fast ? 120 : 220, ease.outBack)));
  }
}

export class Reels extends Container {
  reels: Reel[] = [];
  body = new Container();
  maskG = new Graphics();
  anticLayer = new Container();
  lineLayer = new Graphics();
  labelLayer = new Container();
  /** ring flashes and sparkles when a special symbol lands (not clipped by the reel window) */
  popLayer = new Container();
  board: Board = [];
  /** symbols each reel shows while blurring past: that reel's own strip, so nothing appears where it cannot land */
  randomPool: number[][] = [];
  private t = 0;
  private anticGlows: Sprite[] = [];
  private anticBoxes: Graphics[] = [];
  constructor() {
    super();
    this.addChild(this.body, this.maskG, this.anticLayer, this.popLayer, this.lineLayer, this.labelLayer);
    this.maskG.rect(0, 0, REELS_W, REELS_H).fill(0xffffff);
    this.body.mask = this.maskG;
    for (let r = 0; r < REELS; r++) {
      const reel = new Reel(r, () => { const p = this.randomPool[r]; return p?.[Math.floor(Math.random() * p.length)] ?? SYM.PINECONE; });
      reel.x = r * CELL_W;
      this.reels.push(reel);
      this.body.addChild(reel);
      const gl = new Sprite(TEX.glow);
      gl.anchor.set(0.5); gl.position.set(cx(r), REELS_H / 2); gl.scale.set(1.15, 2.9); gl.tint = 0xff8a2a; gl.blendMode = 'add'; gl.alpha = 0;
      const box = new Graphics().roundRect(r * CELL_W + 4, 4, CELL_W - 8, REELS_H - 8, 14).stroke({ width: 6, color: 0xffb347 });
      box.alpha = 0; this.anticBoxes.push(box); this.anticLayer.addChild(box);
      this.anticGlows.push(gl);
      this.anticLayer.addChild(gl);
    }
    this.relayout();
  }
  relayout() { this.position.set(L.reelX, L.reelY); }
  /** Symbols shown while the reels blur past (from the active strips). */
  setPool(strips: number[][]) { this.randomPool = strips.map((s) => s.slice()); }
  setBoard(b: Board, coins?: CoinGrid) { this.board = b.map((c) => c.slice()); b.forEach((col, r) => this.reels[r].setBoard(col, coins?.[r])); }
  refreshCoins() { for (const r of this.reels) for (const v of [...r.views, ...r.spinViews]) v.refreshCoin(); }
  update(dt: number) {
    this.t += dt;
    for (const r of this.reels) r.update(dt);
    const a = 0.55 + Math.sin(this.t / 240) * 0.3;
    const sc = 1.02 + Math.sin(this.t / 240) * 0.08;
    for (const reel of this.reels) for (const v of [...reel.views, ...reel.spinViews]) if (v.special) { v.aura.alpha = a; v.aura.scale.set(sc); }
  }

  /** A special symbol has just landed: it pops with a ring flash and sparkles. */
  popSpecial(reel: number, row: number) {
    const v = this.view(reel, row);
    if (!v.special) return;
    const tint = AURA_TINT[v.sym];
    const x = cx(reel), y = cy(row);
    const ring = new Sprite(TEX.glow);
    ring.anchor.set(0.5); ring.position.set(x, y); ring.tint = tint; ring.blendMode = 'add'; ring.scale.set(0.5);
    this.popLayer.addChild(ring);
    void tween(ring, { 'scale.x': 2.1, 'scale.y': 2.1, alpha: 0 }, 600, ease.outQuad).then(() => ring.destroy());
    void tween(v, { 'scale.x': 1.22, 'scale.y': 1.22 }, 110, ease.outQuad).then(() => tween(v, { 'scale.x': 1, 'scale.y': 1 }, 320, ease.outBack));
    for (let i = 0; i < 8; i++) {
      const sp = new Sprite(TEX.ember);
      const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.4, dist = 70 + Math.random() * 40;
      sp.anchor.set(0.5); sp.position.set(x, y); sp.blendMode = 'add'; sp.scale.set(0.6 + Math.random() * 0.5);
      this.popLayer.addChild(sp);
      void tween(sp, { x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist, alpha: 0 }, 520 + Math.random() * 200, ease.outQuad).then(() => sp.destroy());
    }
  }

  startSpin() { this.clearWins(); for (const r of this.reels) r.startSpin(); }

  /** A Shooting Star's spark lands: the cell becomes a Wild with its multiplier badge. */
  dropWild(reel: number, row: number, x: number) {
    const v = this.view(reel, row);
    v.set(SYM.WILD);
    v.setMult(x);
    this.board[reel][row] = SYM.WILD;
    const ring = new Sprite(TEX.glow);
    ring.anchor.set(0.5); ring.position.set(cx(reel), cy(row)); ring.tint = 0xfff0c0; ring.blendMode = 'add'; ring.scale.set(0.4);
    this.popLayer.addChild(ring);
    void tween(ring, { 'scale.x': 2.2, 'scale.y': 2.2, alpha: 0 }, 650, ease.outQuad).then(() => ring.destroy());
    v.scale.set(1.4);
    void tween(v, { 'scale.x': 1, 'scale.y': 1 }, 380, ease.outBack);
  }

  /**
   * Stops the reels one by one; onStop(reel) is called as each lands. From `anticipate` on,
   * each remaining reel glows and keeps spinning a while longer before it lands.
   */
  async stopAll(b: Board, coins: CoinGrid, opts: { turbo: boolean; fast: () => boolean; onStop: (reel: number) => void; anticipate?: number; onAnticipate?: (reel: number) => void }) {
    this.board = b.map((c) => c.slice());
    for (let r = 0; r < REELS; r++) {
      const fast = opts.turbo || opts.fast();
      const antic = opts.anticipate !== undefined && opts.anticipate >= 0 && r >= opts.anticipate && !opts.fast();
      if (antic) {
        opts.onAnticipate?.(r);
        const gl = this.anticGlows[r];
        this.reels[r].maxSpeed = 0.9; // the suspense: this reel slows right down before it lands
        const box = this.anticBoxes[r];
        await every((_dt, t) => { const k = Math.min(1, t / 200); gl.alpha = (0.32 + Math.sin(t / 90) * 0.12) * k; box.alpha = (0.75 + Math.sin(t / 90) * 0.25) * k; return !opts.fast(); }, opts.turbo ? 900 : 1900);
        void tween(gl, { alpha: 0 }, 300); void tween(box, { alpha: 0 }, 300);
      }
      const p = this.reels[r].stop(b[r], coins[r], fast).then(() => { for (let row = 0; row < ROWS; row++) this.popSpecial(r, row); });
      opts.onStop(r);
      if (r < REELS - 1) await wait(fast ? 60 : 170); else await p;
    }
    for (const gl of this.anticGlows) gl.alpha = 0;
    for (const b of this.anticBoxes) b.alpha = 0;
  }

  view(reel: number, row: number) { return this.reels[reel].views[row]; }

  // ---------------- wins ----------------
  clearWins() {
    this.lineLayer.clear();
    this.labelLayer.removeChildren().forEach((c) => c.destroy());
    for (const r of this.reels) for (const v of r.views) { v.setGlow(false); v.alpha = 1; }
  }
  /** Draws one payline and lights its winning cells. */
  showLine(w: LineWin, label: string) {
    this.clearWins();
    const color = LINE_COLORS[w.line % LINE_COLORS.length];
    const rows = PAYLINES[w.line];
    const pts = rows.map((row, reel) => [cx(reel), cy(row)]);
    const path = () => {
      this.lineLayer.moveTo(-14, pts[0][1]);
      for (const [x, y] of pts) this.lineLayer.lineTo(x, y);
      this.lineLayer.lineTo(REELS_W + 14, pts[4][1]);
    };
    path(); this.lineLayer.stroke({ width: 13, color: 0x120a04, alpha: 0.6, join: 'round' });
    path(); this.lineLayer.stroke({ width: 6, color, alpha: 0.95, join: 'round' });
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) { const v = this.view(r, row); if (!v.special) v.alpha = 0.42; }
    for (const [reel, row] of w.cells) {
      const v = this.view(reel, row);
      v.alpha = 1;
      v.setGlow(true);
      this.lineLayer.roundRect(reel * CELL_W + 7, row * CELL_H + 7, CELL_W - 14, CELL_H - 14, 16).stroke({ width: 5, color, alpha: 0.95 });
    }
    const [lx, ly] = pts[w.count - 1];
    const t = new Text({ text: label, style: textStyle(34, '#ffe3a8') });
    t.anchor.set(0.5);
    const px = Math.min(REELS_W - 70, Math.max(70, lx)), py = ly + (ly > REELS_H - 100 ? -62 : 62);
    t.position.set(px, py);
    const pill = new Graphics().roundRect(px - t.width / 2 - 16, py - 24, t.width + 32, 48, 24).fill({ color: 0x120a04, alpha: 0.82 }).stroke({ width: 3, color, alpha: 0.95 });
    this.labelLayer.addChild(pill, t);
    void pulse(w.cells.map(([r, row]) => this.view(r, row)));
  }
  /** Lights every winning cell at once. */
  showAll(lines: LineWin[]) {
    this.clearWins();
    const set = new Set<string>();
    for (const w of lines) for (const [r, row] of w.cells) set.add(`${r},${row}`);
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      const v = this.view(r, row);
      if (set.has(`${r},${row}`)) v.setGlow(true); else if (!v.special) v.alpha = 0.55;
    }
  }
}

/** Gentle pulse on winning symbols. */
async function pulse(views: SymbolView[]) {
  await every((_dt, t) => {
    const s = 1 + Math.sin(t / 90) * 0.05;
    for (const v of views) if (!v.destroyed) v.sprite.scale.set(SPRITE_SCALE * s);
  }, 700);
  for (const v of views) if (!v.destroyed) v.sprite.scale.set(SPRITE_SCALE);
}
