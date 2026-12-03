import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClusters, tumble, clusterPay, playClusterSpin, type Grid } from '../src/cluster/engine';
import { COLS, ROWS, CASCADE_MULTS, SYMBOLS, MAX_WIN_X } from '../src/cluster/math';
import { SYM } from '../src/config/math';
import { makeRng } from '../src/engine/rng';

/** A 7x7 checkerboard of two symbols: nothing touches its own kind, so there are no clusters. */
const board = (): Grid => Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, (_, r) => ((c + r) % 2 ? SYM.ACORN : SYM.PINECONE)));

test('checkerboard has no clusters', () => assert.equal(findClusters(board()).length, 0));

test('5 connected horizontally/vertically pay; diagonal does not connect', () => {
  const g = board();
  // an L of five bears
  for (const [c, r] of [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] as const) g[c][r] = SYM.BEAR;
  const cl = findClusters(g);
  assert.equal(cl.length, 1);
  assert.equal(cl[0].sym, SYM.BEAR);
  assert.equal(cl[0].cells.length, 5);
  const d = board();
  for (let i = 0; i < 5; i++) d[i][i] = SYM.TENT; // a diagonal line is not a cluster
  assert.equal(findClusters(d).length, 0);
  const four = board();
  for (const [c, r] of [[3, 3], [4, 3], [5, 3], [6, 3]] as const) four[c][r] = SYM.CANOE;
  assert.equal(findClusters(four).length, 0);
});

test('bigger clusters pay at least as much; premiums pay more than lows', () => {
  for (const s of SYMBOLS) for (let n = 5; n < 40; n++) assert.ok(clusterPay(s, n + 1) >= clusterPay(s, n));
  assert.equal(clusterPay(SYM.BEAR, 4), 0);
  assert.ok(clusterPay(SYM.BEAR, 5) > clusterPay(SYM.PINECONE, 5));
});

test('tumble: survivors fall, new symbols fill the top, column counts match', () => {
  const rng = makeRng(3);
  const g = board();
  for (const [c, r] of [[0, 4], [0, 5], [0, 6], [1, 6], [2, 6]] as const) g[c][r] = SYM.BEAR;
  const cl = findClusters(g);
  const { next, added } = tumble(rng, g, cl);
  assert.deepEqual(added, [3, 1, 1, 0, 0, 0, 0]);
  // column 0: the four survivors (rows 0-3) now sit in rows 3-6, in the same order
  assert.deepEqual(next[0].slice(3), g[0].slice(0, 4));
  assert.deepEqual(next[3], g[3]);
});

test('cascades: multipliers climb x1, x2, x3, x5, x8, x10 and the total adds up', () => {
  const rng = makeRng(9);
  let deep = 0;
  for (let i = 0; i < 20000; i++) {
    const s = playClusterSpin(rng);
    s.steps.forEach((st, k) => {
      assert.equal(st.mult, CASCADE_MULTS[Math.min(k, CASCADE_MULTS.length - 1)]);
      assert.ok(Math.abs(st.win - st.clusters.reduce((t, c) => t + c.base, 0) * st.mult) < 1e-9);
      if (k + 1 < s.steps.length) assert.deepEqual(s.steps[k + 1].grid, st.next);
    });
    const sum = s.steps.reduce((t, st) => t + st.win, 0);
    assert.ok(Math.abs(s.win - Math.min(MAX_WIN_X, sum)) < 1e-9);
    assert.equal(findClusters(s.final).length, 0);
    if (s.steps.length >= 3) deep++;
  }
  assert.ok(deep > 50, 'long cascade chains happen');
});
