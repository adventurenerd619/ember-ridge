/**
 * Play records, kept for this session and for all time (as in Sakura Fortune, with Ember Ridge's
 * own features). A result is recorded when it is settled, before anything animates, so the
 * records always match the balance. Money is in dollars.
 */
import type { SpinResult, BuyKind } from '../engine/game';
import { countCoins } from '../engine/game';
import { WIN_TIERS } from '../config/math';

export interface HallEntry { amount: number; x: number; bet: number; date: string; feature: string }
export interface StatsBlock {
  spins: number; wagered: number; won: number; hits: number;
  fundsAdded: number;
  buys: Record<BuyKind, number>; buySpent: number;
  biggestWin: number; biggestWinX: number;
  curWinless: number; longestWinless: number; curWinStreak: number; bestWinStreak: number;
  timeMs: number;
  holdNatural: number; holdBought: number; holdWin: number; holdBest: number; holdMostCoins: number; stomps: number;
  jackpots: Record<'MINI' | 'MINOR' | 'MAJOR' | 'GRAND', number>;
  fsNatural: number; fsBought: number; fsWin: number; fsBest: number; fsSpins: number; fsRetriggers: number; fsStars: number; fsBestMult: number;
  trailNatural: number; trailBought: number; trailWin: number; trailBest: number; trailPicks: number; bearEnds: number; sprays: number; doubles: number;
  tiers: Record<string, number>;
  hall: HallEntry[];
  /** balance after each result (the last 500) */
  balance: number[];
  /** results by size: none, under 1x, 1-5x, 5-15x, 15-60x, 60x+ */
  winDist: number[];
  debugActions: number;
  startBalance: number;
}

export function newStats(startBalance = 0): StatsBlock {
  return {
    spins: 0, wagered: 0, won: 0, hits: 0, fundsAdded: 0, buys: { hold: 0, fs: 0, trail: 0 }, buySpent: 0,
    biggestWin: 0, biggestWinX: 0, curWinless: 0, longestWinless: 0, curWinStreak: 0, bestWinStreak: 0, timeMs: 0,
    holdNatural: 0, holdBought: 0, holdWin: 0, holdBest: 0, holdMostCoins: 0, stomps: 0, jackpots: { MINI: 0, MINOR: 0, MAJOR: 0, GRAND: 0 },
    fsNatural: 0, fsBought: 0, fsWin: 0, fsBest: 0, fsSpins: 0, fsRetriggers: 0, fsStars: 0, fsBestMult: 1,
    trailNatural: 0, trailBought: 0, trailWin: 0, trailBest: 0, trailPicks: 0, bearEnds: 0, sprays: 0, doubles: 0,
    tiers: Object.fromEntries(WIN_TIERS.map((t) => [t.name, 0])),
    hall: [], balance: [], winDist: [0, 0, 0, 0, 0, 0], debugActions: 0, startBalance,
  };
}

/** Fills in fields an older save doesn't have. */
export function upgradeStats(s: any, start = 0): StatsBlock {
  const base = newStats(start);
  if (!s || typeof s !== 'object') return base;
  const merged: any = { ...base, ...s };
  for (const k of ['buys', 'jackpots', 'tiers'] as const) merged[k] = { ...(base as any)[k], ...(s[k] || {}) };
  for (const k of ['hall', 'balance', 'winDist'] as const) if (!Array.isArray(merged[k])) merged[k] = (base as any)[k];
  return merged;
}

export const BUY_NAMES: Record<BuyKind, string> = { hold: 'Campfire Hold & Spin', fs: 'Night-Sky Free Spins', trail: 'Trail Map' };

/** How a win came about, for the Best Wins list. */
export function featureLabel(r: SpinResult): string {
  const parts: string[] = [];
  if (r.bought) parts.push('Bonus Buy: ' + BUY_NAMES[r.bought]);
  if (r.hold && r.bought !== 'hold') parts.push('Hold & Spin');
  if (r.hold?.grand) parts.push('GRAND');
  if (r.fs && r.bought !== 'fs') parts.push(`Free Spins (${r.fs.moons} Moons)`);
  if (r.trail && r.bought !== 'trail') parts.push('Trail Map');
  if (!parts.length) parts.push(r.lines.length > 1 ? `Base game, ${r.lines.length} lines` : 'Base game');
  return parts.join(' · ');
}

const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Records a settled result in one stats block. */
export function recordResult(s: StatsBlock, r: SpinResult, balanceAfter: number) {
  const bought = !!r.bought, x = r.winX;
  if (!bought) s.spins++;
  s.wagered = r6(s.wagered + r.cost);
  s.won = r6(s.won + r.amount);
  if (r.bought) { s.buys[r.bought]++; s.buySpent = r6(s.buySpent + r.cost); }
  if (r.amount > s.biggestWin) { s.biggestWin = r.amount; s.biggestWinX = Math.round(x * 100) / 100; }
  if (!bought) {
    if (r.amount > 0) {
      s.hits++; s.curWinStreak++; s.curWinless = 0;
      s.bestWinStreak = Math.max(s.bestWinStreak, s.curWinStreak);
    } else {
      s.curWinless++; s.curWinStreak = 0;
      s.longestWinless = Math.max(s.longestWinless, s.curWinless);
    }
    s.winDist[x === 0 ? 0 : x < 1 ? 1 : x < 5 ? 2 : x < 15 ? 3 : x < 60 ? 4 : 5]++;
  }
  for (const t of WIN_TIERS) if (x >= t.x) { s.tiers[t.name] = (s.tiers[t.name] || 0) + 1; break; }
  const h = r.hold;
  if (h) {
    if (r.bought === 'hold') s.holdBought++; else s.holdNatural++;
    const w = r6(h.win * r.bet);
    s.holdWin = r6(s.holdWin + w); s.holdBest = Math.max(s.holdBest, w);
    s.holdMostCoins = Math.max(s.holdMostCoins, countCoins(h.final));
    s.stomps += h.respins.filter((k) => k.stomp).length;
    for (const j of h.jackpots) s.jackpots[j as keyof StatsBlock['jackpots']]++;
  }
  const f = r.fs;
  if (f) {
    if (r.bought === 'fs') s.fsBought++; else s.fsNatural++;
    const w = r6(f.win * r.bet);
    s.fsWin = r6(s.fsWin + w); s.fsBest = Math.max(s.fsBest, w);
    s.fsSpins += f.spins.length; s.fsRetriggers += f.retriggers;
    for (const sp of f.spins) {
      if (sp.star.length) s.fsStars++;
      for (const l of sp.lines) s.fsBestMult = Math.max(s.fsBestMult, l.mult ?? 1);
    }
  }
  const t = r.trail;
  if (t) {
    if (r.bought === 'trail') s.trailBought++; else s.trailNatural++;
    const w = r6(t.win * r.bet);
    s.trailWin = r6(s.trailWin + w); s.trailBest = Math.max(s.trailBest, w);
    s.trailPicks += t.picks.length;
    if (t.bearEnded) s.bearEnds++;
    s.sprays += t.picks.filter((p) => p.sprayed).length;
    if (t.mult > 1) s.doubles++;
  }
  if (r.amount > 0) {
    s.hall.push({ amount: r.amount, x: Math.round(x * 100) / 100, bet: r.bet, date: new Date().toISOString(), feature: featureLabel(r) });
    s.hall.sort((a, b) => b.amount - a.amount);
    if (s.hall.length > 10) s.hall.length = 10;
  }
  s.balance.push(r6(balanceAfter));
  if (s.balance.length > 500) s.balance.splice(0, s.balance.length - 500);
}
