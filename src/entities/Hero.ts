/**
 * Léo : déplacement 8 directions, jauge d'endurance, attaque chargée (niveaux 1 à 4).
 *
 * - Frapper avant 100 % : dégâts x (jauge / 100).
 * - À 100 %, maintenir la touche : la charge monte d'un niveau toutes les 0,6 s
 *   jusqu'au niveau maximal de l'arme ; relâcher déclenche l'attaque spéciale.
 */
import Phaser from 'phaser';
import { Character } from './Character';
import type { WorldApi } from './types';
import { controls } from '../input/Controls';
import { Musique } from '../audio/Musique';
import { GameState } from '../systems/GameState';
import { WEAPONS, type WeaponDef } from '../systems/data';

type AttackState = 'idle' | 'holding';

const HOLD_TO_CHARGE = 0.35;
const CHARGE_STEP = 0.6;

export class Hero extends Character {
  readonly displayName = 'Léo';
  attackState: AttackState = 'idle';
  holdTime = 0;
  chargeLevel = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, private world: WorldApi) {
    super(scene, x, y, 'hero', 60, 85);
    this.arcadeBody.setSize(12, 8).setOffset(6, 24);
  }

  get weapon(): WeaponDef {
    return WEAPONS[GameState.equipped] ?? WEAPONS.massue_chene;
  }

  get maxCharge(): number {
    return Math.max(1, Math.min(4, this.weapon.maxChargeLevel));
  }

  tick(dt: number, leader: Character | null): void {
    this.recovery = this.weapon.recovery;
    this.tickCommon(dt);
    if (this.ko) {
      this.setVelocity(0, 0);
      return;
    }
    if (this.controlled) this.playerControl(dt);
    else if (leader) this.aiControl(leader);
    if (this.controlled) this.recordTrail();
  }

  private playerControl(dt: number): void {
    const m = controls.move();
    const slow = this.attackState === 'holding' && this.chargeLevel > 0 ? 0.5 : 1;
    if (m.x || m.y) this.walk(m.x, m.y, slow);
    else this.halt();

    if (!GameState.equipped) return; // pas encore d'arme (avant le réveil)

    if (controls.justDown('attack')) {
      if (this.stamina >= 100) {
        this.attackState = 'holding';
        this.holdTime = 0;
        this.chargeLevel = 0;
      } else {
        this.strike(this.staminaFactor());
      }
    }
    if (this.attackState === 'holding') {
      if (controls.isDown('attack')) {
        this.holdTime += dt;
        if (this.holdTime >= HOLD_TO_CHARGE) {
          this.chargeLevel = Math.min(this.maxCharge, 1 + Math.floor((this.holdTime - HOLD_TO_CHARGE) / CHARGE_STEP));
        }
      } else {
        if (this.chargeLevel > 0) this.special(this.chargeLevel);
        else this.strike(1);
        this.attackState = 'idle';
        this.chargeLevel = 0;
        this.holdTime = 0;
      }
    }
  }

  /** Héros suiveur : suit Argos et frappe une bête collée quand la jauge est pleine. */
  private aiControl(leader: Character): void {
    this.attackState = 'idle';
    this.chargeLevel = 0;
    this.followLeader(leader, 40);
    if (!GameState.equipped || this.stamina < 100) return;
    const foe = this.world.nearestEnemy(this.feet, 26);
    if (foe) {
      const f = this.feet;
      const b = foe.feet;
      const len = Math.hypot(b.x - f.x, b.y - f.y) || 1;
      this.facing = { x: (b.x - f.x) / len, y: (b.y - f.y) / len };
      this.strike(1);
    }
  }

  /** Coup ordinaire devant soi. */
  strike(factor: number): void {
    const w = this.weapon;
    const f = this.feet;
    const center = { x: f.x + this.facing.x * w.range * 0.7, y: f.y - 6 + this.facing.y * w.range * 0.7 };
    this.world.meleeHit(this, center, w.range * 0.6, w.damage * factor, false);
    Musique.effet('coup');
    this.stamina = 0;
  }

  /** Attaque spéciale circulaire, plus large et plus forte à chaque niveau. */
  special(level: number): void {
    Musique.effet('coup_fort');
    const w = this.weapon;
    const f = this.feet;
    const radius = w.range + 8 * level;
    this.world.meleeHit(this, { x: f.x, y: f.y - 6 }, radius, w.damage * (1 + 0.75 * level), true);
    this.stamina = 0;
  }
}
