/**
 * Bonus buy pricing. Usage:
 *   npm run sim:buy                              (200,000 buys of each feature)
 *   npm run sim:buy -- --buys 500000 --seed 7 --workers 8
 * Plays each buyable feature many times (see playBonusBuy) and reports its average value in x bet,
 * the return at the current BONUS_BUY price, and the price that would hit 96%. Chunks have their own
 * seeds, so a report depends only on --seed and --chunks. Writes sim-buy-report.txt and exits with
 * code 1 if a price's return is outside BUY_RTP.
 */
import fs from 'fs';
import os from 'os';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { playBonusBuy, type BuyKind } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { BONUS_BUY, BUY_RTP } from '../src/config/math';

const KINDS: BuyKind[] = ['hold', 'fs', 'trail'];
const NAMES: Record<BuyKind, string> = { hold: 'Campfire Hold & Spin', fs: 'Night-Sky Free Spins', trail: 'Trail Map' };
interface Agg { n: number; sum: number; sq: number; max: number; zero: number }

function runChunk(kind: BuyKind, seed: number, n: number): Agg {
  const rng = makeRng(seed);
  const a: Agg = { n, sum: 0, sq: 0, max: 0, zero: 0 };
  for (let i = 0; i < n; i++) {
    const x = playBonusBuy(rng, 1, kind).winX;
    a.sum += x; a.sq += x * x;
    if (x > a.max) a.max = x;
    if (x === 0) a.zero++;
  }
  return a;
}

if (!isMainThread) {
  const { kind, seed, n } = workerData as { kind: BuyKind; seed: number; n: number };
  parentPort!.postMessage(runChunk(kind, seed, n));
}

async function main() {
  const arg = (k: string, d: number) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : d; };
  const buys = arg('buys', 200000), seed = arg('seed', 2026), chunks = arg('chunks', 8);
  const workers = Math.max(1, Math.min(arg('workers', 8), os.cpus().length));
  const jobs = KINDS.flatMap((kind, k) => Array.from({ length: chunks }, (_, c) => ({ kind, seed: seed * 1000 + k * 100 + c, n: Math.floor(buys / chunks) })));
  const results = new Map<BuyKind, Agg[]>(KINDS.map((k) => [k, []]));
  const t0 = Date.now();
  let next = 0;
  const run = () => new Promise<void>((done) => {
    const step = () => {
      if (next >= jobs.length) { done(); return; }
      const job = jobs[next++];
      const w = new Worker(__filename, { workerData: job });
      w.once('message', (a: Agg) => { results.get(job.kind)!.push(a); });
      w.once('exit', step);
    };
    step();
  });
  await Promise.all(Array.from({ length: workers }, run));

  const lines = [`Ember Ridge bonus buy pricing: ${buys.toLocaleString()} buys of each feature, seed ${seed}, ${((Date.now() - t0) / 1000).toFixed(0)} s`, ''];
  let fail = false;
  for (const kind of KINDS) {
    const parts = results.get(kind)!;
    const n = parts.reduce((s, a) => s + a.n, 0), sum = parts.reduce((s, a) => s + a.sum, 0), sq = parts.reduce((s, a) => s + a.sq, 0);
    const mean = sum / n, sd = Math.sqrt(Math.max(0, sq / n - mean * mean)), se = sd / Math.sqrt(n);
    const price = BONUS_BUY[kind], rtp = mean / price, ok = rtp >= BUY_RTP.min && rtp <= BUY_RTP.max;
    if (!ok) fail = true;
    lines.push(`${NAMES[kind]}`,
      `  average value     ${mean.toFixed(2)}x bet (±${(1.96 * se).toFixed(2)}x, 95%)   std dev ${sd.toFixed(1)}x   best ${Math.max(...parts.map((a) => a.max)).toFixed(0)}x`,
      `  price             ${price}x bet  ->  return ${(rtp * 100).toFixed(2)}% (±${((1.96 * se / price) * 100).toFixed(2)}%)   ${ok ? 'PASS' : 'FAIL'}`,
      `  price for 96%     ${(mean / 0.96).toFixed(1)}x bet`, '');
  }
  const out = lines.join('\n');
  fs.writeFileSync('sim-buy-report.txt', out + '\n');
  console.log(out);
  process.exitCode = fail ? 1 : 0;
}

if (isMainThread) void main();
