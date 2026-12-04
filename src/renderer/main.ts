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
import { playSpin, playBonusBuy, buyCost, STRIPS, FS_STRIPS, countCoins, anticipation, type SpinResult, type ForceOptions, type BuyKind } from '../engine/game';
import { StatsBook } from './ui/statsBook';
import { newStats, recordResult, BUY_NAMES } from './stats';
import { motion, setMotion } from './motion';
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

  /** the Camp Log (stats) */
  book!: StatsBook;
  /** the control the D-pad has highlighted in an open panel or menu */
  padCursor: HTMLElement | null = null;
  /** a controller is in use: prompts say "A" instead of "SPIN" and the button guide shows */
  padMode = false;
  /** last time the player did anything (time played only counts while someone is playing) */
  lastInput = Date.now();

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
    this.book = new StatsBook((m) => this.save[m], () => `This session: since ${new Date(this.save.sessionStart).toLocaleString()}`, () => this.askResetStats(), () => this.audio.click());
    ui.append(this.book.modal.bg);
    setMotion(this.save.settings.motion);
    // time played: counted in 5-second steps while the game is visible and someone has played in the last 2 minutes
    setInterval(() => {
      if (document.hidden || Date.now() - this.lastInput > 120000) return;
      this.save.session.timeMs += 5000; this.save.allTime.timeMs += 5000;
    }, 5000);
    for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => (this.lastInput = Date.now()), true);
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
    this.pad = new GamepadInput((b) => this.onPad(b), () => this.toast('Controller connected. A: spin / pick / OK · B: back · X: autoplay · Y: buy a bonus · Start: menu · D-pad: bet · LB/RB: credit value · LT: credits/$ · RT: turbo · View: sound', 7000));
    this.app.ticker.add(() => this.pad.poll(performance.now()));
    platform.onBackButton(() => this.onBack());
    if (!platform.canToggleFullscreen()) this.hud.btnFull.style.display = 'none';
    setInterval(() => this.refreshPadHints(), 300);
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
    hd.btnStats.onclick = () => { this.audio.click(); this.closeMenus(); this.openStats(); };
    hd.btnMenu.onclick = () => { this.audio.click(); this.closeMenus(); this.openSettings(); };
    hd.buyBtn.onclick = () => { this.audio.click(); this.closeMenus(); this.openBuy(); };
    (Object.keys(hd.buyCards) as BuyKind[]).forEach((k) => (hd.buyCards[k].btn.onclick = () => this.buyFeature(k)));
    hd.menuRules.onclick = () => { this.audio.click(); hd.settings.close(); this.openRules(); };
    hd.menuStats.onclick = () => { this.audio.click(); hd.settings.close(); this.openStats(); };
    hd.menuFunds.onclick = () => { this.audio.click(); hd.settings.close(); this.openAddFunds(); };
    hd.menuFull.onclick = () => { this.audio.click(); platform.toggleFullscreen(); };
    hd.motionSel.onchange = () => {
      this.save.settings.motion = hd.motionSel.value as 'auto' | 'on' | 'off';
      setMotion(this.save.settings.motion);
      writeSave(this.save);
    };
    hd.btnNewSession.onclick = () => { this.audio.click(); this.newSession(); };
    hd.btnResetStats.onclick = () => { this.audio.click(); this.askResetStats(); };
    hd.btnQuit.onclick = () => {
      this.audio.click();
      this.confirm('Quit Ember Ridge? Your balance and records are saved.', () => { writeSave(this.save, true); platform.quit(); });
    };
    if (!platform.canQuit()) hd.btnQuit.parentElement!.style.display = 'none';
    // the controller list follows pads being plugged in, paired or switched off
    for (const ev of ['gamepadconnected', 'gamepaddisconnected'] as const) window.addEventListener(ev, () => { if (hd.settings.isOpen()) this.listPads(); });
    if (!platform.canToggleFullscreen()) hd.menuFull.style.display = 'none';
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
    hd.btnInfo.onclick = () => { this.audio.click(); this.closeMenus(); this.openRules(); };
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
      this.setPadMode(false);
      const t = e.target as HTMLElement;
      if (!t.closest('.popmenu') && !t.closest('#hud') && !t.closest('#topbar')) this.closeMenus();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.closeMenus(); for (const m of this.modals()) m.close(); this.setPadCursor(null); return; }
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
  /** Every dialog, the one most likely on top first. */
  modals() { const hd = this.hud; return [hd.confirm, hd.addFunds, hd.buy, this.book.modal, this.paytable.modal, hd.settings]; }
  anyModalOpen() { return this.modals().some((m) => m.isOpen()); }

  // ======================= Rules, Camp Log, Menu & Settings =======================
  openRules() { this.paytable.open(); this.setPadCursor(null); }
  openStats() { this.book.open(); this.setPadCursor(this.book.tabs[this.book.tab]); }
  /** Menu & Settings: shortcuts, sound, motion and the Camp Log buttons. */
  openSettings() {
    const hd = this.hud;
    this.buildSoundControls(hd.soundBox);
    hd.motionSel.value = this.save.settings.motion;
    this.listPads();
    hd.settings.open();
    this.setPadCursor(hd.menuRules);
  }
  /** Menu & Settings: the controllers connected right now. */
  listPads() {
    const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
    const box = this.hud.padList;
    box.replaceChildren();
    const line = (t: string, cls = '') => Object.assign(document.createElement('div'), { className: 'pad-line ' + cls, textContent: t });
    if (!pads.length) { box.append(line('No controller connected. Plug one in or pair it, then press any button.', 'none')); return; }
    for (const p of pads) {
      // browsers report names like "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)"
      const name = p.id.replace(/\s*\(.*\)\s*$/, '').trim() || 'Controller';
      box.append(line(`${name}${p.mapping === 'standard' ? '' : ' (non-standard layout: some buttons may differ)'}`));
    }
  }
  newSession() {
    this.save.session = newStats(this.save.balance);
    this.save.sessionStart = new Date().toISOString();
    writeSave(this.save, true);
    if (this.book.isOpen()) this.book.render();
    this.toast('New session started. All-time records are kept.');
  }
  askResetStats() {
    this.confirm('Reset every record in the Camp Log, this session and all time? Your balance is kept.', () => {
      this.save.session = newStats(this.save.balance);
      this.save.allTime = newStats(this.save.balance);
      this.save.sessionStart = new Date().toISOString();
      writeSave(this.save, true);
      if (this.book.isOpen()) this.book.render();
      this.toast('All stats reset.');
    });
  }

  // ======================= bonus buy =======================
  /** Buy a Bonus: each feature's price at the current bet; ones the balance can't cover are shown but locked. */
  openBuy() {
    const hd = this.hud;
    if (this.busy || this.autoLeft) { this.toast('Finish the current spin first.'); return; }
    const unit = money.mode === 'credits' ? ' credits' : '';
    let first: HTMLElement | null = null;
    for (const k of Object.keys(hd.buyCards) as BuyKind[]) {
      const c = hd.buyCards[k], cost = buyCost(k, this.bet), ok = this.save.balance >= cost - 1e-9;
      c.price.textContent = fmt(cost) + unit;
      c.btn.disabled = !ok;
      c.btn.textContent = ok ? 'BUY' : 'Not enough';
      if (ok && !first) first = c.btn;
    }
    hd.buy.open();
    this.setPadCursor(first);
  }
  buyFeature(kind: BuyKind) {
    const hd = this.hud;
    if (this.busy || this.autoLeft) return;
    if (this.save.balance < buyCost(kind, this.bet) - 1e-9) { this.toast('Not enough play money for this bonus.'); return; }
    this.audio.click();
    hd.buy.close();
    this.setPadCursor(null);
    void this.spin(kind);
  }

  // ======================= Add Play Money =======================
  /** Opens the Add Play Money dialog, its amounts in credits or dollars to match the money toggle. */
  openAddFunds() {
    const hd = this.hud, credits = money.mode === 'credits';
    hd.addPresets.forEach((b, i) => { b.textContent = '+' + fmt(ADD_FUNDS_OPTIONS[i]) + (credits ? ' credits' : ''); });
    hd.addUnit.textContent = credits ? 'Credits' : '$';
    hd.addInput.value = '';
    hd.addInput.placeholder = 'e.g. ' + (credits ? fmt(25) : '25.00');
    hd.addNote.textContent = `Up to ${fmt(ADD_FUNDS_MAX)}${credits ? ' credits' : ''} per add.`;
    this.updateAddHint();
    hd.addFunds.open();
    this.setPadCursor(hd.addPresets[0]);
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
    for (const b of [this.save.session, this.save.allTime]) b.fundsAdded = Math.round((b.fundsAdded + n) * 1e6) / 1e6;
    writeSave(this.save, true);
    this.hud.addFunds.close();
    this.audio.respinReset();
    this.refreshAll();
    const shown = fmt(n) + (money.mode === 'credits' ? ' credits' : '');
    this.toast(`Added ${shown} of play money.`);
    this.setMessage(`Added ${shown}. Good luck on the ridge!`);
  }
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
    const m = this.hud.soundMenu;
    m.replaceChildren();
    m.append(Object.assign(document.createElement('div'), { className: 'pm-title', textContent: 'Sound' }));
    this.buildSoundControls(m);
    m.classList.add('open');
    this.setPadCursor(m.querySelector('button'));
  }
  /** The Sound on / off switch and the four level sliders, saved as they move. */
  buildSoundControls(m: HTMLElement) {
    const s = this.save.settings;
    if (m !== this.hud.soundMenu) m.replaceChildren();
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
  }

  // ======================= controller & back button =======================

  /** One controller button press (standard layout, see gamepad.ts). */
  setPadCursor(el: HTMLElement | null) {
    this.padCursor?.classList.remove('pad-focus');
    this.padCursor = el;
    el?.classList.add('pad-focus');
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
  /** The open dialog or menu the D-pad works in. */
  padScope(): HTMLElement | null {
    const open = this.modals().find((m) => m.isOpen());
    if (open) return open.bg;
    return [this.hud.soundMenu, this.hud.autoMenu, this.hud.denomMenu].find((m) => m.classList.contains('open')) ?? null;
  }
  /** Controls the D-pad can move between (a dialog's close button is left out: B closes). */
  padTargets(): HTMLElement[] {
    const scope = this.padScope();
    if (!scope) return [];
    return Array.from(scope.querySelectorAll<HTMLElement>('button, input, select'))
      .filter((e) => e.offsetParent !== null && !(e as HTMLButtonElement).disabled && !e.matches('.modal > .x'));
  }
  /**
   * Moves the highlight to the nearest control in the pressed direction, so card rows, button rows
   * and tab strips work the way they look. With nothing that way a long dialog scrolls; otherwise
   * the highlight wraps round.
   */
  padMove(targets: HTMLElement[], cur: HTMLElement | null, b: number) {
    if (!cur) { this.setPadCursor(targets[0]); return; }
    const dx = b === PAD.RIGHT ? 1 : b === PAD.LEFT ? -1 : 0, dy = b === PAD.DOWN ? 1 : b === PAD.UP ? -1 : 0;
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    const cands: { t: HTMLElement; gap: number; across: number }[] = [];
    for (const t of targets) {
      if (t === cur) continue;
      const r = t.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      const along = dx ? (tx - cx) * dx : (ty - cy) * dy;
      const gap = dx ? (dx > 0 ? r.left - c.right : c.left - r.right) : (dy > 0 ? r.top - c.bottom : c.top - r.bottom);
      if (along <= 0 || gap < -Math.min(c.width, c.height) * 0.25) continue;
      cands.push({ t, gap: Math.max(0, gap), across: dx ? Math.abs(ty - cy) : Math.abs(tx - cx) });
    }
    const near = Math.min(...cands.map((k) => k.gap));
    let best: HTMLElement | null = null, bestAcross = Infinity;
    for (const k of cands) if (k.gap <= near + 16 && k.across < bestAcross) { bestAcross = k.across; best = k.t; }
    if (best) { this.setPadCursor(best); this.audio.click(); return; }
    const scroller = this.padScope()?.querySelector<HTMLElement>('.modal');
    if (dy && scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
      const before = scroller.scrollTop;
      scroller.scrollTop += dy * 220;
      if (scroller.scrollTop !== before) return;
    }
    let wrap: HTMLElement | null = null, far = 0;
    for (const t of targets) {
      if (t === cur) continue;
      const r = t.getBoundingClientRect();
      const back = dx ? (dx > 0 ? c.left - r.right : r.left - c.right) : (dy > 0 ? c.top - r.bottom : r.top - c.bottom);
      const across = dx ? Math.abs(r.top + r.height / 2 - cy) : Math.abs(r.left + r.width / 2 - cx);
      const d = back - across * 2;
      if (back > 0 && d > far) { far = d; wrap = t; }
    }
    if (wrap) { this.setPadCursor(wrap); this.audio.click(); }
  }
  /** Closes the top dialog (or an open menu). */
  closeTop(): boolean {
    for (const m of this.modals()) if (m.isOpen()) { m.close(); this.setPadCursor(null); return true; }
    if (this.padScope()) { this.closeMenus(); this.setPadCursor(null); return true; }
    return false;
  }

  /** One controller button press (standard layout, see gamepad.ts). */
  onPad(b: number) {
    this.lastInput = Date.now();
    this.setPadMode(true); // controller highlights, wording and the guide stay until the mouse or a finger is used
    // Start opens Menu & Settings, and closes whatever is open
    if (b === PAD.START) {
      if (this.padScope()) this.closeTop();
      else if (!this.busy || this.pressWaiter) { this.audio.click(); this.closeMenus(); this.openSettings(); }
      return;
    }
    if (this.padScope()) {
      const targets = this.padTargets();
      const cur = this.padCursor && targets.includes(this.padCursor) ? this.padCursor : null;
      // a highlighted slider moves with left / right
      if (cur instanceof HTMLInputElement && cur.type === 'range' && (b === PAD.LEFT || b === PAD.RIGHT)) {
        const step = Number(cur.step) || 1;
        cur.value = String(Math.max(Number(cur.min), Math.min(Number(cur.max), Number(cur.value) + (b === PAD.RIGHT ? step : -step))));
        cur.dispatchEvent(new Event('input'));
        cur.dispatchEvent(new Event('change'));
        return;
      }
      // Rules and the Camp Log: LB / RB turn the page; LT / RT switch the Camp Log between this session and all time
      if (this.paytable.modal.isOpen() && (b === PAD.LB || b === PAD.RB)) {
        const n = this.paytable.pageCount;
        this.paytable.show((this.paytable.page + (b === PAD.RB ? 1 : n - 1)) % n); this.audio.click(); return;
      }
      if (this.book.isOpen() && (b === PAD.LB || b === PAD.RB)) {
        const n = this.book.tabs.length;
        this.book.tab = (this.book.tab + (b === PAD.RB ? 1 : n - 1)) % n; this.book.render(); this.setPadCursor(this.book.tabs[this.book.tab]); this.audio.click(); return;
      }
      if (this.book.isOpen() && (b === PAD.LT || b === PAD.RT)) { this.book.modeBtn.click(); return; }
      if (b === PAD.UP || b === PAD.DOWN || b === PAD.LEFT || b === PAD.RIGHT) {
        if (targets.length) this.padMove(targets, cur, b);
        else this.padScope()?.querySelector<HTMLElement>('.modal')?.scrollBy({ top: b === PAD.UP ? -240 : 240, behavior: 'smooth' });
      } else if (b === PAD.A) {
        const el = cur ?? targets[0];
        if (!el) { this.closeTop(); return; }
        if (el instanceof HTMLSelectElement) { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change')); this.audio.click(); }
        else if (el instanceof HTMLInputElement && el.type === 'text') el.focus(); // brings up the on-screen keyboard on devices
        else if (!(el instanceof HTMLInputElement)) el.click();
      } else if (b === PAD.B || b === PAD.Y) { this.audio.click(); this.closeTop(); }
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
      case PAD.Y: if (!this.busy) { this.audio.click(); this.openBuy(); } break;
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
    if (this.closeTop()) return;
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
    this.setPadCursor(m.querySelector('button'));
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

  /** Asks a yes / no question; the controller highlight starts on Yes. */
  confirm(text: string, yes: () => void) {
    const hd = this.hud;
    hd.confirmText.textContent = text;
    hd.confirmYes.onclick = () => { this.audio.click(); hd.confirm.close(); this.setPadCursor(null); yes(); };
    hd.confirm.open();
    this.setPadCursor(hd.confirmYes);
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
    for (const b of [hd.betMinus, hd.betPlus, hd.btnDenom, hd.btnReset, hd.buyBtn]) b.disabled = locked;
    hd.betMinus.disabled ||= this.save.betIndex === 0;
    hd.betPlus.disabled ||= this.save.betIndex === BET_CREDITS.length - 1;
    this.reels?.refreshCoins();
    for (const k of JACKPOT_TIERS) hd.jackpots[k].textContent = fmt(JACKPOTS[k] * this.bet);
  }

  setMessage(t: string) { this.hud.message.dataset.raw = t; this.hud.message.textContent = this.promptText(t); }
  /** Prompts say SPIN; with a controller in hand they say A. */
  promptText(t: string) {
    if (!this.padMode) return t;
    return t.replace(/Press SPIN or Space/g, 'Press A').replace(/Press SPIN/g, 'Press A').replace(/press SPIN/g, 'press A');
  }
  setPadMode(on: boolean) {
    if (this.padMode === on) return;
    this.padMode = on;
    document.body.classList.toggle('pad-mode', on);
    // reword what is on screen now
    const m = this.hud.message, p = this.hud.pressPrompt;
    if (m.dataset.raw) m.textContent = this.promptText(m.dataset.raw);
    if (p.dataset.raw) p.textContent = this.promptText(p.dataset.raw);
    this.refreshPadHints();
  }
  /** The controller button guide for what is on screen: the game, a dialog or menu, or a feature. */
  refreshPadHints() {
    if (!this.padMode) return;
    const pairs: [string, string][] = this.padScope()
      ? [['D-pad', 'move'], ['A', 'select'], ['B', 'close'], ...(this.book?.isOpen() || this.paytable?.modal.isOpen() ? [['LB / RB', 'page'] as [string, string]] : []), ...(this.book?.isOpen() ? [['LT / RT', 'session / all'] as [string, string]] : [])]
      : this.pickWaiter ? [['A', 'pick a spot'], ['Start', 'menu']]
      : this.busy ? [['A', this.pressWaiter ? 'spin / continue' : 'stop / skip'], ['B', 'skip ahead']]
      : [['A', 'spin'], ['X', 'autoplay 25'], ['Y', 'buy a bonus'], ['Start', 'menu'], ['D-pad', 'bet'], ['LB / RB', 'credit value'], ['LT', 'credits / $'], ['RT', 'turbo'], ['B', 'back'], ['View', 'sound']];
    const html = pairs.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('');
    if (this.hud.padHints.innerHTML !== html) this.hud.padHints.innerHTML = html;
  }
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

  async spin(buy: BuyKind | null = null) {
    if (this.busy) return;
    const bet = this.bet;
    if (this.save.balance < (buy ? buyCost(buy, bet) : bet) - 1e-9) { this.noFunds(); return; }
    if (buy && this.autoLeft) this.stopAuto();
    this.busy = true;
    this.lineToken++;
    // settle first: the cost is taken and the whole win credited, recorded and saved before anything animates
    const forced = !!this.force;
    let r = buy ? playBonusBuy(this.rng, bet, buy) : playSpin(this.rng, bet, this.force?.opts);
    if (this.force && !buy) {
      // debug: re-roll until the armed event happens
      for (let i = 0; i < 500000 && !this.force.test(r); i++) r = playSpin(this.rng, bet, this.force.opts);
      this.toast(`Debug: forced ${this.force.name}`, 1800);
      this.force = null;
      this.hud.debug.querySelectorAll('.armed').forEach((b) => b.classList.remove('armed'));
    }
    this.save.balance = Math.round((this.save.balance - r.cost + r.amount) * 1e6) / 1e6;
    // forced debug spins are left out of the Camp Log (only counted as debug actions)
    if (forced) { this.save.session.debugActions++; this.save.allTime.debugActions++; }
    else for (const blk of [this.save.session, this.save.allTime]) recordResult(blk, r, this.save.balance);
    writeSave(this.save, true);
    this.shownBalance -= r.cost;
    if (this.autoLeft) this.autoLeft--;
    this.refreshAll();
    this.hud.win.textContent = '';
    this.hud.win.parentElement!.classList.remove('lit');
    this.winShown = 0;
    this.hud.winLabel.textContent = 'WIN';
    this.setMessage(buy ? `Bonus bought: ${BUY_NAMES[buy]}` : this.autoLeft ? `Autoplay: ${this.autoLeft} spins left` : 'Good luck!');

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
    const close = this.overlays.banner(title.toUpperCase(), lines, { prompt: this.promptText('Press SPIN to continue'), titleColor });
    this.audio.win(amount > 0 ? 3 : 0);
    await Promise.race([this.waitPress('OK'), wait(this.turbo ? 2500 : 5000)]);
    if (this.pressWaiter) { this.pressWaiter = null; this.hud.spinLabel.textContent = 'SPIN'; this.hud.spinBtn.classList.remove('ready'); }
    await close();
  }

  // ======================= Campfire Hold & Spin =======================

  /** Waits for SPIN / Space / a tap on the game. The SPIN button reads `label` meanwhile. */
  waitPress(label = 'START', prompt?: string): Promise<void> {
    const b = this.hud.spinBtn, p = this.hud.pressPrompt;
    this.hud.spinLabel.textContent = label;
    b.classList.remove('busy');
    b.classList.add('ready');
    if (prompt) { p.dataset.raw = prompt; p.textContent = this.promptText(prompt); p.classList.add('show'); }
    return new Promise<void>((res) => { this.pressWaiter = res; }).then(() => {
      p.classList.remove('show');
      this.hud.spinLabel.textContent = 'SPIN';
      b.classList.remove('ready');
      b.classList.toggle('busy', this.busy);
      this.audio.click();
    });
  }
  /** Shakes the whole scene (the Sasquatch Stomp). */
  async shake(ms: number, strength: number) {
    if (motion.reduced) { await wait(ms); return; }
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
      { prompt: this.promptText('Press SPIN to start') });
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
      await this.waitPress('SPIN', 'Press SPIN to respin');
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
      const closeG = this.overlays.banner('GRAND JACKPOT', [fmt(JACKPOTS.GRAND * bet), 'All 15 spots filled!'], { titleColor: '#ffe066', prompt: this.promptText('Press SPIN') });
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
    const close = this.overlays.banner('TRAIL MAP BONUS', ['Hike the ridge and pick hidden spots', `${3} safe picks · after that, watch out for bears!`], { prompt: this.promptText('Press SPIN to start') });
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
      { prompt: this.promptText('Press SPIN to start'), titleColor: '#cfe8ff' });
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
      await this.waitPress('SPIN', i === 0 ? 'Press SPIN for your first free spin' : 'Press SPIN for the next free spin');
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
    add('+ $1,000', () => { this.save.balance += 1000; this.shownBalance = this.save.balance; this.save.session.debugActions++; this.save.allTime.debugActions++; writeSave(this.save, true); this.refreshAll(); });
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
