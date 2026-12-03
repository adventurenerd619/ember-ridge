/**
 * Tuning helper for Night-Sky Free Spins: plays the feature alone for 3, 4 and 5 Moons.
 *   npx tsx scripts/tune-fs.ts [features]
 */
import { playFreeSpins, playSpin } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';

const rng = makeRng(9);
const N = Number(process.argv[2] || 100000);
// how often 3 / 4 / 5 Moons trigger, from real base spins
const moonsSeen = [0, 0, 0];
for (let i = 0; i < 1_000_000; i++) { const m = playSpin(rng, 1).moons; if (m >= 3) moonsSeen[Math.min(2, m - 3)]++; }
const share = moonsSeen.map((n) => n / moonsSeen.reduce((a, b) => a + b, 0));
let blended = 0;
for (const moons of [3, 4, 5]) {
  let w = 0, sq = 0, spins = 0, re = 0, stars = 0, mx = 0, zero = 0;
  for (let i = 0; i < N; i++) {
    const f = playFreeSpins(rng, moons);
    w += f.win; sq += f.win * f.win; spins += f.spins.length; re += f.retriggers; mx = Math.max(mx, f.win);
    stars += f.spins.filter((s) => s.star.length).length;
    if (f.win === 0) zero++;
  }
  const avg = w / N;
  blended += avg * share[moons - 3];
  console.log(`${moons} Moons (${(share[moons - 3] * 100).toFixed(1)}% of triggers): avg ${avg.toFixed(2)}x  sd ${Math.sqrt(sq / N - avg * avg).toFixed(1)}x  max ${mx.toFixed(0)}x  ${(spins / N).toFixed(2)} spins  ${(re / N).toFixed(3)} retriggers  ${(stars / spins * 100).toFixed(1)}% spins with a star  ${(zero / N * 100).toFixed(1)}% pay nothing`);
}
console.log(`Blended average per feature: ${blended.toFixed(2)}x  (3+ Moons 1 in ${(1_000_000 / moonsSeen.reduce((a, b) => a + b, 0)).toFixed(0)})`);
