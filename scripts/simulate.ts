/**
 * Ember Ridge RTP simulator. Usage:
 *   npm run sim                                   (10,000,000 spins)
 *   npm run sim -- --spins 2000000 --seed 7 --workers 8
 * The work is split into `--chunks` (default 8) pieces with their own seeds (derived from --seed) and
 * run on `--workers` threads (default: up to 8, by CPU count). Results depend only on --seed and
 * --chunks, never on the number of threads, so a report is reproducible on any machine.
 * Writes sim-report.txt and exits with code 1 if any target is missed.
 */
import fs from 'fs';
import os from 'os';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { playSpin, STRIPS, FS_STRIPS, countCoins, type SpinResult } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { HOLD_SPIN, MAX_WIN_X, WIN_TIERS } from '../src/config/math';

const DIST_LABELS = ['none', '<1x', '1-5x', '5-15x', '15-30x (Big)', '30-60x (Mega)', '60-250x (Epic)', '250-1000x', '1000x+'];
const bucket = (x: number) => (x === 0 ? 0 : x < 1 ? 1 : x < 5 ? 2 : x < 15 ? 3 : x < 30 ? 4 : x < 60 ? 5 : x < 250 ? 6 : x < 1000 ? 7 : 8);

interface Agg {
  spins: number;
  /** total paid in x bet (after the max-win cap) */
  paid: number;
  base: number; hits: number; wsq: number; maxWin: number; maxDesc: string; capped: number; dist: number[]; antic: number;
  holdN: number; holdWin: number; holdSq: number; holdMax: number; holdStart: number; holdEnd: number; holdRespins: number; holdStomps: number;
  jp: Record<string, number>; holdEndDist: number[];
  trailN: number; trailWin: number; trailMax: number; trailPicks: number; trailBear: number; trailSpray: number; trailMult: number;
  fsN: number; fsWin: number; fsMax: number; fsSpins: number; fsRe: number; fsStars: number; fsMoons: number[]; fsBigLines: number;
  holdAndTrail: number; holdAndFs: number; trailAndFs: number;
  /** spins reaching each celebration tier, Epic / Mega / Big (highest tier only) */
  tiers: number[];
}

const describe = (r: SpinResult) => [
  r.lineWin ? `lines ${r.lineWin.toFixed(2)}x` : '',
  r.hold ? `Hold & Spin ${r.hold.win.toFixed(2)}x (${countCoins(r.hold.final)} coins${r.hold.grand ? ', GRAND' : ''})` : '',
  r.trail ? `Trail Map ${r.trail.win.toFixed(2)}x (${r.trail.picks.length} picks${r.trail.mult > 1 ? ', x2' : ''})` : '',
  r.fs ? `Free Spins ${r.fs.win.toFixed(2)}x (${r.fs.spins.length} spins, ${r.fs.moons} Moons)` : '',
].filter(Boolean).join(' + ');

/** Plays one chunk with its own seeded RNG. */
function runChunk(seed: number, spins: number): Agg {
  const rng = makeRng(seed);
  const a: Agg = {
    spins, paid: 0, base: 0, hits: 0, wsq: 0, maxWin: 0, maxDesc: '', capped: 0, dist: new Array(DIST_LABELS.length).fill(0), antic: 0,
    holdN: 0, holdWin: 0, holdSq: 0, holdMax: 0, holdStart: 0, holdEnd: 0, holdRespins: 0, holdStomps: 0, jp: { MINI: 0, MINOR: 0, MAJOR: 0, GRAND: 0 }, holdEndDist: new Array(16).fill(0),
    trailN: 0, trailWin: 0, trailMax: 0, trailPicks: 0, trailBear: 0, trailSpray: 0, trailMult: 0,
    fsN: 0, fsWin: 0, fsMax: 0, fsSpins: 0, fsRe: 0, fsStars: 0, fsMoons: [0, 0, 0], fsBigLines: 0,
    holdAndTrail: 0, holdAndFs: 0, trailAndFs: 0, tiers: [0, 0, 0],
  };
  for (let i = 0; i < spins; i++) {
    const r = playSpin(rng, 1);
    const x = r.winX;
    a.paid += x;
    a.base += r.lineWin;
    if (x > 0) a.hits++;
    a.wsq += x * x;
    a.dist[bucket(x)]++;
    if (r.capped) a.capped++;
    if (r.anticipateFrom >= 0) a.antic++;
    if (x > a.maxWin) { a.maxWin = x; a.maxDesc = describe(r); }
    const t = WIN_TIERS.findIndex((w) => x >= w.x); // 0 = Epic, 1 = Mega, 2 = Big
    if (t >= 0) a.tiers[t]++;
    if (r.hold) {
      const h = r.hold;
      a.holdN++; a.holdWin += h.win; a.holdSq += h.win * h.win; a.holdMax = Math.max(a.holdMax, h.win);
      a.holdStart += countCoins(h.start); a.holdEnd += countCoins(h.final); a.holdRespins += h.respins.length;
      a.holdEndDist[countCoins(h.final)]++;
      if (h.respins.some((s) => s.stomp)) a.holdStomps++;
      for (const j of h.jackpots) a.jp[j]++;
    }
    if (r.trail) {
      const tr = r.trail;
      a.trailN++; a.trailWin += tr.win; a.trailMax = Math.max(a.trailMax, tr.win); a.trailPicks += tr.picks.length;
      if (tr.bearEnded) a.trailBear++;
      if (tr.picks.some((p) => p.sprayed)) a.trailSpray++;
      if (tr.mult > 1) a.trailMult++;
    }
    if (r.fs) {
      const f = r.fs;
      a.fsN++; a.fsWin += f.win; a.fsMax = Math.max(a.fsMax, f.win); a.fsSpins += f.spins.length; a.fsRe += f.retriggers;
      a.fsMoons[Math.min(2, f.moons - 3)]++;
      for (const s of f.spins) { if (s.star.length) a.fsStars++; for (const w of s.lines) if ((w.mult ?? 1) >= 10) a.fsBigLines++; }
    }
    if (r.hold && r.trail) a.holdAndTrail++;
    if (r.hold && r.fs) a.holdAndFs++;
    if (r.trail && r.fs) a.trailAndFs++;
  }
  return a;
}

function merge(parts: Agg[]): Agg {
  const t = parts[0];
  const sums = ['spins', 'paid', 'base', 'hits', 'wsq', 'capped', 'antic', 'holdN', 'holdWin', 'holdSq', 'holdStart', 'holdEnd', 'holdRespins', 'holdStomps',
    'trailN', 'trailWin', 'trailPicks', 'trailBear', 'trailSpray', 'trailMult', 'fsN', 'fsWin', 'fsSpins', 'fsRe', 'fsStars', 'fsBigLines',
    'holdAndTrail', 'holdAndFs', 'trailAndFs'] as const;
  for (const p of parts.slice(1)) {
    for (const k of sums) (t as any)[k] += (p as any)[k];
    if (p.maxWin > t.maxWin) { t.maxWin = p.maxWin; t.maxDesc = p.maxDesc; }
    t.holdMax = Math.max(t.holdMax, p.holdMax); t.trailMax = Math.max(t.trailMax, p.trailMax); t.fsMax = Math.max(t.fsMax, p.fsMax);
    p.dist.forEach((n, i) => (t.dist[i] += n));
    p.holdEndDist.forEach((n, i) => (t.holdEndDist[i] += n));
    p.fsMoons.forEach((n, i) => (t.fsMoons[i] += n));
    p.tiers.forEach((n, i) => (t.tiers[i] += n));
    for (const k of Object.keys(t.jp)) t.jp[k] += p.jp[k];
  }
  return t;
}

/** Splits n into k near-equal whole parts. */
const split = (n: number, k: number) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));

async function main() {
  const args = process.argv.slice(2);
  const arg = (name: string, def: number) => { const i = args.indexOf('--' + name); return i >= 0 ? Number(args[i + 1]) : def; };
  const SPINS = arg('spins', 10_000_000);
  const SEED = arg('seed', 2026);
  const CHUNKS = Math.max(1, arg('chunks', 8));
  const WORKERS = Math.max(1, Math.min(CHUNKS, arg('workers', Math.min(8, os.cpus().length))));
  const t0 = Date.now();
  const jobs = split(SPINS, CHUNKS).map((s, i) => ({ seed: (SEED * 1000003 + i * 7919) >>> 0, spins: s }));
  const results: Agg[] = new Array(CHUNKS);
  // a small pool: each thread takes the next chunk until all are done
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (next < CHUNKS) {
      const i = next++;
      results[i] = await new Promise<Agg>((resolve, reject) => {
        const w = new Worker(__filename, { workerData: jobs[i] });
        w.once('message', resolve);
        w.once('error', reject);
      });
      done++;
      process.stderr.write(`  chunk ${done}/${CHUNKS} done (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`);
    }
  }));
  const a = merge(results);

  const lines: string[] = [];
  const out = (s = '') => { console.log(s); lines.push(s); };
  const pct = (x: number, y: number) => ((100 * x) / y).toFixed(2) + '%';
  const oneIn = (n: number, k: number) => (k ? `1 in ${(n / k).toFixed(1)}` : 'never');
  const avg = (x: number, n: number) => (n ? (x / n).toFixed(2) : '0.00');
  const rtp = (100 * a.paid) / SPINS;
  const mean = a.paid / SPINS;
  const sd = Math.sqrt(a.wsq / SPINS - mean * mean);
  const hit = a.hits / SPINS;
  out('================ EMBER RIDGE RTP SIMULATION ================');
  out(`Spins: ${SPINS.toLocaleString()}  seed ${SEED}  (${CHUNKS} chunks on ${WORKERS} thread${WORKERS > 1 ? 's' : ''})`);
  out(`Strip lengths: base ${STRIPS.map((s) => s.length).join(', ')} | free spins ${FS_STRIPS.map((s) => s.length).join(', ')}`);
  out('');
  out(`TOTAL RTP:               ${rtp.toFixed(2)}%   (std dev per spin ${sd.toFixed(2)}x, ±${((196 * sd) / Math.sqrt(SPINS)).toFixed(2)}% at 95%)`);
  out(`  Base game lines:       ${pct(a.base, SPINS)}`);
  out(`  Campfire Hold & Spin:  ${pct(a.holdWin, SPINS)}`);
  out(`  Trail Map:             ${pct(a.trailWin, SPINS)}`);
  out(`  Night-Sky Free Spins:  ${pct(a.fsWin, SPINS)}`);
  if (a.capped) out(`  (max-win cap trimmed:  ${pct(a.base + a.holdWin + a.trailWin + a.fsWin - a.paid, SPINS)})`);
  out(`Hit frequency:           ${pct(a.hits, SPINS)}  (1 in ${(SPINS / a.hits).toFixed(2)})`);
  out(`Anticipation:            ${oneIn(SPINS, a.antic)}`);
  out('');
  out(`CAMPFIRE HOLD & SPIN     ${oneIn(SPINS, a.holdN)}  (${HOLD_SPIN.triggerCount}+ Ember Coins)`);
  out(`  average win ${avg(a.holdWin, a.holdN)}x (std dev ${Math.sqrt(a.holdSq / Math.max(1, a.holdN) - (a.holdWin / Math.max(1, a.holdN)) ** 2).toFixed(2)}x), biggest ${a.holdMax.toFixed(2)}x`);
  out(`  coins: start ${avg(a.holdStart, a.holdN)}, end ${avg(a.holdEnd, a.holdN)}; ${avg(a.holdRespins, a.holdN)} respins per feature; Sasquatch Stomp in ${pct(a.holdStomps, a.holdN)} of features`);
  out(`  jackpots: MINI ${a.jp.MINI}, MINOR ${a.jp.MINOR}, MAJOR ${a.jp.MAJOR}, GRAND ${a.jp.GRAND} (${a.jp.GRAND ? `1 in ${(a.holdN / a.jp.GRAND).toFixed(0)} features, 1 in ${(SPINS / a.jp.GRAND).toFixed(0)} spins` : 'none'})`);
  out(`  final coins: ${a.holdEndDist.map((n, k) => (n ? `${k}: ${pct(n, a.holdN)}` : '')).filter(Boolean).join('  ')}`);
  out('');
  out(`TRAIL MAP                ${oneIn(SPINS, a.trailN)}  (Maps on reels 1, 3, 5)`);
  out(`  average win ${avg(a.trailWin, a.trailN)}x, biggest ${a.trailMax.toFixed(2)}x; ${avg(a.trailPicks, a.trailN)} picks per hike`);
  out(`  a Bear ended ${pct(a.trailBear, a.trailN)} of hikes; Bear Spray saved ${pct(a.trailSpray, a.trailN)}; x2 found ${pct(a.trailMult, a.trailN)}`);
  out('');
  out(`NIGHT-SKY FREE SPINS     ${oneIn(SPINS, a.fsN)}  (3 / 4 / 5 Moons: ${a.fsMoons.join(' / ')})`);
  out(`  average win ${avg(a.fsWin, a.fsN)}x, biggest ${a.fsMax.toFixed(2)}x; ${avg(a.fsSpins, a.fsN)} spins per feature; ${avg(a.fsRe, a.fsN)} retriggers each`);
  out(`  Shooting Star on ${pct(a.fsStars, a.fsSpins)} of free spins; ${a.fsBigLines.toLocaleString()} line wins at x10 or more`);
  out('');
  out(`Two features on one spin: Hold & Spin + Trail Map ${a.holdAndTrail}, Hold & Spin + Free Spins ${a.holdAndFs}, Trail Map + Free Spins ${a.trailAndFs}`);
  out(`Celebrations: Big Win (15x+) ${oneIn(SPINS, a.tiers[2])}, Mega Win (30x+) ${oneIn(SPINS, a.tiers[1])}, Epic Win (60x+) ${oneIn(SPINS, a.tiers[0])}`);
  out(`Biggest win:             ${a.maxWin.toFixed(2)}x  (${a.maxDesc})`);
  out(`Spins reaching the ${MAX_WIN_X.toLocaleString()}x cap: ${a.capped}`);
  out('Win distribution (x bet):');
  DIST_LABELS.forEach((l, i) => out(`  ${l.padEnd(16)} ${pct(a.dist[i], SPINS).padStart(8)}   ${a.dist[i] ? oneIn(SPINS, a.dist[i]) : ''}`));

  const checks: [string, boolean][] = [
    ['Total RTP 95.5-96.5%', rtp >= 95.5 && rtp <= 96.5],
    ['Hit frequency 27-33%', hit >= 0.27 && hit <= 0.33],
    ['Medium volatility (std dev per spin 5x-15x)', sd >= 5 && sd <= 15],
    ['Hold & Spin about 1 in 150 (120-180)', SPINS / a.holdN >= 120 && SPINS / a.holdN <= 180],
    ['Trail Map about 1 in 185 (150-220)', SPINS / a.trailN >= 150 && SPINS / a.trailN <= 220],
    ['Free Spins about 1 in 240 (200-290)', SPINS / a.fsN >= 200 && SPINS / a.fsN <= 290],
    [`Max win within ${MAX_WIN_X.toLocaleString()}x`, a.maxWin <= MAX_WIN_X + 1e-9],
  ];
  out('');
  for (const [name, ok] of checks) out(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  out(`(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  fs.writeFileSync('sim-report.txt', lines.join('\n') + '\n');
  if (checks.some(([, ok]) => !ok)) process.exit(1);
}

if (isMainThread) void main();
else {
  const { seed, spins } = workerData as { seed: number; spins: number };
  parentPort!.postMessage(runChunk(seed, spins));
}
