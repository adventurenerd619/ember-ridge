/**
 * Ember Ridge game controller: boot, layout, spin flow, wallet, autoplay, turbo, sound,
 * the credits / dollars display, Reset Balance, win presentation and the debug panel.
 */
import 'pixi.js/unsafe-eval'; // the page's CSP forbids eval; Pixi needs this shim (same as Sakura Fortune)
import { Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import { loadTextures, TEX, FRAME } from './art/textures';
import { L, setLayout, preferredOrientation, portraitHeight, type Orientation } from './layout';
import { Background, Campfire, Logo, EmberField } from './scene/background';
import { Mascot } from './scene/mascot';
import { Reels } from './scene/reels';
import { HoldSpinView } from './scene/holdSpin';
import { TrailMapView } from './scene/trailMap';
import { FreeSpinsView } from './scene/freeSpins';
import { Celebration } from './scene/celebration';
import { SPOTS } from './art/trailMap';
import { Overlays } from './scene/overlays';
import { CELL_H, fmt, money, denomLabel, textStyle, coinBet } from './scene/symbols';
import { initTweens, tween, wait, ease, clock, every, Skipper } from './tween';
import { buildHud, ICONS, type Hud } from './ui/hud';
import { Paytable } from './ui/paytable';
import { installMaterials } from './ui/materials';
import { Audio } from './audio';
import { loadSave, writeSave, loadStatus, type SaveData } from './save';
import * as platform from './platform';
import { GamepadInput, PAD } from './gamepad';
import { playSpin, STRIPS, FS_STRIPS, countCoins, anticipation, type SpinResult, type ForceOptions } from '../engine/game';
import { makeGameRng } from '../engine/rng';
import { BET_CREDITS, DENOMINATIONS, STARTING_BALANCE, ADD_FUNDS_OPTIONS, ADD_FUNDS_MAX, SYM, SYMBOL_NAMES, WIN_TIERS, REELS, HOLD_SPIN, JACKPOTS, JACKPOT_TIERS, FREE_SPINS, type JackpotTier } from '../config/math';

const AUTO_COUNTS = [10, 25, 50, 100];

class Game {
  app!: Application;
  save!: SaveData;
  hud!: Hud;
  paytable!: Paytable;
  audio = new Audio();
  rng = makeGameRng();
  bg!: Background;
  fire!: Campfire;
  logo!: Logo;
  reels!: Reels;
  frame!: Sprite;
  frameNight!: Sprite;
  fsView!: FreeSpinsView;
  mascot!: Mascot;
  celebration!: Celebration;
  ground!: Sprite;
  fx = new Container();
  burst = new EmberField();
  winText!: Text;
  busy = false;
  /** the reels are spinning and a press slams them */
  slam = false;
  autoLeft = 0;
  /** balance on screen (lags the real balance while a win is presented) */
  shownBalance = 0;
  lineToken = 0;
  skipper: Skipper | null = null;
  pendingLayout: Orientation | null = null;
  audioStarted = false;
  /** debug: the next spin re-rolls until this is true */
  force: { name: string; test: (r: SpinResult) => boolean; opts?: ForceOptions } | null = null;
  hold!: HoldSpinView;
  overlays!: Overlays;
  /** darkens the ridge so the roaring campfire stands out during Hold & Spin */
  shade = new Graphics();
  /** a feature is waiting for SPIN / Space / tap */
  pressWaiter: (() => void) | null = null;
  /** the player pressed SPIN during a feature: play the rest faster */
  hurry = false;
  pad!: GamepadInput;
  /** win counted on screen so far this spin (lines, then each feature) */
  winShown = 0;
  trail!: TrailMapView;
  /** the Trail Map is waiting for the player to pick a spot */
  pickWaiter: ((i: number) => void) | null = null;

  get bet() { return BET_CREDITS[this.save.betIndex] * DENOMINATIONS[this.save.settings.denomIndex]; }
  get turbo() { return this.save.settings.turbo; }

  // ======================= boot & layout =======================
  async boot() {
    setLayout(preferredOrientation(window.innerWidth, window.innerHeight), window.innerWidth, window.innerHeight);
    this.applyStageSize();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.save = await loadSave();
    Object.assign(this.audio.settings, { master: this.save.settings.master, music: this.save.settings.music, amb: this.save.settings.amb, sfx: this.save.settings.sfx, muted: this.save.settings.muted });
    this.audio.apply();
    money.mode = this.save.settings.moneyMode;
    money.denom = DENOMINATIONS[this.save.settings.denomIndex];
    coinBet.bet = this.bet;

    this.app = new Application();
    await this.app.init({ width: L.w, height: L.h, background: '#14201c', antialias: true, autoDensity: true, resolution: this.renderRes() });
    document.getElementById('pixi')!.appendChild(this.app.canvas);
    // a tap on the game continues a feature prompt
    this.app.canvas.addEventListener('pointerdown', () => { if (this.pressWaiter) this.onSpinPress(); });
    initTweens(this.app.ticker);
    const fill = document.getElementById('loadFill')!;
    await loadTextures((p) => (fill.style.width = `${Math.round(p * 100)}%`));

    this.buildScene();
    const ui = document.getElementById('ui')!;
    installMaterials();
    this.hud = buildHud(ui);
    this.paytable = new Paytable(() => this.bet, () => this.audio.click());
    ui.append(this.paytable.modal.bg);
    this.wireUi();
    this.buildDebug();
    // dev builds only: lets test scripts look inside the game
    if (platform.debugAllowed) (window as any).__emberRidge = this;
    this.shownBalance = this.save.balance;
    this.refreshAll();
    this.setMessage('Welcome to Ember Ridge. Press SPIN or Space to play.');

    this.app.ticker.add((t) => this.tick(t.deltaMS));
    platform.onPauseResume(
      () => { writeSave(this.save, true); if (platform.isNative) void this.audio.ctx.suspend(); },
      () => { if (platform.isNative && this.audioStarted) this.audio.resume(); },
    );
    // controllers (Steam Deck, Xbox / PlayStation pads, Android controllers) and the Android back button
    this.pad = new GamepadInput((b) => this.onPad(b), () => this.toast('Controller connected. A: spin / pick / OK · B: back · X: autoplay · Y: rules · D-pad: bet · LB/RB: credit value · LT: credits/$ · RT: turbo · View: sound', 7000));
    this.app.ticker.add(() => this.pad.poll(performance.now()));
    platform.onBackButton(() => this.onBack());
    if (!platform.canToggleFullscreen()) this.hud.btnFull.style.display = 'none';
    window.addEventListener('beforeunload', () => writeSave(this.save, true));
    document.body.dataset.platform = platform.platformName;

    const loading = document.getElementById('loading')!;
    loading.style.opacity = '0';
    setTimeout(() => loading.remove(), 700);
    if (loadStatus === 'recovered') setTimeout(() => this.toast('Your save was damaged, so it was restored from the most recent backup.', 7000), 900);
    if (loadStatus === 'reset') setTimeout(() => this.toast('Your save could not be read and no backup was usable. A copy was kept, and a new game has started.', 9000), 900);
    const startAudio = () => {
      this.audio.resume();
      this.audioStarted = true;
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
    };
    window.addEventListener('pointerdown', startAudio);
    window.addEventListener('keydown', startAudio);
  }

  renderRes() {
    const s = Math.min(window.innerWidth / L.w, window.innerHeight / L.h);
    return Math.max(0.5, Math.min(2, s * (window.devicePixelRatio || 1)));
  }
  fit() {
    const stage = document.getElementById('stage')!;
    const W = window.innerWidth, H = window.innerHeight;
    const want = preferredOrientation(W, H);
    const wantH = want === 'portrait' ? portraitHeight(W, H) : 1080;
    if ((want !== L.orientation || wantH !== L.h) && this.app?.renderer && this.reels) {
      // a rotation during a spin is applied once it finishes
      if (this.busy) this.pendingLayout = want;
      else this.applyLayout(want);
    }
    const s = Math.min(W / L.w, H / L.h);
    stage.style.transform = `translate(${(W - L.w * s) / 2}px, ${(H - L.h * s) / 2}px) scale(${s})`;
    if (this.app?.renderer) this.app.renderer.resize(L.w, L.h, this.renderRes());
  }
  applyStageSize() {
    const stage = document.getElementById('stage')!;
    stage.style.width = L.w + 'px';
    stage.style.height = L.h + 'px';
    stage.classList.toggle('portrait', L.orientation === 'portrait');
    stage.style.setProperty('--reel-top', L.reelY + 'px');
    stage.style.setProperty('--reel-bottom', L.reelY + CELL_H * 3 + 'px');
  }
  applyLayout(o: Orientation) {
    setLayout(o, window.innerWidth, window.innerHeight);
    this.applyStageSize();
    this.relayoutScene();
    this.fit();
  }
  relayoutScene() {
    this.bg.relayout();
    this.reels.relayout();
    this.logo.relayout();
    this.frame.position.set(L.reelX - FRAME.pad, L.reelY - FRAME.pad);
    this.fire.position.set(L.fire.x, L.fire.y);
    this.fire.scale.set(L.fire.s);
    this.mascot.position.set(L.mascot.x, L.mascot.y);
    this.mascot.scale.set(L.mascot.s);
    // portrait crops the wide scene to the lake, so a stretch of ridge goes under the fire
    this.ground.visible = L.orientation === 'portrait';
    this.ground.position.set(0, L.fire.y - 170);
    this.winText.position.set(L.cx, L.cy);
    this.hold.relayout();
    this.trail.relayout();
    this.fsView.relayout();
    this.overlays.relayout();
    this.shade.clear().rect(0, 0, L.w, L.h).fill(0x02040a);
  }

  buildScene() {
    const st = this.app.stage;
    this.bg = new Background();
    this.fire = new Campfire();
    this.mascot = new Mascot();
    this.logo = new Logo();
    this.reels = new Reels();
    this.reels.setPool(STRIPS);
    this.reels.setBoard(Array.from({ length: REELS }, (_, r) => [0, 1, 2].map((i) => STRIPS[r][(i * 7 + r * 11) % STRIPS[r].length])));
    this.frame = new Sprite(TEX.frame);
    this.frameNight = new Sprite(TEX.frameNight);
    this.frameNight.alpha = 0;
    this.frame.addChild(this.frameNight);
    this.ground = new Sprite(TEX.ground);
    this.winText = new Text({ text: '', style: textStyle(120, '#ffe3a8', 10) });
    this.winText.anchor.set(0.5);
    this.winText.visible = false;
    this.burst.rate = 0;
    this.hold = new HoldSpinView();
    this.trail = new TrailMapView();
    this.fsView = new FreeSpinsView();
    this.celebration = new Celebration();
    this.trail.onPick = (i) => { if (this.pickWaiter) { const w = this.pickWaiter; this.pickWaiter = null; w(i); } };
    this.overlays = new Overlays();
    this.shade.alpha = 0;
    st.addChild(this.bg, this.ground, this.shade, this.mascot, this.fire, this.frame, this.reels, this.hold, this.trail, this.logo, this.fsView, this.fx, this.burst, this.winText, this.overlays, this.celebration);
    this.relayoutScene();
  }

  tick(dt: number) {
    this.bg.update(dt);
    this.fire.update(dt);
    this.mascot.update(dt);
    this.logo.update(dt);
    this.reels.update(dt);
    this.burst.update(dt);
    this.hold.update(dt);
    this.trail.update(dt);
    this.celebration.update(dt);
    // the reel frame and the ridge under the fire follow the night
    this.frameNight.alpha = this.bg.night;
    this.ground.tint = this.bg.night > 0 ? lerpColor(0xffffff, 0x7f8db0, this.bg.night) : 0xffffff;
    this.overlays.update(dt);
  }

  // ======================= UI wiring =======================
  wireUi() {
    const hd = this.hud;
    hd.spinBtn.onclick = () => this.onSpinPress();
    hd.betMinus.onclick = () => this.changeBet(-1);
    hd.betPlus.onclick = () => this.changeBet(1);
    hd.turboBtn.onclick = () => {
      this.audio.click();
      this.save.settings.turbo = !this.save.settings.turbo;
      writeSave(this.save);
      this.refreshAll();
    };
    hd.btnMute.onclick = (e) => {
      e.stopPropagation();
      this.audio.click();
      const open = !hd.soundMenu.classList.contains('open');
      this.closeMenus();
      if (open) this.openSoundMenu();
    };
    hd.btnInfo.onclick = () => { this.audio.click(); this.closeMenus(); this.paytable.open(); };
    hd.btnFull.onclick = () => { this.audio.click(); platform.toggleFullscreen(); };
    hd.btnMoney.onclick = () => {
      this.audio.click();
      this.save.settings.moneyMode = this.save.settings.moneyMode === 'credits' ? 'dollars' : 'credits';
      money.mode = this.save.settings.moneyMode;
      writeSave(this.save);
      this.refreshAll();
    };
    hd.btnDenom.onclick = (e) => {
      e.stopPropagation();
      if (this.busy || this.autoLeft) return;
      this.audio.click();
      const open = !hd.denomMenu.classList.contains('open');
      this.closeMenus();
      if (open) this.openDenomMenu();
    };
    hd.autoBtn.onclick = (e) => {
      e.stopPropagation();
      this.audio.click();
      if (this.autoLeft) { this.stopAuto('Autoplay stopped.'); return; }
      const open = !hd.autoMenu.classList.contains('open');
      this.closeMenus();
      if (open) this.openAutoMenu();
    };
    hd.btnReset.onclick = () => {
      if (this.busy || this.autoLeft) return;
      this.audio.click();
      this.confirm(`Reset your balance to ${this.fmtStart()}? This replaces your current balance of ${fmt(this.save.balance)}.`, () => {
        this.save.balance = STARTING_BALANCE;
        this.shownBalance = STARTING_BALANCE;
        writeSave(this.save, true);
        this.refreshAll();
        this.setMessage(`Balance reset to ${fmt(STARTING_BALANCE)}.`);
      });
    };
    hd.confirmNo.onclick = () => { this.audio.click(); hd.confirm.close(); };
    hd.btnAdd.onclick = () => { this.audio.click(); this.closeMenus(); this.openAddFunds(); };
    hd.addPresets.forEach((b, i) => (b.onclick = () => this.addFunds(ADD_FUNDS_OPTIONS[i])));
    hd.addInput.oninput = () => this.updateAddHint();
    hd.addInput.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.addCustomFunds(); } };
    hd.addBtn.onclick = () => this.addCustomFunds();
    document.addEventListener('pointerdown', (e) => {
      document.body.classList.remove('pad-mode');
      const t = e.target as HTMLElement;
      if (!t.closest('.popmenu') && !t.closest('#hud') && !t.closest('#topbar')) this.closeMenus();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.closeMenus(); this.paytable.modal.close(); hd.confirm.close(); hd.addFunds.close(); return; }
      if (e.ctrlKey && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        if (platform.debugAllowed) hd.debug.classList.toggle('open');
        return;
      }
      if (e.code === 'Space' || e.key === 'Enter') {
        if ((e.target as HTMLElement).tagName === 'INPUT' || this.anyModalOpen()) return;
        e.preventDefault();
        if (!e.repeat) this.onSpinPress();
      }
    });
  }

  fmtStart() { return fmt(STARTING_BALANCE) + (money.mode === 'credits' ? ' credits' : ''); }
  anyModalOpen() { return this.paytable.modal.isOpen() || this.hud.confirm.isOpen() || this.hud.addFunds.isOpen(); }

  // ======================= Add Play Money =======================
  private addPad = 0;
  /** Opens the Add Play Money dialog, its amounts in credits or dollars to match the money toggle. */
  openAddFunds() {
    const hd = this.hud, credits = money.mode === 'credits';
    hd.addPresets.forEach((b, i) => { b.textContent = '+' + fmt(ADD_FUNDS_OPTIONS[i]) + (credits ? ' credits' : ''); });
    hd.addUnit.textContent = credits ? 'Credits' : '$';
    hd.addInput.value = '';
    hd.addInput.placeholder = 'e.g. ' + (credits ? fmt(25) : '25.00');
    hd.addNote.textContent = `Up to ${fmt(ADD_FUNDS_MAX)}${credits ? ' credits' : ''} per add.`;
    this.addPad = 0;
    this.markAddPad();
    this.updateAddHint();
    hd.addFunds.open();
  }
  /** The amount typed into the dialog, in dollars, or why it can't be added. */
  parseAddAmount(): number | string {
    const raw = this.hud.addInput.value.trim().replace(/^\$/, '').replace(/,/g, '');
    if (!raw) return '';
    if (money.mode === 'credits') {
      if (!/^\d+$/.test(raw)) return 'Enter a whole number of credits.';
      const v = Math.round(Number(raw) * money.denom * 100) / 100;
      if (v < 0.01) return 'That is less than one cent.';
      if (v > ADD_FUNDS_MAX) return `The most you can add at once is ${fmt(ADD_FUNDS_MAX)} credits.`;
      return v;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return 'Enter an amount like 25 or 12.50.';
    const v = Number(raw);
    if (v < 0.01) return 'The smallest amount is $0.01.';
    if (v > ADD_FUNDS_MAX) return `The most you can add at once is ${fmt(ADD_FUNDS_MAX)}.`;
    return v;
  }
  updateAddHint() {
    const v = this.parseAddAmount();
    this.hud.addHint.textContent = typeof v === 'number' ? `Adds ${fmt(v)}${money.mode === 'credits' ? ' credits' : ''}` : v;
    this.hud.addHint.classList.toggle('ok', typeof v === 'number');
    this.hud.addBtn.disabled = typeof v !== 'number';
  }
  addCustomFunds() {
    const v = this.parseAddAmount();
    if (typeof v === 'number') this.addFunds(v);
  }
  /** Adds play money (dollars) to the balance and saves. */
  addFunds(n: number) {
    if (this.busy) { this.toast('Finish the spin first, then add play money.'); return; }
    this.save.balance = Math.round((this.save.balance + n) * 1e6) / 1e6;
    this.shownBalance = this.save.balance;
    writeSave(this.save, true);
    this.hud.addFunds.close();
    this.audio.respinReset();
    this.refreshAll();
    const shown = fmt(n) + (money.mode === 'credits' ? ' credits' : '');
    this.toast(`Added ${shown} of play money.`);
    this.setMessage(`Added ${shown}. Good luck on the ridge!`);
  }
  /** Controller: the highlighted quick amount in the dialog. */
  markAddPad() { this.hud.addPresets.forEach((b, i) => b.classList.toggle('pad-focus', i === this.addPad)); }
  closeMenus() { for (const m of [this.hud.autoMenu, this.hud.denomMenu, this.hud.soundMenu]) m.classList.remove('open'); }
  /** Sound on / off (the Sound menu's switch, the controller's View button). */
  toggleMute() {
    this.save.settings.muted = !this.save.settings.muted;
    this.audio.setMuted(this.save.settings.muted);
    writeSave(this.save);
    this.refreshAll();
    if (!this.save.settings.muted) this.audio.click();
  }
  /** The Sound menu: a mute switch and four level sliders, saved as they move. */
  openSoundMenu() {
    const m = this.hud.soundMenu, s = this.save.settings;
    m.replaceChildren();
    m.append(Object.assign(document.createElement('div'), { className: 'pm-title', textContent: 'Sound' }));
    const sw = document.createElement('button');
    const label = () => { sw.className = 'btn sound-switch' + (s.muted ? '' : ' on'); sw.textContent = s.muted ? 'Sound off' : 'Sound on'; };
    sw.onclick = () => { this.toggleMute(); label(); };
    label();
    m.append(sw);
    const levels: [keyof typeof s & ('master' | 'music' | 'amb' | 'sfx'), string, () => void][] = [
      ['master', 'Master', () => this.audio.click()],
      ['music', 'Music', () => {}],
      ['amb', 'Fire & crickets', () => {}],
      ['sfx', 'Effects', () => this.audio.coinLand()],
    ];
    for (const [key, name, sample] of levels) {
      const val = document.createElement('span'); val.className = 'vol-val';
      const input = document.createElement('input');
      input.type = 'range'; input.min = '0'; input.max = '100'; input.step = '5';
      input.value = String(Math.round(s[key] * 100)); input.setAttribute('aria-label', name);
      const show = () => { val.textContent = input.value + '%'; input.style.setProperty('--fill', input.value + '%'); };
      input.oninput = () => { s[key] = +input.value / 100; this.audio.settings[key] = s[key]; this.audio.apply(); show(); };
      input.onchange = () => { writeSave(this.save); if (!s.muted) sample(); };
      show();
      const row = document.createElement('label'); row.className = 'vol-row';
      const nm = document.createElement('span'); nm.className = 'vol-name'; nm.textContent = name;
      row.append(nm, val, input);
      m.append(row);
    }
    m.classList.add('open');
  }

  // ======================= controller & back button =======================

  /** One controller button press (standard layout, see gamepad.ts). */
  onPad(b: number) {
    const hd = this.hud;
    document.body.classList.add('pad-mode'); // controller highlights show until the mouse or a finger is used
    const rules = this.paytable.modal.isOpen();
    if (hd.addFunds.isOpen()) {
      if (b === PAD.LEFT || b === PAD.RIGHT) { this.addPad = (this.addPad + (b === PAD.LEFT ? 2 : 1)) % 3; this.markAddPad(); this.audio.click(); }
      else if (b === PAD.A) hd.addPresets[this.addPad].click();
      else if (b === PAD.B) hd.addFunds.close();
      return;
    }
    if (hd.confirm.isOpen()) {
      if (b === PAD.A) hd.confirmYes.click();
      else if (b === PAD.B) hd.confirm.close();
      return;
    }
    if (rules) {
      // in the rules: tabs with left/right or the bumpers, scroll with up/down, close with B / Y / Start
      const n = this.paytable.pageCount;
      if (b === PAD.LEFT || b === PAD.LB) { this.audio.click(); this.paytable.show((this.paytable.page + n - 1) % n); }
      else if (b === PAD.RIGHT || b === PAD.RB) { this.audio.click(); this.paytable.show((this.paytable.page + 1) % n); }
      else if (b === PAD.UP || b === PAD.DOWN) this.paytable.modal.modal.scrollBy({ top: b === PAD.UP ? -240 : 240, behavior: 'smooth' });
      else if (b === PAD.B || b === PAD.Y || b === PAD.START || b === PAD.A) { this.audio.click(); this.paytable.modal.close(); }
      return;
    }
    switch (b) {
      case PAD.A: this.onSpinPress(); break;
      case PAD.B: this.onBack(); break;
      case PAD.X:
        this.audio.click();
        if (this.autoLeft) this.stopAuto('Autoplay stopped.');
        else if (!this.busy) { this.closeMenus(); this.startAuto(25); }
        break;
      case PAD.Y: case PAD.START: if (!this.pickWaiter) { this.audio.click(); this.closeMenus(); this.paytable.open(); } break;
      case PAD.LEFT: this.changeBet(-1); break;
      case PAD.RIGHT: this.changeBet(1); break;
      case PAD.LB: case PAD.RB: {
        if (this.busy || this.autoLeft) break;
        const i = Math.max(0, Math.min(DENOMINATIONS.length - 1, this.save.settings.denomIndex + (b === PAD.LB ? -1 : 1)));
        if (i !== this.save.settings.denomIndex) {
          this.audio.click();
          this.save.settings.denomIndex = i;
          money.denom = DENOMINATIONS[i];
          writeSave(this.save);
          this.refreshAll();
          this.toast(`One credit is worth ${denomLabel(DENOMINATIONS[i])}`, 1500);
        }
        break;
      }
      case PAD.LT: this.hud.btnMoney.click(); break;
      case PAD.RT: this.hud.turboBtn.click(); break;
      case PAD.VIEW: this.toggleMute(); break;
    }
  }

  /** Back (controller B or the Android back button): close what is open, stop autoplay, skip ahead, or leave. */
  onBack() {
    const hd = this.hud;
    if (hd.addFunds.isOpen()) { hd.addFunds.close(); return; }
    if (hd.confirm.isOpen()) { hd.confirm.close(); return; }
    if (this.paytable.modal.isOpen()) { this.paytable.modal.close(); return; }
    if ([hd.autoMenu, hd.denomMenu, hd.soundMenu].some((m) => m.classList.contains('open'))) { this.closeMenus(); return; }
    if (this.autoLeft) { this.stopAuto('Autoplay stopped.'); return; }
    if (this.busy) { this.skipper?.skip(); return; }
    platform.minimize();
  }

  openAutoMenu() {
    const m = this.hud.autoMenu;
    m.replaceChildren();
    m.append(Object.assign(document.createElement('div'), { className: 'pm-title', textContent: 'Autoplay' }));
    for (const n of AUTO_COUNTS) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = `${n} spins`;
      b.onclick = () => { this.audio.click(); this.closeMenus(); this.startAuto(n); };
      m.append(b);
    }
    m.append(Object.assign(document.createElement('div'), { className: 'pm-note', textContent: 'Stops on any bonus.' }));
    m.classList.add('open');
  }
  openDenomMenu() {
    const m = this.hud.denomMenu;
    m.replaceChildren();
    m.append(Object.assign(document.createElement('div'), { className: 'pm-title', textContent: 'One credit is worth' }));
    DENOMINATIONS.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'btn' + (i === this.save.settings.denomIndex ? ' on' : '');
      b.textContent = denomLabel(d);
      b.onclick = () => {
        this.audio.click();
        this.save.settings.denomIndex = i;
        money.denom = d;
        writeSave(this.save);
        this.closeMenus();
        this.refreshAll();
      };
      m.append(b);
    });
    m.classList.add('open');
  }

  confirm(text: string, yes: () => void) {
    const hd = this.hud;
    hd.confirmText.textContent = text;
    hd.confirmYes.onclick = () => { this.audio.click(); hd.confirm.close(); yes(); };
    hd.confirm.open();
  }

  changeBet(d: number) {
    if (this.busy || this.autoLeft) return;
    const i = Math.max(0, Math.min(BET_CREDITS.length - 1, this.save.betIndex + d));
    if (i === this.save.betIndex) return;
    this.audio.click();
    this.save.betIndex = i;
    writeSave(this.save);
    this.refreshAll();
  }

  refreshAll() {
    const hd = this.hud, s = this.save.settings;
    coinBet.bet = this.bet;
    hd.balance.textContent = fmt(this.shownBalance);
    hd.bet.textContent = fmt(this.bet);
    hd.btnDenom.textContent = denomLabel(DENOMINATIONS[s.denomIndex]);
    hd.btnMoney.textContent = s.moneyMode === 'credits' ? 'Show $' : 'Show Credits';
    hd.turboBtn.classList.toggle('on', s.turbo);
    hd.btnMute.innerHTML = s.muted ? ICONS.muted : ICONS.sound;
    hd.btnMute.classList.toggle('on', s.muted);
    hd.autoLabel.textContent = this.autoLeft ? `STOP ${this.autoLeft}` : 'AUTO';
    hd.autoBtn.classList.toggle('on', !!this.autoLeft);
    hd.spinBtn.classList.toggle('busy', this.busy);
    const locked = this.busy || !!this.autoLeft;
    for (const b of [hd.betMinus, hd.betPlus, hd.btnDenom, hd.btnReset]) b.disabled = locked;
    hd.betMinus.disabled ||= this.save.betIndex === 0;
    hd.betPlus.disabled ||= this.save.betIndex === BET_CREDITS.length - 1;
    this.reels?.refreshCoins();
    for (const k of JACKPOT_TIERS) hd.jackpots[k].textContent = fmt(JACKPOTS[k] * this.bet);
  }

  setMessage(t: string) { this.hud.message.textContent = t; }
  toast(t: string, ms = 3500) {
    const el = this.hud.toast;
    el.textContent = t;
    el.classList.add('show');
    clearTimeout((el as any)._t);
    (el as any)._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  // ======================= autoplay =======================
  startAuto(n: number) {
    if (this.save.balance < this.bet) { this.noFunds(); return; }
    this.autoLeft = n;
    this.refreshAll();
    if (!this.busy) void this.spin();
  }
  stopAuto(msg?: string) {
    this.autoLeft = 0;
    this.refreshAll();
    if (msg) this.setMessage(msg);
  }

  // ======================= spin flow =======================
  onSpinPress() {
    this.closeMenus();
    if (this.pressWaiter) { const w = this.pressWaiter; this.pressWaiter = null; w(); return; }
    if (this.pickWaiter) { const open = this.trail.unpicked(); this.trail.onPick(open[Math.floor(Math.random() * open.length)]); return; }
    if (this.slam) return;
    if (this.busy) {
      if (this.reelsSpinning) this.slam = true; // slam-stop the reels
      else if (this.skipper) this.skipper.skip(); // fast-forward the presentation
      else this.hurry = true;                     // speed up the rest of a feature
      return;
    }
    if (this.autoLeft) { this.stopAuto('Autoplay stopped.'); return; }
    void this.spin();
  }
  reelsSpinning = false;

  noFunds() {
    this.stopAuto();
    this.setMessage('Not enough for this bet. Lower the bet or add free play money.');
    this.toast('Not enough balance for this bet.');
    if (!this.anyModalOpen()) this.openAddFunds();
  }

  async spin() {
    if (this.busy) return;
    if (this.save.balance < this.bet - 1e-9) { this.noFunds(); return; }
    this.busy = true;
    this.lineToken++;
    const bet = this.bet;
    // settle first: the bet is taken and the whole win credited and saved before anything animates
    let r = playSpin(this.rng, bet, this.force?.opts);
    if (this.force) {
      // debug: re-roll until the armed event happens
      for (let i = 0; i < 500000 && !this.force.test(r); i++) r = playSpin(this.rng, bet, this.force.opts);
      this.toast(`Debug: forced ${this.force.name}`, 1800);
      this.force = null;
      this.hud.debug.querySelectorAll('.armed').forEach((b) => b.classList.remove('armed'));
    }
    this.save.balance = Math.round((this.save.balance - bet + r.amount) * 1e6) / 1e6;
    writeSave(this.save, true);
    this.shownBalance -= bet;
    if (this.autoLeft) this.autoLeft--;
    this.refreshAll();
    this.hud.win.textContent = '';
    this.hud.win.parentElement!.classList.remove('lit');
    this.winShown = 0;
    this.hud.winLabel.textContent = 'WIN';
    this.setMessage(this.autoLeft ? `Autoplay: ${this.autoLeft} spins left` : 'Good luck!');

    clock.speed = this.turbo ? 1.5 : 1;
    this.audio.spinStart();
    this.reels.startSpin();
    this.mascot.wake();
    this.reelsSpinning = true;
    await wait(this.turbo ? 220 : 520);
    let moons = 0, maps = 0, coinsSeen = 0;
    await this.reels.stopAll(r.board, r.coins, {
      turbo: this.turbo,
      fast: () => this.slam,
      anticipate: r.anticipateFrom,
      onAnticipate: () => this.audio.anticipation(true),
      onStop: (i) => {
        this.audio.anticipation(false);
        this.audio.reelStop(i);
        const col = r.board[i];
        if (col.includes(SYM.MOON)) { moons += col.filter((s) => s === SYM.MOON).length; this.audio.moonLand(moons); }
        if (col.includes(SYM.MAP)) { maps++; this.audio.mapLand(maps); }
        const c = col.filter((s) => s === SYM.COIN).length;
        if (c) { coinsSeen += c; this.audio.coinLand(); }
      },
    });
    this.audio.anticipation(false);
    this.reelsSpinning = false;
    this.slam = false;

    // line wins first (on a feature spin only the lines are counted here; the feature adds the rest)
    const lineX = r.hold || r.trail || r.fs ? Math.min(r.lineWin, r.winX) : r.winX;
    await this.presentWin(r, lineX, Math.round(lineX * bet * 1e6) / 1e6);
    if (r.hold || r.trail || r.fs) void this.mascot.cheer(1400);
    else if (r.winX >= 5) this.mascot.wave();
    else if (r.winX > 0) this.mascot.nod();
    if (r.hold) await this.playHold(r);
    if (r.trail) await this.playTrailMap(r);
    if (r.fs) await this.playFreeSpins(r);
    this.shownBalance = this.save.balance;
    this.refreshAll();

    this.busy = false;
    this.hud.win.parentElement!.classList.toggle('lit', this.winShown > 0);
    clock.speed = 1;
    if (this.pendingLayout) { const o = this.pendingLayout; this.pendingLayout = null; this.applyLayout(o); }
    this.refreshAll();
    if (this.autoLeft) {
      if (this.save.balance < this.bet - 1e-9) { this.noFunds(); return; }
      await wait(this.turbo ? 150 : 350);
      if (this.autoLeft && !this.busy) void this.spin();
    } else if (r.lines.length) void this.cycleLines(r);
  }

  /** Shows every win at once, then each line one at a time, while the win counts up. */
  async presentWin(r: SpinResult, x: number, amount: number) {
    if (!r.lines.length) { this.setMessage(this.autoLeft ? `Autoplay: ${this.autoLeft} spins left` : r.hold ? 'Ember Coins!' : 'No win this time.'); return; }
    let sk = (this.skipper = new Skipper());
    const level = x >= 15 ? 4 : x >= 5 ? 3 : x >= 2 ? 2 : x >= 1 ? 1 : 0;
    this.reels.showAll(r.lines);
    const tier = WIN_TIERS.find((t) => x >= t.x);
    this.hud.winLabel.textContent = 'WIN';
    if (tier) {
      // Big / Mega / Epic Win: the full celebration drives the count-up
      await this.celebrateWin(amount, r.bet, `${r.lines.length} winning line${r.lines.length > 1 ? 's' : ''}`, 0, sk);
      this.winShown = amount;
      sk = this.skipper = new Skipper(); // the lines still show one by one afterwards
    } else {
      this.audio.win(level);
      const countMs = this.turbo ? 300 : x >= 5 ? 1400 : x >= 1 ? 700 : 350;
      const count = this.countUp(amount, countMs, sk);
      if (x >= 5) void this.popWin(amount);
      await count;
    }
    // each winning line, one at a time
    const perLine = this.turbo ? 260 : 650;
    if (!this.autoLeft || !this.turbo) {
      for (let i = 0; i < r.lines.length && !sk.skipped; i++) {
        const w = r.lines[i];
        this.reels.showLine(w, fmt(w.pay * r.bet));
        this.audio.lineTick(i);
        this.setMessage(`Line ${w.line + 1}: ${w.count} × ${SYMBOL_NAMES[w.sym]} pays ${fmt(w.pay * r.bet)}`);
        await sk.wait(perLine);
      }
    }
    this.hud.win.textContent = fmt(amount);
    this.winShown = amount;
    this.setMessage(`You won ${fmt(amount)}${r.lines.length > 1 ? ` on ${r.lines.length} lines` : ''}.`);
    this.skipper = null;
  }

  /** WIN plaque and balance count up together. */
  async countUp(amount: number, ms: number, sk: Skipper) {
    const from = this.shownBalance;
    const t0 = performance.now();
    let lastTick = 0;
    while (!sk.skipped) {
      const k = Math.min(1, (performance.now() - t0) / ms);
      const v = amount * ease.outQuad(k);
      this.hud.win.textContent = fmt(v);
      this.hud.balance.textContent = fmt(from + v);
      if (k >= 1) break;
      if (performance.now() - lastTick > 70) { this.audio.tick(); lastTick = performance.now(); }
      await wait(16);
    }
    this.hud.win.textContent = fmt(amount);
    this.winShown = amount;
    this.shownBalance = from + amount;
    this.hud.balance.textContent = fmt(this.shownBalance);
  }

  /** A mid-size win floats up over the reels. */
  async popWin(amount: number) {
    const t = this.winText;
    t.text = fmt(amount);
    t.style.fontSize = 110;
    t.visible = true; t.alpha = 0; t.scale.set(0.6); t.position.set(L.cx, L.cy);
    await tween(t, { alpha: 1, 'scale.x': 1, 'scale.y': 1 }, 260, ease.outBack);
    await wait(700);
    await tween(t, { alpha: 0, y: L.cy - 60 }, 400);
    t.visible = false;
  }

  /**
   * Big / Mega / Epic Win celebration for `amount` won at `bet`. The WIN plaque shows
   * `winFrom` + the count, and the balance counts up from where it stands. SPIN skips ahead.
   */
  async celebrateWin(amount: number, bet: number, subtitle: string, winFrom: number, sk = new Skipper(), countHud = true) {
    const prevSkipper = this.skipper;
    this.skipper = sk;
    const balFrom = this.shownBalance;
    this.fire.puff(40);
    let lastTick = 0;
    await this.celebration.play(amount, bet, subtitle, sk, (v) => {
      if (countHud) {
        this.hud.win.textContent = fmt(winFrom + v);
        this.hud.balance.textContent = fmt(balFrom + v);
      }
      if (performance.now() - lastTick > 80) { this.audio.tick(); lastTick = performance.now(); }
    }, (name) => this.audio.tierUp(name));
    if (countHud) this.shownBalance = balFrom + amount;
    this.skipper = prevSkipper;
  }

  /**
   * End of a feature: a Big / Mega / Epic Win celebration when the total reaches a tier,
   * and the feature's own total banner (always for free spins, otherwise only below the tiers).
   */
  async featureTotal(title: string, lines: string[], amount: number, bet: number, alwaysBanner: boolean, titleColor?: string) {
    const tier = WIN_TIERS.find((t) => amount / bet >= t.x);
    if (tier) await this.celebrateWin(amount, bet, title, 0, new Skipper(), false);
    if (tier && !alwaysBanner) return;
    const close = this.overlays.banner(title.toUpperCase(), lines, { prompt: 'Press SPIN to continue', titleColor });
    this.audio.win(amount > 0 ? 3 : 0);
    await Promise.race([this.waitPress('OK'), wait(this.turbo ? 2500 : 5000)]);
    if (this.pressWaiter) { this.pressWaiter = null; this.hud.spinLabel.textContent = 'SPIN'; this.hud.spinBtn.classList.remove('ready'); }
    await close();
  }

  // ======================= Campfire Hold & Spin =======================

  /** Waits for SPIN / Space / a tap on the game. The SPIN button reads `label` meanwhile. */
  waitPress(label = 'START'): Promise<void> {
    const b = this.hud.spinBtn;
    this.hud.spinLabel.textContent = label;
    b.classList.remove('busy');
    b.classList.add('ready');
    return new Promise<void>((res) => { this.pressWaiter = res; }).then(() => {
      this.hud.spinLabel.textContent = 'SPIN';
      b.classList.remove('ready');
      b.classList.toggle('busy', this.busy);
      this.audio.click();
    });
  }
  /** Shakes the whole scene (the Sasquatch Stomp). */
  async shake(ms: number, strength: number) {
    const st = this.app.stage;
    await every((_dt, t) => {
      const k = strength * (1 - t / ms);
      st.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    }, ms);
    st.position.set(0, 0);
  }
  /** "SASQUATCH STOMP!" slams onto the reels. */
  async stompTitle(fast: boolean) {
    const t = this.winText;
    t.text = 'SASQUATCH\nSTOMP!';
    t.style.fontSize = 112;
    t.style.fill = '#ffd27a';
    t.visible = true; t.alpha = 0; t.scale.set(2.2); t.position.set(L.cx, L.cy);
    await wait(fast ? 200 : 520);
    await tween(t, { alpha: 1, 'scale.x': 1, 'scale.y': 1 }, fast ? 120 : 200, ease.inQuad);
    await wait(fast ? 500 : 1000);
    await tween(t, { alpha: 0, 'scale.x': 1.15, 'scale.y': 1.15 }, 300);
    t.visible = false;
    t.style.fill = '#ffe3a8';
  }

  /** Lights a jackpot plaque on the bar above the reels. */
  flashJackpot(k: JackpotTier) {
    const el = this.hud.jackpotEls[k];
    el.classList.remove('won'); void el.offsetWidth; el.classList.add('won');
    setTimeout(() => el.classList.remove('won'), 3200);
  }

  /**
   * Plays a settled Campfire Hold & Spin: the coins lock, the reels clear, respins land coins
   * (each one resets the respins to 3), then every coin is counted into the total.
   */
  async playHold(r: SpinResult) {
    const h = r.hold!, bet = r.bet;
    if (this.autoLeft) this.stopAuto('Autoplay stopped: Campfire Hold & Spin!');
    this.hurry = false;
    const start = countCoins(h.start);
    const lineAmount = this.winShown; // the win already counted on screen (lines)
    const balanceBefore = this.shownBalance;
    this.setMessage(`${start} Ember Coins! Campfire Hold & Spin`);
    const close = this.overlays.banner('CAMPFIRE HOLD & SPIN', [`${start} Ember Coins lock in place`, `${HOLD_SPIN.respins} respins · every new coin resets them to ${HOLD_SPIN.respins}`],
      { prompt: 'Press SPIN to start' });
    this.audio.coinLand();
    await this.waitPress('START');
    await close();

    // the campfire roars and the reels clear around the coins
    this.audio.holdStart();
    this.audio.setFireHeat(1);
    this.fire.setFlare(true);
    this.fire.puff(30);
    void tween(this.shade, { alpha: 0.4 }, 700);
    this.reels.clearWins();
    void tween(this.reels.body, { alpha: 0 }, this.turbo ? 150 : 450);
    this.hud.message.classList.add('hidden');
    await this.hold.enter(h.start, this.turbo);

    let locked = start;
    for (const step of h.respins) {
      // the player spins each respin
      this.setMessage(`Press SPIN to respin · ${locked} coins locked`);
      await this.waitPress('SPIN');
      this.hurry = false;
      const fast = this.turbo;
      this.audio.respinStart();
      this.setMessage(`Respin · ${locked} coins locked`);
      await this.hold.respin(step, fast, () => { this.audio.coinLand(); this.fire.puff(10); }, () => this.audio.respinStop());
      locked += step.landed.length;
      if (step.stomp) {
        // Sasquatch Stomp: no coin landed, so he rises, roars and slams the ground; coins shake loose
        this.hold.setLeft(0, false); // the flames go out... then he stomps
        this.audio.growl();
        void this.stompTitle(fast);
        await this.mascot.stomp(() => {
          this.audio.stomp();
          void this.shake(fast ? 300 : 550, 14);
          this.fire.puff(40);
        }, fast);
        await this.hold.stompDrop(step.stomp, fast, () => this.audio.coinLand());
        locked += step.stomp.length;
        this.hold.setLeft(HOLD_SPIN.respins, true);
        this.audio.respinReset();
      } else if (step.landed.length) {
        this.hold.setLeft(HOLD_SPIN.respins, true);
        this.audio.respinReset();
        this.setMessage(`${step.landed.length === 1 ? 'A new coin!' : `${step.landed.length} new coins!`} Respins back to ${HOLD_SPIN.respins}.`);
      } else {
        this.hold.setLeft(step.left, false);
        this.setMessage(step.left ? `${step.left} respin${step.left > 1 ? 's' : ''} left · ${locked} coins locked` : `Last respin done · ${locked} coins`);
      }
      await wait(fast ? 120 : 380);
    }

    // the tally: one coin at a time into the campfire total
    this.setMessage(locked === 15 ? 'Every spot filled!' : `Counting ${locked} Ember Coins…`);
    await wait(this.turbo ? 200 : 600);
    const sk = (this.skipper = new Skipper());
    let n = 0;
    const coinSum = await this.hold.tally(h.final, bet, sk, (sofar, c) => {
      this.audio.tally(n++);
      this.hud.win.textContent = fmt(lineAmount + sofar);
      this.hud.balance.textContent = fmt(balanceBefore + sofar);
      if (c.jackpot) { this.audio.jackpot(c.jackpot); this.flashJackpot(c.jackpot); this.setMessage(`${c.jackpot} jackpot! ${fmt(c.value * bet)}`); }
    });
    this.skipper = null;
    let total = coinSum;
    if (h.grand) {
      total += JACKPOTS.GRAND * bet;
      this.flashJackpot('GRAND');
      this.audio.jackpot('GRAND');
      this.fire.puff(60);
      this.burst.spread = 500; this.burst.spawn(120, L.cx, L.cy, true);
      await this.hold.grand(total);
      const closeG = this.overlays.banner('GRAND JACKPOT', [fmt(JACKPOTS.GRAND * bet), 'All 15 spots filled!'], { titleColor: '#ffe066', prompt: 'Press SPIN' });
      await this.waitPress('OK');
      if (this.pressWaiter) { this.pressWaiter = null; this.hud.spinLabel.textContent = 'SPIN'; this.hud.spinBtn.classList.remove('ready'); }
      await closeG();
    }
    const won = Math.round(total * 1e6) / 1e6;
    this.hud.win.textContent = fmt(lineAmount + won);
    this.shownBalance = balanceBefore + won;
    this.winShown = lineAmount + won;
    this.hud.balance.textContent = fmt(this.shownBalance);

    // total banner, then back to the ridge
    const lines = [fmt(won), `${locked} Ember Coin${locked > 1 ? 's' : ''}${h.grand ? ' + GRAND' : ''}`];
    if (r.capped) lines.push(`Maximum win reached: ${fmt(r.amount)} paid`);
    await this.featureTotal('Campfire Total', lines, won, bet, false);
    this.fire.setFlare(false);
    this.audio.setFireHeat(0);
    void tween(this.shade, { alpha: 0 }, 900);
    await this.hold.exit(this.turbo);
    this.hud.message.classList.remove('hidden');
    await tween(this.reels.body, { alpha: 1 }, this.turbo ? 150 : 400);
    this.setMessage(`Campfire Hold & Spin paid ${fmt(r.capped ? r.amount - lineAmount : won)}.`);
  }

  // ======================= Trail Map pick bonus =======================

  /**
   * Plays a settled Trail Map: the map unrolls, the player picks spots (SPIN picks one at random),
   * each pick reveals the next hidden item, and the trail sign keeps the running total.
   */
  async playTrailMap(r: SpinResult) {
    const t = r.trail!, bet = r.bet;
    if (this.autoLeft) this.stopAuto('Autoplay stopped: Trail Map bonus!');
    const before = this.winShown, balanceBefore = this.shownBalance;
    this.setMessage('Trail Maps on reels 1, 3 and 5! Trail Map bonus');
    this.audio.mapLand(3);
    const close = this.overlays.banner('TRAIL MAP BONUS', ['Hike the ridge and pick hidden spots', `${3} safe picks · after that, watch out for bears!`], { prompt: 'Press SPIN to start' });
    await this.waitPress('START');
    await close();

    // the reels give way to the map of the ridge
    this.audio.trailStart();
    this.reels.clearWins();
    void tween(this.shade, { alpha: 0.6 }, 500);
    void tween(this.reels, { alpha: 0 }, 300);
    void tween(this.frame, { alpha: 0 }, 300);
    this.hud.message.classList.add('hidden');
    this.trail.setSign(0, 3, 1, false);
    this.hud.side.classList.add('hidden');
    void tween(this.fire, { alpha: 0.2 }, 500);
    await this.trail.enter(this.turbo);

    let total = 0;
    for (let k = 0; k < t.picks.length; k++) {
      const p = t.picks[k];
      const prev = k ? t.picks[k - 1] : { picksLeft: 3 };
      // wait for the player's pick (a tap on a spot, or SPIN for a random one)
      this.trail.setPicking(true, `Pick a spot on the trail · ${prev.picksLeft} pick${prev.picksLeft === 1 ? '' : 's'} left`);
      this.hud.spinLabel.textContent = 'PICK';
      this.hud.spinBtn.classList.remove('busy'); this.hud.spinBtn.classList.add('ready');
      const spot = await new Promise<number>((res) => { this.pickWaiter = res; });
      this.hud.spinLabel.textContent = 'SPIN'; this.hud.spinBtn.classList.remove('ready'); this.hud.spinBtn.classList.add('busy');
      this.trail.setPicking(false, SPOTS[spot].name);
      this.audio.rustle();
      // the sign shows one fewer pick while the spot is searched
      this.trail.picksText.text = String(prev.picksLeft - 1);
      await this.trail.reveal(spot, p, bet, this.turbo, (kind) => {
        this.audio.reveal(kind);
        if (kind === 'bear' && p.sprayed) setTimeout(() => this.audio.sprayHiss(), this.turbo ? 200 : 500);
      });
      const it = p.item;
      if (it.kind === 'prize') {
        const to = total + it.value * bet;
        this.trail.hint.text = `${SPOTS[spot].name}: ${fmt(it.value * bet)}!`;
        void this.trail.countTotal(total, to, this.turbo ? 200 : 600);
        this.hud.win.textContent = fmt(before + to);
        total = to;
      } else if (it.kind === 'pick') this.trail.hint.text = 'Found a trail marker: +1 pick!';
      else if (it.kind === 'mult') this.trail.hint.text = `A shooting star: ×${it.x} on the final total!`;
      else if (it.kind === 'spray') this.trail.hint.text = 'Bear Spray! It will scare off one bear.';
      else if (it.kind === 'bear') this.trail.hint.text = p.sprayed ? 'A bear! Your Bear Spray scared it off.' : 'A bear blocks the trail! The hike is over.';
      this.trail.setSign(total, p.picksLeft, p.mult, p.spray);
      await wait(this.turbo ? 250 : 650);
    }

    // the hike is over: show the rest of the map, apply the multiplier
    if (t.bearEnded) this.audio.hikeOver();
    this.trail.setPicking(false, t.bearEnded ? 'The bear sends you back to camp.' : 'Out of picks: back to camp.');
    await wait(this.turbo ? 200 : 500);
    await this.trail.revealRest(t.order.slice(t.picks.length), bet, this.turbo);
    let won = Math.round(t.prizeTotal * bet * 1e6) / 1e6;
    if (t.mult > 1 && won > 0) {
      await wait(this.turbo ? 200 : 500);
      this.trail.hint.text = `×${t.mult} multiplier!`;
      this.audio.reveal('mult');
      const doubled = Math.round(t.win * bet * 1e6) / 1e6;
      await this.trail.countTotal(won, doubled, this.turbo ? 300 : 900);
      won = doubled;
    }
    this.hud.win.textContent = fmt(before + won);
    this.shownBalance = balanceBefore + won;
    this.hud.balance.textContent = fmt(this.shownBalance);
    this.winShown = before + won;
    await wait(this.turbo ? 300 : 800);

    const lines = [fmt(won), t.mult > 1 ? `${fmt(t.prizeTotal * bet)} × ${t.mult}` : `${t.picks.length} picks along the trail`];
    if (r.capped) lines.push(`Maximum win reached: ${fmt(r.amount)} paid`);
    await this.featureTotal('Trail Total', lines, won, bet, false);
    void tween(this.shade, { alpha: 0 }, 700);
    await this.trail.exit(this.turbo);
    void tween(this.frame, { alpha: 1 }, 300);
    await tween(this.reels, { alpha: 1 }, 300);
    this.hud.message.classList.remove('hidden');
    this.hud.side.classList.remove('hidden');
    void tween(this.fire, { alpha: 1 }, 600);
    this.setMessage(won > 0 ? `Trail Map bonus paid ${fmt(won)}.` : "No prizes on this hike. The bear got there first!");
  }

  // ======================= Night-Sky Free Spins =======================

  /**
   * Plays settled Night-Sky Free Spins: dusk fades to a starry night with the northern lights,
   * the reels spin by themselves, Shooting Stars drop Wild Multipliers, and a Total Win summary
   * closes the feature before the ridge fades back to dusk.
   */
  async playFreeSpins(r: SpinResult) {
    const f = r.fs!, bet = r.bet;
    if (this.autoLeft) this.stopAuto('Autoplay stopped: Night-Sky Free Spins!');
    this.hurry = false;
    const before = this.winShown, balanceBefore = this.shownBalance;
    this.setMessage(`${f.moons} Full Moons! Night-Sky Free Spins`);
    this.audio.moonLand(5);
    const close = this.overlays.banner('NIGHT-SKY FREE SPINS', [`${f.initial} free spins`, `${f.moons} Full Moons · Shooting Stars drop Wild Multipliers`],
      { prompt: 'Press SPIN to start', titleColor: '#cfe8ff' });
    await this.waitPress('START');
    await close();

    // dusk turns to a starry night
    this.reels.clearWins();
    this.bg.setNight(true);
    this.audio.setNight(true);
    this.audio.starWhoosh();
    this.hud.message.classList.add('hidden');
    this.reels.setPool(FS_STRIPS);
    this.fsView.visible = true;
    this.fsView.alpha = 0;
    this.fsView.set(0, f.initial, 0);
    void tween(this.fsView, { alpha: 1 }, 600);
    await wait(this.turbo ? 700 : 2000);

    const noCoins = Array.from({ length: REELS }, () => [null, null, null]);
    let total = 0;
    for (let i = 0; i < f.spins.length; i++) {
      const s = f.spins[i];
      const shownAwarded = s.retrigger ? s.awarded - FREE_SPINS.retriggerSpins : s.awarded;
      // the player spins each free spin
      await this.waitPress('SPIN');
      this.hurry = false;
      const fast = this.turbo;
      this.fsView.set(i + 1, shownAwarded, total);
      this.audio.spinStart();
      this.reels.startSpin();
      this.reelsSpinning = true;
      await wait(fast ? 160 : 420);
      let moons = 0;
      await this.reels.stopAll(s.landed, noCoins, {
        turbo: fast,
        fast: () => this.slam || this.hurry,
        anticipate: anticipation(s.landed),
        onAnticipate: () => this.audio.anticipation(true),
        onStop: (k) => {
          this.audio.anticipation(false);
          this.audio.reelStop(k);
          const m = s.landed[k].filter((x) => x === SYM.MOON).length;
          if (m) { moons += m; this.audio.moonLand(moons); }
        },
      });
      this.audio.anticipation(false);
      this.reelsSpinning = false;
      this.slam = false;

      // a Shooting Star crosses and drops Wild Multipliers
      if (s.star.length) {
        this.audio.starWhoosh();
        await this.fsView.shootingStar(s.star, fast, (k) => {
          const [rr, row, x] = s.star[k];
          this.reels.dropWild(rr, row, x);
          this.audio.wildDrop(x);
        });
      }

      // the wins of this spin
      if (s.lines.length) {
        const amount = Math.round(s.win * bet * 1e6) / 1e6;
        this.reels.showAll(s.lines);
        this.audio.win(s.win >= 15 ? 4 : s.win >= 5 ? 3 : s.win >= 1 ? 2 : 1);
        const from = total;
        total += amount;
        const sk = (this.skipper = new Skipper());
        if (s.win >= 5 && !fast) void this.popWin(amount);
        const t0 = performance.now(), ms = fast ? 250 : s.win >= 5 ? 1100 : 600;
        while (!sk.skipped) {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const v = from + (total - from) * k;
          this.hud.win.textContent = fmt(before + v);
          this.hud.balance.textContent = fmt(balanceBefore + v);
          this.fsView.total.text = `TOTAL ${fmt(v)}`;
          if (k >= 1) break;
          await wait(16);
        }
        this.hud.win.textContent = fmt(before + total);
        this.hud.balance.textContent = fmt(balanceBefore + total);
        // each line, multipliers called out
        const perLine = fast ? 220 : 560;
        for (let j = 0; j < s.lines.length && !sk.skipped; j++) {
          const w = s.lines[j];
          const m = w.mult ?? 1;
          this.reels.showLine(w, m > 1 ? `${fmt(w.pay * bet)}  (×${m})` : fmt(w.pay * bet));
          this.audio.lineTick(j);
          await sk.wait(perLine);
        }
        this.skipper = null;
      }
      this.fsView.set(i + 1, shownAwarded, total);

      // 3 more Moons: +5 spins
      if (s.retrigger) {
        this.audio.retrigger();
        this.fsView.set(i + 1, s.awarded, total);
        void this.fsView.bump();
        const closeR = this.overlays.banner(`+${FREE_SPINS.retriggerSpins} FREE SPINS`, [`${s.moons} Full Moons`], { titleColor: '#cfe8ff', width: 700 });
        await wait(fast ? 900 : 1800);
        await closeR();
      }
      await wait(fast ? 180 : 450);
      this.reels.clearWins();
    }

    // Total Win summary, then back to dusk
    const won = Math.round(f.win * bet * 1e6) / 1e6;
    this.hud.win.textContent = fmt(before + won);
    this.shownBalance = balanceBefore + won;
    this.hud.balance.textContent = fmt(this.shownBalance);
    this.winShown = before + won;
    const lines = [fmt(won), `${f.spins.length} free spins${f.retriggers ? ` · ${f.retriggers} retrigger${f.retriggers > 1 ? 's' : ''}` : ''}`];
    if (r.capped) lines.push(`Maximum win reached: ${fmt(r.amount)} paid`);
    await this.featureTotal('Total Win', lines, won, bet, true, '#cfe8ff');
    this.bg.setNight(false);
    this.audio.setNight(false);
    void tween(this.fsView, { alpha: 0 }, 600).then(() => { this.fsView.visible = false; });
    this.reels.setPool(STRIPS);
    this.reels.setBoard(r.board, r.coins);
    await wait(this.turbo ? 500 : 1500);
    this.hud.message.classList.remove('hidden');
    this.setMessage(`Night-Sky Free Spins paid ${fmt(won)}.`);
  }

  /** After a win, keep cycling the winning lines until the next spin. */
  async cycleLines(r: SpinResult) {
    const token = ++this.lineToken;
    await wait(900);
    let i = 0;
    while (token === this.lineToken && !this.busy) {
      const w = r.lines[i % r.lines.length];
      this.reels.showLine(w, fmt(w.pay * r.bet));
      await wait(1100);
      i++;
    }
  }

  // ======================= debug =======================
  buildDebug() {
    const b = this.hud.debugBody;
    const add = (label: string, fn: () => void) => {
      const el = document.createElement('button');
      el.className = 'btn small';
      el.textContent = label;
      el.onclick = fn;
      b.append(el);
    };
    const arm = (name: string, test: (r: SpinResult) => boolean, opts?: ForceOptions) => add(name, () => {
      this.force = { name, test, opts };
      b.querySelectorAll('.armed').forEach((x) => x.classList.remove('armed'));
      [...b.children].find((x) => x.textContent === name)?.classList.add('armed');
      this.toast(`Next spin: ${name}`, 1500);
    });
    arm('Line win', (r) => r.lines.length > 0 && r.winX < 5);
    arm('Several lines', (r) => r.lines.length >= 4);
    const baseOnly = (r: SpinResult) => !r.hold && !r.trail && !r.fs;
    arm('Big Win 15x+', (r) => baseOnly(r) && r.winX >= 15);
    arm('Mega Win 30x+', (r) => baseOnly(r) && r.winX >= 30);
    arm('Epic Win 60x+', (r) => baseOnly(r) && r.winX >= 60);
    arm('Hold & Spin', (r) => !!r.hold, { hold: true });
    arm('H&S: many coins', (r) => !!r.hold && countCoins(r.hold.final) >= 10, { hold: true });
    arm('H&S: MINI', (r) => !!r.hold?.jackpots.includes('MINI'), { jackpot: 'MINI' });
    arm('H&S: MINOR', (r) => !!r.hold?.jackpots.includes('MINOR'), { jackpot: 'MINOR' });
    arm('H&S: MAJOR', (r) => !!r.hold?.jackpots.includes('MAJOR'), { jackpot: 'MAJOR' });
    arm('H&S: GRAND', (r) => !!r.hold?.grand, { grand: true });
    arm('H&S: Sasquatch Stomp', (r) => !!r.hold?.respins.some((s) => s.stomp), { stomp: true });
    arm('Free Spins (3 Moons)', (r) => r.fs?.moons === 3, { moons: 3 });
    arm('Free Spins (4 Moons)', (r) => r.fs?.moons === 4, { moons: 4 });
    arm('Free Spins (5 Moons)', (r) => r.fs?.moons === 5, { moons: 5 });
    arm('FS: star every spin', (r) => !!r.fs, { moons: 3, star: true });
    arm('FS: retrigger', (r) => !!r.fs && r.fs.retriggers > 0, { moons: 3, retrigger: true });
    arm('Trail Map', (r) => !!r.trail, { map: true });
    arm('H&S + Map together', (r) => !!r.trail && !!r.hold);
    arm('Map: long hike', (r) => !!r.trail && r.trail.picks.length >= 6, { map: true, trail: (t) => t.picks.length >= 6 });
    arm('Map: x2 found', (r) => !!r.trail && r.trail.mult > 1 && r.trail.prizeTotal > 0, { map: true, trail: (t) => t.mult > 1 && t.prizeTotal > 0 });
    arm('Map: spray saves', (r) => !!r.trail?.picks.some((p) => p.sprayed), { map: true, trail: (t) => t.picks.some((p) => p.sprayed) });
    arm('Map: bear ends', (r) => !!r.trail?.bearEnded, { map: true, trail: (t) => t.bearEnded });

    arm('3+ Moons', (r) => r.moons >= 3);
    arm('Anticipation', (r) => r.anticipateFrom >= 0 && r.anticipateFrom < 4);
    add('+ $1,000', () => { this.save.balance += 1000; this.shownBalance = this.save.balance; writeSave(this.save, true); this.refreshAll(); });
    add('Balance to $1', () => { this.save.balance = 1; this.shownBalance = 1; writeSave(this.save, true); this.refreshAll(); });
    add('Next song', () => { this.audio.nextSong(); this.toast(`After this bar: next song (now ${this.audio.songName})`, 1800); });
  }
}

new Game().boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.querySelector('.load-sub')!.textContent = 'Something went wrong while loading: ' + (e?.message || e);
});

/** Blend two 0xRRGGBB colours. */
function lerpColor(a: number, b: number, k: number) {
  const ch = (s: number) => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const [x, y] = [ch(a), ch(b)];
  return (Math.round(x[0] + (y[0] - x[0]) * k) << 16) | (Math.round(x[1] + (y[1] - x[1]) * k) << 8) | Math.round(x[2] + (y[2] - x[2]) * k);
}
