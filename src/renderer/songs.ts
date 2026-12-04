/**
 * The acoustic guitar songs the campfire plays, one after another (see Audio.startGuitar).
 * Each is 8 bars, played twice before the next one starts, so the music changes every
 * minute or so without ever feeling like a playlist.
 *
 * A bar is `slots` eighth notes (8 for 4/4, 6 for the waltz). Each slot of a pattern says what
 * the right hand plays:
 *   b0 / b1   the chord's first or second bass note (thumb)
 *   t0..t2    one of the chord's three treble strings (fingers)
 *   s         a soft brush across the treble strings
 *   -         nothing
 * Pattern A plays bars 1-4 and pattern B bars 5-8. `notes` adds melody and bass-run notes on
 * top: [bar, slot, MIDI note, volume]. The last bar always ends in a soft strum that leads into
 * the next loop (or the next song).
 */

export interface Chord { bass: [number, number]; top: [number, number, number] }

/** Open-position voicings (MIDI: 40 = low E). */
export const CHORDS: Record<string, Chord> = {
  G: { bass: [43, 50], top: [55, 59, 62] },
  Em: { bass: [40, 47], top: [55, 59, 64] },
  C: { bass: [48, 52], top: [55, 60, 64] },
  D: { bass: [50, 45], top: [57, 62, 66] },
  Bm: { bass: [47, 54], top: [54, 59, 62] },
  A: { bass: [45, 52], top: [57, 61, 64] },
  Am: { bass: [45, 52], top: [57, 60, 64] },
  F: { bass: [41, 48], top: [53, 57, 60] },
};

export interface Song {
  name: string;
  /** quarter notes per minute */
  bpm: number;
  /** eighth notes per bar */
  slots: number;
  /** how late the off-beat eighths land, as a fraction of an eighth (0 = straight) */
  swing: number;
  /** one chord name per bar (8 bars) */
  bars: string[];
  patterns: [string[], string[]];
  notes?: [number, number, number, number][];
}

export const SONGS: Song[] = [
  {
    // the original loop: Travis-style fingerpicking with a hammer-on lick in bar 4
    name: 'Campfire', bpm: 82, slots: 8, swing: 0.12,
    bars: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'],
    patterns: [['b0', 't2', 'b1', 't1', 'b0', 't0', 'b1', 't1'], ['b0', 't1', 't2', 'b1', 't0', 't2', 'b1', 't0']],
    notes: [[3, 5, 62, 0.2], [3, 5.5, 64, 0.13]],
  },
  {
    // rolling arpeggios up and down the chord, a high melody singing over them
    name: 'Lakeside', bpm: 92, slots: 8, swing: 0.06,
    bars: ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'A'],
    patterns: [['b0', 't0', 't1', 't2', 'b1', 't2', 't1', 't0'], ['b0', 't1', 't2', 't1', 'b1', 't0', 't2', 't1']],
    notes: [[1, 0, 74, 0.22], [1, 3, 76, 0.2], [1, 6, 78, 0.22], [3, 0, 76, 0.22], [3, 4, 73, 0.2],
      [5, 0, 74, 0.22], [5, 3, 71, 0.2], [5, 6, 69, 0.2], [7, 0, 73, 0.22], [7, 3, 74, 0.2]],
  },
  {
    // slower, in A minor: the trail after dark
    name: 'Night Trail', bpm: 74, slots: 8, swing: 0,
    bars: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'],
    patterns: [['b0', 't1', 't0', 't2', 'b1', 't1', 't0', 't2'], ['b0', 't0', 't2', 't1', 'b1', 't2', '-', 't1']],
    notes: [[0, 0, 72, 0.22], [0, 4, 71, 0.18], [1, 0, 69, 0.22], [2, 0, 67, 0.2], [2, 4, 72, 0.2], [3, 0, 71, 0.22], [3, 6, 74, 0.18],
      [4, 0, 76, 0.22], [4, 4, 74, 0.2], [5, 0, 72, 0.22], [6, 0, 71, 0.2], [6, 4, 67, 0.18], [7, 0, 69, 0.22]],
  },
  {
    // a waltz in 3/4: bass on one, brushed chords on two and three
    name: 'Ridge Waltz', bpm: 100, slots: 6, swing: 0,
    bars: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
    patterns: [['b0', '-', 's', '-', 's', '-'], ['b0', 't1', 't2', 'b1', 't1', 't2']],
    notes: [[0, 0, 76, 0.22], [1, 0, 72, 0.22], [1, 4, 74, 0.18], [2, 0, 77, 0.22], [2, 2, 76, 0.18], [3, 0, 74, 0.22],
      [4, 0, 79, 0.22], [5, 0, 76, 0.22], [6, 0, 77, 0.22], [6, 2, 76, 0.18], [7, 0, 74, 0.2]],
  },
  {
    // boom-chick: alternating bass and a brushed chord, with bass walk-ups into the changes
    name: 'Old Hiker', bpm: 104, slots: 8, swing: 0.15,
    bars: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'],
    patterns: [['b0', '-', 's', '-', 'b1', '-', 's', '-'], ['b0', '-', 's', 't2', 'b1', '-', 's', 't1']],
    notes: [[0, 6, 45, 0.28], [0, 7, 47, 0.28], [2, 6, 47, 0.26], [2, 7, 49, 0.26], [4, 6, 45, 0.28], [4, 7, 47, 0.28], [5, 6, 47, 0.26], [5, 7, 49, 0.26]],
  },
];

/** Picks the next song: never the one just played; at night, Night Trail when it can. */
export function nextSongIndex(current: number, night: boolean, rnd = Math.random) {
  const nightIdx = SONGS.findIndex((s) => s.name === 'Night Trail');
  if (night && nightIdx !== current) return nightIdx;
  let i = current;
  while (i === current) i = Math.floor(rnd() * SONGS.length);
  return i;
}
