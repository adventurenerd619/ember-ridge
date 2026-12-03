/**
 * Cluster Edition engine: pure logic (shared by the prototype page, its tests and its simulator).
 * A spin is settled up front: every cascade step is recorded and the page only replays it.
 */
import { COLS, ROWS, MIN_CLUSTER, SYMBOLS, WEIGHTS, SIZE_BANDS, CLUSTER_PAYS, CASCADE_MULTS, MAX_WIN_X, PAY_SCALE } from './math';
import { pickWeighted, type Rng } from '../engine/rng';

/** grid[col][row], row 0 = top */
export type Grid = number[][];
export type Cell = [col: number, row: number];

export interface Cluster { sym: number; cells: Cell[]; /** pay in x bet before the cascade multiplier */ base: number }
export interface CascadeStep {
  /** the grid when this step's clusters are found */
  grid: Grid;
  clusters: Cluster[];
  /** multiplier for this step */
  mult: number;
  /** win of this step in x bet (multiplier applied) */
  win: number;
  /** the grid after the winners explode and the columns refill (= next step's grid) */
  next: Grid;
  /** per column: how many new symbols dropped in from the top */
  added: number[];
}
export interface ClusterSpin {
  start: Grid;
  steps: CascadeStep[];
  /** total win in x bet (capped) */
  win: number;
  final: Grid;
  capped: boolean;
}

const POOL = SYMBOLS.map((s) => ({ s, weight: WEIGHTS[s] }));
const TOTAL = POOL.reduce((t, p) => t + p.weight, 0);
export const drawSymbol = (rng: Rng) => pickWeighted(rng, POOL, TOTAL).s;

export function newGrid(rng: Rng): Grid {
  return Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => drawSymbol(rng)));
}

/** Pay for a cluster of `size` of `sym`, in x bet. */
export function clusterPay(sym: number, size: number): number {
  if (size < MIN_CLUSTER) return 0;
  let band = 0;
  while (band + 1 < SIZE_BANDS.length && size >= SIZE_BANDS[band + 1]) band++;
  // rounded to 0.05x so every win is a whole number of credits at every bet (all bets are multiples of 20)
  return Math.max(0.05, Math.round(CLUSTER_PAYS[sym][band] * PAY_SCALE * 20) / 20);
}

/** Finds every group of 5+ matching symbols connected horizontally or vertically. */
export function findClusters(g: Grid): Cluster[] {
  const seen = Array.from({ length: COLS }, () => new Array(ROWS).fill(false));
  const out: Cluster[] = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    if (seen[c][r]) continue;
    const sym = g[c][r];
    const cells: Cell[] = [];
    const stack: Cell[] = [[c, r]];
    seen[c][r] = true;
    while (stack.length) {
      const [x, y] = stack.pop()!;
      cells.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || seen[nx][ny] || g[nx][ny] !== sym) continue;
        seen[nx][ny] = true;
        stack.push([nx, ny]);
      }
    }
    if (cells.length >= MIN_CLUSTER) out.push({ sym, cells, base: clusterPay(sym, cells.length) });
  }
  return out;
}

/** Removes the winning cells; survivors fall to the bottom of each column and new symbols fill the top. */
export function tumble(rng: Rng, g: Grid, clusters: Cluster[]): { next: Grid; added: number[] } {
  const gone = Array.from({ length: COLS }, () => new Array(ROWS).fill(false));
  for (const cl of clusters) for (const [c, r] of cl.cells) gone[c][r] = true;
  const next: Grid = [];
  const added: number[] = [];
  for (let c = 0; c < COLS; c++) {
    const survivors = g[c].filter((_, r) => !gone[c][r]);
    const n = ROWS - survivors.length;
    added.push(n);
    next.push([...Array.from({ length: n }, () => drawSymbol(rng)), ...survivors]);
  }
  return { next, added };
}

/** One paid spin: fill the grid, then pay and tumble until no cluster is left. */
export function playClusterSpin(rng: Rng, start: Grid = newGrid(rng)): ClusterSpin {
  const steps: CascadeStep[] = [];
  let g = start, total = 0;
  for (let k = 0; k < 200; k++) {
    const clusters = findClusters(g);
    if (!clusters.length) break;
    const mult = CASCADE_MULTS[Math.min(k, CASCADE_MULTS.length - 1)];
    const win = clusters.reduce((s, c) => s + c.base, 0) * mult;
    const { next, added } = tumble(rng, g, clusters);
    steps.push({ grid: g, clusters, mult, win, next, added });
    total += win;
    g = next;
  }
  return { start, steps, win: Math.min(MAX_WIN_X, total), final: g, capped: total > MAX_WIN_X };
}
