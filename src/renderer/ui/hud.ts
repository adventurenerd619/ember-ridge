import { h, makeModal, svgUrl, type Modal } from './dom';
import { moonSymbol, mapSymbol, coinSymbol } from '../art/svg';
import { HOLD_SPIN, JACKPOT_TIERS, type JackpotTier } from '../../config/math';

/** One consistent line-icon set (24 px grid, drawn in the current text colour). */
const icon = (body: string) => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  info: icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor"/>'),
  sound: icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  muted: icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  fullscreen: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  reset: icon('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>'),
};

export interface Hud {
  root: HTMLElement;
  balance: HTMLElement; bet: HTMLElement; win: HTMLElement; winLabel: HTMLElement;
  message: HTMLElement;
  spinBtn: HTMLButtonElement; autoBtn: HTMLButtonElement; turboBtn: HTMLButtonElement;
  betMinus: HTMLButtonElement; betPlus: HTMLButtonElement;
  btnDenom: HTMLButtonElement; btnMoney: HTMLButtonElement; btnReset: HTMLButtonElement;
  btnInfo: HTMLButtonElement; btnMute: HTMLButtonElement; btnFull: HTMLButtonElement;
  side: HTMLElement;
  autoMenu: HTMLElement; denomMenu: HTMLElement;
  confirm: Modal; confirmText: HTMLElement; confirmYes: HTMLButtonElement; confirmNo: HTMLButtonElement;
  toast: HTMLElement;
  debug: HTMLElement; debugBody: HTMLElement;
  jackpots: Record<JackpotTier, HTMLElement>; jackpotEls: Record<JackpotTier, HTMLElement>;
}

export function buildHud(root: HTMLElement): Hud {
  const btn = (cls: string, text: string, title = '') => h('button', { class: 'btn ' + cls, title }, text) as HTMLButtonElement;
  const iconBtn = (name: keyof typeof ICONS, title: string) => h('button', { class: 'btn icon', title, 'aria-label': title, html: ICONS[name] }) as HTMLButtonElement;

  // top-right: info, sound, fullscreen on a wooden rail
  const btnInfo = iconBtn('info', 'Paytable and rules');
  const btnMute = iconBtn('sound', 'Sound on / off');
  const btnFull = iconBtn('fullscreen', 'Fullscreen (F11)');
  const topBar = h('div', { id: 'topbar' }, btnInfo, btnMute, btnFull);

  // trail-sign feature guide (landscape only)
  const row = (img: string, how: string, what: string) => h('div', { class: 'guide-row' },
    h('img', { src: svgUrl(img), alt: '' }), h('div', {}, h('div', { class: 'guide-how' }, how), h('div', { class: 'guide-what' }, what)));
  const side = h('div', { id: 'side' },
    h('div', { class: 'post' }),
    h('div', { class: 'sign' },
      h('div', { class: 'sign-title' }, 'Trailhead'),
      row(coinSymbol(), `${HOLD_SPIN.triggerCount}+ Ember Coins`, 'Campfire Hold & Spin'),
      row(mapSymbol(), 'Maps on reels 1 · 3 · 5', 'Trail Map pick bonus'),
      row(moonSymbol(), '3+ Full Moons', 'Night-Sky Free Spins'),
      h('div', { class: 'sign-foot' }, '25 lines · pays left to right')));

  // bottom bar: three plaques and the spin controls
  const plaque = (label: string, cls: string) => {
    const l = h('div', { class: 'lbl' }, label), v = h('div', { class: 'val' });
    return { el: h('div', { class: 'plaque ' + cls }, l, v), l, v };
  };
  const bal = plaque('BALANCE', 'balance');
  const betB = plaque('BET', 'bet');
  const winB = plaque('WIN', 'win');
  const btnReset = h('button', { class: 'btn chip reset', title: 'Reset Balance', html: ICONS.reset.replace('width="30" height="30"', 'width="20" height="20"') + '<span>Reset</span>' }) as HTMLButtonElement;
  bal.el.append(btnReset);
  const betMinus = btn('round small', '−', 'Lower bet');
  const betPlus = btn('round small', '+', 'Raise bet');
  const btnDenom = btn('chip', '1¢', 'Denomination: value of one credit');
  const btnMoney = btn('chip', 'Show $', 'Switch between credits and dollars');
  betB.v.remove();
  betB.el.append(h('div', { class: 'betrow' }, betMinus, betB.v, betPlus), h('div', { class: 'chips' }, btnDenom, btnMoney));
  const autoBtn = btn('pill', 'AUTO', 'Autoplay');
  const turboBtn = btn('pill', 'TURBO', 'Faster reels and animations');
  const spinBtn = btn('spin', 'SPIN', 'Spin (Space)');
  const right = h('div', { class: 'hud-right' }, autoBtn, spinBtn, turboBtn);
  const message = h('div', { id: 'message' });
  const hud = h('div', { id: 'hud' }, bal.el, betB.el, winB.el, right);

  const autoMenu = h('div', { class: 'popmenu', id: 'autoMenu' });
  const denomMenu = h('div', { class: 'popmenu', id: 'denomMenu' });

  const confirm = makeModal('confirmModal', null);
  const confirmText = h('p', { class: 'confirm-text' });
  const confirmYes = btn('gold', 'Yes');
  const confirmNo = btn('', 'Cancel');
  confirm.body.append(confirmText, h('div', { class: 'row' }, confirmYes, confirmNo));

  const debugBody = h('div', { class: 'dbg-body' });
  const debug = h('div', { id: 'debug' }, h('h3', {}, 'Debug (Ctrl+D)'), debugBody);
  const toast = h('div', { id: 'toast' });

  // the four jackpots, always above the reels
  const jackpots = {} as Record<JackpotTier, HTMLElement>, jackpotEls = {} as Record<JackpotTier, HTMLElement>;
  const jpBar = h('div', { id: 'jackpots' });
  for (const k of JACKPOT_TIERS) {
    jackpots[k] = h('b');
    jackpotEls[k] = h('div', { class: 'jp ' + k.toLowerCase() }, h('span', {}, k), jackpots[k]);
    jpBar.append(jackpotEls[k]);
  }

  root.append(jpBar, topBar, side, message, hud, autoMenu, denomMenu, confirm.bg, debug, toast);
  return {
    root, balance: bal.v, bet: betB.v, win: winB.v, winLabel: winB.l, message,
    spinBtn, autoBtn, turboBtn, betMinus, betPlus, btnDenom, btnMoney, btnReset, btnInfo, btnMute, btnFull, side,
    autoMenu, denomMenu, confirm, confirmText, confirmYes, confirmNo, toast, debug, debugBody, jackpots, jackpotEls,
  };
}
