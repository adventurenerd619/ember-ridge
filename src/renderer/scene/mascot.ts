import { Container, Sprite, Text } from 'pixi.js';
import { TEX } from '../art/textures';
import { SQ_W, SQ_H, SQ_PIVOT, type SqEyes, type SqMouth } from '../art/sasquatch';
import { tween, ease, every, wait } from '../tween';
import { textStyle } from './symbols';

const RES = 1.25; // rig textures are rendered at 1.25x

/** A rig part: a full-canvas sprite rotated around its own pivot. */
function part(key: string, pivot: { x: number; y: number }) {
  const s = new Sprite(TEX[key]);
  s.scale.set(1 / RES);
  s.anchor.set(pivot.x / SQ_W, pivot.y / SQ_H);
  s.position.set(pivot.x - SQ_W / 2, pivot.y - SQ_H);
  return s;
}

/**
 * swaying), reacts to wins and bonuses, dozes off when nobody plays, and in Campfire Hold & Spin
 * rises up and stomps. The container's origin is the middle of the ground line under his feet.
 */
export class Mascot extends Container {
  rig = new Container();
  log = part('sq_log', SQ_PIVOT.hips);
  body = part('sq_body', SQ_PIVOT.hips);
  head = new Container();
  headSprite = part('sq_head', SQ_PIVOT.neck);
  eyes = part('sq_eyes_open', SQ_PIVOT.neck);
  mouth = part('sq_mouth_smile', SQ_PIVOT.neck);
  armL = part('sq_armL', SQ_PIVOT.shoulderL);
  armR = part('sq_armR', SQ_PIVOT.shoulderR);
  zzz: Text[] = [];
  private t = 0;
  private nextBlink = 2000;
  private blinkUntil = 0;
  private idleMs = 0;
  private dozing = false;
  /** while > 0 the right arm waves */
  private waveMs = 0;
  /** a scripted move (cheer, stomp) owns the pose */
  private busy = false;
  private expression: { eyes: SqEyes; mouth: SqMouth; until: number } | null = null;

  constructor() {
    super();
    // the head and its face move together around the neck
    for (const p of [this.headSprite, this.eyes, this.mouth]) { p.position.set(0, 0); }
    this.head.position.set(SQ_PIVOT.neck.x - SQ_W / 2, SQ_PIVOT.neck.y - SQ_H);
    this.head.addChild(this.headSprite, this.eyes, this.mouth);
    this.rig.addChild(this.body, this.armR, this.head, this.armL);
    this.addChild(this.log, this.rig);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointertap', () => this.poke());
  }

  private setFace(eyes: SqEyes, mouth: SqMouth) {
    this.eyes.texture = TEX[`sq_eyes_${eyes}`];
    this.mouth.texture = TEX[`sq_mouth_${mouth}`];
  }
  /** Holds an expression for a while. */
  face(eyes: SqEyes, mouth: SqMouth, ms: number) { this.expression = { eyes, mouth, until: this.t + ms }; this.setFace(eyes, mouth); }

  /** Something happened: wake up. */
  wake() {
    this.idleMs = 0;
    if (!this.dozing) return;
    this.dozing = false;
    for (const z of this.zzz) z.destroy();
    this.zzz = [];
    this.face('wide', 'o', 600);
  }

  update(dt: number) {
    this.t += dt;
    this.idleMs += dt;
    if (!this.dozing && this.idleMs > 30000) this.dozing = true;
    const breathe = Math.sin(this.t / (this.dozing ? 900 : 620));
    if (!this.busy) {
      this.rig.scale.set(1 + breathe * 0.006, 1 + breathe * 0.012);
      this.rig.y = 0;
      this.head.rotation = this.dozing ? 0.16 + breathe * 0.02 : Math.sin(this.t / 1500) * 0.04;
      this.armL.rotation = Math.sin(this.t / 900) * 0.05;
      if (this.waveMs > 0) {
        this.waveMs -= dt;
        this.armR.rotation = -2.5 + Math.sin(this.t / 110) * 0.35;
        if (this.waveMs <= 0) void tween(this.armR, { rotation: 0 }, 300, ease.outQuad);
      }
    }
    // the face: an expression in progress, dozing, or blinking now and then
    if (this.expression && this.t < this.expression.until) { /* hold it */ }
    else if (this.dozing) this.setFace('closed', 'o');
    else {
      this.expression = null;
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkUntil = this.t + 130; this.nextBlink = 2200 + Math.random() * 3000; }
      this.setFace(this.t < this.blinkUntil ? 'closed' : 'open', 'smile');
    }
    // Z's float up while he sleeps
    if (this.dozing && Math.random() < dt / 900) {
      const z = new Text({ text: 'z', style: textStyle(28 + Math.random() * 16, '#cfe8ff', 4) });
      z.anchor.set(0.5); z.position.set(60, -SQ_H + 40);
      this.addChild(z); this.zzz.push(z);
      void tween(z, { x: 110 + Math.random() * 40, y: -SQ_H - 60, alpha: 0 }, 2600).then(() => { z.destroy(); this.zzz = this.zzz.filter((x) => x !== z); });
    }
  }

  /** Small win: a pleased nod. */
  nod() {
    this.wake();
    this.face('happy', 'smile', 900);
    void tween(this.head, { rotation: 0.12 }, 160).then(() => tween(this.head, { rotation: 0 }, 300, ease.outBack));
  }
  /** Medium win, or a tap: a wave. */
  wave(ms = 1500) {
    this.wake();
    this.face('happy', 'open', ms);
    if (this.busy) return;
    void tween(this.armR, { rotation: -2.5 }, 220, ease.outQuad);
    this.waveMs = ms;
  }
  poke() { this.wave(1200); }

  /** Big win or a bonus: he bounces with both arms up. */
  async cheer(ms = 1800) {
    this.wake();
    if (this.busy) return;
    this.busy = true;
    this.face('happy', 'open', ms + 300);
    const jumps = Math.max(1, Math.round(ms / 450));
    void tween(this.armR, { rotation: -2.7 }, 200, ease.outQuad);
    void tween(this.armL, { rotation: 0.55 }, 200, ease.outQuad);
    for (let i = 0; i < jumps; i++) {
      await tween(this.rig, { y: -34, 'scale.y': 1.04 }, 180, ease.outQuad);
      await tween(this.rig, { y: 0, 'scale.y': 0.96 }, 170, ease.inQuad);
      await tween(this.rig.scale, { y: 1 }, 100);
    }
    void tween(this.armR, { rotation: 0 }, 300, ease.outQuad);
    await tween(this.armL, { rotation: 0 }, 300, ease.outQuad);
    this.busy = false;
  }

  /**
   * The Sasquatch Stomp: he rises up, roars, and slams down. `onSlam` fires on impact
   * (the caller shakes the screen and drops the coins).
   */
  async stomp(onSlam: () => void, fast = false) {
    this.wake();
    this.busy = true;
    this.waveMs = 0;
    this.face('wide', 'open', fast ? 900 : 1600);
    void tween(this.armR, { rotation: -2.9 }, fast ? 140 : 260, ease.outQuad);
    void tween(this.armL, { rotation: 0.6 }, fast ? 140 : 260, ease.outQuad);
    await tween(this.rig, { y: -70, 'scale.y': 1.08, 'scale.x': 0.96 }, fast ? 200 : 420, ease.outCubic);
    await wait(fast ? 60 : 160);
    await tween(this.rig, { y: 6, 'scale.y': 0.9, 'scale.x': 1.06 }, fast ? 90 : 130, ease.inQuad);
    onSlam();
    await tween(this.rig, { y: 0, 'scale.y': 1, 'scale.x': 1 }, 260, ease.outBack);
    void tween(this.armR, { rotation: 0 }, 300, ease.outQuad);
    await tween(this.armL, { rotation: 0 }, 300, ease.outQuad);
    this.busy = false;
  }

  /** A shake while the ground trembles (used for the stomp's anticipation). */
  async rumble(ms: number) {
    const x0 = this.rig.x;
    await every((_dt, t) => { this.rig.x = x0 + Math.sin(t / 18) * 3; }, ms);
    this.rig.x = x0;
  }
}
