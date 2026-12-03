/**
 * Ember Ridge: Cluster Edition — standalone prototype page.
 * A 7x7 grid with the main game's symbols and art. Clusters of 5+ explode and the columns tumble;
 * consecutive cascades raise the multiplier. It has its own balance (separate save key) and never
 * touches the main game. Art, tweens and sounds are borrowed read-only from the main game's code.
 */
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import * as A from '../renderer/art/svg';
import { initTweens, tween, wait, ease, every, clock, Skipper } from '../renderer/tween';
import { Audio } from '../renderer/audio';
import { h } from '../renderer/ui/dom';
import { makeGameRng } from '../engine/rng';
import { playClusterSpin, type Grid, type Cluster, type CascadeStep } from './engine';
import { COLS, ROWS, CASCADE_MULTS, BET_CREDITS, STARTING_CREDITS, WIN_TIERS } from './math';

// ======================= textures (only what this page needs) =======================

const TEX: Record<string, Texture> = {};
const RES = 1.5;
async function svgToTexture(svg: string, scale = 1): Promise<Texture> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = Math.ceil(img.width * scale); c.height = Math.ceil(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const t = Texture.from(c);
  t.source.scaleMode = 'linear';
  return t;
}

// ======================= layout =======================

interface Lay { portrait: boolean; w: number; h: number; cell: number; gx: number; gy: number; logoY: number; logoS: number }
const L: Lay = { portrait: false, w: 1920, h: 1080, cell: 112, gx: 0, gy: 0, logoY: 0, logoS: 0 };
function setLayout(W: number, H: number) {
  L.portrait = H > W * 1.15;
  if (L.portrait) {
    L.w = 1080; L.h = Math.round(Math.max(1920, Math.min(2400, (1080 * H) / W)));
    L.cell = 140; L.gx = (1080 - 140 * COLS) / 2; L.gy = 300; L.logoY = 120; L.logoS = 1;
  } else {
    L.w = 1920; L.h = 1080; L.cell = 112; L.gx = (1920 - 112 * COLS) / 2; L.gy = 196; L.logoY = 82; L.logoS = 0.62;
  }
}
const textStyle = (size: number, fill = '#ffe3a8', stroke = 6) => ({
  fontFamily: A.DISPLAY_FONT, fontSize: size, fontWeight: 'bold' as const, fill,
  stroke: { color: '#1a0d05', width: stroke, join: 'round' as const },
  dropShadow: { color: '#000000', alpha: 0.55, blur: 6, distance: 3, angle: Math.PI / 2 }, align: 'center' as const,
});
const fmt = (credits: number) => (Math.round(credits * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });

// ======================= the grid =======================

class Piece extends Container {
  glow = new Sprite();
  sp = new Sprite();
  constructor(public sym: number) {
    super();
    this.glow.texture = TEX.glow; this.glow.anchor.set(0.5); this.glow.blendMode = 'add'; this.glow.visible = false; this.glow.tint = 0xffd27a;
    this.sp.texture = TEX['sym' + sym]; this.sp.anchor.set(0.5);
    this.addChild(this.glow, this.sp);
    this.fit();
  }
  fit() { this.sp.scale.set((L.cell * 0.94) / (200 * RES)); this.glow.scale.set(L.cell / 160); }
}

/** Embers that burst from an exploding symbol. */
function burst(layer: Container, x: number, y: number, n: number, tint = 0xffa040) {
  for (let i = 0; i < n; i++) {
    const s = new Sprite(TEX.ember);
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * (L.cell * 0.9);
    s.anchor.set(0.5); s.blendMode = 'add'; s.tint = tint; s.scale.set(0.8 + Math.random() * 1.2); s.position.set(x, y);
    layer.addChild(s);
    void tween(s, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - 20, alpha: 0 }, 450 + Math.random() * 400, ease.outQuad).then(() => s.destroy());
  }
}

class GridView extends Container {
  body = new Container();
  maskG = new Graphics();
  fx = new Container();
  labels = new Container();
  pieces: (Piece | null)[][] = [];
  constructor() {
    super();
    this.addChild(this.body, this.maskG, this.fx, this.labels);
    this.body.mask = this.maskG;
    this.relayout();
  }
  relayout() {
    this.position.set(L.gx, L.gy);
    this.maskG.clear().rect(0, 0, L.cell * COLS, L.cell * ROWS).fill(0xffffff);
    for (const col of this.pieces) for (const p of col) p?.fit();
    this.pieces.forEach((col, c) => col.forEach((p, r) => p?.position.set(this.cx(c), this.cy(r))));
  }
  cx(c: number) { return c * L.cell + L.cell / 2; }
  cy(r: number) { return r * L.cell + L.cell / 2; }

  /** The old grid falls away and the new one drops in column by column, each landing with a bounce. */
  async dropIn(g: Grid, fast: boolean, onColumn: (c: number) => void) {
    const old = this.pieces.flat().filter(Boolean) as Piece[];
    if (old.length) await Promise.all(old.map((p, i) => tween(p, { y: p.y + L.cell * (ROWS + 1) }, fast ? 160 : 300, ease.inQuad, (i % COLS) * (fast ? 10 : 25)).then(() => p.destroy())));
    this.pieces = g.map((col) => col.map((s) => new Piece(s)));
    const jobs: Promise<void>[] = [];
    this.pieces.forEach((col, c) => {
      col.forEach((p, r) => {
        p!.position.set(this.cx(c), this.cy(r) - L.cell * (ROWS + 1));
        this.body.addChild(p!);
        jobs.push(tween(p!, { y: this.cy(r) }, fast ? 260 : 480, ease.outBounce, c * (fast ? 40 : 90) + (ROWS - r) * (fast ? 8 : 20)));
      });
      setTimeout(() => onColumn(c), (c * (fast ? 40 : 90) + (fast ? 200 : 380)) / clock.speed);
    });
    await Promise.all(jobs);
  }

  /** Lights the winning clusters and labels each with what it pays. */
  showClusters(cls: Cluster[], label: (cl: Cluster) => string) {
    this.labels.removeChildren().forEach((c) => c.destroy());
    const outline = new Graphics();
    for (const cl of cls) {
      for (const [c, r] of cl.cells) {
        const p = this.pieces[c][r]!;
        p.glow.visible = true;
        void tween(p, { 'scale.x': 1.12, 'scale.y': 1.12 }, 160).then(() => tween(p, { 'scale.x': 1, 'scale.y': 1 }, 200));
        outline.roundRect(c * L.cell + 5, r * L.cell + 5, L.cell - 10, L.cell - 10, 14).stroke({ width: 4, color: 0xffd27a, alpha: 0.9 });
      }
      const mx = cl.cells.reduce((s, [c]) => s + this.cx(c), 0) / cl.cells.length;
      const my = cl.cells.reduce((s, [, r]) => s + this.cy(r), 0) / cl.cells.length;
      const t = new Text({ text: label(cl), style: textStyle(Math.round(L.cell * 0.36), '#fff1d6', 6) });
      t.anchor.set(0.5); t.position.set(mx, my); t.scale.set(0.4);
      void tween(t, { 'scale.x': 1, 'scale.y': 1 }, 300, ease.outBack);
      this.labels.addChild(t);
    }
    this.labels.addChildAt(outline, 0);
  }

  /** The winners burst into embers and are gone. */
  async explode(cls: Cluster[], fast: boolean) {
    const jobs: Promise<void>[] = [];
    for (const cl of cls) for (const [c, r] of cl.cells) {
      const p = this.pieces[c][r]!;
      this.pieces[c][r] = null;
      burst(this.fx, p.x, p.y, fast ? 5 : 10);
      jobs.push(tween(p, { 'scale.x': 1.5, 'scale.y': 1.5, alpha: 0 }, fast ? 140 : 260, ease.outQuad).then(() => p.destroy()));
    }
    await Promise.all(jobs);
    void tween(this.labels, { alpha: 0 }, 200).then(() => { this.labels.removeChildren().forEach((x) => x.destroy()); this.labels.alpha = 1; });
  }

  /** Survivors fall into the gaps; new symbols tumble in from above. */
  async tumble(step: CascadeStep, fast: boolean) {
    const jobs: Promise<void>[] = [];
    for (let c = 0; c < COLS; c++) {
      const survivors = this.pieces[c].filter(Boolean) as Piece[];
      const n = step.added[c];
      const fresh = step.next[c].slice(0, n).map((s) => new Piece(s));
      fresh.forEach((p, i) => { p.position.set(this.cx(c), this.cy(i - n) - 20); this.body.addChild(p); });
      const order = [...fresh, ...survivors];
      order.forEach((p, r) => {
        const dist = this.cy(r) - p.y;
        if (dist > 1) jobs.push(tween(p, { y: this.cy(r) }, (fast ? 200 : 330) + Math.min(260, dist * 0.35), ease.outBounce, (fast ? 10 : 25) * c));
      });
      this.pieces[c] = order;
    }
    await Promise.all(jobs);
  }
}

// ======================= the page =======================

const SAVE_KEY = 'ember-cluster-proto';
interface ProtoSave { balance: number; betIndex: number; muted: boolean; turbo: boolean }

class ClusterGame {
  app = new Application();
  audio = new Audio();
  rng = makeGameRng();
  save: ProtoSave = { balance: STARTING_CREDITS, betIndex: 0, muted: false, turbo: false };
  scene = new Sprite();
  logo = new Sprite();
  subtitle = new Text({ text: 'CLUSTER EDITION · PROTOTYPE', style: textStyle(30, '#ffd27a', 5) });
  frame = new Sprite();
  grid!: GridView;
  bigText = new Text({ text: '', style: textStyle(120, '#ffe066', 12) });
  fxTop = new Container();
  busy = false;
  shown = 0;
  skipper: Skipper | null = null;
  ui!: { bal: HTMLElement; bet: HTMLElement; win: HTMLElement; spin: HTMLButtonElement; minus: HTMLButtonElement; plus: HTMLButtonElement; turbo: HTMLButtonElement; mute: HTMLButtonElement; reset: HTMLButtonElement; rungs: HTMLElement[]; msg: HTMLElement };

  get bet() { return BET_CREDITS[this.save.betIndex]; }

  async boot() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && Number.isFinite(s.balance)) Object.assign(this.save, s); } catch { /* fresh start */ }
    if (!(this.save.betIndex >= 0 && this.save.betIndex < BET_CREDITS.length)) this.save.betIndex = 0;
    setLayout(innerWidth, innerHeight);
    this.sizeStage();
    await this.app.init({ width: L.w, height: L.h, background: '#14201c', antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1) });
    document.getElementById('pixi')!.appendChild(this.app.canvas);
    initTweens(this.app.ticker);
    const jobs: [string, string, number][] = [
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [`sym${i}`, A.SYMBOL_SVGS[i](), RES] as [string, string, number]),
      ['dusk', A.sceneSvg(false), 1], ['logo', A.logoSvg(), 1.25], ['glow', A.glowSvg(), 1], ['ember', A.emberSvg(), 1.5],
      ['frame7', A.frameSvg(112 * COLS + 60, 112 * ROWS + 60, 30, COLS), 1],
      ['frame7p', A.frameSvg(140 * COLS + 64, 140 * ROWS + 64, 32, COLS), 1],
    ];
    let done = 0;
    const fill = document.getElementById('loadFill')!;
    await Promise.all(jobs.map(async ([k, svg, s]) => { TEX[k] = await svgToTexture(svg, s); fill.style.width = `${Math.round((++done / jobs.length) * 100)}%`; }));

    this.scene.texture = TEX.dusk;
    this.logo.texture = TEX.logo; this.logo.anchor.set(0.5);
    this.subtitle.anchor.set(0.5);
    this.grid = new GridView();
    this.bigText.anchor.set(0.5); this.bigText.visible = false;
    this.app.stage.addChild(this.scene, this.logo, this.subtitle, this.frame, this.grid, this.fxTop, this.bigText);
    this.buildUi();
    (window as any).__cluster = this;
    this.relayout();
    // a first grid to look at
    await this.grid.dropIn(playClusterSpin(this.rng).final, true, () => {});
    this.shown = this.save.balance;
    this.refresh();
    addEventListener('resize', () => { const was = L.portrait; setLayout(innerWidth, innerHeight); this.sizeStage(); this.relayout(); void was; });
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); this.press(); } });
    const start = () => { this.audio.resume(); removeEventListener('pointerdown', start); removeEventListener('keydown', start); };
    addEventListener('pointerdown', start); addEventListener('keydown', start);
    this.audio.setMuted(this.save.muted);
    const ld = document.getElementById('loading')!; ld.style.opacity = '0'; setTimeout(() => ld.remove(), 700);
  }

  sizeStage() {
    const st = document.getElementById('stage')!;
    st.style.width = L.w + 'px'; st.style.height = L.h + 'px';
    st.classList.toggle('portrait', L.portrait);
    const s = Math.min(innerWidth / L.w, innerHeight / L.h);
    st.style.transform = `translate(${(innerWidth - L.w * s) / 2}px, ${(innerHeight - L.h * s) / 2}px) scale(${s})`;
    if (this.app.renderer) this.app.renderer.resize(L.w, L.h);
  }
  relayout() {
    // the scene covers the stage (cropped to the lake and ridge when upright)
    const s = Math.max(L.w / 1920, L.h / 1080);
    this.scene.scale.set(s);
    this.scene.position.set((L.w - 1920 * s) / 2, L.h - 1080 * s);
    this.logo.position.set(L.w / 2, L.logoY); this.logo.scale.set(L.logoS / 1.25);
    this.subtitle.position.set(L.w / 2, L.logoY + (L.portrait ? 120 : 76));
    this.frame.texture = L.portrait ? TEX.frame7p : TEX.frame7;
    const pad = L.portrait ? 32 : 30;
    this.frame.position.set(L.gx - pad, L.gy - pad);
    this.grid.relayout();
    this.bigText.position.set(L.w / 2, L.gy + (L.cell * ROWS) / 2);
  }

  buildUi() {
    const ui = document.getElementById('ui')!;
    const plaque = (label: string, cls = '') => { const v = h('div', { class: 'val' }); return { el: h('div', { class: 'plaque ' + cls }, h('div', { class: 'lbl' }, label), v), v }; };
    const bal = plaque('BALANCE'), bet = plaque('BET'), win = plaque('WIN', 'win');
    const minus = h('button', { class: 'btn round', title: 'Lower bet' }, '−') as HTMLButtonElement;
    const plus = h('button', { class: 'btn round', title: 'Raise bet' }, '+') as HTMLButtonElement;
    bet.v.remove();
    bet.el.append(h('div', { class: 'betrow' }, minus, bet.v, plus));
    const reset = h('button', { class: 'btn', title: 'Reset the prototype balance' }, 'Reset Balance') as HTMLButtonElement;
    const left = h('div', { class: 'panel', id: 'left' }, bal.el, bet.el, win.el, reset,
      h('div', { class: 'note' }, 'Prototype: clusters of 5+ touching symbols pay. Its balance is separate from the main game.'));
    const rungs = CASCADE_MULTS.map((m) => h('div', { class: 'rung' }, `×${m}`));
    const ladder = h('div', { class: 'ladder' }, h('div', { class: 'lbl' }, 'CASCADE MULTIPLIER'), h('div', { class: 'rungs' }, ...rungs));
    const spin = h('button', { class: 'btn spin', title: 'Spin (Space)' }, 'SPIN') as HTMLButtonElement;
    const turbo = h('button', { class: 'btn' }, 'TURBO') as HTMLButtonElement;
    const mute = h('button', { class: 'btn' }, 'SOUND') as HTMLButtonElement;
    const right = h('div', { class: 'panel', id: 'right' }, ladder, spin, h('div', { class: 'row' }, turbo, mute));
    const msg = h('div', { id: 'message' }, 'Press SPIN or Space.');
    ui.append(left, right, msg);
    spin.onclick = () => this.press();
    minus.onclick = () => this.changeBet(-1);
    plus.onclick = () => this.changeBet(1);
    turbo.onclick = () => { this.save.turbo = !this.save.turbo; this.store(); this.refresh(); };
    mute.onclick = () => { this.save.muted = !this.save.muted; this.audio.setMuted(this.save.muted); this.store(); this.refresh(); };
    reset.onclick = () => { if (this.busy) return; this.save.balance = STARTING_CREDITS; this.shown = STARTING_CREDITS; this.store(); this.refresh(); this.say(`Balance reset to ${fmt(STARTING_CREDITS)} credits.`); };
    this.ui = { bal: bal.v, bet: bet.v, win: win.v, spin, minus, plus, turbo, mute, reset, rungs, msg };
  }
  store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* storage blocked */ } }
  refresh() {
    const u = this.ui;
    u.bal.textContent = fmt(this.shown);
    u.bet.textContent = fmt(this.bet);
    u.turbo.classList.toggle('on', this.save.turbo);
    u.mute.textContent = this.save.muted ? 'MUTED' : 'SOUND';
    u.mute.classList.toggle('on', this.save.muted);
    u.spin.classList.toggle('busy', this.busy);
    for (const b of [u.minus, u.plus, u.reset]) b.disabled = this.busy;
  }
  say(t: string) { this.ui.msg.textContent = t; }
  setRung(k: number) { this.ui.rungs.forEach((r, i) => { r.classList.toggle('lit', i === k); r.classList.toggle('done', k >= 0 && i < k); }); }
  changeBet(d: number) {
    if (this.busy) return;
    this.save.betIndex = Math.max(0, Math.min(BET_CREDITS.length - 1, this.save.betIndex + d));
    this.store(); this.refresh();
  }
  press() { if (this.busy) { this.skipper?.skip(); this.hurry = true; return; } void this.spin(); }
  hurry = false;
  /** test hook: the next spin re-rolls until this is true */
  force: ((r: ReturnType<typeof playClusterSpin>) => boolean) | null = null;

  async spin() {
    if (this.save.balance < this.bet) { this.say('Not enough credits: press Reset Balance.'); return; }
    this.busy = true; this.hurry = false;
    const bet = this.bet;
    // settle first: the whole spin (every cascade) is decided and paid before anything moves
    let r = playClusterSpin(this.rng);
    // test hook: re-roll until the armed condition holds (window.__cluster.force = (r) => ...)
    if (this.force) { for (let i = 0; i < 300000 && !this.force(r); i++) r = playClusterSpin(this.rng); this.force = null; }
    const won = Math.round(r.win * bet * 100) / 100;
    this.save.balance = Math.round((this.save.balance - bet + won) * 100) / 100;
    this.store();
    this.shown -= bet;
    this.ui.win.textContent = '';
    this.setRung(-1);
    this.refresh();
    this.say('Good luck!');
    clock.speed = this.save.turbo ? 1.6 : 1;
    this.audio.spinStart();
    await this.grid.dropIn(r.start, this.save.turbo, (c) => this.audio.reelStop(c % 5));
    let total = 0;
    for (let k = 0; k < r.steps.length; k++) {
      const s = r.steps[k];
      const fast = this.save.turbo || this.hurry;
      this.setRung(Math.min(k, CASCADE_MULTS.length - 1));
      if (k > 0) this.audio.wildDrop(Math.min(5, s.mult));
      this.grid.showClusters(s.clusters, (cl) => `${fmt(cl.base * bet * s.mult)}${s.mult > 1 ? ` ×${s.mult}` : ''}`);
      this.audio.win(Math.min(4, 1 + k));
      const stepWin = s.win * bet;
      const from = total;
      total += stepWin;
      const t0 = performance.now(), ms = fast ? 250 : 650;
      await every(() => {
        const q = Math.min(1, (performance.now() - t0) / ms);
        const v = Math.round(from + (total - from) * q); // whole credits while counting
        this.ui.win.textContent = fmt(v);
        this.ui.bal.textContent = fmt(this.shown + v);
        return q < 1;
      }, ms + 30);
      this.say(`${s.clusters.length > 1 ? `${s.clusters.length} clusters` : `A cluster of ${s.clusters[0].cells.length}`}${s.mult > 1 ? ` at ×${s.mult}` : ''}: ${fmt(stepWin)} credits`);
      await wait(fast ? 120 : 380);
      this.audio.rustle();
      await this.grid.explode(s.clusters, fast);
      await this.grid.tumble(s, fast);
      this.audio.reelStop(2);
      await wait(fast ? 60 : 160);
    }
    this.ui.win.textContent = r.steps.length ? fmt(won) : '';
    if (r.steps.length) {
      const tier = WIN_TIERS.find((t) => r.win >= t.x);
      if (tier) await this.bigWin(tier.name, won);
      this.say(`You won ${fmt(won)} credits${r.steps.length > 1 ? ` over ${r.steps.length} cascades` : ''}.`);
    } else this.say('No clusters this time.');
    this.shown = this.save.balance;
    this.busy = false;
    clock.speed = 1;
    this.setRung(-1);
    this.refresh();
  }

  /** Big / Mega / Epic Win: the title and amount over the grid with a shower of embers. */
  async bigWin(name: string, amount: number) {
    const sk = (this.skipper = new Skipper());
    this.audio.tierUp(name);
    const t = this.bigText;
    t.text = `${name}\n${fmt(amount)}`;
    t.visible = true; t.alpha = 0; t.scale.set(0.4);
    for (let i = 0; i < 4; i++) setTimeout(() => burst(this.fxTop, L.w / 2 + (Math.random() - 0.5) * 500, t.y + (Math.random() - 0.5) * 300, 30, i % 2 ? 0xd8ff7a : 0xffa040), i * 220);
    await tween(t, { alpha: 1, 'scale.x': 1, 'scale.y': 1 }, 420, ease.outBack);
    await sk.wait(this.save.turbo ? 900 : 2200);
    await tween(t, { alpha: 0 }, 300);
    t.visible = false;
    this.skipper = null;
  }
}

new ClusterGame().boot().catch((e) => {
  console.error(e);
  const s = document.querySelector('#loading .load-sub');
  if (s) s.textContent = 'Something went wrong while loading: ' + (e?.message || e);
});
