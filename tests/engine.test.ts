import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYM, PAYTABLE, PAYLINES, BASE_COUNTS, REELS, COIN_VALUES, SPECIAL_GAP, COIN_STACK, HOLD_SPIN, JACKPOTS, TRAIL, FREE_SPINS, FS_COUNTS } from '../src/config/math';
import { evalLines, STRIPS, playSpin, anticipation, coinsFor, playHoldSpin, countCoins, playTrail, trailOrder, playFreeSpins, fsAward, FS_STRIPS, type Board, type CoinGrid, type TrailItem } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';

/** A board of filler that never pays: alternating low symbols that break every line by reel 2. */
const filler = (): Board => [
  [SYM.PINECONE, SYM.ACORN, SYM.PINECONE],
  [SYM.COMPASS, SYM.MUG, SYM.COMPASS],
  [SYM.FLASHLIGHT, SYM.BOOTS, SYM.FLASHLIGHT],
  [SYM.CANOE, SYM.TENT, SYM.CANOE],
  [SYM.BEAR, SYM.MOON, SYM.BEAR],
];

test('filler board has no wins', () => {
  assert.equal(evalLines(filler()).length, 0);
});

test('every payline pays 5 and 3 of a kind from the left', () => {
  PAYLINES.forEach((rows, line) => {
    const b = filler();
    rows.forEach((row, reel) => (b[reel][row] = SYM.TENT));
    const w = evalLines(b).find((x) => x.line === line)!;
    assert.ok(w, `line ${line} pays`);
    assert.equal(w.count, 5);
    assert.equal(w.pay, PAYTABLE[SYM.TENT][2]);
    const b3 = filler();
    rows.slice(0, 3).forEach((row, reel) => (b3[reel][row] = SYM.BEAR));
    b3[3][rows[3]] = SYM.ACORN;
    const w3 = evalLines(b3).find((x) => x.line === line && x.sym === SYM.BEAR)!;
    assert.equal(w3.count, 3);
    assert.equal(w3.pay, PAYTABLE[SYM.BEAR][0]);
  });
});

test('every paytable entry', () => {
  for (let s = 0; s <= SYM.WILD; s++) for (let n = 3; n <= 5; n++) {
    const b = filler();
    for (let r = 0; r < n; r++) b[r][1] = s;
    if (n < 5) b[n][1] = s === SYM.ACORN ? SYM.PINECONE : SYM.ACORN;
    const w = evalLines(b).find((x) => x.line === 0)!;
    assert.equal(w.pay, PAYTABLE[s][n - 3], `sym ${s} x${n}`);
  }
});

test('Wild substitutes, and a Wild-only run pays when higher', () => {
  const b = filler();
  b[0][1] = SYM.BEAR; b[1][1] = SYM.WILD; b[2][1] = SYM.WILD; b[3][1] = SYM.BEAR; b[4][1] = SYM.ACORN;
  assert.equal(evalLines(b).find((x) => x.line === 0)!.pay, PAYTABLE[SYM.BEAR][1]);
  const c = filler();
  c[0][1] = SYM.WILD; c[1][1] = SYM.WILD; c[2][1] = SYM.WILD; c[3][1] = SYM.PINECONE; c[4][1] = SYM.ACORN;
  const w = evalLines(c).find((x) => x.line === 0)!;
  assert.equal(w.sym, SYM.WILD);
  assert.equal(w.pay, PAYTABLE[SYM.WILD][0]);
});

test('Wild does not substitute for Moon, Map or Coin', () => {
  for (const s of [SYM.MOON, SYM.MAP, SYM.COIN]) {
    const b = filler();
    b[0][1] = s; b[1][1] = SYM.WILD; b[2][1] = s; b[3][1] = s; b[4][1] = s;
    assert.equal(evalLines(b).filter((x) => x.line === 0).length, 0);
  }
});

test('strips match the configured counts and placement rules', () => {
  STRIPS.forEach((strip, r) => {
    BASE_COUNTS[r].forEach((n, s) => assert.equal(strip.filter((x) => x === s).length, n));
    if (r === 0 || r === 4) assert.ok(!strip.includes(SYM.WILD));
    if (r === 1 || r === 3) assert.ok(!strip.includes(SYM.MAP));
    for (const [sym, gap] of Object.entries(SPECIAL_GAP)) {
      const pos = strip.map((x, i) => (x === Number(sym) ? i : -1)).filter((i) => i >= 0);
      pos.forEach((p, i) => { if (pos.length > 1) assert.ok(((i + 1 < pos.length ? pos[i + 1] : pos[0] + strip.length) - p) >= gap); });
    }
    for (let i = 0; i < strip.length; i++) {
      const max = strip[i] === SYM.COIN ? COIN_STACK : 2;
      let n = 1;
      while (n <= max && strip[(i + n) % strip.length] === strip[i]) n++;
      assert.ok(n <= max);
    }
  });
});

test('Ember Coins get values from the coin table; other cells get none', () => {
  const rng = makeRng(5);
  const allowed = new Set(COIN_VALUES.map((c) => c.value));
  for (let i = 0; i < 2000; i++) {
    const r = playSpin(rng, 1);
    for (let reel = 0; reel < REELS; reel++) for (let row = 0; row < 3; row++) {
      const c = r.coins[reel][row];
      if (r.board[reel][row] === SYM.COIN) { assert.ok(c && allowed.has(c.value)); if (c!.jackpot) assert.ok(['MINI', 'MINOR', 'MAJOR'].includes(c!.jackpot)); }
      else assert.equal(c, null);
    }
  }
  const b = filler();
  b[2][0] = SYM.COIN;
  assert.ok(coinsFor(rng, b)[2][0]);
});

test('anticipation after 2 Moons, or Maps on reels 1 and 3', () => {
  const b = filler();
  b[4][1] = SYM.ACORN;
  assert.equal(anticipation(b), -1);
  b[0][0] = SYM.MOON; b[1][2] = SYM.MOON;
  assert.equal(anticipation(b), 2);
  const c = filler();
  c[4][1] = SYM.ACORN;
  c[0][1] = SYM.MAP; c[2][0] = SYM.MAP;
  assert.equal(anticipation(c), 4);
});

test('a spin settles: amount = winX * bet, lines sum to the win', () => {
  const rng = makeRng(9);
  for (let i = 0; i < 3000; i++) {
    const r = playSpin(rng, 2.5);
    assert.ok(Math.abs(r.lineWin - r.lines.reduce((s, w) => s + w.pay, 0)) < 1e-9);
    assert.ok(Math.abs(r.amount - r.winX * 2.5) < 1e-6);
  }
});

test('Hold & Spin triggers exactly at the configured coin count', () => {
  const rng = makeRng(31);
  let seenBelow = false, seenAt = false;
  for (let i = 0; i < 20000; i++) {
    const r = playSpin(rng, 1);
    assert.equal(r.holdTrigger, r.coinCount >= HOLD_SPIN.triggerCount);
    if (r.coinCount === HOLD_SPIN.triggerCount - 1) seenBelow = true;
    if (r.coinCount === HOLD_SPIN.triggerCount) seenAt = true;
  }
  assert.ok(seenBelow && seenAt, 'both sides of the threshold occur');
});

// ---------------- Campfire Hold & Spin ----------------

const startGrid = (n: number): CoinGrid => {
  const g: CoinGrid = Array.from({ length: 5 }, () => [null, null, null]);
  for (let i = 0; i < n; i++) g[i % 5][Math.floor(i / 5)] = { value: 2 };
  return g;
};

test('Hold & Spin: respins count down, reset on a new coin, and stop at 0 or a full grid', () => {
  const rng = makeRng(41);
  for (let i = 0; i < 4000; i++) {
    const h = playHoldSpin(rng, startGrid(3));
    let left = HOLD_SPIN.respins, coins = 3;
    for (const r of h.respins) {
      coins += r.landed.length + (r.stomp?.length ?? 0);
      left = r.landed.length || r.stomp ? HOLD_SPIN.respins : left - 1;
      assert.equal(r.left, left);
      for (const [reel, row] of [...r.landed, ...(r.stomp ?? [])]) assert.ok(h.final[reel][row]);
    }
    assert.equal(coins, countCoins(h.final));
    assert.ok(left === 0 || coins === 15);
  }
});

test('Hold & Spin: starting coins stay locked; win = coin values (+ GRAND when full)', () => {
  const rng = makeRng(42);
  for (let i = 0; i < 2000; i++) {
    const s = startGrid(4);
    const h = playHoldSpin(rng, s);
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (s[r][row]) assert.deepEqual(h.final[r][row], s[r][row]);
    const sum = h.final.flat().reduce((t, c) => t + (c ? c.value : 0), 0);
    assert.equal(h.coinTotal, sum);
    assert.equal(h.win, sum + (h.grand ? JACKPOTS.GRAND : 0));
    assert.equal(h.grand, countCoins(h.final) === 15);
  }
});

test('Hold & Spin: a full start grid wins the GRAND with no respins; jackpot coins are listed', () => {
  const g: CoinGrid = Array.from({ length: 5 }, () => [{ value: 1 }, { value: 1 }, { value: 1 }]);
  g[2][1] = { value: 50, jackpot: 'MINOR' };
  const h = playHoldSpin(makeRng(1), g);
  assert.equal(h.respins.length, 0);
  assert.ok(h.grand);
  assert.equal(h.win, 14 + 50 + JACKPOTS.GRAND);
  assert.deepEqual(h.jackpots.sort(), ['GRAND', 'MINOR']);
});

test('a spin plays the feature exactly when it triggers, and the win includes it', () => {
  const rng = makeRng(43);
  let seen = 0;
  for (let i = 0; i < 30000; i++) {
    const r = playSpin(rng, 1);
    assert.equal(!!r.hold, r.holdTrigger);
    if (r.hold) { seen++; assert.ok(Math.abs(r.winX - Math.min(5000, r.lineWin + r.hold.win + (r.trail?.win ?? 0))) < 1e-9); }
  }
  assert.ok(seen > 50);
});

test('debug forces: Hold & Spin, GRAND and each jackpot', () => {
  const rng = makeRng(44);
  assert.ok(playSpin(rng, 1, { hold: true }).hold);
  assert.ok(playSpin(rng, 1, { grand: true }).hold!.grand);
  for (const j of ['MINI', 'MINOR', 'MAJOR'] as const) assert.ok(playSpin(rng, 1, { jackpot: j }).hold!.jackpots.includes(j));
});

// ---------------- Trail Map ----------------

test('Trail Map: the 12 spots hold exactly the configured items, and no Bear in the first picks', () => {
  const rng = makeRng(51);
  assert.equal(Object.values(TRAIL.items).reduce((a, b) => a + b, 0), TRAIL.spots);
  const allowed = new Set(TRAIL.prizes.map((p) => p.value));
  for (let i = 0; i < 5000; i++) {
    const o = trailOrder(rng);
    assert.equal(o.length, TRAIL.spots);
    for (const k of Object.keys(TRAIL.items)) assert.equal(o.filter((x) => x.kind === k).length, (TRAIL.items as any)[k]);
    for (let j = 0; j < TRAIL.startPicks; j++) assert.notEqual(o[j].kind, 'bear');
    for (const x of o) if (x.kind === 'prize') assert.ok(allowed.has(x.value));
  }
});

const P = (value: number): TrailItem => ({ kind: 'prize', value });
const pick: TrailItem = { kind: 'pick' }, mult: TrailItem = { kind: 'mult', x: 2 }, spray: TrailItem = { kind: 'spray' }, bear: TrailItem = { kind: 'bear' };

test('Trail Map: 3 picks, prizes add, x2 doubles the final total', () => {
  const t = playTrail(makeRng(1), [P(5), mult, P(10), P(25), pick, pick, pick, pick, bear, bear, spray, P(2)]);
  assert.equal(t.picks.length, 3);
  assert.equal(t.prizeTotal, 15);
  assert.equal(t.mult, 2);
  assert.equal(t.win, 30);
  assert.ok(!t.bearEnded);
});

test('Trail Map: +1 Pick extends the hike; a Bear ends it and keeps what was found', () => {
  const t = playTrail(makeRng(1), [pick, P(4), P(6), bear, P(25), pick, pick, pick, mult, spray, bear, P(2)]);
  assert.equal(t.picks.length, 4);
  assert.ok(t.bearEnded);
  assert.equal(t.win, 10);
  assert.equal(t.picks[3].picksLeft, 0);
});

test('Trail Map: Bear Spray scares off one Bear, then is used up', () => {
  const t = playTrail(makeRng(1), [pick, spray, pick, bear, pick, pick, bear, P(25), P(8), mult, P(3), P(4)]);
  assert.ok(t.picks[3].sprayed);
  assert.equal(t.picks[3].spray, false);
  assert.ok(t.bearEnded);
  assert.equal(t.picks.length, 7);
  assert.equal(t.win, 0);
});

test('a spin plays the Trail Map exactly when Maps land on reels 1, 3 and 5', () => {
  const rng = makeRng(52);
  let seen = 0;
  for (let i = 0; i < 30000; i++) {
    const r = playSpin(rng, 1);
    assert.equal(!!r.trail, r.maps);
    if (r.trail) seen++;
  }
  assert.ok(seen > 50);
  const f = playSpin(rng, 1, { map: true, trail: (t) => t.picks.some((p) => p.sprayed) });
  assert.ok(f.trail && f.trail.picks.some((p) => p.sprayed));
});

// ---------------- Night-Sky Free Spins ----------------

test('Wild Multipliers on a winning line multiply together', () => {
  const b = filler();
  b[0][1] = SYM.BEAR; b[1][1] = SYM.WILD; b[2][1] = SYM.WILD; b[3][1] = SYM.BEAR; b[4][1] = SYM.ACORN;
  const mults = Array.from({ length: 5 }, () => [0, 0, 0]);
  mults[1][1] = 3; mults[2][1] = 5;
  const w = evalLines(b, mults).find((x) => x.line === 0)!;
  assert.equal(w.mult, 15);
  assert.equal(w.pay, PAYTABLE[SYM.BEAR][1] * 15);
  // a multiplier off the winning part of the line does nothing
  const m2 = Array.from({ length: 5 }, () => [0, 0, 0]);
  m2[4][1] = 5;
  assert.equal(evalLines(b, m2).find((x) => x.line === 0)!.pay, PAYTABLE[SYM.BEAR][1]);
});

test('a multiplied Wild-only run beats a weaker substitution', () => {
  const b = filler();
  b[0][1] = SYM.WILD; b[1][1] = SYM.WILD; b[2][1] = SYM.WILD; b[3][1] = SYM.PINECONE; b[4][1] = SYM.ACORN;
  const mults = Array.from({ length: 5 }, () => [0, 0, 0]);
  mults[0][1] = 2;
  const w = evalLines(b, mults).find((x) => x.line === 0)!;
  assert.equal(w.sym, SYM.WILD);
  assert.equal(w.pay, PAYTABLE[SYM.WILD][0] * 2);
});

test('free spins: awards, retriggers, stars and the total', () => {
  assert.deepEqual([3, 4, 5].map(fsAward), FREE_SPINS.awards);
  const rng = makeRng(61);
  const xs = new Set(FREE_SPINS.multipliers.map((m) => m.x));
  for (let i = 0; i < 1500; i++) {
    const moons = 3 + (i % 3);
    const f = playFreeSpins(rng, moons);
    let left = fsAward(moons), awarded = left;
    for (const s of f.spins) {
      left--;
      if (s.moons >= 3) { left += FREE_SPINS.retriggerSpins; awarded += FREE_SPINS.retriggerSpins; }
      assert.equal(s.retrigger, s.moons >= 3);
      assert.equal(s.left, left);
      assert.equal(s.awarded, awarded);
      assert.ok(s.star.length <= 3);
      for (const [r, row, x] of s.star) {
        assert.ok(xs.has(x));
        assert.equal(s.board[r][row], SYM.WILD);
        assert.notEqual(s.landed[r][row], SYM.MOON);
        assert.equal(s.mults[r][row], x);
      }
      assert.ok(Math.abs(s.win - s.lines.reduce((t, w) => t + w.pay, 0)) < 1e-9);
    }
    assert.equal(left, 0);
    assert.equal(f.spins.length, awarded);
    assert.ok(Math.abs(f.win - f.spins.reduce((t, s) => t + s.win, 0)) < 1e-9);
  }
});

test('free spins strips: no Coins or Maps, Wilds only on reels 2-4', () => {
  FS_STRIPS.forEach((s, r) => {
    FS_COUNTS[r].forEach((n, sym) => assert.equal(s.filter((x) => x === sym).length, n));
    assert.ok(!s.includes(SYM.COIN) && !s.includes(SYM.MAP));
    if (r === 0 || r === 4) assert.ok(!s.includes(SYM.WILD));
  });
});

test('a spin with 3+ Moons plays free spins; debug forces work', () => {
  const rng = makeRng(62);
  for (let i = 0; i < 20000; i++) { const r = playSpin(rng, 1); assert.equal(!!r.fs, r.moons >= 3); }
  for (const m of [3, 4, 5]) { const r = playSpin(rng, 1, { moons: m }); assert.equal(r.fs!.moons, m); assert.equal(r.fs!.initial, fsAward(m)); }
  const s = playSpin(rng, 1, { moons: 3, star: true, retrigger: true });
  assert.ok(s.fs!.retriggers >= 1);
  assert.ok(s.fs!.spins.every((x) => x.star.length > 0));
});

test('Sasquatch Stomp: only on a respin with no coin; 1-3 coins into empty spots; respins reset', () => {
  const rng = makeRng(71);
  let stomps = 0;
  const sizes = new Set<number>();
  for (let i = 0; i < 6000; i++) {
    const h = playHoldSpin(rng, startGrid(3));
    const filled = new Set<string>();
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (startGrid(3)[r][row]) filled.add(`${r},${row}`);
    for (const s of h.respins) {
      for (const [r, row] of s.landed) { assert.ok(!filled.has(`${r},${row}`)); filled.add(`${r},${row}`); }
      if (s.stomp) {
        stomps++;
        assert.equal(s.landed.length, 0, 'a stomp only follows a respin with no coin');
        assert.ok(s.stomp.length >= 1 && s.stomp.length <= 3);
        sizes.add(s.stomp.length);
        for (const [r, row] of s.stomp) { assert.ok(!filled.has(`${r},${row}`), 'stomped coins land in empty spots'); filled.add(`${r},${row}`); }
        assert.equal(s.left, HOLD_SPIN.respins);
      }
    }
  }
  assert.ok(stomps > 100);
  assert.deepEqual([...sizes].sort(), [1, 2, 3]);
});

test('debug force: Hold & Spin with a Sasquatch Stomp', () => {
  const r = playSpin(makeRng(72), 1, { stomp: true });
  assert.ok(r.hold && r.hold.respins.some((s) => s.stomp));
});
