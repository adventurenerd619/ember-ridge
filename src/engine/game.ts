/**
 * Ember Ridge game engine: pure logic shared by the game, the tests and the simulator.
 *
 * Every play returns a complete, already-settled result. The renderer only replays it,
 * so a win is credited and saved before any animation starts.
 *
 * All win values inside the engine are in x bet; `amount` fields are x bet * bet.
 */
import {
  SYM, PAYTABLE, PAYLINES, REELS, ROWS, BASE_COUNTS, STRIP_SEED, SPECIAL_GAP, COIN_STACK, COIN_VALUES, MAX_WIN_X, HOLD_SPIN, JACKPOTS, TRAIL, FREE_SPINS, FS_COUNTS, BONUS_BUY,
  type Sym, type JackpotTier,
} from '../config/math';
import { makeRng, pickWeighted, type Rng } from './rng';

export type Board = Sym[][]; // board[reel][row], row 0 = top
export type Cell = [reel: number, row: number];

// ======================= reel strips =======================

/** Builds one strip from symbol counts: seeded shuffle, repaired until special symbols are spaced apart. */
export function buildStrip(counts: number[], rng: Rng): Sym[] {
  const syms: Sym[] = [];
  counts.forEach((n, s) => { for (let i = 0; i < n; i++) syms.push(s); });
  const ok = (a: Sym[]) => {
    for (const [sym, gap] of Object.entries(SPECIAL_GAP)) {
      const s = Number(sym);
      const pos = a.map((x, i) => (x === s ? i : -1)).filter((i) => i >= 0);
      for (let i = 0; i < pos.length; i++) {
        const next = i + 1 < pos.length ? pos[i + 1] : pos[0] + a.length;
        if (pos.length > 1 && next - pos[i] < gap) return false;
      }
    }
    // no three identical symbols in a row (keeps the strips looking varied); Ember Coins may stack to COIN_STACK
    for (let i = 0; i < a.length; i++) {
      const max = a[i] === SYM.COIN ? COIN_STACK : 2;
      let n = 1;
      while (n <= max && a[(i + n) % a.length] === a[i]) n++;
      if (n > max) return false;
    }
    return true;
  };
  for (let attempt = 0; attempt < 100000; attempt++) {
    for (let i = syms.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [syms[i], syms[j]] = [syms[j], syms[i]];
    }
    if (ok(syms)) return syms.slice();
  }
  throw new Error('could not build a strip with the required spacing');
}

/** Each reel has its own seed, so changing one reel's counts leaves the other strips as they are. */
export function buildStrips(counts: number[][], seed: number): Sym[][] {
  return counts.map((c, i) => buildStrip(c, makeRng(seed + 7919 * (i + 1))));
}
export const STRIPS: Sym[][] = buildStrips(BASE_COUNTS, STRIP_SEED);
export const FS_STRIPS: Sym[][] = buildStrips(FS_COUNTS, STRIP_SEED + 1);

/** The 3 visible symbols of a reel stopped at `stop` (stop = top row). */
export const windowAt = (strip: Sym[], stop: number): Sym[] => [0, 1, 2].map((i) => strip[(stop + i) % strip.length]);

// ======================= line evaluation =======================

export interface LineWin {
  /** payline index 0..24 */
  line: number;
  sym: Sym;
  count: number;
  /** pay in x bet (multipliers applied) */
  pay: number;
  cells: Cell[];
  /** product of the Wild Multipliers on the winning symbols (1 = none) */
  mult?: number;
}

/**
 * Evaluates the 25 paylines left to right. Highest win per line counts; Wild pays on its own if that is higher.
 * `mults` (free spins) holds the Wild Multipliers: a line's pay is multiplied by every multiplier on its
 * winning symbols, so a x2 and a x3 on one line make x6.
 */
export function evalLines(board: Board, mults?: number[][] | null): LineWin[] {
  const wins: LineWin[] = [];
  PAYLINES.forEach((rows, line) => {
    const syms = rows.map((row, reel) => board[reel][row]);
    const m = (n: number) => { let p = 1; if (mults) for (let r = 0; r < n; r++) p *= mults[r][rows[r]] || 1; return p; };
    let wildRun = 0;
    while (wildRun < REELS && syms[wildRun] === SYM.WILD) wildRun++;
    const wildBase = wildRun >= 3 ? PAYTABLE[SYM.WILD][wildRun - 3] : 0;
    const wildMult = wildBase ? m(wildRun) : 1;
    const target = syms.find((s) => s !== SYM.WILD);
    let subBase = 0, subCount = 0, subMult = 1;
    if (target !== undefined && target < SYM.WILD) {
      while (subCount < REELS && (syms[subCount] === target || syms[subCount] === SYM.WILD)) subCount++;
      if (subCount >= 3) { subBase = PAYTABLE[target][subCount - 3]; subMult = m(subCount); }
    }
    const wildPay = wildBase * wildMult, subPay = subBase * subMult;
    if (wildPay === 0 && subPay === 0) return;
    const useWild = wildPay >= subPay;
    const count = useWild ? wildRun : subCount;
    wins.push({
      line, sym: useWild ? SYM.WILD : target!, count, pay: useWild ? wildPay : subPay,
      cells: rows.slice(0, count).map((row, reel) => [reel, row] as Cell),
      mult: useWild ? wildMult : subMult,
    });
  });
  return wins;
}

export const countSym = (board: Board, s: Sym) => board.reduce((n, col) => n + col.filter((x) => x === s).length, 0);
export const reelHas = (board: Board, reel: number, s: Sym) => board[reel].includes(s);

// ======================= Ember Coins =======================

/** A coin's prize: x bet, plus the jackpot it shows (MINI / MINOR / MAJOR), if any. */
export interface Coin { value: number; jackpot?: JackpotTier }
export type CoinGrid = (Coin | null)[][];

export const drawCoin = (rng: Rng): Coin => {
  const e = pickWeighted(rng, COIN_VALUES);
  return e.jackpot ? { value: e.value, jackpot: e.jackpot } : { value: e.value };
};
/** Gives every Ember Coin on the board its value. */
export function coinsFor(rng: Rng, board: Board): CoinGrid {
  return board.map((col) => col.map((s) => (s === SYM.COIN ? drawCoin(rng) : null)));
}

// ======================= Campfire Hold & Spin =======================

export interface HoldRespin {
  /** coins that landed on this respin: [reel, row, coin] */
  /** coins that landed on this respin: [reel, row, coin] */
  landed: [number, number, Coin][];
  /** Sasquatch Stomp: on a respin with no coin, the coins he shook loose (null = no stomp) */
  stomp: [number, number, Coin][] | null;
  /** respins left after this one (reset to HOLD_SPIN.respins when a coin lands or he stomps) */
  left: number;
}
export interface HoldSpinResult {
  /** the coins that started the feature (locked from the trigger board) */
  start: CoinGrid;
  respins: HoldRespin[];
  /** every coin at the end */
  final: CoinGrid;
  /** sum of coin values in x bet (jackpot coins count their jackpot) */
  coinTotal: number;
  /** all 15 spots filled: the GRAND is added */
  grand: boolean;
  /** coin total + GRAND, in x bet, before the max-win cap */
  win: number;
  jackpots: JackpotTier[];
}

export const countCoins = (g: CoinGrid) => g.reduce((n, col) => n + col.filter(Boolean).length, 0);

/**
 * Plays Campfire Hold & Spin from the coins on the trigger board. `landBoost` (debug only) raises the
 * land chance so a full grid can be shown on demand.
 */
export function playHoldSpin(rng: Rng, start: CoinGrid, landBoost = 0, stompBoost = 0): HoldSpinResult {
  const grid: CoinGrid = start.map((c) => c.slice());
  const respins: HoldRespin[] = [];
  let left = HOLD_SPIN.respins, stomps = 0;
  const cells = REELS * ROWS;
  while (left > 0 && countCoins(grid) < cells) {
    const locked = countCoins(grid);
    const p = Math.min(1, HOLD_SPIN.landChance + HOLD_SPIN.heatPerCoin * locked + landBoost);
    const landed: [number, number, Coin][] = [];
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) {
      if (grid[r][row]) continue;
      if (rng() < p) { const c = drawCoin(rng); grid[r][row] = c; landed.push([r, row, c]); }
    }
    // a respin with no coin: the Sasquatch may stomp 1-3 coins loose into empty spots
    let stomp: [number, number, Coin][] | null = null;
    if (!landed.length && stomps < HOLD_SPIN.maxStomps && rng() < Math.min(1, HOLD_SPIN.stompChance + stompBoost)) {
      stomps++;
      const empty: [number, number][] = [];
      for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) if (!grid[r][row]) empty.push([r, row]);
      const n = Math.min(empty.length, pickWeighted(rng, HOLD_SPIN.stompCoins).n);
      stomp = [];
      for (let k = 0; k < n; k++) {
        const [r, row] = empty.splice(Math.floor(rng() * empty.length), 1)[0];
        const c = drawCoin(rng);
        grid[r][row] = c;
        stomp.push([r, row, c]);
      }
    }
    left = landed.length || stomp ? HOLD_SPIN.respins : left - 1;
    respins.push({ landed, stomp, left });
  }
  const all = grid.flat().filter((c): c is Coin => !!c);
  const coinTotal = all.reduce((s, c) => s + c.value, 0);
  const grand = all.length === cells;
  const jackpots = all.filter((c) => c.jackpot).map((c) => c.jackpot!) as JackpotTier[];
  if (grand) jackpots.push('GRAND');
  return { start, respins, final: grid, coinTotal, grand, win: coinTotal + (grand ? JACKPOTS.GRAND : 0), jackpots };
}

// ======================= Night-Sky Free Spins =======================

export interface FreeSpin {
  stops: number[];
  /** the board as the reels land */
  landed: Board;
  /** Wild Multipliers a Shooting Star dropped: [reel, row, x] (empty = no star this spin) */
  star: [number, number, number][];
  /** the board after the star (dropped cells are Wilds) */
  board: Board;
  /** multiplier per cell (0 = none) */
  mults: number[][];
  lines: LineWin[];
  /** win of this spin in x bet */
  win: number;
  moons: number;
  /** 3+ Moons: +retriggerSpins */
  retrigger: boolean;
  /** spins left after this one */
  left: number;
  /** total spins awarded so far (grows on a retrigger) */
  awarded: number;
}
export interface FreeSpinsResult {
  moons: number;
  /** spins awarded by the trigger */
  initial: number;
  spins: FreeSpin[];
  retriggers: number;
  /** total win in x bet */
  win: number;
}

/** Free spins awarded for this many Moons (3, 4, 5+). */
export const fsAward = (moons: number) => FREE_SPINS.awards[Math.min(FREE_SPINS.awards.length - 1, moons - 3)];

/** One free spin: land the reels, maybe a Shooting Star, then pay the lines. `starAlways` (debug) forces a star. */
export function playFreeSpin(rng: Rng, starAlways = false) {
  const stops = FS_STRIPS.map((s) => Math.floor(rng() * s.length));
  const landed: Board = FS_STRIPS.map((s, r) => windowAt(s, stops[r]));
  const board = landed.map((c) => c.slice());
  const mults = Array.from({ length: REELS }, () => [0, 0, 0]);
  const star: [number, number, number][] = [];
  if (starAlways || rng() < FREE_SPINS.starChance) {
    const n = pickWeighted(rng, FREE_SPINS.starDrops).n;
    // any cell except a Moon (the scatter stays where it landed)
    const open: Cell[] = [];
    for (let r = 0; r < REELS; r++) for (let row = 0; row < ROWS; row++) if (board[r][row] !== SYM.MOON) open.push([r, row]);
    for (let k = 0; k < n && open.length; k++) {
      const [r, row] = open.splice(Math.floor(rng() * open.length), 1)[0];
      const x = pickWeighted(rng, FREE_SPINS.multipliers).x;
      board[r][row] = SYM.WILD;
      mults[r][row] = x;
      star.push([r, row, x]);
    }
  }
  const lines = evalLines(board, mults);
  const moons = countSym(board, SYM.MOON);
  return { stops, landed, star, board, mults, lines, win: lines.reduce((s, w) => s + w.pay, 0), moons };
}

/** Plays Night-Sky Free Spins to the end. */
export function playFreeSpins(rng: Rng, moons: number, force?: { star?: boolean; retrigger?: boolean }): FreeSpinsResult {
  const initial = fsAward(moons);
  let left = initial, awarded = initial, retriggers = 0, win = 0, forcedRetrigger = false;
  const spins: FreeSpin[] = [];
  while (left > 0 && spins.length < FREE_SPINS.maxSpins) {
    let s = playFreeSpin(rng, force?.star);
    if (force?.retrigger && !forcedRetrigger) {
      for (let i = 0; i < 100000 && s.moons < 3; i++) s = playFreeSpin(rng, force?.star);
      forcedRetrigger = true;
    }
    left--;
    const retrigger = s.moons >= 3 && awarded + FREE_SPINS.retriggerSpins <= FREE_SPINS.maxSpins;
    if (retrigger) { left += FREE_SPINS.retriggerSpins; awarded += FREE_SPINS.retriggerSpins; retriggers++; }
    win += s.win;
    spins.push({ ...s, retrigger, left, awarded });
  }
  return { moons, initial, spins, retriggers, win };
}

// ======================= Trail Map pick bonus =======================

export type TrailItem =
  | { kind: 'prize'; value: number }
  | { kind: 'pick' } | { kind: 'mult'; x: number } | { kind: 'spray' } | { kind: 'bear' };
export interface TrailPick {
  item: TrailItem;
  /** prize total (x bet, before the multiplier) after this pick */
  total: number;
  picksLeft: number;
  mult: number;
  /** holding Bear Spray after this pick */
  spray: boolean;
  /** a Bear was met and Bear Spray scared it off */
  sprayed?: boolean;
}
export interface TrailResult {
  /** the 12 hidden items in the order they are revealed: picks first, then the spots never reached */
  order: TrailItem[];
  picks: TrailPick[];
  prizeTotal: number;
  mult: number;
  /** prizeTotal x mult, in x bet */
  win: number;
  /** a Bear ended the hike (otherwise the picks ran out) */
  bearEnded: boolean;
}

/** The hidden items, shuffled so no Bear can be among the first `startPicks` reveals. */
export function trailOrder(rng: Rng): TrailItem[] {
  const items: TrailItem[] = [];
  const n = TRAIL.items;
  for (let i = 0; i < n.prize; i++) items.push({ kind: 'prize', value: pickWeighted(rng, TRAIL.prizes).value });
  for (let i = 0; i < n.pick; i++) items.push({ kind: 'pick' });
  for (let i = 0; i < n.mult; i++) items.push({ kind: 'mult', x: TRAIL.multX });
  for (let i = 0; i < n.spray; i++) items.push({ kind: 'spray' });
  const safe = items.slice();
  for (let i = safe.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [safe[i], safe[j]] = [safe[j], safe[i]]; }
  // the first startPicks reveals come from the safe items; Bears are shuffled in among the rest
  const head = safe.slice(0, TRAIL.startPicks);
  const tail: TrailItem[] = safe.slice(TRAIL.startPicks);
  for (let i = 0; i < n.bear; i++) tail.push({ kind: 'bear' });
  for (let i = tail.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [tail[i], tail[j]] = [tail[j], tail[i]]; }
  return [...head, ...tail];
}

/** Plays the hike from a shuffled order: each pick reveals the next item. */
export function playTrail(rng: Rng, order: TrailItem[] = trailOrder(rng)): TrailResult {
  const picks: TrailPick[] = [];
  let left = TRAIL.startPicks, total = 0, mult = 1, spray = false, bearEnded = false, i = 0;
  while (left > 0 && i < order.length) {
    const item = order[i++];
    left--;
    let sprayed = false;
    if (item.kind === 'prize') total += item.value;
    else if (item.kind === 'pick') left++;
    else if (item.kind === 'mult') mult *= item.x;
    else if (item.kind === 'spray') spray = true;
    else if (item.kind === 'bear') {
      if (spray) { spray = false; sprayed = true; }
      else bearEnded = true;
    }
    picks.push({ item, total, picksLeft: bearEnded ? 0 : left, mult, spray, ...(sprayed ? { sprayed } : {}) });
    if (bearEnded) break;
  }
  return { order, picks, prizeTotal: total, mult, win: total * mult, bearEnded };
}

// ======================= one spin =======================

/** Debug: the next spin re-rolls until the event happens (see playSpin). */
export interface ForceOptions {
  hold?: boolean; grand?: boolean; jackpot?: Exclude<JackpotTier, 'GRAND'>;
  /** Hold & Spin with at least one Sasquatch Stomp */
  stomp?: boolean;
  /** Trail Maps on reels 1, 3, 5; with `trail`, the hike is replayed until it matches */
  map?: boolean; trail?: (t: TrailResult) => boolean;
  /** this many Moons (3+) start free spins; star = a Shooting Star on every free spin; retrigger = at least one +5 */
  moons?: number; star?: boolean; retrigger?: boolean;
}

export interface SpinResult {
  bet: number;
  /** what it cost: the bet, or the bonus-buy price */
  cost: number;
  /** the feature bought (null for a paid spin) */
  bought: BuyKind | null;
  stops: number[];
  board: Board;
  coins: CoinGrid;
  lines: LineWin[];
  /** line wins in x bet */
  lineWin: number;
  /** total win in x bet (capped) */
  winX: number;
  /** total win in money */
  amount: number;
  /** what the board shows (features are added in later phases) */
  moons: number;
  maps: boolean;
  coinCount: number;
  /** enough Ember Coins landed to start Campfire Hold & Spin */
  holdTrigger: boolean;
  /** the feature, already played */
  hold: HoldSpinResult | null;
  /** the Trail Map bonus, already played */
  trail: TrailResult | null;
  /** Night-Sky Free Spins, already played */
  fs: FreeSpinsResult | null;
  /** the max-win cap cut the total */
  capped: boolean;
  /** reel index from which the remaining reels slow down for anticipation (-1 = none) */
  anticipateFrom: number;
}

const money = (x: number, bet: number) => Math.round(x * bet * 1e6) / 1e6;

/**
 * Where anticipation starts: the first reel after 2 Moons have landed (more Moons could still come),
 * or reel 5 when Maps sit on reels 1 and 3.
 */
export function anticipation(board: Board): number {
  let moons = 0, from = -1;
  for (let r = 0; r < REELS - 1; r++) {
    moons += board[r].filter((s) => s === SYM.MOON).length;
    if (moons >= 2) { from = r + 1; break; }
  }
  const mapFrom = reelHas(board, 0, SYM.MAP) && reelHas(board, 2, SYM.MAP) ? 4 : -1;
  if (from < 0) return mapFrom;
  if (mapFrom < 0) return from;
  return Math.min(from, mapFrom);
}

/** Trail Maps on reels 1, 3 and 5. */
export const mapsOn = (b: Board) => reelHas(b, 0, SYM.MAP) && reelHas(b, 2, SYM.MAP) && reelHas(b, 4, SYM.MAP);

/** One base-game board, before any feature is played. */
function spinBoard(rng: Rng, strips: Sym[][]) {
  const stops = strips.map((s) => Math.floor(rng() * s.length));
  const board: Board = strips.map((s, r) => windowAt(s, stops[r]));
  return { stops, board, coins: coinsFor(rng, board) };
}

/**
 * One paid base-game spin, with any feature it triggers played to the end.
 * `force` (debug) re-rolls the board until the requested event happens.
 */
export function playSpin(rng: Rng, bet: number, force?: ForceOptions | null, strips: Sym[][] = STRIPS): SpinResult {
  return settleBoard(rng, bet, bet, null, findBoard(rng, force, strips), force);
}

// ======================= bonus buy =======================

/** The features that can be bought, and what each costs in x bet (priced by `npm run sim:buy`). */
export type BuyKind = 'hold' | 'fs' | 'trail';
export const buyCost = (kind: BuyKind, bet: number) => money(BONUS_BUY[kind], bet);
const triggers: Record<BuyKind, (b: Board) => boolean> = {
  hold: (b) => countSym(b, SYM.COIN) >= HOLD_SPIN.triggerCount,
  fs: (b) => countSym(b, SYM.MOON) >= 3,
  trail: (b) => mapsOn(b),
};

/**
 * A bought feature: base-game boards are drawn until one starts the feature, and that board is
 * settled exactly like a paid spin (its line wins and anything else it starts are paid too). So a
 * bought feature is a natural trigger, chosen for you; it costs BONUS_BUY[kind] x bet instead of the bet.
 */
export function playBonusBuy(rng: Rng, bet: number, kind: BuyKind, force?: ForceOptions | null): SpinResult {
  let found = spinBoard(rng, STRIPS);
  for (let i = 0; i < 5000000 && !triggers[kind](found.board); i++) found = spinBoard(rng, STRIPS);
  return settleBoard(rng, bet, buyCost(kind, bet), kind, found, force);
}

/** A base-game board; `force` (debug) re-rolls it until the requested trigger shows. */
function findBoard(rng: Rng, force: ForceOptions | null | undefined, strips: Sym[][]) {
  let { stops, board, coins } = spinBoard(rng, strips);
  if (force?.hold || force?.grand || force?.jackpot || force?.stomp) {
    for (let i = 0; i < 200000 && countSym(board, SYM.COIN) < HOLD_SPIN.triggerCount; i++) ({ stops, board, coins } = spinBoard(rng, strips));
  }
  if (force?.moons) {
    const want = force.moons;
    for (let i = 0; i < 2000000 && countSym(board, SYM.MOON) !== want; i++) ({ stops, board, coins } = spinBoard(rng, strips));
  }
  if (force?.map) {
    for (let i = 0; i < 200000 && !mapsOn(board); i++) ({ stops, board, coins } = spinBoard(rng, strips));
  }
  return { stops, board, coins };
}

/** Pays a board: its line wins, then every feature it starts, played to the end. */
function settleBoard(rng: Rng, bet: number, cost: number, bought: BuyKind | null,
  { stops, board, coins }: { stops: number[]; board: Board; coins: CoinGrid }, force?: ForceOptions | null): SpinResult {
  const lines = evalLines(board);
  const lineWin = lines.reduce((s, w) => s + w.pay, 0);
  const coinCount = countSym(board, SYM.COIN);
  const holdTrigger = coinCount >= HOLD_SPIN.triggerCount;
  let hold: HoldSpinResult | null = null;
  if (holdTrigger) {
    hold = playHoldSpin(rng, coins, force?.grand ? 0.35 : 0, force?.stomp ? 0.5 : 0);
    // debug: replay the feature (same trigger) until it shows the requested result
    const stomped = (h: HoldSpinResult) => h.respins.some((s) => s.stomp);
    for (let i = 0; i < 20000 && force && ((force.grand && !hold.grand) || (force.jackpot && !hold.jackpots.includes(force.jackpot)) || (force.stomp && !stomped(hold))); i++) {
      hold = playHoldSpin(rng, coins, force.grand ? 0.35 : 0, force.stomp ? 0.5 : 0);
    }
  }
  let trail: TrailResult | null = null;
  if (mapsOn(board)) {
    trail = playTrail(rng);
    for (let i = 0; i < 20000 && force?.trail && !force.trail(trail); i++) trail = playTrail(rng);
  }
  const moons = countSym(board, SYM.MOON);
  const fs = moons >= 3 ? playFreeSpins(rng, moons, force ?? undefined) : null;
  const raw = lineWin + (hold ? hold.win : 0) + (trail ? trail.win : 0) + (fs ? fs.win : 0);
  const winX = Math.min(MAX_WIN_X, raw);
  return {
    bet, cost, bought, stops, board, coins, lines, lineWin, winX, amount: money(winX, bet),
    moons,
    maps: mapsOn(board),
    coinCount, holdTrigger, hold, trail, fs, capped: raw > MAX_WIN_X,
    anticipateFrom: anticipation(board),
  };
}

/** Strips as two-letter codes (for `npm run strips`). */
export function stripText(strips = STRIPS, codes: string[]) {
  return strips.map((s, i) => `Reel ${i + 1} (${s.length}): ${s.map((x) => codes[x]).join(' ')}`).join('\n');
}
// re-exported for convenience
export { ROWS };
