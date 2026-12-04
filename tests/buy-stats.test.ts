import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playBonusBuy, playSpin, buyCost, countCoins } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { BONUS_BUY, HOLD_SPIN } from '../src/config/math';
import { newStats, recordResult, upgradeStats } from '../src/renderer/stats';

test('a bought feature costs its price and always starts that feature', () => {
  const rng = makeRng(42);
  for (let i = 0; i < 40; i++) {
    const h = playBonusBuy(rng, 0.25, 'hold');
    assert.equal(h.bought, 'hold');
    assert.equal(h.cost, buyCost('hold', 0.25));
    assert.ok(h.hold && countCoins(h.hold.start) >= HOLD_SPIN.triggerCount);
    const f = playBonusBuy(rng, 0.25, 'fs');
    assert.ok(f.fs && f.fs.moons >= 3);
    const t = playBonusBuy(rng, 0.25, 'trail');
    assert.ok(t.trail);
  }
  assert.equal(buyCost('fs', 2), BONUS_BUY.fs * 2);
});

test('a paid spin costs the bet and is not a buy', () => {
  const r = playSpin(makeRng(7), 0.5);
  assert.equal(r.cost, 0.5);
  assert.equal(r.bought, null);
});

test('stats record spins, buys, features and the balance history', () => {
  const s = newStats(100), rng = makeRng(3);
  let bal = 100;
  for (let i = 0; i < 300; i++) {
    const r = playSpin(rng, 0.25);
    bal += r.amount - r.cost;
    recordResult(s, r, bal);
  }
  const b = playBonusBuy(rng, 0.25, 'hold');
  bal += b.amount - b.cost;
  recordResult(s, b, bal);
  assert.equal(s.spins, 300, 'a buy is not a spin');
  assert.equal(s.buys.hold, 1);
  assert.equal(s.holdBought, 1);
  assert.ok(Math.abs(s.wagered - (300 * 0.25 + BONUS_BUY.hold * 0.25)) < 1e-6);
  assert.ok(s.hits > 0 && s.hits < 300);
  assert.equal(s.balance.length, 301);
  assert.ok(Math.abs(s.balance[300] - bal) < 1e-6);
  assert.ok(s.hall.length > 0 && s.hall.length <= 10);
  for (let i = 1; i < s.hall.length; i++) assert.ok(s.hall[i - 1].amount >= s.hall[i].amount, 'best wins are sorted');
});

test('old saves without stats get fresh records', () => {
  const s = upgradeStats(undefined, 50);
  assert.equal(s.spins, 0);
  assert.equal(s.startBalance, 50);
  const partial = upgradeStats({ spins: 12, buys: { hold: 2 } }, 50);
  assert.equal(partial.spins, 12);
  assert.deepEqual(partial.buys, { hold: 2, fs: 0, trail: 0 });
});
