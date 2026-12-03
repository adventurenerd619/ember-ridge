import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { TEX } from '../art/textures';
import { L } from '../layout';
import { tween, ease, every, wait, type Skipper } from '../tween';
import { textStyle, fmt, money } from './symbols';
import { EmberField } from './background';
import { WIN_TIERS } from '../../config/math';

const TIER_COLORS: Record<string, string> = { 'BIG WIN': '#ffd27a', 'MEGA WIN': '#ff9a3a', 'EPIC WIN': '#ffe066' };
const roundCredit = (v: number) => Math.round(v / money.denom) * money.denom;

/** Fireflies that swirl around the title (MEGA and EPIC). */
class Fireflies extends Container {
  flies: { s: Sprite; a: number; r: number; sp: number; ph: number }[] = [];
  private t = 0;
  add(n: number) {
    for (let i = 0; i < n; i++) {
      const s = new Sprite(TEX.glow);
      s.anchor.set(0.5); s.tint = 0xd8ff7a; s.blendMode = 'add'; s.scale.set(0.06 + Math.random() * 0.06);
      this.addChild(s);
      this.flies.push({ s, a: Math.random() * Math.PI * 2, r: 220 + Math.random() * 380, sp: (0.3 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 10 });
    }
  }
  update(dt: number) {
    this.t += dt;
    for (const f of this.flies) {
      f.a += (f.sp * dt) / 1000;
      f.s.position.set(Math.cos(f.a) * f.r, Math.sin(f.a) * f.r * 0.45 + Math.sin(this.t / 400 + f.ph) * 20);
      f.s.alpha = 0.5 + Math.sin(this.t / 180 + f.ph) * 0.5;
    }
  }
}

/**
 * Big / Mega / Epic Win: a full-screen celebration. The amount counts up and the title
 * climbs through the tiers as it passes each threshold (15x, 30x, 60x the bet).
 */
export class Celebration extends Container {
  dim = new Graphics();
  rays = new Graphics();
  center = new Container();
  title = new Text({ text: '', style: textStyle(150, '#ffd27a', 14) });
  amount = new Text({ text: '', style: textStyle(96, '#fff1d6', 10) });
  sub = new Text({ text: '', style: textStyle(36, '#ffb347', 5) });
  fountainL = new EmberField();
  fountainR = new EmberField();
  burst = new EmberField();
  flies = new Fireflies();
  private t = 0;
  constructor() {
    super();
    this.title.anchor.set(0.5); this.amount.anchor.set(0.5); this.sub.anchor.set(0.5);
    this.title.y = -70; this.amount.y = 70; this.sub.y = 150;
    for (const f of [this.fountainL, this.fountainR]) { f.rate = 0; f.spread = 80; f.rise = 0.28; f.size = 1.4; }
    this.burst.rate = 0; this.burst.spread = 40; this.burst.size = 1.6;
    this.center.addChild(this.rays, this.flies, this.title, this.amount, this.sub);
    this.addChild(this.dim, this.fountainL, this.fountainR, this.center, this.burst);
    this.visible = false;
  }
  update(dt: number) {
    if (!this.visible) return;
    this.t += dt;
    this.rays.rotation += dt / 9000;
    this.fountainL.update(dt); this.fountainR.update(dt); this.burst.update(dt);
    this.flies.update(dt);
    this.title.scale.set(this.title.scale.x + (1 - this.title.scale.x) * Math.min(1, dt / 120));
  }
  private drawRays(color: number) {
    this.rays.clear();
    const n = 18, R = 1400;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = Math.PI / n * 0.55;
      this.rays.moveTo(0, 0).lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R).lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R).closePath().fill({ color, alpha: 0.07 });
    }
  }
  private setTier(name: string, punch: boolean, onTier: (name: string) => void) {
    this.title.text = name;
    this.title.style.fill = TIER_COLORS[name] ?? '#ffd27a';
    this.drawRays(name === 'EPIC WIN' ? 0xffe066 : name === 'MEGA WIN' ? 0xff9a3a : 0xffc060);
    if (!punch) return;
    this.title.scale.set(1.45);
    this.burst.spawn(name === 'EPIC WIN' ? 90 : 60, L.cx, L.cy - 70, true);
    if (name !== 'BIG WIN') this.flies.add(name === 'EPIC WIN' ? 40 : 22);
    onTier(name);
  }

  /**
   * Runs the celebration for `amount` (money) won at `bet`. `onCount(v)` follows the count-up
   * (the HUD uses it). Resolves when done; a press (sk.skip) jumps to the end.
   */
  async play(amount: number, bet: number, subtitle: string, sk: Skipper, onCount: (v: number) => void, onTier: (name: string) => void) {
    const x = amount / bet;
    const tiers = WIN_TIERS.slice().reverse().filter((tr) => x >= tr.x); // BIG, MEGA, EPIC as reached
    if (!tiers.length) return;
    this.visible = true;
    this.alpha = 0;
    this.dim.clear().rect(0, 0, L.w, L.h).fill({ color: 0x05080a, alpha: 0.62 });
    this.center.position.set(L.cx, L.cy);
    this.fountainL.position.set(L.w * 0.12, L.h - 40);
    this.fountainR.position.set(L.w * 0.88, L.h - 40);
    this.fountainL.rate = this.fountainR.rate = 26;
    this.flies.removeChildren().forEach((c) => c.destroy()); this.flies.flies = [];
    this.sub.text = subtitle;
    this.amount.text = fmt(0);
    let tierIdx = 0;
    this.setTier(tiers[0].name, true, onTier);
    void tween(this, { alpha: 1 }, 250);
    // longer count for bigger tiers
    const ms = [3200, 4600, 6200][tiers.length - 1];
    const t0 = performance.now();
    await every(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      const v = sk.skipped ? amount : amount * ease.outCubic(k);
      this.amount.text = fmt(roundCredit(v));
      onCount(v);
      // climb to the next tier as the count passes it
      while (tierIdx + 1 < tiers.length && v / bet >= tiers[tierIdx + 1].x) { tierIdx++; this.setTier(tiers[tierIdx].name, true, onTier); }
      return k < 1 && !sk.skipped;
    }, ms + 100);
    while (tierIdx + 1 < tiers.length) { tierIdx++; this.setTier(tiers[tierIdx].name, true, onTier); }
    this.amount.text = fmt(amount);
    onCount(amount);
    this.amount.scale.set(1.2);
    void tween(this.amount, { 'scale.x': 1, 'scale.y': 1 }, 300, ease.outBack);
    this.fountainL.rate = this.fountainR.rate = 8;
    await sk.wait(1600);
    this.fountainL.rate = this.fountainR.rate = 0;
    await tween(this, { alpha: 0 }, 350);
    this.visible = false;
    await wait(50);
  }
}
