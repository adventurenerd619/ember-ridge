/**
 * Tuning helper for the Trail Map: plays the hike alone and prints the average win, picks and outcomes.
 *   npx tsx scripts/tune-trail.ts [hikes]
 */
import { playTrail } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { TRAIL } from '../src/config/math';

const rng = makeRng(5);
const N = Number(process.argv[2] || 1_000_000);
let w = 0, sq = 0, picks = 0, bear = 0, saved = 0, mult = 0, mx = 0;
const dist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
for (let i = 0; i < N; i++) {
  const t = playTrail(rng);
  w += t.win; sq += t.win * t.win; picks += t.picks.length; mx = Math.max(mx, t.win);
  if (t.bearEnded) bear++;
  if (t.picks.some((p) => p.sprayed)) saved++;
  if (t.mult > 1) mult++;
  dist[t.picks.length]++;
}
const avg = w / N;
console.log(`items ${JSON.stringify(TRAIL.items)}  start picks ${TRAIL.startPicks}`);
console.log(`avg win ${avg.toFixed(2)}x  std dev ${Math.sqrt(sq / N - avg * avg).toFixed(2)}x  biggest ${mx}x`);
console.log(`avg picks ${(picks / N).toFixed(2)}  ended by a bear ${(bear / N * 100).toFixed(1)}%  bear spray saved ${(saved / N * 100).toFixed(1)}%  x${TRAIL.multX} found ${(mult / N * 100).toFixed(1)}%`);
console.log(`picks made: ${dist.map((n, k) => (n ? `${k}:${(n / N * 100).toFixed(1)}%` : '')).filter(Boolean).join(' ')}`);
