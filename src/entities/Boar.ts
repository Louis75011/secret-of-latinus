/**
 * Sanglier sauvage (ennemi de tutoriel) : erre, repère, charge, recule après un coup.
 * IA volontairement simple ; l'IA complète arrive à l'étape 3.
 */
import Phaser from 'phaser';
import { Salle } from '../systems/Salle';
import { Musique } from '../audio/Musique';
import type { Character, Point } from './Character';

type BoarState = 'wander' | 'charge' | 'stun';

export class Boar extends Phaser.Physics.Arcade.Sprite {
  hp = 24;
  maxHp = 24;
  dead = false;
  contactDamage = 4;
  private mode: BoarState = 'wander';
  private t = 0;
  private dir: Point = { x: 0, y: 0 };
  private home: Point;
  private bar: Phaser.GameObjects.Rectangle;
  private barBg: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'boar');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.home = { x, y };
    (this.body as Phaser.Physics.Arcade.Body).setSize(20, 8).setOffset(4, 11);
    this.setCollideWorldBounds(true);
    this.barBg = scene.add.rectangle(x, y - 24, 18, 2, 0x1a1412).setOrigin(0.5);
    this.bar = scene.add.rectangle(x - 9, y - 24, 18, 2, 0xa84a32).setOrigin(0, 0.5);
    this.barBg.setVisible(false);
    this.bar.setVisible(false);
  }

  get feet(): Point {
    const b = this.body as Phaser.Physics.Arcade.Body;
    return { x: b.center.x, y: b.center.y };
  }

  tick(dt: number, targets: Character[]): void {
    if (this.dead) return;
    this.t -= dt;
    this.setDepth(this.y);
    this.barBg.setPosition(this.x, this.y - 23).setDepth(this.y + 1);
    this.bar.setPosition(this.x - 9, this.y - 23).setDepth(this.y + 2);
    this.bar.width = 18 * (this.hp / this.maxHp);

    const me = this.feet;
    const alive = targets.filter((c) => !c.ko);
    let target: Character | null = null;
    let best = 110;
    for (const c of alive) {
      const d = Math.hypot(c.feet.x - me.x, c.feet.y - me.y);
      if (d < best) {
        best = d;
        target = c;
      }
    }

    switch (this.mode) {
      case 'stun':
        if (this.t <= 0) this.mode = 'wander';
        return;
      case 'charge':
        if (!target || this.t <= 0) {
          this.mode = 'wander';
          this.t = 0.6;
          this.setVelocity(0, 0);
          return;
        }
        {
          const dx = target.feet.x - me.x;
          const dy = target.feet.y - me.y;
          const d = Math.hypot(dx, dy) || 1;
          this.setVelocity((dx / d) * 72, (dy / d) * 72);
          this.setFlipX(dx < 0);
        }
        return;
      case 'wander':
      default:
        if (target && this.t <= 0) {
          this.mode = 'charge';
          this.t = 2.2;
          return;
        }
        if (this.t <= -1.5 || (this.dir.x === 0 && this.dir.y === 0 && this.t <= 0)) {
          const toHome = Math.hypot(this.home.x - me.x, this.home.y - me.y) > 70;
          const a = toHome ? Math.atan2(this.home.y - me.y, this.home.x - me.x) : Math.random() * Math.PI * 2;
          this.dir = Math.random() < 0.3 && !toHome ? { x: 0, y: 0 } : { x: Math.cos(a), y: Math.sin(a) };
          this.t = 1.2;
        }
        this.setVelocity(this.dir.x * 26, this.dir.y * 26);
        if (Math.abs(this.dir.x) > 0.1) this.setFlipX(this.dir.x < 0);
    }
  }

  /** Rend true si le coup tue la bête. */
  hurt(amount: number, from: Point): boolean {
    if (this.dead) return false;
    // Difficulté (menu commun) : les bêtes encaissent plus ou moins.
    this.hp -= amount / Salle.vieBetes();
    Musique.effet(this.hp <= 0 ? 'bete_morte' : 'touche');
    this.barBg.setVisible(true);
    this.bar.setVisible(true);
    const me = this.feet;
    const dx = me.x - from.x;
    const dy = me.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const force = 120 + amount * 6;
    this.setVelocity((dx / d) * force, (dy / d) * force);
    this.mode = 'stun';
    this.t = 0.35;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.active && this.clearTint());
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  /** Retrait sans animation (bête déjà vaincue dans une partie rechargée). */
  discard(): void {
    this.dead = true;
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.barBg.destroy();
    this.bar.destroy();
    this.destroy();
  }

  private die(): void {
    Salle.add('sangliers');
    this.dead = true;
    this.setVelocity(0, 0);
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
    this.barBg.destroy();
    this.bar.destroy();
    this.scene.tweens.add({ targets: this, alpha: 0, angle: 90, duration: 400, onComplete: () => this.destroy() });
  }
}
