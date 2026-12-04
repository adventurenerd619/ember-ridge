import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, CHORDS, nextSongIndex } from '../src/renderer/songs';

test('every song is 8 bars of known chords with full-length patterns', () => {
  for (const s of SONGS) {
    assert.equal(s.bars.length, 8, s.name);
    for (const c of s.bars) assert.ok(CHORDS[c], `${s.name}: unknown chord ${c}`);
    for (const p of s.patterns) {
      assert.equal(p.length, s.slots, `${s.name}: pattern length`);
      for (const ev of p) assert.match(ev, /^(b[01]|t[012]|s|-)$/, `${s.name}: bad event ${ev}`);
    }
    assert.ok(s.bpm >= 60 && s.bpm <= 130, `${s.name}: tempo`);
  }
});

test('melody and bass-run notes sit inside their song, in guitar range', () => {
  for (const s of SONGS) for (const [bar, slot, m, v] of s.notes || []) {
    assert.ok(bar >= 0 && bar < 8 && slot >= 0 && slot < s.slots, `${s.name}: note at ${bar}/${slot}`);
    assert.ok(m >= 40 && m <= 88, `${s.name}: note ${m} out of range`);
    assert.ok(v > 0 && v <= 0.4, `${s.name}: volume ${v}`);
  }
});

test('the next song is never the one just played, and night prefers Night Trail', () => {
  const night = SONGS.findIndex((s) => s.name === 'Night Trail');
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const seen = new Set<number>();
  for (let cur = 0, i = 0; i < 500; i++) {
    const next = nextSongIndex(cur, false, rnd);
    assert.notEqual(next, cur);
    seen.add(next);
    cur = next;
  }
  assert.equal(seen.size, SONGS.length, 'every song comes up');
  assert.equal(nextSongIndex(0, true, rnd), night);
  assert.notEqual(nextSongIndex(night, true, rnd), night);
});
