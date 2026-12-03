import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { TEX, RES } from '../art/textures';
import { SYM, COIN_VALUES } from '../../config/math';
import type { Coin } from '../../engine/game';
import { DISPLAY_FONT } from '../art/svg';

export const CELL_W = 196;
export const CELL_H = 176;
export const SYMBOL_PX = 172;
export const FONT = DISPLAY_FONT;

/**
 * Money display. All amounts are dollars internally; the player can view them
 * as credits (default) or as dollars at the current denomination.
 */
export const money = { mode: 'credits' as 'credits' | 'dollars', denom: 0.01 };
const toCredits = (x: number) => Math.round((x / money.denom) * 100) / 100;
const num = (v: number, dec: number) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
/** Full amount: "$12.40" or "1,240" (credits show decimals only when fractional). */
export const fmt = (x: number) => {
  if (money.mode === 'dollars') return (x < 0 ? '-$' : '$') + num(Math.abs(Math.round(x * 100) / 100), 2);
  const c = toCredits(x);
  return num(c, Number.isInteger(c) ? 0 : 2);
};
/** Short form for coin faces: "1.2K", "$3.50". */
export const fmtShort = (x: number) => {
  if (money.mode === 'dollars') {
    const v = Math.round(x * 100) / 100;
    return v >= 1000 ? '$' + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'K' : '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
  }
  const c = toCredits(x);
  return c >= 10000 ? (c / 1000).toFixed(c >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'K' : num(c, Number.isInteger(c) ? 0 : 1);
};
export const denomLabel = (d: number) => (d < 1 ? `${Math.round(d * 100)}¢` : `$${d}`);

export function textStyle(size: number, fill: string = '#ffe3a8', strokeW = 6) {
  return {
    fontFamily: FONT, fontSize: size, fontWeight: 'bold' as const, fill,
    stroke: { color: '#1a0d05', width: Math.max(2, Math.round(strokeW * 0.7)), join: 'round' as const },
    dropShadow: { color: '#000000', alpha: 0.55, blur: 6, distance: 3, angle: Math.PI / 2 },
    align: 'center' as const,
    letterSpacing: size >= 60 ? 3 : 1,
  };
}

/** Special symbols carry a pulsing aura so they are easy to spot. */
export const AURA_TINT: Record<number, number> = { [SYM.MOON]: 0xfff0b8, [SYM.MAP]: 0xffb060, [SYM.COIN]: 0xff7a2a };
export const JACKPOT_COLOR: Record<string, string> = { MINI: '#9be38a', MINOR: '#7fd0ff', MAJOR: '#ff8ae0', GRAND: '#ffe066' };
export const SPRITE_SCALE = SYMBOL_PX / (200 * RES);

/** The current bet (money), so coin faces can show their value. */
export const coinBet = { bet: 0.25 };
const randomCoin = (): Coin => {
  let t = COIN_VALUES.reduce((s, c) => s + c.weight, 0) * Math.random();
  for (const c of COIN_VALUES) { t -= c.weight; if (t < 0) return c.jackpot ? { value: c.value, jackpot: c.jackpot } : { value: c.value }; }
  return { value: 1 };
};

/** One symbol on the reels. */
export class SymbolView extends Container {
  aura = new Sprite(TEX.glow);
  glow = new Sprite(TEX.glow);
  sprite = new Sprite();
  valueText = new Text({ text: '', style: textStyle(40, '#fff6d8', 7) });
  sym = 0;
  coin: Coin | null = null;
  /** Wild Multiplier badge (free spins): a gold disc with ×2 / ×3 / ×5 */
  badge = new Container();
  mult = 0;
  constructor(sym = 0) {
    super();
    for (const g of [this.aura, this.glow]) { g.anchor.set(0.5); g.blendMode = 'add'; }
    this.glow.visible = false;
    this.glow.scale.set(1.25);
    this.aura.scale.set(1.05);
    this.sprite.anchor.set(0.5);
    this.valueText.anchor.set(0.5);
    this.valueText.y = 14;
    this.badge.visible = false;
    this.badge.position.set(48, -50);
    this.addChild(this.aura, this.glow, this.sprite, this.valueText, this.badge);
    this.set(sym);
  }
  get special() { return this.sym in AURA_TINT; }
  /** Sets the symbol; Ember Coins take a value (a random one while blurring past). */
  set(sym: number, coin?: Coin | null) {
    this.setMult(0);
    this.sym = sym;
    this.sprite.texture = TEX['sym' + sym];
    this.sprite.scale.set(SPRITE_SCALE);
    this.aura.visible = this.special;
    if (this.special) this.aura.tint = AURA_TINT[sym];
    this.setCoin(sym === SYM.COIN ? coin ?? randomCoin() : null);
  }
  setCoin(c: Coin | null) {
    this.coin = c;
    this.valueText.visible = !!c;
    if (!c) return;
    if (c.jackpot) {
      this.valueText.text = c.jackpot;
      this.valueText.style.fill = JACKPOT_COLOR[c.jackpot];
      this.valueText.style.fontSize = 36;
    } else {
      const t = fmtShort(c.value * coinBet.bet);
      this.valueText.text = t;
      this.valueText.style.fill = '#fff6d8';
      this.valueText.style.fontSize = t.length <= 3 ? 46 : t.length <= 5 ? 38 : 30;
    }
  }
  /** Re-renders a coin's value (after the bet or display mode changes). */
  refreshCoin() { if (this.coin) this.setCoin(this.coin); }
  setGlow(on: boolean, tint = 0xffd27a) { this.glow.visible = on; this.glow.tint = tint; }
  /** Shows (x > 1) or hides the Wild Multiplier badge. */
  setMult(x: number) {
    this.mult = x;
    this.badge.removeChildren().forEach((c) => c.destroy());
    this.badge.visible = x > 1;
    if (x <= 1) return;
    const c = MULT_COLOR[x] ?? 0xffe066;
    const g = new Graphics().circle(0, 0, 36).fill(0x1a0d05).circle(0, 0, 32).fill(c).circle(0, 0, 32).stroke({ width: 3, color: 0xffffff, alpha: 0.7 });
    const t = new Text({ text: `×${x}`, style: { fontFamily: FONT, fontSize: 36, fontWeight: 'bold', fill: '#1a0d05', stroke: { color: '#ffffff', width: 2 } } });
    t.anchor.set(0.5);
    this.badge.addChild(g, t);
  }
}

const MULT_COLOR: Record<number, number> = { 2: 0x7fd0ff, 3: 0x9be38a, 5: 0xff8ae0 };
