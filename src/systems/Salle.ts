/**
 * Pont vers socle.js (menu commun de la salle de jeux : pause, volumes, difficulté, commandes, code de sauvegarde).
 * socle.js est chargé par index.html avant le jeu ; sans lui (tests isolés), tout retombe sur des valeurs sûres.
 */
export type Niveau = 'facile' | 'normal' | 'difficile';

interface SalleGlobal {
  init(options: Record<string, unknown>): void;
  open(): void;
  close(): void;
  isOpen(): boolean;
  goPortal(): void;
  confirm(text: string, opts?: Record<string, unknown>): Promise<boolean>;
  volume(): { music: number; sfx: number };
  difficulty(): Niveau;
  firstGuide(key?: string, steps?: unknown): Promise<boolean>;
  resetGuides(): void;
  add(name: string, amount?: number): number;
  set(name: string, value: unknown): unknown;
  best(name: string, value: number, mode?: 'max' | 'min'): boolean;
  stat(name: string, fallback?: unknown): unknown;
}

const g = (): SalleGlobal | undefined => (window as unknown as { Salle?: SalleGlobal }).Salle;

/** Effet réel de la difficulté : dégâts subis par Léo et Argos, et points de vie effectifs des bêtes. */
export const NIVEAUX: Record<Niveau, { nom: string; subis: number; vieBetes: number }> = {
  facile: { nom: 'Facile', subis: 0.6, vieBetes: 0.7 },
  normal: { nom: 'Normal', subis: 1, vieBetes: 1 },
  difficile: { nom: 'Difficile', subis: 1.5, vieBetes: 1.4 }
};

export const Salle = {
  get ok(): boolean {
    return !!g();
  },
  init(options: Record<string, unknown>): void {
    g()?.init(options);
  },
  open(): void {
    g()?.open();
  },
  close(): void {
    g()?.close();
  },
  isOpen(): boolean {
    return g()?.isOpen() ?? false;
  },
  /** Boîte de confirmation du menu commun (clavier et manette) ; sans socle, répond oui. */
  confirm(text: string, opts?: Record<string, unknown>): Promise<boolean> {
    return g()?.confirm(text, opts) ?? Promise.resolve(true);
  },
  goPortal(): void {
    const s = g();
    if (s) s.goPortal();
    else window.location.href = 'https://salle-de-jeux-louis.vercel.app';
  },
  volume(): { music: number; sfx: number } {
    return g()?.volume() ?? { music: 0.8, sfx: 0.8 };
  },
  difficulty(): Niveau {
    return g()?.difficulty() ?? 'normal';
  },
  firstGuide(key = 'main', steps?: unknown): Promise<boolean> {
    return g()?.firstGuide(key, steps) ?? Promise.resolve(false);
  },
  /** Compteur de records (affiché par le menu commun). */
  add(name: string, amount = 1): void {
    g()?.add(name, amount);
  },
  set(name: string, value: unknown): void {
    g()?.set(name, value);
  },
  stat(name: string): number {
    return Number(g()?.stat(name, 0) ?? 0) || 0;
  },
  /** Facteur appliqué aux dégâts reçus par Léo et Argos. */
  subis(): number {
    return NIVEAUX[Salle.difficulty()].subis;
  },
  /** Facteur de résistance des bêtes (les dégâts qu'on leur inflige sont divisés par lui). */
  vieBetes(): number {
    return NIVEAUX[Salle.difficulty()].vieBetes;
  }
};
