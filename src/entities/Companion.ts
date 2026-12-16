/**
 * Argos : suit le héros à 40 px, combat selon le comportement choisi
 * (Agressif, Défensif, Pistage) et déterre les ingrédients qu'il flaire.
 * Dirigé au clavier ou à la manette après la bascule (Tab), ou par le second joueur à deux.
 */
import Phaser from 'phaser';
import { Character } from './Character';
import type { ScentNode, WorldApi } from './types';
import { controls, controls2, duo } from '../input/Controls';
import { GameState } from '../systems/GameState';

type DogState = 'follow' | 'track' | 'dig' | 'fight';

const BITE_DAMAGE = 5;
const BITE_RANGE = 16;
const DIG_TIME = 1.0;

export class Companion extends Character {
  readonly displayName = 'Argos';
  dogState: DogState = 'follow';
  private node: ScentNode | null = null;
  private digT = 0;
  /** Vrai quand un ingrédient enfoui est à portée de flair (icône du HUD). */
  smelling = false;

  constructor(scene: Phaser.Scene, x: number, y: number, private world: WorldApi) {
    super(scene, x, y, 'dog', 40, 98);
    this.recovery = 0.8;
    this.arcadeBody.setSize(18, 8).setOffset(6, 15);
  }

  /** Rayon de flair selon le comportement. */
  private scentRadius(): number {
    return GameState.behaviour === 'pistage' ? 180 : 110;
  }

  tick(dt: number, leader: Character | null): void {
    this.tickCommon(dt);
    if (this.ko) {
      this.setVelocity(0, 0);
      this.smelling = false;
      return;
    }
    this.smelling = !!this.world.nearestNode(this.feet, this.scentRadius());
    if (this.controlled) {
      this.playerControl(dt);
      this.recordTrail();
    } else if (leader) {
      this.aiControl(dt, leader);
    }
  }

  private playerControl(dt: number): void {
    this.dogState = 'follow';
    const entree = duo.actif ? controls2 : controls;
    const m = entree.move();
    if (m.x || m.y) this.walk(m.x, m.y);
    else this.halt();
    if (entree.justDown('attack')) this.bite();
    // Creuser soi-même : rester sur un monticule et appuyer sur E (ou A).
    const here = this.world.nearestNode(this.feet, 14);
    // À deux, A sert aussi à mordre : le maintenir sur un monticule creuse, comme en solo.
    if (here && entree.isDown('interact')) {
      this.digT += dt;
      this.halt();
      if (this.digT >= DIG_TIME) {
        this.world.digNode(here, this);
        this.digT = 0;
      }
    } else {
      this.digT = 0;
    }
  }

  private aiControl(dt: number, leader: Character): void {
    const me = this.feet;
    const lf = leader.feet;
    const mode = GameState.behaviour;

    // 1. Combat
    if (this.dogState !== 'dig') {
      let foe = null;
      if (mode === 'agressif') foe = this.world.nearestEnemy(lf, 100);
      else if (mode === 'defensif') foe = this.world.nearestEnemy(lf, 40);
      else foe = this.world.nearestEnemy(me, 22);
      if (foe) {
        this.dogState = 'fight';
        const b = foe.feet;
        const dx = b.x - me.x;
        const dy = b.y - me.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > BITE_RANGE - 2) this.walk(dx / d, dy / d, 1.1);
        else {
          this.halt();
          this.facing = { x: dx / d, y: dy / d };
          this.setFlipX(dx < 0);
          if (this.stamina >= 100) this.bite();
        }
        return;
      }
      if (this.dogState === 'fight') this.dogState = 'follow';
    }

    // 2. Pistage automatique
    if (this.dogState === 'follow') {
      const node = this.world.nearestNode(me, this.scentRadius());
      if (node) {
        this.node = node;
        this.dogState = 'track';
        this.world.bark(this, '!');
      }
    }
    if (this.dogState === 'track' && this.node) {
      if (this.node.dug) {
        this.dogState = 'follow';
        this.node = null;
      } else {
        const dx = this.node.x - me.x;
        const dy = this.node.y - me.y;
        const d = Math.hypot(dx, dy);
        if (d < 6) {
          this.halt();
          this.dogState = 'dig';
          this.digT = 0;
          this.world.bark(this, 'Wouf !');
        } else {
          this.walk(dx / d, dy / d, 1.15);
          // Abandonne si le héros s'éloigne trop.
          if (Math.hypot(lf.x - me.x, lf.y - me.y) > 260) {
            this.dogState = 'follow';
            this.node = null;
          }
        }
        return;
      }
    }
    if (this.dogState === 'dig' && this.node) {
      this.halt();
      this.digT += dt;
      this.setY(this.y + (Math.random() < 0.5 ? -0.3 : 0.3));
      if (this.digT >= DIG_TIME) {
        this.world.digNode(this.node, this);
        this.node = null;
        this.dogState = 'follow';
      }
      return;
    }

    // 3. Suivi
    this.dogState = 'follow';
    this.followLeader(leader, 40);
    if (Math.hypot(lf.x - me.x, lf.y - me.y) > 300) {
      // Rattrapage : le chien réapparaît derrière le héros.
      this.setPosition(lf.x - leader.facing.x * 30, lf.y - leader.facing.y * 30 + 4);
    }
  }

  bite(): void {
    const f = this.feet;
    const center = { x: f.x + this.facing.x * 12, y: f.y - 4 + this.facing.y * 12 };
    this.world.meleeHit(this, center, BITE_RANGE * 0.7, BITE_DAMAGE * this.staminaFactor(), false);
    this.stamina = 0;
  }
}
