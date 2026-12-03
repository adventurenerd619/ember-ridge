/**
 * Tuning helper for Campfire Hold & Spin: plays the feature alone from real trigger boards for a grid of
 * land-chance / heat settings and prints the average win, GRAND rate and coin counts.
 *   npx tsx scripts/tune-hold.ts
 */
import { playSpin, playHoldSpin, countCoins } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { HOLD_SPIN } from '../src/config/math';

const rng = makeRng(77);
// collect real trigger coin grids once
const starts = [];
while (starts.length < 40000) { const r = playSpin(rng, 1); if (r.holdTrigger) starts.push(r.coins); }
const N = Number(process.argv[2] || 200000);
const lands = [0.034, 0.0355, 0.037];
const heats = [0.0005];
console.log('land   heat   avg win   GRAND 1 in   end coins   stomps per feature');
for (const land of lands) for (const heat of heats) {
  HOLD_SPIN.landChance = land; HOLD_SPIN.heatPerCoin = heat;
  let w = 0, g = 0, c = 0, st = 0;
  for (let i = 0; i < N; i++) { const h = playHoldSpin(rng, starts[i % starts.length]); w += h.win; if (h.grand) g++; c += countCoins(h.final); st += h.respins.filter((s) => s.stomp).length; }
  console.log(`${land.toFixed(3)}  ${heat.toFixed(4)}  ${(w / N).toFixed(2).padStart(7)}x  ${(g ? (N / g).toFixed(0) : '-').padStart(10)}  ${(c / N).toFixed(2)}        ${(st / N).toFixed(2)}`);
}
