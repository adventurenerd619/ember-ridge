/**
 * EMBER RIDGE - MATH CONFIGURATION
 * ------------------------------------------------------------
 * Every number that affects game outcomes lives in this file:
 * paytable, paylines, reel strips, Ember Coin values and jackpots,
 * Trail Map prizes, free spins awards and Wild multipliers, the
 * max-win cap and the win celebration tiers.
 *
 * After editing, run `npm run sim` to measure RTP.
 * All "x bet" values are multiples of the TOTAL bet per spin.
 */

// ---------- Symbols ----------
export const SYM = {
  BEAR: 0, TENT: 1, CANOE: 2, BOOTS: 3,
  MUG: 4, FLASHLIGHT: 5, COMPASS: 6, ACORN: 7, TROUT: 8,
  WILD: 9, MOON: 10, MAP: 11, COIN: 12,
} as const;
export type Sym = number;

export const SYMBOL_NAMES = [
  'Black Bear', 'Tent', 'Canoe', 'Hiking Boots',
  'Tin Mug', 'Flashlight', 'Compass', 'Acorn', 'Rainbow Trout',
  'Ranger Hat', 'Full Moon', 'Trail Map', 'Ember Coin',
];
/** Two-letter codes (strip printout, tests). */
export const SYMBOL_CODES = ['BE', 'TE', 'CA', 'BO', 'MU', 'FL', 'CO', 'AC', 'PI', 'WD', 'MO', 'MP', 'CN'];
export const NUM_SYMBOLS = 13;

/**
 * Line pays for 3 / 4 / 5 of a kind, written in LINE BETS (1 line bet = total bet / 25), so every
 * pay is a whole number of credits at every bet on the ladder. Moon, Map and Coin have no line pay.
 */
const LINE_PAYS: Record<number, [number, number, number]> = {
  [SYM.BEAR]: [75, 225, 800],
  [SYM.TENT]: [60, 140, 560],
  [SYM.CANOE]: [40, 110, 400],
  [SYM.BOOTS]: [32, 80, 280],
  [SYM.MUG]: [16, 40, 140],
  [SYM.FLASHLIGHT]: [15, 32, 110],
  [SYM.COMPASS]: [12, 28, 80],
  [SYM.ACORN]: [10, 22, 70],
  [SYM.TROUT]: [8, 16, 56],
  [SYM.WILD]: [140, 400, 1400],
};
/** The same pays in x TOTAL bet (what the engine uses). */
export const PAYTABLE: Record<number, [number, number, number]> = Object.fromEntries(
  Object.entries(LINE_PAYS).map(([s, p]) => [s, p.map((v) => v / 25) as [number, number, number]]),
);
export const isPaying = (s: Sym) => s <= SYM.WILD;

// ---------- Grid & paylines ----------
export const REELS = 5;
export const ROWS = 3;
/** 25 fixed paylines: row index (0 = top) on each reel, left to right. */
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
  [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1],
  [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 0, 2, 0, 0],
  [2, 2, 0, 2, 2], [1, 0, 2, 0, 1], [1, 2, 0, 2, 1], [0, 2, 2, 2, 0], [2, 0, 0, 0, 2],
];

// ---------- Bets & wallet ----------
/** Bet ladder in credits per spin; the dollar bet = credits x denomination. */
export const BET_CREDITS = [25, 50, 75, 100, 150, 250, 500];
export const DEFAULT_BET_INDEX = 0;
/** Denominations: dollar value of one credit. RTP is identical at every denomination. */
export const DENOMINATIONS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1];
export const DEFAULT_DENOM_INDEX = 0;
/** Starting (and Reset Balance) wallet in dollars: 10,000 credits at the 1¢ denomination. */
export const STARTING_BALANCE = 100;
/** Add Play Money: the quick amounts and the most one add can be, in dollars (as in Sakura Fortune). */
export const ADD_FUNDS_OPTIONS = [100, 500, 1000];
export const ADD_FUNDS_MAX = 1000;

// ---------- Bonus buy ----------
/**
 * Price of each feature in x bet. A bought feature starts from a real triggering board (see
 * playBonusBuy), so its value is the average natural trigger; prices are set from `npm run sim:buy`
 * so every buy returns about the same as the base game.
 */
export const BONUS_BUY = { hold: 35, fs: 50, trail: 27 };
/** target return of a bought feature: whole-number prices land each buy within 95.5%-97% (see sim-buy-report.txt) */
export const BUY_RTP = { min: 0.955, max: 0.97 };

// ---------- Reel strips ----------
/**
 * Symbol counts per reel (order = symbol ids 0..12). Strips are built deterministically
 * from these with STRIP_SEED. Ranger Hat Wild only on reels 2-4; Trail Map only on 1, 3, 5.
 * Run `npm run strips` to print the strips.
 */
//                        BE TE CA BO MU FL CO AC PI WD MO MP CN
export const BASE_COUNTS: number[][] = [
  [4, 5, 6, 7, 9, 10, 11, 11, 12, 0, 2, 5, 2],
  [4, 5, 6, 7, 9, 10, 11, 11, 11, 3, 2, 0, 3],
  [4, 5, 6, 7, 9, 10, 11, 11, 10, 3, 3, 5, 3],
  [4, 5, 6, 7, 9, 10, 11, 11, 11, 3, 2, 0, 3],
  [4, 5, 6, 7, 9, 10, 11, 11, 12, 0, 2, 5, 2],
];
export const STRIP_SEED = 20261203;
/** Ember Coins may stack up to this many in a row on a strip (other symbols: at most 2). */
export const COIN_STACK = 1;
/** Minimum distance on a strip between two Moons / two Maps / two Wilds. */
export const SPECIAL_GAP = { [SYM.MOON]: 5, [SYM.MAP]: 5, [SYM.WILD]: 3 } as Record<number, number>;

// ---------- Campfire Hold & Spin ----------
export const HOLD_SPIN = {
  /** this many Ember Coins anywhere on the reels start the feature */
  triggerCount: 3,
  /** respins at the start, and what every new coin resets the count to */
  respins: 3,
  /**
   * Chance that an empty spot catches a coin on one respin. The fire grows as coins lock:
   * each locked coin adds `heatPerCoin`, so a crowded grid fills a little faster.
   */
  landChance: 0.0355,
  heatPerCoin: 0.0005,
  /**
   * Sasquatch Stomp: on a respin where no coin lands, the Sasquatch may stomp out of the trees.
   * The ground shakes, 1-3 Ember Coins tumble into empty spots, and the respins reset.
   */
  stompChance: 0.12,
  /** at most this many stomps in one feature */
  maxStomps: 1,
  stompCoins: [{ n: 1, weight: 60 }, { n: 2, weight: 30 }, { n: 3, weight: 10 }],
};

// ---------- Night-Sky Free Spins ----------
export const FREE_SPINS = {
  /** 3 / 4 / 5 Full Moons award this many free spins */
  awards: [8, 12, 15],
  /** 3 or more Moons during the feature add this many spins */
  retriggerSpins: 5,
  /** safety limit on total free spins in one feature */
  maxSpins: 100,
  /** chance that a Shooting Star crosses on a free spin */
  starChance: 0.4,
  /** how many Wild Multipliers the star drops */
  starDrops: [{ n: 1, weight: 55 }, { n: 2, weight: 32 }, { n: 3, weight: 13 }],
  /** multiplier on each dropped Wild */
  multipliers: [{ x: 2, weight: 60 }, { x: 3, weight: 28 }, { x: 5, weight: 12 }],
};
/**
 * Free spins strips: no Ember Coins or Trail Maps (nothing else triggers inside the feature);
 * Ranger Hat Wilds on reels 2-4 as in the base game; Moons for the +5 retrigger.
 */
//                        BE TE CA BO MU FL CO AC PI WD MO MP CN
export const FS_COUNTS: number[][] = [
  [5, 6, 7, 8, 9, 10, 11, 11, 12, 0, 2, 0, 0],
  [5, 6, 7, 8, 9, 10, 11, 11, 12, 4, 2, 0, 0],
  [5, 6, 7, 8, 9, 10, 11, 11, 12, 4, 2, 0, 0],
  [5, 6, 7, 8, 9, 10, 11, 11, 12, 4, 2, 0, 0],
  [5, 6, 7, 8, 9, 10, 11, 11, 12, 0, 2, 0, 0],
];

// ---------- Trail Map pick bonus ----------
export type TrailKind = 'prize' | 'pick' | 'mult' | 'spray' | 'bear';
export const TRAIL = {
  /** hidden spots on the map */
  spots: 12,
  /** picks at the start; nothing can end the hike during these */
  startPicks: 3,
  /** what is hidden on the map (must add up to `spots`) */
  items: { prize: 4, pick: 4, mult: 1, spray: 1, bear: 2 } as Record<TrailKind, number>,
  /** the multiplier token (applies to the final total) */
  multX: 2,
  /** prize values in x total bet, and their weights */
  prizes: [
    { value: 2, weight: 4 }, { value: 3, weight: 5 }, { value: 4, weight: 6 }, { value: 5, weight: 7 },
    { value: 6, weight: 8 }, { value: 8, weight: 10 }, { value: 10, weight: 11 }, { value: 12, weight: 11 },
    { value: 15, weight: 11 }, { value: 20, weight: 9 }, { value: 25, weight: 7 },
  ],
};

// ---------- Ember Coins ----------
export type JackpotTier = 'MINI' | 'MINOR' | 'MAJOR' | 'GRAND';
export const JACKPOT_TIERS: JackpotTier[] = ['MINI', 'MINOR', 'MAJOR', 'GRAND'];
/** Fixed jackpots in x total bet (GRAND = fill all 15 spots in Campfire Hold & Spin). */
export const JACKPOTS: Record<JackpotTier, number> = { MINI: 20, MINOR: 50, MAJOR: 200, GRAND: 1000 };

/** Value of each Ember Coin that lands: x total bet, or a jackpot coin. */
export interface CoinEntry { value: number; jackpot?: Exclude<JackpotTier, 'GRAND'>; weight: number }
export const COIN_VALUES: CoinEntry[] = [
  { value: 1, weight: 100 },
  { value: 2, weight: 160 },
  { value: 3, weight: 170 },
  { value: 4, weight: 130 },
  { value: 5, weight: 120 },
  { value: 8, weight: 80 },
  { value: 10, weight: 55 },
  { value: 15, weight: 30 },
  { value: 20, jackpot: 'MINI', weight: 12 },
  { value: 50, jackpot: 'MINOR', weight: 4 },
  { value: 200, jackpot: 'MAJOR', weight: 0.7 },
];

// ---------- Caps & presentation ----------
export const MAX_WIN_X = 5000;
/** Win celebration tiers in x bet (highest first). */
export const WIN_TIERS = [
  { name: 'EPIC WIN', x: 60 },
  { name: 'MEGA WIN', x: 30 },
  { name: 'BIG WIN', x: 15 },
];
