import { Container, Graphics, Sprite, Text, Rectangle } from 'pixi.js';
import { TEX } from '../art/textures';
import { SPOTS } from '../art/trailMap';
import { L } from '../layout';
import { tween, wait, ease, every } from '../tween';
import { textStyle, fmt, money } from './symbols';
import type { TrailItem, TrailPick } from '../../engine/game';

const LM_SCALE = 0.62;  // landmark textures are 120 px at 1.5x
const TK_SCALE = 0.56;  // token textures are 140 px at 1.5x
const roundCredit = (v: number) => Math.round(v / money.denom) * money.denom;

/** One hiding spot: the landmark, a soft glow when hovered, and the token it reveals. */
class Spot extends Container {
  glow = new Sprite(TEX.glow);
  lm: Sprite;
  token = new Container();
  picked = false;
  ph = Math.random() * 10;
  constructor(public index: number, kind: string, public onPick: (i: number) => void) {
    super();
    this.glow.anchor.set(0.5); this.glow.tint = 0xffd27a; this.glow.blendMode = 'add'; this.glow.scale.set(0.75); this.glow.alpha = 0;
    this.lm = new Sprite(TEX[`lm_${kind}`]);
    this.lm.anchor.set(0.5, 0.62); this.lm.scale.set(LM_SCALE);
    this.addChild(this.glow, this.lm, this.token);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(-62, -70, 124, 124);
    this.on('pointerover', () => { if (!this.picked && this.eventMode === 'static') void tween(this.glow, { alpha: 0.7 }, 150); });
    this.on('pointerout', () => void tween(this.glow, { alpha: 0 }, 200));
    this.on('pointertap', () => { if (!this.picked) this.onPick(this.index); });
  }
}

/**
 * The Trail Map pick bonus: the parchment map of the ridge with 12 hidden spots, and the
 * wooden trail sign with the running total, picks left, the multiplier and Bear Spray.
 */
export class TrailMapView extends Container {
  map = new Sprite(TEX.trailMap);
  mapLayer = new Container();
  spots: Spot[] = [];
  sign = new Container();
  fx = new Container();
  totalText = new Text({ text: '0', style: textStyle(60, '#ffe3a8', 8) });
  picksText = new Text({ text: '', style: textStyle(34, '#fff1d6', 5) });
  multText = new Text({ text: '×1', style: textStyle(34, '#fff1d6', 5) });
  sprayText = new Text({ text: '—', style: textStyle(34, '#fff1d6', 5) });
  hint = new Text({ text: '', style: textStyle(30, '#ffd27a', 5) });
  hintBack = new Graphics();
  /** resolves when the player picks a spot */
  onPick: (i: number) => void = () => {};
  private t = 0;
  private picking = false;
  private hintShown = "";

  constructor() {
    super();
    this.mapLayer.addChild(this.map);
    SPOTS.forEach((s, i) => {
      const sp = new Spot(i, s.kind, (k) => this.onPick(k));
      sp.position.set(s.x, s.y);
      this.spots.push(sp);
      this.mapLayer.addChild(sp);
    });
    this.hint.anchor.set(0.5, 0);
    this.mapLayer.addChild(this.fx, this.hintBack, this.hint);
    this.buildSign();
    this.addChild(this.mapLayer, this.sign);
    this.visible = false;
    this.relayout();
  }

  private buildSign() {
    const s = this.sign;
    const W = 360;
    const post = new Graphics().rect(-16, -40, 32, 420).fill(0x4a2a14).stroke({ width: 3, color: 0x1a0d05 });
    const plank = (y: number, h: number) => {
      const g = new Graphics()
        .roundRect(-W / 2, y, W, h, 12).fill(0x7a4a28)
        .roundRect(-W / 2, y, W, h, 12).stroke({ width: 4, color: 0x1a0d05 })
        .roundRect(-W / 2 + 8, y + 8, W - 16, h - 16, 8).stroke({ width: 2, color: 0xc98a50, alpha: 0.5 });
      for (let k = 1; k < 4; k++) g.moveTo(-W / 2 + 12, y + (h * k) / 4).lineTo(W / 2 - 12, y + (h * k) / 4 + (k % 2 ? 2 : -2)).stroke({ width: 1.5, color: 0x3a1f0c, alpha: 0.35 });
      return g;
    };
    const label = (t: string, y: number) => { const x = new Text({ text: t, style: textStyle(22, '#ffb347', 4) }); x.anchor.set(0.5); x.y = y; return x; };
    const row = (t: string, y: number, v: Text) => {
      const l = new Text({ text: t, style: textStyle(26, '#ffd27a', 4) }); l.anchor.set(0, 0.5); l.position.set(-W / 2 + 26, y);
      v.anchor.set(1, 0.5); v.position.set(W / 2 - 26, y);
      return [l, v];
    };
    this.totalText.anchor.set(0.5); this.totalText.y = -110;
    s.addChild(post, plank(-200, 150), label('TRAIL TOTAL', -168), this.totalText,
      plank(-30, 200), ...row('PICKS LEFT', 12, this.picksText), ...row('MULTIPLIER', 70, this.multText), ...row('BEAR SPRAY', 128, this.sprayText));

  }

  relayout() {
    this.mapLayer.position.set(L.map.x, L.map.y);
    this.mapLayer.scale.set(L.map.s);
    this.sign.position.set(L.sign.x, L.sign.y);
    this.sign.scale.set(L.sign.s);
    this.hint.position.set(650, 700);
  }

  update(dt: number) {
    if (!this.visible) return;
    this.t += dt;
    if (this.hint.text !== this.hintShown) {
      this.hintShown = this.hint.text;
      const w = this.hint.width + 40, h = this.hint.height + 12;
      this.hintBack.clear();
      if (this.hint.text) this.hintBack.roundRect(this.hint.x - w / 2, this.hint.y - 6, w, h, h / 2).fill({ color: 0x1a0d05, alpha: 0.85 }).stroke({ width: 2, color: 0xc98a50, alpha: 0.8 });
    }
    for (const sp of this.spots) {
      if (sp.picked) continue;
      sp.lm.y = this.picking ? Math.sin(this.t / 420 + sp.ph) * 4 : 0;
      if (this.picking && sp.glow.alpha < 0.05) sp.glow.alpha = 0;
    }
  }

  setSign(total: number, picksLeft: number, mult: number, spray: boolean) {
    this.totalText.text = fmt(total);
    this.picksText.text = String(picksLeft);
    this.multText.text = `×${mult}`;
    this.multText.style.fill = mult > 1 ? '#ffe066' : '#fff1d6';
    this.sprayText.text = spray ? 'READY' : '—';
    this.sprayText.style.fill = spray ? '#9be38a' : '#fff1d6';
  }

  /** Unfurls the map. */
  async enter(fast: boolean) {
    for (const sp of this.spots) {
      sp.picked = false; sp.lm.alpha = 1; sp.lm.scale.set(LM_SCALE); sp.lm.y = 0; sp.glow.alpha = 0;
      sp.token.removeChildren().forEach((c) => c.destroy({ children: true }));
    }
    this.hint.text = '';
    this.visible = true;
    this.alpha = 1;
    this.mapLayer.scale.set(L.map.s, L.map.s * 0.05);
    this.mapLayer.alpha = 0;
    this.sign.alpha = 0;
    void tween(this.mapLayer, { alpha: 1 }, fast ? 120 : 300);
    await tween(this.mapLayer, { 'scale.y': L.map.s }, fast ? 250 : 650, ease.outBack);
    await tween(this.sign, { alpha: 1 }, fast ? 120 : 300);
  }

  /** Lets the player pick; the landmarks bob and glow on hover. */
  setPicking(on: boolean, hint = '') {
    this.picking = on;
    this.hint.text = hint;
    for (const sp of this.spots) sp.eventMode = on && !sp.picked ? 'static' : 'none';
  }
  unpicked() { return this.spots.filter((s) => !s.picked).map((s) => s.index); }

  private makeToken(item: TrailItem, bet: number, dim = false) {
    const c = new Container();
    const sp = new Sprite(TEX[`tk_${item.kind}`]);
    sp.anchor.set(0.5); sp.scale.set(TK_SCALE);
    c.addChild(sp);
    if (item.kind === 'prize') {
      const t = new Text({ text: fmt(item.value * bet), style: textStyle(item.value * bet / money.denom >= 1000 ? 30 : 36, '#fff1d6', 6) });
      t.anchor.set(0.5);
      c.addChild(t);
    }
    if (dim) c.alpha = 0.55;
    return c;
  }

  /**
   * Reveals what one spot hides: the landmark shakes and lifts away, the token pops up.
   * Effects per kind; `after` is the trail state once this pick is counted.
   */
  async reveal(spotIndex: number, after: TrailPick, bet: number, fast: boolean, sfx: (kind: string) => void) {
    const sp = this.spots[spotIndex];
    sp.picked = true;
    sp.eventMode = 'none';
    sp.glow.alpha = 0;
    const lm = sp.lm;
    // shake, then the landmark fades back
    await every((_dt, t) => { lm.rotation = Math.sin(t / 30) * 0.12 * (1 - t / 300); }, fast ? 120 : 300);
    lm.rotation = 0;
    void tween(lm, { alpha: 0.35 }, 250);
    const tok = this.makeToken(after.item, bet);
    tok.scale.set(0.2);
    tok.y = -10;
    sp.token.addChild(tok);
    sfx(after.item.kind);
    await tween(tok, { 'scale.x': 1, 'scale.y': 1, y: -24 }, fast ? 180 : 380, ease.outBack);
    this.burst(sp, after.item.kind === 'bear' ? 0xff4a2a : after.item.kind === 'mult' ? 0xffe066 : after.item.kind === 'pick' ? 0x9be38a : 0xffb347);
    if (after.item.kind === 'bear') {
      // the bear lunges at the screen
      await tween(tok, { 'scale.x': 1.6, 'scale.y': 1.6 }, 160, ease.outQuad);
      await every((_dt, t) => { tok.x = Math.sin(t / 25) * 6; }, fast ? 200 : 450);
      tok.x = 0;
      if (after.sprayed) {
        // a cloud of spray and the bear runs off
        for (let i = 0; i < 14; i++) {
          const g = new Sprite(TEX.glow);
          g.anchor.set(0.5); g.tint = 0xe8ffe0; g.alpha = 0.7; g.scale.set(0.2);
          g.position.set(sp.x + (Math.random() - 0.5) * 40, sp.y - 24 + (Math.random() - 0.5) * 40);
          this.fx.addChild(g);
          void tween(g, { 'scale.x': 0.7 + Math.random() * 0.4, 'scale.y': 0.7 + Math.random() * 0.4, alpha: 0, x: g.x + (Math.random() - 0.5) * 140, y: g.y - 30 - Math.random() * 60 }, 900 + Math.random() * 400).then(() => g.destroy());
        }
        await wait(fast ? 150 : 350);
        await tween(tok, { x: 260, alpha: 0, rotation: 0.5 }, fast ? 250 : 600, ease.inQuad);
        tok.destroy({ children: true });
        const gone = new Text({ text: 'SCARED OFF!', style: textStyle(28, '#9be38a', 5) });
        gone.anchor.set(0.5); gone.y = -24;
        sp.token.addChild(gone);
      } else {
        await tween(tok, { 'scale.x': 1.15, 'scale.y': 1.15 }, 200);
      }
    }
    await wait(fast ? 80 : 220);
  }

  private burst(sp: Spot, tint: number) {
    for (let i = 0; i < 10; i++) {
      const e = new Sprite(TEX.ember);
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 40;
      e.anchor.set(0.5); e.tint = tint; e.blendMode = 'add'; e.scale.set(1 + Math.random());
      e.position.set(sp.x, sp.y - 24);
      this.fx.addChild(e);
      void tween(e, { x: sp.x + Math.cos(a) * d, y: sp.y - 24 + Math.sin(a) * d, alpha: 0 }, 600 + Math.random() * 300, ease.outQuad).then(() => e.destroy());
    }
  }

  /** Counts the sign's total from one value to another. */
  async countTotal(from: number, to: number, ms: number) {
    const t0 = performance.now();
    await every(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      this.totalText.text = fmt(roundCredit(from + (to - from) * ease.outQuad(k)));
      return k < 1;
    }, ms + 50);
    this.totalText.text = fmt(to);
    this.totalText.scale.set(1.15);
    void tween(this.totalText, { 'scale.x': 1, 'scale.y': 1 }, 220);
  }

  /** At the end, the spots never reached show what they hid (dimmed). */
  async revealRest(items: TrailItem[], bet: number, fast: boolean) {
    const rest = this.unpicked();
    for (let i = 0; i < rest.length && i < items.length; i++) {
      const sp = this.spots[rest[i]];
      sp.picked = true;
      sp.lm.alpha = 0.3;
      const tok = this.makeToken(items[i], bet, true);
      tok.y = -24; tok.scale.set(0.3);
      sp.token.addChild(tok);
      void tween(tok, { 'scale.x': 0.85, 'scale.y': 0.85 }, 220, ease.outBack);
      await wait(fast ? 30 : 90);
    }
  }

  async exit(fast: boolean) {
    await tween(this, { alpha: 0 }, fast ? 150 : 450);
    this.visible = false;
  }
}
