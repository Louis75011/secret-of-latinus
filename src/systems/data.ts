/** Types et accès typés aux fichiers JSON de src/data/. */
import weaponsJson from '../data/weapons.json';
import ingredientsJson from '../data/ingredients.json';
import alchemyJson from '../data/alchemy.json';
import itemsJson from '../data/items.json';
import dialoguesJson from '../data/dialogues.json';

export interface WeaponDef {
  name: string;
  act: number;
  kind: string;
  damage: number;
  /** Secondes pour remonter la jauge de 0 à 100 %. */
  recovery: number;
  range: number;
  /** Niveau d'attaque spéciale maximal (1 à 4). */
  maxChargeLevel: number;
  description: string;
}

export interface IngredientDef {
  name: string;
  act: number;
  color: string;
  buried: boolean;
  description: string;
}

export interface FormulaDef {
  name: string;
  act: number;
  type: 'projectile' | 'soin' | 'zone';
  element: string;
  ingredients: [string, string];
  power: number;
  speed?: number;
  radius?: number;
  description: string;
}

export interface ItemDef {
  name: string;
  heal?: number;
  key?: boolean;
  description: string;
}

export type DialogueEvent =
  | { type: 'give_item'; item: string; qty?: number }
  | { type: 'give_ingredient'; id: string; qty?: number }
  | { type: 'give_weapon'; id: string; equip?: boolean }
  | { type: 'learn_formula'; id: string }
  | { type: 'set_flag'; flag: string }
  | { type: 'notify'; text: string }
  | { type: 'flash' };

export interface DialogueChoice {
  prompt?: string;
  options: { label: string; next?: string; events?: DialogueEvent[] }[];
}

export interface DialogueLine {
  speaker: string;
  text: string;
  events?: DialogueEvent[];
  choice?: DialogueChoice;
  /** Enchaîne sur un autre dialogue après cette réplique. */
  next?: string;
}

export interface DialogueDef {
  mood?: string;
  lines: DialogueLine[];
}

export interface SpeakerDef {
  name: string;
  color: string;
  portrait?: string;
}

export interface DialoguesFile {
  speakers: Record<string, SpeakerDef>;
  npcs: Record<string, { if?: string; dialogue: string }[]>;
  dialogues: Record<string, DialogueDef>;
}

export const WEAPONS = weaponsJson as Record<string, WeaponDef>;
export const INGREDIENTS = ingredientsJson as Record<string, IngredientDef>;
export const FORMULAS = alchemyJson as unknown as Record<string, FormulaDef>;
export const ITEMS = itemsJson as Record<string, ItemDef>;
export const DIALOGUES = dialoguesJson as unknown as DialoguesFile;
