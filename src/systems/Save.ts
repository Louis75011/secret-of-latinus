/**
 * Sauvegarde : localStorage (clé « latinus_sauvegarde »), toujours dans un try/catch (mode privé, quota).
 * Sauvegarde automatique aux jalons : réveil, rencontre de Diviciacos, dalle ouverte, jarre fouillée, épée forgée,
 * arrivée à Bibracte. La clé commence par « latinus_ » : le code de sauvegarde de la salle de jeux l'emporte aussi.
 */
import { GameState, type Behaviour } from './GameState';

const CLE = 'latinus_sauvegarde';
const VERSION_SAUVEGARDE = 1;

/** Drapeaux qui déclenchent une sauvegarde automatique. */
export const JALONS = ['reveil', 'arrivee_bibracte', 'met_diviciacos', 'dalle', 'cache_miel', 'epee_forgee'];

export interface Corps {
  x: number;
  y: number;
  hp: number;
}

export interface Sauvegarde {
  v: number;
  date: number;
  flags: string[];
  ingredients: Record<string, number>;
  items: Record<string, number>;
  weapons: string[];
  equipped: string;
  formulas: Record<string, { xp: number }>;
  behaviour: Behaviour;
  hero: Corps;
  dog: Corps;
  /** Indices des gisements déjà fouillés et des sangliers vaincus (ordre de création). */
  fouilles: number[];
  betesMortes: number[];
  lieu: string;
}

export const Save = {
  existe(): boolean {
    return Save.lire() !== null;
  },

  lire(): Sauvegarde | null {
    try {
      const brut = localStorage.getItem(CLE);
      if (!brut) return null;
      const s = JSON.parse(brut) as Sauvegarde;
      if (!s || s.v !== VERSION_SAUVEGARDE || !Array.isArray(s.flags)) return null;
      return s;
    } catch {
      return null;
    }
  },

  ecrire(s: Omit<Sauvegarde, 'v' | 'date' | 'flags' | 'ingredients' | 'items' | 'weapons' | 'equipped' | 'formulas' | 'behaviour'>): boolean {
    const data: Sauvegarde = {
      v: VERSION_SAUVEGARDE,
      date: Date.now(),
      flags: [...GameState.flags],
      ingredients: { ...GameState.ingredients },
      items: { ...GameState.items },
      weapons: [...GameState.weapons],
      equipped: GameState.equipped,
      formulas: JSON.parse(JSON.stringify(GameState.formulas)),
      behaviour: GameState.behaviour,
      ...s
    };
    try {
      localStorage.setItem(CLE, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  },

  /** Recopie l'inventaire et les drapeaux de la sauvegarde dans l'état de partie. */
  appliquer(s: Sauvegarde): void {
    GameState.reset();
    s.flags.forEach((f) => GameState.flags.add(f));
    GameState.ingredients = { ...s.ingredients };
    GameState.items = { ...s.items };
    GameState.weapons = [...s.weapons];
    GameState.equipped = s.equipped;
    GameState.formulas = JSON.parse(JSON.stringify(s.formulas));
    GameState.behaviour = s.behaviour;
  },

  effacer(): void {
    try {
      localStorage.removeItem(CLE);
    } catch {
      /* mode privé */
    }
  },

  /** « il y a 3 min », « 12 déc. à 14 h 05 » : pour l'écran-titre. */
  resume(s: Sauvegarde): string {
    const d = new Date(s.date);
    const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${s.lieu}, ${jour} ${h} h ${m}`;
  }
};
