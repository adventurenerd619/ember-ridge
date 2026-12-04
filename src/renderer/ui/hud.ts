import { h, makeModal, svgUrl, type Modal } from './dom';
import { moonSymbol, mapSymbol, coinSymbol } from '../art/svg';
import { HOLD_SPIN, JACKPOT_TIERS, BONUS_BUY, type JackpotTier } from '../../config/math';
import type { BuyKind } from '../../engine/game';

/** One consistent line-icon set (24 px grid, drawn in the current text colour). */
const icon = (body: string) => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  info: icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor"/>'),
  sound: icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  muted: icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  fullscreen: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  stats: icon('<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>'),
  menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  /** a ticket stub: buy a bonus */
  buy: icon('<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3z" transform="translate(0 2)"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>'),
  reset: icon('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>'),
  auto: icon('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'),
  turbo: icon('<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" stroke-width="1.5"/>'),
  /** two curved arrows that circle the SPIN orb */
  spinRing: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8a42 42 0 0 1 40 30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M93 31l-2 11-9-7z" fill="currentColor"/><path d="M50 92a42 42 0 0 1-40-30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M7 69l2-11 9 7z" fill="currentColor"/></svg>',
};

export interface Hud {
  root: HTMLElement;
  balance: HTMLElement; bet: HTMLElement; win: HTMLElement; winLabel: HTMLElement;
  message: HTMLElement;
  spinBtn: HTMLButtonElement; autoBtn: HTMLButtonElement; turboBtn: HTMLButtonElement;
  /** the text inside SPIN (SPIN / START / PICK / OK) and AUTO (AUTO / STOP n) */
  spinLabel: HTMLElement; autoLabel: HTMLElement;
  betMinus: HTMLButtonElement; betPlus: HTMLButtonElement;
  btnDenom: HTMLButtonElement; btnMoney: HTMLButtonElement; btnReset: HTMLButtonElement; btnAdd: HTMLButtonElement;
  addFunds: Modal; addPresets: HTMLButtonElement[]; addInput: HTMLInputElement; addUnit: HTMLElement; addHint: HTMLElement; addBtn: HTMLButtonElement; addNote: HTMLElement;
  btnInfo: HTMLButtonElement; btnMute: HTMLButtonElement; btnFull: HTMLButtonElement; btnStats: HTMLButtonElement; btnMenu: HTMLButtonElement;
  buyBtn: HTMLButtonElement; buy: Modal; buyCards: Record<BuyKind, { price: HTMLElement; btn: HTMLButtonElement }>;
  settings: Modal; menuRules: HTMLButtonElement; menuStats: HTMLButtonElement; menuFunds: HTMLButtonElement; menuFull: HTMLButtonElement;
  soundBox: HTMLElement; motionSel: HTMLSelectElement; btnNewSession: HTMLButtonElement; btnResetStats: HTMLButtonElement;
  padList: HTMLElement; btnQuit: HTMLButtonElement;
  side: HTMLElement;
  autoMenu: HTMLElement; denomMenu: HTMLElement; soundMenu: HTMLElement;
  confirm: Modal; confirmText: HTMLElement; confirmYes: HTMLButtonElement; confirmNo: HTMLButtonElement;
  toast: HTMLElement;
  /** "Press SPIN" pill on the reel frame while a feature waits for the player */
  pressPrompt: HTMLElement;
  /** controller button guide (shown only while a controller is in use) */
  padHints: HTMLElement;
  debug: HTMLElement; debugBody: HTMLElement;
  jackpots: Record<JackpotTier, HTMLElement>; jackpotEls: Record<JackpotTier, HTMLElement>;
}

export function buildHud(root: HTMLElement): Hud {
  const btn = (cls: string, text: string, title = '') => h('button', { class: 'btn ' + cls, title }, text) as HTMLButtonElement;
  const iconBtn = (name: keyof typeof ICONS, title: string) => h('button', { class: 'btn icon', title, 'aria-label': title, html: ICONS[name] }) as HTMLButtonElement;

  // top-right: info, sound, fullscreen on a wooden rail
  const btnInfo = iconBtn('info', 'Paytable and rules');
  const btnMute = iconBtn('sound', 'Sound settings');
  const btnFull = iconBtn('fullscreen', 'Fullscreen (F11)');
  const btnStats = iconBtn('stats', 'Camp Log (stats)');
  const btnMenu = iconBtn('menu', 'Menu & Settings');
  const topBar = h('div', { id: 'topbar' }, btnInfo, btnStats, btnMenu, btnMute, btnFull);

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
  const btnAdd = h('button', { class: 'btn chip add', title: 'Add free play money' }, '+ Add') as HTMLButtonElement;
  bal.el.append(h('div', { class: 'chips' }, btnAdd, btnReset));
  const betMinus = btn('round small', '−', 'Lower bet');
  const betPlus = btn('round small', '+', 'Raise bet');
  const btnDenom = btn('chip', '1¢', 'Denomination: value of one credit');
  const btnMoney = btn('chip', 'Show $', 'Switch between credits and dollars');
  betB.v.remove();
  betB.el.append(h('div', { class: 'betrow' }, betMinus, betB.v, betPlus), h('div', { class: 'chips' }, btnDenom, btnMoney));
  // buttons carry an icon and a label; the label is what changes
  const iconPill = (cls: string, svg: string, label: string, title: string) => {
    const l = h('span', { class: 'lbl' }, label);
    const b = h('button', { class: 'btn ' + cls, title }, h('span', { class: 'ico', html: svg }), l) as HTMLButtonElement;
    return { b, l };
  };
  const auto = iconPill('pill', ICONS.auto, 'AUTO', 'Autoplay');
  const autoBtn = auto.b;
  const turboBtn = iconPill('pill', ICONS.turbo, 'TURBO', 'Faster reels and animations').b;
  const spinLabel = h('span', { class: 'lbl' }, 'SPIN');
  const spinBtn = h('button', { class: 'btn spin', title: 'Spin (Space)' }, h('span', { class: 'ring', html: ICONS.spinRing }), spinLabel) as HTMLButtonElement;
  const buyBtn = iconPill('pill buy', ICONS.buy, 'BUY', 'Buy a bonus').b;
  const right = h('div', { class: 'hud-right' }, buyBtn, autoBtn, spinBtn, turboBtn);
  const message = h('div', { id: 'message' });
  const hud = h('div', { id: 'hud' }, bal.el, betB.el, winB.el, right);

  const autoMenu = h('div', { class: 'popmenu', id: 'autoMenu' });
  const denomMenu = h('div', { class: 'popmenu', id: 'denomMenu' });
  const soundMenu = h('div', { class: 'popmenu', id: 'soundMenu' });

  const confirm = makeModal('confirmModal', null);
  const confirmText = h('p', { class: 'confirm-text' });
  const confirmYes = btn('gold', 'Yes');
  const confirmNo = btn('', 'Cancel');
  confirm.body.append(confirmText, h('div', { class: 'row' }, confirmYes, confirmNo));

  // Add Play Money (amounts in credits or dollars, following the money toggle)
  const addFunds = makeModal('addModal', 'Add Play Money');
  const addPresets = [0, 1, 2].map(() => btn('gold', '')) as HTMLButtonElement[];
  const addUnit = h('span', { class: 'unit' });
  const addInput = h('input', { type: 'text', inputmode: 'decimal', maxlength: '9', 'aria-label': 'Amount to add' }) as HTMLInputElement;
  const addBtn = btn('gold', 'Add');
  const addHint = h('div', { class: 'hint' });
  const addNote = h('p', { class: 'note' });
  addFunds.body.append(
    h('p', {}, 'Free fictional money for play. It has no cash value and nothing can be bought with it.'),
    h('div', { class: 'row presets' }, ...addPresets),
    h('div', { class: 'row custom' }, addUnit, addInput, addBtn),
    addHint, addNote);

  // Buy a Bonus: each feature at its price in x bet (the price at the current bet is filled in on open)
  const buy = makeModal('buyModal', 'Buy a Bonus');
  const card = (kind: BuyKind, title: string, text: string, art: string) => {
    const price = h('div', { class: 'price' });
    const b = btn('gold', 'BUY');
    return { el: h('div', { class: 'buy-card ' + kind }, h('img', { src: svgUrl(art), alt: '' }), h('h3', {}, title), h('p', {}, text), h('div', { class: 'cost' }, `${BONUS_BUY[kind]}× bet`), price, b), price, btn: b };
  };
  const cHold = card('hold', 'Campfire Hold & Spin', `Start with ${HOLD_SPIN.triggerCount} or more Ember Coins locked. Respins land more coins (and the Sasquatch may stomp some loose); fill all 15 spots for the GRAND.`, coinSymbol());
  const cFs = card('fs', 'Night-Sky Free Spins', 'Start with 3 or more Full Moons: 8, 12 or 15 free spins, with Shooting Stars dropping Wild Multipliers.', moonSymbol());
  const cTrail = card('trail', 'Trail Map', 'Head out on the trail: pick hidden spots for prizes, extra picks, a ×2 and Bear Spray, and watch out for bears.', mapSymbol());
  buy.modal.classList.add('wide');
  buy.body.append(h('div', { class: 'buy-cards' }, cHold.el, cFs.el, cTrail.el),
    h('p', { class: 'note' }, 'A bought feature starts from a real triggering spin, so it plays and pays exactly like one that lands by itself. Play money only.'));
  const buyCards = { hold: { price: cHold.price, btn: cHold.btn }, fs: { price: cFs.price, btn: cFs.btn }, trail: { price: cTrail.price, btn: cTrail.btn } };

  // Menu & Settings: shortcuts (so a controller reaches every panel from here), sound, motion, records
  const settings = makeModal('settingsModal', 'Menu & Settings');
  const menuRules = btn('', 'Rules & Pays');
  const menuStats = btn('', 'Camp Log');
  const menuFunds = btn('gold', 'Add Play Money');
  const menuFull = btn('', 'Fullscreen');
  const soundBox = h('div', { class: 'sound-box' });
  const motionSel = h('select', { 'aria-label': 'Motion' }, h('option', { value: 'auto' }, 'Follow system'), h('option', { value: 'on' }, 'Reduced'), h('option', { value: 'off' }, 'Full')) as HTMLSelectElement;
  const btnNewSession = btn('', 'New session');
  const btnResetStats = btn('red', 'Reset all stats');
  const padList = h('div', { class: 'pads' });
  const btnQuit = btn('red', 'Quit game');
  settings.body.append(
    h('div', { class: 'row menu-row' }, menuRules, menuStats, menuFunds, menuFull),
    h('h3', {}, 'Sound'), soundBox,
    h('h3', {}, 'Motion'), h('label', { class: 'setting' }, h('span', {}, 'Screen shake, sparks and bursts'), motionSel),
    h('h3', {}, 'Controllers'), padList,
    h('h3', {}, 'Camp Log'), h('div', { class: 'row' }, btnNewSession, btnResetStats),
    h('div', { class: 'row quit-row' }, btnQuit));

  const debugBody = h('div', { class: 'dbg-body' });
  const debug = h('div', { id: 'debug' }, h('h3', {}, 'Debug (Ctrl+D)'), debugBody);
  const toast = h('div', { id: 'toast' });
  const pressPrompt = h('div', { id: 'pressPrompt', role: 'status' });
  const padHints = h('div', { id: 'padHints', 'aria-hidden': 'true' });

  // the four jackpots, always above the reels
  const jackpots = {} as Record<JackpotTier, HTMLElement>, jackpotEls = {} as Record<JackpotTier, HTMLElement>;
  const jpBar = h('div', { id: 'jackpots' });
  for (const k of JACKPOT_TIERS) {
    jackpots[k] = h('b');
    jackpotEls[k] = h('div', { class: 'jp ' + k.toLowerCase() }, h('span', {}, k), jackpots[k]);
    jpBar.append(jackpotEls[k]);
  }

  root.append(jpBar, topBar, side, message, hud, autoMenu, denomMenu, soundMenu, confirm.bg, addFunds.bg, buy.bg, settings.bg, pressPrompt, padHints, debug, toast);
  return {
    root, balance: bal.v, bet: betB.v, win: winB.v, winLabel: winB.l, message,
    spinBtn, autoBtn, turboBtn, spinLabel, autoLabel: auto.l, betMinus, betPlus, btnDenom, btnMoney, btnReset, btnAdd, addFunds, addPresets, addInput, addUnit, addHint, addBtn, addNote, btnInfo, btnMute, btnFull, btnStats, btnMenu, buyBtn, buy, buyCards,
    settings, menuRules, menuStats, menuFunds, menuFull, soundBox, motionSel, btnNewSession, btnResetStats, padList, btnQuit, side,
    autoMenu, denomMenu, soundMenu, confirm, confirmText, confirmYes, confirmNo, toast, pressPrompt, padHints, debug, debugBody, jackpots, jackpotEls,
  };
}
