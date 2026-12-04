import { h, makeModal } from './dom';
import { fmt, money } from '../scene/symbols';
import { BUY_NAMES, type StatsBlock } from '../stats';

const TABS = ['Overview', 'Features', 'Best Wins', 'Balance'];

/** The Camp Log: play records for this session and for all time (as in Sakura Fortune). */
export class StatsBook {
  modal = makeModal('statsBook', 'Camp Log');
  mode: 'session' | 'allTime' = 'session';
  tab = 0;
  tabs: HTMLButtonElement[] = [];
  modeBtn = h('button', { class: 'btn small' }) as HTMLButtonElement;
  resetBtn = h('button', { class: 'btn small red' }, 'Reset stats') as HTMLButtonElement;
  content = h('div', { class: 'sb-content' });
  constructor(private get: (m: 'session' | 'allTime') => StatsBlock, private sinceText: () => string, onReset: () => void, private click: () => void) {
    const bar = h('div', { class: 'tabs' });
    TABS.forEach((t, i) => {
      const b = h('button', { class: 'btn tab' }, t) as HTMLButtonElement;
      b.addEventListener('click', () => { this.click(); this.tab = i; this.render(); });
      this.tabs.push(b);
      bar.append(b);
    });
    this.modeBtn.addEventListener('click', () => { this.click(); this.mode = this.mode === 'session' ? 'allTime' : 'session'; this.render(); });
    this.resetBtn.addEventListener('click', () => onReset());
    this.modal.modal.classList.add('wide');
    this.modal.body.append(h('div', { class: 'sb-top' }, bar, this.modeBtn, this.resetBtn), this.content);
  }
  open() { this.render(); this.modal.open(); }
  isOpen() { return this.modal.isOpen(); }
  render() {
    const s = this.get(this.mode);
    this.tabs.forEach((b, i) => b.classList.toggle('on', i === this.tab));
    this.modeBtn.textContent = this.mode === 'session' ? 'This session ▸ All time' : 'All time ▸ This session';
    const c = this.content;
    c.replaceChildren();
    const unit = money.mode === 'credits' ? ' credits' : '';
    const amt = (x: number) => fmt(x) + unit;
    const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x)) + unit;
    const row = (k: string, v: string) => h('tr', {}, h('td', {}, k), h('td', {}, v));
    const table = (...rows: [string, string][]) => h('table', { class: 'stats' }, ...rows.map(([k, v]) => row(k, v)));
    const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + '%' : '—');
    const time = (ms: number) => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
    const oneIn = (n: number, of: number) => (n ? `${n.toLocaleString()} (1 in ${Math.round(of / n).toLocaleString()} spins)` : '0');
    if (this.mode === 'session') c.append(h('p', { class: 'note' }, this.sinceText()));
    if (this.tab === 0) {
      c.append(table(
        ['Spins', s.spins.toLocaleString()], ['Total bet', amt(s.wagered)], ['Total won', amt(s.won)],
        ['Net', signed(s.won - s.wagered)], ['Return', pct(s.won, s.wagered)], ['Hit rate', pct(s.hits, s.spins)],
        ['Biggest win', s.biggestWin ? `${amt(s.biggestWin)} (${s.biggestWinX.toLocaleString()}× bet)` : '—'],
        ['Longest dry spell', `${s.longestWinless} spins`], ['Best winning streak', `${s.bestWinStreak} spins`],
        ['Big / Mega / Epic wins', ['BIG WIN', 'MEGA WIN', 'EPIC WIN'].map((k) => s.tiers[k] || 0).join(' / ')],
        ['Play money added', amt(s.fundsAdded)], ['Time played', time(s.timeMs)],
        ['Debug actions (not counted)', String(s.debugActions)]));
    } else if (this.tab === 1) {
      c.append(h('h3', {}, 'Campfire Hold & Spin'), table(
        ['Triggered / bought', `${oneIn(s.holdNatural, s.spins)} / ${s.holdBought}`], ['Total won', amt(s.holdWin)], ['Best', amt(s.holdBest)],
        ['Most coins in one feature', `${s.holdMostCoins} of 15`], ['Sasquatch Stomps', String(s.stomps)],
        ['MINI / MINOR / MAJOR / GRAND', (['MINI', 'MINOR', 'MAJOR', 'GRAND'] as const).map((k) => s.jackpots[k]).join(' / ')]));
      c.append(h('h3', {}, 'Night-Sky Free Spins'), table(
        ['Triggered / bought', `${oneIn(s.fsNatural, s.spins)} / ${s.fsBought}`], ['Free spins played', s.fsSpins.toLocaleString()], ['Total won', amt(s.fsWin)], ['Best', amt(s.fsBest)],
        ['Shooting Stars', String(s.fsStars)], ['Retriggers (+5)', String(s.fsRetriggers)], ['Highest line multiplier', `×${s.fsBestMult}`]));
      c.append(h('h3', {}, 'Trail Map'), table(
        ['Triggered / bought', `${oneIn(s.trailNatural, s.spins)} / ${s.trailBought}`], ['Total won', amt(s.trailWin)], ['Best', amt(s.trailBest)],
        ['Spots picked', String(s.trailPicks)], ['×2 found', String(s.doubles)], ['Bears scared off with spray', String(s.sprays)], ['Hikes ended by a bear', String(s.bearEnds)]));
      c.append(h('h3', {}, 'Bonus buys'), table(
        [(Object.keys(BUY_NAMES) as (keyof typeof BUY_NAMES)[]).map((k) => BUY_NAMES[k]).join(' / '), `${s.buys.hold} / ${s.buys.fs} / ${s.buys.trail}`], ['Spent', amt(s.buySpent)]));
    } else if (this.tab === 2) {
      c.append(s.hall.length
        ? h('table', { class: 'stats hall' }, h('tr', {}, h('th', {}, 'Win'), h('th', {}, '× bet'), h('th', {}, 'Bet'), h('th', {}, 'How'), h('th', {}, 'When')),
          ...s.hall.map((e) => h('tr', {}, h('td', {}, amt(e.amount)), h('td', {}, e.x.toLocaleString()), h('td', {}, fmt(e.bet)), h('td', {}, e.feature), h('td', {}, new Date(e.date).toLocaleString()))))
        : h('p', {}, 'No wins recorded yet.'));
    } else {
      const pts = s.balance;
      if (pts.length < 2) { c.append(h('p', {}, 'Play a few spins to see your balance over time.')); return; }
      const W = 900, H = 300, min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
      const y = (v: number) => (H - ((v - min) / span) * (H - 24) - 12).toFixed(1);
      const d = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * W).toFixed(1)},${y(v)}`).join(' ');
      const wrap = h('div', { class: 'graph' });
      wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">
        <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb347" stop-opacity="0.35"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></linearGradient></defs>
        <rect width="${W}" height="${H}" fill="#120a04" rx="8"/>
        <path d="${d} L${W},${H} L0,${H} Z" fill="url(#bg)"/>
        <path d="${d}" fill="none" stroke="#ffb347" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
      c.append(h('p', { class: 'note' }, `Balance after each of the last ${pts.length} results · low ${amt(min)} · high ${amt(max)}`), wrap);
    }
  }
}
