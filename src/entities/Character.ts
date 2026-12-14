/**
 * Base commune du héros et du compagnon : physique Arcade sans gravité,
 * jauge d'endurance, dégâts, suivi par miettes (breadcrumbs) quand il n'est pas dirigé.
 */
import Phaser from 'phaser';
import { Musique } from '../audio/Musique';

export interface Point {
  x: number;
  y: number;
}

export abstract class Character extends Phaser.Physics.Arcade.Sprite {
  abstract readonly displayName: string;
  maxHp: number;
  hp: number;
  /** Endurance en pourcentage (0 à 100). */
  stamina = 100;
  /** Secondes pour remonter de 0 à 100 %. */
  recovery = 1.0;
  speed: number;
  controlled = false;
  facing: Point = { x: 0, y: 1 };
  invuln = 0;
  knock = 0;
  ko = false;
  /** Traîne de positions laissée quand il mène (pour le suiveur). */
  trail: Point[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, key: string, hp: number, speed: number) {
    super(scene, x, y, key);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.maxHp = hp;
    this.hp = hp;
    this.speed = speed;
    this.setCollideWorldBounds(true);
  }

  get arcadeBody(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  /** Centre du corps physique (pieds), utile pour les distances. */
  get feet(): Point {
    const b = this.arcadeBody;
    return { x: b.center.x, y: b.center.y };
  }

  tickStamina(dt: number): void {
    if (this.stamina < 100) this.stamina = Math.min(100, this.stamina + (100 / this.recovery) * dt);
  }

  /** Multiplicateur de dégâts selon la jauge (frapper à 40 % = 40 % des dégâts). */
  staminaFactor(): number {
    return Math.max(0.05, this.stamina / 100);
  }

  walk(dx: number, dy: number, speedScale = 1): void {
    if (this.knock > 0 || this.ko) return;
    this.setVelocity(dx * this.speed * speedScale, dy * this.speed * speedScale);
    if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
      const len = Math.hypot(dx, dy);
      this.facing = { x: dx / len, y: dy / len };
      if (Math.abs(dx) > 0.2) this.setFlipX(dx < 0);
    }
  }

  halt(): void {
    if (this.knock > 0) return;
    this.setVelocity(0, 0);
  }

  /** Enregistre la traîne quand ce personnage mène. */
  recordTrail(): void {
    const last = this.trail[this.trail.length - 1];
    const f = this.feet;
    if (!last || Math.hypot(last.x - f.x, last.y - f.y) > 6) {
      this.trail.push({ x: f.x, y: f.y });
      if (this.trail.length > 90) this.trail.shift();
    }
  }

  /**
   * Suit le meneur en remontant sa traîne, et s'arrête à `gap` pixels (40 par défaut).
   * Rend true s'il se déplace.
   */
  followLeader(leader: Character, gap = 40, speedScale = 1): boolean {
    const me = this.feet;
    const lf = leader.feet;
    const dLeader = Math.hypot(lf.x - me.x, lf.y - me.y);
    if (dLeader <= gap) {
      this.halt();
      return false;
    }
    const trail = leader.trail;
    // Saute directement au point de traîne le plus proche de soi.
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < trail.length; i++) {
      const d = Math.hypot(trail[i].x - me.x, trail[i].y - me.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best > 0) trail.splice(0, best);
    while (trail.length && Math.hypot(trail[0].x - me.x, trail[0].y - me.y) < 5) trail.shift();
    const target = trail[0] ?? lf;
    const dx = target.x - me.x;
    const dy = target.y - me.y;
    const len = Math.hypot(dx, dy) || 1;
    const scale = dLeader > 120 ? 1.35 * speedScale : speedScale;
    this.walk(dx / len, dy / len, scale);
    return true;
  }

  hurt(amount: number, from: Point): boolean {
    if (this.invuln > 0 || this.ko) return false;
    this.hp = Math.max(0, Math.round(this.hp - amount));
    this.invuln = 0.8;
    this.knock = 0.15;
    Musique.effet('degats');
    const f = this.feet;
    const dx = f.x - from.x;
    const dy = f.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    this.setVelocity((dx / len) * 160, (dy / len) * 160);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.clearTint());
    if (this.hp <= 0) this.onKo();
    return true;
  }

  heal(amount: number): void {
    if (this.ko) return;
    this.hp = Math.min(this.maxHp, Math.round(this.hp + amount));
  }

  protected onKo(): void {
    this.ko = true;
    this.setVelocity(0, 0);
    this.setAlpha(0.4);
  }

  revive(): void {
    this.ko = false;
    this.hp = this.maxHp;
    this.stamina = 100;
    this.setAlpha(1);
  }

  /** Marche : anime la feuille « <texture>_walk » quand le corps bouge, image de repos sinon. */
  protected animate(): void {
    const key = `${this.texture.key}_walk`;
    if (!this.scene.anims.exists(key)) return;
    const v = this.arcadeBody.velocity;
    if (!this.ko && Math.hypot(v.x, v.y) > 12) {
      if (this.anims.currentAnim?.key !== key || !this.anims.isPlaying) this.play(key, true);
    } else {
      this.anims.stop();
      this.setFrame(0);
    }
  }

  tickCommon(dt: number): void {
    this.tickStamina(dt);
    if (this.invuln > 0) {
      this.invuln -= dt;
      this.setAlpha(this.ko ? 0.4 : Math.floor(this.invuln * 20) % 2 ? 0.5 : 1);
      if (this.invuln <= 0 && !this.ko) this.setAlpha(1);
    }
    if (this.knock > 0) this.knock -= dt;
    this.setDepth(this.y);
    this.animate();
  }
}
