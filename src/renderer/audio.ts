/**
 * Web Audio synth: every sound is generated in code.
 *   Ambience: crickets, a crackling campfire, and acoustic guitar songs that take turns (songs.ts)
 *             (Karplus-Strong plucked strings through a small room reverb).
 *   Effects:  reel spin and stops, wins, coin / moon / map landings, anticipation, roll-up ticks.
 * Four levels (master, music, ambience, effects) and a mute, set from the Sound menu.
 */
import { SONGS, CHORDS, nextSongIndex } from './songs';

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  ctx: AudioContext;
  master: GainNode; music: GainNode; amb: GainNode; sfx: GainNode; verb: ConvolverNode; verbIn: GainNode;
  settings = { master: 0.8, music: 0.5, amb: 0.7, sfx: 0.8, muted: false };
  private strings = new Map<number, AudioBuffer>();
  private noise: AudioBuffer;
  private started = false;
  private nextNote = 0;
  private step = 0;
  private timer: number | null = null;
  private cricketTimer: number | null = null;
  private crackleTimer: number | null = null;
  private anticNodes: { osc: OscillatorNode; g: GainNode } | null = null;
  /** 0 = calm campfire, 1 = roaring (Hold & Spin): more crackles, a louder bed */
  private fireHeat = 0;
  private fireBed: GainNode | null = null;

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const c = this.ctx;
    this.master = c.createGain();
    this.music = c.createGain();
    this.amb = c.createGain();
    this.sfx = c.createGain();
    this.verb = c.createConvolver();
    this.verbIn = c.createGain();
    this.verbIn.gain.value = 0.28;
    this.verb.buffer = this.impulse(2.2, 2.6);
    // the guitar gets a gentle treble cut (about 7 dB less treble overall than before, with the softer string)
    // so it sits warm and round under the effects
    const warm = c.createBiquadFilter();
    warm.type = 'highshelf'; warm.frequency.value = 3000; warm.gain.value = -3;
    this.music.connect(warm).connect(this.master);
    this.amb.connect(this.master);
    this.sfx.connect(this.master);
    this.verbIn.connect(this.verb).connect(this.master);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
  }

  apply() {
    const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
    this.music.gain.setTargetAtTime(s.music * 0.55, t, 0.05);
    this.amb.gain.setTargetAtTime(s.amb * 0.6, t, 0.05);
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
  }
  /** Called on the first tap / key press (browsers start audio only after a gesture). */
  resume() {
    void this.ctx.resume();
    if (this.started) return;
    this.started = true;
    this.startAmbience();
    this.startGuitar();
  }
  setMuted(m: boolean) { this.settings.muted = m; this.apply(); }

  // ======================= building blocks =======================

  private impulse(sec: number, decay: number) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  /**
   * Karplus-Strong plucked string, cached per MIDI note. Played with the flesh of a finger rather
   * than a pick: the noise that starts the string is smoothed first (no scratchy attack), and each
   * pass round the loop is damped with a gentle 3-point average, so the tone is warm and round.
   */
  private string(m: number) {
    let b = this.strings.get(m);
    if (b) return b;
    const c = this.ctx, sr = c.sampleRate, len = Math.floor(sr * 3);
    b = c.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    const N = Math.max(3, Math.round(sr / mtof(m)));
    // smoothed excitation: white noise through two passes of a one-pole low-pass, then centred
    let lp1 = 0, lp2 = 0, mean = 0;
    for (let i = 0; i < N; i++) { lp1 += 0.6 * (Math.random() * 2 - 1 - lp1); lp2 += 0.6 * (lp1 - lp2); d[i] = lp2; mean += lp2; }
    mean /= N;
    let peak = 0;
    for (let i = 0; i < N; i++) { d[i] -= mean; peak = Math.max(peak, Math.abs(d[i])); }
    for (let i = 0; i < N; i++) d[i] *= 0.9 / (peak || 1);
    const decay = 0.9975 - Math.max(0, m - 60) * 0.0004;
    for (let i = N; i < len; i++) {
      const a = d[i - N - 1 >= 0 ? i - N - 1 : i - N], k = d[i - N], z = d[i - N + 1];
      d[i] = (0.25 * a + 0.5 * k + 0.25 * z) * decay;
    }
    this.strings.set(m, b);
    return b;
  }

  private pluck(m: number, when: number, vol: number, dest: AudioNode = this.music, pan = 0) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.string(m);
    src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.004; // no two plucks quite identical
    const g = c.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.004);
    g.gain.setTargetAtTime(0, when + 2.2, 0.3);
    // harder plucks are a little brighter; the body adds warmth around 200 Hz
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1700 + vol * 5000; lp.Q.value = 0.45;
    const body = c.createBiquadFilter();
    body.type = 'peaking'; body.frequency.value = 210; body.Q.value = 1.4; body.gain.value = 4;
    const p = c.createStereoPanner();
    p.pan.value = pan;
    src.connect(body).connect(lp).connect(g).connect(p).connect(dest);
    g.connect(this.verbIn);
    src.start(when);
    src.stop(when + 3);
  }

  private tone(freq: number, when: number, dur: number, vol: number, type: OscillatorType = 'sine', dest: AudioNode = this.sfx, glideTo?: number) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, when + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + dur + 0.05);
    return g;
  }

  private burst(when: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 1, dest: AudioNode = this.sfx) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(when, Math.random() * 1.5);
    src.stop(when + dur + 0.05);
  }

  /** A one-shot stereo position for an effect (the node is collected when its sources end). */
  private at(pan: number, dest: AudioNode = this.sfx) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }

  // ======================= ambience =======================

  private startAmbience() {
    const c = this.ctx;
    // fire bed: low rumble + soft hiss
    const bed = c.createBufferSource();
    bed.buffer = this.noise; bed.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const bedG = c.createGain(); bedG.gain.value = 0.16;
    this.fireBed = bedG;
    bed.connect(lp).connect(bedG).connect(this.amb);
    const hiss = c.createBufferSource();
    hiss.buffer = this.noise; hiss.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.7;
    const hissG = c.createGain(); hissG.gain.value = 0.018;
    hiss.connect(bp).connect(hissG).connect(this.amb);
    bed.start(); hiss.start();
    // crackles and pops
    const crackle = () => {
      const t = c.currentTime + 0.02;
      const n = 1 + Math.floor(Math.random() * 3);
      const out = this.at(0.25 + (Math.random() - 0.5) * 0.7, this.amb); // the fire is on the right
      for (let i = 0; i < n; i++) {
        const tt = t + i * (0.01 + Math.random() * 0.03);
        this.burst(tt, 0.012 + Math.random() * 0.03, 0.12 + Math.random() * 0.22, 'highpass', 1500 + Math.random() * 3000, 0.8, out);
      }
      if (Math.random() < 0.12) this.burst(t, 0.09, 0.2, 'bandpass', 500 + Math.random() * 300, 2, out); // a log settles
      if (Math.random() < 0.04) { // a pocket of sap hisses
        this.burst(t + 0.05, 0.5 + Math.random() * 0.5, 0.03, 'bandpass', 5000 + Math.random() * 2000, 3, out);
      }
      this.crackleTimer = window.setTimeout(crackle, (60 + Math.random() * 420) / (1 + this.fireHeat * 2.5));
    };
    crackle();
    // crickets: a few voices at different pitches and tempos
    const voices = [{ f: 4400, pan: -0.6, every: 1.1 }, { f: 4900, pan: 0.5, every: 1.45 }, { f: 4150, pan: 0.1, every: 0.9 }];
    const next = voices.map(() => c.currentTime + Math.random());
    const crickets = () => {
      const now = c.currentTime;
      voices.forEach((v, i) => {
        while (next[i] < now + 0.3) {
          if (Math.random() < 0.8) this.chirp(next[i], v.f, v.pan);
          next[i] += v.every * (0.85 + Math.random() * 0.3) + (Math.random() < 0.1 ? 2 + Math.random() * 3 : 0);
        }
      });
      this.cricketTimer = window.setTimeout(crickets, 100);
    };
    crickets();
  }

  private chirp(when: number, f: number, pan: number) {
    const c = this.ctx;
    const p = c.createStereoPanner(); p.pan.value = pan;
    p.connect(this.amb);
    for (let k = 0; k < 3; k++) {
      const t = when + k * 0.045;
      const o = c.createOscillator(); o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.022, t + 0.008);
      g.gain.linearRampToValueAtTime(0, t + 0.03);
      o.connect(g).connect(p);
      o.start(t); o.stop(t + 0.04);
    }
  }

  // ======================= guitar songs =======================

  /** The song playing (an index into SONGS) and how many times its 8 bars have come round. */
  private song = 0;
  private songLoops = 0;
  private night = false;
  /** Plays each song twice, then moves on to another (see songs.ts). */
  private startGuitar() {
    this.nextNote = this.ctx.currentTime + 0.4;
    this.step = 0;
    const sched = () => {
      while (this.nextNote < this.ctx.currentTime + 0.25) {
        const song = SONGS[this.song], spb = 60 / song.bpm / 2, n = song.slots;
        const bar = Math.floor(this.step / n), pos = this.step % n;
        const chord = CHORDS[song.bars[bar]];
        const t0 = this.nextNote, human = () => (Math.random() - 0.5) * 0.012;
        const swing = pos % 2 ? spb * song.swing : 0;
        // melody and bass-run notes in this slot (fractions of a slot land in between)
        const extra = (song.notes || []).filter(([b, sl]) => b === bar && Math.floor(sl) === pos);
        const melodyHere = extra.some(([, sl, m]) => sl === pos && m >= 55), bassHere = extra.some(([, sl, m]) => sl === pos && m < 55);
        for (const [, sl, m, v] of extra) this.pluck(m, t0 + (sl - pos) * spb + (sl === pos ? swing : 0) + human(), v, this.music, m < 55 ? -0.25 : 0.3);
        if (bar === 7 && pos >= n - 2) {
          // a soft strum into the next loop
          if (pos === n - 2) [chord.bass[0], ...chord.top].forEach((m, i) => this.pluck(m, t0 + i * 0.018, 0.18, this.music, -0.2 + i * 0.12));
        } else {
          const ev = song.patterns[bar >= 4 ? 1 : 0][pos];
          if (ev[0] === 'b' && !bassHere) this.pluck(chord.bass[+ev[1]], t0 + human(), 0.34 + (Math.random() - 0.5) * 0.06, this.music, -0.25);
          else if (ev[0] === 't' && !melodyHere) this.pluck(chord.top[+ev[1]], t0 + swing + human(), 0.2, this.music, 0.2);
          else if (ev === 's' && !melodyHere) chord.top.forEach((m, i) => this.pluck(m, t0 + swing + i * 0.014, 0.13, this.music, 0.05 + i * 0.1));
        }
        this.nextNote += spb;
        this.step++;
        if (this.step >= 8 * n) {
          this.step = 0;
          if (++this.songLoops >= 2) { this.songLoops = 0; this.song = nextSongIndex(this.song, this.night); }
        }
      }
      this.timer = window.setTimeout(sched, 60);
    };
    sched();
  }
  /** The song playing now (for the debug panel). */
  get songName() { return SONGS[this.song].name; }
  /** Move on to another song: play the last bar's strum, then change. */
  nextSong() {
    const n = SONGS[this.song].slots;
    if (this.step < 7 * n) this.step = 7 * n; // finish on the last bar's strum, then change
    this.songLoops = 1;
  }

  // ======================= effects =======================

  private get now() { return this.ctx.currentTime; }
  /** A soft wooden tap. */
  click() {
    const t = this.now;
    this.burst(t, 0.03, 0.14, 'bandpass', 2300, 3);
    this.tone(540, t, 0.05, 0.07, 'triangle', this.sfx, 420);
  }
  spinStart() {
    const t = this.now;
    this.burst(t, 0.35, 0.12, 'bandpass', 700, 0.8);
    this.tone(220, t, 0.18, 0.06, 'triangle', this.sfx, 330);
  }
  /** Woody thunk as a reel lands; the last reel is a little heavier. */
  reelStop(i: number) {
    const t = this.now, j = 1 + (Math.random() - 0.5) * 0.06;
    const out = this.at(-0.6 + i * 0.3); // each reel lands in its own place, left to right
    this.tone((150 - i * 6) * j, t, 0.16, 0.32, 'sine', out, 70);
    this.burst(t, 0.04, 0.22, 'bandpass', 1400 * j, 1.5, out);
    this.tone((620 + i * 40) * j, t, 0.08, 0.05, 'triangle', out);
  }
  /** A struck coin: inharmonic partials (as a real metal disc rings), each dying away at its own rate. */
  coinLand() {
    const t = this.now, f = 1500 * (1 + (Math.random() - 0.5) * 0.06);
    const out = this.at((Math.random() - 0.5) * 0.6);
    [[1, 0.09, 0.7], [2.76, 0.05, 0.45], [5.4, 0.035, 0.25], [8.93, 0.02, 0.15]].forEach(([k, v, d]) => this.tone(f * k, t, d, v, 'sine', out));
    this.burst(t, 0.02, 0.1, 'highpass', 6000, 0.7, out);
  }
  moonLand(n: number) {
    const t = this.now, base = [72, 76, 79, 84, 88][Math.min(4, n - 1)];
    this.tone(mtof(base), t, 1.4, 0.12); this.tone(mtof(base + 12), t + 0.02, 1.0, 0.05); this.tone(mtof(base + 19), t + 0.05, 0.8, 0.03);
  }
  mapLand(n: number) {
    const t = this.now;
    this.burst(t, 0.18, 0.15, 'bandpass', 3000, 0.6);
    this.tone(mtof(55 + n * 5), t + 0.04, 0.5, 0.16, 'triangle');
  }
  anticipation(on: boolean) {
    const c = this.ctx, t = this.now;
    if (on && !this.anticNodes) {
      const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(110, t); osc.frequency.linearRampToValueAtTime(220, t + 2.5);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(1600, t + 2.5);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.3);
      osc.connect(lp).connect(g).connect(this.sfx);
      osc.start(t);
      this.anticNodes = { osc, g };
    } else if (!on && this.anticNodes) {
      const { osc, g } = this.anticNodes;
      g.gain.setTargetAtTime(0, t, 0.08);
      osc.stop(t + 0.5);
      this.anticNodes = null;
    }
  }
  /** Rising plucked arpeggio; bigger wins climb higher. */
  win(level: number) {
    const t = this.now;
    const notes = [67, 71, 74, 79, 83, 86, 91].slice(0, 3 + Math.min(4, level));
    notes.forEach((m, i) => this.pluck(m, t + i * 0.07, 0.28, this.sfx, -0.3 + i * 0.1));
  }
  lineTick(i: number) { this.pluck([74, 76, 79, 81, 83, 86][i % 6], this.now, 0.2, this.sfx, 0.2); }
  tick() { this.tone(1300 + Math.random() * 200, this.now, 0.04, 0.05, 'triangle', this.at((Math.random() - 0.5) * 0.4)); }
  /** The campfire roars during Hold & Spin. */
  setFireHeat(h: number) {
    this.fireHeat = h;
    this.fireBed?.gain.setTargetAtTime(0.16 + h * 0.22, this.now, 0.4);
  }
  /** Hold & Spin starts: a whoosh of flame and a bright strum. */
  holdStart() {
    const t = this.now;
    this.burst(t, 0.9, 0.3, 'lowpass', 900, 0.7);
    this.burst(t + 0.05, 0.6, 0.12, 'bandpass', 2500, 0.6);
    [55, 59, 62, 67, 71].forEach((m, i) => this.pluck(m, t + 0.25 + i * 0.03, 0.26, this.sfx, -0.3 + i * 0.15));
  }
  respinStart() { this.burst(this.now, 0.3, 0.09, 'bandpass', 1200, 1.2); }
  respinStop() { this.tone(520, this.now, 0.06, 0.05, 'triangle'); }
  /** A new coin reset the respins: a rising chime. */
  respinReset() {
    const t = this.now;
    [76, 79, 83].forEach((m, i) => this.tone(mtof(m), t + i * 0.06, 0.4, 0.07));
  }
  /** Each coin in the tally: plucks that climb as the total grows. */
  tally(i: number) {
    const scale = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91, 93, 95];
    this.pluck(scale[Math.min(scale.length - 1, i)], this.now, 0.26, this.sfx, 0.1);
    this.tone(2400, this.now, 0.15, 0.03);
  }
  jackpot(tier: string) {
    const t = this.now;
    const top = tier === 'GRAND' ? 4 : tier === 'MAJOR' ? 3 : tier === 'MINOR' ? 2 : 1;
    for (let k = 0; k <= top; k++) [67, 71, 74, 79].forEach((m, i) => this.pluck(m + k * 2, t + k * 0.32 + i * 0.03, 0.24, this.sfx, -0.3 + i * 0.2));
    this.burst(t, 0.8, 0.07, 'highpass', 4000);
  }
  // ---------- Night-Sky Free Spins ----------
  private pad: { oscs: OscillatorNode[]; g: GainNode } | null = null;
  private owlTimer: number | null = null;
  /** Night: a soft shimmering pad under the guitar and an owl now and then. */
  setNight(on: boolean) {
    const c = this.ctx, t = this.now;
    this.night = on;
    if (on && !this.pad) {
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 2.5);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      lp.connect(g).connect(this.music);
      g.connect(this.verbIn);
      const oscs = [43, 50, 55, 59, 62, 66].map((m, i) => {
        const o = c.createOscillator();
        o.type = i < 2 ? 'sine' : 'triangle';
        o.frequency.value = mtof(m);
        o.detune.value = (Math.random() - 0.5) * 12;
        const lfo = c.createOscillator(); lfo.frequency.value = 0.08 + i * 0.03;
        const lg = c.createGain(); lg.gain.value = 6;
        lfo.connect(lg).connect(o.detune);
        o.connect(lp);
        o.start(t); lfo.start(t);
        return o;
      });
      this.pad = { oscs, g };
      const owl = () => { if (!this.pad) return; this.owl(); this.owlTimer = window.setTimeout(owl, 9000 + Math.random() * 12000); };
      this.owlTimer = window.setTimeout(owl, 4000);
    } else if (!on && this.pad) {
      const { oscs, g } = this.pad;
      g.gain.setTargetAtTime(0, t, 0.6);
      oscs.forEach((o) => o.stop(t + 3));
      this.pad = null;
      if (this.owlTimer) clearTimeout(this.owlTimer);
    }
  }
  /** "hoo, hoo-hoo" far off in the pines */
  owl() {
    const t = this.now;
    [[0, 0.32], [0.55, 0.16], [0.78, 0.3]].forEach(([d, len]) => {
      const g = this.tone(392, t + d, len, 0.035, 'sine', this.amb, 360);
      void g;
    });
  }
  starWhoosh() {
    const c = this.ctx, t = this.now;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(800, t); bp.frequency.exponentialRampToValueAtTime(6000, t + 1.1);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 1.3);
    src.connect(bp).connect(g).connect(this.sfx);
    src.start(t, Math.random()); src.stop(t + 1.4);
    for (let i = 0; i < 10; i++) this.tone(mtof(84 + (i % 5) * 3), t + 0.1 + i * 0.09, 0.3, 0.025);
  }
  /** A Wild Multiplier lands: brighter for bigger multipliers. */
  wildDrop(x: number) {
    const t = this.now, base = x >= 5 ? 84 : x >= 3 ? 79 : 76;
    [0, 4, 7, 12].forEach((s, i) => this.tone(mtof(base + s), t + i * 0.04, 0.5, 0.07));
  }
  retrigger() {
    const t = this.now;
    [72, 76, 79, 84, 88].forEach((m, i) => this.pluck(m, t + i * 0.08, 0.26, this.sfx));
    [76, 79, 84].forEach((m) => this.tone(mtof(m), t + 0.45, 1.0, 0.05));
  }

  /** The Trail Map unrolls: paper, then a walking-tune lick. */
  trailStart() {
    const t = this.now;
    this.burst(t, 0.5, 0.18, 'bandpass', 3200, 0.5);
    [67, 69, 71, 74, 76, 79].forEach((m, i) => this.pluck(m, t + 0.3 + i * 0.11, 0.24, this.sfx, -0.2 + i * 0.08));
  }
  /** Rustling through a bush / turning over a rock. */
  rustle() {
    const t = this.now;
    for (let i = 0; i < 4; i++) this.burst(t + i * 0.05, 0.07, 0.12, 'bandpass', 1800 + Math.random() * 1500, 0.8);
  }
  reveal(kind: string) {
    const t = this.now;
    if (kind === 'prize') { [72, 76, 79].forEach((m, i) => this.pluck(m, t + i * 0.05, 0.26, this.sfx)); this.tone(2600, t, 0.3, 0.04); }
    else if (kind === 'pick') { this.tone(mtof(79), t, 0.25, 0.1, 'triangle'); this.tone(mtof(84), t + 0.09, 0.35, 0.1, 'triangle'); }
    else if (kind === 'mult') { for (let i = 0; i < 8; i++) this.tone(mtof(76 + i * 2), t + i * 0.035, 0.3, 0.05); }
    else if (kind === 'spray') { this.burst(t, 0.6, 0.18, 'highpass', 2500, 0.5); this.tone(mtof(74), t + 0.1, 0.4, 0.08, 'triangle'); }
    else if (kind === 'bear') this.growl();
  }
  /** A bear: low, rough and close. */
  growl() {
    const c = this.ctx, t = this.now;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(110, t + 0.25); o.frequency.linearRampToValueAtTime(55, t + 1.0);
    const lfo = c.createOscillator(); lfo.frequency.value = 23;
    const lg = c.createGain(); lg.gain.value = 18;
    lfo.connect(lg).connect(o.frequency);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.08); g.gain.setTargetAtTime(0, t + 0.7, 0.2);
    o.connect(lp).connect(g).connect(this.sfx);
    o.start(t); lfo.start(t); o.stop(t + 1.4); lfo.stop(t + 1.4);
    this.burst(t, 0.9, 0.12, 'lowpass', 400, 0.7);
  }
  /** Sasquatch Stomp: a deep ground-shaking thud with a rumble. */
  stomp() {
    const t = this.now;
    this.tone(44, t, 0.9, 0.5, 'sine', this.sfx, 30); // the sub you feel more than hear
    this.tone(70, t, 0.6, 0.6, 'sine', this.sfx, 28);
    this.tone(140, t, 0.25, 0.25, 'triangle', this.sfx, 50);
    this.burst(t, 0.9, 0.35, 'lowpass', 220, 0.8);
    this.burst(t + 0.02, 0.25, 0.18, 'bandpass', 900, 1.2);
  }

  /** Bear Spray goes off and the bear runs. */
  sprayHiss() {
    const t = this.now;
    this.burst(t, 0.9, 0.25, 'highpass', 3000, 0.4);
    for (let i = 0; i < 6; i++) this.burst(t + 0.5 + i * 0.09, 0.06, 0.1, 'bandpass', 500, 2);
  }
  hikeOver() { const t = this.now; [67, 64, 60].forEach((m, i) => this.pluck(m, t + i * 0.22, 0.25, this.sfx)); }
  /** Each celebration tier: BIG strums, MEGA adds a rising run, EPIC a full fanfare with shimmer. */
  tierUp(name: string) {
    const t = this.now;
    const lvl = name === 'EPIC WIN' ? 3 : name === 'MEGA WIN' ? 2 : 1;
    const chords = [[55, 59, 62, 67], [57, 60, 64, 69], [59, 62, 67, 71], [60, 64, 67, 72], [62, 66, 69, 74]];
    for (let k = 0; k < 1 + lvl; k++) {
      const ch = chords[Math.min(chords.length - 1, k + lvl - 1)];
      ch.forEach((m, i) => this.pluck(m + (lvl - 1) * 2, t + k * 0.28 + i * 0.022, 0.26, this.sfx, -0.3 + i * 0.12));
    }
    this.burst(t, 0.6 + lvl * 0.3, 0.06 + lvl * 0.03, 'highpass', 3500);
    if (lvl >= 2) for (let i = 0; i < 6 * lvl; i++) this.tone(mtof(79 + (i % 6) * 2 + lvl * 2), t + 0.3 + i * 0.05, 0.4, 0.03);
    if (lvl === 3) this.tone(mtof(43), t, 1.6, 0.12, 'sine');
  }
  bigWin() {
    const t = this.now;
    [[55, 59, 62, 67], [57, 60, 64, 69], [59, 62, 67, 71], [55, 59, 62, 67, 71, 74]].forEach((ch, k) =>
      ch.forEach((m, i) => this.pluck(m, t + k * 0.42 + i * 0.022, 0.26, this.sfx, -0.3 + i * 0.12)));
    this.burst(t, 1.2, 0.08, 'highpass', 3000);
  }
}
