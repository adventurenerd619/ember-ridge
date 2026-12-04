import { Container, Sprite } from 'pixi.js';
import { TEX } from '../art/textures';
import { BULBS } from '../art/svg';
import { L } from '../layout';
import { particles } from '../motion';

interface Particle { s: Sprite; vx: number; vy: number; life: number; max: number; wob: number }

/** Rising sparks: spawn at a point (or along a line), drift up, flicker and fade. */
export class EmberField extends Container {
  private parts: Particle[] = [];
  private acc = 0;
  rate = 10; // per second
  spread = 60;
  rise = 0.06;
  size = 1;
  constructor(private tex = TEX.ember) { super(); }
  spawn(n = 1, x = 0, y = 0, burst = false) {
    n = particles(n);
    for (let i = 0; i < n; i++) {
      const s = new Sprite(this.tex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.position.set(x + (Math.random() - 0.5) * this.spread, y + (Math.random() - 0.5) * 10);
      s.scale.set((0.35 + Math.random() * 0.55) * this.size);
      const ang = burst ? Math.random() * Math.PI * 2 : -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      const sp = burst ? 0.15 + Math.random() * 0.45 : this.rise * (0.6 + Math.random() * 0.9);
      const max = burst ? 900 + Math.random() * 900 : 1800 + Math.random() * 2200;
      this.parts.push({ s, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max, wob: Math.random() * 10 });
      this.addChild(s);
    }
  }
  update(dt: number) {
    this.acc += (dt / 1000) * this.rate;
    while (this.acc >= 1) { this.acc--; this.spawn(1); }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += dt;
      p.vy -= dt * 0.00002; // hot air keeps lifting
      p.s.x += p.vx * dt + Math.sin((p.life + p.wob * 300) / 260) * 0.25;
      p.s.y += p.vy * dt;
      const k = p.life / p.max;
      p.s.alpha = (k < 0.1 ? k * 10 : 1 - k) * (0.7 + Math.random() * 0.3);
      if (p.life >= p.max) { p.s.destroy(); this.parts.splice(i, 1); }
    }
  }
}

/** The campfire: stone ring and logs, layered flickering flames, a light pool and rising embers. */
export class Campfire extends Container {
  base = new Sprite(TEX.campfire);
  light = new Sprite(TEX.glow);
  flames: { s: Sprite; ph: number; sp: number; bx: number; sx: number; sy: number }[] = [];
  embers = new EmberField();
  flare = 0; // 0 = calm, 1 = roaring (Hold & Spin)
  private flareTarget = 0;
  private t = 0;
  constructor() {
    super();
    this.light.anchor.set(0.5); this.light.tint = 0xff7a2a; this.light.blendMode = 'add'; this.light.scale.set(4, 2.8); this.light.y = -120; this.light.alpha = 0.45;
    this.base.anchor.set(0.5, 1); this.base.scale.set(0.8);
    this.addChild(this.light, this.base);
    const specs = [
      { bx: -40, sx: 0.9, sy: 0.9, tint: 0xff5a14 }, { bx: 38, sx: 0.9, sy: 1.0, tint: 0xff5a14 },
      { bx: -14, sx: 1.2, sy: 1.45, tint: 0xff8a2a }, { bx: 16, sx: 1.1, sy: 1.3, tint: 0xff8a2a },
      { bx: 0, sx: 0.85, sy: 1.0, tint: 0xffe08a }, { bx: -4, sx: 0.5, sy: 0.6, tint: 0xffffff },
    ];
    for (const f of specs) {
      const s = new Sprite(TEX.flame);
      s.anchor.set(0.5, 0.95); s.tint = f.tint; s.blendMode = 'add';
      s.position.set(f.bx, -64);
      this.addChild(s);
      this.flames.push({ s, ph: Math.random() * 10, sp: 0.8 + Math.random() * 0.5, bx: f.bx, sx: f.sx, sy: f.sy });
    }
    this.embers.position.set(0, -110);
    this.embers.spread = 70;
    this.embers.rate = 9;
    this.addChild(this.embers);
  }
  setFlare(on: boolean) { this.flareTarget = on ? 1 : 0; }
  /** A one-off whoosh: a burst of sparks (a coin landing in Hold & Spin, a big win). */
  puff(n = 14) { this.embers.spawn(n, 0, -20); }
  update(dt: number) {
    this.t += dt;
    this.flare += (this.flareTarget - this.flare) * Math.min(1, dt / 500);
    const f = 1 + this.flare * 0.7;
    for (const fl of this.flames) {
      const n = Math.sin(this.t / (130 / fl.sp) + fl.ph) * 0.5 + Math.sin(this.t / (57 / fl.sp) + fl.ph * 2) * 0.3 + Math.sin(this.t / 23 + fl.ph) * 0.12;
      fl.s.scale.set(fl.sx * (1 + n * 0.08) * (1 + this.flare * 0.25), fl.sy * (1 + n * 0.18) * f);
      fl.s.x = fl.bx + Math.sin(this.t / 300 + fl.ph) * 4;
      fl.s.skew.x = Math.sin(this.t / 210 + fl.ph) * 0.08;
    }
    const lf = Math.sin(this.t / 90) * 0.05 + Math.sin(this.t / 37) * 0.04;
    this.light.alpha = (0.42 + lf) * (1 + this.flare * 0.6);
    this.light.scale.set(4 * (1 + this.flare * 0.35), 2.8 * (1 + this.flare * 0.35));
    this.embers.rate = 9 + this.flare * 30;
    this.embers.rise = 0.06 + this.flare * 0.05;
    this.embers.update(dt);
  }
}

/** The burned-wood logo with sparks drifting up from its letters. */
export class Logo extends Container {
  sign = new Sprite(TEX.logo);
  glow = new Sprite(TEX.glow);
  embers = new EmberField();
  private t = 0;
  constructor() {
    super();
    this.sign.anchor.set(0.5);
    this.sign.scale.set(1 / 1.25);
    this.glow.anchor.set(0.5); this.glow.tint = 0xff6a1a; this.glow.blendMode = 'add'; this.glow.scale.set(4.4, 0.7); this.glow.alpha = 0.18;
    this.embers.spread = 560; this.embers.rate = 7; this.embers.rise = 0.035; this.embers.size = 0.8;
    this.embers.y = -10;
    this.addChild(this.glow, this.sign, this.embers);
  }
  relayout() { this.position.set(L.logo.x, L.logo.y); this.scale.set(L.logo.s); }
  update(dt: number) {
    this.t += dt;
    this.glow.alpha = 0.16 + Math.sin(this.t / 420) * 0.05 + Math.sin(this.t / 97) * 0.02;
    this.embers.update(dt);
  }
}

/** The dusk ridge: the scene, twinkling string lights and a few early fireflies. */
export class Background extends Container {
  scene = new Sprite(TEX.dusk);
  nightScene = new Sprite(TEX.night);
  /** northern lights, twinkling stars (night only) */
  sky = new Container();
  auroras: { s: Sprite; ph: number; bx: number; by: number }[] = [];
  twinkles: { s: Sprite; ph: number; sp: number }[] = [];
  bulbs: { s: Sprite; ph: number }[] = [];
  bulbLayer = new Container();
  /** fireflies: the first 14 show at dusk; the rest join at night */
  flies: { s: Sprite; x: number; y: number; ph: number; sp: number; nightOnly: boolean }[] = [];
  /** 0 = dusk, 1 = starry night */
  night = 0;
  private nightTarget = 0;
  private t = 0;
  constructor() {
    super();
    this.nightScene.alpha = 0;
    this.sky.alpha = 0;
    this.addChild(this.scene, this.nightScene, this.sky, this.bulbLayer);
    // two aurora ribbons, green and teal-violet, swaying above the ridge
    const ribbons: [string, number, number, number, number][] = [['aurora1', 0x5cffb0, 120, 60, 1.25], ['aurora2', 0x7ad8ff, 820, 20, 1.15], ['aurora1', 0xb07aff, 1250, 90, 0.9]];
    for (const [tex, tint, x, y, s] of ribbons) {
      const a = new Sprite(TEX[tex]);
      a.anchor.set(0.5, 1); a.tint = tint; a.blendMode = 'add'; a.scale.set(s); a.alpha = 0.55;
      a.position.set(x + 450 * s, y + 360 * s);
      this.sky.addChild(a);
      this.auroras.push({ s: a, ph: Math.random() * 10, bx: a.x, by: a.y });
    }
    for (let i = 0; i < 40; i++) {
      const s = new Sprite(TEX.sparkle);
      s.anchor.set(0.5); s.scale.set(0.1 + Math.random() * 0.15); s.blendMode = 'add';
      s.position.set(Math.random() * 1920, Math.random() * 480);
      this.sky.addChild(s);
      this.twinkles.push({ s, ph: Math.random() * 100, sp: 0.5 + Math.random() * 1.5 });
    }
    for (const b of BULBS) {
      const s = new Sprite(TEX.glow);
      s.anchor.set(0.5); s.position.set(b.x, b.y + 6); s.scale.set(0.22); s.tint = 0xffc060; s.blendMode = 'add';
      this.bulbLayer.addChild(s);
      this.bulbs.push({ s, ph: Math.random() * 100 });
    }
    for (let i = 0; i < 44; i++) {
      const nightOnly = i >= 14;
      const s = new Sprite(TEX.glow);
      s.anchor.set(0.5); s.scale.set(nightOnly ? 0.05 + Math.random() * 0.05 : 0.07); s.tint = 0xd8ff7a; s.blendMode = 'add';
      const x = nightOnly ? Math.random() * 1920 : Math.random() < 0.5 ? 40 + Math.random() * 380 : 1500 + Math.random() * 380;
      const y = nightOnly ? 560 + Math.random() * 480 : 640 + Math.random() * 260;
      this.bulbLayer.addChild(s);
      this.flies.push({ s, x, y, ph: Math.random() * 100, sp: 0.5 + Math.random(), nightOnly });
    }
    this.relayout();
  }
  relayout() {
    this.scale.set(L.bg.s);
    this.position.set(L.bg.x, L.bg.y);
  }
  /** Fades between dusk and the starry free-spins night. */
  setNight(on: boolean) { this.nightTarget = on ? 1 : 0; }
  update(dt: number) {
    this.t += dt;
    this.night += Math.sign(this.nightTarget - this.night) * Math.min(Math.abs(this.nightTarget - this.night), dt / 1800);
    const n = this.night;
    this.nightScene.alpha = n;
    this.sky.alpha = n;
    if (n > 0) {
      for (const a of this.auroras) {
        a.s.skew.x = Math.sin(this.t / 2600 + a.ph) * 0.18;
        a.s.scale.y = (0.9 + Math.sin(this.t / 1900 + a.ph * 2) * 0.15) * Math.abs(a.s.scale.x);
        a.s.alpha = 0.7 + Math.sin(this.t / 1400 + a.ph) * 0.2;
        a.s.x = a.bx + Math.sin(this.t / 5000 + a.ph) * 40;
      }
      for (const tw of this.twinkles) tw.s.alpha = Math.max(0, Math.sin(this.t / (500 / tw.sp) + tw.ph)) * 0.9;
    }
    for (const b of this.bulbs) b.s.alpha = 0.55 + Math.sin(this.t / 700 + b.ph) * 0.15 + (Math.sin(this.t / 53 + b.ph * 7) > 0.995 ? -0.4 : 0);
    for (const f of this.flies) {
      f.s.position.set(f.x + Math.sin(this.t / (900 / f.sp) + f.ph) * 40, f.y + Math.sin(this.t / (1300 / f.sp) + f.ph * 2) * 26);
      f.s.alpha = Math.max(0, Math.sin(this.t / (600 / f.sp) + f.ph)) * 0.9 * (f.nightOnly ? n : 1);
    }
  }
}
