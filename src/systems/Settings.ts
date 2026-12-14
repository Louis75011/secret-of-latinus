/**
 * Réglages propres au jeu, mémorisés dans localStorage (jamais indispensables : try/catch partout).
 * Les volumes et la difficulté sont ceux du menu commun `socle.js` (clé `salle_reglages_<id>`), lus
 * par `src/systems/Salle.ts` : on ne les double pas ici.
 */
export type Affichage = 'net' | 'plein';
export type VitesseTexte = 'lent' | 'normal' | 'rapide' | 'instantane';

export const VITESSES: Record<VitesseTexte, { label: string; cps: number }> = {
  lent: { label: 'Lent', cps: 28 },
  normal: { label: 'Normal', cps: 55 },
  rapide: { label: 'Rapide', cps: 110 },
  instantane: { label: 'Instantané', cps: 100000 }
};

interface Data {
  affichage: Affichage;
  vitesseTexte: VitesseTexte;
  secousses: boolean;
}

const KEY = 'latinus_options';
const DEFAUT: Data = { affichage: 'net', vitesseTexte: 'normal', secousses: true };

class SettingsImpl {
  private data: Data = { ...DEFAUT };
  private listeners: Array<() => void> = [];

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Data>;
      if (raw.affichage === 'net' || raw.affichage === 'plein') this.data.affichage = raw.affichage;
      if (raw.vitesseTexte && raw.vitesseTexte in VITESSES) this.data.vitesseTexte = raw.vitesseTexte;
      if (typeof raw.secousses === 'boolean') this.data.secousses = raw.secousses;
    } catch {
      /* valeurs par défaut */
    }
  }

  get affichage(): Affichage {
    return this.data.affichage;
  }
  get vitesseTexte(): VitesseTexte {
    return this.data.vitesseTexte;
  }
  get secousses(): boolean {
    return this.data.secousses;
  }

  set<K extends keyof Data>(key: K, value: Data[K]): void {
    this.data[key] = value;
    this.save();
    this.listeners.forEach((f) => f());
  }

  reset(): void {
    this.data = { ...DEFAUT };
    this.save();
    this.listeners.forEach((f) => f());
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* mode privé */
    }
  }
}

export const Settings = new SettingsImpl();
