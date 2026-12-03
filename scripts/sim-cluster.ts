/**
 * Quick RTP check for the Cluster Edition prototype (single thread).
 *   npm run sim:cluster                 (1,000,000 spins)
 *   npm run sim:cluster -- --spins 200000 --seed 3
 */
import { playClusterSpin } from '../src/cluster/engine';
import { makeRng } from '../src/engine/rng';
import { WIN_TIERS } from '../src/cluster/math';

const arg = (k: string, d: number) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const spins = arg('spins', 1_000_000), seed = arg('seed', 2026);
const rng = makeRng(seed);
let win = 0, sq = 0, hits = 0, cascades = 0, maxCascade = 0, mx = 0, clusters = 0;
const tiers = [0, 0, 0];
const depth = new Array(8).fill(0);
const t0 = Date.now();
for (let i = 0; i < spins; i++) {
  const r = playClusterSpin(rng);
  win += r.win; sq += r.win * r.win;
  if (r.win > 0) hits++;
  cascades += r.steps.length;
  maxCascade = Math.max(maxCascade, r.steps.length);
  depth[Math.min(7, r.steps.length)]++;
  for (const s of r.steps) clusters += s.clusters.length;
  mx = Math.max(mx, r.win);
  const t = WIN_TIERS.findIndex((w) => r.win >= w.x);
  if (t >= 0) tiers[t]++;
}
const mean = win / spins;
console.log(`CLUSTER EDITION  ${spins.toLocaleString()} spins, seed ${seed}`);
console.log(`RTP             ${(mean * 100).toFixed(2)}%  (std dev ${Math.sqrt(sq / spins - mean * mean).toFixed(2)}x per spin)`);
console.log(`Hit frequency   ${(hits / spins * 100).toFixed(2)}%`);
console.log(`Cascades        ${(cascades / Math.max(1, hits)).toFixed(2)} per winning spin, longest ${maxCascade}; clusters per winning spin ${(clusters / Math.max(1, hits)).toFixed(2)}`);
console.log(`Wins per spin   ${depth.map((n, k) => `${k}${k === 7 ? '+' : ''}: ${(n / spins * 100).toFixed(2)}%`).join('  ')}`);
console.log(`Big / Mega / Epic  1 in ${(spins / Math.max(1, tiers[2])).toFixed(0)} / 1 in ${(spins / Math.max(1, tiers[1])).toFixed(0)} / 1 in ${(spins / Math.max(1, tiers[0])).toFixed(0)}`);
console.log(`Biggest win     ${mx.toFixed(2)}x   (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
