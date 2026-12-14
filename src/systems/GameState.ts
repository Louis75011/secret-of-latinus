/**
 * État de partie partagé entre les scènes (inventaire, armes, formules, drapeaux)
 * et bus d'événements global.
 */
import Phaser from 'phaser';
import { FORMULAS, INGREDIENTS, ITEMS, WEAPONS } from './data';

export type Behaviour = 'agressif' | 'defensif' | 'pistage';

export interface FormulaProgress {
  xp: number;
}

/** Bus global : WorldScene <-> UIScene. */
export const bus = new Phaser.Events.EventEmitter();

export const EV = {
  NOTIFY: 'notify',
  DIALOGUE: 'dialogue',
  DIALOGUE_END: 'dialogue-end',
  RING_OPEN: 'ring-open',
  CAST: 'cast',
  USE_ITEM: 'use-item',
  FLASH: 'flash',
  SCENT: 'scent',
  INVENTORY: 'inventory',
  CONTROL: 'control'
} as const;

class GameStateImpl {
  flags = new Set<string>();
  ingredients: Record<string, number> = {};
  items: Record<string, number> = {};
  weapons: string[] = [];
  equipped = '';
  formulas: Record<string, FormulaProgress> = {};
  behaviour: Behaviour = 'agressif';

  has(flag: string): boolean {
    return this.flags.has(flag);
  }

  /** Évalue une condition "flag" ou "!flag". */
  test(cond?: string): boolean {
    if (!cond) return true;
    return cond.startsWith('!') ? !this.flags.has(cond.slice(1)) : this.flags.has(cond);
  }

  setFlag(flag: string): void {
    this.flags.add(flag);
  }

  addIngredient(id: string, qty = 1): void {
    if (!INGREDIENTS[id]) return;
    this.ingredients[id] = (this.ingredients[id] ?? 0) + qty;
    bus.emit(EV.INVENTORY);
  }

  addItem(id: string, qty = 1): void {
    if (!ITEMS[id]) return;
    this.items[id] = (this.items[id] ?? 0) + qty;
    bus.emit(EV.INVENTORY);
  }

  addWeapon(id: string, equip = false): void {
    if (!WEAPONS[id]) return;
    if (!this.weapons.includes(id)) this.weapons.push(id);
    if (equip || !this.equipped) this.equipped = id;
    bus.emit(EV.INVENTORY);
  }

  learnFormula(id: string): void {
    if (!FORMULAS[id] || this.formulas[id]) return;
    this.formulas[id] = { xp: 0 };
  }

  /** Niveau de formule : 1 + un niveau tous les 100 xp. */
  formulaLevel(id: string): number {
    return 1 + Math.floor((this.formulas[id]?.xp ?? 0) / 100);
  }

  /** Puissance : +15 % par niveau au-delà du premier. */
  formulaPower(id: string): number {
    const f = FORMULAS[id];
    return f.power * (1 + 0.15 * (this.formulaLevel(id) - 1));
  }

  canCast(id: string): boolean {
    const f = FORMULAS[id];
    if (!f || !this.formulas[id]) return false;
    const [a, b] = f.ingredients;
    if (a === b) return (this.ingredients[a] ?? 0) >= 2;
    return (this.ingredients[a] ?? 0) >= 1 && (this.ingredients[b] ?? 0) >= 1;
  }

  /** Consomme la paire d'ingrédients et ajoute 10 xp. Rend false si impossible. */
  spend(id: string): boolean {
    if (!this.canCast(id)) return false;
    const [a, b] = FORMULAS[id].ingredients;
    this.ingredients[a]--;
    this.ingredients[b]--;
    const before = this.formulaLevel(id);
    this.formulas[id].xp += 10;
    if (this.formulaLevel(id) > before) {
      bus.emit(EV.NOTIFY, `${FORMULAS[id].name} passe au niveau ${this.formulaLevel(id)} !`);
    }
    bus.emit(EV.INVENTORY);
    return true;
  }

  useItem(id: string): boolean {
    if ((this.items[id] ?? 0) <= 0 || ITEMS[id]?.key) return false;
    this.items[id]--;
    bus.emit(EV.INVENTORY);
    return true;
  }

  reset(): void {
    this.flags.clear();
    this.ingredients = {};
    this.items = {};
    this.weapons = [];
    this.equipped = '';
    this.formulas = {};
    this.behaviour = 'agressif';
  }
}

export const GameState = new GameStateImpl();
