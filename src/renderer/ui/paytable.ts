import { h, makeModal, svgUrl } from './dom';
import { SYMBOL_SVGS } from '../art/svg';
import { SYM, SYMBOL_NAMES, PAYTABLE, PAYLINES, JACKPOTS, WIN_TIERS, MAX_WIN_X, HOLD_SPIN } from '../../config/math';
import { fmt } from '../scene/symbols';

/** Paytable & rules: pays shown at the current bet, plus every special symbol and feature. */
export class Paytable {
  modal = makeModal('paytableModal', 'Trail Guide: Pays & Rules');
  private tabs: HTMLButtonElement[] = [];
  private pages: HTMLElement[] = [];
  page = 0;
  readonly pageCount = 4;

  constructor(private getBet: () => number, private click: () => void) {
    const names = ['Pays', 'Specials', 'Bonuses', 'Lines & Rules'];
    const bar = h('div', { class: 'tabs' });
    names.forEach((n, i) => {
      const b = h('button', { class: 'btn tab', onclick: () => { this.click(); this.show(i); } }, n) as HTMLButtonElement;
      this.tabs.push(b);
      bar.append(b);
    });
    const content = h('div', { class: 'pt-content' });
    for (let i = 0; i < names.length; i++) { const p = h('div', { class: 'pt-page' }); this.pages.push(p); content.append(p); }
    this.modal.modal.classList.add('wide');
    this.modal.body.append(bar, content);
  }

  open() { this.render(); this.show(this.page); this.modal.open(); }
  show(i: number) {
    this.page = i;
    this.tabs.forEach((t, k) => t.classList.toggle('on', k === i));
    this.pages.forEach((p, k) => (p.style.display = k === i ? 'block' : 'none'));
  }

  private render() {
    const bet = this.getBet();
    const img = (s: number) => h('img', { src: svgUrl(SYMBOL_SVGS[s]()), alt: SYMBOL_NAMES[s] });
    const card = (s: number) => h('div', { class: 'pay-card' }, img(s), h('div', { class: 'pay-name' }, SYMBOL_NAMES[s]),
      h('div', { class: 'pay-rows' }, ...[5, 4, 3].map((n) => h('div', {}, h('b', {}, `${n}×`), ' ', fmt(PAYTABLE[s][n - 3] * bet)))));
    // ---- pays
    const p0 = this.pages[0];
    p0.replaceChildren(
      h('h3', {}, 'High symbols'),
      h('div', { class: 'pay-grid' }, ...[SYM.BEAR, SYM.TENT, SYM.CANOE, SYM.BOOTS].map(card)),
      h('h3', {}, 'Low symbols'),
      h('div', { class: 'pay-grid five' }, ...[SYM.MUG, SYM.FLASHLIGHT, SYM.COMPASS, SYM.ACORN, SYM.TROUT].map(card)),
      h('p', { class: 'note' }, `Wins shown for the current bet of ${fmt(bet)}. Every pay is a multiple of the total bet, so the odds are the same at every bet.`),
    );
    // ---- specials
    const sp = (s: number, title: string, ...text: (string | HTMLElement)[]) => h('div', { class: 'special' }, img(s), h('div', {}, h('h4', {}, title), ...text.map((t) => (typeof t === 'string' ? h('p', {}, t) : t))));
    this.pages[1].replaceChildren(
      sp(SYM.WILD, 'Ranger Hat: WILD', 'Lands on reels 2, 3 and 4 only. Substitutes for every symbol except the Full Moon, the Trail Map and the Ember Coin.',
        h('p', {}, h('b', {}, 'Pays on its own: '), [5, 4, 3].map((n) => `${n}× ${fmt(PAYTABLE[SYM.WILD][n - 3] * bet)}`).join(' · '))),
      sp(SYM.MOON, 'Full Moon: SCATTER', '3, 4 or 5 Full Moons anywhere start Night-Sky Free Spins.'),
      sp(SYM.MAP, 'Trail Map: BONUS', 'Lands on reels 1, 3 and 5 only. One on each of those reels starts the Trail Map pick bonus.'),
      sp(SYM.COIN, 'Ember Coin', `Each coin shows a prize from 1× to 15× the bet, or a MINI, MINOR or MAJOR jackpot. ${HOLD_SPIN.triggerCount} or more coins anywhere start Campfire Hold & Spin, where the coins pay.`),
    );
    // ---- bonuses
    const jp = (k: keyof typeof JACKPOTS) => h('div', { class: 'jp ' + k.toLowerCase() }, h('div', {}, k), h('b', {}, fmt(JACKPOTS[k] * bet)));
    this.pages[2].replaceChildren(
      h('h3', {}, 'Campfire Hold & Spin'),
      h('p', {}, `${HOLD_SPIN.triggerCount} or more Ember Coins start it. The coins lock in place, everything else clears, and you get 3 respins: press SPIN for each one. Every new coin locks and resets the respins to 3. When the respins run out (or the grid is full), every coin pays its value.`),
      h('p', {}, h('b', {}, 'Sasquatch Stomp: '), 'on a respin where no coin lands, the Sasquatch may stomp out of the trees. The ground shakes and 1 to 3 Ember Coins tumble into empty spots, and the respins go back to 3. He can stomp once per feature.'),
      h('div', { class: 'jp-row' }, jp('MINI'), jp('MINOR'), jp('MAJOR'), jp('GRAND')),
      h('p', {}, 'MINI 20×, MINOR 50× and MAJOR 200× land on special coins. Fill all 15 spots to win the GRAND, 1,000× the bet, on top of every coin.'),
      h('h3', {}, 'Trail Map Pick Bonus'),
      h('p', {}, 'Trail Maps on reels 1, 3 and 5 open a hiking map of the ridge with 12 hidden spots. Tap a spot (or press SPIN to pick one for you). Spots hide prizes (2× to 25× the bet), +1 Pick, a ×2 Multiplier for the final total, Bear Spray, and Bears. You start with 3 picks and nothing can end the hike during them. Each +1 Pick adds a pick; the hike ends when your picks run out, or when you meet a Bear without Bear Spray. Bear Spray scares off one Bear. You keep everything you found either way.'),
      h('h3', {}, 'Night-Sky Free Spins'),
      h('p', {}, '3, 4 or 5 Full Moons award 8, 12 or 15 free spins under a starry sky; press SPIN for each one. On any free spin a Shooting Star can streak across and drop 1 to 3 Wild Multipliers (×2, ×3 or ×5) onto the reels. When several multipliers sit on one winning line they multiply together. 3 more Moons during the feature add +5 spins.'),
    );
    // ---- lines & rules
    const lineSvg = (rows: number[], i: number) => {
      let cells = '';
      for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) cells += `<rect x="${r * 14 + 1}" y="${row * 14 + 1}" width="12" height="12" rx="2" fill="${rows[r] === row ? '#ffb347' : '#3a2a1a'}"/>`;
      return h('div', { class: 'line-cell' }, h('img', { src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="70" height="42" viewBox="0 0 70 42">${cells}</svg>`), alt: '' }), h('span', {}, String(i + 1)));
    };
    this.pages[3].replaceChildren(
      h('div', { class: 'lines' }, ...PAYLINES.map(lineSvg)),
      h('ul', { class: 'rules' },
        h('li', {}, '5 reels × 3 rows, 25 fixed paylines. Wins of 3 or more matching symbols pay left to right, starting on reel 1.'),
        h('li', {}, 'Only the highest win on each line is paid. Wins on different lines are added.'),
        h('li', {}, `Win celebrations: ${WIN_TIERS.slice().reverse().map((t) => `${t.name} ${t.x}×`).join(', ')} the bet.`),
        h('li', {}, `The most one spin can win, features included, is ${MAX_WIN_X.toLocaleString()}× the bet.`),
        h('li', {}, 'Autoplay stops on any bonus. Turbo speeds up the reels and animations; it does not change the odds.'),
        h('li', {}, 'Credits or dollars: the denomination sets what one credit is worth. It changes the bet size, never the odds.'),
        h('li', {}, 'Buy a Bonus (BUY): Campfire Hold & Spin, Night-Sky Free Spins or the Trail Map for a set price. A bought feature starts from a real triggering spin, so it plays and pays exactly like one that lands by itself.'),
        h('li', {}, 'The Camp Log (the chart button) keeps your records for this session and for all time. Menu & Settings has the sound levels and a reduced-motion option.'),
        h('li', {}, 'Out of play money? Press + Add on the balance for more (up to $1,000 at a time), or Reset to start again.'),
        h('li', {}, 'Play money only. Nothing in this game has cash value.')),
    );
  }
}
