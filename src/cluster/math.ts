/**
 * EMBER RIDGE: CLUSTER EDITION — prototype math (separate from the main game's config).
 * A 7x7 grid of the nine paying symbols. Clusters of 5+ matching symbols that touch
 * horizontally or vertically pay, explode, and new symbols tumble down. Each consecutive
 * cascade in one spin raises the multiplier. No bonuses: this is a look-and-feel test.
 * All "x bet" values are multiples of the total bet.
 */
import { SYM } from '../config/math';

export const COLS = 7;
export const ROWS = 7;
export const MIN_CLUSTER = 5;

/** The nine paying symbols from the main game (same ids, same art). */
export const SYMBOLS = [SYM.BEAR, SYM.TENT, SYM.CANOE, SYM.BOOTS, SYM.MUG, SYM.FLASHLIGHT, SYM.COMPASS, SYM.ACORN, SYM.PINECONE];

/** How often each symbol drops in (higher = more common). */
export const WEIGHTS: Record<number, number> = {
  [SYM.BEAR]: 3, [SYM.TENT]: 4, [SYM.CANOE]: 5, [SYM.BOOTS]: 6,
  [SYM.MUG]: 15, [SYM.FLASHLIGHT]: 17, [SYM.COMPASS]: 19, [SYM.ACORN]: 21, [SYM.PINECONE]: 23,
};

/** Cluster size bands: a cluster pays the band its size falls in (the last band is open-ended). */
export const SIZE_BANDS = [5, 6, 7, 8, 9, 11, 13, 16];
/** Pays per symbol for each size band above, in x bet (before PAY_SCALE). */
export const CLUSTER_PAYS: Record<number, number[]> = {
  [SYM.BEAR]:       [1.0, 1.5, 2.0, 3.0, 5.0, 10, 20, 50],
  [SYM.TENT]:       [0.8, 1.2, 1.6, 2.4, 4.0, 8, 15, 40],
  [SYM.CANOE]:      [0.6, 0.9, 1.2, 1.8, 3.0, 6, 12, 30],
  [SYM.BOOTS]:      [0.5, 0.75, 1.0, 1.5, 2.5, 5, 10, 25],
  [SYM.MUG]:        [0.3, 0.45, 0.6, 0.9, 1.5, 3, 6, 15],
  [SYM.FLASHLIGHT]: [0.25, 0.4, 0.5, 0.75, 1.25, 2.5, 5, 12],
  [SYM.COMPASS]:    [0.2, 0.3, 0.4, 0.6, 1.0, 2, 4, 10],
  [SYM.ACORN]:      [0.15, 0.25, 0.3, 0.5, 0.8, 1.6, 3, 8],
  [SYM.PINECONE]:   [0.1, 0.2, 0.25, 0.4, 0.6, 1.2, 2.5, 6],
};

/** One knob for the whole paytable: every cluster pay is multiplied by this (tunes the RTP). */
export const PAY_SCALE = 5.6;

/** Multiplier for the 1st, 2nd, 3rd ... win in one spin (the last value is the cap). */
export const CASCADE_MULTS = [1, 2, 3, 5, 8, 10];

/** Bets (credits) and play wallet: the prototype keeps its own balance, separate from the main game. */
export const BET_CREDITS = [20, 40, 60, 100, 200, 400];
export const CREDIT_VALUE = 0.01;
export const STARTING_CREDITS = 10000;
export const MAX_WIN_X = 5000;
export const WIN_TIERS = [{ name: 'EPIC WIN', x: 60 }, { name: 'MEGA WIN', x: 30 }, { name: 'BIG WIN', x: 15 }];
